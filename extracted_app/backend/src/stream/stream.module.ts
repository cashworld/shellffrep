
import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { StreamService } from './stream.service';
import { StreamController } from './stream.controller';
import { WalletModule } from '../wallet/wallet.module';
import { RoyaltyService } from './royalty.service';
import { AntiFraudService } from './anti-fraud.service';
import { MiningModule } from '../mining/mining.module';
import { AdminModule } from '../admin/admin.module';

@Module({
  imports: [
    WalletModule, 
    MiningModule,
    AdminModule, // Required for AntiFraudService -> AdminService
    HttpModule   // Required for AntiFraudService -> HttpService
  ],
  controllers: [StreamController],
  providers: [StreamService, RoyaltyService, AntiFraudService],
})
export class StreamModule {}
