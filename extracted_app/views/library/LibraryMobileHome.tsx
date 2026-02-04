
import React from 'react';
import { Track, Album, Playlist } from '../../types';
import { Play, Pause, ChevronRight, Heart, ListMusic, User } from 'lucide-react';
import { playerService } from '../../services/playerService';

interface LibraryMobileHomeProps {
    ownedItems: Album[];
    playlists: Playlist[];
    history: Track[];
    onNavigateTab: (tab: string) => void;
    onPlay: (track: Track, queue: Track[]) => void;
    onViewAlbum: (album: Album) => void;
    onSelectPlaylist: (playlist: Playlist | 'liked') => void;
    isPlaying: boolean;
    currentTrackId?: string;
}

export const LibraryMobileHome: React.FC<LibraryMobileHomeProps> = ({
    ownedItems, playlists, history, onNavigateTab, onPlay, onViewAlbum, onSelectPlaylist, isPlaying, currentTrackId
}) => {
    const progressMap = playerService.getAllProgress();
    
    // SAFE: Array checks before methods
    const continueItems = Array.isArray(history)
        ? history.filter(t => t && progressMap?.[t.id]).slice(0, 5)
        : [];
    
    // Sort owned items: Recent first, safe check
    const recentOwned = Array.isArray(ownedItems)
        ? [...ownedItems].reverse().slice(0, 8)
        : [];

    return (
        <div className="space-y-8 pb-32 animate-fade-in">
            
            {/* 1. Continue / In Progress */}
            {continueItems.length > 0 && (
                <section>
                    <h3 className="text-lg font-bold text-white mb-3 px-1">Jump Back In</h3>
                    <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide snap-x snap-mandatory -mx-4 px-4">
                        {continueItems.map(track => {
                            const prog = progressMap[track.id];
                            const percent = prog ? (prog.currentTime / prog.duration) * 100 : 0;
                            const isTrackPlaying = isPlaying && currentTrackId === track.id;
                            
                            return (
                                <div 
                                    key={track.id}
                                    onClick={() => onPlay(track, [track])}
                                    className="snap-center shrink-0 w-64 bg-shellff-surface border border-shellff-gray rounded-xl p-3 flex items-center gap-3 relative overflow-hidden"
                                >
                                    <div className="h-16 w-16 rounded-lg bg-shellff-dark overflow-hidden shrink-0 relative">
                                        <img src={track.albumArt} className="w-full h-full object-cover" />
                                        <div className={`absolute inset-0 bg-black/40 flex items-center justify-center ${isTrackPlaying ? 'opacity-100' : 'opacity-0'}`}>
                                            <Pause size={20} className="text-white fill-current"/>
                                        </div>
                                    </div>
                                    <div className="min-w-0 flex-1 z-10">
                                        <p className="text-sm font-bold text-white truncate">{track.title}</p>
                                        <p className="text-xs text-shellff-neutral truncate">{track.artist}</p>
                                        <div className="w-full h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
                                            <div className="h-full bg-shellff-teal" style={{ width: `${percent}%` }}></div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* 2. Owned Content Shelf */}
            <section>
                <div className="flex justify-between items-center mb-3 px-1">
                    <h3 className="text-lg font-bold text-white">Owned</h3>
                    <button onClick={() => onNavigateTab('OWNED')} className="text-xs font-bold text-shellff-teal flex items-center gap-1">
                        See all <ChevronRight size={14}/>
                    </button>
                </div>
                
                {recentOwned.length > 0 ? (
                    <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide snap-x snap-mandatory -mx-4 px-4">
                        {recentOwned.map(album => (
                            <div 
                                key={album.id}
                                onClick={() => onViewAlbum(album)}
                                className="snap-start shrink-0 w-36 flex flex-col gap-2"
                            >
                                <div className="aspect-square rounded-xl overflow-hidden bg-shellff-gray border border-white/5 relative">
                                    <img src={album.coverArt} className="w-full h-full object-cover" />
                                    {album.type === 'MOVIE' && <span className="absolute bottom-1 right-1 bg-black/80 text-[8px] text-white px-1.5 py-0.5 rounded font-bold uppercase">Video</span>}
                                    {album.type === 'AUDIOBOOK' && <span className="absolute bottom-1 right-1 bg-black/80 text-[8px] text-white px-1.5 py-0.5 rounded font-bold uppercase">Book</span>}
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-white truncate">{album.title}</p>
                                    <p className="text-xs text-shellff-neutral truncate">{album.artist}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="bg-shellff-surface/50 rounded-xl p-6 text-center border-2 border-dashed border-shellff-gray mx-1">
                        <p className="text-sm text-shellff-neutral mb-2">Your collection is empty.</p>
                        <button className="text-xs font-bold text-shellff-teal uppercase tracking-widest">Start Collecting</button>
                    </div>
                )}
            </section>

            {/* 3. Playlists Shelf */}
            <section>
                <div className="flex justify-between items-center mb-3 px-1">
                    <h3 className="text-lg font-bold text-white">Playlists</h3>
                    <button onClick={() => onNavigateTab('PLAYLISTS')} className="text-xs font-bold text-shellff-purple flex items-center gap-1">
                        See all <ChevronRight size={14}/>
                    </button>
                </div>

                <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide snap-x snap-mandatory -mx-4 px-4">
                    {/* Liked Songs Pinned */}
                    <div 
                        onClick={() => onSelectPlaylist('liked')}
                        className="snap-start shrink-0 w-40 h-40 rounded-xl bg-gradient-to-br from-indigo-900 to-purple-900 p-4 flex flex-col justify-between border border-white/10 relative overflow-hidden"
                    >
                        <div className="bg-white/10 w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md">
                            <Heart size={20} className="text-white fill-white"/>
                        </div>
                        <div className="relative z-10">
                            <p className="font-bold text-white text-lg leading-tight">Liked Songs</p>
                            <p className="text-xs text-indigo-200 mt-1">Auto-Playlist</p>
                        </div>
                    </div>

                    {Array.isArray(playlists) && playlists.map(playlist => (
                        <div 
                            key={playlist.id}
                            onClick={() => onSelectPlaylist(playlist)}
                            className="snap-start shrink-0 w-40 flex flex-col gap-2"
                        >
                            <div className="aspect-square rounded-xl overflow-hidden bg-shellff-gray border border-white/5 relative">
                                <img src={playlist.coverArt} className="w-full h-full object-cover" />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-white truncate">{playlist.title}</p>
                                <p className="text-xs text-shellff-neutral truncate">
                                    {playlist.createdBy === 'me' ? 'By You' : 'Curated'}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* 4. Recently Played (Light List) */}
            <section>
                 <h3 className="text-lg font-bold text-white mb-3 px-1">Recently Played</h3>
                 <div className="space-y-2">
                     {Array.isArray(history) && history.slice(0, 5).map(track => (
                         <div 
                            key={`rec-${track.id}`}
                            onClick={() => onPlay(track, history)}
                            className="flex items-center gap-3 p-2 rounded-lg active:bg-white/5"
                        >
                             <img src={track.albumArt} className="w-12 h-12 rounded object-cover bg-shellff-gray" />
                             <div className="flex-1 min-w-0">
                                 <p className="text-sm font-bold text-white truncate">{track.title}</p>
                                 <p className="text-xs text-shellff-neutral truncate">{track.artist}</p>
                             </div>
                             <button className="p-2 text-shellff-neutral">
                                 <Play size={16} fill="currentColor"/>
                             </button>
                         </div>
                     ))}
                 </div>
            </section>

             {/* 5. Imported Link */}
             <div className="px-4">
                <button 
                    onClick={() => onNavigateTab('IMPORTED')}
                    className="w-full py-4 rounded-xl border border-shellff-gray bg-shellff-dark flex justify-between items-center px-4"
                >
                    <span className="text-sm font-bold text-shellff-neutral">Local Files on Device</span>
                    <ChevronRight size={16} className="text-shellff-neutral"/>
                </button>
             </div>
        </div>
    );
};
