import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { NotificationGateway } from './notification.gateway';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationType } from './dto/notification.dto';

@Processor('notifications')
export class NotificationProcessor {
  private readonly logger = new Logger(NotificationProcessor.name);

  constructor(
    private prisma: PrismaService,
    private gateway: NotificationGateway,
  ) {}

  @Process('broadcast')
  async handleBroadcast(job: Job<{ userIds: string[]; title: string; message: string; type: NotificationType }>) {
    const { userIds, title, message, type } = job.data;
    this.logger.log(`Processing broadcast to ${userIds.length} users...`);

    // Process in chunks to avoid overwhelming DB or Socket
    const CHUNK_SIZE = 50;
    for (let i = 0; i < userIds.length; i += CHUNK_SIZE) {
      const chunk = userIds.slice(i, i + CHUNK_SIZE);
      
      const notificationsData = chunk.map(uid => ({
        userId: uid,
        type,
        title,
        message,
        read: false,
        timestamp: new Date(),
      }));

      // Bulk Insert
      await this.prisma.notification.createMany({
        data: notificationsData,
      });

      // Bulk Socket Emit
      chunk.forEach(uid => {
        this.gateway.sendToUser(uid, 'notification', { type, title, message, timestamp: new Date() });
      });
    }

    this.logger.log(`Broadcast complete.`);
  }
}