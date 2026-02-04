

import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, Play, Pause } from 'lucide-react';
import { AlbumCard } from './AlbumCard';
import { MovieCard } from './MovieCard';
import { Track, Album, StorefrontSegment } from '../types';

interface SegmentCarouselProps {
    title: string;
    items: (Track | Album)[];
    type?: StorefrontSegment['type'];
    isRandom?: boolean;
    onPlay: (track: Track, queue?: Track[]) => void;
    onViewAlbum: (album: Album) => void;
    currentTrack?: Track | null;
    isPlaying?: boolean;
    spotlightId?: string; // New prop
}

export const SegmentCarousel: React.FC<SegmentCarouselProps> = ({ 
    title, 
    items, 
    type, 
    isRandom, 
    onPlay, 
    onViewAlbum, 
    currentTrack, 
    isPlaying,
    spotlightId
}) => {
    const scrollRef = useRef<HTMLDivElement>(null);

    const scroll = (direction: 'left' | 'right') => {
        if (scrollRef.current) {
            const { current } = scrollRef;
            const scrollAmount = direction === 'left' ? -300 : 300;
            current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
        }
    };

    if (!items || items.length === 0) return null;

    return (
        <section className="relative group/section mb-12">
            <div className="flex justify-between items-end mb-6 px-1">
                <h3 className="text-2xl font-display font-bold text-white flex items-center gap-2">
                    {title}
                    {isRandom && <span className="text-xs font-normal text-shellff-neutral bg-shellff-gray/50 px-2 py-0.5 rounded">Discover</span>}
                </h3>
            </div>
            
            <div className="relative">
                {/* Scroll Left Arrow */}
                <button 
                    onClick={() => scroll('left')}
                    className="absolute -left-4 top-1/2 -translate-y-1/2 z-20 p-2 bg-black/50 border border-shellff-gray rounded-full text-white hover:bg-shellff-purple hover:border-shellff-purple transition-all opacity-0 group-hover/section:opacity-100 -translate-x-full group-hover/section:translate-x-0"
                >
                    <ChevronLeft size={24} />
                </button>

                {/* Content Row */}
                <div 
                    ref={scrollRef}
                    className="flex gap-6 overflow-x-auto pb-4 scrollbar-hide snap-x snap-mandatory"
                    style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                >
                    {items.map((item: any) => {
                        const isItemPlaying = isPlaying && currentTrack?.id === item.id;
                        // Use item type or fallback to segment type
                        const itemType = item.type || type; 
                        const isSpotlight = spotlightId && item.id === spotlightId;
                        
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
                                            // Construct safe queue of only Tracks
                                            // Filter out items that are definitely Albums (have tracks array or specific type)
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
                </div>

                {/* Scroll Right Arrow */}
                <button 
                    onClick={() => scroll('right')}
                    className="absolute -right-4 top-1/2 -translate-y-1/2 z-20 p-2 bg-black/50 border border-shellff-gray rounded-full text-white hover:bg-shellff-purple hover:border-shellff-purple transition-all opacity-0 group-hover/section:opacity-100 translate-x-full group-hover/section:translate-x-0"
                >
                    <ChevronRight size={24} />
                </button>
            </div>
        </section>
    );
};
