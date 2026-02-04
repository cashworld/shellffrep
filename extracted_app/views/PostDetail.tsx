
import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { Activity, Track, Album, User } from '../types';
import { feedService, PostDetails } from '../services/feedService';
import { FeedCard } from '../components/FeedCard';
import { TipModal } from '../components/TipModal';

interface PostDetailProps {
    params: { postId: string };
    onBack: () => void;
    onNavigate: (view: any, params?: any) => void;
    onPlay: (track: Track, queue?: Track[]) => void;
    onViewAlbum: (album: Album) => void;
    onToggleLike: (id: string) => void;
    likedTrackIds: string[];
    user: User;
    isPlaying: boolean;
    currentTrack: Track | null;
}

export const PostDetail: React.FC<PostDetailProps> = ({ 
    params, onBack, onNavigate, onPlay, onViewAlbum, onToggleLike, likedTrackIds, user, isPlaying, currentTrack 
}) => {
    const [details, setDetails] = useState<PostDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [replyContent, setReplyContent] = useState('');
    const [replyingTo, setReplyingTo] = useState<{id: string, username: string} | null>(null);
    const [isPosting, setIsPosting] = useState(false);
    const [tipTarget, setTipTarget] = useState<{ userId: string, userName: string } | null>(null);

    const mainPostRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            const data = await feedService.getPost(params.postId);
            setDetails(data);
            setLoading(false);
        };
        load();
    }, [params.postId]);

    // Twitter-style scroll: focus on the main post immediately
    useLayoutEffect(() => {
        if (!loading && details && mainPostRef.current) {
            mainPostRef.current.scrollIntoView({ behavior: 'auto', block: 'start' });
        }
    }, [loading, details]);

    const handleReFeed = (activity: Activity, mode: 'repost' | 'quote') => {
        alert("ReFeed/Quote functionality is available on the main feed view.");
    };

    const handleReplyClick = (activity: Activity) => {
        setReplyingTo({ id: activity.id, username: activity.userName });
        const inputEl = document.getElementById('reply-input');
        if (inputEl) inputEl.focus();
    };

    const handlePostReply = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!replyContent.trim()) return;

        setIsPosting(true);
        try {
            const targetId = replyingTo ? replyingTo.id : details?.main.id;
            const newComment: any = await feedService.createPost(replyContent, undefined, targetId);
            
            setDetails(prev => {
                if (!prev) return null;
                return {
                    ...prev,
                    replies: [...prev.replies, newComment]
                };
            });

            setReplyContent('');
            setReplyingTo(null);
        } catch (e) {
            alert('Failed to post reply.');
        } finally {
            setIsPosting(false);
        }
    };

    if (loading) return <div className="flex justify-center p-20"><div className="w-8 h-8 border-4 border-shellff-purple border-t-transparent rounded-full animate-spin"></div></div>;

    if (!details || !details.main) return <div className="p-20 text-center text-shellff-neutral">Post not found.</div>;

    // Dynamic positioning based on Player visibility
    // Player height is h-32 (128px) on mobile, h-24 (96px) on desktop.
    const bottomPosition = currentTrack ? 'bottom-32 md:bottom-24' : 'bottom-0';

    return (
        <div className="max-w-[600px] mx-auto min-h-full bg-black border-x border-[#2f3336] flex flex-col relative">
            {/* Header */}
            <div className="sticky top-0 z-30 bg-black/80 backdrop-blur-md border-b border-[#2f3336] px-4 py-3 flex items-center gap-6">
                <button onClick={onBack} className="p-2 -ml-2 rounded-full hover:bg-white/10 text-white transition-colors">
                    <ArrowLeft size={20} />
                </button>
                <h2 className="text-xl font-bold text-white">Thread</h2>
            </div>

            {/* Content Area with dynamic padding to account for composer + optional player */}
            <div className={`transition-[padding] duration-300 ${currentTrack ? 'pb-64' : 'pb-32'}`}> 
                {/* Parent Post (Context) */}
                {details.parent && (
                    <div onClick={() => onNavigate('post_detail', { postId: details.parent!.id })} className="cursor-pointer px-2 pt-2">
                        <FeedCard 
                            activity={details.parent} 
                            onPlay={onPlay} 
                            onViewAlbum={onViewAlbum} 
                            onNavigate={onNavigate} 
                            onToggleLike={onToggleLike} 
                            onReFeed={handleReFeed}
                            onReply={handleReplyClick}
                            onTip={(uid, uname) => setTipTarget({ userId: uid, userName: uname })}
                            isPlaying={isPlaying} 
                            currentTrackId={currentTrack?.id} 
                            isLiked={likedTrackIds.includes(details.parent.targetId || '')} 
                            currentUser={user} 
                            isParent={true}
                        />
                    </div>
                )}

                {/* Main Post - Ref for Scrolling */}
                <div ref={mainPostRef} className="px-0">
                    <FeedCard 
                        activity={details.main} 
                        onPlay={onPlay} 
                        onViewAlbum={onViewAlbum} 
                        onNavigate={onNavigate} 
                        onToggleLike={onToggleLike} 
                        onReFeed={handleReFeed}
                        onReply={handleReplyClick}
                        onTip={(uid, uname) => setTipTarget({ userId: uid, userName: uname })}
                        isPlaying={isPlaying} 
                        currentTrackId={currentTrack?.id} 
                        isLiked={likedTrackIds.includes(details.main.targetId || '')} 
                        currentUser={user} 
                        isDetailView={true}
                    />
                </div>

                {/* Replies - Sleeve Style: Distinct cards with spacing */}
                <div className="mt-4 px-2 space-y-3">
                    <h3 className="text-xs font-bold text-shellff-neutral uppercase tracking-widest pl-2 mb-2">Discussion</h3>
                    {details.replies.map((reply, idx) => (
                        <FeedCard 
                            key={reply.id}
                            activity={reply} 
                            onPlay={onPlay} 
                            onViewAlbum={onViewAlbum} 
                            onNavigate={onNavigate} 
                            onToggleLike={onToggleLike} 
                            onReFeed={handleReFeed}
                            onReply={handleReplyClick}
                            onTip={(uid, uname) => setTipTarget({ userId: uid, userName: uname })}
                            isPlaying={isPlaying} 
                            currentTrackId={currentTrack?.id} 
                            isLiked={likedTrackIds.includes(reply.targetId || '')} 
                            currentUser={user} 
                            // Simulate depth for demo if needed, or flat list
                            depth={0} 
                        />
                    ))}
                    {details.replies.length === 0 && (
                        <div className="p-8 text-center text-shellff-neutral text-sm border border-dashed border-[#2f3336] rounded-xl">
                            No replies yet. Start the conversation!
                        </div>
                    )}
                </div>
            </div>

            {/* Fixed Composer 
                - Dynamic 'bottom' based on player presence.
                - transition-all ensures it slides up/down smoothly.
                - text-base prevents iOS zoom.
                - pb-safe ensures it respects iPhone home bar when at bottom-0.
            */}
            <div className={`fixed left-1/2 -translate-x-1/2 w-full max-w-[600px] z-40 px-0 transition-all duration-300 ease-in-out ${bottomPosition}`}>
                <div className="bg-[#1E1E1E] border-t border-[#2f3336] p-3 pb-safe shadow-[0_-5px_20px_rgba(0,0,0,0.5)]">
                    {replyingTo && (
                        <div className="flex justify-between items-center px-2 mb-2 text-sm text-shellff-neutral">
                            <span>Replying to <span className="text-shellff-teal">@{replyingTo.username}</span></span>
                            <button onClick={() => setReplyingTo(null)} className="text-red-500 hover:text-white">Cancel</button>
                        </div>
                    )}
                    <form onSubmit={handlePostReply} className="flex gap-3 items-center">
                        <img src={user.avatar} className="w-8 h-8 rounded-full border border-shellff-gray hidden xs:block object-cover" />
                        <div className="flex-1 bg-[#121212] rounded-full flex items-center pr-2 border border-[#2f3336] focus-within:border-shellff-purple transition-colors">
                            <input 
                                id="reply-input"
                                className="flex-1 bg-transparent text-white text-base p-3 px-4 outline-none placeholder-shellff-neutral/50" // text-base forces 16px
                                placeholder="Post your reply"
                                value={replyContent}
                                onChange={e => setReplyContent(e.target.value)}
                                autoComplete="off"
                                style={{ fontSize: '16px' }} // Explicit inline override for mobile safeguard
                            />
                            <button 
                                type="submit" 
                                disabled={!replyContent.trim() || isPosting}
                                className="p-2 rounded-full text-shellff-purple hover:bg-shellff-purple/10 disabled:opacity-50"
                            >
                                <Send size={20} />
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            <TipModal 
                isOpen={!!tipTarget}
                onClose={() => setTipTarget(null)}
                targetUserId={tipTarget?.userId || ''}
                targetUserName={tipTarget?.userName || ''}
            />
        </div>
    );
};
