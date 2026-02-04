
import React, { useState, useEffect, useRef } from 'react';
import { Rocket, Target, DollarSign, Zap, UserPlus, ShieldAlert, MonitorSmartphone, Clock, CheckCircle, Search, MoreVertical, Edit3, Trash2, ToggleRight, ToggleLeft, Plus, FileText, BarChart3, Users, Link as LinkIcon, Percent, AlertCircle, Settings, UserCheck, Mic, Video, Music, Crown, Coins, Repeat, Info } from 'lucide-react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { UploadField } from '../../components/UploadField';
import { Venture, User, VentureStatus, FeatureFlags, Album, MediaSnippet, PresentationMedia } from '../../types';
import { apiClient } from '../../services/api';
import { adminService } from '../../services/adminService';
import { uploadService } from '../../services/uploadService';
import { MOCK_VENTURES } from '../../constants';
import { Tabs } from '../../components/Tabs';

interface AdminVenturesProps {
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminVentures: React.FC<AdminVenturesProps> = ({ onNotify }) => {
    const [activeTab, setActiveTab] = useState('projects');
    const [ventures, setVentures] = useState<Venture[]>(MOCK_VENTURES);
    const [users, setUsers] = useState<User[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [featureFlags, setFeatureFlags] = useState<Partial<FeatureFlags>>({});
    
    const isMounted = useRef(true);

    // Modals
    const [showInjectModal, setShowInjectModal] = useState<Venture | null>(null);
    const [showManualModal, setShowManualModal] = useState<Venture | null>(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showDetailsModal, setShowDetailsModal] = useState<Venture | null>(null);
    const [showLinkModal, setShowLinkModal] = useState<Venture | null>(null);
    
    // Create Form States
    const [isCreating, setIsCreating] = useState(false);
    const [coverFile, setCoverFile] = useState<File | null>(null);
    const [createForm, setCreateForm] = useState({
        title: '',
        type: 'ALBUM' as 'ALBUM' | 'SINGLE' | 'MOVIE',
        scope: 'PROJECT' as 'PROJECT' | 'CREATOR',
        fundingGoal: '5000',
        keyPrice: '10.00',
        totalKeys: '500',
        baseCurrency: 'USD',
        forceLocalCurrency: false,
        description: '',
        creatorSci: '',
        allowMultipleKeys: false,
        maxKeysPerUser: 1,
        // Legacy Config
        legacyShare: 10,
        legacyTerm: 5
    });

    // SCI Verification
    const [verifiedCreator, setVerifiedCreator] = useState<{name: string, avatar: string, id: string} | null>(null);
    const [isVerifyingSci, setIsVerifyingSci] = useState(false);

    // Pitch Deck State
    const [pendingSnippets, setPendingSnippets] = useState<{file: File, type: 'audio' | 'video', title: string}[]>([]);
    const [snippetUploadProgress, setSnippetUploadProgress] = useState(0);

    // Details Edit Form States
    const [isSavingDetails, setIsSavingDetails] = useState(false);
    const [detailsForm, setDetailsForm] = useState({
        title: '',
        description: '',
        roiProjection: '',
        targetDemographics: '',
        allowMultipleKeys: false,
        maxKeysPerUser: 1
    });

    // Linking States
    const [isLinking, setIsLinking] = useState(false);
    const [linkSearch, setLinkSearch] = useState('');
    const [linkResults, setLinkResults] = useState<Album[]>([]);
    const [selectedAlbumId, setSelectedAlbumId] = useState('');
    const [divertPercent, setDivertPercent] = useState(20);

    // Form States
    const [injectAmount, setInjectAmount] = useState('');
    const [injectSource, setInjectSource] = useState('External Streaming Royalties');
    const [userSearch, setUserSearch] = useState('');
    const [searchResults, setSearchResults] = useState<User[]>([]);
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    
    // Treasury Distribution
    const [showTreasuryDistribute, setShowTreasuryDistribute] = useState<{venture: Venture, currency: string, balance: number} | null>(null);

    useEffect(() => {
        isMounted.current = true;
        loadData();
        return () => { isMounted.current = false; };
    }, []);

    const loadData = async () => {
        setIsLoading(true);
        try {
            const [vList, uList, config] = await Promise.all([
                apiClient.get<Venture[]>('/market/ventures').catch(() => MOCK_VENTURES),
                apiClient.get<User[]>('/admin/users').catch(() => []),
                adminService.getSystemConfig()
            ]);
            
            if (isMounted.current) {
                const combined = Array.isArray(vList) && vList.length > 0 ? vList : MOCK_VENTURES;
                setVentures(combined);
                setUsers(Array.isArray(uList) ? uList : []);
                if (config?.featureFlags) setFeatureFlags(config.featureFlags);
            }
        } catch (e) {
            if (isMounted.current) {
                onNotify('error', 'Failed to sync with Venture Ledger - Using Offline Data');
                setVentures(MOCK_VENTURES);
            }
        } finally {
            if (isMounted.current) setIsLoading(false);
        }
    };

    const handleVerifySci = async () => {
        if (!createForm.creatorSci) return;
        setIsVerifyingSci(true);
        try {
            const user = await apiClient.get<User>(`/users/lookup/sci/${createForm.creatorSci}`);
            setVerifiedCreator(user);
        } catch (e) {
            setVerifiedCreator(null);
            onNotify('error', 'Creator not found with this SCI.');
        } finally {
            setIsVerifyingSci(false);
        }
    };

    const handleAddSnippet = (file: File | null, type: 'audio' | 'video') => {
        if (!file) return;
        const title = prompt("Enter a title for this snippet:", file.name);
        if (!title) return;
        setPendingSnippets([...pendingSnippets, { file, type, title }]);
    };

    const handleRemoveSnippet = (index: number) => {
        setPendingSnippets(pendingSnippets.filter((_, i) => i !== index));
    };

    const handleCreateSystemVenture = async () => {
        if (!createForm.title || !createForm.creatorSci || !coverFile || !verifiedCreator) return alert("Fill all fields and verify creator.");
        setIsCreating(true);
        setSnippetUploadProgress(0);

        try {
            const coverUrl = await uploadService.uploadLargeFile(coverFile, 'image');

             // Upload Snippets
            const uploadedAudio: MediaSnippet[] = [];
            const uploadedVideo: MediaSnippet[] = [];

            for (let i = 0; i < pendingSnippets.length; i++) {
                const s = pendingSnippets[i];
                const url = await uploadService.uploadLargeFile(s.file, s.type, (pct) => {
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
            
            const incomeConfig = createForm.scope === 'CREATOR' ? {
                classA: { enabled: true, share: createForm.legacyShare },
                classB: { enabled: true, share: 15 },
                classC: { enabled: true, share: 20 }
            } : undefined;

            await apiClient.post('/market/admin/ventures/create', {
                ...createForm,
                creatorId: createForm.creatorSci, // Send SCI
                fundingGoal: parseFloat(createForm.fundingGoal),
                keyPrice: parseFloat(createForm.keyPrice),
                totalKeys: parseInt(createForm.totalKeys),
                coverArt: coverUrl,
                presentationMedia,
                incomeConfig
            });
            onNotify('success', 'System project published to funding.');
            setShowCreateModal(false);
            setPendingSnippets([]);
            setVerifiedCreator(null);
            setCreateForm({ ...createForm, creatorSci: '' });
            loadData();
        } catch (e) { onNotify('error', 'Publishing failed.'); }
        finally { setIsCreating(false); setSnippetUploadProgress(0); }
    };

    const handleUpdateStatus = async (id: string, status: VentureStatus) => {
        try {
            await apiClient.put(`/admin/ventures/status/${id}`, { status });
            onNotify('success', `Venture moved to ${status}`);
            loadData();
        } catch (e) { 
            setVentures(prev => prev.map(v => v.id === id ? { ...v, status } : v));
            onNotify('success', `Simulated transition to ${status}`);
        }
    };

    const handleLinkContent = async () => {
        if (!showLinkModal || !selectedAlbumId) return;
        setIsLinking(true);
        try {
            await apiClient.put(`/market/admin/ventures/${showLinkModal.id}/link`, {
                contentId: selectedAlbumId,
                divertPercent: divertPercent
            });
            onNotify('success', 'Automated revenue pipe established.');
            setShowLinkModal(null);
            loadData();
        } catch (e) { onNotify('error', 'Linking failed.'); }
        finally { setIsLinking(false); }
    };

    const handleSearchContent = async (q: string) => {
        setLinkSearch(q);
        if (q.length > 2) {
            const res = await apiClient.get<any>(`/catalog/search?q=${encodeURIComponent(q)}`);
            setLinkResults(res.albums || []);
        }
    };

    const handleOpenDetails = (v: Venture) => {
        setDetailsForm({
            title: v.title,
            description: v.description,
            roiProjection: v.roiProjection || '',
            targetDemographics: v.targetDemographics || '',
            allowMultipleKeys: v.allowMultipleKeys || false,
            maxKeysPerUser: v.maxKeysPerUser || 1
        });
        setShowDetailsModal(v);
    };

    const handleSaveDetails = async () => {
        if (!showDetailsModal) return;
        setIsSavingDetails(true);
        try {
            await apiClient.put(`/market/admin/ventures/${showDetailsModal.id}/details`, detailsForm);
            onNotify('success', 'Venture transparency details updated.');
            setShowDetailsModal(null);
            loadData();
        } catch (e) {
            onNotify('error', 'Failed to update details.');
        } finally {
            setIsSavingDetails(false);
        }
    };

    const handleInject = async () => {
        if (!showInjectModal || !injectAmount) return;
        setIsProcessing(true);
        try {
            await apiClient.post('/market/admin/ventures/inject', { 
                ventureId: showInjectModal.id, 
                amount: parseFloat(injectAmount),
                source: injectSource
            });
            onNotify('success', 'Yield distributed to node holders');
            setShowInjectModal(null);
            setInjectAmount('');
            loadData();
        } catch (e) { onNotify('error', 'Injection failed.'); }
        finally { setIsProcessing(false); }
    };

    const handleDistributeTreasury = async () => {
        if (!showTreasuryDistribute) return;
        setIsProcessing(true);
        try {
            const res = await apiClient.post<any>(`/market/admin/ventures/${showTreasuryDistribute.venture.id}/treasury/distribute`, {
                currency: showTreasuryDistribute.currency
            });
            onNotify('success', `Swept and Distributed: ${res.distributed.toFixed(2)} ${res.baseCurrency}`);
            setShowTreasuryDistribute(null);
            loadData();
        } catch (e) {
            onNotify('error', 'Distribution failed.');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleManualAdd = async () => {
        if (!showManualModal || !selectedUser) return;
        setIsProcessing(true);
        try {
            await apiClient.post('/market/admin/ventures/manual-add', { 
                ventureId: showManualModal.id, 
                userId: selectedUser.id 
            });
            onNotify('success', `Node assigned to ${selectedUser.name}`);
            setShowManualModal(null);
            setSelectedUser(null);
            setUserSearch('');
            loadData();
        } catch (e: any) { onNotify('error', 'Manual assignment failed.'); }
        finally { setIsProcessing(false); }
    };

    const handleUserSearch = (q: string) => {
        setUserSearch(q);
        if (q.length > 2) {
            const results = users.filter(u => 
                (u.name || '').toLowerCase().includes(q.toLowerCase()) || 
                (u.email || '').toLowerCase().includes(q.toLowerCase())
            );
            setSearchResults(results);
        } else setSearchResults([]);
    };

    const handleToggleVentureTab = async () => {
        const newValue = !featureFlags.creator_ventures;
        try {
            await adminService.updateSystemConfig({ 
                featureFlags: { ...featureFlags, creator_ventures: newValue } 
            });
            setFeatureFlags(prev => ({ ...prev, creator_ventures: newValue }));
            onNotify('success', `Creator Venture Access ${newValue ? 'Enabled' : 'Disabled'}`);
        } catch (e) { onNotify('error', 'Failed to update governance.'); }
    };

    const legacyVentures = ventures.filter(v => (v as any).scope === 'CREATOR');
    const projectVentures = ventures.filter(v => (v as any).scope !== 'CREATOR');

    return (
        <div className="space-y-6 animate-fade-in pb-20">
            {/* Governance Controls */}
            <Card className="p-4 bg-shellff-dark border-shellff-purple/30 flex flex-col md:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-4">
                    <div className="p-2 bg-shellff-purple/20 text-shellff-purple rounded-lg"><Rocket size={20}/></div>
                    <div>
                        <p className="text-white font-bold text-sm">Venture Governance</p>
                        <p className="text-xs text-shellff-neutral">Control creator permissions and official projects.</p>
                    </div>
                </div>
                <div className="flex gap-4 items-center w-full md:w-auto">
                    <div className="flex items-center justify-between md:justify-start gap-2 pr-0 md:pr-4 md:border-r border-white/10 w-full md:w-auto">
                        <span className="text-[10px] font-bold text-shellff-neutral uppercase tracking-widest">Creator Studio Tab</span>
                        <button onClick={handleToggleVentureTab} className="transition-colors">
                            {featureFlags.creator_ventures ? <ToggleRight size={32} className="text-shellff-purple"/> : <ToggleLeft size={32} className="text-shellff-neutral"/>}
                        </button>
                    </div>
                    <Button size="sm" onClick={() => setShowCreateModal(true)} className="shadow-glow-purple w-full md:w-auto">
                        <Plus size={16} className="mr-1"/> Initialize System Venture
                    </Button>
                </div>
            </Card>
            
            <Tabs 
                activeTab={activeTab} 
                onChange={setActiveTab}
                tabs={[
                    { id: 'projects', label: 'Project Ventures' },
                    { id: 'treasury', label: 'Treasury Management (Legacy Keys)' }
                ]}
            />

            {/* PROJECT VENTURES VIEW */}
            {activeTab === 'projects' && (
                <>
                {/* Ledger Overview */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <Card className="p-6 border-l-4 border-l-shellff-purple">
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Escrow Balance (Raise)</p>
                        <p className="text-3xl font-display font-bold text-white">
                            ${projectVentures.reduce((s, v) => s + (v.keysSold * v.keyPrice), 0).toLocaleString()}
                        </p>
                    </Card>
                    <Card className="p-6 border-l-4 border-l-green-500">
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Yield Distributed</p>
                        <p className="text-3xl font-display font-bold text-white">
                            ${projectVentures.reduce((s, v) => s + (v.totalYieldInjected || 0), 0).toLocaleString()}
                        </p>
                    </Card>
                    <Card className="p-6 border-l-4 border-l-shellff-teal">
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Active Nodes</p>
                        <p className="text-3xl font-display font-bold text-white">
                            {projectVentures.reduce((s, v) => s + v.keysSold, 0).toLocaleString()}
                        </p>
                    </Card>
                </div>

                {/* Project Queue Section */}
                <section>
                    <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2 px-1">
                        <Target size={20} className="text-shellff-purple"/> Project Vetting Queue
                    </h3>
                    
                    {/* Desktop View Table */}
                    <div className="hidden lg:block bg-shellff-surface rounded-2xl border border-shellff-gray overflow-hidden">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-shellff-dark text-shellff-neutral uppercase text-[10px] font-bold tracking-widest">
                                <tr>
                                    <th className="p-4">Project</th>
                                    <th className="p-4">Automation</th>
                                    <th className="p-4">Lifecycle</th>
                                    <th className="p-4">Yield/Node</th>
                                    <th className="p-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-shellff-gray/30">
                                {projectVentures.map(v => (
                                    <tr key={v.id} className="hover:bg-white/5 transition-colors">
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                <img src={v.coverArt} className="w-10 h-10 rounded object-cover" />
                                                <div>
                                                    <p className="font-bold text-white">{v.title}</p>
                                                    <div className="flex items-center gap-2">
                                                        <p className="text-[10px] text-shellff-neutral uppercase">{v.type} • by {v.creatorName}</p>
                                                        {v.allowMultipleKeys && <span className="text-[8px] bg-shellff-teal/20 text-shellff-teal px-1.5 py-0.5 rounded font-bold uppercase border border-shellff-teal/30">Multi-Unit</span>}
                                                        {v.forceLocalCurrency && <span className="text-[8px] bg-red-500/20 text-red-500 px-1.5 py-0.5 rounded font-bold uppercase border border-red-500/30">{v.baseCurrency} Only</span>}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            {v.contentId ? (
                                                <div className="flex items-center gap-2 text-shellff-teal">
                                                    <LinkIcon size={12}/>
                                                    <span className="text-[10px] font-bold uppercase">{v.yieldDivertPercent}% Share Active</span>
                                                </div>
                                            ) : (
                                                <button onClick={() => setShowLinkModal(v)} className="text-[10px] text-shellff-neutral hover:text-white border border-dashed border-shellff-gray px-2 py-1 rounded">
                                                    Unlinked
                                                </button>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            <select 
                                                className="bg-shellff-dark border border-shellff-gray text-[10px] font-bold rounded px-2 py-1 text-white uppercase outline-none focus:border-shellff-purple"
                                                value={v.status}
                                                onChange={(e) => handleUpdateStatus(v.id, e.target.value as VentureStatus)}
                                            >
                                                <option value="PROPOSED">Proposed</option>
                                                <option value="FUNDING">Funding</option>
                                                <option value="ACTIVE">Active</option>
                                                <option value="PUBLISHED">Published</option>
                                                <option value="SETTLED">Settled</option>
                                                <option value="CANCELLED">Cancelled</option>
                                            </select>
                                        </td>
                                        <td className="p-4 font-mono font-bold text-shellff-teal">
                                            ${(v.currentYieldPerKey || 0).toFixed(4)}
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button size="sm" variant="secondary" className="px-2" onClick={() => setShowLinkModal(v)} title="Revenue Pipe"><LinkIcon size={14}/></Button>
                                                <Button size="sm" variant="secondary" className="px-2" onClick={() => handleOpenDetails(v)} title="Enhance Transparency"><FileText size={14}/></Button>
                                                <Button size="sm" variant="secondary" className="px-2" onClick={() => setShowManualModal(v)} title="Add manual node"><UserPlus size={14}/></Button>
                                                <Button size="sm" variant="primary" className="px-2" onClick={() => setShowInjectModal(v)} title="Inject External Revenue"><DollarSign size={14}/></Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
                </>
            )}

            {/* TREASURY MANAGEMENT VIEW */}
            {activeTab === 'treasury' && (
                <div className="space-y-6">
                    <Card className="p-6 border-l-4 border-l-green-500 bg-gradient-to-r from-shellff-surface to-green-900/10">
                        <div className="flex items-center gap-4 mb-2">
                            <div className="p-3 bg-green-500/20 text-green-500 rounded-xl">
                                <Crown size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-white">Legacy Treasury</h3>
                                <p className="text-sm text-shellff-neutral">Managing {legacyVentures.length} Creator Legacy Ventures. Funds accumulate here from pro-rata splits.</p>
                            </div>
                        </div>
                    </Card>

                    <div className="grid grid-cols-1 gap-4">
                        {legacyVentures.map(v => (
                            <Card key={v.id} className="p-4 border-shellff-gray">
                                <div className="flex justify-between items-center mb-4">
                                    <div className="flex items-center gap-3">
                                        <img src={v.coverArt} className="w-12 h-12 rounded-full border border-shellff-gray" />
                                        <div>
                                            <h4 className="font-bold text-white">{v.title}</h4>
                                            <p className="text-xs text-shellff-neutral">{v.creatorName} • Legacy Key</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] text-shellff-neutral uppercase">Total Backers</p>
                                        <p className="font-bold text-white">{v.keysSold}</p>
                                    </div>
                                </div>
                                
                                <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                                    <p className="text-xs text-shellff-neutral uppercase font-bold mb-3">Holding Balances (Pending Sweep)</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                                        {/* Global USD Balance */}
                                        <div className="flex items-center justify-between p-2 bg-white/5 rounded-lg">
                                            <span className="text-sm text-white">USD</span>
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono font-bold text-green-400">${((v as any).wallet?.fiat || 0).toFixed(2)}</span>
                                                <button 
                                                    className="text-[10px] bg-green-600 text-white px-2 py-0.5 rounded"
                                                    disabled={(v as any).wallet?.fiat <= 0}
                                                    onClick={() => setShowTreasuryDistribute({ venture: v, currency: 'USD', balance: (v as any).wallet?.fiat })}
                                                >
                                                    Sweep
                                                </button>
                                            </div>
                                        </div>
                                        
                                        {/* Local Balances */}
                                        {Object.entries((v as any).wallet?.localBalances || {}).map(([curr, bal]: [string, any]) => (
                                            <div key={curr} className="flex items-center justify-between p-2 bg-white/5 rounded-lg">
                                                <span className="text-sm text-white">{curr}</span>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono font-bold text-shellff-teal">{(bal.available || 0).toLocaleString()}</span>
                                                    <button 
                                                        className="text-[10px] bg-shellff-teal text-black px-2 py-0.5 rounded font-bold"
                                                        disabled={bal.available <= 0}
                                                        onClick={() => setShowTreasuryDistribute({ venture: v, currency: curr, balance: bal.available })}
                                                    >
                                                        Sweep
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                        
                                        {/* Inject Manual */}
                                        <Button size="sm" variant="secondary" className="w-full text-xs" onClick={() => setShowInjectModal(v)}>
                                            <DollarSign size={12} className="mr-1"/> Inject External
                                        </Button>
                                    </div>
                                </div>
                            </Card>
                        ))}
                        {legacyVentures.length === 0 && (
                            <div className="p-10 text-center text-shellff-neutral border border-dashed border-shellff-gray rounded-xl">
                                No Legacy Ventures active. Create one to see treasury controls.
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Initialize System Venture Modal */}
            <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Initialize Venture">
                <div className="space-y-6 max-h-[80vh] overflow-y-auto pr-2 custom-scrollbar">
                    
                    <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray mb-4">
                        <button onClick={() => setCreateForm({...createForm, scope: 'PROJECT'})} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${createForm.scope === 'PROJECT' ? 'bg-shellff-purple text-white' : 'text-shellff-neutral'}`}>Project Venture</button>
                        <button onClick={() => setCreateForm({...createForm, scope: 'CREATOR'})} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${createForm.scope === 'CREATOR' ? 'bg-green-600 text-white' : 'text-shellff-neutral'}`}>Legacy Key (Creator)</button>
                    </div>

                    <div className="space-y-4">
                        <Input label={createForm.scope === 'CREATOR' ? "Creator Name (Label)" : "Project Title"} value={createForm.title} onChange={e => setCreateForm({...createForm, title: e.target.value})} />
                        
                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Creator Origin (SCI ID)</label>
                            <div className="flex gap-2">
                                <Input 
                                    placeholder="Enter Creator SCI (e.g. SCI-88291)" 
                                    value={createForm.creatorSci} 
                                    onChange={e => setCreateForm({...createForm, creatorSci: e.target.value.toUpperCase()})} 
                                    className="flex-1"
                                />
                                <Button onClick={handleVerifySci} isLoading={isVerifyingSci} disabled={!createForm.creatorSci}>Verify</Button>
                            </div>
                            {verifiedCreator && (
                                <div className="mt-2 p-2 bg-green-500/10 border border-green-500/30 rounded-lg flex items-center gap-3">
                                    <img src={verifiedCreator.avatar} className="w-8 h-8 rounded-full"/>
                                    <div className="text-xs">
                                        <p className="text-green-500 font-bold flex items-center gap-1"><UserCheck size={12}/> Confirmed: {verifiedCreator.name}</p>
                                        <p className="text-shellff-neutral">{verifiedCreator.id}</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {createForm.scope === 'CREATOR' && (
                             <div className="bg-green-500/10 border border-green-500/30 p-4 rounded-xl space-y-4">
                                 <h4 className="text-sm font-bold text-white flex items-center gap-2"><Crown size={14}/> Legacy Terms</h4>
                                 <div className="grid grid-cols-2 gap-4">
                                     <Input label="Income Share (%)" type="number" value={createForm.legacyShare} onChange={e => setCreateForm({...createForm, legacyShare: parseFloat(e.target.value)})} />
                                     <Input label="Term Limit (Years)" type="number" value={createForm.legacyTerm} onChange={e => setCreateForm({...createForm, legacyTerm: parseFloat(e.target.value)})} />
                                 </div>
                                 <p className="text-[10px] text-green-400">Share applies to Class A (Internal Digital) revenue automatically.</p>
                             </div>
                        )}

                         <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Base Currency</label>
                                <select 
                                    className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-4 py-3 text-white focus:border-shellff-teal outline-none"
                                    value={createForm.baseCurrency}
                                    onChange={e => setCreateForm({...createForm, baseCurrency: e.target.value})}
                                >
                                    <option value="USD">USD (Global)</option>
                                    <option value="NGN">NGN (Nigeria)</option>
                                    <option value="GHS">GHS (Ghana)</option>
                                </select>
                            </div>
                            <Input label="Total Keys" type="number" value={createForm.totalKeys} onChange={e => {
                                const keys = e.target.value;
                                const goal = parseFloat(createForm.fundingGoal);
                                const price = (goal / parseInt(keys)).toFixed(2);
                                setCreateForm({...createForm, totalKeys: keys, keyPrice: price});
                            }} />
                        </div>

                        <div className="grid grid-cols-1 gap-4">
                            <Input label={`Funding Goal (${createForm.baseCurrency})`} type="number" value={createForm.fundingGoal} onChange={e => {
                                const goal = e.target.value;
                                const keys = parseInt(createForm.totalKeys);
                                const price = (parseFloat(goal) / keys).toFixed(2);
                                setCreateForm({...createForm, fundingGoal: goal, keyPrice: price});
                            }} />
                        </div>

                        <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-center">
                            <p className="text-[10px] text-shellff-neutral uppercase mb-1">Calculated Key Price</p>
                            <p className="text-3xl font-display font-bold text-shellff-teal">{createForm.keyPrice} {createForm.baseCurrency}</p>
                        </div>

                        <UploadField label="Project Poster / Banner" accept="image/*" type="image" onChange={setCoverFile} />

                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Venture Thesis (Description)</label>
                            <textarea 
                                className="w-full bg-shellff-dark border border-shellff-gray rounded-xl p-3 text-white text-sm focus:border-shellff-purple outline-none h-32 resize-none"
                                placeholder="Explain why patrons should back this project..."
                                value={createForm.description}
                                onChange={e => setCreateForm({...createForm, description: e.target.value})}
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
                             {isCreating && pendingSnippets.length > 0 && (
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

                    <Button onClick={handleCreateSystemVenture} isLoading={isCreating} className="w-full h-14 uppercase font-bold tracking-widest rounded-xl">
                        Publish {createForm.scope === 'CREATOR' ? 'Legacy Venture' : 'Project Venture'}
                    </Button>
                </div>
            </Modal>

            {/* Treasury Distribute Modal */}
            <Modal isOpen={!!showTreasuryDistribute} onClose={() => setShowTreasuryDistribute(null)} title="Distribute Treasury">
                {showTreasuryDistribute && (
                    <div className="space-y-6">
                        <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-center">
                            <p className="text-xs text-shellff-neutral uppercase">Available to Sweep</p>
                            <p className="text-3xl font-bold text-white">{showTreasuryDistribute.balance.toLocaleString()} <span className="text-sm text-shellff-teal">{showTreasuryDistribute.currency}</span></p>
                        </div>

                        <div className="bg-blue-500/10 border border-blue-500 p-4 rounded-xl flex items-center gap-3">
                            <Repeat size={24} className="text-blue-400 shrink-0"/>
                            <div>
                                <p className="text-white font-bold text-sm">Bridge Protocol</p>
                                <p className="text-xs text-shellff-neutral">Funds will be converted to {showTreasuryDistribute.venture.baseCurrency} (if needed) and distributed to {showTreasuryDistribute.venture.keysSold} key holders.</p>
                            </div>
                        </div>
                        
                        <Button onClick={handleDistributeTreasury} isLoading={isProcessing} className="w-full h-12">
                            Confirm Sweep & Distribute
                        </Button>
                    </div>
                )}
            </Modal>

            {/* Existing Inject Modal */}
            <Modal isOpen={!!showInjectModal} onClose={() => setShowInjectModal(null)} title={`Inject Revenue: ${showInjectModal?.title}`}>
                <div className="space-y-4">
                    <Input label="Source Description" value={injectSource} onChange={e => setInjectSource(e.target.value)} />
                    <Input label={`Amount (${showInjectModal?.baseCurrency})`} type="number" value={injectAmount} onChange={e => setInjectAmount(e.target.value)} autoFocus />
                    <Button onClick={handleInject} isLoading={isProcessing} className="w-full">Distribute to Holders</Button>
                </div>
            </Modal>
        </div>
    );
};
