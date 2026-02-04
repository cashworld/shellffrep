
import React, { useState, useEffect } from 'react';
import { Megaphone, CheckCircle, XCircle, Eye, Globe, TrendingUp, DollarSign, Clock, Users, ArrowRight, ShieldAlert, Settings, Shuffle, Zap, AlertTriangle, ToggleRight, ToggleLeft, Youtube, Activity, BarChart2, Play, Server, Code } from 'lucide-react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { Input } from '../../components/Input';
import { Campaign, TerritoryIncubator, PromotionConfig, AdsConfig } from '../../types';
import { adService } from '../../services/adService';
import { adminService } from '../../services/adminService';
import { CortexLogo } from '../../components/CortexLogo';

export const AdminAds: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'queue' | 'performance' | 'promotion' | 'incubator' | 'network'>('queue');
    const [pending, setPending] = useState<Campaign[]>([]);
    const [activeCampaigns, setActiveCampaigns] = useState<Campaign[]>([]);
    const [incubators, setIncubators] = useState<TerritoryIncubator[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Promotion Config State
    const [promoConfig, setPromoConfig] = useState<PromotionConfig>({
        autoApprove: false,
        injectionDensity: 5,
        allowCategoryMixture: false,
        dailyMixtureCap: 1,
        strictGenreMatching: true,
        showPromotedBadge: true,
        trustThresholdForAuto: 80
    });

    // Google Ads Config State
    const [adsConfig, setAdsConfig] = useState<AdsConfig>({
        enabled: false,
        publisherId: '',
        adUnitPathAudio: '',
        adUnitPathDisplay: '',
        vastTagUrl: ''
    });

    useEffect(() => {
        loadData();
    }, [activeTab]);

    const loadData = async () => {
        setIsLoading(true);
        try {
            if (activeTab === 'queue') {
                const data = await adService.getAdminQueue();
                setPending(Array.isArray(data) ? data : []);
            } else if (activeTab === 'performance') {
                const data = await adminService.getActiveAds();
                setActiveCampaigns(Array.isArray(data) ? data : []);
            } else if (activeTab === 'incubator') {
                const data = await adService.getIncubators();
                setIncubators(Array.isArray(data) ? data : []);
            } else if (activeTab === 'promotion') {
                const config = await adminService.getPromotionConfig();
                setPromoConfig(config);
            } else if (activeTab === 'network') {
                const sysConfig = await adminService.getSystemConfig();
                if (sysConfig.adsConfig) setAdsConfig(sysConfig.adsConfig);
            }
        } finally { setIsLoading(false); }
    };

    const handleReview = async (id: string, action: 'APPROVE' | 'REJECT') => {
        const reason = action === 'REJECT' ? prompt("Rejection Reason:") : undefined;
        if (action === 'REJECT' && !reason) return;
        
        try {
            await adService.reviewCampaign(id, action, reason || '');
            setPending(prev => prev.filter(c => c.id !== id));
        } catch { alert("Action failed"); }
    };

    const savePromoConfig = async () => {
        setIsLoading(true);
        try {
            await adminService.updatePromotionConfig(promoConfig);
            alert("Promotion logic updated.");
        } finally { setIsLoading(false); }
    };

    const saveAdsConfig = async () => {
        setIsLoading(true);
        try {
            await adminService.updateSystemConfig({ adsConfig });
            alert("Network settings saved.");
        } catch { alert("Failed to save network settings."); }
        finally { setIsLoading(false); }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray max-lg overflow-x-auto">
                <button onClick={() => setActiveTab('queue')} className={`flex-1 py-2 px-4 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${activeTab === 'queue' ? 'bg-shellff-surface text-white' : 'text-shellff-neutral'}`}>Review Queue</button>
                <button onClick={() => setActiveTab('performance')} className={`flex-1 py-2 px-4 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${activeTab === 'performance' ? 'bg-shellff-teal text-black' : 'text-shellff-neutral'}`}>Live Performance</button>
                <button onClick={() => setActiveTab('promotion')} className={`flex-1 py-2 px-4 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${activeTab === 'promotion' ? 'bg-shellff-purple text-white' : 'text-shellff-neutral'}`}>Promotion Rules</button>
                <button onClick={() => setActiveTab('network')} className={`flex-1 py-2 px-4 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${activeTab === 'network' ? 'bg-shellff-surface text-white' : 'text-shellff-neutral'}`}>Network Settings</button>
                <button onClick={() => setActiveTab('incubator')} className={`flex-1 py-2 px-4 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${activeTab === 'incubator' ? 'bg-shellff-surface text-white' : 'text-shellff-neutral'}`}>Incubator</button>
            </div>

            {activeTab === 'queue' && (
                <div className="space-y-4">
                    {pending.map(c => (
                        <Card key={c.id} className="p-5 flex flex-col md:flex-row gap-6 items-center border-shellff-gray hover:border-shellff-purple transition-all">
                            <div className="h-20 w-20 bg-shellff-dark rounded-xl flex items-center justify-center border border-shellff-gray relative shrink-0">
                                {c.format === 'VIDEO' ? <Youtube size={32} className="text-red-500" /> : <Megaphone size={32} className="text-shellff-neutral" />}
                                {c.format === 'AUDIO' && <div className="absolute bottom-2 right-2"><CortexLogo size={14} className="text-shellff-purple" /></div>}
                            </div>
                            <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-white text-lg truncate">{c.name}</h4>
                                <p className="text-xs text-shellff-neutral uppercase tracking-widest">{c.format} • Budget: ${c.budget.total}</p>
                                <div className="mt-2 flex gap-2">
                                    <span className="text-[10px] bg-shellff-dark px-2 py-1 rounded text-white border border-white/5 uppercase">GOAL: {c.objective}</span>
                                    <span className="text-[10px] bg-shellff-dark px-2 py-1 rounded text-white border border-white/5">ADVERTISER: {c.advertiserId}</span>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                {c.videoUrl ? (
                                    <Button size="sm" variant="ghost" className="bg-red-500/10 text-red-400 hover:text-white" onClick={() => window.open(`https://www.youtube.com/watch?v=${c.videoUrl}`, '_blank')}>
                                        <Youtube size={16} className="mr-1"/> Watch
                                    </Button>
                                ) : (
                                    <Button size="sm" variant="ghost" className="bg-white/5"><Eye size={16} className="mr-1"/> Preview</Button>
                                )}
                                <Button size="sm" variant="danger" onClick={() => handleReview(c.id, 'REJECT')}><XCircle size={16} className="mr-1"/> Reject</Button>
                                <Button size="sm" className="bg-green-600 border-none" onClick={() => handleReview(c.id, 'APPROVE')}><CheckCircle size={16} className="mr-1"/> Approve</Button>
                            </div>
                        </Card>
                    ))}
                    {pending.length === 0 && !isLoading && <div className="p-20 text-center text-shellff-neutral border border-dashed border-shellff-gray rounded-xl">Review queue is empty.</div>}
                </div>
            )}

            {activeTab === 'performance' && (
                <div className="space-y-6 animate-fade-in">
                     <div className="grid grid-cols-1 gap-4">
                        {Array.isArray(activeCampaigns) && activeCampaigns.map(c => {
                             const isVideo = c.objective === 'YOUTUBE_VIEW' || c.format === 'VIDEO';
                             return (
                                <Card key={c.id} className="p-0 overflow-hidden border border-shellff-gray">
                                    <div className="p-4 bg-shellff-dark border-b border-shellff-gray flex justify-between items-start">
                                        <div>
                                            <h4 className="text-white font-bold text-lg flex items-center gap-2">
                                                {isVideo ? <Youtube size={18} className="text-red-500"/> : <Activity size={18} className="text-shellff-teal"/>}
                                                {c.name}
                                            </h4>
                                            <p className="text-xs text-shellff-neutral mt-1">Advertiser: {c.advertiserId} • {c.objective}</p>
                                        </div>
                                        <span className="bg-green-500/20 text-green-500 text-[10px] font-bold px-2 py-1 rounded uppercase border border-green-500/30">Active</span>
                                    </div>
                                    <div className="p-5 grid grid-cols-2 md:grid-cols-4 gap-6">
                                        <div>
                                            <p className="text-[10px] text-shellff-neutral uppercase tracking-widest mb-1">Spend / Budget</p>
                                            <p className="text-xl font-bold text-white font-mono">${(c.budget.spent || 0).toFixed(2)} <span className="text-xs text-shellff-neutral font-sans">/ ${c.budget.total}</span></p>
                                            <div className="w-full h-1 bg-shellff-dark rounded-full mt-2 overflow-hidden"><div className="h-full bg-shellff-purple" style={{ width: `${Math.min(100, ((c.budget.spent || 0)/c.budget.total)*100)}%` }}></div></div>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-shellff-neutral uppercase tracking-widest mb-1">Impressions</p>
                                            <p className="text-xl font-bold text-white flex items-center gap-2"><Eye size={16} className="text-shellff-teal"/> {c.metrics?.impressions?.toLocaleString()}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-shellff-neutral uppercase tracking-widest mb-1">{isVideo ? 'Video Views' : 'Conversions'}</p>
                                            <p className={`text-xl font-bold flex items-center gap-2 ${isVideo ? 'text-green-400' : 'text-white'}`}>
                                                {isVideo ? <Play size={16} fill="currentColor"/> : <Zap size={16} fill="currentColor"/>} 
                                                {c.metrics?.streams?.toLocaleString() || 0}
                                            </p>
                                        </div>
                                        <div className="flex items-end justify-end">
                                             {c.videoUrl && (
                                                <Button size="sm" className="bg-red-600 hover:bg-red-700 text-white border-none" onClick={() => window.open(`https://www.youtube.com/watch?v=${c.videoUrl}`, '_blank')}>
                                                    <Youtube size={16} className="mr-2"/> Watch Video
                                                </Button>
                                             )}
                                        </div>
                                    </div>
                                </Card>
                             );
                        })}
                        {activeCampaigns.length === 0 && !isLoading && (
                            <div className="p-20 text-center text-shellff-neutral border border-dashed border-shellff-gray rounded-xl">
                                No active campaigns running.
                            </div>
                        )}
                     </div>
                </div>
            )}

            {activeTab === 'promotion' && (
                <div className="space-y-6 animate-fade-in">
                    <Card className="p-6 border-shellff-purple/30 bg-gradient-to-br from-shellff-surface to-purple-900/5">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="p-3 bg-shellff-purple/20 text-shellff-purple rounded-xl">
                                <Zap size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-white">Native Promotion Governance</h3>
                                <p className="text-sm text-shellff-neutral">Configure how promoted tracks are injected into listener queues.</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <div className="space-y-6">
                                <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray space-y-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="text-sm font-bold text-white">Auto-Approval Gate</p>
                                            <p className="text-[10px] text-shellff-neutral">Bypass review for high-trust creators.</p>
                                        </div>
                                        <button onClick={() => setPromoConfig({...promoConfig, autoApprove: !promoConfig.autoApprove})}>
                                            {promoConfig.autoApprove ? <ToggleRight size={32} className="text-shellff-teal"/> : <ToggleLeft size={32} className="text-shellff-neutral"/>}
                                        </button>
                                    </div>
                                    {promoConfig.autoApprove && (
                                        <Input 
                                            label="Trust Score Threshold (Min)" 
                                            type="number" 
                                            value={promoConfig.trustThresholdForAuto} 
                                            onChange={e => setPromoConfig({...promoConfig, trustThresholdForAuto: parseInt(e.target.value)})}
                                        />
                                    )}
                                </div>

                                <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                                    <div className="flex justify-between items-center mb-4">
                                        <p className="text-sm font-bold text-white">Injection Density</p>
                                        <span className="bg-shellff-purple text-white text-xs px-2 py-0.5 rounded font-mono">1 in {promoConfig.injectionDensity}</span>
                                    </div>
                                    <input 
                                        type="range" 
                                        min="2" 
                                        max="20" 
                                        value={promoConfig.injectionDensity} 
                                        onChange={e => setPromoConfig({...promoConfig, injectionDensity: parseInt(e.target.value)})} 
                                        className="w-full accent-shellff-purple h-2 rounded-lg cursor-pointer"
                                    />
                                    <p className="text-[10px] text-shellff-neutral mt-2">Frequency of promoted content injection after organic tracks end.</p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                                    <div className="flex items-center justify-between mb-4">
                                        <div>
                                            <p className="text-sm font-bold text-white">Category Lock (Format matching)</p>
                                            <p className="text-[10px] text-shellff-neutral">Allow mixing different categories (Music/Video/Books).</p>
                                        </div>
                                        <button onClick={() => setPromoConfig({...promoConfig, allowCategoryMixture: !promoConfig.allowCategoryMixture})}>
                                            {promoConfig.allowCategoryMixture ? <ToggleRight size={32} className="text-shellff-teal"/> : <ToggleLeft size={32} className="text-shellff-neutral"/>}
                                        </button>
                                    </div>
                                    {promoConfig.allowCategoryMixture && (
                                        <div className="animate-fade-in space-y-4 pt-2 border-t border-white/5">
                                            <div className="flex justify-between items-center">
                                                <div>
                                                    <p className="text-xs font-bold text-white">Daily Cross-Category Cap</p>
                                                    <p className="text-[10px] text-shellff-neutral">Max mixtures per listener in 24h.</p>
                                                </div>
                                                <span className="bg-shellff-teal text-black text-[10px] px-2 py-0.5 rounded font-bold">{promoConfig.dailyMixtureCap}x</span>
                                            </div>
                                            <input 
                                                type="range" 
                                                min="1" 
                                                max="10" 
                                                value={promoConfig.dailyMixtureCap} 
                                                onChange={e => setPromoConfig({...promoConfig, dailyMixtureCap: parseInt(e.target.value)})} 
                                                className="w-full accent-shellff-teal h-1.5 rounded-lg cursor-pointer"
                                            />
                                        </div>
                                    )}
                                </div>

                                <div className="flex items-center justify-between p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                                    <div>
                                        <p className="text-sm font-bold text-white">Strict Genre Matching</p>
                                        <p className="text-[10px] text-shellff-neutral">Force promos to match listener's current vibe/genre.</p>
                                    </div>
                                    <button onClick={() => setPromoConfig({...promoConfig, strictGenreMatching: !promoConfig.strictGenreMatching})}>
                                        {promoConfig.strictGenreMatching ? <ToggleRight size={32} className="text-shellff-teal"/> : <ToggleLeft size={32} className="text-shellff-neutral"/>}
                                    </button>
                                </div>

                                <div className="flex items-center justify-between p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                                    <div>
                                        <p className="text-sm font-bold text-white">Promoted Label Badge</p>
                                        <p className="text-[10px] text-shellff-neutral">Show the ⚡ icon in the player during promo playback.</p>
                                    </div>
                                    <button onClick={() => setPromoConfig({...promoConfig, showPromotedBadge: !promoConfig.showPromotedBadge})}>
                                        {promoConfig.showPromotedBadge ? <ToggleRight size={32} className="text-shellff-purple"/> : <ToggleLeft size={32} className="text-shellff-neutral"/>}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="mt-8 flex justify-end">
                            <Button size="lg" onClick={savePromoConfig} isLoading={isLoading} className="shadow-glow-purple px-12 uppercase font-bold tracking-widest text-sm">
                                Save Promotion Logic
                            </Button>
                        </div>
                    </Card>
                </div>
            )}

            {activeTab === 'network' && (
                <div className="space-y-6 animate-fade-in">
                    <Card className="p-6 border-l-4 border-l-green-500 bg-gradient-to-br from-shellff-surface to-green-900/5">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="p-3 bg-green-500/20 text-green-500 rounded-xl">
                                <Server size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-white">Google Ad Manager (GAM) Backfill</h3>
                                <p className="text-sm text-shellff-neutral">Configure external ad demand sources to maximize fill rate when no native campaigns are available.</p>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div className="flex items-center justify-between p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                                <div>
                                    <span className="text-white block font-bold">Enable Google Backfill</span>
                                    <span className="text-xs text-shellff-neutral">Serves Google Ads (IMA) when internal inventory is exhausted.</span>
                                </div>
                                <button onClick={() => setAdsConfig({...adsConfig, enabled: !adsConfig.enabled})}>
                                    {adsConfig.enabled ? <ToggleRight size={32} className="text-green-500"/> : <ToggleLeft size={32} className="text-shellff-neutral"/>}
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <Input 
                                    label="Publisher ID / Network Code" 
                                    placeholder="e.g. 12345678" 
                                    value={adsConfig.publisherId || ''} 
                                    onChange={e => setAdsConfig({...adsConfig, publisherId: e.target.value})} 
                                />
                                <Input 
                                    label="Ad Unit Path (Audio)" 
                                    placeholder="e.g. /6355419/Travel/Europe" 
                                    value={adsConfig.adUnitPathAudio || ''} 
                                    onChange={e => setAdsConfig({...adsConfig, adUnitPathAudio: e.target.value})} 
                                />
                                <Input 
                                    label="Ad Unit Path (Display)" 
                                    placeholder="Optional" 
                                    value={adsConfig.adUnitPathDisplay || ''} 
                                    onChange={e => setAdsConfig({...adsConfig, adUnitPathDisplay: e.target.value})} 
                                />
                                <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                                    <h5 className="text-xs font-bold text-shellff-neutral uppercase mb-2 flex items-center gap-2"><Code size={12}/> Advanced: VAST Tag URL</h5>
                                    <textarea 
                                        className="w-full bg-shellff-surface border border-shellff-gray rounded-lg p-2 text-[10px] text-white font-mono h-20 resize-none outline-none focus:border-shellff-teal"
                                        placeholder="https://pubads.g.doubleclick.net/gampad/ads?..."
                                        value={adsConfig.vastTagUrl || ''}
                                        onChange={e => setAdsConfig({...adsConfig, vastTagUrl: e.target.value})}
                                    />
                                    <p className="text-[10px] text-shellff-neutral mt-1">Leave empty to auto-generate from Unit Path + Network Code.</p>
                                </div>
                            </div>

                            <div className="flex justify-end pt-4 border-t border-shellff-gray/30">
                                <Button size="lg" onClick={saveAdsConfig} isLoading={isLoading} className="shadow-glow-teal px-12 uppercase font-bold tracking-widest text-sm bg-green-600 border-none hover:bg-green-700">
                                    Save Network Settings
                                </Button>
                            </div>
                        </div>
                    </Card>
                </div>
            )}

            {activeTab === 'incubator' && (
                <div className="space-y-6">
                    <Card className="p-6 bg-gradient-to-br from-shellff-surface to-purple-900/10 border-shellff-purple/30">
                        <div className="flex items-start gap-4">
                            <ShieldAlert size={28} className="text-shellff-purple shrink-0 mt-1"/>
                            <div>
                                <h3 className="text-lg font-bold text-white">Incubator Governance</h3>
                                <p className="text-sm text-shellff-neutral leading-relaxed mt-1">
                                    Tracking ad spend intent in regions without active local pools. When the reserve balance exceeds the seed threshold, the market is eligible for pool graduation.
                                </p>
                            </div>
                        </div>
                    </Card>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {incubators.map(inc => (
                            <Card key={inc.id} className={`p-5 border-l-4 ${inc.status === 'READY' ? 'border-l-shellff-teal shadow-glow-teal' : 'border-l-shellff-purple'}`}>
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <h4 className="text-white font-bold text-lg">{inc.countryName}</h4>
                                        <p className="text-xs text-shellff-neutral font-mono uppercase">{inc.countryCode}</p>
                                    </div>
                                    <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase ${inc.status === 'READY' ? 'bg-shellff-teal text-black' : 'bg-shellff-purple/20 text-shellff-purple'}`}>{inc.status}</span>
                                </div>
                                <div className="space-y-3 mb-6">
                                    <div className="flex justify-between text-xs">
                                        <span className="text-shellff-neutral">Reserve Balance</span>
                                        <span className="text-white font-bold">${inc.reserveBalance.toLocaleString()}</span>
                                    </div>
                                    <div className="h-1.5 bg-shellff-dark rounded-full overflow-hidden">
                                        <div className="h-full bg-shellff-purple" style={{ width: `${(inc.reserveBalance / inc.seedThreshold) * 100}%` }}></div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 text-[10px] text-shellff-neutral uppercase font-bold">
                                        <div className="flex items-center gap-1"><Users size={10}/> {inc.investorCount} Advertisers</div>
                                        <div className="flex items-center gap-1"><TrendingUp size={10}/> {inc.listenerDensity} Listeners</div>
                                    </div>
                                </div>
                                <Button className="w-full" size="sm" variant={inc.status === 'READY' ? 'primary' : 'secondary'} disabled={inc.status !== 'READY'}>
                                    {inc.status === 'READY' ? 'Graduate to Local Pool' : 'Incubating...'}
                                </Button>
                            </Card>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
