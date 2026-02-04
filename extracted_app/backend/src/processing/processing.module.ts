import { Module } from '@nestjs/common';
import { ProcessingService } from './processing.service';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [StorageModule],
  providers: [ProcessingService],
  exports: [ProcessingService],
})
export class ProcessingModule {}