
import React from 'react';
import { TaxonomyNode, Artist, Album } from '../../types';
import { WorldTile } from './WorldTile';
import { ArtistCard } from '../ArtistCard';
import { AlbumCard } from '../AlbumCard';
import { ChevronLeft } from 'lucide-react';

interface DiscoverProgressiveProps {
    query: string;
    matchedWorlds: TaxonomyNode[];
    matchedArtists: Artist[];
    matchedDrops: Album[];
    onWorldClick: (world: TaxonomyNode) => void;
    onArtistClick: (artist: Artist) => void;
    onDropClick: (album: Album) => void;
    onBack: () => void;
}

export const DiscoverProgressive: React.FC<DiscoverProgressiveProps> = ({ 
    query, matchedWorlds, matchedArtists, matchedDrops, onWorldClick, onArtistClick, onDropClick, onBack 
}) => {
    return (
        <div className="space-y-8 animate-fade-in pt-4">
            <button onClick={onBack} className="text-sm text-shellff-neutral hover:text-white mb-2 flex items-center gap-2">
                <ChevronLeft size={16}/> Back to Explore
            </button>

            <h2 className="text-2xl font-display font-bold text-shellff-neutral">Searching for "{query}"...</h2>

            {matchedWorlds.length > 0 && (
                <section>
                    <h3 className="text-lg font-bold text-white mb-4">Worlds related to "{query}"</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        {matchedWorlds.slice(0, 5).map(node => (
                            <WorldTile key={node.id} node={node} onClick={() => onWorldClick(node)} />
                        ))}
                    </div>
                </section>
            )}

            {matchedArtists.length > 0 && (
                <section>
                    <h3 className="text-lg font-bold text-white mb-4">Creators</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        {matchedArtists.slice(0, 5).map(artist => (
                            <ArtistCard key={artist.id} artist={artist} onClick={() => onArtistClick(artist)} />
                        ))}
                    </div>
                </section>
            )}

            {matchedDrops.length > 0 && (
                <section>
                    <h3 className="text-lg font-bold text-white mb-4">Drops & Collections</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                        {matchedDrops.slice(0, 4).map(album => (
                            <AlbumCard key={album.id} album={album} onClick={() => onDropClick(album)} />
                        ))}
                    </div>
                </section>
            )}

            {matchedWorlds.length === 0 && matchedArtists.length === 0 && matchedDrops.length === 0 && (
                <div className="text-center py-20 text-shellff-neutral">
                    <p>Keep typing to find specific results...</p>
                </div>
            )}
        </div>
    );
};
