
import React, { useState } from 'react';
import { User } from '../../types';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { UploadField } from '../../components/UploadField';
import { Users, Lock, CreditCard, Image as ImageIcon, Sliders, Mic2, Check, Copy } from 'lucide-react';
import { userService } from '../../services/userService';
import { AccountTab } from './AccountTab';
import { PayoutsTab } from './PayoutsTab';

interface StudioSettingsProps {
    user: User;
    onUpdateUser: (user: User) => void;
    onLogout: () => void;
    showToast: (type: 'success' | 'error', msg: string) => void;
}

export const StudioSettings: React.FC<StudioSettingsProps> = ({ user, onUpdateUser, onLogout, showToast }) => {
    const [activeTab, setActiveTab] = useState('channel');
    
    // Channel Profile State
    const [channelData, setChannelData] = useState({
        name: user.name || '',
        bio: 'Artist on Shellff',
    });
    const [bannerFile, setBannerFile] = useState<File | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const handleChannelSave = async () => {
        setIsSaving(true);
        try {
            // Mock upload banner
            const updated = await userService.updateProfile({ 
                ...user, 
                name: channelData.name, 
                // bio: channelData.bio // user obj needs bio
            });
            onUpdateUser(updated);
            showToast('success', 'Channel details updated');
        } catch (e) {
            showToast('error', 'Failed to update');
        } finally {
            setIsSaving(false);
        }
    };

    const handleCopySci = () => {
        if (user.sci) {
            navigator.clipboard.writeText(user.sci);
            showToast('success', 'SCI copied');
        }
    };

    return (
        <div className="max-w-4xl mx-auto space-y-8 animate-fade-in pb-20">
             
             {/* Universal Identity Header */}
             <div className="bg-shellff-surface rounded-2xl p-6 md:p-8 border border-shellff-gray relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
                    <Mic2 size={120} className="text-white"/>
                </div>
                
                <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start gap-6">
                    <div className="relative shrink-0">
                        <div className="w-24 h-24 rounded-full border-2 border-shellff-purple p-1">
                            <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full object-cover" />
                        </div>
                        <div className="absolute bottom-0 right-0 bg-shellff-purple text-white p-1.5 rounded-full border border-shellff-dark">
                             <ImageIcon size={14} />
                        </div>
                    </div>
                    
                    <div className="flex-1 text-center md:text-left space-y-2">
                        <h2 className="text-3xl font-display font-bold text-white tracking-tight">{user.name}</h2>
                        
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-shellff-purple text-white">
                                Creator Studio
                            </span>
                            {user.sci && (
                                <button 
                                  onClick={handleCopySci}
                                  className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-shellff-dark border border-shellff-gray text-shellff-neutral hover:text-white flex items-center gap-1 transition-colors"
                                >
                                    {user.sci} <Copy size={10} />
                                </button>
                            )}
                            {user.kycStatus === 'verified' && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-green-500/10 text-green-500 flex items-center gap-1">
                                    <Check size={10} /> Verified
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex border-b border-shellff-gray overflow-x-auto scrollbar-hide">
                {[
                    { id: 'channel', label: 'Channel Profile', icon: Sliders },
                    { id: 'team', label: 'Team', icon: Users },
                    { id: 'account', label: 'Account', icon: Lock },
                    { id: 'payouts', label: 'Payouts', icon: CreditCard },
                ].map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-colors border-b-2 whitespace-nowrap outline-none
                            ${activeTab === tab.id ? 'border-shellff-purple text-shellff-purple' : 'border-transparent text-shellff-neutral hover:text-white'}
                        `}
                    >
                        <tab.icon size={16} />
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="min-h-[400px]">
                {activeTab === 'channel' && (
                    <div className="space-y-6 animate-fade-in">
                        <Card className="p-6">
                            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><ImageIcon size={18}/> Branding</h3>
                            <div className="space-y-4">
                                <Input label="Creator Name" value={channelData.name} onChange={e => setChannelData({...channelData, name: e.target.value})} />
                                <Input label="Bio / Description" value={channelData.bio} onChange={e => setChannelData({...channelData, bio: e.target.value})} />
                                <UploadField label="Channel Banner (1500x500)" accept="image/*" type="image" onChange={setBannerFile} />
                                <div className="flex justify-end">
                                    <Button onClick={handleChannelSave} isLoading={isSaving}>Save Profile</Button>
                                </div>
                            </div>
                        </Card>
                    </div>
                )}

                {activeTab === 'team' && (
                    <Card className="p-10 text-center border-dashed border-shellff-gray bg-shellff-surface/30">
                        <Users size={48} className="mx-auto mb-4 opacity-20 text-shellff-neutral"/>
                        <p className="text-lg font-bold text-white">Team Management</p>
                        <p className="text-sm text-shellff-neutral mb-4">Invite managers and producers to your studio.</p>
                        <Button variant="secondary" disabled>Coming Soon</Button>
                    </Card>
                )}

                {activeTab === 'account' && <AccountTab user={user} onUpdateUser={onUpdateUser} onLogout={onLogout} showToast={showToast} />}
                
                {activeTab === 'payouts' && <PayoutsTab user={user} showToast={showToast} />}
            </div>
        </div>
    );
};
