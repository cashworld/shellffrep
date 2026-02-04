import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { ContentService } from './content.service';
import { ContentController } from './content.controller';
import { CommentsService } from './comments.service';
import { CommentsController } from './comments.controller';
import { ProcessingModule } from '../processing/processing.module';
import { AudioProcessor } from './audio.processor';
import { MirrorProcessor } from './mirror.processor';
import { StorageModule } from '../storage/storage.module';
import { WalletModule } from '../wallet/wallet.module';
import { AdminModule } from '../admin/admin.module';
import { UsersModule } from '../users/users.module';
import { CaslModule } from '../casl/casl.module';

@Module({
  imports: [
    ProcessingModule,
    StorageModule,
    WalletModule,
    AdminModule,
    UsersModule,
    CaslModule,
    BullModule.registerQueue({
      name: 'audio',
    }),
    BullModule.registerQueue({
      name: 'mirror',
    }),
  ],
  controllers: [ContentController, CommentsController],
  providers: [ContentService, CommentsService, AudioProcessor, MirrorProcessor],
})
export class ContentModule {}