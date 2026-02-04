
import React, { useEffect, useState } from 'react';
import { Reaction } from '../types';

interface ReactionOverlayProps {
    reactions: Reaction[];
    currentTime: number;
    duration: number;
    onReactionClick?: (reaction: Reaction) => void;
}

export const ReactionOverlay: React.FC<ReactionOverlayProps> = ({ reactions, currentTime, duration, onReactionClick }) => {
    // Only show reactions that are within a small window of current time (e.g., +/- 5 seconds) to avoid clutter,
    // OR render them statically on the bar.
    // Strategy: Render markers on the bar, and float active ones.

    // 1. Filter visible active floating emojis (triggered within last 2 seconds of playback)
    const activeReactions = reactions.filter(r => 
        r.timestamp >= currentTime - 0.5 && r.timestamp <= currentTime + 0.5
    );

    return (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {activeReactions.map((r) => (
                <div 
                    key={r.id}
                    className={`absolute bottom-8 animate-float-up flex flex-col items-center opacity-0 ${r.isPremium ? 'z-20 scale-125' : 'z-10'}`}
                    style={{ 
                        left: `${(r.timestamp / duration) * 100}%`,
                        animationName: 'floatUpFade', 
                        animationDuration: '2s',
                        animationFillMode: 'forwards'
                    }}
                >
                    <span className="text-2xl drop-shadow-md filter">{r.emoji}</span>
                    {r.isPremium && (
                        <span className="text-[8px] bg-yellow-500 text-black px-1 rounded font-bold uppercase shadow-glow-gold">
                            Premium
                        </span>
                    )}
                </div>
            ))}

            <style>{`
                @keyframes floatUpFade {
                    0% { transform: translateY(0) scale(0.5); opacity: 0; }
                    20% { transform: translateY(-20px) scale(1.2); opacity: 1; }
                    100% { transform: translateY(-100px) scale(1); opacity: 0; }
                }
            `}</style>
        </div>
    );
};
