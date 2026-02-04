
import { Module } from '@nestjs/common';
import { MarketService } from './market.service';
import { VentureService } from './venture.service';
import { PatronageService } from './patronage.service'; // New
import { MarketController } from './market.controller';
import { WalletModule } from '../wallet/wallet.module';

@Module({
    imports: [WalletModule],
    controllers: [MarketController],
    providers: [MarketService, VentureService, PatronageService],
    exports: [MarketService, VentureService, PatronageService]
})
export class MarketModule {}
