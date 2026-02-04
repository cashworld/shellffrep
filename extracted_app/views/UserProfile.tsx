
import React, { useState, useEffect } from 'react';
import { ChevronLeft, UserPlus, UserCheck, Shield, Flag, User as UserIcon, ListMusic, MessageSquare } from 'lucide-react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { User } from '../types';
import { feedService } from '../services/feedService';
import { userService } from '../services/userService';

interface UserProfileProps {
    user: User;
    onBack: () => void;
}

export const UserProfile: React.FC<UserProfileProps> = ({ user, onBack }) => {
    const [isFollowing, setIsFollowing] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);

    useEffect(() => {
        setIsFollowing(feedService.isFollowing(user.id));
    }, [user.id]);

    const handleFollow = async () => {
        setIsProcessing(true);
        if (isFollowing) {
            await feedService.unfollowUser(user.id);
            setIsFollowing(false);
        } else {
            await feedService.followUser(user.id);
            setIsFollowing(true);
        }
        setIsProcessing(false);
    };

    const handleBlock = async () => {
        if (confirm(`Are you sure you want to block ${user.name}?`)) {
            await userService.blockUser(user.id);
            onBack();
        }
    };

    const handleReport = async () => {
        const reason = prompt("Reason for reporting this user:");
        if (reason) {
            await userService.reportUser(user.id, reason);
            alert("Report submitted.");
        }
    };

    return (
        <div className="animate-fade-in pb-20 max-w-4xl mx-auto">
            <button onClick={onBack} className="text-sm text-shellff-neutral hover:text-white mb-6 flex items-center gap-2">
                <ChevronLeft size={16}/> Back
            </button>

            <div className="bg-shellff-surface rounded-3xl p-8 border border-shellff-gray mb-8">
                <div className="flex flex-col md:flex-row items-center gap-6">
                    <img 
                        src={user.avatar} 
                        className="w-32 h-32 rounded-full border-4 border-shellff-dark object-cover"
                    />
                    <div className="text-center md:text-left flex-1">
                        <h1 className="text-3xl font-display font-bold text-white mb-2">{user.name}</h1>
                        <p className="text-shellff-neutral text-sm mb-4">Shellff Listener • Joined {new Date().getFullYear()}</p>
                        
                        <div className="flex flex-wrap justify-center md:justify-start gap-3">
                            <Button 
                                onClick={handleFollow} 
                                isLoading={isProcessing}
                                variant={isFollowing ? 'secondary' : 'primary'}
                                className={isFollowing ? 'bg-shellff-purple/10 border-shellff-purple text-shellff-purple' : ''}
                            >
                                {isFollowing ? <><UserCheck size={16} className="mr-2"/> Following</> : <><UserPlus size={16} className="mr-2"/> Follow</>}
                            </Button>
                            
                            <div className="flex gap-2">
                                <button onClick={handleBlock} className="p-3 rounded-xl border border-shellff-gray text-shellff-neutral hover:text-red-500 hover:border-red-500/50 transition-colors" title="Block">
                                    <Shield size={18} />
                                </button>
                                <button onClick={handleReport} className="p-3 rounded-xl border border-shellff-gray text-shellff-neutral hover:text-yellow-500 hover:border-yellow-500/50 transition-colors" title="Report">
                                    <Flag size={18} />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="p-6">
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><ListMusic size={20} className="text-shellff-teal"/> Public Playlists</h3>
                    <div className="text-center py-8 text-shellff-neutral text-sm">
                        <p>No public playlists.</p>
                    </div>
                </Card>

                <Card className="p-6">
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><MessageSquare size={20} className="text-shellff-purple"/> Recent Activity</h3>
                    <div className="text-center py-8 text-shellff-neutral text-sm">
                        <p>Activity is private.</p>
                    </div>
                </Card>
            </div>
        </div>
    );
};
