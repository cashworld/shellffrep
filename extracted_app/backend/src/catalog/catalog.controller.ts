


import { Controller, Get, Query, Param, Headers } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { AiService } from '../ai/ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';

@ApiTags('Catalog')
@Controller('catalog')
export class CatalogController {
  constructor(
      private readonly catalogService: CatalogService,
      private readonly aiService: AiService,
      private readonly prisma: PrismaService,
      private readonly jwtService: JwtService
  ) {}

  private extractUserId(authHeader?: string): string | undefined {
      if (!authHeader) return undefined;
      try {
          const token = authHeader.replace('Bearer ', '');
          const decoded = this.jwtService.decode(token) as any;
          return decoded?.sub; // 'sub' is standard for userId in JWTStrategy
      } catch (e) {
          return undefined;
      }
  }
  
  @Get('taxonomy')
  @ApiOperation({ summary: 'Get dynamic genre taxonomy' })
  async getTaxonomy() {
      return this.catalogService.getTaxonomy();
  }

  @Get('storefront')
  @ApiOperation({ summary: 'Get page layout (Hero, Segments) based on placement' })
  @ApiQuery({ name: 'placement', required: false, enum: ['DASHBOARD', 'DISCOVER'] })
  async getStorefront(@Query('placement') placement: string, @Headers('authorization') auth?: string) {
      const userId = this.extractUserId(auth);
      return this.catalogService.getStorefront(placement || 'DASHBOARD', userId);
  }

  @Get('search')
  @ApiOperation({ summary: 'Search tracks, albums, and artists' })
  @ApiQuery({ name: 'q', required: true, description: 'Search query' })
  async search(@Query('q') query: string, @Headers('authorization') auth?: string) {
    const userId = this.extractUserId(auth);
    return this.catalogService.search(query || '', userId);
  }

  @Get('search/semantic')
  @ApiOperation({ summary: 'AI Vector Search for Tracks' })
  @ApiQuery({ name: 'q', required: true })
  async semanticSearch(@Query('q') query: string) {
      const trackIds = await this.aiService.findSimilarTracks(query);
      const tracks = await this.prisma.track.findMany({
          where: { id: { in: trackIds } }
      });
      return trackIds.map(id => tracks.find(t => t.id === id)).filter(Boolean);
  }

  @Get('genre/:genre')
  @ApiOperation({ summary: 'Get content by genre' })
  async getByGenre(@Param('genre') genre: string) {
    return this.catalogService.getByGenre(genre);
  }

  @Get('suggestions')
  @ApiOperation({ summary: 'Get search suggestions' })
  @ApiQuery({ name: 'q', required: true })
  async getSuggestions(@Query('q') query: string) {
    return this.catalogService.getSuggestions(query || '');
  }
  
  @Get('artist/:id')
  @ApiOperation({ summary: 'Get artist details' })
  async getArtist(@Param('id') id: string) {
      // Simple lookup for artist profile from User table
      const user = await this.prisma.user.findUnique({
          where: { id },
          select: { id: true, name: true, avatar: true, sci: true }
      });
      if (!user) return null;
      return {
          id: user.id,
          name: user.name,
          avatar: user.avatar,
          bio: 'Verified Creator', // Default bio for now
          verified: !!user.sci,
          coverImage: `https://ui-avatars.com/api/?name=${user.name}&background=121212&color=fff&size=512`,
          genres: []
      };
  }
}
