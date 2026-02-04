
import React from 'react';
import { Artist } from '../types';
import { CheckCircle } from 'lucide-react';

interface ArtistCardProps {
  artist: Artist;
  onClick?: () => void;
}

export const ArtistCard: React.FC<ArtistCardProps> = ({ artist, onClick }) => {
  return (
    <div 
      onClick={onClick}
      className="flex flex-col items-center p-4 bg-shellff-surface rounded-xl border border-shellff-gray hover:border-shellff-teal hover:bg-shellff-surface/80 transition-all cursor-pointer group"
    >
        <div className="relative mb-3">
             <img src={artist.avatar} alt={artist.name} className="h-24 w-24 rounded-full object-cover shadow-lg group-hover:scale-105 transition-transform" />
             {artist.verified && (
                 <div className="absolute bottom-0 right-0 bg-shellff-dark rounded-full p-0.5">
                     <CheckCircle size={20} className="text-blue-400 fill-current" />
                 </div>
             )}
        </div>
        <h4 className="font-bold text-white text-center">{artist.name}</h4>
        <p className="text-xs text-shellff-neutral text-center mt-1">{artist.followers?.toLocaleString() ?? 0} Followers</p>
        <div className="flex gap-1 mt-3">
            {artist.genres.slice(0, 2).map(g => (
                <span key={g} className="text-[10px] bg-shellff-gray text-shellff-neutral px-2 py-1 rounded-full">{g}</span>
            ))}
        </div>
    </div>
  );
};
