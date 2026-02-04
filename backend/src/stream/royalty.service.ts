
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../wallet/blockchain.service';
import { VentureService } from '../market/venture.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class RoyaltyService {
  private readonly logger = new Logger(RoyaltyService.name);
  private isProcessing = false;

  constructor(
      private prisma: PrismaService,
      private blockchainService: BlockchainService,
      private ventureService: VentureService
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async processRoyalties() {
    if (this.isProcessing) return;
    this.isProcessing = true;
    this.logger.log('Starting Decentralized Royalty Distribution...');

    try {
      const config = await this.prisma.systemConfig.findUnique({ where: { key: 'GLOBAL' } });
      const s2eConfig = (config?.s2eConfig as any) || { creatorRatePerStream: 1.0, adminFeePercent: 5 };
      const rate = Number(s2eConfig.creatorRatePerStream); 
      const adminFeePercent = Number(s2eConfig.adminFeePercent);

      const unprocessedLogs = await this.prisma.streamLog.findMany({
        where: {
          isRoyaltyProcessed: false,
          track: { source: 'NATIVE' }
        },
        include: {
          track: { include: { album: true } }
        },
        take: 1000
      });

      if (unprocessedLogs.length === 0) {
        this.isProcessing = false;
        return;
      }

      const payouts = new Map<string, number>(); 
      const venturePayouts = new Map<string, number>(); // Venture Wallet ID -> Amount (Global USD Assumed for simplicity in this stream log)
      const processedLogIds: string[] = [];

      // Cache legacy ventures to optimize loop
      // Map<CreatorId, LegacyVenture>
      const legacyCache = new Map<string, any>();

      for (const log of unprocessedLogs) {
        const albumId = log.track.albumId;
        const creatorId = log.track.album.creatorId;

        // --- AUTOMATED PROJECT VENTURE PIPE (Album specific) ---
        const linkedVenture = await this.prisma.venture.findFirst({
            where: { contentId: albumId, status: { in: ['ACTIVE', 'PUBLISHED'] } }
        });

        // Base math
        const gross = rate;
        const fee = gross * (adminFeePercent / 100);
        let netForDistribution = gross - fee;

        if (linkedVenture) {
            const divertPct = linkedVenture.yieldDivertPercent || 20;
            const divertAmount = netForDistribution * (divertPct / 100);
            
            netForDistribution -= divertAmount;
            
            await this.ventureService.injectYield(linkedVenture.id, divertAmount, 'Automated Stream Yield');
        }

        // --- LEGACY KEY CHECK (Creator specific) ---
        let legacyVenture = legacyCache.get(creatorId);
        if (legacyVenture === undefined) {
             legacyVenture = await this.prisma.venture.findFirst({
                where: {
                    beneficiaryId: creatorId,
                    scope: 'CREATOR',
                    status: { in: ['ACTIVE', 'PUBLISHED'] }
                },
                include: { wallet: true }
            });
            legacyCache.set(creatorId, legacyVenture || null);
        }

        // Apply Legacy Split if exists
        let creatorShare = netForDistribution;
        if (legacyVenture && legacyVenture.wallet) {
            const incomeRules = legacyVenture.incomeConfig as any;
            // Only apply if classA (Internal) is enabled and valid
            if (incomeRules?.classA?.enabled !== false) {
                 const splitPct = incomeRules?.classA?.share || 10; // Default 10%
                 const investorShare = netForDistribution * (splitPct / 100);
                 creatorShare = netForDistribution - investorShare;
                 
                 // Accumulate for Venture Treasury (USD assumed as base of stream rate)
                 // In a real multi-currency log, we'd need to check log.territory/currency
                 venturePayouts.set(legacyVenture.wallet.id, (venturePayouts.get(legacyVenture.wallet.id) || 0) + investorShare);
            }
        }

        // Standard Split Logic for remaining Creator Share
        let splits = await this.prisma.royaltySplit.findMany({ where: { trackId: log.trackId } });
        if (splits.length === 0) {
            splits = await this.prisma.royaltySplit.findMany({ where: { albumId: albumId, trackId: null } });
        }

        if (splits.length > 0) {
            for (const split of splits) {
                let recipientId = null;
                if (split.sci === 'SELF' || !split.sci) recipientId = creatorId;
                else {
                    const user = await this.prisma.user.findUnique({ where: { sci: split.sci } });
                    if (user) recipientId = user.id;
                }

                if (recipientId) {
                    const shareAmount = creatorShare * (Number(split.share) / 100);
                    payouts.set(recipientId, (payouts.get(recipientId) || 0) + shareAmount);
                }
            }
        } else {
            payouts.set(creatorId, (payouts.get(creatorId) || 0) + creatorShare);
        }

        processedLogIds.push(log.id);
      }

      // Execution
      await this.prisma.$transaction(async (tx) => {
        // Credit Creators
        for (const [userId, amount] of payouts.entries()) {
            await tx.wallet.update({ 
                where: { userId }, 
                data: { shc: { increment: amount } } // Streaming default to SHC or Fiat based on config, assume SHC for mining
            });
            await tx.transaction.create({
                data: {
                    wallet: { connect: { userId } },
                    type: 'ROYALTY',
                    amount: amount,
                    currency: 'SHC',
                    status: 'COMPLETED',
                    description: 'Streaming Royalties'
                }
            });
        }

        // Credit Legacy Treasuries (Fiat/USD usually)
        // If stream rate is SHC, credit SHC. If USD, credit Fiat. 
        // Based on s2eConfig being SHC mining usually, but let's assume it's Fiat revenue for this Legacy logic as per "Income" context.
        // For this implementation, we treat rate as USD value.
        for (const [walletId, amount] of venturePayouts.entries()) {
             await tx.wallet.update({
                 where: { id: walletId },
                 data: { fiat: { increment: amount } } // Crediting Global USD to Treasury
             });
             // No transaction log needed for internal accumulation until Distribution? Or log it.
        }

        if (processedLogIds.length > 0) {
            await tx.streamLog.updateMany({ where: { id: { in: processedLogIds } }, data: { isRoyaltyProcessed: true } });
        }
      });

      this.logger.log(`Royalty Run Complete. Processed ${processedLogIds.length} streams.`);

    } catch (e) {
      this.logger.error('Royalty processing failed', e);
    } finally {
      this.isProcessing = false;
    }
  }
}
