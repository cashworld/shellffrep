
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { promises as fs } from 'fs';
import * as path from 'path';

@Injectable()
export class CleanupService {
  private readonly logger = new Logger(CleanupService.name);

  @Cron(CronExpression.EVERY_HOUR)
  async handleTempCleanup() {
    this.logger.debug('Starting temporary file cleanup...');
    
    const tempDir = path.join((process as any).cwd(), 'uploads', 'temp');
    
    try {
      try {
          await fs.access(tempDir);
      } catch {
          // Directory doesn't exist, nothing to clean
          return;
      }

      const files = await fs.readdir(tempDir);
      const now = Date.now();
      let deletedCount = 0;

      for (const file of files) {
        const filePath = path.join(tempDir, file);
        try {
            const stats = await fs.stat(filePath);
            const age = now - stats.mtimeMs;
            
            // Delete files older than 2 hours (7200000 ms) to clean up abandoned chunk uploads
            if (age > 7200000) {
                await fs.unlink(filePath);
                deletedCount++;
            }
        } catch (e) {
            this.logger.warn(`Failed to stat/delete file ${file}: ${e.message}`);
        }
      }

      if (deletedCount > 0) {
        this.logger.log(`Cleaned up ${deletedCount} stale files from temp storage.`);
      }
    } catch (e) {
      this.logger.error('Error during temp cleanup', e);
    }
  }
}
