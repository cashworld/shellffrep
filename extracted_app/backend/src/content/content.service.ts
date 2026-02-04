import { Injectable, Logger, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAlbumDto, GenerateCodesDto, ContributorDto } from './dto/create-content.dto';
import { AdminService } from '../admin/admin.service';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { WalletService } from '../wallet/wallet.service';
import { UsersService } from '../users/users.service';
import { Prisma } from '@prisma/client';
import { CaslAbilityFactory, Action } from '../casl/casl-ability.factory';
import { subject } from '@casl/ability';

@Injectable()
export class ContentService {
  private readonly logger = new Logger(ContentService.name);
  private readonly AI_URL = process.env.AI_SERVICE_URL || 'http://ai-service:8000';
  private readonly ADMIN_SECRET = process.env.ADMIN_SECRET || 'secure_admin_secret';

  constructor(
    private prisma: PrismaService,
    private adminService: AdminService,
    private httpService: HttpService,
    private walletService: WalletService,
    private usersService: UsersService,
    private caslAbilityFactory: CaslAbilityFactory
  ) {}

  private get aiHeaders() {
      return { 'X-Admin-Secret': this.ADMIN_SECRET };
  }

  async createAlbum(userId: string, dto: CreateAlbumDto) {
    const creator = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!creator) throw new BadRequestException('User not found');
    
    const ability = this.caslAbilityFactory.createForUser(creator);
    if (ability.cannot(Action.Create, 'Album')) {
        throw new ForbiddenException('You do not have permission to create albums');
    }

    const config = await this.adminService.getSystemConfig();
    const aiConfig = (config?.aiConfig as any) || { contentQuality: { minScoreToPublish: 70 }, creatorAuthenticity: { fastPassThreshold: 80 } };

    let aiScore = 0;
    try {
        const aiRes = await firstValueFrom(this.httpService.post(`${this.AI_URL}/analyze-quality`, {
            type: dto.type.toLowerCase(),
            title: dto.title,
            artistName: dto.artistName,
            genre: dto.genre,
            subGenres: dto.subGenres 
        }, { headers: this.aiHeaders }));
        aiScore = aiRes.data.score;
    } catch (e) {
        this.logger.error('Independent Brain offline - falling back to manual gate');
        aiScore = 0;
    }

    const qualityGate = aiConfig.contentQuality?.minScoreToPublish || 70;
    const trustThreshold = aiConfig.creatorAuthenticity?.fastPassThreshold || 80;
    const isApproved = (aiScore >= qualityGate) || ((creator.trustScore || 0) >= trustThreshold);
    const status = isApproved ? 'APPROVED' : 'PENDING';

    const album = await this.prisma.album.create({
      data: {
        type: dto.type,
        title: dto.title,
        artistName: dto.artistName,
        genre: dto.genre,
        subGenres: dto.subGenres || [], 
        description: dto.description,
        price: dto.price,
        coverArt: dto.coverArt || '',
        creatorId: userId,
        status: status as any, 
        barcode: Math.random().toString().slice(2, 14),
        pcid: `SFF.SCI.${Math.random().toString(36).substring(2, 8).toUpperCase()}.24`,
        
        videoUrl: dto.videoUrl,
        bonusVideoUrl: dto.bonusVideoUrl,
        videoSource: dto.videoSource,
        narrator: dto.narrator,
        targetPools: dto.targetPools,
        printAssets: dto.printAssets ? (dto.printAssets as Prisma.InputJsonValue) : Prisma.JsonNull,

        tracks: dto.tracks && dto.tracks.length > 0 ? {
            create: dto.tracks.map(t => ({
                title: t.title,
                artistName: t.artistName || dto.artistName,
                audioUrl: t.audioUrl || '',
                duration: t.duration,
                genre: t.genre || dto.genre,
                subGenres: t.subGenres || dto.subGenres || [], 
                albumArt: dto.coverArt, 
                royaltySplits: t.customSplits && t.customSplits.length > 0 ? {
                    create: t.customSplits.map(s => ({
                        name: s.name,
                        sci: s.sci,
                        role: s.role,
                        share: s.share
                    }))
                } : undefined
            }))
        } : undefined,

        royaltySplits: dto.royaltySplits && dto.royaltySplits.length > 0 ? {
            create: dto.royaltySplits.map(s => ({
                name: s.name,
                sci: s.sci,
                role: s.role,
                share: s.share
            }))
        } : undefined
      }
    });

    if (dto.targetPools && dto.targetPools.length > 0) {
        await this.provisionPoolWallets(userId, dto.targetPools, dto.royaltySplits || []);
    }

    return album;
  }

  // --- LYRICS LOGIC ---

  async triggerLyricsGeneration(trackId: string, audioPath: string) {
      this.logger.log(`Queueing Independent Lyrics Gen for track ${trackId}`);
      try {
          await firstValueFrom(this.httpService.post(`${this.AI_URL}/lyrics/transcribe`, {
              trackId,
              audioPath
          }, { headers: this.aiHeaders }));
      } catch (e) {
          this.logger.error(`AI Service Lyrics trigger failed for ${trackId}`);
      }
  }

  async saveLyrics(trackId: string, lyrics: any[]) {
      this.logger.log(`Neural Lyrics received for track ${trackId}`);
      return this.prisma.track.update({
          where: { id: trackId },
          data: { lyrics: lyrics as Prisma.InputJsonValue }
      });
  }

  async updateLyrics(trackId: string, lyrics: any[]) {
      return this.prisma.track.update({
          where: { id: trackId },
          data: { lyrics: lyrics as Prisma.InputJsonValue }
      });
  }

  private async provisionPoolWallets(ownerId: string, pools: string[], splits: ContributorDto[]) {
      const territoryPools = await this.prisma.territoryPool.findMany({
          where: { code: { in: pools } }
      });

      const poolList = Array.isArray(territoryPools) ? territoryPools : [];
      const currencies = [...new Set(poolList.map((p: any) => p.currency as string))];
      
      const recipientIds = new Set<string>();
      recipientIds.add(ownerId);
      
      for (const split of splits) {
          if (split.sci && split.sci !== 'SELF') {
              const user = await this.prisma.user.findUnique({ where: { sci: split.sci } });
              if (user) recipientIds.add(user.id);
          }
      }

      for (const uid of recipientIds) {
          for (const curr of currencies) {
              const pool = poolList.find((p: any) => p.currency === curr);
              if (pool) {
                  await this.usersService.setupLocalWallets(uid, curr, pool.code);
              }
          }
      }
  }

  async redeemCode(userId: string, code: string) {
      const rc = await this.prisma.redemptionCode.findFirst({ where: { code, status: 'ACTIVE' }, include: { album: true } });
      if (!rc) throw new BadRequestException('Invalid code');

      await this.prisma.$transaction(async (tx) => {
          await tx.redemptionCode.update({ where: { id: rc.id }, data: { status: 'REDEEMED', redeemedBy: userId, redeemedAt: new Date() } });
          await tx.libraryItem.create({ data: { userId, albumId: rc.albumId, type: 'ALBUM', source: 'REDEMPTION' } });
          await tx.user.update({
              where: { id: rc.album.creatorId },
              data: { trustScore: { increment: 5 } }
          });
      });
      return { success: true };
  }

  async updatePrintAssets(userId: string, id: string, body: { front: string, back?: string }) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      const ability = this.caslAbilityFactory.createForUser(user);

      const album = await this.prisma.album.findUnique({ where: { id } });
      if (!album) throw new NotFoundException('Album not found');
      
      if (ability.cannot(Action.Update, subject('Album', album))) {
          throw new ForbiddenException('Not authorized to update this album');
      }

      return this.prisma.album.update({
          where: { id },
          data: { printAssets: body as Prisma.InputJsonValue }
      });
  }

  async linkTrackToAlbum(userId: string, trackId: string, targetAlbumId: string) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      const ability = this.caslAbilityFactory.createForUser(user);

      const track = await this.prisma.track.findUnique({ where: { id: trackId } });
      const album = await this.prisma.album.findUnique({ where: { id: targetAlbumId } });
      
      if (!track || !album) throw new BadRequestException('Content not found');
      
      // Check permissions for Album (subject)
      if (ability.cannot(Action.Update, subject('Album', album))) {
          throw new ForbiddenException('Not authorized to modify this album');
      }

      return this.prisma.track.update({
          where: { id: trackId },
          data: { albumId: targetAlbumId }
      });
  }

  async getMyContent(userId: string) {
      return this.prisma.album.findMany({
          where: { creatorId: userId },
          orderBy: { createdAt: 'desc' }
      });
  }

  async getCodeStats(userId: string) {
      const albums = await this.prisma.album.findMany({
          where: { creatorId: userId },
          select: { id: true, title: true, type: true }
      });
      const albumIds = albums.map(a => a.id);
      
      const [totalGenerated, totalRedeemed, recentBatches] = await Promise.all([
          this.prisma.redemptionCode.count({ where: { albumId: { in: albumIds } } }),
          this.prisma.redemptionCode.count({ where: { albumId: { in: albumIds }, status: 'REDEEMED' } }),
          this.prisma.redemptionCode.groupBy({
              by: ['batchId', 'albumId'],
              where: { albumId: { in: albumIds } },
              _count: { _all: true },
              orderBy: { batchId: 'desc' },
              take: 10
          })
      ]);

      const batchesWithMeta = await Promise.all(recentBatches.map(async (b) => {
          const album = albums.find(a => a.id === b.albumId);
          let date = new Date();
          if (b.batchId) {
             const firstCode = await this.prisma.redemptionCode.findFirst({ where: { batchId: b.batchId } });
             if (firstCode) date = firstCode.createdAt;
          }
          
          return {
              batchId: b.batchId,
              albumId: b.albumId,
              albumName: album?.title || 'Unknown',
              albumType: album?.type || 'ALBUM',
              count: b._count._all,
              date: date
          };
      }));

      return {
          totalGenerated,
          totalRedeemed,
          redemptionRate: totalGenerated > 0 ? (totalRedeemed / totalGenerated) * 100 : 0,
          recentBatches: batchesWithMeta
      };
  }

  async generateCodes(userId: string, dto: GenerateCodesDto) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      const ability = this.caslAbilityFactory.createForUser(user);

      const album = await this.prisma.album.findUnique({ where: { id: dto.albumId } });
      if (!album) throw new NotFoundException('Album not found');
      
      if (ability.cannot(Action.Update, subject('Album', album))) {
           throw new ForbiddenException('Not authorized to generate codes for this album');
      }

      const batchId = `BATCH-${Date.now()}`;
      const codes = [];
      for (let i = 0; i < dto.quantity; i++) {
          codes.push({
              code: `SHL-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
              albumId: dto.albumId,
              batchId: batchId,
              status: 'GENERATED' as const,
              ownerId: userId,
              pcid: `SFF.SCI.${Math.random().toString(36).substring(2, 8).toUpperCase()}.24`
          });
      }

      await this.prisma.redemptionCode.createMany({ data: codes });
      return { success: true, batchId, quantity: dto.quantity };
  }

  async getBatchCodes(userId: string, batchId: string) {
      const codes = await this.prisma.redemptionCode.findMany({
          where: { batchId },
          include: { album: true }
      });
      if (codes.length === 0) throw new BadRequestException('Batch not found');
      
      // Use CASL check on the Album associated with the batch
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      const ability = this.caslAbilityFactory.createForUser(user);
      
      if (ability.cannot(Action.Read, subject('Album', codes[0].album))) {
           throw new ForbiddenException('Not authorized');
      }

      return codes;
  }

  async validateCode(userId: string, code: string) {
      const rc = await this.prisma.redemptionCode.findFirst({
          where: { code, status: 'ACTIVE' },
          include: { album: true }
      });
      if (!rc) return { valid: false };
      return { valid: true, album: rc.album };
  }

  async purchaseContent(userId: string, albumId: string) {
      const album = await this.prisma.album.findUnique({ where: { id: albumId } });
      if (!album) throw new BadRequestException('Album not found');
      if (album.status !== 'APPROVED') throw new BadRequestException('Album not available for purchase');

      const existing = await this.prisma.libraryItem.findFirst({
          where: { userId, albumId, type: 'ALBUM' }
      });
      if (existing) throw new BadRequestException('Already owned');

      const priceStr = album.price || '0';
      const price = parseFloat(priceStr.replace(/[^0-9.]/g, ''));
      
      if (price > 0) {
          await this.walletService.charge(userId, price, 'PURCHASE', `Purchase of ${album.title}`);
      }

      await this.prisma.libraryItem.create({
          data: { userId, albumId, type: 'ALBUM', source: 'PURCHASE' }
      });

      return { success: true, message: `Successfully purchased ${album.title}` };
  }

  async exportCodes(userId: string, albumId: string) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      const ability = this.caslAbilityFactory.createForUser(user);
      
      const album = await this.prisma.album.findUnique({ where: { id: albumId } });
      if (!album) throw new NotFoundException('Album not found');

      if (ability.cannot(Action.Read, subject('Album', album))) {
          throw new ForbiddenException('Not authorized');
      }

      const codes = await this.prisma.redemptionCode.findMany({
          where: { albumId }
      });

      const header = 'Code,Status,PCID,RedeemedAt\n';
      const rows = codes.map(c => `${c.code},${c.status},${c.pcid || ''},${c.redeemedAt || ''}`).join('\n');
      return header + rows;
  }
}