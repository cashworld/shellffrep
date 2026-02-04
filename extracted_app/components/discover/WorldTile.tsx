
import React from 'react';
import { TaxonomyNode } from '../../types';

interface WorldTileProps {
    node: TaxonomyNode;
    onClick: () => void;
}

const THEME_MAP: Record<string, string> = {
    'purple': 'bg-gradient-to-br from-[#9B5DE5] to-[#2A2A2A]',
    'teal': 'bg-gradient-to-br from-[#00F5D4] to-[#0f3d3e]',
    'midnight': 'bg-gradient-to-br from-[#2A2A2A] to-black',
    'sunrise': 'bg-gradient-to-br from-[#f59e0b] to-[#b91c1c]',
    'ocean': 'bg-gradient-to-br from-[#06b6d4] to-[#1e3a8a]',
    'gold': 'bg-gradient-to-br from-[#FFD700] to-[#5C4033]',
    'blue': 'bg-gradient-to-br from-[#3b82f6] to-[#1e3a8a]',
    'orange': 'bg-gradient-to-br from-[#f97316] to-[#7c2d12]',
    'pink': 'bg-gradient-to-br from-[#ec4899] to-[#831843]',
    'neon': 'bg-gradient-to-br from-[#10b981] to-[#047857]',
    'chill': 'bg-gradient-to-br from-[#60a5fa] to-[#1d4ed8]',
    'jazz': 'bg-gradient-to-br from-[#a855f7] to-[#4c1d95]',
    'classic': 'bg-gradient-to-br from-[#d97706] to-[#78350f]',
    'reggae': 'bg-gradient-to-br from-[#22c55e] to-[#facc15]',
    'synth': 'bg-gradient-to-br from-[#d946ef] to-[#4338ca]',
    'red': 'bg-gradient-to-br from-[#ef4444] to-[#7f1d1d]'
};

export const WorldTile: React.FC<WorldTileProps> = ({ node, onClick }) => {
    // If coverImage exists, use it with an overlay. Otherwise, use gradient theme.
    const gradientClass = THEME_MAP[node.theme || 'purple'] || THEME_MAP['purple'];
    
    // Mock metadata for visual completeness
    const creatorCount = Math.floor(Math.random() * 500) + 50;
    const isTrending = Math.random() > 0.7;

    return (
        <div 
            onClick={onClick}
            className={`
                relative rounded-2xl p-6 aspect-square cursor-pointer group 
                overflow-hidden transition-all duration-300 hover:scale-105 hover:shadow-2xl
                flex flex-col justify-between
                ${!node.coverImage ? gradientClass : 'bg-shellff-dark'}
            `}
        >
            {/* Background Image (if available) */}
            {node.coverImage && (
                <>
                    <img 
                        src={node.coverImage} 
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                        alt={node.label}
                        loading="lazy"
                    />
                    {/* Gradient Overlay for Text Readability */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent"></div>
                </>
            )}

            {/* Default Gradient Overlay if no image (already handled by class, but add extra dim) */}
            {!node.coverImage && <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors"></div>}
            
            <div className="relative z-10 flex justify-between items-start">
                {isTrending && (
                    <span className="text-[10px] font-bold bg-white/20 backdrop-blur-md px-2 py-0.5 rounded-full text-white uppercase tracking-wider flex items-center gap-1 border border-white/10">
                        Trending
                    </span>
                )}
            </div>

            <div className="relative z-10">
                <h3 className="text-2xl font-display font-bold text-white mb-1 drop-shadow-md">{node.label}</h3>
                <p className="text-xs text-white/80 font-medium">{creatorCount} Active Creators</p>
            </div>
            
            {/* Hover Glow Effect */}
            <div className="absolute -inset-full top-0 block h-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent to-white opacity-20 group-hover:animate-shine pointer-events-none" />
        </div>
    );
};
