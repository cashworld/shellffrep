
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { HttpModule } from '@nestjs/axios';
import { ComplianceService } from './compliance.service';
import { ComplianceController } from './compliance.controller';
import { KycProcessor } from './kyc.processor';
import { WalletModule } from '../wallet/wallet.module';
import { EmailModule } from '../email/email.module';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [
    HttpModule,
    WalletModule, 
    EmailModule,
    StorageModule,
    BullModule.registerQueue({
      name: 'kyc_queue',
    }),
  ],
  controllers: [ComplianceController],
  providers: [ComplianceService, KycProcessor],
  exports: [ComplianceService], 
})
export class ComplianceModule {}
