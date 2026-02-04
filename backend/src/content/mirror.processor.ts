
import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { StorageService } from '../storage/storage.service';
import { IpfsService } from '../storage/ipfs.service';
import { PrismaService } from '../prisma/prisma.service';

@Processor('mirror')
export class MirrorProcessor {
  private readonly logger = new Logger(MirrorProcessor.name);

  constructor(
    private storageService: StorageService,
    private ipfsService: IpfsService,
    private prisma: PrismaService,
  ) {}

  @Process('sync-file')
  async handleSync(job: Job<{ entityId: string, type: 'album' | 'track', fileKey: string }>) {
    const { entityId, type, fileKey } = job.data;
    
    // Skip external content
    if (fileKey.startsWith('http') && !fileKey.includes('amazonaws')) {
        return;
    }

    this.logger.log(`Starting IPFS mirror for ${type} ${entityId}`);

    try {
      // 1. Fetch file from S3 (Buffer)
      const buffer = await this.storageService.getFile(fileKey);
      const filename = `${type}_${entityId}_${Date.now()}`;

      // 2. Upload to IPFS
      const cid = await this.ipfsService.uploadFile(buffer, filename);

      if (cid) {
          // 3. Update DB
          if (type === 'album') {
              await this.prisma.album.update({
                  where: { id: entityId },
                  data: { ipfsCid: cid }
              });
          } else {
              await this.prisma.track.update({
                  where: { id: entityId },
                  data: { ipfsCid: cid }
              });
          }
          this.logger.log(`Synced ${type} ${entityId} to IPFS: ${cid}`);
      }
    } catch (e) {
      this.logger.error(`Failed to sync ${entityId} to IPFS`, e);
      // Optional: throw e to retry via Bull
    }
  }
}
