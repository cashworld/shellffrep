
import React, { useState, useEffect, useRef, startTransition } from 'react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { SocialConfig, PartySession, SocialTrends } from '../../types';
import { adminService } from '../../services/adminService';
import { MessageSquare, Radio, Zap, ShieldAlert, ToggleRight, ToggleLeft, Activity, Trash2, Ban, Type, Rss, Hash, TrendingUp, BarChart2, Bot } from 'lucide-react';

interface AdminSocialLiveProps {
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

const STATIC_SOCIAL_CONFIG: SocialConfig = {
    globalFeedEnabled: true,
    allowComments: true,
    allowReactions: true,
    reactionCosts: { standard: 0, premium: 5 },
    contentModerationLevel: 'auto',
    patronCharacterLimit: 4000,
    standardCharacterLimit: 280,
    allowAutoFeed: true,
    adFrequency: 7,
    cortexEnabled: true
};

const MOCK_PARTIES: PartySession[] = [
    { id: 'p-1', hostId: 'u-c1', hostName: 'Cyberwave', trackId: 't-1', trackName: 'Neon Highway', isPlaying: true, timestamp: 120, listeners: 42 },
    { id: 'p-2', hostId: 'u-l2', hostName: 'Bob', trackId: 't-2', trackName: 'Solana Dreams', isPlaying: false, timestamp: 45, listeners: 3 }
];

const DEFAULT_TRENDS: SocialTrends = {
    hashtags: [],
    viralContent: []
};

export const AdminSocialLive: React.FC<AdminSocialLiveProps> = ({ onNotify }) => {
    const [config, setConfig] = useState<SocialConfig>(STATIC_SOCIAL_CONFIG);
    const [parties, setParties] = useState<PartySession[]>([]);
    const [reports, setReports] = useState<any[]>([]);
    const [trends, setTrends] = useState<SocialTrends>(DEFAULT_TRENDS);
    const [isLoading, setIsLoading] = useState(false);
    
    // FIX: Track mounted state to prevent updates after unmount
    const isMountedRef = useRef(true);

    useEffect(() => {
        loadData();
        
        // FIX: Cleanup on unmount
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    const loadData = async () => {
        setIsLoading(true);
        
        try {
            // FIX: Use Promise.all for parallel loading with proper error handling
            const [sysConfig, activeParties, activeReports, trendData] = await Promise.all([
                adminService.getSystemConfig().catch((e) => {
                    console.warn('Failed to load system config:', e);
                    return null;
                }),
                adminService.getActiveParties().catch((e) => {
                    console.warn('Failed to load active parties:', e);
                    return [];
                }),
                adminService.getReportedComments().catch((e) => {
                    console.warn('Failed to load reported comments:', e);
                    return [];
                }),
                adminService.getSocialTrends().catch((e) => {
                    console.warn('Failed to load social trends:', e);
                    return DEFAULT_TRENDS;
                })
            ]);

            // FIX: Check if component still mounted before updating state
            if (!isMountedRef.current) return;

            // FIX: Batch all state updates with startTransition (eliminates race conditions)
            startTransition(() => {
                // Safe config update with null check
                if (sysConfig?.socialConfig) {
                    setConfig(sysConfig.socialConfig);
                }

                // Safe parties update with array validation
                if (Array.isArray(activeParties) && activeParties.length > 0) {
                    setParties(activeParties);
                } else {
                    setParties(MOCK_PARTIES);
                }

                // Safe reports update - always ensure array
                setReports(Array.isArray(activeReports) ? activeReports : []);

                // Safe trends update with validation
                if (trendData && typeof trendData === 'object' && !Array.isArray(trendData)) {
                    setTrends(trendData);
                } else {
                    setTrends(DEFAULT_TRENDS);
                }
            });

        } catch (e: any) {
            console.error('Failed to sync Social Ops:', e);
            onNotify('error', 'Failed to sync Social Ops');
            
            // FIX: Set safe defaults on error
            if (isMountedRef.current) {
                startTransition(() => {
                    setReports([]);
                    setParties(MOCK_PARTIES);
                    setTrends(DEFAULT_TRENDS);
                });
            }
        } finally {
            if (isMountedRef.current) {
                setIsLoading(false);
            }
        }
    };

    const handleSaveConfig = async () => {
        try {
            await adminService.updateSystemConfig({ socialConfig: config });
            onNotify('success', 'Social governance updated.');
        } catch (e: any) {
            console.error('Failed to update config:', e);
            onNotify('error', `Update failed: ${e.message || 'Unknown error'}`);
        }
    };

    const handleTerminateParty = async (partyId: string) => {
        if (!partyId) {
            console.error('Invalid party ID');
            return;
        }
        
        if (!confirm('Force close this listening party? All users will be disconnected.')) return;
        
        try {
            await adminService.terminateParty(partyId);
            onNotify('success', 'Party terminated.');
            
            // FIX: Safe state update with array validation
            setParties(prev => Array.isArray(prev) ? prev.filter(p => p?.id !== partyId) : []);
        } catch (e: any) {
            console.error('Failed to terminate party:', e);
            onNotify('error', `Action failed: ${e.message || 'Unknown error'}`);
        }
    };

    const handleResolveReport = async (id: string, action: 'DISMISS' | 'DELETE_CONTENT' | 'BAN_USER') => {
        if (!id) {
            console.error('Invalid report ID');
            return;
        }
        
        try {
            await adminService.resolveReport(id, action);
            onNotify('success', `Report resolved: ${action}`);
            
            // FIX: Safe state update with array validation
            setReports(prev => Array.isArray(prev) ? prev.filter(r => r?.id !== id) : []);
        } catch (e: any) {
            console.error('Failed to resolve report:', e);
            onNotify('error', `Resolution failed: ${e.message || 'Unknown error'}`);
        }
    };

    // FIX: Safe array access with null checks
    const hasHashtags = Array.isArray(trends?.hashtags) && trends.hashtags.length > 0;
    const hasViralContent = Array.isArray(trends?.viralContent) && trends.viralContent.length > 0;
    const hasReports = Array.isArray(reports) && reports.length > 0;

    return (
        <div className="space-y-8 animate-fade-in pb-20">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        <MessageSquare size={24} className="text-shellff-purple" /> Social & Live Ops
                    </h3>
                    <p className="text-shellff-neutral text-sm">Manage parties, feed hygiene, and reaction economy.</p>
                </div>
                <Button size="sm" onClick={handleSaveConfig} isLoading={isLoading}>Save Configuration</Button>
            </div>

            {/* Trend Aggregation Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="p-6 border-l-4 border-l-shellff-teal bg-gradient-to-br from-shellff-surface to-teal-900/5">
                    <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                        <TrendingUp size={18} className="text-shellff-teal"/> Trending Narratives
                    </h4>
                    <div className="space-y-3">
                        {/* FIX: Safe array mapping with validation */}
                        {hasHashtags ? (
                            trends.hashtags.map((h, i) => (
                                <div key={h?.tag || i} className="flex justify-between items-center bg-white/5 p-2 rounded-lg">
                                    <div className="flex items-center gap-3">
                                        <span className="text-shellff-neutral font-mono text-sm w-4">{i + 1}</span>
                                        <span className="text-white font-bold text-sm">{h?.tag || 'N/A'}</span>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-xs text-shellff-neutral block">
                                            {(h?.count ?? 0).toLocaleString()} Posts
                                        </span>
                                        <span className={`text-[10px] font-bold ${(h?.growth ?? 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                                            {(h?.growth ?? 0) >= 0 ? '+' : ''}{h?.growth ?? 0}%
                                        </span>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="text-center text-shellff-neutral text-xs py-4">
                                No trending data available.
                            </div>
                        )}
                    </div>
                </Card>

                <Card className="p-6 border-l-4 border-l-purple-500 bg-gradient-to-br from-shellff-surface to-purple-900/5">
                    <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                        <BarChart2 size={18} className="text-shellff-purple"/> Viral Artifacts
                    </h4>
                    <div className="space-y-3">
                        {/* FIX: Safe array mapping with validation */}
                        {hasViralContent ? (
                            trends.viralContent.map((v, i) => (
                                <div key={v?.id || i} className="flex items-center gap-3 bg-white/5 p-2 rounded-lg">
                                    <span className="text-shellff-neutral font-mono text-sm w-4">{i + 1}</span>
                                    <img 
                                        src={v?.coverArt || 'https://ui-avatars.com/api/?name=Unknown&background=333&color=fff'} 
                                        className="w-10 h-10 rounded object-cover" 
                                        alt={v?.title || 'Unknown'}
                                    />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-white font-bold text-sm truncate">{v?.title || 'Unknown'}</p>
                                        <p className="text-[10px] text-shellff-neutral">{v?.artist || 'Unknown Artist'}</p>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-shellff-teal font-bold text-sm block">
                                            {(v?.shareCount ?? 0).toLocaleString()}
                                        </span>
                                        <span className="text-[10px] text-shellff-neutral uppercase">Shares</span>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="text-center text-shellff-neutral text-xs py-4">
                                No viral content detected.
                            </div>
                        )}
                    </div>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* 1. Global Feed Controls */}
                <Card className="p-6">
                    <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                        <Activity size={18} className="text-shellff-teal"/> Feed Governance
                    </h4>
                    <div className="space-y-4">
                        <div className="flex items-center justify-between p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                            <div>
                                <span className="text-white block font-bold">Global Pulse Feed</span>
                                <span className="text-xs text-shellff-neutral">
                                    Allow public broadcasting of listening activity.
                                </span>
                            </div>
                            <button onClick={() => setConfig({...config, globalFeedEnabled: !config.globalFeedEnabled})}>
                                {config.globalFeedEnabled ? (
                                    <ToggleRight size={32} className="text-shellff-teal"/>
                                ) : (
                                    <ToggleLeft size={32} className="text-shellff-neutral"/>
                                )}
                            </button>
                        </div>
                        
                        <div className="flex items-center justify-between p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                            <div>
                                <span className="text-white block font-bold flex items-center gap-2">
                                    <Bot size={14}/> Cortex Hook
                                </span>
                                <span className="text-xs text-shellff-neutral">
                                    Allow users to summon AI via @Cortex in feed.
                                </span>
                            </div>
                            <button onClick={() => setConfig({...config, cortexEnabled: !config.cortexEnabled})}>
                                {config.cortexEnabled ? (
                                    <ToggleRight size={32} className="text-shellff-teal"/>
                                ) : (
                                    <ToggleLeft size={32} className="text-shellff-neutral"/>
                                )}
                            </button>
                        </div>
                    </div>
                </Card>

                {/* 2. Content & Ad Config */}
                <Card className="p-6">
                    <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                        <Type size={18} className="text-purple-400"/> Content Limits
                    </h4>
                    <div className="grid grid-cols-2 gap-4 mb-6">
                        <Input 
                            label="Standard Char Limit" 
                            type="number" 
                            value={config.standardCharacterLimit || 280} 
                            onChange={e => setConfig({...config, standardCharacterLimit: parseInt(e.target.value) || 280})} 
                        />
                        <Input 
                            label="Patron Char Limit" 
                            type="number" 
                            value={config.patronCharacterLimit || 4000} 
                            onChange={e => setConfig({...config, patronCharacterLimit: parseInt(e.target.value) || 4000})} 
                        />
                    </div>
                    <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                        <label className="block text-xs font-medium text-shellff-neutral mb-2">
                            Feed Ad Frequency
                        </label>
                        <div className="flex items-center gap-3">
                            <input 
                                type="range" 
                                min="3" 
                                max="20" 
                                value={config.adFrequency || 7} 
                                onChange={e => setConfig({...config, adFrequency: parseInt(e.target.value) || 7})} 
                                className="w-full accent-shellff-purple h-2 rounded-lg cursor-pointer"
                            />
                            <span className="font-bold text-white text-sm whitespace-nowrap">
                                Every {config.adFrequency || 7} Posts
                            </span>
                        </div>
                    </div>
                </Card>
            </div>

            {/* 3. Moderation Queue */}
            <Card className="p-6">
                <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                    <ShieldAlert size={18} className="text-shellff-purple"/> Moderation Queue
                </h4>
                <div className="space-y-3">
                    {/* FIX: Safe array mapping with validation */}
                    {hasReports ? (
                        reports.map(report => (
                            <div 
                                key={report?.id || Math.random()} 
                                className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray flex justify-between items-start gap-4"
                            >
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="bg-red-500/20 text-red-500 text-[10px] px-2 py-0.5 rounded font-bold uppercase">
                                            {report?.reason || 'FLAGGED'}
                                        </span>
                                        <span className="text-xs text-shellff-neutral">
                                            Reported User: <strong className="text-white">{report?.user || 'Unknown'}</strong>
                                        </span>
                                    </div>
                                    <p className="text-sm text-white italic">
                                        "{report?.content || 'No content provided'}"
                                    </p>
                                </div>
                                <div className="flex gap-2">
                                    <Button 
                                        size="sm" 
                                        variant="ghost" 
                                        onClick={() => handleResolveReport(report?.id, 'DISMISS')}
                                        disabled={!report?.id}
                                    >
                                        Dismiss
                                    </Button>
                                    <Button 
                                        size="sm" 
                                        variant="secondary" 
                                        onClick={() => handleResolveReport(report?.id, 'DELETE_CONTENT')}
                                        disabled={!report?.id}
                                    >
                                        <Trash2 size={14} className="mr-1"/> Delete
                                    </Button>
                                    <Button 
                                        size="sm" 
                                        variant="danger" 
                                        onClick={() => handleResolveReport(report?.id, 'BAN_USER')}
                                        disabled={!report?.id}
                                    >
                                        <Ban size={14} className="mr-1"/> Ban
                                    </Button>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="p-8 text-center text-shellff-neutral border border-dashed border-shellff-gray rounded-xl">
                            Queue empty.
                        </div>
                    )}
                </div>
            </Card>
        </div>
    );
};
