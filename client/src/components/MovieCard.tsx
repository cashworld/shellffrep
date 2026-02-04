

import React from 'react';
import { Album } from '../types';
import { Play, Info, Check, Award } from 'lucide-react';

interface MovieCardProps {
  movie: Album;
  onClick: () => void;
  isSpotlight?: boolean;
}

export const MovieCard: React.FC<MovieCardProps> = ({ movie, onClick, isSpotlight }) => {
  return (
    <div 
      className="group relative cursor-pointer transition-all duration-300 md:hover:scale-110 md:hover:z-30" // Reduced from z-50 to z-30
      onClick={onClick}
    >
        {/* Poster Aspect Ratio 2:3 */}
        <div className={`relative aspect-[2/3] rounded-lg overflow-hidden shadow-lg border bg-shellff-gray ${isSpotlight ? 'border-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.3)]' : 'border-shellff-gray group-hover:border-shellff-teal'}`}>
            <img 
                src={movie.coverArt} 
                alt={movie.title} 
                className="w-full h-full object-cover transition-transform duration-500" 
                onError={(e) => {
                    // Fallback to a generative placeholder if image fails
                    e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(movie.title)}&size=512&background=1e1e1e&color=fff&length=2&font-size=0.33`;
                }}
            />
            
            {isSpotlight && (
                <div className="absolute top-2 left-2 bg-yellow-500 text-black text-[10px] font-bold px-2 py-1 rounded shadow-lg flex items-center gap-1 z-20">
                    <Award size={10} /> MUST BUY
                </div>
            )}
            
            {/* Netflix-style Hover Overlay */}
            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4">
                <div className="translate-y-4 group-hover:translate-y-0 transition-transform duration-300">
                    <h4 className="text-white font-display font-bold text-lg leading-tight mb-2 drop-shadow-md line-clamp-2">
                        {movie.title}
                    </h4>
                    
                    <div className="flex items-center gap-2 mb-3">
                        <span className="text-[10px] bg-white text-black font-bold px-1.5 py-0.5 rounded">HD</span>
                        <span className="text-[10px] text-green-400 font-bold">{movie.year}</span>
                    </div>

                    <div className="flex gap-2">
                        <button className="h-8 w-8 rounded-full bg-white text-black flex items-center justify-center hover:bg-shellff-teal transition-colors">
                            <Play size={14} fill="currentColor" />
                        </button>
                        <button className="h-8 w-8 rounded-full border border-white/50 text-white flex items-center justify-center hover:bg-white/20 transition-colors">
                            <Info size={14} />
                        </button>
                    </div>
                    
                    <div className="mt-3 flex flex-wrap gap-1">
                        <span className="text-[10px] text-shellff-neutral">{movie.genre}</span>
                    </div>
                </div>
            </div>
        </div>
    </div>
  );
};
