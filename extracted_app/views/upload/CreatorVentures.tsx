
import React, { useState } from 'react';
import { Rocket, Plus, Target, DollarSign, Zap, BarChart3, Clock, AlertTriangle, ShieldCheck, FileText, Info, Music, Video, Trash2, Mic, Crown } from 'lucide-react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { UploadField } from '../../components/UploadField';
import { Venture, VentureStatus, MediaSnippet, PresentationMedia } from '../../types';
import { apiClient } from '../../services/api';
import { uploadService } from '../../services/uploadService';

interface CreatorVenturesProps {
    ventures: Venture[];
    onRefresh: () => void;
}

export const CreatorVentures: React.FC<CreatorVenturesProps> = ({ ventures, onRefresh }) => {
    const [showProposeModal, setShowProposeModal] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [coverFile, setCoverFile] = useState<File | null>(null);
    const [formData, setFormData] = useState({
        title: '',
        type: 'ALBUM' as 'ALBUM' | 'SINGLE' | 'MOVIE',
        scope: 'PROJECT' as 'PROJECT' | 'CREATOR',
        fundingGoal: '5000',
        keyPrice: '10.00',
        baseCurrency: 'USD',
        totalKeys: '500',
        description: '',
        // Legacy Config
        legacyShare: 10,
        legacyTerm: 5
    });

    // Pitch Deck State
    const [pendingSnippets, setPendingSnippets] = useState<{file: File, type: 'audio' | 'video', title: string}[]>([]);
    const [snippetUploadProgress, setSnippetUploadProgress] = useState(0);

    const handleAddSnippet = (file: File | null, type: 'audio' | 'video') => {
        if (!file) return;
        const title = prompt("Enter a title for this snippet (e.g., 'Demo Verse 1'):", file.name);
        if (!title) return;
        setPendingSnippets([...pendingSnippets, { file, type, title }]);
    };

    const handleRemoveSnippet = (index: number) => {
        setPendingSnippets(pendingSnippets.filter((_, i) => i !== index));
    };

    const handlePropose = async () => {
        if (!formData.title || !formData.description || !coverFile) return alert("Please fill all required fields.");
        
        setIsSubmitting(true);
        setSnippetUploadProgress(0);

        try {
            // 1. Upload Cover
            const coverUrl = await uploadService.uploadLargeFile(coverFile, 'image');
            
            // 2. Upload Snippets
            const uploadedAudio: MediaSnippet[] = [];
            const uploadedVideo: MediaSnippet[] = [];

            for (let i = 0; i < pendingSnippets.length; i++) {
                const s = pendingSnippets[i];
                const url = await uploadService.uploadLargeFile(s.file, s.type, (pct) => {
                    // Rough progress calc
                    setSnippetUploadProgress(Math.round(((i + (pct/100)) / pendingSnippets.length) * 100));
                });

                const snippetObj: MediaSnippet = { url, title: s.title, type: s.type, duration: 0 };
                if (s.type === 'audio') uploadedAudio.push(snippetObj);
                else uploadedVideo.push(snippetObj);
            }

            const presentationMedia: PresentationMedia = {
                audio: uploadedAudio,
                video: uploadedVideo
            };

            const incomeConfig = formData.scope === 'CREATOR' ? {
                classA: { enabled: true, share: formData.legacyShare },
                classB: { enabled: true, share: 15 }, // Default
                classC: { enabled: true, share: 20 }
            } : undefined;

            await apiClient.post('/market/ventures/propose', {
                ...formData,
                fundingGoal: parseFloat(formData.fundingGoal),
                keyPrice: parseFloat(formData.keyPrice),
                totalKeys: parseInt(formData.totalKeys),
                coverArt: coverUrl,
                presentationMedia,
                incomeConfig
            });
            
            alert("Venture proposed! Admin review pending.");
            setShowProposeModal(false);
            setPendingSnippets([]);
            onRefresh();
        } catch (e: any) {
            alert(e.message || "Failed to submit proposal.");
        } finally {
            setIsSubmitting(false);
            setSnippetUploadProgress(0);
        }
    };

    const getStatusColor = (status: VentureStatus) => {
        switch (status) {
            case 'FUNDING': return 'bg-shellff-teal text-black';
            case 'ACTIVE': return 'bg-green-500 text-white';
            case 'PROPOSED': return 'bg-yellow-500 text-black';
            case 'PUBLISHED': return 'bg-shellff-purple text-white';
            default: return 'bg-shellff-gray text-shellff-neutral';
        }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-shellff-surface p-6 rounded-2xl border border-shellff-gray relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                    <Rocket size={100} className="text-shellff-purple" />
                </div>
                <div className="relative z-10">
                    <h3 className="text-xl font-bold text-white">Strategic Ventures</h3>
                    <p className="text-sm text-shellff-neutral">Tokenize your upcoming projects and share future yield with patrons.</p>
                </div>
                <Button onClick={() => setShowProposeModal(true)} className="relative z-10 shadow-glow-purple">
                    <Plus size={18} className="mr-2" /> Propose New Venture
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {ventures.map(v => (
                    <Card key={v.id} className="p-0 overflow-hidden border-shellff-gray hover:border-shellff-purple transition-all group">
                        <div className="flex flex-col h-full">
                            <div className="h-32 relative">
                                <img src={v.coverArt} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/40" />
                                <div className={`absolute top-3 left-3 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-widest ${getStatusColor(v.status)}`}>
                                    {v.status}
                                </div>
                                <div className="absolute top-3 right-3 bg-black/60 backdrop-blur px-2 py-1 rounded text-[10px] text-white font-mono border border-white/10">
                                    {v.type}
                                </div>
                                {(v as any).scope === 'CREATOR' && (
                                    <div className="absolute bottom-3 left-3 bg-shellff-purple text-white px-2 py-1 rounded text-[10px] font-bold uppercase flex items-center gap-1 shadow-lg">
                                        <Crown size={10}/> Legacy Key
                                    </div>
                                )}
                            </div>
                            <div className="p-5 flex-1 space-y-4">
                                <div>
                                    <h4 className="font-bold text-white text-lg truncate">{v.title}</h4>
                                    <p className="text-xs text-shellff-neutral line-clamp-1">{v.description}</p>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex justify-between text-[10px] font-bold text-shellff-neutral uppercase tracking-widest">
                                        <span>Funding Progress</span>
                                        <span className="text-white">{(v.keysSold * v.keyPrice).toLocaleString()} {v.baseCurrency || 'USD'} / {v.fundingGoal.toLocaleString()} {v.baseCurrency || 'USD'}</span>
                                    </div>
                                    <div className="h-1.5 bg-shellff-dark rounded-full overflow-hidden border border-white/5">
                                        <div 
                                            className="h-full bg-shellff-teal shadow-glow-teal" 
                                            style={{ width: `${Math.min(100, (v.keysSold / v.totalKeys) * 100)}%` }}
                                        ></div>
                                    </div>
                                    <div className="flex justify-between text-[10px] text-shellff-neutral">
                                        <span>{v.keysSold} Nodes Backed</span>
                                        <span>{Math.round((v.keysSold / v.totalKeys) * 100)}%</span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/5">
                                    <div>
                                        <p className="text-[9px] text-shellff-neutral uppercase tracking-tighter">Total Yield Injected</p>
                                        <p className="text-sm font-mono font-bold text-shellff-teal">{(v.totalYieldInjected || 0).toFixed(2)} {v.baseCurrency || 'USD'}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[9px] text-shellff-neutral uppercase tracking-tighter">Current Yield/Node</p>
                                        <p className="text-sm font-mono font-bold text-white">{(v.currentYieldPerKey || 0).toFixed(4)} {v.baseCurrency || 'USD'}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </Card>
                ))}
                {ventures.length === 0 && (
                    <div className="col-span-full py-20 text-center text-shellff-neutral border border-dashed border-shellff-gray rounded-2xl bg-shellff-surface/30">
                        <Target size={48} className="mx-auto mb-4 opacity-20" />
                        <p className="text-lg font-medium text-white">No active ventures.</p>
                        <p className="text-sm">Propose your first project to start raising capital.</p>
                    </div>
                )}
            </div>

            <Modal isOpen={showProposeModal} onClose={() => setShowProposeModal(false)} title="Propose Strategic Venture">
                <div className="space-y-6 max-h-[80vh] overflow-y-auto pr-2 custom-scrollbar">
                    
                    <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray mb-4">
                        <button onClick={() => setFormData({...formData, scope: 'PROJECT'})} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${formData.scope === 'PROJECT' ? 'bg-shellff-purple text-white' : 'text-shellff-neutral'}`}>Project Venture</button>
                        <button onClick={() => setFormData({...formData, scope: 'CREATOR'})} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${formData.scope === 'CREATOR' ? 'bg-green-600 text-white' : 'text-shellff-neutral'}`}>Legacy Key</button>
                    </div>

                    {formData.scope === 'CREATOR' && (
                         <div className="bg-green-500/10 border border-green-500/30 p-4 rounded-xl space-y-4">
                             <div className="flex gap-3">
                                 <Crown className="text-green-500 shrink-0 mt-1" size={24} />
                                 <div>
                                     <p className="text-white font-bold text-sm">Talent Equity</p>
                                     <p className="text-xs text-shellff-neutral leading-relaxed">
                                         You are tokenizing your career. Investors will earn a share of ALL your Shellff streaming revenue for a set term.
                                     </p>
                                 </div>
                             </div>
                             <div className="grid grid-cols-2 gap-4">
                                 <Input label="Income Share (%)" type="number" value={formData.legacyShare} onChange={e => setFormData({...formData, legacyShare: parseFloat(e.target.value)})} />
                                 <Input label="Term Limit (Years)" type="number" value={formData.legacyTerm} onChange={e => setFormData({...formData, legacyTerm: parseFloat(e.target.value)})} />
                             </div>
                         </div>
                    )}

                    <div className="space-y-4">
                        <Input label="Project Title" placeholder={formData.scope === 'CREATOR' ? "e.g. Creator Legacy Key" : "e.g. Neon Tokyo: The Short Film"} value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} />
                        
                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Venture Type</label>
                            <div className="flex gap-2">
                                {['ALBUM', 'SINGLE', 'MOVIE'].map(t => (
                                    <button 
                                        key={t}
                                        onClick={() => setFormData({...formData, type: t as any})}
                                        className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all ${formData.type === t ? 'bg-shellff-purple border-shellff-purple text-white shadow-glow-purple' : 'bg-shellff-dark border-shellff-gray text-shellff-neutral'}`}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>
                        </div>

                         <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Base Currency</label>
                                <select 
                                    className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-4 py-3 text-white focus:border-shellff-teal outline-none"
                                    value={formData.baseCurrency}
                                    onChange={e => setFormData({...formData, baseCurrency: e.target.value})}
                                >
                                    <option value="USD">USD (Global)</option>
                                    <option value="NGN">NGN (Nigeria)</option>
                                    <option value="GHS">GHS (Ghana)</option>
                                </select>
                            </div>
                            <Input label="Total Keys (Nodes)" type="number" value={formData.totalKeys} onChange={e => {
                                const keys = e.target.value;
                                const goal = parseFloat(formData.fundingGoal);
                                const price = (goal / parseInt(keys)).toFixed(2);
                                setFormData({...formData, totalKeys: keys, keyPrice: price});
                            }} />
                        </div>

                        <div className="grid grid-cols-1 gap-4">
                            <Input label={`Funding Goal (${formData.baseCurrency})`} type="number" value={formData.fundingGoal} onChange={e => {
                                const goal = e.target.value;
                                const keys = parseInt(formData.totalKeys);
                                const price = (parseFloat(goal) / keys).toFixed(2);
                                setFormData({...formData, fundingGoal: goal, keyPrice: price});
                            }} />
                        </div>

                        <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-center">
                            <p className="text-[10px] text-shellff-neutral uppercase mb-1">Calculated Key Price</p>
                            <p className="text-3xl font-display font-bold text-shellff-teal">{formData.keyPrice} {formData.baseCurrency}</p>
                        </div>

                        <UploadField label="Project Poster / Banner" accept="image/*" type="image" onChange={setCoverFile} />

                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Venture Thesis (Description)</label>
                            <textarea 
                                className="w-full bg-shellff-dark border border-shellff-gray rounded-xl p-3 text-white text-sm focus:border-shellff-purple outline-none h-32 resize-none"
                                placeholder="Explain why patrons should back this project..."
                                value={formData.description}
                                onChange={e => setFormData({...formData, description: e.target.value})}
                            />
                        </div>

                        {/* PITCH DECK UPLOAD */}
                        <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                             <div className="flex justify-between items-center mb-4">
                                 <div>
                                     <p className="text-sm font-bold text-white flex items-center gap-2"><FileText size={16}/> Pitch Deck Media</p>
                                     <p className="text-[10px] text-shellff-neutral">Upload teasers or demos to convince backers. (Max 5)</p>
                                 </div>
                             </div>

                             <div className="grid grid-cols-2 gap-4 mb-4">
                                 <UploadField label="Add Audio Demo" accept="audio/*" type="audio" onChange={(f) => handleAddSnippet(f, 'audio')} />
                                 <UploadField label="Add Video Teaser" accept="video/*" type="image" onChange={(f) => handleAddSnippet(f, 'video')} />
                             </div>

                             {pendingSnippets.length > 0 && (
                                 <div className="space-y-2">
                                     {pendingSnippets.map((s, idx) => (
                                         <div key={idx} className="flex justify-between items-center bg-shellff-surface p-2 rounded-lg border border-white/5">
                                             <div className="flex items-center gap-2 overflow-hidden">
                                                 {s.type === 'audio' ? <Music size={14} className="text-shellff-purple"/> : <Video size={14} className="text-shellff-teal"/>}
                                                 <span className="text-xs text-white truncate">{s.title}</span>
                                             </div>
                                             <button onClick={() => handleRemoveSnippet(idx)} className="text-red-500 hover:text-white p-1"><Trash2 size={14}/></button>
                                         </div>
                                     ))}
                                 </div>
                             )}
                             {isSubmitting && pendingSnippets.length > 0 && (
                                 <div className="mt-2">
                                     <p className="text-[10px] text-shellff-teal mb-1">Uploading Media... {snippetUploadProgress}%</p>
                                     <div className="h-1 bg-gray-700 rounded-full overflow-hidden">
                                         <div className="h-full bg-shellff-teal transition-all duration-300" style={{ width: `${snippetUploadProgress}%` }}></div>
                                     </div>
                                 </div>
                             )}
                        </div>
                    </div>

                    <div className="bg-yellow-500/10 border border-yellow-500/20 p-3 rounded-lg flex gap-3">
                        <Info size={18} className="text-yellow-500 shrink-0 mt-0.5" />
                        <p className="text-[10px] text-yellow-500/80 leading-relaxed uppercase font-bold">
                            Legal: All funds are held in Shellff Escrow until the goal is reached. If the goal is not met within 90 days, funds are returned to patrons.
                        </p>
                    </div>

                    <Button onClick={handlePropose} isLoading={isSubmitting} className="w-full h-14 uppercase font-bold tracking-widest">
                        Submit for Governance Review
                    </Button>
                </div>
            </Modal>
        </div>
    );
};
