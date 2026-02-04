
import { Injectable, OnModuleInit, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import * as webpush from 'web-push';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationGateway } from './notification.gateway';
import { CreateNotificationDto, CreateSubscriptionDto, NotificationType } from './dto/notification.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class NotificationService implements OnModuleInit {
  private readonly logger = new Logger(NotificationService.name);
  private isWebPushInitialized = false;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private gateway: NotificationGateway,
    @InjectQueue('notifications') private notificationQueue: Queue,
  ) {}

  onModuleInit() {
    const publicKey = this.configService.get<string>('VAPID_PUBLIC_KEY');
    const privateKey = this.configService.get<string>('VAPID_PRIVATE_KEY');
    const subject = this.configService.get<string>('VAPID_SUBJECT', 'mailto:admin@shellff.com');

    if (publicKey && privateKey) {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      this.isWebPushInitialized = true;
      this.logger.log('WebPush initialized with VAPID keys');
    } else {
      if (process.env.NODE_ENV === 'production') {
          throw new Error('FATAL: VAPID keys (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY) are missing in production configuration.');
      }
      this.logger.warn('VAPID keys missing. Push notifications disabled for this session.');
    }
  }

  async create(dto: CreateNotificationDto) {
    const dbPayload = {
      userId: dto.userId,
      type: dto.type,
      title: dto.title,
      message: dto.message,
      read: false,
      timestamp: new Date(),
    };

    const notification = await this.prisma.notification.create({
      data: dbPayload,
    });

    // Construct Rich Notification for Socket
    const richNotification = {
        ...notification,
        actors: dto.actors || [],
        targetId: dto.targetId
    };

    // 1. Send via WebSocket (Real-time in-app)
    this.gateway.sendToUser(dto.userId, 'notification', richNotification);

    // 2. Send via Web Push (Background)
    this.sendPushNotification(dto.userId, {
        title: dto.title,
        body: dto.message, // Snippet
        icon: '/icons/icon-192x192.png',
        data: { url: dto.targetId ? `/post/${dto.targetId}` : '/notifications' }
    }).catch(err => this.logger.warn(`Push failed for user ${dto.userId}: ${err.message}`));

    return notification;
  }

  async saveSubscription(userId: string, dto: CreateSubscriptionDto) {
    // 1. Rate Limit: Check max subscriptions per user to prevent DB exhaustion
    const MAX_SUBS_PER_USER = 5;
    const count = await this.prisma.pushSubscription.count({ where: { userId } });

    if (count >= MAX_SUBS_PER_USER) {
        // Delete oldest subscription to make room for new one (FIFO)
        const oldest = await this.prisma.pushSubscription.findFirst({
            where: { userId },
            orderBy: { createdAt: 'asc' }
        });
        if (oldest) {
            await this.prisma.pushSubscription.delete({ where: { id: oldest.id } });
        }
    }

    // 2. Upsert Subscription
    // Note: 'keys' contains PII/Auth data, ideally should be encrypted at rest in future.
    return this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint },
      update: {
        userId, 
        keys: JSON.parse(JSON.stringify(dto.keys)),
      },
      create: {
        userId,
        endpoint: dto.endpoint,
        keys: JSON.parse(JSON.stringify(dto.keys)),
      },
    });
  }

  async sendPushNotification(userId: string, payload: any) {
    if (!this.isWebPushInitialized) return;

    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId },
    });

    if (subscriptions.length === 0) return;

    const payloadString = JSON.stringify(payload);

    await Promise.all(subscriptions.map(async (sub) => {
      try {
        const pushConfig = {
          endpoint: sub.endpoint,
          keys: sub.keys as any,
        };
        await webpush.sendNotification(pushConfig, payloadString);
      } catch (error) {
        // 410 Gone / 404 Not Found means subscription is dead
        if (error.statusCode === 410 || error.statusCode === 404) {
          await this.prisma.pushSubscription.delete({ where: { id: sub.id } });
        } else {
          this.logger.error(`Error sending push to ${sub.endpoint}`, error);
        }
      }
    }));
  }

  async findAll(userId: string) {
    const notifs = await this.prisma.notification.findMany({
      where: { userId },
      orderBy: { timestamp: 'desc' },
      take: 50,
    });
    
    // Minimal hydration or raw return depending on schema state.
    // In production, actor details should come from a join or embedded JSON.
    return notifs.map(n => ({
        ...n,
        actors: (n as any).actors || [] 
    }));
  }

  async markAsRead(userId: string, notificationId: string) {
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { read: true },
    });
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
  }
  
  async broadcast(userIds: string[], title: string, message: string, type: string = 'info') {
      if (!Array.isArray(userIds)) throw new BadRequestException('User IDs must be an array');
      
      // Deduplicate IDs
      const uniqueIds = [...new Set(userIds)];
      
      if (uniqueIds.length === 0) {
           // If empty, assume broadcast to ALL users (limit logic in processor/admin service)
           // For safety here, we only allow explicit IDs via this method or require upstream to resolve "ALL"
           // This method expects resolved IDs to prevent accidental massive spam.
           this.logger.warn('Broadcast called with empty user list');
           return { status: 'skipped', count: 0 };
      }

      await this.notificationQueue.add('broadcast', {
          userIds: uniqueIds,
          title,
          message,
          type: type as NotificationType
      });
      return { status: 'queued', count: uniqueIds.length };
  }
}
