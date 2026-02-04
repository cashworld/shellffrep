
import { Module } from '@nestjs/common';
import { SocialService } from './social.service';
import { SocialController } from './social.controller';
import { AdsModule } from '../ads/ads.module';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [AdsModule, AiModule],
  controllers: [SocialController],
  providers: [SocialService],
  exports: [SocialService],
})
export class SocialModule {}
