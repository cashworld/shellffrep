
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AdminService } from '../admin/admin.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AntiFraudService {
  private readonly logger = new Logger(AntiFraudService.name);
  private readonly AI_URL: string;
  private readonly ADMIN_SECRET: string;
  private readonly isAiServiceEnabled: boolean;

  constructor(
      private prisma: PrismaService,
      private httpService: HttpService,
      private adminService: AdminService,
      private configService: ConfigService
  ) {
      this.AI_URL = this.configService.get<string>('AI_SERVICE_URL', 'http://ai-service:8000');
      
      try {
        this.ADMIN_SECRET = this.configService.getOrThrow<string>('ADMIN_SECRET');
        this.isAiServiceEnabled = true;
      } catch (error) {
        if (process.env.NODE_ENV === 'production') {
          throw new Error('FATAL: ADMIN_SECRET is required in production environment');
        }
        // Development fallback
        this.logger.warn('ADMIN_SECRET not set - AI fraud detection disabled in development mode');
        this.ADMIN_SECRET = 'dev-secret-insecure';
        this.isAiServiceEnabled = false;
      }
  }

  private get headers() {
      return { 'X-Admin-Secret': this.ADMIN_SECRET };
  }

  async analyzeRealtimeEntropy(userId: string, dto: any, ip: string) {
      const config = await this.adminService.getSystemConfig();
      const antiFraudConfig = config?.antiFraudConfig || {};
      
      const entropyThreshold = antiFraudConfig.entropyThreshold ?? 0.8;
      const maxClusterSize = 5; 

      if (!this.isAiServiceEnabled) {
        return { passed: true, score: 1, flags: ['AI_DISABLED'] };
      }

      try {
          // 1. Technical Jitter Analysis
          const res = await firstValueFrom(
              this.httpService.post(`${this.AI_URL}/security/analyze-stream`, {
                  userId, ip, entropy: dto.entropy || {}
              }, { 
                headers: this.headers,
                timeout: 5000 
              })
          );
          
          const analysis = res.data;
          
          // Phase 2: Dynamic Threshold Check
          if (dto.entropy?.jitter && dto.entropy.jitter < entropyThreshold) {
              analysis.passed = false;
              analysis.flags = analysis.flags || [];
              analysis.flags.push('LOW_ENTROPY_DETECTED');
          }

          // 2. Behavioral Confidence Check
          const behaviorRes = await firstValueFrom(
              this.httpService.post(`${this.AI_URL}/security/behavior-confidence`, {
                  seekCount: dto.entropy?.seekCount || 0,
                  pauseCount: dto.entropy?.pauseCount || 0,
                  jitterAvg: dto.entropy?.jitter || 1.0,
                  sessionMinutes: 10 
              }, { 
                headers: this.headers,
                timeout: 5000
              })
          );

          if (behaviorRes.data.requiresChallenge) {
              analysis.passed = false;
              analysis.flags = analysis.flags || [];
              analysis.flags.push('LOW_BEHAVIORAL_CONFIDENCE');
          }

          // 3. Sybil / Farm Cluster Check
          const user = await this.prisma.user.findUnique({ where: { id: userId } });
          if (user?.deviceAnchor) {
              const clusterSize = await this.prisma.user.count({ where: { deviceAnchor: user.deviceAnchor } });
              if (clusterSize > maxClusterSize) {
                  analysis.passed = false;
                  analysis.flags = analysis.flags || [];
                  analysis.flags.push('FARM_CLUSTER_DETECTED');
                  analysis.stepUpRequired = true; 
              }
          }

          return analysis;
      } catch (e) {
          this.logger.error('Anti-fraud check failed', e);
          // Fail open gracefully but log prominently
          this.logger.warn('AI service unavailable - allowing stream with degraded security');
          return { passed: true, score: 1, flags: ['AI_SERVICE_UNAVAILABLE'] };
      }
  }

  async getClusters(page = 1, limit = 50) {
      const safePage = Math.max(1, Math.min(page, 1000));
      const safeLimit = Math.max(1, Math.min(limit, 100));
      const skip = (safePage - 1) * safeLimit;
      
      const anchors = await this.prisma.user.groupBy({
          by: ['deviceAnchor'],
          _count: { id: true },
          where: { deviceAnchor: { not: null } },
          having: { id: { _count: { gt: 1 } } },
          take: safeLimit,
          skip: skip,
          orderBy: { _count: { id: 'desc' } }
      });

      return Promise.all(anchors.map(async (a) => {
          const users = await this.prisma.user.findMany({
              where: { deviceAnchor: a.deviceAnchor },
              select: { id: true, name: true, role: true, kycStatus: true }
          });
          return { anchor: a.deviceAnchor, size: a._count.id, users };
      }));
  }
}
