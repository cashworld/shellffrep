
import React from 'react';
import { Track } from '../../types';
import { ResumeRail } from '../../components/dashboard/ResumeRail';
import { TrackRow } from './TrackRow';
import { Clock, PlayCircle } from 'lucide-react';
import { Artist } from '../../types';

interface ResumeViewProps {
    history: Track[];
    onPlay: (track: Track, queue: Track[]) => void;
    onToggleLike: (track: Track) => void;
    onAddToPlaylist: (track: Track) => void;
    likedTrackIds: string[];
    currentTrackId?: string;
    isPlaying: boolean;
    onViewArtist?: (artist: Artist) => void;
}

export const ResumeView: React.FC<ResumeViewProps> = ({ 
    history, onPlay, onToggleLike, onAddToPlaylist, likedTrackIds, currentTrackId, isPlaying, onViewArtist 
}) => {
    
    // In a real implementation, we would filter history for items with significant progress 
    // to populate the "Jump Back In" rail. Here we just use the existing ResumeRail component 
    // which handles that logic internally via playerService.
    
    return (
        <div className="space-y-10 animate-fade-in pb-20">
            {/* Jump Back In Rail */}
            <div>
                <div className="flex items-center gap-2 mb-4 px-1">
                    <PlayCircle size={20} className="text-shellff-teal" />
                    <h3 className="text-xl font-bold text-white">Jump Back In</h3>
                </div>
                <div className="-mx-4 md:mx-0 px-4 md:px-0">
                    <ResumeRail 
                        tracks={history} 
                        onPlay={onPlay} 
                        currentTrackId={currentTrackId} 
                        isPlaying={isPlaying} 
                    />
                </div>
            </div>

            {/* Recent History List */}
            <div>
                <div className="flex items-center gap-2 mb-4 px-1">
                    <Clock size={20} className="text-shellff-purple" />
                    <h3 className="text-xl font-bold text-white">Recently Played</h3>
                </div>
                
                <div className="bg-shellff-surface/30 rounded-2xl border border-shellff-gray overflow-hidden">
                    {history.length > 0 ? (
                        history.slice(0, 50).map((track, idx) => (
                            <TrackRow 
                                key={`hist-${track.id}-${idx}`}
                                track={track} 
                                idx={idx} 
                                onPlay={() => onPlay(track, history)} 
                                isLiked={likedTrackIds.includes(track.id)}
                                onToggleLike={() => onToggleLike(track)}
                                onAddToPlaylist={() => onAddToPlaylist(track)} 
                                isPlaying={isPlaying && currentTrackId === track.id}
                                isCurrent={currentTrackId === track.id}
                                onViewArtist={onViewArtist}
                            />
                        ))
                    ) : (
                        <div className="p-10 text-center text-shellff-neutral">
                            No listening history yet.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
