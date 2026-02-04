
import { Module } from '@nestjs/common';
import { StorageService } from './storage.service';
import { StorageController } from './storage.controller';
import { IpfsService } from './ipfs.service';
import { CleanupService } from './cleanup.service';

@Module({
  controllers: [StorageController],
  providers: [StorageService, IpfsService, CleanupService],
  exports: [StorageService, IpfsService],
})
export class StorageModule {}