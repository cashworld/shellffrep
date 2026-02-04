


import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Track, Album, Activity, GhostIdentity } from '../types';
import { X, Image as ImageIcon, Smile, BarChart2, Ghost, ChevronDown } from 'lucide-react';
import { apiClient } from '../services/api';

interface ComposerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onPost: (content: string, attachment?: Track | Album) => void;
    initialAttachment?: Track | Album | null;
    quoteTarget?: Activity | null;
    currentUser: any;
}

export const ComposerModal: React.FC<ComposerModalProps> = ({ 
    isOpen, onClose, onPost, initialAttachment, quoteTarget, currentUser 
}) => {
    const [content, setContent] = useState('');
    const [attachment, setAttachment] = useState<Track | Album | null>(initialAttachment || null);
    const [charLimit, setCharLimit] = useState(280);
    const [isPosting, setIsPosting] = useState(false);
    
    // Identity State
    const [identities, setIdentities] = useState<GhostIdentity[]>([]);
    const [selectedIdentity, setSelectedIdentity] = useState<string | null>(null); // null = Main User
    const [showIdentityMenu, setShowIdentityMenu] = useState(false);

    useEffect(() => {
        if (isOpen) {
            // Check patron status
            const isPatron = currentUser.role === 'creator' || currentUser.patronage?.isActivePatron;
            setCharLimit(isPatron ? 4000 : 280);
            
            // Fetch Ghosts
            if (isPatron) {
                apiClient.get<GhostIdentity[]>('/users/ghosts').then(data => {
                    setIdentities(Array.isArray(data) ? data : []);
                }).catch(() => {});
            }

            if (initialAttachment !== undefined) setAttachment(initialAttachment);
        }
    }, [isOpen, initialAttachment, currentUser]);

    const handlePost = async () => {
        if (!content.trim() && !attachment && !quoteTarget) return;
        setIsPosting(true);
        
        // Custom post handler for ComposerModal needs to handle API call directly to pass ghost ID,
        // or we modify onPost prop.
        // Assuming onPost is a wrapper for feedService.createPost, but we need to inject the ghost ID.
        // Actually, let's call API directly here if ghost is selected, or use a modified service call.
        // Since onPost in Feed.tsx handles optimistic UI, we should update it to accept identity ID.
        // But for simplicity in this file, we'll construct the payload.
        
        try {
            const payload: any = { content, replyToId: quoteTarget?.id, ghostIdentityId: selectedIdentity };
            if (attachment) {
                payload.mediaId = attachment.id;
                payload.mediaType = attachment.type || (attachment.duration ? 'TRACK' : 'ALBUM');
            }

            await apiClient.post('/social/post', payload);
            
            // Notify parent to refresh or add optimistic
            // onPost is optimistic only usually, might need reload
            onPost(content, attachment || undefined); // Trigger optimistic
            
            setContent('');
            setAttachment(null);
            setIsPosting(false);
            onClose();
        } catch (e) {
            alert("Failed to post.");
            setIsPosting(false);
        }
    };

    const progress = (content.length / charLimit) * 100;
    const progressColor = progress > 100 ? 'text-red-500' : progress > 90 ? 'text-yellow-500' : 'text-shellff-teal';
    const isReply = quoteTarget?.content?.startsWith('Replying to');

    // Resolve current avatar/name
    const activeAvatar = selectedIdentity 
        ? identities.find(g => g.id === selectedIdentity)?.avatar 
        : currentUser.avatar;
        
    const activeName = selectedIdentity 
        ? identities.find(g => g.id === selectedIdentity)?.handle 
        : currentUser.name;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={isReply ? "Reply" : quoteTarget ? "Quote Feed" : "Compose Feed"}>
            <div className="space-y-4">
                {/* Identity Switcher */}
                {identities.length > 0 && (
                    <div className="relative">
                        <button 
                            onClick={() => setShowIdentityMenu(!showIdentityMenu)}
                            className="flex items-center gap-2 bg-shellff-dark border border-shellff-gray px-3 py-1.5 rounded-full text-xs font-bold text-white hover:bg-shellff-surface transition-colors"
                        >
                            Posting as: 
                            <img src={activeAvatar} className="w-4 h-4 rounded-full" />
                            {activeName}
                            <ChevronDown size={12} />
                        </button>
                        
                        {showIdentityMenu && (
                            <div className="absolute top-full left-0 mt-2 w-56 bg-shellff-surface border border-shellff-gray rounded-xl shadow-2xl z-50 overflow-hidden">
                                <button 
                                    onClick={() => { setSelectedIdentity(null); setShowIdentityMenu(false); }}
                                    className="w-full text-left px-4 py-3 hover:bg-white/5 flex items-center gap-3"
                                >
                                    <img src={currentUser.avatar} className="w-6 h-6 rounded-full" />
                                    <div>
                                        <span className="text-sm font-bold text-white block">{currentUser.name}</span>
                                        <span className="text-[10px] text-shellff-neutral">Main Account</span>
                                    </div>
                                </button>
                                {identities.map(g => (
                                    <button 
                                        key={g.id}
                                        onClick={() => { setSelectedIdentity(g.id); setShowIdentityMenu(false); }}
                                        className="w-full text-left px-4 py-3 hover:bg-white/5 flex items-center gap-3 border-t border-shellff-gray/30"
                                    >
                                        <img src={g.avatar} className="w-6 h-6 rounded-full" />
                                        <div>
                                            <span className="text-sm font-bold text-white block">{g.displayName}</span>
                                            <span className="text-[10px] text-shellff-teal">{g.handle}</span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                <div className="flex gap-3">
                    <div className="flex flex-col items-center">
                        <img src={activeAvatar} className="w-10 h-10 rounded-full border border-shellff-gray object-cover" />
                    </div>
                    <div className="flex-1">
                        {isReply && quoteTarget && (
                            <div className="text-shellff-neutral text-sm mb-2">
                                {quoteTarget.content}
                            </div>
                        )}

                        <textarea 
                            className="w-full bg-transparent text-white text-lg placeholder-shellff-neutral/50 outline-none resize-none min-h-[120px]"
                            placeholder={isReply ? "Post your reply" : "What's resonating?"}
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            autoFocus
                        />
                        
                        {attachment && (
                            <div className="relative mt-2 rounded-xl overflow-hidden border border-shellff-gray bg-shellff-dark">
                                <div className="flex gap-3 p-3">
                                    <img src={(attachment as any).albumArt || (attachment as any).coverArt} className="h-12 w-12 rounded object-cover" />
                                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                                        <p className="text-white font-bold text-sm truncate">{attachment.title}</p>
                                        <p className="text-xs text-shellff-neutral truncate">{attachment.artist}</p>
                                    </div>
                                    <button onClick={() => setAttachment(null)} className="p-1 hover:bg-white/10 rounded-full text-white"><X size={16}/></button>
                                </div>
                            </div>
                        )}

                        {quoteTarget && !isReply && (
                            <div className="mt-2 rounded-xl border border-shellff-gray p-3 bg-white/5 opacity-80 pointer-events-none">
                                <div className="flex items-center gap-2 mb-1">
                                    <img src={quoteTarget.userAvatar} className="w-4 h-4 rounded-full" />
                                    <span className="text-xs font-bold text-white">{quoteTarget.userName}</span>
                                </div>
                                <p className="text-xs text-gray-300 line-clamp-2">{quoteTarget.content || `Released ${quoteTarget.targetName}`}</p>
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-shellff-gray/30">
                    <div className="flex gap-2 text-shellff-teal">
                        <button className="p-2 hover:bg-shellff-teal/10 rounded-full" title="Add Image (Disabled)"><ImageIcon size={20}/></button>
                        <button className="p-2 hover:bg-shellff-teal/10 rounded-full" title="Poll (Disabled)"><BarChart2 size={20}/></button>
                        <button className="p-2 hover:bg-shellff-teal/10 rounded-full" title="Emoji (Disabled)"><Smile size={20}/></button>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                             {content.length > 0 && (
                                <span className={`text-xs font-bold ${progressColor}`}>{charLimit - content.length}</span>
                             )}
                             <svg className="w-6 h-6 transform -rotate-90">
                                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" fill="none" className="text-shellff-gray" />
                                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" fill="none" className={progressColor} strokeDasharray={62.8} strokeDashoffset={62.8 - (Math.min(100, progress) / 100) * 62.8} />
                             </svg>
                        </div>
                        <Button 
                            onClick={handlePost} 
                            disabled={!content.trim() && !attachment && !quoteTarget || content.length > charLimit || isPosting}
                            className="rounded-full px-6 shadow-glow-purple"
                        >
                            {isPosting ? (isReply ? 'Replying...' : 'Posting...') : (isReply ? 'Reply' : 'Feed')}
                        </Button>
                    </div>
                </div>
            </div>
        </Modal>
    );
};
