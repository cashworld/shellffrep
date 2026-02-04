
import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PurchaseVaultDto, MintVaultDto } from './dto/vault.dto';
import { VentureService } from '../market/venture.service';

@Injectable()
export class VaultService {
  private readonly logger = new Logger(VaultService.name);

  constructor(
      private prisma: PrismaService,
      private ventureService: VentureService
  ) {}

  async purchaseListing(shopUserId: string, dto: PurchaseVaultDto) {
    return this.prisma.$transaction(async (tx) => {
        const listings = await tx.$queryRaw<any[]>`
            SELECT * FROM "VaultListing" 
            WHERE id = ${dto.listingId} 
            FOR UPDATE
        `;
        
        const listing = listings[0];
        if (!listing || listing.status !== 'ACTIVE') throw new BadRequestException('Listing unavailable');
        if (listing.quantity < dto.quantity) throw new BadRequestException('Insufficient stock');

        // --- AUTOMATED VENTURE PIPE ---
        const linkedVenture = await tx.venture.findFirst({
            where: { contentId: listing.albumId, status: { in: ['ACTIVE', 'PUBLISHED'] } }
        });

        if (linkedVenture) {
            const saleTotal = Number(listing.price) * dto.quantity;
            const divertPct = linkedVenture.yieldDivertPercent || 20;
            const divertAmount = saleTotal * (divertPct / 100);
            
            // Execute yield injection
            await this.ventureService.injectYield(linkedVenture.id, divertAmount, 'Automated Vault Sale');
            this.logger.debug(`Diverted ${divertAmount} from Vault sale to Venture ${linkedVenture.id}`);
        }

        const codes = await tx.redemptionCode.findMany({
            where: { albumId: listing.albumId, status: 'VAULT', batchId: listing.batchId },
            take: dto.quantity,
        });

        if (codes.length < dto.quantity) throw new BadRequestException('Vault desync');

        await tx.redemptionCode.updateMany({
            where: { id: { in: codes.map(c => c.id) } },
            data: { status: 'SHOP_OWNED', ownerId: shopUserId }
        });

        await tx.vaultListing.update({
            where: { id: listing.id },
            data: { quantity: { decrement: dto.quantity } }
        });

        return { success: true, claimed: codes.length };
    }, { isolationLevel: 'Serializable' });
  }

  async invalidatePcidRange(rangeStart: string, rangeEnd: string) {
      this.logger.warn(`KILL-SWITCH: Invalidating range ${rangeStart} to ${rangeEnd}`);
      return this.prisma.redemptionCode.updateMany({
          where: {
              pcid: { gte: rangeStart, lte: rangeEnd },
              status: { not: 'REDEEMED' }
          },
          data: { status: 'RECALLED' }
      });
  }

  async getAllConfigs() { return this.prisma.vaultConfig.findMany(); }

  async updateConfig(dto: any) { return this.prisma.vaultConfig.upsert({ where: { country: dto.country }, update: dto, create: dto }); }

  async getMarketplace(country?: string) { return this.prisma.vaultListing.findMany({ where: { status: 'ACTIVE' }, include: { album: true, creator: true } }); }

  async mintToVault(userId: string, dto: MintVaultDto) {
      const batchId = `VLT-BATCH-${Date.now()}`;
      const codes = [];
      for (let i = 0; i < dto.quantity; i++) {
          codes.push({
              code: `VLT-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
              albumId: dto.albumId,
              batchId: batchId,
              status: 'VAULT',
              ownerId: userId,
              pcid: `SFF.SCI.${Math.random().toString(36).substring(2, 8).toUpperCase()}`
          });
      }

      await this.prisma.$transaction([
          this.prisma.redemptionCode.createMany({ data: codes }),
          this.prisma.vaultListing.create({
              data: {
                  creatorId: userId,
                  albumId: dto.albumId,
                  batchId: batchId,
                  quantity: dto.quantity,
                  initialQuantity: dto.quantity,
                  price: dto.price,
                  currency: dto.currency,
                  targetCountry: dto.targetCountry,
                  status: 'ACTIVE',
                  createdAt: new Date()
              }
          })
      ]);
      return { success: true, batchId };
  }

  async recallListing(userId: string, listingId: string) {
      const listing = await this.prisma.vaultListing.findUnique({ where: { id: listingId } });
      if (!listing || (listing.creatorId !== userId && userId !== 'u-admin')) throw new BadRequestException('Not authorized');
      
      await this.prisma.vaultListing.update({
          where: { id: listingId },
          data: { status: 'RECALLED' }
      });
      return { success: true };
  }

  async getShopInventory(userId: string) {
      const codes = await this.prisma.redemptionCode.findMany({
          where: { ownerId: userId, status: 'SHOP_OWNED' },
          include: { album: true }
      });
      
      const inventory = [];
      const batches = [...new Set(codes.map(c => c.batchId))];
      for (const bid of batches) {
          const batchCodes = codes.filter(c => c.batchId === bid);
          inventory.push({
              batchId: bid,
              album: batchCodes[0].album,
              count: batchCodes.length,
              country: 'Global',
              codes: batchCodes
          });
      }
      return inventory;
  }

  async getShopOrders(userId: string) {
      return this.prisma.transaction.findMany({
          where: { wallet: { userId }, type: 'AD_SPEND' },
          orderBy: { timestamp: 'desc' }
      });
  }

  async getBatchAudit(batchId: string) {
      return this.prisma.redemptionCode.findMany({
          where: { batchId },
          include: { owner: true }
      });
  }

  async invalidateCodes(batchId: string, start?: number, end?: number) {
      return this.prisma.redemptionCode.updateMany({
          where: { batchId, status: { not: 'REDEEMED' } },
          data: { status: 'RECALLED' }
      });
  }

  async getCommissionStats() {
      const txs = await this.prisma.transaction.findMany({
          where: { type: 'BARCODE_FEE' }
      });
      return {
          'Global': { total: txs.reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0), currency: 'USD' }
      };
  }
}
