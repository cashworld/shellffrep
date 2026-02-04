
import { Module } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { CatalogController } from './catalog.controller';
import { AiModule } from '../ai/ai.module';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [
      AiModule,
      JwtModule.register({}) // Just for decoding, verify not needed here as we use headers
  ],
  controllers: [CatalogController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
