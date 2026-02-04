
import React, { useState, useEffect } from 'react';
import { ChevronLeft, Play, Pause, TrendingUp, Youtube, Cloud, Music, Radio, Zap, BarChart2 } from 'lucide-react';
import { AlbumCard } from '../components/AlbumCard';
import { MovieCard } from '../components/MovieCard';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Track, Album, StorefrontSegment, Artist } from '../types';
import { catalogService } from '../services/catalogService';
import { MOCK_ALBUMS, MOCK_TRACKS, MOCK_ARTISTS } from '../constants';
import { ArtistCard } from '../components/ArtistCard';

interface SectionDetailProps {
  params: any; // Receives all navigation params (segmentId, genre, query, placement)
  onBack: () => void;
  onPlay: (track: Track, queue?: Track[]) => void;
  onViewAlbum: (album: Album) => void;
  currentTrack?: Track | null;
  isPlaying?: boolean;
  onViewArtist?: (artist: Artist) => void;
}

export const SectionDetail: React.FC<SectionDetailProps> = ({ params, onBack, onPlay, onViewAlbum, currentTrack, isPlaying, onViewArtist }) => {
  const [segment, setSegment] = useState<StorefrontSegment | null>(null);
  const [loading, setLoading] = useState(true);
  const { segmentId, genre, query, placement = 'DASHBOARD' } = params;

  useEffect(() => {
      const loadSegment = async () => {
          setLoading(true);
          try {
              // 1. Try to find the segment in the specified placement storefront
              const data = await catalogService.getStorefront(placement);
              let found = data.segments.find(s => s.id === segmentId);
              
              // 2. Fallback search across all placements if not found
              if (!found) {
                  const alternatePlacement = placement === 'DASHBOARD' ? 'DISCOVER' : 'DASHBOARD';
                  const altData = await catalogService.getStorefront(alternatePlacement);
                  found = altData.segments.find(s => s.id === segmentId);
              }

              // 3. Virtual Resolvers (Search/Genre specific views)
              if (!found) {
                  if (segmentId === 'discover-artists') {
                      const res = query ? await catalogService.search(query) : { artists: MOCK_ARTISTS };
                      found = {
                          id: 'discover-artists',
                          title: query ? `Artists matching "${query}"` : 'All Artists',
                          items: (res.artists || MOCK_ARTISTS) as any,
                          layout: 'carousel',
                          placement: 'DISCOVER',
                          type: 'MUSIC',
                          isAiCurated: false
                      };
                  } else if (segmentId === 'discover-albums') {
                      const res = query ? await catalogService.search(query) : await catalogService.getByGenre(genre || 'All');
                      found = {
                          id: 'discover-albums',
                          title: query ? `Albums matching "${query}"` : `${genre || 'Top'} Albums`,
                          items: res.albums || [],
                          layout: 'carousel',
                          placement: 'DISCOVER',
                          type: 'MUSIC',
                          isAiCurated: false
                      };
                  } else if (segmentId === 'discover-trending' || segmentId === 'trending-tracks') {
                      found = {
                          id: 'trending-tracks',
                          title: 'Trending Tracks',
                          items: MOCK_TRACKS,
                          layout: 'list',
                          placement: 'DISCOVER',
                          type: 'MUSIC',
                          isAiCurated: false
                      };
                  } else if (segmentId === 'discover-search' || segmentId === 'search-tracks') {
                      const res = await catalogService.search(query || '');
                      found = {
                          id: 'discover-search',
                          title: query ? `Tracks matching "${query}"` : 'All Tracks',
                          items: res.tracks || MOCK_TRACKS,
                          layout: 'list',
                          placement: 'DISCOVER',
                          type: 'MUSIC',
                          isAiCurated: false
                      };
                  }
              }

              if (found) setSegment(found);
          } catch (e) {
              console.error("Section resolution failed", e);
          } finally {
              setLoading(false);
          }
      };
      loadSegment();
  }, [segmentId, genre, query, placement]);

  if (loading) return (
      <div className="flex-1 flex flex-col items-center justify-center p-20 min-h-[60vh]">
          <div className="relative w-12 h-12 mb-4">
              <div className="absolute inset-0 border-4 border-shellff-purple/20 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-shellff-purple rounded-full border-t-transparent animate-spin"></div>
          </div>
          <p className="text-shellff-neutral animate-pulse text-sm">Resolving Section...</p>
      </div>
  );

  if (!segment) return (
      <div className="p-20 text-center space-y-4">
          <div className="h-16 w-16 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <Zap size={32} />
          </div>
          <h2 className="text-2xl font-bold text-white">Section Not Found</h2>
          <p className="text-shellff-neutral">This segment might have been moved or deactivated by an administrator.</p>
          <Button variant="secondary" onClick={onBack}>Return to Browse</Button>
      </div>
  );

  return (
      <div className="space-y-8 animate-fade-in max-w-6xl mx-auto pb-20">
          <div className="flex items-center gap-4">
              <button onClick={onBack} className="p-2 rounded-full bg-shellff-dark border border-shellff-gray text-shellff-neutral hover:text-white transition-colors">
                  <ChevronLeft size={20} />
              </button>
              <h2 className="text-3xl font-display font-bold text-white">{segment.title}</h2>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
              {segment.items.map((item: any, idx: number) => {
                  const itemType = item.type || segment.type;
                  
                  // Identity Check for Artists
                  if (segmentId.includes('artists') || item.bio || item.followers !== undefined) {
                      return <ArtistCard key={item.id} artist={item} onClick={() => onViewArtist?.(item)} />;
                  }

                  if (itemType === 'MOVIE') {
                      return <MovieCard key={item.id} movie={item} onClick={() => onViewAlbum(item)} />;
                  }
                  if (itemType === 'ALBUM' || itemType === 'AUDIOBOOK' || itemType === 'SINGLE') {
                      return <AlbumCard key={item.id} album={item} onClick={() => onViewAlbum(item)} isPlaying={!!isPlaying && currentTrack?.id === item.id} onViewArtist={onViewArtist} />;
                  }
                  
                  // Default to Track Grid Card
                  return (
                      <TrackGridCard 
                        key={item.id} 
                        track={item} 
                        idx={idx} 
                        onPlay={() => onPlay(item, segment.items as Track[])} 
                        isPlaying={!!isPlaying && currentTrack?.id === item.id}
                        onViewArtist={onViewArtist}
                      />
                  );
              })}
          </div>
      </div>
  );
};

const TrackGridCard: React.FC<{track: Track, idx: number, onPlay: () => void, isPlaying: boolean, onViewArtist?: (artist: Artist) => void}> = ({ track, idx, onPlay, isPlaying, onViewArtist }) => {
    
    const handleArtistClick = (e: React.MouseEvent) => {
        if (onViewArtist && track.artistId) {
            e.stopPropagation();
            onViewArtist({ id: track.artistId, name: track.artist } as Artist);
        }
    };

    return (
        <Card 
            onClick={onPlay}
            className={`cursor-pointer group transition-colors relative overflow-hidden p-3 ${isPlaying ? 'bg-white/5 border-shellff-purple/50 shadow-glow-purple' : 'hover:bg-white/5 border-shellff-gray'}`}
        >
            <div className="aspect-square rounded-lg overflow-hidden mb-3 bg-shellff-gray relative">
                <img src={track.albumArt} alt={track.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                <div className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity ${isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                    {isPlaying ? <BarChart2 size={24} className="text-shellff-purple animate-pulse" /> : <Play size={24} className="text-white" fill="currentColor"/>}
                </div>
            </div>
            <div className="min-w-0 px-1">
                <h4 className={`font-bold truncate text-sm mb-0.5 ${isPlaying ? 'text-shellff-teal' : 'text-white'}`}>{track.title}</h4>
                <p 
                    className={`text-xs text-shellff-neutral truncate ${onViewArtist ? 'hover:text-white hover:underline' : ''}`}
                    onClick={handleArtistClick}
                >
                    {track.artist}
                </p>
            </div>
        </Card>
    );
};
