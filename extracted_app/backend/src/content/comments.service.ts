import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService, MulterFile } from '../storage/storage.service';

@Injectable()
export class CommentsService {
  constructor(
      private prisma: PrismaService,
      private storageService: StorageService
  ) {}

  async getComments(trackId: string) {
    const comments = await this.prisma.comment.findMany({
      where: { trackId },
      include: { user: { select: { id: true, name: true, avatar: true, role: true } } },
      orderBy: { createdAt: 'desc' }
    });
    
    return comments.map(c => ({
        id: c.id,
        userId: c.userId,
        userName: c.user.name,
        userAvatar: c.user.avatar,
        text: c.text,
        timestamp: c.createdAt.toISOString(),
        likes: 0,
        isCreator: c.user.role === 'creator',
        audioUrl: c.audioUrl,
        duration: c.duration
    }));
  }

  async addComment(userId: string, trackId: string, text?: string, file?: MulterFile, duration?: number) {
    let audioUrl = undefined;
    
    if (file) {
        audioUrl = await this.storageService.saveFile(file, 'voice-notes');
    }

    const comment = await this.prisma.comment.create({
      data: {
        userId,
        trackId,
        text: text || '',
        audioUrl,
        duration: duration || 0,
        createdAt: new Date()
      },
      include: { user: { select: { id: true, name: true, avatar: true, role: true } } }
    });

    return {
        id: comment.id,
        userId: comment.userId,
        userName: comment.user.name,
        userAvatar: comment.user.avatar,
        text: comment.text,
        timestamp: comment.createdAt.toISOString(),
        likes: 0,
        isCreator: comment.user.role === 'creator',
        audioUrl: comment.audioUrl,
        duration: comment.duration
    };
  }
}