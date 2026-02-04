
import React, { useMemo, useState } from 'react';
import { X, Heart, MessageSquare, Repeat, UserPlus, Gem, Bell, AtSign } from 'lucide-react';
import { Notification, NotificationType } from '../types';
import { formatTimeAgo } from '../utils/formatters';
import { uiService } from '../services/uiService';

interface NotificationDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    notifications: Notification[];
    onMarkAllRead: () => void;
    onNavigate: (view: any, params?: any) => void;
}

// Icon Mapping
const getIcon = (type: NotificationType) => {
    switch (type) {
        case 'LIKE': return <Heart size={20} className="text-[#F91880] fill-[#F91880]" />;
        case 'REPOST': return <Repeat size={20} className="text-[#00BA7C]" />;
        case 'REPLY': return <MessageSquare size={20} className="text-[#1D9BF0]" />;
        case 'MENTION': return <AtSign size={20} className="text-[#1D9BF0]" />;
        case 'FOLLOW': return <UserPlus size={20} className="text-[#1D9BF0]" />;
        case 'MINT': return <Gem size={20} className="text-[#FFD700]" />;
        case 'SYSTEM': 
        case 'info':
        default: return <Bell size={20} className="text-[#9B5DE5]" />;
    }
};

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({ 
    isOpen, onClose, notifications, onMarkAllRead, onNavigate 
}) => {
    const [activeTab, setActiveTab] = useState<'all' | 'mentions'>('all');

    // Grouping Logic
    const groupedNotifications = useMemo(() => {
        if (!notifications || notifications.length === 0) return [];
        
        const grouped: Notification[] = [];
        let currentGroup: Notification | null = null;

        notifications.forEach((notif) => {
            // Filter logic
            if (activeTab === 'mentions' && !['MENTION', 'REPLY'].includes(notif.type)) return;

            // Only group LIKES, REPOSTS, FOLLOWS. Don't group replies/mentions usually.
            const canGroup = ['LIKE', 'REPOST', 'FOLLOW'].includes(notif.type);

            if (currentGroup && canGroup && currentGroup.type === notif.type && currentGroup.targetId === notif.targetId) {
                // Add actor to group
                if (notif.actors && notif.actors.length > 0) {
                    if (!currentGroup.actors) currentGroup.actors = [];
                    // Avoid duplicates
                    notif.actors.forEach(actor => {
                        if (!currentGroup!.actors!.find(a => a.id === actor.id)) {
                            currentGroup!.actors!.push(actor);
                        }
                    });
                    // Update read status (if any is unread, group is unread)
                    if (!notif.read) currentGroup.read = false;
                    // Update timestamp to latest
                    currentGroup.timestamp = notif.timestamp;
                }
            } else {
                // Push previous group
                if (currentGroup) grouped.push(currentGroup);
                // Start new group
                currentGroup = { ...notif, actors: notif.actors ? [...notif.actors] : [] };
            }
        });
        
        if (currentGroup) grouped.push(currentGroup);
        return grouped;
    }, [notifications, activeTab]);

    const unreadMentions = notifications.filter(n => !n.read && ['MENTION', 'REPLY'].includes(n.type)).length;

    const handleNotificationClick = (n: Notification) => {
        if (n.targetId) {
            // Set interaction for scroll restoration in target view
            uiService.setLastInteraction('feed', n.targetId);
            uiService.setLastInteraction('post_detail', n.targetId);
            
            onNavigate('post_detail', { postId: n.targetId });
            onClose();
        } else if (n.type === 'FOLLOW' && n.actors && n.actors.length === 1) {
            onNavigate('profile', { id: n.actors[0].id });
            onClose();
        }
    };

    return (
        <>
            {/* Backdrop */}
            <div 
                className={`fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} 
                onClick={onClose}
            />

            {/* Drawer */}
            <div 
                className={`fixed inset-y-0 right-0 w-full md:w-[400px] bg-[#121212] border-l border-[#2A2A2A] z-[110] transform transition-transform duration-300 ease-out flex flex-col shadow-2xl ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-[#2A2A2A]">
                    <h2 className="text-xl font-display font-bold text-white">Notifications</h2>
                    <div className="flex items-center gap-4">
                         <button 
                            onClick={onMarkAllRead} 
                            className="text-[#00F5D4] text-xs font-bold hover:text-[#00FFD1] transition-all"
                            style={{ textShadow: 'none' }}
                            onMouseEnter={(e) => e.currentTarget.style.textShadow = '0 0 8px rgba(0, 245, 212, 0.3)'}
                            onMouseLeave={(e) => e.currentTarget.style.textShadow = 'none'}
                         >
                            Mark all read
                         </button>
                         <button onClick={onClose} className="p-2 hover:bg-[#1E1E1E] rounded-full text-[#B3B3B3] transition-colors">
                             <X size={20} />
                         </button>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-[#2A2A2A]">
                    <button 
                        onClick={() => setActiveTab('all')}
                        className={`flex-1 py-4 text-sm font-bold text-center relative hover:bg-white/5 transition-colors ${activeTab === 'all' ? 'text-white' : 'text-[#71767B]'}`}
                    >
                        All
                        {activeTab === 'all' && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-1 bg-[#9B5DE5] rounded-full"></div>}
                    </button>
                    <button 
                        onClick={() => setActiveTab('mentions')}
                        className={`flex-1 py-4 text-sm font-bold text-center relative hover:bg-white/5 transition-colors ${activeTab === 'mentions' ? 'text-white' : 'text-[#71767B]'}`}
                    >
                        Mentions
                        {unreadMentions > 0 && <span className="ml-2 bg-[#9B5DE5] text-white text-[10px] px-1.5 py-0.5 rounded-full">{unreadMentions}</span>}
                        {activeTab === 'mentions' && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1 bg-[#9B5DE5] rounded-full"></div>}
                    </button>
                </div>

                {/* List */}
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {groupedNotifications.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-[#B3B3B3]">
                            <Bell size={48} className="mb-4 opacity-20" />
                            <p className="text-[16px] font-medium">You’re all caught up!</p>
                        </div>
                    ) : (
                        groupedNotifications.map((group, idx) => (
                            <div 
                                key={idx} 
                                onClick={() => handleNotificationClick(group)}
                                className={`flex gap-3 px-4 py-4 border-b border-[#2A2A2A]/70 hover:bg-[#1E1E1E] transition-colors cursor-pointer ${!group.read ? 'bg-[#16181C]' : ''}`}
                            >
                                <div className="pt-1 shrink-0 w-8 flex justify-end">
                                    {getIcon(group.type)}
                                </div>
                                <div className="flex-1 min-w-0">
                                    {/* Avatars */}
                                    {group.actors && group.actors.length > 0 && (
                                        <div className="flex items-center gap-1 mb-2 mr-2">
                                            {group.actors.slice(0, 8).map((actor, i) => (
                                                <img key={i} src={actor.avatar} className="w-8 h-8 rounded-full border border-[#121212] object-cover" />
                                            ))}
                                        </div>
                                    )}
                                    
                                    {/* Text */}
                                    <div className="text-[15px] text-[#E7E9EA] leading-snug mb-1">
                                        {group.actors && group.actors.length > 0 ? (
                                            <>
                                                <span className="font-bold hover:underline" onClick={(e) => { e.stopPropagation(); onNavigate('profile', { id: group.actors![0].id }); }}>
                                                    {group.actors[0].name}
                                                </span>
                                                {group.actors.length > 1 && (
                                                    <span className="text-[#B3B3B3]">
                                                        {group.actors.length === 2 
                                                            ? ` and ${group.actors[1].name}` 
                                                            : ` and ${group.actors.length - 1} others`}
                                                    </span>
                                                )}
                                                <span className="text-[#B3B3B3]"> {group.title || group.message}</span>
                                            </>
                                        ) : (
                                            // System Notifications
                                            <span>{group.title} <span className="text-[#B3B3B3]">- {group.message}</span></span>
                                        )}
                                    </div>
                                    
                                    {/* Content Snippet (Reply/Quote) */}
                                    {['REPLY', 'MENTION', 'QUOTE'].includes(group.type) && (
                                        <p className="text-[#71767B] text-[14px] mt-1 line-clamp-2">{group.message}</p>
                                    )}
                                    
                                    {/* Timestamp (Fixed Style) */}
                                    {group.timestamp && (
                                        <p className="text-[13px] text-[#B3B3B3] mt-1 tracking-wide opacity-80">
                                            {/* Ensure formatTimeAgo is handled, assuming group.timestamp is a string */}
                                            {group.timestamp.includes('ago') ? group.timestamp : formatTimeAgo(group.timestamp)}
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </>
    );
};
