
import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePlaylistDto, AddTrackDto, ToggleLikeDto, AddHistoryDto } from './dto/library.dto';

@Injectable()
export class LibraryService {
  constructor(private prisma: PrismaService) {}

  // Mock storage for collaborators until schema migration
  private playlistCollaborators = new Map<string, string[]>();

  // --- Collection (Owned Items) ---
  async getCollection(userId: string) {
    const items = await this.prisma.libraryItem.findMany({
      where: { userId },
      include: { 
        album: true,
        track: true 
      }
    });

    // Return album IDs of owned content
    return items
      .filter(item => item.albumId)
      .map(item => item.albumId);
  }

  // --- Playlists ---

  async getPlaylists(userId: string) {
    // Return playlists created by user OR where user is a collaborator
    // 1. Get owned
    const owned = await this.prisma.playlist.findMany({
      where: { creatorId: userId },
      include: { tracks: true } 
    });

    // 2. Get collaborative (Mock Logic)
    const collabIds = [];
    for (const [pId, userIds] of this.playlistCollaborators.entries()) {
        if (userIds.includes(userId)) collabIds.push(pId);
    }
    
    let collabPlaylists = [];
    if (collabIds.length > 0) {
        collabPlaylists = await this.prisma.playlist.findMany({
            where: { id: { in: collabIds } },
            include: { tracks: true }
        });
    }

    return [...owned, ...collabPlaylists].map(p => ({
        ...p,
        collaborators: this.playlistCollaborators.get(p.id) || []
    }));
  }

  async getFollowedPlaylists(userId: string) {
      return this.prisma.playlist.findMany({
          where: {
              followedBy: {
                  some: { id: userId }
              }
          },
          include: { tracks: true }
      });
  }

  async followPlaylist(userId: string, playlistId: string) {
      const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } });
      if (!playlist) throw new NotFoundException('Playlist not found');
      if (playlist.creatorId === userId) throw new ForbiddenException('Cannot follow own playlist');

      return this.prisma.playlist.update({
          where: { id: playlistId },
          data: {
              followedBy: { connect: { id: userId } }
          }
      });
  }

  async unfollowPlaylist(userId: string, playlistId: string) {
      return this.prisma.playlist.update({
          where: { id: playlistId },
          data: {
              followedBy: { disconnect: { id: userId } }
          }
      });
  }

  async createPlaylist(userId: string, dto: CreatePlaylistDto) {
    const trackConnections = dto.trackIds?.map(id => ({ id })) || [];

    return this.prisma.playlist.create({
      data: {
        title: dto.title,
        description: dto.description || '',
        creatorId: userId,
        coverArt: dto.coverArt || `https://ui-avatars.com/api/?name=${dto.title}&background=random`,
        isAiGenerated: false,
        tracks: { 
            connect: trackConnections 
        }
      },
      include: { tracks: true }
    });
  }

  async addTrackToPlaylist(userId: string, playlistId: string, dto: AddTrackDto) {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } });
    if (!playlist) throw new NotFoundException('Playlist not found');
    
    const isCollaborator = (this.playlistCollaborators.get(playlistId) || []).includes(userId);

    if (playlist.creatorId !== userId && !isCollaborator) throw new ForbiddenException('Not authorized');

    return this.prisma.playlist.update({
        where: { id: playlistId },
        data: {
            tracks: { connect: { id: dto.trackId } }
        },
        include: { tracks: true }
    });
  }

  async removeTrackFromPlaylist(userId: string, playlistId: string, trackId: string) {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } });
    if (!playlist) throw new NotFoundException('Playlist not found');
    
    const isCollaborator = (this.playlistCollaborators.get(playlistId) || []).includes(userId);
    if (playlist.creatorId !== userId && !isCollaborator) throw new ForbiddenException('Not authorized');

    return this.prisma.playlist.update({
        where: { id: playlistId },
        data: {
            tracks: { disconnect: { id: trackId } }
        },
        include: { tracks: true }
    });
  }

  async deletePlaylist(userId: string, playlistId: string) {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } });
    if (!playlist) throw new NotFoundException('Playlist not found');
    if (playlist.creatorId !== userId) throw new ForbiddenException('Not owner');

    return this.prisma.playlist.delete({
      where: { id: playlistId },
    });
  }
  
  // --- Collaboration (Mock Implementation) ---
  async addCollaborator(ownerId: string, playlistId: string, collaboratorId: string) {
      const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } });
      if (!playlist || playlist.creatorId !== ownerId) throw new ForbiddenException('Not owner');
      
      const current = this.playlistCollaborators.get(playlistId) || [];
      if (!current.includes(collaboratorId)) {
          current.push(collaboratorId);
          this.playlistCollaborators.set(playlistId, current);
      }
      return { success: true, collaborators: current };
  }

  async removeCollaborator(ownerId: string, playlistId: string, collaboratorId: string) {
      const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } });
      if (!playlist || playlist.creatorId !== ownerId) throw new ForbiddenException('Not owner');

      let current = this.playlistCollaborators.get(playlistId) || [];
      current = current.filter(id => id !== collaboratorId);
      this.playlistCollaborators.set(playlistId, current);
      return { success: true, collaborators: current };
  }

  // --- Likes ---

  async getLikes(userId: string) {
    const likes = await this.prisma.like.findMany({
      where: { userId },
    });
    return likes.map(l => l.targetId);
  }

  async toggleLike(userId: string, dto: ToggleLikeDto) {
    const existing = await this.prisma.like.findFirst({
      where: {
        userId,
        targetId: dto.targetId,
        type: dto.type,
      },
    });

    if (existing) {
      await this.prisma.like.delete({ where: { id: existing.id } });
      return { liked: false, targetId: dto.targetId };
    } else {
      await this.prisma.like.create({
        data: {
          userId,
          targetId: dto.targetId,
          type: dto.type,
        },
      });
      return { liked: true, targetId: dto.targetId };
    }
  }

  // --- History ---

  async getHistory(userId: string) {
    const history = await this.prisma.listeningHistory.findMany({
      where: { userId },
      orderBy: { playedAt: 'desc' },
      take: 50,
      include: { track: true }
    });
    // Flatten to return Tracks directly
    return history.map(h => h.track);
  }

  async addToHistory(userId: string, dto: AddHistoryDto) {
    // Delete existing entry for this track if exists (to move to top of recent list)
    await this.prisma.listeningHistory.deleteMany({
       where: { userId, trackId: dto.trackId }
    });

    return this.prisma.listeningHistory.create({
      data: {
        userId,
        trackId: dto.trackId,
        playedAt: new Date(),
      },
    });
  }
}
