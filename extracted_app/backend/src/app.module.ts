

import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { BullModule } from '@nestjs/bull';
import { CacheModule } from '@nestjs/cache-manager';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { ServeStaticModule } from '@nestjs/serve-static';
import * as redisStore from 'cache-manager-redis-store';
import { join } from 'path';

import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { CatalogModule } from './catalog/catalog.module';
import { ContentModule } from './content/content.module';
import { WalletModule } from './wallet/wallet.module';
import { StreamModule } from './stream/stream.module';
import { AdminModule } from './admin/admin.module';
import { LibraryModule } from './library/library.module';
import { NotificationModule } from './notification/notification.module';
import { StorageModule } from './storage/storage.module';
import { ProcessingModule } from './processing/processing.module';
import { EmailModule } from './email/email.module';
import { AiModule } from './ai/ai.module';
import { ComplianceModule } from './compliance/compliance.module';
import { AdsModule } from './ads/ads.module';
import { VaultModule } from './vault/vault.module';
import { MarketModule } from './market/market.module';
import { SocialModule } from './social/social.module';
import { CaslModule } from './casl/casl.module';
import { MiningModule } from './mining/mining.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ServeStaticModule.forRoot({
      // Points to the sibling folder created by the root build process
      rootPath: join((process as any).cwd(), 'dist-frontend'),
      exclude: ['/api/(.*)'],
      serveRoot: '/',
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 100,
    }]),
    CacheModule.registerAsync({
      isGlobal: true,
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        store: redisStore as unknown as any,
        host: configService.get('REDIS_HOST', 'localhost'),
        port: configService.get('REDIS_PORT', 6379),
        ttl: 300000, // 5 minutes
      }),
      inject: [ConfigService],
    }),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        redis: {
          host: configService.get('REDIS_HOST', 'localhost'),
          port: configService.get('REDIS_PORT', 6379),
        },
      }),
      inject: [ConfigService],
    }),
    PrismaModule,
    CaslModule, // Added CASL
    AuthModule,
    UsersModule,
    CatalogModule,
    ContentModule,
    WalletModule,
    StreamModule,
    AdminModule,
    LibraryModule,
    NotificationModule,
    StorageModule,
    ProcessingModule,
    EmailModule,
    AiModule,
    ComplianceModule,
    AdsModule,
    VaultModule,
    MarketModule,
    SocialModule,
    MiningModule // New Mining Module
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}