
import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { ProcessingService } from '../processing/processing.service';
import { PrismaService } from '../prisma/prisma.service';
import { ContentService } from './content.service';

@Processor('audio')
export class AudioProcessor {
  private readonly logger = new Logger(AudioProcessor.name);

  constructor(
    private processingService: ProcessingService,
    private prisma: PrismaService,
    private contentService: ContentService
  ) {}

  @Process('transcode')
  async handleTranscode(job: Job<{ trackId: string; fileKey: string }>) {
    const { trackId, fileKey } = job.data;
    this.logger.log(`Starting transcoding job for track ${trackId} (Job: ${job.id})`);

    try {
      // 1. Process via FFmpeg (Duration, Optimization, Waveform)
      const processed = await this.processingService.processAudio(fileKey);

      // 2. Update Database with Final Metadata
      await this.prisma.track.update({
        where: { id: trackId },
        data: {
          audioUrl: processed.optimizedKey,
          duration: Math.round(processed.duration),
        },
      });

      // 3. Trigger Independent Lyrics Generation (Async task for AI Service)
      // Pass the optimized key or a temp path
      await this.contentService.triggerLyricsGeneration(trackId, processed.optimizedKey);

      this.logger.log(`Transcoding complete for track ${trackId}`);
    } catch (e) {
      this.logger.error(`Transcoding failed for track ${trackId}`, e);
      throw e;
    }
  }
}
