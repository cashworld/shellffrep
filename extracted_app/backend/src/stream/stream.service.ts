
import { Injectable, Logger, ForbiddenException, Inject, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AntiFraudService } from './anti-fraud.service';
import { TrackStreamDto, StreamEventType, CreateReactionDto } from './dto/stream.dto';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { NotificationGateway } from '../notification/notification.gateway';
import { WalletService } from '../wallet/wallet.service';
import { MiningService } from '../mining/mining.service';

@Injectable()
export class StreamService {
  private readonly logger = new Logger(StreamService.name);

  constructor(
    private prisma: PrismaService,
    private antiFraudService: AntiFraudService,
    private gateway: NotificationGateway,
    private walletService: WalletService,
    private miningService: MiningService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache
  ) {}

  async logStream(userId: string, dto: TrackStreamDto, ip: string, deviceId: string) {
    if (!userId || !dto.trackId || !deviceId) {
      throw new BadRequestException('Missing required parameters');
    }

    const registryKey = `active_stream:${userId}`;
    
    if (dto.partyId) {
        const partyKey = `party:${dto.partyId}`;
        const isActive = await this.cacheManager.get(partyKey);
        if (isActive) {
            return { status: 'logged', mode: 'party_listener' };
        }
    }

    if (dto.event === StreamEventType.START) {
        const activeDeviceId = await this.cacheManager.get<string>(registryKey);
        if (activeDeviceId && activeDeviceId !== deviceId) {
            this.gateway.sendToUser(userId, 'force_pause', { originDeviceId: deviceId });
        }

        try {
            const clusterCheck = await this.antiFraudService.analyzeRealtimeEntropy(userId, {}, ip);
            if (clusterCheck?.stepUpRequired) {
                return { status: 'denied', reason: 'STEP_UP_REQUIRED', challengeType: 'OTRC' };
            }
        } catch (error) {
            this.logger.error('Fraud check failed, allowing stream', error);
        }

        await this.cacheManager.set(registryKey, deviceId, 7200 * 1000); 
    }

    if (dto.event === StreamEventType.HEARTBEAT) {
        const entropyKey = `entropy:${userId}:${deviceId}`;
        const history: number[] = await this.cacheManager.get(entropyKey) || [];
        const currentJitter = (dto as any).entropy?.jitter || 0;
        
        const newHistory = [...history.slice(-9), currentJitter];
        await this.cacheManager.set(entropyKey, newHistory, 3600 * 1000);

        try {
            const analysis = await this.antiFraudService.analyzeRealtimeEntropy(userId, {
                ...dto,
                entropy: { ...(dto as any).entropy, jitterHistory: newHistory }
            }, ip);

            if (analysis && !analysis.passed) {
                await this.cacheManager.set(`flagged:${userId}`, analysis, 86400 * 1000);
                if (analysis.stepUpRequired) {
                    return { status: 'denied', reason: 'BEHAVIORAL_CHALLENGE' };
                }
            } else {
                await this.miningService.accumulate(userId, 10);
            }
        } catch (error) {
            this.logger.error('Entropy analysis failed, continuing', error);
            await this.miningService.accumulate(userId, 10);
        }
    }

    if (dto.event === StreamEventType.END) {
        await this.cacheManager.del(registryKey);
    }

    return { status: 'logged' };
  }

  async getStats(userId: string) {
    if (!userId) {
      throw new BadRequestException('User ID required');
    }

    const count = await this.prisma.streamLog.count({ 
      where: { userId, eventType: 'end' } 
    });
    return { totalStreams: count };
  }

  async postReaction(userId: string, dto: CreateReactionDto) {
      if (!userId || !dto.trackId || !dto.emoji) {
        throw new BadRequestException('Missing required fields');
      }

      if (dto.isPremium) {
          try {
              await this.walletService.charge(userId, 5, 'PURCHASE', 'Premium Reaction (Golden Fire)');
          } catch (e) {
              throw new BadRequestException("Insufficient SHC for premium reaction.");
          }
      }

      let userName = 'User';
      try {
        const user = await this.prisma.user.findUnique({
          where: { id: userId },
          select: { name: true }
        });
        userName = user?.name || 'User';
      } catch (error) {
        this.logger.warn('Could not fetch user name for reaction', error);
      }

      const reaction = {
          id: `react-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          userId,
          userName,
          ...dto,
          createdAt: Date.now()
      };

      const key = `reactions:${dto.trackId}`;
      const existing: any[] = await this.cacheManager.get(key) || [];
      existing.push(reaction);
      if (existing.length > 100) existing.shift();
      await this.cacheManager.set(key, existing, 86400 * 1000);

      return reaction;
  }

  async getReactions(trackId: string) {
      if (!trackId) {
        throw new BadRequestException('Track ID required');
      }

      const key = `reactions:${trackId}`;
      const reactions = await this.cacheManager.get(key);
      return reactions || [];
  }

  async createParty(hostId: string, trackId: string) {
      if (!hostId || !trackId) {
        throw new BadRequestException('Host ID and Track ID required');
      }

      const partyId = `party-${Date.now()}`;
      const partyData = {
          id: partyId,
          hostId,
          trackId,
          isPlaying: true,
          timestamp: 0,
          listeners: 1
      };
      await this.cacheManager.set(`party:${partyId}`, partyData, 3600 * 1000);
      return partyData;
  }

  async getParty(partyId: string) {
      if (!partyId) {
        throw new BadRequestException('Party ID required');
      }

      const party = await this.cacheManager.get(`party:${partyId}`);
      if (!party) {
        throw new BadRequestException('Party not found or expired');
      }
      return party;
  }
}
