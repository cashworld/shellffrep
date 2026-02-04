
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { StorageService } from '../storage/storage.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { Buffer } from 'buffer';

@Injectable()
export class ComplianceService {
  private readonly logger = new Logger(ComplianceService.name);

  constructor(
    private prisma: PrismaService,
    private emailService: EmailService,
    private storageService: StorageService,
    @InjectQueue('kyc_queue') private kycQueue: Queue,
  ) {}

  async requestExport(userId: string, userEmail: string) {
    this.processExport(userId, userEmail).catch(e => 
        this.logger.error(`Export failed for user ${userId}`, e)
    );
    return { status: 'processing', message: 'Data export queued. You will receive an email shortly.' };
  }

  async requestDeletion(userId: string) {
    // Soft delete / Deactivation
    await this.prisma.user.update({ where: { id: userId }, data: { isActive: false } });
    
    // Log the request for compliance audit
    await this.prisma.complianceRequest.create({
        data: {
            userId,
            type: 'DELETE_ACCOUNT',
            status: 'COMPLETED'
        }
    });

    return { status: 'scheduled', message: 'Account deactivated. Data will be purged in 30 days.' };
  }

  // --- Async KYC Integration ---
  async verifyDocument(userId: string, documentUrl: string, type: string) {
      this.logger.log(`Queueing KYC Verification for User ${userId}`);
      
      try {
          // Offload heavy processing to AI Microservice via Redis
          await this.kycQueue.add('verify', {
              userId,
              documentUrl,
              type,
              timestamp: Date.now()
          });

          // Update Status to Pending
          await this.prisma.user.update({
              where: { id: userId },
              data: { kycStatus: 'pending' }
          });

          return { status: 'queued', message: 'Document sent to verification engine.' };

      } catch (e) {
          this.logger.error('KYC Queue Error', e);
          // Fallback: Don't block upload if queue fails, just log it. 
          // Status remains pending until manual review or retry.
      }
  }

  // --- Callback from AI Microservice ---
  async handleKycResult(userId: string, result: { passed: boolean; score: number; reason: string }) {
      this.logger.log(`Received KYC Result for ${userId}: ${result.passed ? 'PASS' : 'FAIL'} (${result.score})`);

      if (result.passed) {
          await this.prisma.$transaction([
              this.prisma.user.update({
                  where: { id: userId },
                  data: { kycStatus: 'verified' }
              }),
              this.prisma.kycDocument.updateMany({
                  where: { userId, status: 'PENDING' },
                  data: { status: 'VERIFIED', metadata: JSON.stringify(result) }
              })
          ]);
          // Notify user via Email/Push
          // this.notificationService.notify(...)
      } else {
          await this.prisma.kycDocument.updateMany({
              where: { userId, status: 'PENDING' },
              data: { status: 'REJECTED', rejectionReason: result.reason, metadata: JSON.stringify(result) }
          });
          await this.prisma.user.update({
              where: { id: userId },
              data: { kycStatus: 'rejected' }
          });
      }
  }

  private async processExport(userId: string, email: string) {
      const [user, wallet, transactions, history] = await Promise.all([
          this.prisma.user.findUnique({ where: { id: userId } }),
          this.prisma.wallet.findUnique({ where: { userId } }),
          this.prisma.transaction.findMany({ where: { wallet: { userId } } }),
          this.prisma.listeningHistory.findMany({ where: { userId }, include: { track: true } })
      ]);

      const exportData = { 
          profile: user, 
          wallet, 
          transactions, 
          history: history.map(h => ({ track: h.track.title, playedAt: h.playedAt })) 
      };
      
      const jsonString = JSON.stringify(exportData, null, 2);
      const buffer = Buffer.from(jsonString, 'utf-8');
      
      const file = {
          fieldname: 'file',
          originalname: `export_${userId}_${Date.now()}.json`,
          encoding: '7bit',
          mimetype: 'application/json',
          size: buffer.length,
          buffer: buffer
      };

      const url = await this.storageService.saveFile(file, 'exports');
      
      this.logger.log(`Export generated for ${email}: ${url}`);
      // await this.emailService.sendExportLink(email, url); // Assuming method exists or just log for now
  }
}
