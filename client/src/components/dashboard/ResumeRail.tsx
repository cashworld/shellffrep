
import React from 'react';
import { Track } from '../../types';
import { Play, Pause, ChevronRight } from 'lucide-react';
import { playerService } from '../../services/playerService';
import { HorizontalScrollSegment } from '../HorizontalScrollSegment';

interface ResumeRailProps {
    tracks: Track[];
    onPlay: (track: Track, queue: Track[]) => void;
    currentTrackId?: string;
    isPlaying: boolean;
    onViewAll?: () => void;
}

export const ResumeRail: React.FC<ResumeRailProps> = ({ tracks, onPlay, currentTrackId, isPlaying, onViewAll }) => {
    const progressMap = playerService.getAllProgress();
    const activeResumes = tracks.filter(t => progressMap[t.id]).slice(0, 10);

    if (activeResumes.length === 0) return null;

    return (
        <section className="mb-10 animate-fade-in">
            <div className="flex justify-between items-end mb-4 px-1">
                <h3 className="text-lg font-bold text-white">Continue Listening</h3>
                {onViewAll && (
                    <button 
                        onClick={onViewAll} 
                        className="text-xs font-bold text-shellff-teal hover:text-white uppercase tracking-wider flex items-center gap-1 transition-colors"
                        data-testid="link-see-all-continue-listening"
                    >
                        See All <ChevronRight size={12}/>
                    </button>
                )}
            </div>

            <HorizontalScrollSegment>
                {activeResumes.map(track => {
                    const prog = progressMap[track.id];
                    const percent = prog ? (prog.currentTime / prog.duration) * 100 : 0;
                    const timeLeft = prog ? Math.ceil((prog.duration - prog.currentTime) / 60) : 0;
                    const isTrackPlaying = isPlaying && currentTrackId === track.id;

                    return (
                        <div 
                            key={track.id} 
                            onClick={() => onPlay(track, [track])}
                            className="snap-start shrink-0 w-64 md:w-72 bg-shellff-surface/40 hover:bg-shellff-surface/80 border border-white/5 hover:border-white/10 rounded-xl p-3 cursor-pointer group transition-all"
                        >
                            <div className="flex gap-4 items-center">
                                <div className="relative h-16 w-16 rounded-lg overflow-hidden shrink-0">
                                    <img src={track.albumArt} className="h-full w-full object-cover" />
                                    <div className={`absolute inset-0 bg-black/30 flex items-center justify-center transition-opacity ${isTrackPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                                        {isTrackPlaying ? <Pause size={20} fill="white" className="text-white"/> : <Play size={20} fill="white" className="text-white"/>}
                                    </div>
                                </div>
                                <div className="min-w-0 flex-1">
                                    <h4 className={`font-bold text-sm truncate mb-1 ${isTrackPlaying ? 'text-shellff-teal' : 'text-white'}`}>{track.title}</h4>
                                    <p className="text-xs text-shellff-neutral truncate">{track.artist}</p>
                                    <p className="text-[10px] text-shellff-neutral/60 mt-1">{timeLeft}m left</p>
                                </div>
                            </div>
                            
                            <div className="mt-3 h-1 bg-white/10 rounded-full overflow-hidden">
                                <div className="h-full bg-shellff-purple rounded-full" style={{ width: `${percent}%` }}></div>
                            </div>
                        </div>
                    );
                })}
            </HorizontalScrollSegment>
        </section>
    );
};
