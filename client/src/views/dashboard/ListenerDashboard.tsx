


import React, { useEffect, useState } from 'react';
import { User, Track, Album, Artist, TaxonomyNode } from '../../types';
import { AtmosphereContainer } from '../../components/dashboard/AtmosphereContainer';
import { GreetingHeader } from '../../components/dashboard/GreetingHeader';
import { ResumeRail } from '../../components/dashboard/ResumeRail';
import { ContentRail } from '../../components/dashboard/ContentRail';
import { feedService } from '../../services/feedService';
import { libraryService } from '../../services/libraryService';
import { catalogService } from '../../services/catalogService';
import { MOCK_ALBUMS, MOCK_ARTISTS, MOCK_TRACKS } from '../../constants';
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
    // State
    const [history, setHistory] = useState<Track[]>([]);
    const [newReleases, setNewReleases] = useState<Album[]>([]);
    const [yourWorlds, setYourWorlds] = useState<TaxonomyNode[]>([]);
    const [recommended, setRecommended] = useState<any[]>([]);
    const [liveEvents, setLiveEvents] = useState<any[]>([]);
    
    useEffect(() => {
        const loadDashboard = async () => {
            // 1. History (for Resume)
            const hist = await libraryService.getHistory(user.id);
            setHistory(hist);

            // 2. Following (New Releases)
            const followedIds = feedService.getFollowedIds();
            if (followedIds.length > 0) {
                // In real app, filter /catalog/releases by creatorId IN followedIds
                // Mock: Filter mock albums
                const followingReleases = MOCK_ALBUMS.filter(a => followedIds.includes(a.artistId) || followedIds.includes(a.creatorId || ''));
                setNewReleases(followingReleases.length > 0 ? followingReleases : MOCK_ALBUMS.slice(0, 4));
            } else {
                setNewReleases(MOCK_ALBUMS.slice(0, 4)); // Fallback
            }

            // 3. Your Worlds (Inferred Genres)
            if (hist.length > 0) {
                // Simple frequency map
                const genreCounts: Record<string, number> = {};
                hist.forEach(t => {
                    if (t.genre) genreCounts[t.genre] = (genreCounts[t.genre] || 0) + 1;
                });
                const topGenres = Object.entries(genreCounts)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 3)
                    .map(([g]) => g);
                
                // Fetch taxonomy nodes
                const allGenres = await catalogService.getGenres();
                const matchedNodes = allGenres.filter(n => topGenres.includes(n.label));
                setYourWorlds(matchedNodes);
            } else {
                 // Fallback defaults
                 const all = await catalogService.getGenres();
                 setYourWorlds(all.filter(n => n.isFeatured).slice(0, 3));
            }

            // 4. Recommendations
            const storefront = await catalogService.getStorefront('DASHBOARD');
            const aiSegment = storefront.segments.find(s => s.isAiCurated);
            if (aiSegment) setRecommended(aiSegment.items);
            else setRecommended(MOCK_TRACKS.slice(0, 6)); // Fallback

            // 5. Live Events
            const events = await eventService.getEvents();
            setLiveEvents(events.filter(e => e.status === 'LIVE' || e.status === 'SCHEDULED').slice(0, 4));
        };

        loadDashboard();
    }, [user.id]);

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
                />

                {/* 6. Live & Upcoming (Urgency) */}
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
                                        <p className="text-xs text-shellff-neutral">{evt.artist.name}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* 3. From Creators You Follow */}
                <ContentRail 
                    title="From Your Creators" 
                    items={newReleases} 
                    type="ALBUM" 
                    onAction={onViewAlbum}
                    onViewAll={() => onNavigate('feed', { type: 'following' })} 
                />

                {/* 4. Your Worlds */}
                <ContentRail 
                    title="Your Worlds" 
                    items={yourWorlds} 
                    type="WORLD" 
                    onAction={(node) => onNavigate('discover-search', { query: node.label })} 
                />

                {/* 5. Recommended */}
                <ContentRail 
                    title="Recommended for You" 
                    items={recommended} 
                    type={recommended[0]?.type === 'ALBUM' ? 'ALBUM' : 'TRACK'} 
                    onAction={(item) => item.type === 'ALBUM' || item.type === 'MOVIE' ? onViewAlbum(item) : onPlay(item, recommended)}
                    currentTrackId={currentTrack?.id}
                    isPlaying={!!isPlaying}
                />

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