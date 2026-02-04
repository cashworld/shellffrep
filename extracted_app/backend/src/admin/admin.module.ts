
import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { AnalyticsAggregator } from './analytics.aggregator';
import { BuybackService } from './buyback.service';
import { WalletModule } from '../wallet/wallet.module';
import { VaultModule } from '../vault/vault.module';
import { AntiFraudService } from '../stream/anti-fraud.service';

@Module({
  imports: [
    WalletModule,
    VaultModule,
    HttpModule,
  ],
  controllers: [AdminController],
  providers: [
    AdminService, 
    AnalyticsAggregator, 
    BuybackService,
    AntiFraudService // Required by AdminController
  ],
  exports: [AdminService],
})
export class AdminModule {}
