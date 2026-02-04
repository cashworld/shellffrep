
import React from 'react';
import { TaxonomyNode, Track } from '../../types';
import { WorldTile } from './WorldTile';
import { Music, Video, BookOpen, User, Zap, Disc } from 'lucide-react';
import { MOCK_ALBUMS } from '../../constants';

interface DiscoverExplorerProps {
    worlds: TaxonomyNode[];
    onWorldClick: (world: TaxonomyNode) => void;
    onTypeClick: (type: string) => void;
}

export const DiscoverExplorer: React.FC<DiscoverExplorerProps> = ({ worlds, onWorldClick, onTypeClick }) => {
    // Show more worlds in explorer mode - limit to 10
    const exploreWorlds = worlds.slice(0, 10);
    
    // Logic: "Rising" section pulls from recent albums mock
    const rising = MOCK_ALBUMS.slice(0, 4);

    const formats = [
        { id: 'Music', icon: Music, label: 'Music' },
        { id: 'Videos', icon: Video, label: 'Videos' },
        { id: 'Audiobooks', icon: BookOpen, label: 'Audiobooks' },
        { id: 'Creators', icon: User, label: 'Creators' },
        { id: 'Live', icon: Zap, label: 'Live Arenas' },
        { id: 'Drops', icon: Disc, label: 'Drops' }
    ];

    return (
        <div className="space-y-10 animate-fade-in pt-4">
            {/* Explore Worlds */}
            <section>
                <h3 className="text-lg font-bold text-white mb-4">Explore Worlds</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {exploreWorlds.map(node => (
                        <WorldTile key={node.id} node={node} onClick={() => onWorldClick(node)} />
                    ))}
                </div>
            </section>

            {/* Explore by Format */}
            <section>
                <h3 className="text-lg font-bold text-white mb-4">Explore by Format</h3>
                <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
                    {formats.map(fmt => (
                        <button 
                            key={fmt.id}
                            onClick={() => onTypeClick(fmt.id)}
                            className="flex flex-col items-center justify-center p-4 bg-shellff-dark border border-shellff-gray rounded-xl hover:border-shellff-teal hover:bg-white/5 transition-all group"
                        >
                            <fmt.icon size={24} className="text-shellff-neutral group-hover:text-white mb-2" />
                            <span className="text-xs font-bold text-white">{fmt.label}</span>
                        </button>
                    ))}
                </div>
            </section>

            {/* What's Rising Now */}
            <section>
                <h3 className="text-lg font-bold text-white mb-4">What's Rising Now</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {rising.map(item => (
                        <div key={item.id} className="flex items-center gap-3 p-3 bg-shellff-surface rounded-xl border border-shellff-gray">
                            <img src={item.coverArt} className="w-12 h-12 rounded object-cover" />
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-white truncate">{item.title}</p>
                                <p className="text-xs text-shellff-neutral truncate">{item.artist}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    );
};
