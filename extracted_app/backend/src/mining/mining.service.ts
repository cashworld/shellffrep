
import { Injectable, Logger, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../prisma/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AdminService } from '../admin/admin.service';
import { NotificationGateway } from '../notification/notification.gateway';
import { MiningConfig } from '../../../types';

@Injectable()
export class MiningService {
  private readonly logger = new Logger(MiningService.name);

  constructor(
    private prisma: PrismaService,
    private adminService: AdminService,
    private gateway: NotificationGateway,
    @Inject(CACHE_MANAGER) private cacheManager: Cache
  ) {}

  // Called by StreamService during Heartbeat
  async accumulate(userId: string, seconds: number) {
      // 1. Check Config
      const config = await this.adminService.getMiningConfig();
      if (!config.enabled) return { status: 'disabled' };

      // 2. Increment Pending Accumulator in Redis
      const key = `mining:pending:${userId}`;
      const earned = seconds * config.baseRate;
      
      // Atomic increment not supported well in cache-manager, use get/set
      const current = await this.cacheManager.get<number>(key) || 0;
      await this.cacheManager.set(key, current + earned, 86400 * 1000); // 24h retention

      // 3. Check User Daily Cap (Optimized: Check DB aggregated + Redis current)
      // For MVP, just check Redis accumulation for the day.
      const dailyKey = `mining:daily:${userId}:${new Date().toISOString().split('T')[0]}`;
      const dailyTotal = await this.cacheManager.get<number>(dailyKey) || 0;

      if (dailyTotal + earned > config.userDailyCap) {
          return { status: 'capped' };
      }

      await this.cacheManager.set(dailyKey, dailyTotal + earned, 86400 * 1000);
      
      return { status: 'accumulated', amount: earned };
  }

  // Cron to Flush Redis to DB (Virtual Wallet)
  @Cron(CronExpression.EVERY_HOUR)
  async processPendingMining() {
      this.logger.log("Starting Mining Settlement...");
      const config = await this.adminService.getMiningConfig();
      if (!config.enabled) return;

      // Scan keys (In prod use SCAN, here using keys for mock/small scale)
      const store = this.cacheManager.store as any;
      
      // Safety check: If running in memory mode (no Redis), getClient might not exist
      if (!store.getClient) {
          this.logger.warn("Redis client not available. Mining settlement skipped.");
          return;
      }

      const client = store.getClient();
      
      try {
          // Ensure client is connected/usable
          const keys = await client.keys('mining:pending:*');

          if (!keys || keys.length === 0) return;

          // Global Cap Check
          const globalKey = `mining:global:${new Date().toISOString().split('T')[0]}`;
          let globalMined = await this.cacheManager.get<number>(globalKey) || 0;
          if (globalMined >= config.globalDailyCap) {
              this.logger.warn("Global Mining Cap Hit. Settlement Paused.");
              return;
          }

          let batchTotal = 0;

          for (const key of keys) {
              const userId = key.split(':')[2];
              const amountStr = await client.get(key);
              const amount = parseFloat(amountStr);

              if (amount > 0) {
                  // Check User Cap Again
                  const dailyKey = `mining:daily:${userId}:${new Date().toISOString().split('T')[0]}`;
                  const dailyTotalStr = await client.get(dailyKey);
                  const dailyTotal = parseFloat(dailyTotalStr || '0');
                  
                  const safeAmount = Math.min(amount, config.userDailyCap - (dailyTotal - amount));
                  
                  if (safeAmount > 0) {
                      // DB Update
                      await this.prisma.user.update({
                          where: { id: userId },
                          data: { 
                              virtualShc: { increment: safeAmount },
                              shcStatus: { set: 'VIRTUAL' } // Ensure status set
                          }
                      });
                      
                      // Notify User
                      if (safeAmount > 0.1) {
                          this.gateway.sendToUser(userId, 'notification', {
                              type: 'MINT',
                              title: 'Mining Reward',
                              message: `You mined ${safeAmount.toFixed(4)} vSHC`,
                              timestamp: new Date()
                          });
                      }

                      batchTotal += safeAmount;
                  }

                  // Reset Pending
                  await client.del(key);
              }
          }

          // Update Global Counter
          await this.cacheManager.set(globalKey, globalMined + batchTotal, 86400 * 1000);
          this.logger.log(`Settled ${batchTotal} vSHC to ${keys.length} users.`);
      } catch (e) {
          this.logger.error("Error during mining settlement", e);
      }
  }
  
  async getLiveStats() {
      const globalKey = `mining:global:${new Date().toISOString().split('T')[0]}`;
      const totalMined = await this.cacheManager.get<number>(globalKey) || 0;
      
      const store = this.cacheManager.store as any;
      let activeMiners = 0;
      
      if (store.getClient) {
          try {
              const client = store.getClient();
              const activeKeys = await client.keys('mining:pending:*');
              activeMiners = activeKeys.length;
          } catch (e) {
              // Ignore redis errors for stats
          }
      }
      
      return {
          totalMinedToday: totalMined,
          activeMiners
      };
  }
}
