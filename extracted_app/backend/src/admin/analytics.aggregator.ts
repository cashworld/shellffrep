
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsAggregator {
  private readonly logger = new Logger(AnalyticsAggregator.name);
  private isRunning = false;

  constructor(private prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async aggregateDailyStats() {
    if (this.isRunning) {
        this.logger.warn('Previous aggregation still running, skipping this cycle.');
        return;
    }
    this.isRunning = true;

    try {
        this.logger.log('Starting Daily Analytics Aggregation...');
        
        // Use UTC for consistent reporting across timezones
        const now = new Date();
        const yesterday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1, 0, 0, 0, 0));
        const endOfYesterday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1, 23, 59, 59, 999));

        // 1. Count Total Streams
        const totalStreams = await this.prisma.streamLog.count({
            where: {
                timestamp: {
                    gte: yesterday,
                    lte: endOfYesterday
                }
            }
        });

        // 2. Count Active Users (Distinct users who streamed)
        const activeUsersResult = await this.prisma.$queryRaw<Array<{ count: bigint }>>`
            SELECT COUNT(DISTINCT "userId") as count 
            FROM "StreamLog" 
            WHERE timestamp >= ${yesterday} AND timestamp <= ${endOfYesterday}
        `;
        const activeUsers = parseInt(activeUsersResult[0]?.count?.toString() || '0', 10);

        // 3. Sum Revenue (Transactions)
        const revenueResult = await this.prisma.transaction.aggregate({
            where: {
                type: { in: ['PURCHASE', 'SUBSCRIPTION', 'MARKET_PURCHASE', 'BARCODE_FEE', 'PUBLISHING_FEE'] }, 
                timestamp: {
                    gte: yesterday,
                    lte: endOfYesterday
                }
            },
            _sum: { amount: true }
        });
        const totalRevenue = Number(revenueResult._sum.amount || 0);

        // 4. New Users Count
        const newUsers = await this.prisma.user.count({
            where: {
                createdAt: {
                    gte: yesterday,
                    lte: endOfYesterday
                }
            }
        });
        
        // 5. vSHC Metrics (Mining & Burn)
        const totalMinedResult = await this.prisma.user.aggregate({
            _sum: { virtualShc: true }
        });
        const totalMined = Number(totalMinedResult._sum.virtualShc || 0);

        const burnedResult = await this.prisma.transaction.aggregate({
            where: {
                type: 'VIRTUAL_SPEND',
                timestamp: { gte: yesterday, lte: endOfYesterday }
            },
            _sum: { amount: true }
        });
        const dailyBurn = Math.abs(Number(burnedResult._sum.amount || 0));

        // 6. Save to DailyMetric
        // Note: Assuming schema has fields for vSHC stats or using meta JSON. 
        // If strict schema, we might need a migration. For now, assuming basic fields exist.
        await this.prisma.dailyMetric.create({
            data: {
                date: yesterday,
                totalStreams,
                activeUsers,
                totalRevenue,
                newUsers,
                meta: { totalMined, dailyBurn } // Storing extended stats in JSON if available
            }
        });

        this.logger.log(`Aggregation Complete: ${totalStreams} streams, ${dailyBurn} vSHC burned, Total Mined: ${totalMined}`);
    } catch (e) {
        this.logger.error('Aggregation failed', e);
    } finally {
        this.isRunning = false;
    }
  }
}
