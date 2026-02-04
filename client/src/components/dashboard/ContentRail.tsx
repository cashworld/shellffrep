
import React from 'react';
import { ChevronRight } from 'lucide-react';
import { AlbumCard } from '../AlbumCard';
import { ArtistCard } from '../ArtistCard';
import { WorldTile } from '../discover/WorldTile';
import { HorizontalScrollSegment } from '../HorizontalScrollSegment';

interface ContentRailProps {
    title: string;
    items: any[];
    type: 'ALBUM' | 'ARTIST' | 'WORLD' | 'TRACK';
    onAction: (item: any) => void;
    onViewAll?: () => void;
    currentTrackId?: string;
    isPlaying?: boolean;
}

export const ContentRail: React.FC<ContentRailProps> = ({ 
    title, items, type, onAction, onViewAll, currentTrackId, isPlaying 
}) => {
    if (!items || items.length === 0) return null;

    return (
        <section className="mb-12 animate-fade-in">
            <div className="flex justify-between items-end mb-5 px-1">
                <h3 className="text-xl font-bold text-white tracking-tight">{title}</h3>
                {onViewAll && (
                    <button 
                        onClick={onViewAll} 
                        className="text-xs font-bold text-shellff-teal hover:text-white uppercase tracking-wider flex items-center gap-1 transition-colors"
                        data-testid={`link-see-all-${title?.toLowerCase().replace(/\s+/g, '-') || 'content'}`}
                    >
                        See All <ChevronRight size={12}/>
                    </button>
                )}
            </div>

            <HorizontalScrollSegment>
                {items.map((item, idx) => (
                    <div key={item.id || idx} className="snap-start shrink-0">
                        {type === 'ALBUM' && (
                            <div className="w-40 md:w-48">
                                <AlbumCard 
                                    album={item} 
                                    onClick={() => onAction(item)} 
                                    isPlaying={isPlaying && item.tracks?.includes(currentTrackId)}
                                    showPrice={false}
                                />
                            </div>
                        )}
                        {type === 'ARTIST' && (
                            <div className="w-32 md:w-40">
                                <ArtistCard artist={item} onClick={() => onAction(item)} />
                            </div>
                        )}
                        {type === 'WORLD' && (
                            <div className="w-36 md:w-44">
                                <WorldTile node={item} onClick={() => onAction(item)} />
                            </div>
                        )}
                        {type === 'TRACK' && (
                            <div 
                                className="w-40 md:w-48 group cursor-pointer"
                                onClick={() => onAction(item)}
                            >
                                <div className="aspect-square rounded-xl overflow-hidden mb-2 bg-shellff-gray relative">
                                    <img src={item.albumArt} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                </div>
                                <h4 className="font-bold text-sm text-white truncate">{item.title}</h4>
                                <p className="text-xs text-shellff-neutral truncate">{item.artist}</p>
                            </div>
                        )}
                    </div>
                ))}
            </HorizontalScrollSegment>
        </section>
    );
};
