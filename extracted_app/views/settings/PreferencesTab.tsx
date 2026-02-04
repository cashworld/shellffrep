
import React, { useState } from 'react';
import { User } from '../../types';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { PieChart, Sliders, Moon, ToggleRight, ToggleLeft, Check } from 'lucide-react';
import { apiClient } from '../../services/api';

interface PreferencesTabProps {
    user: User;
    onUpdateUser: (user: User) => void;
    showToast: (type: 'success' | 'error', msg: string) => void;
}

export const PreferencesTab: React.FC<PreferencesTabProps> = ({ user, onUpdateUser, showToast }) => {
    const [contentPrefs, setContentPrefs] = useState({
        music: user.contentPreferences?.music ?? true,
        movies: user.contentPreferences?.movies ?? true,
        audiobooks: user.contentPreferences?.audiobooks ?? true,
        atmosphere: user.contentPreferences?.atmosphere ?? true, 
        localContributionPct: user.contentPreferences?.localContributionPct ?? 50,
    });

    const [privacySettings, setPrivacySettings] = useState({
        allowPublicComments: user.privacySettings?.allowPublicComments ?? true,
        showListeningActivity: user.privacySettings?.showListeningActivity ?? true
    });

    const [isLoading, setIsLoading] = useState(false);

    const handlePreferencesUpdate = async () => {
        if (!contentPrefs.music && !contentPrefs.movies && !contentPrefs.audiobooks) {
            showToast('error', 'At least one content type must be selected.');
            return;
        }
        setIsLoading(true);
        try {
            await apiClient.post('/users/preferences', { 
                contentPreferences: contentPrefs,
                privacySettings: privacySettings 
            });
            onUpdateUser({ 
                ...user, 
                contentPreferences: contentPrefs,
                privacySettings: privacySettings
            });
            showToast('success', 'Preferences saved');
        } catch (e) {
            showToast('error', 'Failed to save preferences');
        } finally {
            setIsLoading(false);
        }
    };

    const toggleContentPref = (key: 'music' | 'movies' | 'audiobooks') => {
        setContentPrefs(prev => ({ ...prev, [key]: !prev[key] }));
    };

    return (
        <div className="space-y-6 animate-fade-in max-w-2xl mx-auto">
            <Card className="p-6">
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Sliders size={18}/> Content Types</h3>
                <p className="text-xs text-shellff-neutral mb-4">Select what you want to see in your Discover feed.</p>
                <div className="flex gap-2">
                    {['music', 'movies', 'audiobooks'].map((type) => {
                        const active = contentPrefs[type as keyof typeof contentPrefs];
                        return (
                            <button
                                key={type}
                                onClick={() => toggleContentPref(type as any)}
                                className={`flex-1 py-3 rounded-xl border text-sm font-bold capitalize transition-all flex items-center justify-center gap-2 ${active ? 'bg-shellff-purple text-white border-shellff-purple shadow-glow-purple' : 'bg-shellff-dark border-shellff-gray text-shellff-neutral hover:text-white'}`}
                            >
                                {type} {active && <Check size={14} />}
                            </button>
                        );
                    })}
                </div>
                {(!contentPrefs.music && !contentPrefs.movies && !contentPrefs.audiobooks) && (
                    <p className="text-[10px] text-red-400 mt-2 text-center">At least one type is required.</p>
                )}
            </Card>

             <Card className="p-6">
                <div className="flex justify-between items-center">
                    <div>
                         <h3 className="text-lg font-bold text-white flex items-center gap-2">
                             <Moon size={18}/> Atmosphere
                         </h3>
                         <p className="text-xs text-shellff-neutral mt-1">Adapt dashboard theme based on local time of day.</p>
                    </div>
                    <button 
                        onClick={() => setContentPrefs(prev => ({ ...prev, atmosphere: !prev.atmosphere }))}
                        className="transition-transform active:scale-95"
                    >
                        {contentPrefs.atmosphere ? <ToggleRight size={40} className="text-shellff-teal"/> : <ToggleLeft size={40} className="text-shellff-neutral"/>}
                    </button>
                </div>
            </Card>

            <Card className="p-6">
                <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-shellff-teal/20 text-shellff-teal rounded-lg"><PieChart size={20}/></div>
                    <div>
                        <h3 className="text-lg font-bold text-white">Contribution Split</h3>
                        <p className="text-xs text-shellff-neutral">Route stream value between Global (USD) and Local Pools.</p>
                    </div>
                </div>
                
                <div className="bg-shellff-dark p-6 rounded-xl border border-shellff-gray space-y-6">
                    <div className="flex justify-between text-sm font-bold">
                        <span className="text-white">Global Pool (USD)</span>
                        <span className="text-shellff-teal">Local Pool</span>
                    </div>
                    
                    <div className="relative h-4 bg-shellff-gray rounded-full cursor-pointer">
                        <div className="absolute top-0 bottom-0 left-0 bg-white rounded-l-full transition-all" style={{ width: `${100 - contentPrefs.localContributionPct}%` }}></div>
                        <div className="absolute top-0 bottom-0 right-0 bg-shellff-teal rounded-r-full transition-all" style={{ width: `${contentPrefs.localContributionPct}%` }}></div>
                        
                        {/* Thumb */}
                        <div 
                            className="absolute top-1/2 -translate-y-1/2 w-6 h-6 bg-white border-2 border-shellff-dark rounded-full shadow-xl transition-all pointer-events-none"
                            style={{ left: `calc(${100 - contentPrefs.localContributionPct}% - 12px)` }}
                        ></div>

                        <input 
                            type="range" 
                            min="0" 
                            max="100" 
                            step="10" 
                            value={contentPrefs.localContributionPct} 
                            onChange={(e) => setContentPrefs({...contentPrefs, localContributionPct: parseInt(e.target.value)})} 
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                        />
                    </div>

                    <div className="flex justify-between text-xs text-shellff-neutral font-mono px-1">
                        <span>{100 - contentPrefs.localContributionPct}%</span>
                        <span>{contentPrefs.localContributionPct}%</span>
                    </div>
                </div>
            </Card>

            <div className="flex justify-end pt-4">
                <Button onClick={handlePreferencesUpdate} isLoading={isLoading} className="px-8">Save Preferences</Button>
            </div>
        </div>
    );
};
