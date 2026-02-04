




import React, { useState, useEffect, useRef } from 'react';
import { Heart, MessageSquare, Repeat, Share2, Play, Pause, MoreHorizontal, Zap, Music, Film, Maximize2, Lock, Unlock, Sparkles, Gem, ArrowRightLeft, Key, ShoppingBag, Activity as ActivityIcon, Megaphone, ExternalLink } from 'lucide-react';
import { Activity, Track, Album } from '../types';
import { uiService } from '../services/uiService';
import { formatTimeAgo } from '../utils/formatters';

interface FeedCardProps {
    activity: Activity;
    onPlay: (track: Track) => void;
    onPlayVideo?: (media: any) => void; // New prop for video handling
    onViewAlbum: (album: Album) => void;
    onNavigate: (view: any, params?: any) => void;
    onToggleLike: (id: string) => void;
    onReFeed: (activity: Activity, mode: 'repost' | 'quote') => void;
    onReply?: (activity: Activity) => void;
    onTip?: (userId: string, userName: string) => void;
    isPlaying: boolean;
    currentTrackId?: string;
    isLiked: boolean;
    currentUser: any;
    isDetailView?: boolean;
    isParent?: boolean;
    depth?: number;
}

export const FeedCard: React.FC<FeedCardProps> = ({ 
    activity, onPlay, onPlayVideo, onViewAlbum, onNavigate, onToggleLike, onReFeed, onReply, onTip, isPlaying, currentTrackId, isLiked, currentUser, isDetailView, isParent, depth = 0
}) => {
    const [showMoreMenu, setShowMoreMenu] = useState(false);
    const [showReFeedMenu, setShowReFeedMenu] = useState(false);
    const [timeAgo, setTimeAgo] = useState(formatTimeAgo(activity.timestamp));
    
    // Gating & Tipping State
    const [isUnlocked, setIsUnlocked] = useState(false);
    const [sparks, setSparks] = useState<{id: number, x: number, y: number}[]>([]);

    useEffect(() => {
        const interval = setInterval(() => {
            setTimeAgo(formatTimeAgo(activity.timestamp));
        }, 60000); 
        return () => clearInterval(interval);
    }, [activity.timestamp]);

    // Handle initial unlock check based on user role (Mock Logic)
    useEffect(() => {
        if (activity.gating) {
            // Admin and creator (owner) bypass. Listeners locked by default unless mock 'u-l1' Alice
            if (currentUser.role === 'admin' || currentUser.id === activity.userId || currentUser.id === 'u-l1') {
                setIsUnlocked(true);
            }
        } else {
            setIsUnlocked(true);
        }
    }, [activity.gating, currentUser]);

    const handleUnlock = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (confirm(`Purchase ${activity.gating?.name} to unlock this content?`)) {
            setIsUnlocked(true);
            alert("Key acquired! Content unlocked.");
        }
    };

    const handleTipClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        
        // Trigger Spark Animation
        const id = Date.now();
        setSparks(prev => [...prev, { id, x: 0, y: 0 }]);
        setTimeout(() => setSparks(prev => prev.filter(s => s.id !== id)), 1000);

        if (onTip) onTip(activity.userId, activity.userName);
    };

    const renderRichText = (text: string) => {
        if (!text) return null;
        const regex = /(@\w+)|(#\w+)/g;
        const parts = text.split(regex);
        return parts.map((part, index) => {
            if (!part) return null;
            if (part.startsWith('@')) {
                const handle = part; // Use the raw handle string (e.g., @username)
                return <span key={index} className="text-[#00F5D4] font-bold cursor-pointer hover:underline" onClick={(e) => { e.stopPropagation(); onNavigate('profile', { handle }); }}>{part}</span>;
            }
            if (part.startsWith('#')) {
                // Desktop: Styled as Pill. Mobile: Standard Link.
                return (
                    <span 
                        key={index} 
                        className="text-[#9B5DE5] cursor-pointer hover:underline lg:bg-[#9B5DE5]/10 lg:px-2 lg:py-0.5 lg:rounded-full lg:text-xs lg:font-bold lg:no-underline lg:hover:bg-[#9B5DE5]/20 lg:mx-0.5" 
                        onClick={(e) => { e.stopPropagation(); onNavigate('discover-search', { query: part }); }}
                    >
                        {part}
                    </span>
                );
            }
            return <span key={index}>{part}</span>;
        });
    };

    const handleLike = (e: React.MouseEvent) => {
        e.stopPropagation();
        const target = activity.targetId || activity.mediaAttachment?.id || activity.id;
        onToggleLike(target);
    };

    const handleShare = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (navigator.share) {
            navigator.share({ title: 'Shellff', url: window.location.href }).catch(() => {});
        } else {
            navigator.clipboard.writeText(window.location.href);
            alert("Link copied!");
        }
    };

    const handleCardClick = (e: React.MouseEvent) => {
        if (isDetailView || activity.type === 'PROMOTED') return;
        if ((e.target as HTMLElement).closest('button, a, input, .no-nav')) return;
        uiService.setLastInteraction('feed', activity.id);
        onNavigate('post_detail', { postId: activity.id });
    };

    const isOwner = activity.userId === currentUser.id;
    const media = activity.mediaAttachment;
    const isVideo = media && (media.type === 'VIDEO' || media.type === 'MOVIE' || (media as any).mediaType === 'VIDEO');
    const isTrackPlaying = isPlaying && currentTrackId === media?.id;
    
    // Format full date for Desktop
    const fullDate = new Date(activity.timestamp).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric' });

    const getArtwork = () => {
        if (!media) return '';
        return (media as any).coverArt || (media as any).albumArt;
    };

    const handlePlayClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!isUnlocked) {
            alert("This content is locked. Purchase the key to access.");
            return;
        }
        if (!media) return;

        if (isVideo) {
            // Trigger Secure Video Player via parent prop
            if (onPlayVideo) {
                // Ensure we pass relevant data for video playback
                const videoData = {
                   ...media,
                   videoUrl: (media as any).videoUrl || (media as any).audioUrl,
                   source: (media as any).source || 'native'
                };
                onPlayVideo(videoData);
            }
        } else {
            // Audio Logic
            if ('duration' in media) {
                onPlay(media as Track);
            } else {
                onViewAlbum(media as Album);
            }
        }
    };

    const renderMedia = () => {
        if (!media) return null;

        // Gated Content Overlay
        if (activity.gating && !isUnlocked) {
            return (
                <div className="mt-5 mb-2 w-full relative rounded-xl overflow-hidden shadow-2xl border border-shellff-purple/30 group cursor-pointer" onClick={handleUnlock}>
                    <div className="aspect-video w-full relative">
                        {/* Blurring Logic */}
                        <div 
                            className="absolute inset-0 bg-cover bg-center blur-xl scale-110 opacity-50"
                            style={{ backgroundImage: `url(${getArtwork()})` }}
                        ></div>
                        <div className="absolute inset-0 bg-black/60 z-10"></div>
                        
                        {/* Lock UI */}
                        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center p-6">
                            <div className="h-16 w-16 bg-shellff-purple/20 rounded-full flex items-center justify-center mb-4 border-2 border-shellff-purple shadow-glow-purple">
                                <Lock size={32} className="text-shellff-purple" />
                            </div>
                            <h4 className="text-xl font-bold text-white mb-2">Locked Content</h4>
                            <p className="text-sm text-shellff-neutral mb-6">
                                Hold <span className="text-white font-bold">{activity.gating.amount} {activity.gating.name}</span> to view.
                            </p>
                            <button className="bg-shellff-purple text-white px-6 py-3 rounded-full font-bold text-sm shadow-lg hover:scale-105 transition-transform flex items-center gap-2">
                                <Key size={16} /> Purchase Key
                            </button>
                        </div>
                    </div>
                </div>
            );
        }

        // CINEMA MODE (16:9) for Video
        if (isVideo) {
            return (
                <div className="mt-5 mb-2 w-full group relative">
                    <div 
                        className="relative w-full aspect-video bg-black rounded-xl shadow-2xl overflow-hidden cursor-pointer no-nav border border-[#2A2A2A] lg:max-h-[280px] lg:w-auto lg:max-w-full"
                        onClick={handlePlayClick}
                    >
                        {getArtwork() && <img src={getArtwork()} className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-500" loading="lazy" />}
                        
                        <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/40 transition-colors">
                            <div className="p-4 rounded-full bg-white/10 backdrop-blur-md border border-white/20 hover:scale-110 transition-transform">
                                <Play size={32} fill="white" className="text-white ml-1" />
                            </div>
                        </div>

                        {/* Cinema Badge */}
                        <div className="absolute top-3 left-3 bg-red-600/90 text-white text-[10px] font-bold px-2 py-1 rounded shadow-lg uppercase tracking-widest flex items-center gap-1 z-20">
                            <Film size={10} fill="currentColor"/> Cinema
                        </div>
                    </div>
                    <div className="mt-3 px-1">
                        <h4 className="font-bold text-lg leading-tight text-white">{media.title}</h4>
                        <p className="text-sm text-[#B3B3B3]">{media.artist}</p>
                    </div>
                </div>
            );
        }

        // SLEEVE MODE (Square) for Audio
        return (
            <div className="mt-5 mb-2 flex flex-col items-center w-full group lg:items-start lg:flex-row lg:gap-4 lg:bg-[#121212]/50 lg:p-3 lg:rounded-xl lg:border lg:border-white/5">
                <div 
                    className="relative w-full max-w-[85%] lg:w-24 lg:h-24 lg:flex-shrink-0 aspect-square bg-[#121212] shadow-2xl cursor-pointer no-nav overflow-hidden rounded-xl"
                    style={{ maxHeight: '320px' }}
                    onClick={handlePlayClick}
                >
                    {getArtwork() ? (
                        <img 
                            src={getArtwork()} 
                            className="w-full h-full object-cover" 
                            loading="lazy"
                        />
                    ) : (
                         <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#121212] to-[#1E1E1E]">
                            <Music size={48} className="text-[#2A2A2A]" />
                        </div>
                    )}
                    
                    <div className={`absolute inset-0 flex items-center justify-center bg-black/30 transition-opacity duration-300 ${isTrackPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                        <div className={`p-4 lg:p-2 rounded-full backdrop-blur-md border border-white/10 shadow-xl ${isTrackPlaying ? 'bg-[#00F5D4] text-black' : 'bg-black/60 text-white transform hover:scale-110 transition-transform'}`}>
                            {isTrackPlaying ? <Pause size={32} className="lg:w-4 lg:h-4" fill="currentColor" /> : <Play size={32} className="ml-1 lg:w-4 lg:h-4 lg:ml-0.5" fill="currentColor" />}
                        </div>
                    </div>

                    <div className="absolute top-2 left-2 px-2 py-1 bg-black/80 backdrop-blur text-[9px] font-bold text-white uppercase tracking-widest lg:hidden">
                        {media.type || ('duration' in media ? 'Track' : 'Album')}
                    </div>
                </div>

                <div className="mt-4 text-center px-4 lg:mt-0 lg:text-left lg:px-0 lg:flex-1">
                     <div className="hidden lg:block mb-1 text-[9px] font-bold text-shellff-purple uppercase tracking-widest">{media.type || ('duration' in media ? 'Track' : 'Album')}</div>
                     <h4 className={`font-bold text-lg leading-tight ${isTrackPlaying ? 'text-[#00F5D4]' : 'text-white'}`}>{media.title}</h4>
                     <p className="text-sm text-[#B3B3B3] mt-1">{media.artist}</p>
                </div>
            </div>
        );
    };

    const renderRefPost = () => (
        activity.referenceActivity && activity.content ? (
            <div 
                className="mt-4 mx-4 lg:mx-0 p-4 rounded-xl border border-[#2A2A2A] bg-[#121212]/50 cursor-pointer hover:border-[#9B5DE5]/50 transition-colors no-nav"
                onClick={(e) => { e.stopPropagation(); onNavigate('post_detail', { postId: activity.referenceActivity!.id }); }}
            >
                 <div className="flex items-center gap-2 mb-2">
                     <img src={activity.referenceActivity.userAvatar} className="w-5 h-5 rounded-full" />
                     <span className="font-bold text-white text-xs">{activity.referenceActivity.userName}</span>
                 </div>
                 <p className="text-[#B3B3B3] text-sm line-clamp-3 italic">"{activity.referenceActivity.content || `Shared ${activity.referenceActivity.mediaAttachment?.title || 'content'}`}"</p>
            </div>
        ) : null
    );

    // --- PROMOTED (Native Ad) ---
    if (activity.type === 'PROMOTED') {
        const meta = activity.promotedMeta;
        return (
            <div className="relative p-5 lg:p-6 lg:px-8 rounded-2xl bg-gradient-to-br from-[#1E1E1E] to-purple-900/5 border border-shellff-purple/30 cursor-pointer group hover:shadow-lg transition-all" onClick={() => window.open(meta?.clickUrl, '_blank')}>
                <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <img src={activity.userAvatar} className="w-10 h-10 rounded-full object-cover border-2 border-shellff-purple" />
                            <div className="absolute -bottom-1 -right-1 bg-shellff-purple text-white p-0.5 rounded-full border border-black"><Megaphone size={10}/></div>
                        </div>
                        <div className="flex flex-col">
                            <div className="flex items-center gap-2">
                                <span className="font-bold text-white">{activity.userName}</span>
                                <span className="text-[10px] text-shellff-neutral bg-white/10 px-1.5 py-0.5 rounded uppercase font-bold">Promoted</span>
                            </div>
                            <span className="text-xs text-shellff-neutral truncate max-w-[200px]">{meta?.headline}</span>
                        </div>
                    </div>
                </div>
                
                <div className="text-white text-sm mb-4">{activity.content}</div>
                
                {renderMedia()}

                <div className="mt-4 pt-3 border-t border-white/5 flex justify-end">
                    <button className="text-sm font-bold text-shellff-teal flex items-center gap-1 hover:underline">
                        {meta?.ctaText || 'Learn More'} <ExternalLink size={14}/>
                    </button>
                </div>
            </div>
        );
    }

    // --- SYSTEM EVENT LAYOUT (Compact) ---
    if (['MINT', 'PURCHASE', 'BACKING'].includes(activity.type)) {
        const icons = {
            MINT: <Gem size={14} className="text-shellff-purple" />,
            PURCHASE: <ShoppingBag size={14} className="text-green-400" />,
            BACKING: <ArrowRightLeft size={14} className="text-blue-400" />
        };
        const Icon = icons[activity.type as 'MINT' | 'PURCHASE' | 'BACKING'] || <ActivityIcon size={14} />;
        
        return (
             <div className="flex items-center gap-3 p-3 mx-2 lg:mx-0 my-2 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors cursor-pointer" onClick={handleCardClick}>
                 <div className="relative">
                     <img src={activity.userAvatar} className="w-8 h-8 rounded-full border border-shellff-gray" />
                     <div className="absolute -bottom-1 -right-1 bg-shellff-dark rounded-full p-0.5 border border-shellff-gray">
                         {Icon}
                     </div>
                 </div>
                 <div className="flex-1 min-w-0 flex items-center justify-between">
                     <p className="text-xs text-shellff-neutral truncate">
                         <span className="text-white font-bold hover:underline cursor-pointer" onClick={(e) => { e.stopPropagation(); onNavigate('profile', { id: activity.userId }); }}>{activity.userName}</span> {activity.content}
                     </p>
                     <div className="flex flex-col items-end">
                        <span className="text-[10px] text-shellff-neutral/50 whitespace-nowrap ml-2 lg:hidden">{timeAgo}</span>
                        <span className="text-[10px] text-shellff-neutral/50 whitespace-nowrap ml-2 hidden lg:block">{fullDate}</span>
                     </div>
                 </div>
                 {activity.mediaAttachment && (
                     <img src={(activity.mediaAttachment as any).coverArt || (activity.mediaAttachment as any).albumArt} className="w-8 h-8 rounded object-cover border border-shellff-gray" />
                 )}
             </div>
        );
    }

    // --- STANDARD POST LAYOUT ---
    const borderColor = activity.type === 'REPLY' ? 'border-[#9B5DE5]' : (depth > 0 ? 'border-[#00F5D4]' : 'border-[#2A2A2A]');
    // Desktop enhancements: 16px radius, hover shadow, opacity effects on action bar handled via group classes
    const containerClasses = isDetailView ? "flex flex-col py-6 px-0 bg-transparent" : `relative p-5 lg:p-6 lg:px-8 rounded-2xl lg:rounded-2xl bg-[#1E1E1E] transition-all duration-300 border-l-4 ${borderColor} cursor-pointer group hover:shadow-[0_8px_32px_rgba(0,0,0,0.3)]`;

    return (
        <div 
            id={`post-${activity.id}`}
            className={containerClasses}
            onClick={handleCardClick}
            style={{ 
                marginLeft: `${Math.min(depth * 1.5, 3)}rem`, 
                opacity: Math.max(1 - (depth * 0.1), 0.6) 
            }}
        >
            <div className={`flex justify-between items-start ${isDetailView ? 'mb-6' : 'mb-3'}`}>
                <div className="flex items-center gap-3">
                    <img 
                        src={activity.userAvatar} 
                        className={`${isDetailView ? 'w-14 h-14' : 'w-10 h-10'} rounded-full object-cover border-2 border-[#121212] cursor-pointer`}
                        onClick={(e) => { e.stopPropagation(); onNavigate('profile', { id: activity.userId }); }}
                    />
                    <div className="flex flex-col">
                        <div className="flex items-center gap-1">
                            <span className={`font-bold text-white hover:underline cursor-pointer ${isDetailView ? 'text-lg' : 'text-sm'}`} onClick={(e) => { e.stopPropagation(); onNavigate('profile', { id: activity.userId }); }}>
                                {activity.userName}
                            </span>
                            {activity.type === 'REPOST' && <Repeat size={12} className="text-[#00F5D4] ml-1" />}
                            {activity.gating && (
                                <span className={`text-[9px] px-1.5 py-0.5 rounded border ml-2 flex items-center gap-1 font-bold ${isUnlocked ? 'bg-green-900/30 text-green-400 border-green-500/30' : 'bg-shellff-purple/20 text-shellff-purple border-shellff-purple/30'}`}>
                                    {isUnlocked ? <Unlock size={8}/> : <Lock size={8}/>}
                                    {isUnlocked ? 'UNLOCKED' : 'GATED'}
                                </span>
                            )}
                        </div>
                        <span className="text-[#B3B3B3] text-xs lg:hidden">{timeAgo}</span>
                        <span className="text-[#B3B3B3] text-xs hidden lg:block">{fullDate}</span>
                    </div>
                </div>
                <button 
                    className="text-[#B3B3B3] hover:text-white p-2 rounded-full hover:bg-white/5 transition-colors no-nav"
                    onClick={(e) => { e.stopPropagation(); setShowMoreMenu(!showMoreMenu); }}
                >
                    <MoreHorizontal size={20} />
                </button>
            </div>

            <div className={isDetailView ? 'px-1' : ''}>
                {activity.content && <div className={`text-white whitespace-pre-wrap leading-relaxed ${isDetailView ? 'text-xl font-medium' : 'text-[15px]'}`}>{renderRichText(activity.content)}</div>}
                {renderMedia()}
                {renderRefPost()}
            </div>

            <div className={`flex justify-between items-center ${isDetailView ? 'mt-8 pt-4 pb-2 border-t border-[#2A2A2A]' : 'mt-4 pt-3 pb-2 border-t border-[#2A2A2A]/50'} lg:justify-start lg:gap-3`}>
                <button className={`flex items-center gap-2 group/btn no-nav min-w-[60px] lg:min-w-0 lg:w-auto lg:transition-opacity lg:duration-200 lg:opacity-0 lg:group-hover:opacity-100`} onClick={(e) => { e.stopPropagation(); if(onReply) onReply(activity); }}>
                    <div className={`p-2 rounded-full transition-colors ${isDetailView ? 'bg-[#2A2A2A]' : ''} group-hover/btn:bg-[#9B5DE5]/20`}>
                        <MessageSquare size={isDetailView ? 24 : 18} className="text-[#B3B3B3] group-hover/btn:text-[#9B5DE5]" />
                    </div>
                    {(activity.stats?.comments || 0) > 0 && <span className="text-xs text-[#B3B3B3] group-hover/btn:text-[#9B5DE5] font-mono">{activity.stats?.comments}</span>}
                </button>

                <div className="relative">
                    <button className={`flex items-center gap-2 group/btn no-nav min-w-[60px] lg:min-w-0 lg:w-auto lg:transition-opacity lg:duration-200 lg:opacity-0 lg:group-hover:opacity-100`} onClick={(e) => { e.stopPropagation(); setShowReFeedMenu(!showReFeedMenu); }}>
                        <div className={`p-2 rounded-full transition-colors ${isDetailView ? 'bg-[#2A2A2A]' : ''} group-hover/btn:bg-[#00F5D4]/20`}>
                            <Repeat size={isDetailView ? 24 : 18} className="text-[#B3B3B3] group-hover/btn:text-[#00F5D4]" />
                        </div>
                        {(activity.stats?.reposts || 0) > 0 && <span className="text-xs text-[#B3B3B3] group-hover/btn:text-[#00F5D4] font-mono">{activity.stats?.reposts}</span>}
                    </button>
                    {showReFeedMenu && (
                        <div className="absolute bottom-full left-0 mb-2 z-20 bg-black border border-[#2A2A2A] rounded-xl shadow-2xl py-1 w-32 animate-fade-in">
                            <button className="w-full text-left px-4 py-3 hover:bg-[#1E1E1E] text-white text-xs font-bold no-nav uppercase tracking-wider" onClick={(e) => { e.stopPropagation(); onReFeed(activity, 'repost'); setShowReFeedMenu(false); }}>Repost</button>
                            <button className="w-full text-left px-4 py-3 hover:bg-[#1E1E1E] text-white text-xs font-bold no-nav uppercase tracking-wider" onClick={(e) => { e.stopPropagation(); onReFeed(activity, 'quote'); setShowReFeedMenu(false); }}>Quote</button>
                        </div>
                    )}
                </div>

                <button className={`flex items-center gap-2 group/btn no-nav min-w-[60px] lg:min-w-0 lg:w-auto lg:transition-opacity lg:duration-200 ${isLiked ? 'lg:opacity-100' : 'lg:opacity-0 lg:group-hover:opacity-100'}`} onClick={handleLike}>
                    <div className={`p-2 rounded-full transition-colors ${isDetailView ? 'bg-[#2A2A2A]' : ''} group-hover/btn:bg-[#9B5DE5]/20`}>
                        <Heart size={isDetailView ? 24 : 18} className={`${isLiked ? 'text-[#9B5DE5] fill-[#9B5DE5]' : 'text-[#B3B3B3] group-hover/btn:text-[#9B5DE5]'}`} />
                    </div>
                    {(activity.stats?.likes || 0) > 0 && <span className={`text-xs font-mono ${isLiked ? 'text-[#9B5DE5]' : 'text-[#B3B3B3] group-hover/btn:text-[#9B5DE5]'}`}>{activity.stats?.likes}</span>}
                </button>

                <button 
                    className={`flex items-center gap-2 group/btn no-nav relative lg:transition-opacity lg:duration-200 lg:opacity-0 lg:group-hover:opacity-100`} 
                    onClick={handleTipClick}
                >
                    <div className={`p-2 rounded-full transition-colors ${isDetailView ? 'bg-[#2A2A2A]' : ''} group-hover/btn:bg-yellow-500/20`}>
                        <Zap size={isDetailView ? 24 : 18} className="text-[#B3B3B3] group-hover/btn:text-yellow-500" />
                    </div>
                    {/* Spark Animation Render */}
                    {sparks.map(s => (
                         <div key={s.id} className="absolute top-0 left-2 animate-ping pointer-events-none">
                             <Sparkles size={20} className="text-yellow-400 fill-current" />
                         </div>
                    ))}
                </button>

                <button className={`flex items-center gap-2 group/btn no-nav lg:transition-opacity lg:duration-200 lg:opacity-0 lg:group-hover:opacity-100`} onClick={handleShare}>
                    <div className={`p-2 rounded-full transition-colors ${isDetailView ? 'bg-[#2A2A2A]' : ''} group-hover/btn:bg-blue-500/20`}>
                        <Share2 size={isDetailView ? 24 : 18} className="text-[#B3B3B3] group-hover/btn:text-blue-500" />
                    </div>
                </button>
            </div>
            
            {showMoreMenu && (
                <>
                    <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setShowMoreMenu(false); }}></div>
                    <div className="absolute right-4 top-12 bg-black border border-[#2A2A2A] rounded-xl shadow-2xl z-50 py-1 w-40 overflow-hidden">
                        <button className="w-full text-left px-4 py-3 hover:bg-[#1E1E1E] text-white text-xs font-bold no-nav uppercase tracking-wider" onClick={(e) => { e.stopPropagation(); alert('Reported'); setShowMoreMenu(false); }}>Report</button>
                        {isOwner && <button className="w-full text-left px-4 py-3 hover:bg-[#1E1E1E] text-red-500 text-xs font-bold no-nav uppercase tracking-wider" onClick={(e) => { e.stopPropagation(); setShowMoreMenu(false); }}>Delete</button>}
                    </div>
                </>
            )}
        </div>
    );
};
