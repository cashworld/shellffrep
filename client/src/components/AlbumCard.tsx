import React from 'react';
import { Album, Artist } from '../types';
import { Play, Pause, Award } from 'lucide-react';

interface AlbumCardProps {
  album: Album;
  onClick: () => void;
  showPrice?: boolean;
  isPlaying?: boolean; // If any track from this album is playing
  isCurrent?: boolean; // Generally checks context
  onViewArtist?: (artist: Artist) => void;
  isSpotlight?: boolean; // Added for Patronage
}

export const AlbumCard: React.FC<AlbumCardProps> = ({ album, onClick, showPrice = true, isPlaying = false, isCurrent = false, onViewArtist, isSpotlight }) => {
  const isFree = album.price === 'Stream Only' || album.price === 'Free' || album.price === '0';
  const showPause = isPlaying && isCurrent;

  const handleArtistClick = (e: React.MouseEvent) => {
      if (onViewArtist && album.artistId) {
          e.stopPropagation();
          onViewArtist({ id: album.artistId, name: album.artist } as Artist);
      }
  };

  return (
    <div className="group cursor-pointer" onClick={onClick}>
        <div className={`aspect-square rounded-xl overflow-hidden mb-3 border transition-colors relative ${isSpotlight ? 'border-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.3)]' : 'border-shellff-gray group-hover:border-shellff-purple'}`}>
            <img 
                src={album.coverArt} 
                alt={album.title} 
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                loading="lazy"
            />
            
            {/* Play/Pause Overlay */}
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="h-12 w-12 rounded-full bg-shellff-purple/90 text-white flex items-center justify-center shadow-glow-purple transform scale-90 group-hover:scale-100 transition-transform">
                    {showPause ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
                </div>
            </div>

            {isSpotlight && (
                <div className="absolute top-2 left-2 bg-yellow-500 text-black text-[10px] font-bold px-2 py-1 rounded shadow-lg flex items-center gap-1 z-10">
                    <Award size={10} /> MUST BUY
                </div>
            )}

            {showPrice && !isFree && (
                <div className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-sm text-white text-[10px] font-bold px-2 py-0.5 rounded border border-white/20 pointer-events-none">
                    {album.price}
                </div>
            )}
        </div>
        <h4 className="font-bold text-white truncate text-sm">{album.title}</h4>
        <p 
            className={`text-xs text-shellff-neutral truncate ${onViewArtist ? 'hover:text-white hover:underline' : ''}`}
            onClick={handleArtistClick}
        >
            {album.artist}
        </p>
        <p className="text-[10px] text-shellff-teal mt-0.5 uppercase tracking-wide">{album.genre}</p>
    </div>
  );
};