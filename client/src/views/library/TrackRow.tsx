import React from 'react';
import { Play, Heart, ListMusic, Youtube, Cloud, HardDrive, BarChart2 } from 'lucide-react';
import { Track, Artist } from '../../types';

interface TrackRowProps {
    track: Track;
    idx: number;
    onPlay: () => void;
    isLiked: boolean;
    onToggleLike: () => void;
    onAddToPlaylist: () => void;
    isPlaying: boolean;
    isCurrent: boolean;
    onViewArtist?: (artist: any) => void;
}

export const TrackRow: React.FC<TrackRowProps> = React.memo(({ 
    track, idx, onPlay, isLiked, onToggleLike, onAddToPlaylist, isPlaying, isCurrent, onViewArtist 
}) => {
    
    const handleArtistClick = (e: React.MouseEvent) => {
        if (onViewArtist && track.artistId) {
            e.stopPropagation();
            onViewArtist({ id: track.artistId, name: track.artist });
        }
    };

    const getSourceIcon = (source: string) => {
        switch(source) {
            case 'youtube': return <Youtube size={12} className="text-red-500" />;
            case 'soundcloud': return <Cloud size={12} className="text-orange-500" />;
            case 'local_device': return <HardDrive size={12} className="text-shellff-teal" />;
            default: return null;
        }
    };

    // If no art, generate a simple placeholder based on title/id hash
    const displayArt = track.albumArt || `https://ui-avatars.com/api/?name=${encodeURIComponent(track.title)}&background=2a2a2a&color=fff&size=64&font-size=0.4`;

    return (
        <div 
            className={`group px-4 py-3 flex items-center transition-all rounded-lg cursor-pointer border-b border-shellff-gray/30 last:border-0 
            ${isCurrent ? 'bg-shellff-purple/15 border-l-2 border-l-shellff-teal' : 'hover:bg-white/5 border-l-2 border-l-transparent'}`} 
            onClick={onPlay}
        >
            <span className={`w-8 text-sm font-mono flex items-center justify-center ${isCurrent ? 'text-shellff-teal' : 'text-shellff-neutral group-hover:hidden'}`}>
                {isPlaying && isCurrent ? <BarChart2 size={16} className="animate-pulse" /> : isCurrent ? <Play size={14} fill="currentColor"/> : idx + 1}
            </span>
            <span className={`w-8 hidden items-center justify-center ${isCurrent ? 'hidden' : 'group-hover:flex'}`}>
                <Play size={14} className="text-shellff-teal" fill="currentColor" />
            </span>
            
            <div className="relative mr-4">
                <img 
                    src={displayArt} 
                    className="h-10 w-10 rounded object-cover shadow-sm bg-shellff-dark" 
                    loading="lazy"
                />
                {track.source !== 'native' && (
                    <div className="absolute -bottom-1 -right-1 bg-black rounded-full p-0.5">
                        {getSourceIcon(track.source)}
                    </div>
                )}
            </div>
            
            <div className="flex-1 min-w-0">
                <h4 className={`font-medium text-sm truncate transition-colors ${isCurrent ? 'text-shellff-teal' : 'text-white group-hover:text-shellff-teal'}`}>{track.title}</h4>
                <span 
                    className={`text-xs text-shellff-neutral truncate ${onViewArtist && track.artistId ? 'hover:text-white hover:underline cursor-pointer' : ''}`}
                    onClick={handleArtistClick}
                >
                    {track.artist}
                </span>
            </div>
            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={(e) => { e.stopPropagation(); onToggleLike(); }} className={`p-2 hover:bg-white/10 rounded-full ${isLiked ? 'text-shellff-purple opacity-100' : 'text-shellff-neutral'}`}>
                    <Heart size={16} fill={isLiked ? "currentColor" : "none"} />
                </button>
                <button onClick={(e) => { e.stopPropagation(); onAddToPlaylist(); }} className="p-2 text-shellff-neutral hover:text-white hover:bg-white/10 rounded-full">
                    <ListMusic size={16} />
                </button>
            </div>
            <span className="w-12 text-right text-xs text-shellff-neutral font-mono ml-2">
                {Math.floor(track.duration / 60)}:{Math.floor(track.duration % 60).toString().padStart(2, '0')}
            </span>
        </div>
    );
});