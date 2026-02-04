
import React, { useRef, useEffect, useState, useMemo } from 'react';
import { X, Music, ChevronDown, MessageCircle } from 'lucide-react';
import { Track, LyricLine } from '../types';

interface LyricsViewProps {
    track: Track;
    currentTime: number;
    isOpen: boolean;
    onClose: () => void;
    onSeek: (time: number) => void;
}

export const LyricsView: React.FC<LyricsViewProps> = ({ track, currentTime, isOpen, onClose, onSeek }) => {
    const scrollRef = useRef<HTMLDivElement>(null);
    const [autoScroll, setAutoScroll] = useState(true);
    const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Mock lyrics if none exist for demo
    const lyrics = useMemo(() => {
        if (track.lyrics && track.lyrics.length > 0) return track.lyrics;
        return [
            { time: 0, text: "[Intro]" },
            { time: 4, text: "Lost in the static of a digital age" },
            { time: 8, text: "Turning the screen like a paperless page" },
            { time: 12, text: "Signals are weak but the vision is clear" },
            { time: 16, text: "Everything's far but I feel it right here" },
            { time: 20, text: "Oh, oh, independent flow" },
            { time: 24, text: "Where the centralized shadows never go" },
            { time: 30, text: "[Guitar Solo]" },
            { time: 45, text: "We built the walls but we forgot the door" },
            { time: 50, text: "Now we're just echoes on the marble floor" },
            { time: 55, text: "But Shellff is different, can't you see?" },
            { time: 60, text: "The music is yours and the spirit is free" }
        ] as LyricLine[];
    }, [track.id, track.lyrics]);

    // Find current line index
    const activeIndex = useMemo(() => {
        const index = lyrics.findIndex((l, i) => {
            const next = lyrics[i + 1];
            return currentTime >= l.time && (!next || currentTime < next.time);
        });
        return index !== -1 ? index : 0;
    }, [lyrics, currentTime]);

    // Handle Auto-Scroll to Active Line
    useEffect(() => {
        if (!isOpen || !autoScroll) return;

        const activeEl = document.getElementById(`lyric-${activeIndex}`);
        if (activeEl && scrollRef.current) {
            const container = scrollRef.current;
            const scrollPos = activeEl.offsetTop - (container.offsetHeight / 2) + (activeEl.offsetHeight / 2);
            container.scrollTo({ top: scrollPos, behavior: 'smooth' });
        }
    }, [activeIndex, isOpen, autoScroll]);

    // Resume auto-scroll after inactivity
    const handleUserScroll = () => {
        setAutoScroll(false);
        if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
        scrollTimeoutRef.current = setTimeout(() => setAutoScroll(true), 3000);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[200] bg-black text-white flex flex-col animate-fade-in overflow-hidden">
            {/* Dynamic Mesh Background (Immersive) */}
            <div className="absolute inset-0 z-0">
                <img 
                    src={track.albumArt} 
                    className="w-full h-full object-cover scale-150 blur-[80px] opacity-40 transition-all duration-1000"
                    alt="bg-blur"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/40 to-black/80"></div>
            </div>

            {/* Top Bar */}
            <div className="relative z-10 p-6 md:p-10 flex justify-between items-center bg-gradient-to-b from-black/60 to-transparent">
                <div className="flex items-center gap-4">
                    <img src={track.albumArt} className="w-12 h-12 md:w-16 md:h-16 rounded-lg shadow-2xl border border-white/10" />
                    <div>
                        <h2 className="text-lg md:text-xl font-display font-bold leading-tight line-clamp-1">{track.title}</h2>
                        <p className="text-sm text-white/60 font-medium">{track.artist}</p>
                    </div>
                </div>
                <button 
                    onClick={onClose}
                    className="p-3 bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-md transition-all border border-white/5 active:scale-90"
                >
                    <ChevronDown size={28} />
                </button>
            </div>

            {/* Lyrics Container */}
            <div 
                ref={scrollRef}
                onScroll={handleUserScroll}
                className="relative z-10 flex-1 overflow-y-auto custom-scrollbar px-6 md:px-20 pb-[30vh] pt-10 scroll-smooth"
            >
                <div className="max-w-3xl mx-auto space-y-4 md:space-y-6">
                    {lyrics.map((line, i) => {
                        const isActive = i === activeIndex;
                        const isPast = i < activeIndex;
                        return (
                            <div 
                                key={i}
                                id={`lyric-${i}`}
                                onClick={() => { onSeek(line.time); setAutoScroll(true); }}
                                className={`
                                    transition-all duration-500 cursor-pointer group py-1
                                    ${isActive 
                                        ? 'text-3xl md:text-5xl font-display font-bold text-shellff-teal drop-shadow-[0_0_15px_rgba(0,245,212,0.4)] opacity-100' 
                                        : isPast 
                                            ? 'text-2xl md:text-4xl font-display font-bold text-white/20' 
                                            : 'text-2xl md:text-4xl font-display font-bold text-white/30 group-hover:text-white/60'
                                    }
                                `}
                            >
                                {line.text}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Bottom Controls / Badge */}
            <div className="absolute bottom-0 left-0 right-0 p-8 flex justify-center pointer-events-none">
                <div className="bg-black/40 backdrop-blur-xl border border-white/10 px-6 py-2 rounded-full flex items-center gap-3 animate-slide-up">
                    <div className="w-2 h-2 bg-shellff-teal rounded-full animate-pulse"></div>
                    <span className="text-xs font-bold tracking-widest text-white/80 uppercase flex items-center gap-2">
                        <MessageCircle size={14} className="text-shellff-teal"/> Cortex Neural Lyrics
                    </span>
                </div>
            </div>
        </div>
    );
};
