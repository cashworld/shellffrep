import { TaxonomyNode, Album, Track, StorefrontSegment } from '../../types';
import { WorldTile } from './WorldTile';
import { TrendingUp, Sparkles } from 'lucide-react';
import { SegmentCarousel } from '../SegmentCarousel';
import { PatronageMarketsSegment } from './PatronageMarketsSegment';

interface DiscoverLandingProps {
    worlds: TaxonomyNode[];
    segments: StorefrontSegment[];
    onWorldClick: (world: TaxonomyNode) => void;
    onViewAlbum: (album: Album) => void;
    onNavigate: (view: any, params?: any) => void;
    onPlay: (track: Track, queue?: Track[]) => void;
    currentTrack?: Track | null;
    isPlaying?: boolean;
}

export const DiscoverLanding: React.FC<DiscoverLandingProps> = ({ 
    worlds, segments, onWorldClick, onViewAlbum, onNavigate, onPlay, currentTrack, isPlaying 
}) => {
    const featuredWorlds = worlds.filter(w => w.isFeatured).length > 0 ? worlds.filter(w => w.isFeatured) : worlds.slice(0, 5);

    return (
        <div className="space-y-12 animate-fade-in">
            {/* Featured Worlds Section - Statically placed at top for orientation */}
            <section>
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        <Sparkles size={24} className="text-shellff-purple" /> Featured Worlds
                    </h3>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {featuredWorlds.map(node => (
                        <WorldTile key={node.id} node={node} onClick={() => onWorldClick(node)} />
                    ))}
                </div>
            </section>

            {/* Patronage Markets Segment - Below Featured Worlds */}
            <PatronageMarketsSegment onNavigate={onNavigate} />

            {/* Dynamic Segments (Admin Controlled) */}
            {segments.map((segment) => (
                 <div key={segment.id} className="relative">
                    {segment.layout === 'list' ? (
                        <section>
                             <div className="flex justify-between items-center mb-6">
                                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                                    <TrendingUp size={24} className="text-shellff-teal" /> {segment.title}
                                </h3>
                                <button 
                                    className="text-sm text-shellff-teal hover:text-white font-medium transition-colors"
                                    onClick={() => onNavigate('section_detail', { segmentId: segment.id })}
                                >
                                    See all
                                </button>
                            </div>
                            
                            {/* Horizontal Snap List for Tracks */}
                            <div className="flex gap-6 overflow-x-auto pb-4 scrollbar-hide snap-x snap-mandatory">
                                {segment.items.map((item: any) => (
                                    <div key={item.id} className="snap-start shrink-0 w-64 md:w-80 group cursor-pointer" onClick={() => item.type === 'ALBUM' || item.type === 'MOVIE' ? onViewAlbum(item) : onPlay(item, segment.items as Track[])}>
                                        <div className="aspect-video relative rounded-2xl overflow-hidden mb-3 shadow-lg border border-shellff-gray group-hover:border-shellff-purple transition-all">
                                            <img src={item.coverArt || item.albumArt} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" alt={item.title} />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-4">
                                                <div className="translate-y-4 group-hover:translate-y-0 transition-transform">
                                                    <h4 className="text-lg font-bold text-white truncate">{item.title}</h4>
                                                    <p className="text-xs text-shellff-neutral">{item.artist}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    ) : (
                        // Standard Carousel (Fresh Finds etc)
                        <>
                            <SegmentCarousel 
                                title={segment.title}
                                items={segment.items}
                                type={segment.type}
                                isRandom={segment.isRandom}
                                onPlay={onPlay}
                                onViewAlbum={onViewAlbum}
                                currentTrack={currentTrack}
                                isPlaying={isPlaying}
                            />
                             <button 
                                className="absolute top-2 right-2 text-sm text-shellff-teal hover:text-white font-medium transition-colors z-20"
                                onClick={() => onNavigate('section_detail', { segmentId: segment.id })}
                            >
                                See all
                            </button>
                        </>
                    )}
                 </div>
            ))}
        </div>
    );
};
