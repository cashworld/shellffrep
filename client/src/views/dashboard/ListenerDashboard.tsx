
import React, { useEffect, useState } from 'react';
import { User, Track, Album, Artist, StorefrontSegment } from '../../types';
import { AtmosphereContainer } from '../../components/dashboard/AtmosphereContainer';
import { GreetingHeader } from '../../components/dashboard/GreetingHeader';
import { ResumeRail } from '../../components/dashboard/ResumeRail';
import { ContentRail } from '../../components/dashboard/ContentRail';
import { libraryService } from '../../services/libraryService';
import { catalogService } from '../../services/catalogService';
import { Zap, Ticket } from 'lucide-react';
import { eventService } from '../../services/eventService';

interface ListenerDashboardProps {
    user: User;
    onPlay: (track: Track, queue?: Track[]) => void;
    onViewAlbum: (album: Album) => void;
    onViewArtist: (artist: Artist) => void;
    onNavigate: (view: any, params?: any) => void;
    currentTrack?: Track | null;
    isPlaying?: boolean;
}

export const ListenerDashboard: React.FC<ListenerDashboardProps> = ({ 
    user, onPlay, onViewAlbum, onViewArtist, onNavigate, currentTrack, isPlaying 
}) => {
    const [history, setHistory] = useState<Track[]>([]);
    const [segments, setSegments] = useState<StorefrontSegment[]>([]);
    const [liveEvents, setLiveEvents] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    
    useEffect(() => {
        const loadDashboard = async () => {
            try {
                // 1. History (for Resume)
                const hist = await libraryService.getHistory(user.id);
                setHistory(hist);

                // 2. Fetch storefront segments from API
                const storefront = await catalogService.getStorefront('DASHBOARD');
                setSegments(storefront.segments || []);

                // 3. Live Events
                const events = await eventService.getEvents();
                setLiveEvents(events.filter(e => e.status === 'LIVE' || e.status === 'SCHEDULED').slice(0, 4));
            } catch (err) {
                console.error('Failed to load dashboard:', err);
            } finally {
                setLoading(false);
            }
        };

        loadDashboard();
    }, [user.id]);

    const getItemsFromSegment = (segment: StorefrontSegment) => {
        return segment.items?.map(item => item.album || item.track).filter(Boolean) || [];
    };

    if (loading) {
        return (
            <AtmosphereContainer enabled={user.contentPreferences?.atmosphere ?? true}>
                <div className="flex-1 flex flex-col items-center justify-center p-20 animate-pulse min-h-[60vh]">
                    <div className="relative w-16 h-16 mb-4">
                        <div className="absolute inset-0 border-4 border-shellff-purple/20 rounded-full"></div>
                        <div className="absolute inset-0 border-4 border-shellff-purple rounded-full border-t-transparent animate-spin"></div>
                    </div>
                    <p className="text-shellff-neutral font-medium">Loading your dashboard...</p>
                </div>
            </AtmosphereContainer>
        );
    }

    return (
        <AtmosphereContainer enabled={user.contentPreferences?.atmosphere ?? true}>
            <div className="max-w-7xl mx-auto px-4 md:px-8 pb-32 pt-2">
                
                <GreetingHeader userName={user.name} />

                {/* 2. Continue Listening (Priority) */}
                <ResumeRail 
                    tracks={history} 
                    onPlay={onPlay} 
                    currentTrackId={currentTrack?.id} 
                    isPlaying={!!isPlaying}
                    onViewAll={() => onNavigate('library')}
                />

                {/* Live & Upcoming Events */}
                {liveEvents.length > 0 && (
                    <section className="mb-10">
                        <div className="flex items-center gap-2 mb-4 px-1">
                            <Zap size={18} className="text-yellow-500 fill-yellow-500 animate-pulse"/>
                            <h3 className="text-lg font-bold text-white">Live & Upcoming</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {liveEvents.map(evt => (
                                <div 
                                    key={evt.id} 
                                    onClick={() => onNavigate('events')}
                                    className="bg-black/20 border border-white/5 hover:bg-white/10 hover:border-white/10 rounded-xl p-3 cursor-pointer transition-all flex gap-3 items-center group"
                                >
                                    <div className="relative h-12 w-12 rounded-lg overflow-hidden shrink-0">
                                        <img src={evt.coverImage} className="h-full w-full object-cover" />
                                        {evt.status === 'LIVE' && <div className="absolute inset-0 bg-red-600/60 flex items-center justify-center font-bold text-[8px] text-white">LIVE</div>}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="font-bold text-sm text-white truncate group-hover:text-shellff-teal transition-colors">{evt.title}</p>
                                        <p className="text-xs text-shellff-neutral">{evt.artist?.name}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* Dynamic Storefront Segments from API */}
                {segments.map((segment) => {
                    const items = getItemsFromSegment(segment);
                    if (items.length === 0) return null;
                    
                    const segmentType = segment.type === 'MUSIC' ? 'ALBUM' : 
                                       segment.type === 'AUDIOBOOK' ? 'ALBUM' : 
                                       segment.type === 'MOVIE' ? 'ALBUM' : 'ALBUM';
                    
                    return (
                        <ContentRail 
                            key={segment.id}
                            title={segment.title} 
                            items={items} 
                            type={segmentType}
                            onAction={(item) => onViewAlbum(item)}
                            onViewAll={() => onNavigate('section_detail', { segmentId: segment.id })}
                            currentTrackId={currentTrack?.id}
                            isPlaying={!!isPlaying}
                        />
                    );
                })}

                {/* 7. Collections Teaser */}
                <section className="mt-12 pt-8 border-t border-white/5">
                     <div 
                        onClick={() => onNavigate('library')}
                        className="bg-gradient-to-r from-shellff-purple/10 to-shellff-teal/10 p-6 rounded-2xl border border-white/5 hover:border-shellff-purple/30 cursor-pointer transition-all group"
                     >
                         <div className="flex justify-between items-center">
                             <div>
                                 <h3 className="text-xl font-bold text-white group-hover:text-shellff-purple transition-colors">Your Library</h3>
                                 <p className="text-sm text-shellff-neutral mt-1">Saved tracks, collected drops, and playlists.</p>
                             </div>
                             <div className="h-10 w-10 bg-shellff-surface rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                                 <Ticket size={20} className="text-white"/>
                             </div>
                         </div>
                     </div>
                </section>

            </div>
        </AtmosphereContainer>
    );
};