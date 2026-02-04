
import React, { useState, useEffect } from 'react';
import { Megaphone, Plus, BarChart2, DollarSign, Target, Mic2, FileText, CheckCircle, Play, Pause, ArrowRight, Layout, Globe, Activity, Lock, RefreshCw, Music, Search, PieChart, AlertTriangle, Map, TrendingUp, Users, Shield, Cpu, Volume2, Image as ImageIcon, Briefcase, Zap, HelpCircle, X, ShoppingBag, ToggleRight, ToggleLeft, Youtube } from 'lucide-react';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Modal } from '../components/Modal';
import { UploadField } from '../components/UploadField';
import { adService } from '../services/adService';
import { walletService } from '../services/walletService';
import { Campaign, AdvertiserProfile, TerritoryIncubator, WalletBalance } from '../types';

export const AdManager: React.FC = () => {
    const [viewState, setViewState] = useState<'loading' | 'onboarding' | 'dashboard' | 'wizard'>('loading');
    const [profile, setProfile] = useState<AdvertiserProfile | null>(null);
    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [balance, setBalance] = useState<WalletBalance | null>(null);

    useEffect(() => {
        loadStudio();
    }, []);

    const loadStudio = async () => {
        const p = await adService.getProfile();
        const b = await walletService.getBalance();
        setBalance(b);

        if (p) {
            setProfile(p);
            const c = await adService.getCampaigns();
            setCampaigns(c);
            setViewState('dashboard');
        } else {
            setViewState('onboarding');
        }
    };

    if (viewState === 'loading') return <div className="p-20 text-center animate-pulse text-shellff-neutral">Initializing Ad Studio...</div>;

    return (
        <div className="animate-fade-in pb-20 max-w-7xl mx-auto">
            {viewState === 'onboarding' && <BusinessOnboarding onComplete={loadStudio} />}
            {viewState === 'dashboard' && profile && (
                <StudioDashboard 
                    profile={profile} 
                    campaigns={campaigns} 
                    balance={balance}
                    onCreate={() => setViewState('wizard')} 
                />
            )}
            {viewState === 'wizard' && <CampaignWizard onCancel={() => setViewState('dashboard')} onComplete={loadStudio} />}
        </div>
    );
};

const BusinessOnboarding = ({ onComplete }: { onComplete: () => void }) => {
    const [form, setForm] = useState({ businessName: '', industry: '', primaryTerritory: 'US' });
    const [isSaving, setIsSaving] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            await adService.onboardBusiness(form);
            onComplete();
        } catch { alert("Onboarding failed"); }
        finally { setIsSaving(false); }
    };

    return (
        <div className="max-w-md mx-auto mt-10">
            <div className="text-center mb-8">
                <div className="bg-shellff-purple/20 p-4 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-4 border border-shellff-purple">
                    <Briefcase size={32} className="text-shellff-purple" />
                </div>
                <h2 className="text-3xl font-display font-bold text-white">Shellff Ad Studio</h2>
                <p className="text-shellff-neutral mt-2">Scale your reach across the independent music economy.</p>
            </div>

            <Card className="p-8 border-shellff-purple/30">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <Input label="Business/Label Name" value={form.businessName} onChange={e => setForm({...form, businessName: e.target.value})} required />
                    <Input label="Industry" value={form.industry} onChange={e => setForm({...form, industry: e.target.value})} placeholder="e.g. Indie Label, Tech Startup" />
                    <Input label="Primary Territory" value={form.primaryTerritory} onChange={e => setForm({...form, primaryTerritory: e.target.value})} />
                    <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray text-xs text-shellff-neutral leading-relaxed">
                        <Lock size={12} className="inline mr-1"/> Shellff utilizes local sovereign neural engines for KYC verification. Your data is processed in the platform incubator.
                    </div>
                    <Button type="submit" className="w-full" size="lg" isLoading={isSaving}>Setup Business Profile</Button>
                </form>
            </Card>
        </div>
    );
};

const StudioDashboard = ({ profile, campaigns, balance, onCreate }: { profile: AdvertiserProfile, campaigns: Campaign[], balance: WalletBalance | null, onCreate: () => void }) => {
    return (
        <div className="space-y-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-3xl font-display font-bold text-white flex items-center gap-3">
                        {profile.businessName} 
                        {profile.kycStatus === 'verified' && <CheckCircle size={20} className="text-shellff-teal" />}
                    </h2>
                    <p className="text-shellff-neutral text-sm flex items-center gap-2 mt-1">
                        <Globe size={14}/> {profile.primaryTerritory} • Active Ad Studio Session
                    </p>
                </div>
                <div className="flex gap-3">
                    <Button variant="secondary" size="sm" onClick={() => window.location.hash = 'wallet'}>
                        <DollarSign size={16} className="mr-1"/> Add Budget
                    </Button>
                    <Button onClick={onCreate} className="shadow-glow-purple">
                        <Plus size={18} className="mr-2"/> New Campaign
                    </Button>
                </div>
            </div>

            {/* Financial Status Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card className="p-5 border-l-4 border-l-shellff-purple bg-gradient-to-br from-shellff-surface to-purple-900/5">
                    <p className="text-[10px] text-shellff-neutral uppercase font-bold tracking-widest mb-1">Total Reach</p>
                    <p className="text-3xl font-display font-bold text-white">{(campaigns.reduce((s,c) => s + (c.metrics?.impressions || 0), 0)).toLocaleString()}</p>
                </Card>
                <Card className="p-5 border-l-4 border-l-shellff-teal">
                    <p className="text-[10px] text-shellff-neutral uppercase font-bold tracking-widest mb-1">Engagement</p>
                    <p className="text-3xl font-display font-bold text-white">{(campaigns.reduce((s,c) => s + (c.metrics?.streams || 0), 0)).toLocaleString()}</p>
                </Card>
                <Card className="p-5 border-l-4 border-l-green-500">
                    <p className="text-[10px] text-shellff-neutral uppercase font-bold tracking-widest mb-1">Total Spend</p>
                    <p className="text-3xl font-display font-bold text-white">${(campaigns.reduce((s,c) => s + (c.metrics?.cost || 0), 0)).toFixed(2)}</p>
                </Card>
                <Card className="p-5 border-l-4 border-l-blue-400">
                    <p className="text-[10px] text-shellff-neutral uppercase font-bold tracking-widest mb-1">Global/Local Wallets</p>
                    <div className="space-y-1 mt-1">
                        <p className="text-sm font-bold text-white flex justify-between"><span>USD:</span> <span>${(balance?.purchasesBalance || 0).toFixed(2)}</span></p>
                        {balance?.localBalances && Object.entries(balance.localBalances).map(([code, bal]) => (
                            <p key={code} className="text-[10px] font-bold text-shellff-teal flex justify-between"><span>{code}:</span> <span>{bal.purchases.toLocaleString()}</span></p>
                        ))}
                    </div>
                </Card>
            </div>

            {/* Campaigns Table */}
            <section>
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2"><Activity size={20} className="text-shellff-purple"/> Active Inventory</h3>
                </div>

                <div className="bg-shellff-surface rounded-2xl border border-shellff-gray overflow-hidden">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-shellff-dark text-shellff-neutral uppercase text-[10px] font-bold tracking-widest border-b border-shellff-gray">
                            <tr>
                                <th className="p-5">Campaign</th>
                                <th className="p-5">Status</th>
                                <th className="p-5">Strategic Pool</th>
                                <th className="p-5">Budget Velocity</th>
                                <th className="p-5 text-right">Performance</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-shellff-gray/30">
                            {campaigns.map(c => (
                                <tr key={c.id} className="hover:bg-white/5 transition-colors group">
                                    <td className="p-5">
                                        <p className="font-bold text-white">{c.name}</p>
                                        <p className="text-[10px] text-shellff-neutral uppercase">{c.format} • {c.objective.replace('_', ' ')}</p>
                                    </td>
                                    <td className="p-5">
                                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase border ${
                                            c.status === 'ACTIVE' ? 'bg-green-500/10 text-green-500 border-green-500/20' : 
                                            c.status === 'PENDING' ? 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20' : 
                                            'bg-shellff-dark text-shellff-neutral border-shellff-gray'
                                        }`}>
                                            {c.status}
                                        </span>
                                    </td>
                                    <td className="p-5">
                                        <div className="flex items-center gap-2">
                                            <Globe size={14} className="text-shellff-teal"/>
                                            <span className="text-white font-mono text-xs">{c.budget.isLocal ? `${c.budget.currency} Pool` : 'Global USD'}</span>
                                        </div>
                                    </td>
                                    <td className="p-5 w-48">
                                        <div className="space-y-1.5">
                                            <div className="flex justify-between text-[10px] font-mono">
                                                <span className="text-white">${c.budget.spent.toFixed(2)}</span>
                                                <span className="text-shellff-neutral">${c.budget.total}</span>
                                            </div>
                                            <div className="h-1.5 bg-shellff-dark rounded-full overflow-hidden border border-white/5">
                                                <div className="h-full bg-shellff-purple" style={{ width: `${(c.budget.spent / c.budget.total) * 100}%` }}></div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="p-5 text-right">
                                        <div className="flex flex-col">
                                            <span className="text-white font-bold">{c.metrics?.impressions?.toLocaleString() || 0} <span className="text-[10px] text-shellff-neutral font-normal">Imp</span></span>
                                            {c.objective === 'YOUTUBE_VIEW' ? (
                                                <span className="text-green-400 text-[10px] font-bold flex items-center gap-1 justify-end"><Youtube size={10}/> {c.metrics?.streams || 0} VIEWS</span>
                                            ) : (
                                                <span className="text-shellff-teal text-[10px] font-bold">{c.metrics?.streams || 0} CONVERSIONS</span>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
};

const CampaignWizard = ({ onCancel, onComplete }: { onCancel: () => void, onComplete: () => void }) => {
    const [step, setStep] = useState(1);
    const [isGenerating, setIsGenerating] = useState(false);
    const [isThinking, setIsThinking] = useState(false);
    const [isPublishing, setIsPublishing] = useState(false);

    const [form, setForm] = useState<any>({
        name: '',
        objective: 'AWARENESS',
        format: 'AUDIO',
        videoUrl: '', // For YouTube Special
        budget: { total: 100, dailyCap: 10, currency: 'USD', isLocal: false },
        adSets: [{ name: 'Set 1', locations: ['GLOBAL'], genres: [], miningProfile: 'ALL', bidType: 'CPM', bidAmount: 5.00 }],
        creatives: [{ title: '', headline: '', body: '', assetUrl: '', clickUrl: '' }]
    });

    const [incubators, setIncubators] = useState<TerritoryIncubator[]>([]);

    useEffect(() => {
        adService.getIncubators().then(setIncubators);
    }, []);

    const runCortexCopywriter = async () => {
        if (!form.name) return alert("Enter campaign name for context.");
        setIsThinking(true);
        try {
            const res = await adService.generateCortexScript(`Write a 15s audio ad for ${form.name}. Highlight Stream-to-Earn rewards.`);
            const newCreatives = [...form.creatives];
            newCreatives[0].cortexScript = res.script;
            setForm({ ...form, creatives: newCreatives });
        } finally { setIsThinking(false); }
    };

    const runPiperTTS = async () => {
        if (!form.creatives[0].cortexScript) return alert("Generate or write a script first.");
        setIsGenerating(true);
        try {
            const res = await adService.generateNeuralVoice(form.creatives[0].cortexScript, 'NG_Voice_1');
            const newCreatives = [...form.creatives];
            newCreatives[0].assetUrl = res.audioUrl;
            setForm({ ...form, creatives: newCreatives });
        } finally { setIsGenerating(false); }
    };

    const handlePublish = async () => {
        setIsPublishing(true);
        try {
            await adService.createCampaign(form);
            onComplete();
        } catch { alert("Budget error or invalid targeting."); }
        finally { setIsPublishing(false); }
    };

    return (
        <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
            <div className="flex justify-between items-center">
                <button onClick={onCancel} className="p-2 hover:bg-white/5 rounded-full text-shellff-neutral transition-colors">
                    <X size={24}/>
                </button>
                <div className="flex gap-3">
                    {[1, 2, 3].map(s => (
                        <div key={s} className={`w-3 h-3 rounded-full transition-all ${step >= s ? 'bg-shellff-purple shadow-glow-purple' : 'bg-shellff-gray'}`}></div>
                    ))}
                </div>
            </div>

            {step === 1 && (
                <div className="space-y-6 animate-fade-in">
                    <Card className="p-8">
                        <h3 className="text-2xl font-display font-bold text-white mb-6 flex items-center gap-3"><Target className="text-shellff-purple"/> Strategic Objective</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {[
                                { id: 'AWARENESS', label: 'Global Reach', icon: Globe, desc: 'Maximize unique impressions across all listeners.' },
                                { id: 'STREAMS', label: 'Engagement', icon: Activity, desc: 'Prioritize qualify-duration streams and fans.' },
                                { id: 'CONVERSIONS', label: 'Vault Direct', icon: ShoppingBag, desc: 'Drive physical card sales in the Shop Portal.' },
                                { id: 'YOUTUBE_VIEW', label: 'YouTube Boost', icon: Youtube, desc: 'Pay for verified views. Ad Volition priority placement.' }
                            ].map(obj => (
                                <div 
                                    key={obj.id}
                                    onClick={() => {
                                        setForm({
                                            ...form, 
                                            objective: obj.id, 
                                            format: obj.id === 'YOUTUBE_VIEW' ? 'VIDEO' : 'AUDIO'
                                        });
                                    }}
                                    className={`p-5 rounded-2xl border cursor-pointer transition-all ${form.objective === obj.id ? 'bg-shellff-purple/10 border-shellff-purple ring-2 ring-shellff-purple/20' : 'bg-shellff-dark border-shellff-gray opacity-60 hover:opacity-100'}`}
                                >
                                    <obj.icon size={24} className={form.objective === obj.id ? 'text-shellff-purple' : 'text-shellff-neutral'} />
                                    <h4 className="font-bold text-white mt-4">{obj.label}</h4>
                                    <p className="text-xs text-shellff-neutral mt-2 leading-relaxed">{obj.desc}</p>
                                </div>
                            ))}
                        </div>
                        <div className="mt-8">
                            <Input label="Campaign Name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="e.g. Q3 Release Push" />
                        </div>
                    </Card>
                    <div className="flex justify-end">
                        <Button size="lg" className="px-12" onClick={() => setStep(2)}>Define Targeting <ArrowRight size={18} className="ml-2"/></Button>
                    </div>
                </div>
            )}

            {step === 2 && (
                <div className="space-y-6 animate-fade-in">
                    <Card className="p-8">
                        <h3 className="text-2xl font-display font-bold text-white mb-6 flex items-center gap-3"><Map className="text-shellff-teal"/> Audience & Territory</h3>
                        
                        <div className="space-y-6">
                            <div>
                                <label className="block text-[10px] font-bold text-shellff-neutral uppercase tracking-widest mb-3 ml-1">Target Market Selection</label>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-4 bg-shellff-dark border border-shellff-teal/30 rounded-xl">
                                        <h5 className="text-white font-bold text-sm mb-3">Pooled Regions (Direct Inflow)</h5>
                                        <div className="flex flex-wrap gap-2">
                                            <button 
                                                onClick={() => setForm({...form, adSets: [{...form.adSets[0], locations: ['GLOBAL']}]})}
                                                className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${form.adSets[0].locations.includes('GLOBAL') ? 'bg-shellff-teal text-black' : 'bg-shellff-dark border border-shellff-teal text-shellff-teal'}`}
                                            >
                                                GLOBAL (Default)
                                            </button>
                                            {['NG', 'UK', 'US'].map(code => (
                                                <button 
                                                    key={code} 
                                                    onClick={() => setForm({...form, adSets: [{...form.adSets[0], locations: [code]}]})}
                                                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${form.adSets[0].locations.includes(code) ? 'bg-shellff-teal text-black' : 'bg-shellff-dark border border-shellff-teal/30 text-shellff-teal'}`}
                                                >
                                                    {code} - ACTIVE
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="p-4 bg-shellff-dark border border-shellff-purple/30 rounded-xl">
                                        <h5 className="text-white font-bold text-sm mb-3">Incubating Regions</h5>
                                        <div className="flex flex-wrap gap-2">
                                            {incubators.map(inc => (
                                                <button 
                                                    key={inc.countryCode} 
                                                    onClick={() => setForm({...form, adSets: [{...form.adSets[0], locations: [inc.countryCode]}]})}
                                                    className={`px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 transition-all ${form.adSets[0].locations.includes(inc.countryCode) ? 'bg-shellff-purple text-white' : 'bg-shellff-dark border border-shellff-purple text-shellff-purple'}`}
                                                >
                                                    {inc.countryCode} <TrendingUp size={10}/> {inc.reserveBalance.toLocaleString()} res
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="p-5 bg-shellff-dark rounded-2xl border border-shellff-gray">
                                    <h5 className="text-white font-bold text-sm mb-4">Financial Governance</h5>
                                    <div className="space-y-4">
                                        <Input label="Campaign Budget" type="number" value={form.budget.total} onChange={e => setForm({...form, budget: {...form.budget, total: parseFloat(e.target.value)}})} />
                                        <Input label="Max Daily Spend" type="number" value={form.budget.dailyCap} onChange={e => setForm({...form, budget: {...form.budget, dailyCap: parseFloat(e.target.value)}})} />
                                        
                                        {/* Auto-detect currency based on target logic - simplified here */}
                                        <div className="flex items-center justify-between p-3 bg-shellff-surface rounded-xl border border-white/5">
                                            <div>
                                                <p className="text-xs font-bold text-white">Use Local Wallet</p>
                                                <p className="text-[10px] text-shellff-neutral">Attempt to settle using territory-matched funds if available.</p>
                                            </div>
                                            <button onClick={() => setForm({...form, budget: {...form.budget, isLocal: !form.budget.isLocal}})}>
                                                {form.budget.isLocal ? <ToggleRight size={32} className="text-shellff-teal"/> : <ToggleLeft size={32} className="text-shellff-neutral"/>}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                <div className="p-5 bg-shellff-dark rounded-2xl border border-shellff-gray">
                                    <h5 className="text-white font-bold text-sm mb-4">Bidding & Profile</h5>
                                    <div className="space-y-4">
                                        {form.objective === 'YOUTUBE_VIEW' ? (
                                            <div className="bg-red-900/20 border border-red-500/50 p-3 rounded-lg text-center">
                                                <p className="text-xs text-red-300 font-bold uppercase mb-1">YouTube CPV</p>
                                                <p className="text-2xl font-bold text-white">Dynamic</p>
                                                <p className="text-[10px] text-red-300">Rate set by Admin per Territory</p>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="flex gap-2">
                                                    <button onClick={() => setForm({...form, adSets: [{...form.adSets[0], bidType: 'CPM'}]})} className={`flex-1 py-2 text-[10px] font-bold rounded-lg border transition-all ${form.adSets[0].bidType === 'CPM' ? 'bg-white text-black border-white' : 'text-shellff-neutral border-shellff-gray'}`}>CPM (per 1k Imp)</button>
                                                    <button onClick={() => setForm({...form, adSets: [{...form.adSets[0], bidType: 'CPS'}]})} className={`flex-1 py-2 text-[10px] font-bold rounded-lg border transition-all ${form.adSets[0].bidType === 'CPS' ? 'bg-white text-black border-white' : 'text-shellff-neutral border-shellff-gray'}`}>CPS (per Stream)</button>
                                                </div>
                                                <Input label="Bid Amount ($)" type="number" step="0.01" value={form.adSets[0].bidAmount} onChange={e => setForm({...form, adSets: [{...form.adSets[0], bidAmount: parseFloat(e.target.value)}]})} />
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </Card>
                    <div className="flex justify-between">
                        <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
                        <Button size="lg" className="px-12" onClick={() => setStep(3)}>Production & Creative <ArrowRight size={18} className="ml-2"/></Button>
                    </div>
                </div>
            )}

            {step === 3 && (
                <div className="space-y-6 animate-fade-in">
                    <Card className="p-8">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-2xl font-display font-bold text-white flex items-center gap-3">
                                {form.objective === 'YOUTUBE_VIEW' ? <Youtube className="text-red-500"/> : <Cpu className="text-shellff-purple"/>} 
                                {form.objective === 'YOUTUBE_VIEW' ? 'Video Integration' : 'Cortex Lab: Ad Engine'}
                            </h3>
                        </div>

                        {form.objective === 'YOUTUBE_VIEW' ? (
                            <div className="space-y-6">
                                <Input label="YouTube Video Link" placeholder="https://youtu.be/..." value={form.videoUrl} onChange={e => setForm({...form, videoUrl: e.target.value})} />
                                <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-center">
                                    <p className="text-xs text-shellff-neutral mb-2">Preview</p>
                                    {form.videoUrl ? (
                                        <div className="aspect-video bg-black rounded-lg flex items-center justify-center border border-white/10">
                                            <span className="text-xs text-green-400 font-bold flex items-center gap-2"><CheckCircle size={14}/> Valid Link Detected</span>
                                        </div>
                                    ) : (
                                        <div className="aspect-video bg-black/50 rounded-lg flex items-center justify-center text-shellff-neutral text-xs">Enter URL to validate</div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                <div className="space-y-6">
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-end">
                                            <label className="text-xs font-bold text-shellff-neutral uppercase tracking-widest ml-1">Neural Script (Audio Ad)</label>
                                            <button 
                                                onClick={runCortexCopywriter}
                                                disabled={isThinking}
                                                className="text-[10px] text-shellff-purple font-bold hover:underline flex items-center gap-1"
                                            >
                                                {isThinking ? <RefreshCw size={10} className="animate-spin"/> : <Cpu size={10}/>} Cortex Copywriter
                                            </button>
                                        </div>
                                        <textarea 
                                            className="w-full bg-shellff-dark border border-shellff-gray rounded-2xl p-4 text-white text-sm focus:border-shellff-purple outline-none h-40 resize-none transition-all"
                                            placeholder="Generate or write your ad script..."
                                            value={form.creatives[0].cortexScript || ''}
                                            onChange={e => {
                                                const newCreatives = [...form.creatives];
                                                newCreatives[0].cortexScript = e.target.value;
                                                setForm({ ...form, creatives: newCreatives });
                                            }}
                                        />
                                        <div className="flex items-center justify-between p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 bg-shellff-purple/20 text-shellff-purple rounded-lg"><Volume2 size={20}/></div>
                                                <div>
                                                    <p className="text-sm font-bold text-white">Piper TTS Voice-Over</p>
                                                    <p className="text-[10px] text-shellff-neutral">Generate local regional accents.</p>
                                                </div>
                                            </div>
                                            <Button size="sm" variant="secondary" onClick={runPiperTTS} isLoading={isGenerating}>
                                                {form.creatives[0].assetUrl ? 'Regenerate' : 'Generate VO'}
                                            </Button>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-6">
                                    <div className="space-y-4">
                                        <Input label="Headline / Promo Title" value={form.creatives[0].headline} onChange={e => {
                                            const newCreatives = [...form.creatives];
                                            newCreatives[0].headline = e.target.value;
                                            setForm({ ...form, creatives: newCreatives });
                                        }} />
                                        <Input label="Destination URL" value={form.creatives[0].clickUrl} onChange={e => {
                                            const newCreatives = [...form.creatives];
                                            newCreatives[0].clickUrl = e.target.value;
                                            setForm({ ...form, creatives: newCreatives });
                                        }} />
                                        <div className="p-5 bg-shellff-dark rounded-2xl border border-shellff-gray text-center space-y-3">
                                            <div className="flex items-center justify-center gap-3 text-shellff-neutral">
                                                <ImageIcon size={20}/>
                                                <span className="text-xs">Procedural Banner Art</span>
                                                <HelpCircle size={14} className="opacity-50" title="Cortex extracts colors from your brand logo to auto-generate banners."/>
                                            </div>
                                            <UploadField label="Brand Logo / Asset" accept="image/*" type="image" onChange={() => {}} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </Card>

                    <Card className="p-6 border-shellff-purple/30 bg-gradient-to-br from-shellff-surface to-purple-900/5">
                        <div className="flex items-start gap-4">
                            <Shield className="text-shellff-purple mt-1" size={24}/>
                            <div>
                                <h4 className="text-white font-bold">Studio Commitment</h4>
                                <p className="text-xs text-shellff-neutral leading-relaxed mt-1">
                                    By publishing, your budget will be immediately injected into the selected Territory Pool(s). If targeting an Incubating Region, 30% of your spend is locked in the regional reserve to incentivize local listener growth.
                                </p>
                            </div>
                        </div>
                    </Card>

                    <div className="flex justify-between items-center pt-4">
                        <Button variant="ghost" onClick={() => setStep(2)}>Back</Button>
                        <Button 
                            size="lg" 
                            className="px-16 h-14 shadow-glow-purple uppercase font-bold tracking-widest text-base" 
                            onClick={handlePublish}
                            isLoading={isPublishing}
                        >
                            <Zap size={20} className="mr-2" fill="currentColor"/> Launch Professional Campaign
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
};
