




import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import { Track, Album, User } from '@prisma/client';

@Injectable()
export class CatalogService {
  constructor(
    private prisma: PrismaService,
    private aiService: AiService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache
  ) {}

  private mapTrack(track: any) {
    return {
      ...track,
      source: track.source ? track.source.toLowerCase() : 'native',
    };
  }

  private mapAlbum(album: any) {
    return {
      ...album,
      source: album.source ? album.source.toLowerCase() : 'native',
      status: album.status ? album.status.toLowerCase() : 'pending',
    };
  }

  private mapArtist(user: any) {
    return {
      id: user.id,
      name: user.name,
      avatar: user.avatar,
      verified: !!user.sci,
      followers: 0,
      genres: [],
    };
  }

  async getTaxonomy() {
      const cacheKey = 'public_taxonomy';
      const cached = await this.cacheManager.get(cacheKey);
      if (cached) return cached;

      const config = await this.prisma.systemConfig.findUnique({ where: { key: 'TAXONOMY' } });
      const taxonomy = config?.featureFlags || []; // Stored as JSON in featureFlags column

      await this.cacheManager.set(cacheKey, taxonomy, 300000); // 5 min cache
      return taxonomy;
  }

  async getStorefront(placement: string = 'DASHBOARD', userId?: string) {
      // Cache needs to be per-user if personalized, or we use a base cache + personalized overlay
      const cacheKey = `storefront_layout_${placement}`; 
      
      let structure = await this.cacheManager.get<any>(cacheKey);
      
      if (!structure) {
          const heroSlides = placement === 'DASHBOARD' ? await this.prisma.heroSlide.findMany({
              where: { isActive: true },
              orderBy: { order: 'asc' }
          }) : [];

          const segments = await this.prisma.segment.findMany({
              where: { isActive: true, placement: placement },
              orderBy: { order: 'asc' },
              include: { 
                  items: {
                      orderBy: { order: 'asc' },
                      include: { track: true, album: true }
                  } 
              }
          });
          
          // --- FALLBACK DEFAULTS IF EMPTY ---
          if (segments.length === 0) {
              if (placement === 'DISCOVER') {
                  // Default Discover Layout
                  structure = { hero: [], segments: [
                      { id: 'def-disc-1', title: 'Trending Now', isAiCurated: true, type: 'MUSIC', placement: 'DISCOVER', layout: 'list' },
                      { id: 'def-disc-2', title: 'Fresh Finds', isAiCurated: true, type: 'MUSIC', placement: 'DISCOVER', layout: 'carousel' },
                      { id: 'def-disc-3', title: 'Curator Picks', isAiCurated: false, type: 'MUSIC', placement: 'DISCOVER', layout: 'grid', items: [] } // Manual placeholder
                  ]};
              } else {
                  // Default Dashboard Layout
                  structure = { hero: heroSlides, segments: [
                      { id: 'def-dash-1', title: 'Made For You', isAiCurated: true, type: 'MUSIC', placement: 'DASHBOARD', layout: 'carousel' }
                  ]};
              }
          } else {
              structure = { hero: heroSlides, segments };
          }
          
          // Only cache if we actually found DB records, otherwise we return defaults but don't cache them permanently 
          // so real DB creations take effect immediately.
          if (segments.length > 0) await this.cacheManager.set(cacheKey, structure, 60000); 
      }

      // Dynamic Personalization Pass
      const processedSegments = await Promise.all(structure.segments.map(async (seg: any) => {
          let items: any[] = [];

          if (seg.isAiCurated) {
              const curationType = seg.type || 'MUSIC';
              const prompt = `Highly personalized ${curationType} recommendations for segment: ${seg.title}. Focus on trending independent content.`;
              
              // Pass userId to AI Service for context-aware recs
              const recommended = await this.aiService.getSmartRecommendations(prompt, userId);
              
              if (curationType === 'MUSIC') {
                  items = recommended.map(t => ({ ...this.mapTrack(t), type: 'MUSIC' }));
              } else {
                  items = recommended.map(t => ({ ...this.mapTrack(t), type: 'MUSIC' }));
              }
              
              // Fallback to random if AI yields nothing (Mock DB usually empty initially)
              if (items.length === 0) {
                  const randomTracks = await this.prisma.$queryRaw<any[]>`SELECT * FROM "Track" ORDER BY RANDOM() LIMIT 8;`;
                  items = randomTracks.map(t => ({ ...this.mapTrack(t), type: 'MUSIC' }));
              }
          } else {
              // Manual Items
              if (seg.items) {
                  items = seg.items.map((item: any) => {
                      if (item.track) return { ...this.mapTrack(item.track), type: 'MUSIC' };
                      if (item.album) return { ...this.mapAlbum(item.album), type: item.album.type };
                      return null;
                  }).filter(Boolean);
              }
          }

          return {
              id: seg.id,
              title: seg.title,
              items: items,
              isAiCurated: seg.isAiCurated,
              type: seg.type,
              layout: seg.layout || 'carousel',
              placement: seg.placement
          };
      }));

      return { hero: structure.hero, segments: processedSegments };
  }

  async search(query: string, userId?: string) {
    const cleanQuery = query.trim();
    if (!cleanQuery) return { tracks: [], albums: [], artists: [] };

    const searchStr = '%' + cleanQuery + '%';

    const [tracksRaw, albumsRaw, artistsRaw] = await Promise.all([
      this.prisma.$queryRaw<any[]>`
        SELECT t.id, t.title, t."artistName", t.duration, t.genre, t.source, t."audioUrl", t."albumArt", t."externalId", t."albumId"
        FROM "Track" t
        LEFT JOIN "Album" a ON t."albumId" = a.id
        WHERE (a.status = 'APPROVED' OR a.id IS NULL) AND (
            t.title ILIKE ${searchStr} OR 
            t."artistName" ILIKE ${searchStr} OR
            t.id = ${cleanQuery} OR
            a.pcid ILIKE ${searchStr}
        )
        LIMIT 20;`,
      this.prisma.$queryRaw<any[]>`
        SELECT id, title, "artistName", description, "coverArt", year, genre, price, barcode, status, source, type, pcid
        FROM "Album"
        WHERE status = 'APPROVED' AND (
            title ILIKE ${searchStr} OR 
            "artistName" ILIKE ${searchStr} OR
            id = ${cleanQuery} OR
            pcid ILIKE ${searchStr}
        )
        LIMIT 10;`,
      this.prisma.$queryRaw<any[]>`
        SELECT id, name, avatar, sci
        FROM "User"
        WHERE role = 'creator' AND (name ILIKE ${searchStr} OR id = ${cleanQuery} OR sci ILIKE ${searchStr})
        LIMIT 10;`
    ]);

    let tracks = tracksRaw.map(this.mapTrack);
    let albums = albumsRaw.map(this.mapAlbum);
    let artists = artistsRaw.map(this.mapArtist);

    // --- RE-RANKING INTELLIGENCE ---
    if (userId) {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (user && user.contentPreferences) {
            const prefs = user.contentPreferences as any;
            
            // Score Boosting
            albums = albums.sort((a, b) => {
                let scoreA = 0;
                let scoreB = 0;
                
                // Boost Movies if preferred
                if (prefs.movies) {
                    if (a.type === 'MOVIE') scoreA += 10;
                    if (b.type === 'MOVIE') scoreB += 10;
                }
                
                // Boost Audiobooks if preferred
                if (prefs.audiobooks) {
                     if (a.type === 'AUDIOBOOK') scoreA += 10;
                     if (b.type === 'AUDIOBOOK') scoreB += 10;
                }
                
                // Downgrade unwanted types (soft filter)
                if (!prefs.movies && (a.type === 'MOVIE')) scoreA -= 50;
                if (!prefs.movies && (b.type === 'MOVIE')) scoreB -= 50;

                return scoreB - scoreA; // Descending
            });
        }
    }

    return { tracks, albums, artists };
  }

  async getByGenre(genre: string) {
    const isAll = genre === 'All';
    const filter = isAll ? { status: 'APPROVED' } : { status: 'APPROVED', genre: { contains: genre, mode: 'insensitive' } };

    const [tracks, albums] = await Promise.all([
      this.prisma.track.findMany({ where: { album: { status: 'APPROVED' } }, take: 50 }),
      this.prisma.album.findMany({ where: filter as any, take: 20 }),
    ]);

    return { tracks: tracks.map(this.mapTrack), albums: albums.map(this.mapAlbum), artists: [] };
  }

  async getSuggestions(query: string) {
    const [tracks, artists] = await Promise.all([
      this.prisma.track.findMany({ where: { title: { contains: query, mode: 'insensitive' } }, select: { title: true }, take: 3 }),
      this.prisma.user.findMany({ where: { role: 'creator', name: { contains: query, mode: 'insensitive' } }, select: { name: true }, take: 3 }),
    ]);
    return [...new Set([...artists.map(a => a.name), ...tracks.map(t => t.title)])].slice(0, 5);
  }
}