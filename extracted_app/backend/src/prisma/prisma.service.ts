import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends (PrismaClient as any) implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    try {
      this.logger.log('Connecting to Database...');
      if (this.$connect) {
        await this.$connect();
        this.logger.log('Database connection established successfully.');
      } else {
        this.logger.warn('PrismaClient.$connect not found. Database features may be limited.');
      }
    } catch (e) {
      this.logger.error('Failed to connect to Database', e);
      if (process.env.NODE_ENV === 'production') {
        this.logger.error('CRITICAL: Database connection failed in production mode');
      }
    }
  }

  async onModuleDestroy() {
    if (this.$disconnect) {
      await this.$disconnect();
    }
  }

  async isConnected(): Promise<boolean> {
    try {
      if (this.$queryRaw) {
        await this.$queryRaw`SELECT 1`;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
}