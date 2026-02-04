
import React, { useState } from 'react';
import { Tabs } from '../../components/Tabs';
import { Track, Album, Artist, TaxonomyNode } from '../../types';
import { ArtistCard } from '../ArtistCard';
import { AlbumCard } from '../AlbumCard';
import { WorldTile } from './WorldTile';
import { Play, BarChart2, Heart, ListMusic, MoreHorizontal, ChevronLeft } from 'lucide-react';
import { Card } from '../../components/Card';

interface DiscoverResultsProps {
    results: {
        tracks: Track[];
        albums: Album[];
        artists: Artist[];
        worlds: TaxonomyNode[];
    };
    onPlay: (track: Track, queue: Track[]) => void;
    onViewAlbum: (album: Album) => void;
    onViewArtist: (artist: Artist) => void;
    onWorldClick: (world: TaxonomyNode) => void;
    onToggleLike: (id: string) => void;
    likedTrackIds: string[];
    currentTrackId?: string;
    isPlaying?: boolean;
    onBack: () => void;
}

export const DiscoverResults: React.FC<DiscoverResultsProps> = ({ 
    results, onPlay, onViewAlbum, onViewArtist, onWorldClick, onToggleLike, likedTrackIds, currentTrackId, isPlaying, onBack
}) => {
    const [activeTab, setActiveTab] = useState('all');

    const renderTracks = () => (
        <div className="space-y-1">
            {results.tracks.map((track, idx) => {
                const isCurrent = currentTrackId === track.id;
                const isTrackPlaying = isPlaying && isCurrent;
                const isLiked = likedTrackIds.includes(track.id);

                return (
                    <div 
                        key={track.id} 
                        className={`group flex items-center gap-4 p-3 rounded-xl cursor-pointer border transition-all ${isCurrent ? 'bg-shellff-purple/10 border-shellff-purple' : 'border-transparent hover:bg-shellff-surface hover:border-shellff-gray'}`}
                        onClick={() => onPlay(track, results.tracks)}
                    >
                        <div className="w-8 text-center font-mono text-shellff-neutral group-hover:text-white text-sm">
                            {isTrackPlaying ? <BarChart2 size={16} className="mx-auto animate-pulse text-shellff-purple"/> : idx + 1}
                        </div>
                        <img src={track.albumArt} className="w-10 h-10 rounded object-cover bg-shellff-gray" />
                        <div className="flex-1 min-w-0">
                            <h4 className={`font-bold text-sm truncate ${isCurrent ? 'text-shellff-purple' : 'text-white'}`}>{track.title}</h4>
                            <p className="text-xs text-shellff-neutral truncate">{track.artist}</p>
                        </div>
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={(e) => { e.stopPropagation(); onToggleLike(track.id); }} className={`p-2 hover:bg-white/10 rounded-full ${isLiked ? 'text-shellff-purple opacity-100' : 'text-shellff-neutral'}`}>
                                <Heart size={16} fill={isLiked ? "currentColor" : "none"} />
                            </button>
                        </div>
                        <span className="text-xs text-shellff-neutral font-mono w-12 text-right">{Math.floor(track.duration / 60)}:{Math.floor(track.duration % 60).toString().padStart(2, '0')}</span>
                    </div>
                );
            })}
        </div>
    );

    return (
        <div className="space-y-6 animate-fade-in pt-2">
            <button onClick={onBack} className="text-sm text-shellff-neutral hover:text-white mb-2 flex items-center gap-2">
                <ChevronLeft size={16}/> Back to Explore
            </button>
            
            <Tabs 
                activeTab={activeTab} 
                onChange={setActiveTab}
                tabs={[
                    { id: 'all', label: 'All' },
                    { id: 'creators', label: `Creators (${results.artists.length})` },
                    { id: 'drops', label: `Drops (${results.albums.length})` },
                    { id: 'worlds', label: `Worlds (${results.worlds.length})` },
                    { id: 'tracks', label: `Tracks (${results.tracks.length})` }
                ]}
            />

            {(activeTab === 'all' || activeTab === 'creators') && results.artists.length > 0 && (
                <section>
                    {activeTab === 'all' && <h3 className="text-lg font-bold text-white mb-4">Creators</h3>}
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                        {results.artists.slice(0, activeTab === 'all' ? 5 : undefined).map(artist => (
                            <ArtistCard key={artist.id} artist={artist} onClick={() => onViewArtist(artist)} />
                        ))}
                    </div>
                </section>
            )}

            {(activeTab === 'all' || activeTab === 'drops') && results.albums.length > 0 && (
                <section>
                     {activeTab === 'all' && <h3 className="text-lg font-bold text-white mb-4">Drops & Collections</h3>}
                     <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                        {results.albums.slice(0, activeTab === 'all' ? 4 : undefined).map(album => (
                            <AlbumCard key={album.id} album={album} onClick={() => onViewAlbum(album)} />
                        ))}
                     </div>
                </section>
            )}

            {(activeTab === 'all' || activeTab === 'worlds') && results.worlds.length > 0 && (
                <section>
                    {activeTab === 'all' && <h3 className="text-lg font-bold text-white mb-4">Related Worlds</h3>}
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                        {results.worlds.slice(0, activeTab === 'all' ? 5 : undefined).map(world => (
                            <WorldTile key={world.id} node={world} onClick={() => onWorldClick(world)} />
                        ))}
                    </div>
                </section>
            )}

            {(activeTab === 'all' || activeTab === 'tracks') && results.tracks.length > 0 && (
                <section>
                    {activeTab === 'all' && <h3 className="text-lg font-bold text-white mb-4">Tracks</h3>}
                    {renderTracks()}
                </section>
            )}

            {results.tracks.length === 0 && results.albums.length === 0 && results.artists.length === 0 && results.worlds.length === 0 && (
                 <div className="text-center py-20 text-shellff-neutral border-2 border-dashed border-shellff-gray rounded-xl">
                    <p className="text-lg">No results found.</p>
                    <p className="text-sm">Try adjusting your search terms.</p>
                </div>
            )}
        </div>
    );
};
