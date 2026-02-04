
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from './blockchain.service';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '../notification/dto/notification.dto';

@Injectable()
export class DepositScanner {
  private readonly logger = new Logger(DepositScanner.name);
  private isScanning = false;
  private readonly BATCH_SIZE = 20; 
  private readonly DUST_THRESHOLD = 0.05; 
  private readonly LEGACY_ENABLED = false; // Disable legacy scanner as we migrated to Helius

  constructor(
    private prisma: PrismaService,
    private blockchainService: BlockchainService,
    private notificationService: NotificationService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async handleCron() {
    if (!this.LEGACY_ENABLED) return;

    if (this.isScanning) {
        this.logger.debug('Previous scan still in progress. Skipping this cycle.');
        return;
    }
    this.isScanning = true;
    this.logger.debug('Starting legacy deposit scan cycle...');

    try {
      let skip = 0;
      let hasMore = true;

      while (hasMore) {
          const wallets = await this.prisma.wallet.findMany({
            where: {
              depositAddress: { not: null },
              encryptedPrivKey: { not: null } // Only scan legacy wallets with keys
            },
            take: this.BATCH_SIZE,
            skip: skip,
            orderBy: { userId: 'asc' }
          });

          if (wallets.length < this.BATCH_SIZE) {
              hasMore = false;
          } else {
              skip += this.BATCH_SIZE;
          }

          const results = await Promise.allSettled(wallets.map(w => this.processWallet(w)));
          
          await new Promise(r => setTimeout(r, 1000));
      }
    } catch (e) {
      this.logger.error('Critical error during deposit scan loop', e);
    } finally {
      this.isScanning = false;
    }
  }

  private async processWallet(wallet: any) {
      try {
        if (!wallet.depositAddress || !wallet.encryptedPrivKey) return;
        const onChainBalance = await this.blockchainService.getSolBalance(wallet.depositAddress);

        if (onChainBalance >= this.DUST_THRESHOLD) {
            this.logger.log(`Found ${onChainBalance} SOL in legacy ${wallet.depositAddress}. Sweeping...`);
            const sweepResult = await this.blockchainService.sweepSol(wallet.encryptedPrivKey);

            if (sweepResult) {
                const existingTx = await this.prisma.transaction.findFirst({
                    where: { txHash: sweepResult.signature }
                });

                if (existingTx) return;

                await this.prisma.$transaction(async (tx) => {
                    await tx.wallet.update({
                        where: { id: wallet.id },
                        data: { sol: { increment: sweepResult.amount } }
                    });

                    await tx.transaction.create({
                        data: {
                            walletId: wallet.id,
                            type: 'DEPOSIT',
                            amount: sweepResult.amount,
                            currency: 'SOL',
                            status: 'COMPLETED',
                            method: 'SOLANA_LEGACY',
                            txHash: sweepResult.signature,
                            description: `Deposit via Legacy ${wallet.depositAddress}`
                        }
                    });
                });

                await this.notificationService.create({
                    userId: wallet.userId,
                    type: NotificationType.SUCCESS,
                    title: 'Legacy Deposit Received',
                    message: `You have successfully deposited ${sweepResult.amount.toFixed(4)} SOL via legacy address.`
                });
            }
        }
      } catch (e) {
          this.logger.error(`Failed to process legacy wallet ${wallet.id}`, e);
      }
  }
}
