
import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Activity, Track, Album, User, SocialConfig, AdsConfig, Campaign } from '../types';
import { feedService } from '../services/feedService';
import { PenTool, Megaphone, ExternalLink, Zap, Mic2, RefreshCw, Crown, TrendingUp, UserPlus, Star, ArrowRight, Search, X } from 'lucide-react';
import { FeedCard } from '../components/FeedCard';
import { FeedSkeleton } from '../components/FeedSkeleton';
import { ComposerModal } from '../components/ComposerModal';
import { Button } from '../components/Button';
import { adService } from '../services/adService';
import { adminService } from '../services/adminService';
import { GoogleAdSlot } from '../components/GoogleAdSlot';
import { uiService } from '../services/uiService';
import { TipModal } from '../components/TipModal';
import { SecureVideoPlayer } from '../components/SecureVideoPlayer';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Tabs } from '../components/Tabs';

interface FeedProps {
    onPlay: (track: Track, queue?: Track[]) => void;
    onViewAlbum: (album: Album) => void;
    onNavigate: (view: any, params?: any) => void;
    currentTrack?: Track | null;
    isPlaying?: boolean;
    likedTrackIds?: string[];
    onToggleLike?: (id: string) => void;
    user: User;
}

export const Feed: React.FC<FeedProps> = ({ 
    onPlay, 
    onViewAlbum, 
    onNavigate, 
    currentTrack, 
    isPlaying, 
    likedTrackIds = [], 
    onToggleLike, 
    user 
}) => {
    const [activities, setActivities] = useState<Activity[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'foryou' | 'following' | 'communities'>('foryou');
    
    const [showComposer, setShowComposer] = useState(false);
    const [quoteTarget, setQuoteTarget] = useState<Activity | null>(null);
    const [socialConfig, setSocialConfig] = useState<SocialConfig | null>(null);
    const [adsConfig, setAdsConfig] = useState<AdsConfig | null>(null);
    const [nativeAds, setNativeAds] = useState<Campaign[]>([]);
    
    // Sidebar Data
    const [whoToFollow, setWhoToFollow] = useState<any[]>([]);

    // Pull-to-Refresh State
    const [pullY, setPullY] = useState(0);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const startY = useRef(0);
    const containerRef = useRef<HTMLDivElement>(null);

    // Tip Modal State
    const [tipTarget, setTipTarget] = useState<{ userId: string, userName: string } | null>(null);

    // --- Video Player State ---
    const [showVideoPlayer, setShowVideoPlayer] = useState(false);
    const [activeVideo, setActiveVideo] = useState<{ url: string, title: string, source: 'native' | 'youtube', poster: string } | null>(null);

    // --- SEARCH STATE ---
    const [searchQuery, setSearchQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [searchResults, setSearchResults] = useState<{ top: Activity[], latest: Activity[], people: any[] } | null>(null);
    const [searchTab, setSearchTab] = useState('top');

    // Scroll Restoration - Runs after activities update
    useLayoutEffect(() => {
        if (activities.length > 0 && !searchQuery) {
            const lastInteractionId = uiService.getLastInteraction('feed');
            if (lastInteractionId) {
                const element = document.getElementById(`post-${lastInteractionId}`);
                if (element) {
                    element.scrollIntoView({ block: 'nearest' });
                    return;
                }
            }

            const savedScroll = uiService.getScrollPosition('feed');
            if (savedScroll > 0) {
                const mainEl = document.getElementById('main-content');
                if (mainEl) {
                    mainEl.scrollTo(0, savedScroll);
                }
            }
        }
    }, [activities, searchQuery]);

    useEffect(() => {
        loadFeed();
        adminService.getSystemConfig().then(c => {
            setSocialConfig(c.socialConfig);
            setAdsConfig(c.adsConfig);
        });
        // Fetch Native Feed Ads
        adService.getFeedAds(user.id).then(setNativeAds);
        feedService.getWhoToFollow().then(setWhoToFollow);
    }, [activeTab]);

    const loadFeed = async (isRefresh = false) => {
        if (!isRefresh) setIsLoading(true);
        try {
            const data = await feedService.getFeed(user.id, activeTab);
            setActivities(data);
        } finally {
            setIsLoading(false);
            if (isRefresh) setIsRefreshing(false);
        }
    };

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!searchQuery.trim()) return;
        setIsSearching(true);
        try {
            const results = await feedService.search(searchQuery);
            setSearchResults(results || { top: [], latest: [], people: [] });
        } finally {
            setIsSearching(false);
        }
    };

    const clearSearch = () => {
        setSearchQuery('');
        setSearchResults(null);
    };

    // --- Pull-to-Refresh Logic ---
    const handleTouchStart = (e: React.TouchEvent) => {
        const mainEl = document.getElementById('main-content');
        if (mainEl && mainEl.scrollTop === 0) {
            startY.current = e.touches[0].clientY;
        } else {
            startY.current = 0;
        }
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        if (startY.current === 0 || isRefreshing) return;
        const currentY = e.touches[0].clientY;
        const diff = currentY - startY.current;
        
        if (diff > 0 && diff < 200) {
            setPullY(diff);
        }
    };

    const handleTouchEnd = () => {
        if (pullY > 70) {
            setIsRefreshing(true);
            setPullY(0);
            loadFeed(true);
        } else {
            setPullY(0);
        }
        startY.current = 0;
    };

    const handlePostFeed = async (content: string, attachment?: Track | Album) => {
        // Optimistic UI Update
        const newPost: Activity = {
            id: `post-${Date.now()}`,
            type: 'POST',
            userId: user.id,
            userName: user.name,
            userAvatar: user.avatar,
            timestamp: new Date().toISOString(),
            content: content,
            mediaAttachment: attachment,
            referenceActivity: quoteTarget || undefined,
            stats: { views: 0, likes: 0, reposts: 0, comments: 0 }
        };
        
        // Call backend (includes Cortex check)
        feedService.createPost(content, attachment).then(() => {
             // In real app, re-fetch or replace optimistic with real
        });
        
        setActivities([newPost, ...activities]);
        setQuoteTarget(null); 
    };

    const handleReFeed = (activity: Activity, mode: 'repost' | 'quote') => {
        if (mode === 'repost') {
            const repost: Activity = {
                id: `repost-${Date.now()}`,
                type: 'REPOST',
                userId: user.id,
                userName: user.name,
                userAvatar: user.avatar,
                timestamp: new Date().toISOString(),
                referenceActivity: activity,
                stats: { views: 0, likes: 0, reposts: 0, comments: 0 }
            };
            setActivities([repost, ...activities]);
            feedService.repost(activity.id);
        } else {
            setQuoteTarget(activity);
            setShowComposer(true);
        }
    };

    const handleReply = (activity: Activity) => {
        uiService.setLastInteraction('feed', activity.id);
        onNavigate('post_detail', { postId: activity.id });
    };

    const handleAdClick = (campaignId: string, url?: string) => {
        adService.trackMetric(campaignId, 'CLICK');
        if (url) {
            if (url.startsWith('#')) {
                const view = url.substring(1);
                onNavigate(view);
            } else {
                window.open(url, '_blank');
            }
        }
    };

    const handlePlayVideo = (media: any) => {
        setActiveVideo({
            url: media.videoUrl || media.audioUrl,
            title: media.title,
            source: media.source || 'native',
            poster: media.coverArt || media.albumArt
        });
        setShowVideoPlayer(true);
    };

    const renderActivityList = (list: Activity[]) => {
        if (!list || !Array.isArray(list)) return null;
        return list.map((act, index) => (
             <FeedCard 
                key={act.id} 
                activity={act} 
                onPlay={onPlay} 
                onPlayVideo={handlePlayVideo} 
                onViewAlbum={onViewAlbum} 
                onNavigate={onNavigate} 
                onToggleLike={onToggleLike || (() => {})} 
                onReFeed={handleReFeed}
                onReply={handleReply}
                onTip={(targetId, targetName) => setTipTarget({ userId: targetId, userName: targetName })}
                isPlaying={isPlaying} 
                currentTrackId={currentTrack?.id} 
                isLiked={likedTrackIds.includes(act.targetId || '')} 
                currentUser={user} 
            />
        ));
    };

    const renderFeedWithAds = () => {
        const adFreq = socialConfig?.adFrequency || 7;
        const result: React.ReactNode[] = [];
        let adCounter = 0;
        
        activities.forEach((act, index) => {
            // Track impressions via visibility (Basic)
            // In a real implementation, we wrap FeedCard in an IntersectionObserver component
            
            result.push(
                <FeedCard 
                    key={act.id} 
                    activity={act} 
                    onPlay={onPlay} 
                    onPlayVideo={handlePlayVideo} 
                    onViewAlbum={onViewAlbum} 
                    onNavigate={onNavigate} 
                    onToggleLike={onToggleLike || (() => {})} 
                    onReFeed={handleReFeed}
                    onReply={handleReply}
                    onTip={(targetId, targetName) => setTipTarget({ userId: targetId, userName: targetName })}
                    isPlaying={isPlaying} 
                    currentTrackId={currentTrack?.id} 
                    isLiked={likedTrackIds.includes(act.targetId || '')} 
                    currentUser={user} 
                />
            );

            if ((index + 1) % adFreq === 0) {
                if (adsConfig?.enabled && adsConfig.adUnitPathDisplay) {
                     result.push(
                        <div key={`ad-google-${index}`} className="p-4 mb-4 rounded-2xl bg-shellff-dark border border-shellff-gray flex flex-col items-center gap-2">
                             <p className="text-[10px] text-shellff-neutral uppercase tracking-widest self-start">Advertisement</p>
                             <GoogleAdSlot 
                                id={`feed-ad-${index}`}
                                adUnitPath={adsConfig.adUnitPathDisplay}
                                size={[[300, 250], [336, 280]]}
                                className="w-full min-h-[250px]"
                             />
                        </div>
                     );
                } else if (nativeAds.length > 0) {
                    const ad = nativeAds[adCounter % nativeAds.length];
                    const creative = ad.creatives?.[0];
                    adCounter++;

                    if (creative) {
                        result.push(
                            <div key={`ad-native-${index}`} className="mb-4 rounded-2xl border border-shellff-gray bg-gradient-to-r from-shellff-dark to-purple-900/10 overflow-hidden group hover:border-shellff-purple/50 transition-all cursor-pointer shadow-lg" onClick={() => handleAdClick(ad.id, creative.clickUrl)}>
                                <div className="px-4 py-2 flex justify-between items-center bg-black/20">
                                    <div className="flex items-center gap-2">
                                        <Megaphone size={14} className="text-shellff-purple" />
                                        <span className="text-xs font-bold text-white">Promoted</span>
                                    </div>
                                    <span className="text-[10px] text-shellff-neutral uppercase tracking-wider">Sponsored</span>
                                </div>
                                {creative.assetUrl && (
                                    <div className="w-full bg-black relative aspect-video">
                                        <img src={creative.assetUrl} className="w-full h-full object-cover" />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent flex flex-col justify-end p-4">
                                            <h4 className="text-2xl font-bold text-white drop-shadow-md leading-tight">{creative.headline}</h4>
                                            <p className="text-sm text-gray-200 line-clamp-2 mt-1 drop-shadow">{creative.body}</p>
                                        </div>
                                    </div>
                                )}
                                <div className="p-3 bg-shellff-dark border-t border-shellff-gray/30 flex justify-end">
                                     <button className="text-xs text-shellff-teal font-bold flex items-center gap-1 hover:underline">
                                         Visit Link <ExternalLink size={12}/>
                                     </button>
                                </div>
                            </div>
                        );
                    }
                }
            }
        });
        return result;
    };

    return (
        <div 
            ref={containerRef}
            className="min-h-screen bg-transparent animate-fade-in pb-20 relative px-2 md:px-0"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
        >
            {(pullY > 0 || isRefreshing) && (
                <div 
                    className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex items-center justify-center p-2 rounded-full bg-shellff-surface shadow-xl border border-shellff-gray transition-transform duration-200 ease-out"
                    style={{ transform: `translate(-50%, ${pullY > 0 ? pullY * 0.4 : 0}px)` }}
                >
                    <RefreshCw size={24} className={`text-shellff-purple ${isRefreshing ? 'animate-spin' : ''}`} style={{ transform: `rotate(${pullY * 2}deg)` }} />
                </div>
            )}
            
            <div className="flex justify-center lg:gap-8 lg:px-6 max-w-[1100px] mx-auto">
                
                {/* --- MAIN FEED COLUMN --- */}
                <div className="w-full lg:max-w-[720px] lg:flex-1">
                    
                    {/* Unified Search Header */}
                    <div className="sticky top-0 z-30 bg-shellff-dark/95 backdrop-blur-xl border-b border-shellff-gray mb-4 rounded-b-2xl shadow-lg p-2">
                        <form onSubmit={handleSearch} className="relative mb-2">
                            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-shellff-neutral"/>
                            <input 
                                className="w-full bg-shellff-surface border border-shellff-gray rounded-xl pl-10 pr-10 py-2.5 text-sm text-white focus:border-shellff-purple outline-none"
                                placeholder="Search Shellff..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                            />
                            {searchQuery && (
                                <button type="button" onClick={clearSearch} className="absolute right-3 top-1/2 -translate-y-1/2 text-shellff-neutral hover:text-white">
                                    <X size={16}/>
                                </button>
                            )}
                        </form>
                        
                        {!searchQuery ? (
                            <div className="flex w-full">
                                <button onClick={() => setActiveTab('foryou')} className={`flex-1 py-3 text-sm font-bold text-center transition-all relative ${activeTab === 'foryou' ? 'text-white' : 'text-shellff-neutral hover:text-white'}`}>
                                    Resonance {activeTab === 'foryou' && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-shellff-purple rounded-full"></div>}
                                </button>
                                <button onClick={() => setActiveTab('following')} className={`flex-1 py-3 text-sm font-bold text-center transition-all relative ${activeTab === 'following' ? 'text-white' : 'text-shellff-neutral hover:text-white'}`}>
                                    Following {activeTab === 'following' && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-shellff-purple rounded-full"></div>}
                                </button>
                                <button onClick={() => setActiveTab('communities')} className={`flex-1 py-3 text-sm font-bold text-center transition-all relative ${activeTab === 'communities' ? 'text-white' : 'text-shellff-neutral hover:text-white'}`}>
                                    Communities {activeTab === 'communities' && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-shellff-purple rounded-full"></div>}
                                </button>
                            </div>
                        ) : (
                            <div className="flex w-full">
                                <button onClick={() => setSearchTab('top')} className={`flex-1 py-3 text-sm font-bold text-center ${searchTab === 'top' ? 'text-shellff-teal border-b-2 border-shellff-teal' : 'text-shellff-neutral'}`}>Top</button>
                                <button onClick={() => setSearchTab('latest')} className={`flex-1 py-3 text-sm font-bold text-center ${searchTab === 'latest' ? 'text-shellff-teal border-b-2 border-shellff-teal' : 'text-shellff-neutral'}`}>Latest</button>
                                <button onClick={() => setSearchTab('people')} className={`flex-1 py-3 text-sm font-bold text-center ${searchTab === 'people' ? 'text-shellff-teal border-b-2 border-shellff-teal' : 'text-shellff-neutral'}`}>People</button>
                            </div>
                        )}
                    </div>

                    {/* Compose Console */}
                    {!searchQuery && (
                        <div className="hidden md:block mb-6 bg-[#16181c] rounded-2xl p-4 border border-shellff-gray shadow-xl relative overflow-hidden group">
                            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-shellff-purple to-shellff-teal opacity-50"></div>
                            <div className="flex gap-4">
                                <img src={user.avatar} className="w-12 h-12 rounded-full border-2 border-shellff-gray object-cover" />
                                <div className="flex-1">
                                    <div 
                                        className="text-shellff-neutral/50 text-lg cursor-text py-2 font-medium"
                                        onClick={() => { setQuoteTarget(null); setShowComposer(true); }}
                                    >
                                        Broadcast to the network...
                                    </div>
                                    <div className="flex justify-between items-center mt-3 pt-3 border-t border-shellff-gray/30">
                                        <div className="flex gap-4 text-shellff-neutral">
                                            <Mic2 size={18} className="hover:text-shellff-teal cursor-pointer transition-colors" />
                                            <ExternalLink size={18} className="hover:text-shellff-teal cursor-pointer transition-colors" />
                                        </div>
                                        <Button size="sm" onClick={() => { setQuoteTarget(null); setShowComposer(true); }} className="rounded-full px-6 font-bold shadow-glow-purple">
                                            Feed
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Feed Content */}
                    {isLoading || isSearching ? (
                        <FeedSkeleton />
                    ) : searchQuery && searchResults ? (
                         <div className="space-y-4">
                             {searchTab === 'people' && (
                                 <div className="space-y-2">
                                     {searchResults.people && Array.isArray(searchResults.people) && searchResults.people.map(p => (
                                         <div key={p.id} className="flex items-center gap-3 p-3 bg-shellff-surface rounded-xl border border-shellff-gray cursor-pointer" onClick={() => onNavigate('profile', { id: p.id })}>
                                             <img src={p.avatar} className="w-10 h-10 rounded-full"/>
                                             <span className="font-bold text-white">{p.name}</span>
                                         </div>
                                     ))}
                                 </div>
                             )}
                             {searchTab !== 'people' && renderActivityList(searchTab === 'top' ? (searchResults.top || []) : (searchResults.latest || []))}
                             {searchTab !== 'people' && (!searchResults.top || searchResults.top.length === 0) && (!searchResults.latest || searchResults.latest.length === 0) && <p className="text-center text-shellff-neutral py-10">No results found.</p>}
                         </div>
                    ) : activities.length > 0 ? (
                        <div className="space-y-4 lg:space-y-6">
                            {renderFeedWithAds()}
                        </div>
                    ) : (
                        <div className="text-center py-20 px-8 border border-dashed border-shellff-gray rounded-2xl bg-shellff-surface/30">
                            <h3 className="text-2xl font-bold text-white mb-2">Welcome to Shellff!</h3>
                            <p className="text-shellff-neutral">The frequency is quiet here. Find people and topics to follow now.</p>
                        </div>
                    )}
                </div>

                {/* --- RIGHT SIDEBAR (DESKTOP) --- */}
                <div className="hidden lg:block w-[280px] shrink-0">
                    <div className="sticky top-24 space-y-6">
                        
                        <Card className="p-4 border-l-4 border-l-shellff-purple">
                            <div className="flex items-center gap-2 mb-3">
                                <Crown size={18} className="text-yellow-500" />
                                <span className="font-bold text-white text-sm">Patron Status</span>
                            </div>
                            <div className="flex justify-between text-xs text-shellff-neutral mb-1">
                                <span>Cycle Progress</span>
                                <span className="text-white font-bold">{user.patronage?.points || 0} / 10</span>
                            </div>
                            <div className="h-1.5 bg-shellff-dark rounded-full overflow-hidden">
                                <div className="h-full bg-yellow-500 transition-all" style={{ width: `${Math.min(100, ((user.patronage?.points || 0) / 10) * 100)}%` }}></div>
                            </div>
                        </Card>

                        <div className="bg-shellff-surface rounded-2xl p-5 border border-shellff-gray">
                            <h4 className="text-white font-bold mb-4 flex items-center gap-2">
                                <TrendingUp size={16} className="text-shellff-teal"/> Trending Now
                            </h4>
                            <div className="space-y-3">
                                {[
                                    { tag: '#Afrobeats', count: '12.5K', color: 'text-[#00F5D4]' },
                                    { tag: '#NewMusicFriday', count: '8.2K', color: 'text-[#9B5DE5]' },
                                    { tag: '#Web3', count: '5.1K', color: 'text-white' }
                                ].map(trend => (
                                    <div key={trend.tag} className="flex justify-between items-center cursor-pointer hover:bg-white/5 p-1 rounded transition-colors" onClick={() => { setSearchQuery(trend.tag); handleSearch({ preventDefault: () => {} } as any); }}>
                                        <div>
                                            <p className={`text-sm font-bold ${trend.color}`}>{trend.tag}</p>
                                            <p className="text-[10px] text-shellff-neutral">{trend.count} posts</p>
                                        </div>
                                        <ArrowRight size={14} className="text-shellff-neutral/50"/>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-shellff-surface rounded-2xl p-5 border border-shellff-gray">
                            <h4 className="text-white font-bold mb-4 flex items-center gap-2">
                                <UserPlus size={16} className="text-shellff-purple"/> Who to Follow
                            </h4>
                            <div className="space-y-4">
                                {whoToFollow && Array.isArray(whoToFollow) && whoToFollow.map((creator, i) => (
                                    <div key={i} className="flex items-center gap-3">
                                        <img src={creator.img} className="w-9 h-9 rounded-full object-cover" />
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-bold text-white truncate cursor-pointer hover:underline" onClick={() => onNavigate('profile', { id: creator.id })}>{creator.name}</p>
                                            <p className="text-[10px] text-shellff-neutral truncate">{creator.handle}</p>
                                        </div>
                                        <button className="text-[10px] font-bold text-shellff-purple border border-shellff-purple/30 px-2 py-1 rounded-full hover:bg-shellff-purple hover:text-white transition-colors">
                                            Follow
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                    </div>
                </div>
            </div>

            <button 
                onClick={() => { setQuoteTarget(null); setShowComposer(true); }}
                className="md:hidden fixed bottom-24 right-4 w-14 h-14 bg-shellff-purple rounded-full flex items-center justify-center shadow-lg shadow-purple-500/30 z-40 text-white"
            >
                <PenTool size={24} />
            </button>

            <ComposerModal 
                isOpen={showComposer} 
                onClose={() => { setShowComposer(false); setQuoteTarget(null); }} 
                onPost={handlePostFeed} 
                currentUser={user}
                quoteTarget={quoteTarget}
            />

            <TipModal 
                isOpen={!!tipTarget}
                onClose={() => setTipTarget(null)}
                targetUserId={tipTarget?.userId || ''}
                targetUserName={tipTarget?.userName || ''}
            />

            <SecureVideoPlayer 
                isOpen={showVideoPlayer}
                onClose={() => setShowVideoPlayer(false)}
                videoSource={activeVideo?.source || 'native'}
                videoUrl={activeVideo?.url || ''}
                title={activeVideo?.title || 'Video'}
                poster={activeVideo?.poster}
            />
        </div>
    );
};
