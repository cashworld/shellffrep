
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../wallet/blockchain.service';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '../notification/dto/notification.dto';

@Injectable()
export class BuybackService {
  private readonly logger = new Logger(BuybackService.name);
  private isRunning = false;

  constructor(
    private prisma: PrismaService,
    private blockchainService: BlockchainService,
    private configService: ConfigService,
    private notificationService: NotificationService
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async executeBuyback() {
    if (this.isRunning) {
        this.logger.debug('Buyback cycle already running. Skipping.');
        return;
    }
    this.isRunning = true;
    this.logger.log('Starting Daily Buyback & Burn...');

    try {
      const buybackPercent = this.configService.get<number>('BUYBACK_PERCENT', 10);
      const adminWalletId = this.configService.get<string>('ADMIN_WALLET_ID') || 'ADMIN_LEDGER';
      const maxAutoBurn = this.configService.get<number>('MAX_AUTO_BURN_AMOUNT', 1000); // Safety threshold
      
      const revenueTypes = ['PUBLISHING_FEE', 'BARCODE_FEE', 'MARKET_FEE', 'WITHDRAWAL_FEE', 'SHOP_COMMISSION'];

      // 1. Calculate Revenue from Yesterday (UTC)
      const now = new Date();
      const yesterday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1, 0, 0, 0, 0));
      const endOfYesterday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1, 23, 59, 59, 999));
      
      const revenue = await this.prisma.transaction.aggregate({
          where: {
              type: { in: revenueTypes },
              timestamp: { gte: yesterday, lte: endOfYesterday }
          },
          _sum: { amount: true }
      });

      const totalRevenue = Number(revenue._sum.amount || 0);
      const buybackAmount = totalRevenue * (buybackPercent / 100);

      // Checks
      if (buybackAmount < 1) {
          this.logger.log('Buyback skipped: Insufficient revenue.');
          return;
      }

      if (buybackAmount > maxAutoBurn) {
          this.logger.warn(`Buyback amount $${buybackAmount} exceeds auto-burn limit ($${maxAutoBurn}). Requesting admin approval.`);
          // In a real scenario, this would create an 'ApprovalRequest' record in DB
          await this.notificationService.create({
              userId: 'u-admin', // Targeted alert
              type: NotificationType.ALERT,
              title: 'Buyback Limit Exceeded',
              message: `Daily buyback amount $${buybackAmount} exceeds auto-burn threshold. Manual approval required.`
          });
          return;
      }

      // 2. Perform Swap (SOL -> SHC)
      // This relies on BlockchainService implementing real swap logic or simulation based on env
      const shcBought = await this.blockchainService.swapSolForShc(buybackAmount);

      if (shcBought <= 0) {
          this.logger.warn('Swap returned 0 SHC. Aborting burn.');
          return;
      }

      // 3. Burn SHC
      const txHash = await this.blockchainService.burnShc(shcBought);

      // 4. Log Transaction
      await this.prisma.transaction.create({
          data: {
              walletId: adminWalletId,
              type: 'BUYBACK_BURN',
              amount: shcBought,
              currency: 'SHC',
              status: 'COMPLETED',
              txHash: txHash,
              description: `Burned ${shcBought.toFixed(2)} SHC from $${buybackAmount.toFixed(2)} revenue (${buybackPercent}%)`
          }
      });

      this.logger.log(`Buyback Complete. Burned: ${shcBought} SHC`);

    } catch (e) {
      this.logger.error('Buyback failed', e);
    } finally {
      this.isRunning = false;
    }
  }
}
