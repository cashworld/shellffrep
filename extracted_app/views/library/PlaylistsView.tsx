
import React from 'react';
import { Playlist, Track } from '../../types';
import { Heart, Plus, User, Disc, ListMusic, ChevronLeft } from 'lucide-react';
import { Button } from '../../components/Button';

interface PlaylistsViewProps {
    playlists: Playlist[];
    followedPlaylists: Playlist[];
    likedTracksCount: number;
    onSelect: (playlist: Playlist | 'liked') => void;
    onCreateNew: () => void;
    onBack?: () => void;
}

interface PlaylistCardProps {
    playlist: Playlist;
    isFollowed?: boolean;
    onSelect: (playlist: Playlist | 'liked') => void;
}

const PlaylistCard: React.FC<PlaylistCardProps> = ({ playlist, isFollowed = false, onSelect }) => (
    <div 
        onClick={() => onSelect(playlist)}
        className="group relative bg-shellff-surface rounded-2xl p-4 border border-shellff-gray hover:border-shellff-purple transition-all cursor-pointer hover:bg-white/5"
    >
        <div className="flex gap-4 items-center">
            <div className="relative h-20 w-20 shrink-0">
                <img src={playlist.coverArt} className="w-full h-full rounded-lg object-cover shadow-lg" />
                {isFollowed && (
                    <div className="absolute -bottom-2 -right-2 bg-shellff-surface p-1 rounded-full border border-shellff-gray">
                        <div className="bg-shellff-purple text-white p-1 rounded-full">
                            <User size={10} />
                        </div>
                    </div>
                )}
            </div>
            <div className="flex-1 min-w-0">
                <h4 className="font-bold text-white truncate text-lg group-hover:text-shellff-purple transition-colors">{playlist.title}</h4>
                <p className="text-xs text-shellff-neutral line-clamp-1">{playlist.description || 'No description'}</p>
                <div className="flex items-center gap-3 mt-3">
                    <span className="text-[10px] bg-shellff-dark px-2 py-0.5 rounded text-shellff-neutral border border-shellff-gray font-mono">
                        {playlist.trackIds.length} Tracks
                    </span>
                    {isFollowed && (
                        <span className="text-[10px] text-shellff-teal uppercase font-bold">Following</span>
                    )}
                </div>
            </div>
        </div>
    </div>
);

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({ 
    playlists, followedPlaylists, likedTracksCount, onSelect, onCreateNew, onBack 
}) => {
    
    return (
        <div className="space-y-10 animate-fade-in pb-20">
            {onBack && (
                <div className="flex items-center gap-3 md:hidden">
                    <button onClick={onBack} className="p-2 -ml-2 text-shellff-neutral hover:text-white">
                        <ChevronLeft size={24} />
                    </button>
                    <h2 className="text-xl font-bold text-white">All Playlists</h2>
                </div>
            )}

            {/* Pinned / System */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div 
                    onClick={() => onSelect('liked')}
                    className="relative overflow-hidden rounded-3xl p-8 cursor-pointer group transition-all hover:scale-[1.01]"
                >
                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-900 to-purple-900 z-0"></div>
                    <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10 z-0"></div>
                    
                    <div className="relative z-10 flex items-center gap-6">
                        <div className="h-24 w-24 bg-white/10 rounded-2xl flex items-center justify-center backdrop-blur-md shadow-inner border border-white/20">
                            <Heart size={40} className="text-white fill-white" />
                        </div>
                        <div>
                            <h3 className="text-3xl font-display font-bold text-white mb-1">Liked Songs</h3>
                            <p className="text-indigo-200 font-medium">{likedTracksCount} tracks you love</p>
                            <div className="mt-4 flex items-center gap-2">
                                <div className="h-8 w-8 rounded-full bg-white text-indigo-900 flex items-center justify-center">
                                    <ListMusic size={16} />
                                </div>
                                <span className="text-xs font-bold text-white uppercase tracking-wider">Auto-Playlist</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div 
                    onClick={onCreateNew}
                    className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-shellff-gray bg-shellff-surface/30 hover:bg-shellff-surface/50 hover:border-shellff-purple/50 cursor-pointer transition-all gap-4 min-h-[160px]"
                >
                    <div className="h-16 w-16 bg-shellff-dark rounded-full flex items-center justify-center border border-shellff-gray">
                        <Plus size={32} className="text-shellff-neutral group-hover:text-white" />
                    </div>
                    <span className="font-bold text-shellff-neutral group-hover:text-white">Create New Playlist</span>
                </div>
            </div>

            {/* Created Playlists */}
            {playlists.length > 0 && (
                <section>
                    <h3 className="text-xl font-bold text-white mb-4">Your Mixes</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {playlists.map(p => <PlaylistCard key={p.id} playlist={p} onSelect={onSelect} />)}
                    </div>
                </section>
            )}

            {/* Followed Playlists */}
            {followedPlaylists.length > 0 && (
                <section>
                    <h3 className="text-xl font-bold text-white mb-4">Followed Playlists</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {followedPlaylists.map(p => <PlaylistCard key={p.id} playlist={p} isFollowed onSelect={onSelect} />)}
                    </div>
                </section>
            )}
        </div>
    );
};
