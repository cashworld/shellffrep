
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';
import { WalletService } from './wallet.service';
import { WalletController } from './wallet.controller';
import { WebhookController } from './webhook.controller';
import { BlockchainService } from './blockchain.service';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [
    NotificationModule,
    ConfigModule,
    // Security: Register Queue Async to ensure Redis credentials are loaded from ConfigService
    BullModule.registerQueueAsync({
      name: 'wallet_queue',
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        redis: {
          host: configService.get('REDIS_HOST', 'localhost'),
          port: configService.get('REDIS_PORT', 6379),
          password: configService.get('REDIS_PASSWORD'),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [WalletController, WebhookController],
  providers: [
    WalletService, 
    BlockchainService
    // DepositScanner // REMOVED: Migrated to Helius Webhooks for security and efficiency.
  ],
  exports: [WalletService, BlockchainService],
})
export class WalletModule {}
