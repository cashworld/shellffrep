


import { Track, Album, Artist, HeroSlide, StorefrontSegment, FeatureFlags, TaxonomyNode } from '../types';
import { apiClient } from './api';
import { HERO_SLIDES, MOCK_TRACKS, MOCK_ALBUMS, MOCK_ARTISTS, INITIAL_STOREFRONT_LAYOUT, INITIAL_TAXONOMY } from '../constants'; 

export interface SearchResults {
  tracks: Track[];
  albums: Album[];
  artists: Artist[];
}

export interface StorefrontData {
    hero: HeroSlide[];
    segments: StorefrontSegment[];
}

export const catalogService = {
  getStorefront: async (placement: 'DASHBOARD' | 'DISCOVER' = 'DASHBOARD'): Promise<StorefrontData> => {
      try {
          const data = await apiClient.get<any>(`/catalog/storefront?placement=${placement}`);
          if (!data || !data.segments || data.segments.length === 0) {
              throw new Error("Empty storefront from API");
          }
          return {
              hero: data.hero && data.hero.length > 0 ? data.hero : (placement === 'DASHBOARD' ? HERO_SLIDES : []),
              segments: data.segments || []
          };
      } catch (e) {
          console.warn("[Catalog] API Fetch failed, loading fallback layout.", e);
          const localOverride = localStorage.getItem('shellff_storefront_overrides');
          let allSegments = INITIAL_STOREFRONT_LAYOUT;
          
          if (localOverride) {
              try {
                  allSegments = JSON.parse(localOverride);
              } catch (parseErr) {
                  console.error("Corrupt storefront override", parseErr);
              }
          }

          const filtered = allSegments.filter(s => s.placement === placement).map(s => {
              if (s.isAiCurated && (!s.items || s.items.length === 0)) {
                  if (s.type === 'MUSIC') s.items = [MOCK_TRACKS[4], MOCK_TRACKS[5], MOCK_TRACKS[6]];
                  if (s.type === 'MOVIE') s.items = [MOCK_ALBUMS[2]];
                  if (s.type === 'AUDIOBOOK') s.items = [];
              }
              return s;
          });

          return { 
              hero: placement === 'DASHBOARD' ? HERO_SLIDES : [], 
              segments: filtered 
          };
      }
  },

  search: async (query: string): Promise<SearchResults> => {
    if (!query || query.length < 2) return { tracks: [], albums: [], artists: [] };
    
    let cleanQuery = query.toLowerCase().trim();
    
    const urlMatches = cleanQuery.match(/\/(album|track|movie|audiobook|artist)\/([^\/\s\?]+)/);
    if (urlMatches && urlMatches[2]) {
        cleanQuery = urlMatches[2]; 
    }

    const mockTracks = MOCK_TRACKS.filter(t => 
        t.id === cleanQuery ||
        t.title.toLowerCase().includes(cleanQuery) || 
        t.artist.toLowerCase().includes(cleanQuery) ||
        t.pcid?.toLowerCase().includes(cleanQuery)
    );
    const mockAlbums = MOCK_ALBUMS.filter(a => 
        a.id === cleanQuery ||
        a.title.toLowerCase().includes(cleanQuery) || 
        a.artist.toLowerCase().includes(cleanQuery) ||
        a.pcid?.toLowerCase().includes(cleanQuery)
    );
    const mockArtists = MOCK_ARTISTS.filter(a => 
        a.name.toLowerCase().includes(cleanQuery) || 
        a.id === cleanQuery ||
        (a as any).sci?.toLowerCase() === cleanQuery
    );

    try {
        const internalResults = await apiClient.get<SearchResults>(`/catalog/search?q=${encodeURIComponent(cleanQuery)}`);
        
        const mergedTracks = [...(internalResults.tracks || [])];
        const mergedAlbums = [...(internalResults.albums || [])];
        const mergedArtists = [...(internalResults.artists || [])];

        mockTracks.forEach(t => { if (!mergedTracks.find(existing => existing.id === t.id)) mergedTracks.push(t); });
        mockAlbums.forEach(a => { if (!mergedAlbums.find(existing => existing.id === a.id)) mergedAlbums.push(a); });
        mockArtists.forEach(a => { if (!mergedArtists.find(existing => existing.id === a.id)) mergedArtists.push(a); });

        return {
            tracks: mergedTracks,
            albums: mergedAlbums,
            artists: mergedArtists
        };

    } catch (e) {
        // SILENT FAIL - Return Mock Matches
        return { tracks: mockTracks, albums: mockAlbums, artists: mockArtists };
    }
  },

  getByGenre: async (genre: string): Promise<SearchResults> => {
    const isAll = genre === 'All';
    const q = genre.toLowerCase();

    const tracks = isAll ? MOCK_TRACKS : MOCK_TRACKS.filter(t => t.genre?.toLowerCase().includes(q));
    const albums = isAll ? MOCK_ALBUMS : MOCK_ALBUMS.filter(a => a.genre?.toLowerCase().includes(q));
    
    return { tracks, albums, artists: [] };
  },

  getSuggestions: async (query: string): Promise<string[]> => {
    if (!query || query.length < 2) return [];
    const q = query.toLowerCase();
    const trackMatches = MOCK_TRACKS.filter(t => t.title.toLowerCase().includes(q)).map(t => t.title);
    const artistMatches = MOCK_ARTISTS.filter(a => a.name.toLowerCase().includes(q)).map(a => a.name);
    return [...new Set([...artistMatches, ...trackMatches])].slice(0, 5);
  },

  getArtistById: async (id: string): Promise<Artist | null> => {
      const artist = MOCK_ARTISTS.find(a => a.id === id);
      if (artist) return artist;
      try {
          return await apiClient.get<Artist>(`/catalog/artist/${id}`);
      } catch (e) {
          return null;
      }
  },

  getGenres: async (category?: string): Promise<TaxonomyNode[]> => {
      // Merge initial with any cached dynamic overrides
      try {
          const dynamic = await apiClient.get<TaxonomyNode[]>('/catalog/taxonomy').catch(() => []);
          const merged = [...INITIAL_TAXONOMY, ...dynamic];
          const unique = merged.reduce((acc, current) => {
              const x = acc.find(item => item.id === current.id);
              if (!x) return acc.concat([current]);
              else return acc;
          }, [] as TaxonomyNode[]);

          if (category) {
              return unique.filter(g => g.category === category && g.isEnabled);
          }
          return unique.filter(g => g.isEnabled);
      } catch (e) {
          if (category) {
              return INITIAL_TAXONOMY.filter(g => g.category === category && g.isEnabled);
          }
          return INITIAL_TAXONOMY.filter(g => g.isEnabled);
      }
  }
};
