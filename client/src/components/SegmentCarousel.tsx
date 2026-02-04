
import React from 'react';
import { ChevronRight, Play, Pause } from 'lucide-react';
import { AlbumCard } from './AlbumCard';
import { MovieCard } from './MovieCard';
import { HorizontalScrollSegment } from './HorizontalScrollSegment';
import { Track, Album, StorefrontSegment } from '../types';

interface SegmentCarouselProps {
    title: string;
    items: (Track | Album)[];
    type?: StorefrontSegment['type'];
    isRandom?: boolean;
    onPlay: (track: Track, queue?: Track[]) => void;
    onViewAlbum: (album: Album) => void;
    onViewAll?: () => void;
    currentTrack?: Track | null;
    isPlaying?: boolean;
    spotlightId?: string;
}

export const SegmentCarousel: React.FC<SegmentCarouselProps> = ({ 
    title, 
    items, 
    type, 
    isRandom, 
    onPlay, 
    onViewAlbum, 
    onViewAll,
    currentTrack, 
    isPlaying,
    spotlightId
}) => {
    if (!items || items.length === 0) return null;

    return (
        <section className="mb-12">
            <div className="flex justify-between items-end mb-6 px-1">
                <h3 className="text-2xl font-display font-bold text-white flex items-center gap-2">
                    {title}
                    {isRandom && <span className="text-xs font-normal text-shellff-neutral bg-shellff-gray/50 px-2 py-0.5 rounded">Discover</span>}
                </h3>
                {onViewAll && (
                    <button 
                        onClick={onViewAll}
                        className="text-xs font-bold text-shellff-teal hover:text-white uppercase tracking-wider flex items-center gap-1 transition-colors"
                        data-testid={`link-see-all-${title?.toLowerCase().replace(/\s+/g, '-') || 'segment'}`}
                    >
                        See All <ChevronRight size={12}/>
                    </button>
                )}
            </div>
            
            <HorizontalScrollSegment>
                {items.map((item: any) => {
                    const isItemPlaying = isPlaying && currentTrack?.id === item.id;
                    const itemType = item.type || type; 
                    const isSpotlight = !!(spotlightId && item.id === spotlightId);
                    
                    return (
                        <div key={item.id} className="snap-start shrink-0 w-44 md:w-56">
                            {itemType === 'MOVIE' ? (
                                <MovieCard movie={item} onClick={() => onViewAlbum(item)} isSpotlight={isSpotlight} />
                            ) : itemType === 'ALBUM' || itemType === 'AUDIOBOOK' ? (
                                <AlbumCard album={item} onClick={() => onViewAlbum(item)} isPlaying={isItemPlaying} isSpotlight={isSpotlight} />
                            ) : (
                                <div 
                                    className="group cursor-pointer" 
                                    onClick={() => {
                                        const trackQueue = items.filter((i: any) => {
                                            const isAlbum = i.type === 'ALBUM' || i.type === 'AUDIOBOOK' || i.type === 'MOVIE' || (Array.isArray(i.tracks) && i.tracks.length > 0);
                                            return !isAlbum;
                                        }) as Track[];
                                        
                                        onPlay(item as Track, trackQueue);
                                    }}
                                >
                                    <div className={`relative aspect-square rounded-2xl overflow-hidden mb-3 border transition-all ${isItemPlaying ? 'border-shellff-teal shadow-glow-teal' : 'border-shellff-gray group-hover:border-shellff-purple'}`}>
                                        <img 
                                            src={item.albumArt} 
                                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                                            onError={(e) => {
                                                e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(item.title)}&size=256&background=2a2a2a&color=fff`;
                                            }}
                                        />
                                        <div className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity ${isItemPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                                            <div className="bg-white/20 backdrop-blur-md p-3 rounded-full">
                                                {isItemPlaying ? <Pause size={24} fill="white" className="text-white" /> : <Play size={24} fill="white" className="text-white" />}
                                            </div>
                                        </div>
                                    </div>
                                    <h4 className={`font-bold truncate transition-colors ${isItemPlaying ? 'text-shellff-teal' : 'text-white group-hover:text-shellff-purple'}`}>{item.title}</h4>
                                    <p className="text-sm text-shellff-neutral">{item.artist}</p>
                                </div>
                            )}
                        </div>
                    );
                })}
            </HorizontalScrollSegment>
        </section>
    );
};
