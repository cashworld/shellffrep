
import React, { useState } from 'react';
import { User } from '../../types';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { userService } from '../../services/userService';

interface ProfileTabProps {
    user: User;
    onUpdateUser: (user: User) => void;
    showToast: (type: 'success' | 'error', msg: string) => void;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({ user, onUpdateUser, showToast }) => {
    const [profileData, setProfileData] = useState({
        name: user.name || '',
        handle: user.handle || '',
        email: user.email || '',
        bio: 'Music enthusiast and collector.', // In real app, load from user object
    });
    const [isLoading, setIsLoading] = useState(false);

    const handleProfileUpdate = async () => {
        setIsLoading(true);
        let formattedHandle = profileData.handle.trim();
        if (formattedHandle && !formattedHandle.startsWith('@')) {
            formattedHandle = '@' + formattedHandle;
        }

        try {
            const updated = await userService.updateProfile({ 
                ...user, 
                ...profileData, 
                handle: formattedHandle 
            });
            onUpdateUser(updated);
            setProfileData(prev => ({ ...prev, handle: updated.handle || '' }));
            showToast('success', 'Profile updated successfully');
        } catch (e: any) {
            showToast('error', e.message || 'Failed to update profile');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Card className="p-8 border-shellff-gray bg-shellff-surface animate-fade-in">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-bold text-white">Public Profile</h3>
                <span className="text-xs text-shellff-neutral">Visible to other users</span>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Input 
                    label="Display Name" 
                    value={profileData.name} 
                    onChange={e => setProfileData({...profileData, name: e.target.value})} 
                />
                <Input 
                    label="Handle" 
                    value={profileData.handle} 
                    onChange={e => setProfileData({...profileData, handle: e.target.value})} 
                    placeholder="@username"
                />
                <div className="md:col-span-2">
                     <Input 
                        label="Email Address" 
                        value={profileData.email} 
                        onChange={e => setProfileData({...profileData, email: e.target.value})} 
                        disabled 
                        className="opacity-50 cursor-not-allowed bg-shellff-dark border-transparent" 
                    />
                    <p className="text-[10px] text-shellff-neutral mt-1">Email cannot be changed.</p>
                </div>
                <div className="md:col-span-2">
                    <Input 
                        label="Bio" 
                        placeholder="Tell us about yourself..." 
                        value={profileData.bio} 
                        onChange={e => setProfileData({...profileData, bio: e.target.value})} 
                    />
                </div>
            </div>
            
            <div className="pt-6 mt-2 border-t border-shellff-gray/30 flex justify-end">
                <Button onClick={handleProfileUpdate} isLoading={isLoading}>Save Changes</Button>
            </div>
        </Card>
    );
};
