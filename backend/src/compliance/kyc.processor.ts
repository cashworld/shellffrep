import { Process, Processor } from '@nestjs/bull';
import { Logger, Inject } from '@nestjs/common';
import { Job } from 'bull';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Processor('kyc_queue')
export class KycProcessor {
  private readonly logger = new Logger(KycProcessor.name);
  private readonly ADMIN_SECRET = process.env.ADMIN_SECRET || 'secure_admin_secret';

  constructor(private readonly httpService: HttpService) {}

  @Process('verify')
  async handleVerify(job: Job<{ userId: string; documentUrl: string; type: string; timestamp: number }>) {
    this.logger.log(`Processing KYC Job for User: ${job.data.userId}`);

    try {
      // Send to AI Service
      const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://ai-service:8000';
      
      const payload = {
          userId: job.data.userId,
          documentUrl: job.data.documentUrl,
          type: job.data.type
      };

      await firstValueFrom(
          this.httpService.post(`${aiServiceUrl}/analyze`, payload, {
              headers: { 'X-Admin-Secret': this.ADMIN_SECRET }
          })
      );

      this.logger.log(`Sent to AI service successfully.`);
    } catch (e) {
      this.logger.error(`Failed to send to AI service: ${e.message}`, e.stack);
      // Fail the job so it can be retried by Bull
      throw e; 
    }
  }
}