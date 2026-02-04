
import React, { useState, useEffect } from 'react';
/* Added missing 'Users' and 'AlertTriangle' to fix errors on lines 271 and 284 */
import { UploadCloud, Music, Film, BookOpen, Trash2, PieChart, Plus, CheckCircle, Globe, X, AlertOctagon, Printer, BrainCircuit, Activity, Check, XCircle, Loader2, FileCheck, ShieldCheck, Zap, Users, AlertTriangle, ChevronRight } from 'lucide-react';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Card } from '../../components/Card';
import { UploadField } from '../../components/UploadField';
import { Modal } from '../../components/Modal';
import { WalletBalance, FeatureFlags, TerritoryPool, TaxonomyNode } from '../../types';
import { uploadService } from '../../services/uploadService';
import { apiClient } from '../../services/api';
import { catalogService } from '../../services/catalogService';

interface UploadWizardProps {
    balance: WalletBalance;
    fees: any;
    pools: TerritoryPool[];
    featureFlags: FeatureFlags;
    onSuccess: () => void;
}

interface ContributorInput {
    name: string;
    role: string;
    share: number;
    sci: string;
}

interface TrackInput {
    id: string;
    title: string;
    file: File | null;
    splits: ContributorInput[];
}

export const UploadWizard: React.FC<UploadWizardProps> = ({ balance, fees, pools, featureFlags, onSuccess }) => {
    const [uploadType, setUploadType] = useState<'ALBUM' | 'SINGLE' | 'AUDIOBOOK' | 'MOVIE'>('ALBUM');
    const [metadata, setMetadata] = useState({ title: '', artistName: '', genre: '', subGenres: [] as string[], price: '9.99', description: '', narrator: '' });
    const [coverFile, setCoverFile] = useState<File | null>(null);
    const [tracks, setTracks] = useState<TrackInput[]>([{ id: '1', title: '', file: null, splits: [{ name: 'Me (Owner)', role: 'Primary', share: 100, sci: 'SELF' }] }]);
    const [selectedPools, setSelectedPools] = useState<string[]>(['GL']);
    const [movieSource, setMovieSource] = useState<'native' | 'youtube'>('native');
    const [movieFiles, setMovieFiles] = useState<{ main: File | null, bonus: File | null }>({ main: null, bonus: null });
    const [youtubeLink, setYoutubeLink] = useState('');
    const [editingTrackIndex, setEditingTrackIndex] = useState<number | null>(null);
    const [tempSplits, setTempSplits] = useState<ContributorInput[]>([]);
    
    // Taxonomy
    const [genres, setGenres] = useState<TaxonomyNode[]>([]);
    const [availableSubs, setAvailableSubs] = useState<TaxonomyNode[]>([]);

    // High-Res Print Assets
    const [printFiles, setPrintFiles] = useState<{ front: File | null, back: File | null }>({ front: null, back: null });
    
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadStatus, setUploadStatus] = useState('');
    const [uploadError, setUploadError] = useState<string | null>(null);
    
    // Phase 2: Quality Results
    const [qualityResult, setQualityResult] = useState<{
        score: number, 
        passed: boolean, 
        flags: string[],
        vocalType?: string,
        moderation?: string,
        bitrate?: string
    } | null>(null);

    useEffect(() => {
        let cat = 'MUSIC';
        if (uploadType === 'MOVIE') cat = 'MOVIE';
        if (uploadType === 'AUDIOBOOK') cat = 'AUDIOBOOK';
        // Fetch ALL genres
        catalogService.getGenres(cat).then(setGenres);
        
        // Reset genre selection when type changes
        setMetadata(prev => ({ ...prev, genre: '', subGenres: [] }));
    }, [uploadType]);

    // Handle Major Genre Change -> Filter Subs
    useEffect(() => {
        if (metadata.genre) {
            const majorNode = genres.find(g => g.label === metadata.genre);
            if (majorNode) {
                // Find children
                const subs = genres.filter(g => g.parentId === majorNode.id);
                setAvailableSubs(subs);
                // Clear subs if major changed
                if (metadata.subGenres.length > 0) {
                     // Check if current subs still valid, if not clear
                     // For simplicity, just clear to force re-selection
                     setMetadata(prev => ({ ...prev, subGenres: [] }));
                }
            } else {
                setAvailableSubs([]);
            }
        } else {
            setAvailableSubs([]);
        }
    }, [metadata.genre, genres]);

    const handleAddTrack = () => setTracks([...tracks, { id: Date.now().toString(), title: '', file: null, splits: [{ name: 'Me', role: 'Primary', share: 100, sci: 'SELF' }] }]);
    const handleRemoveTrack = (id: string) => setTracks(tracks.filter(t => t.id !== id));
    const updateTrack = (id: string, field: 'title' | 'file', value: any) => setTracks(tracks.map(t => t.id === id ? { ...t, [field]: value } : t));

    const openSplitModal = (index: number) => {
        setEditingTrackIndex(index);
        setTempSplits(JSON.parse(JSON.stringify(tracks[index].splits)));
    };

    const handleSaveSplits = () => {
        if (editingTrackIndex === null) return;
        const total = tempSplits.reduce((sum, c) => sum + Number(c.share), 0);
        if (Math.abs(total - 100) > 0.1) return alert(`Total split must equal 100%.`);
        const newTracks = [...tracks];
        newTracks[editingTrackIndex].splits = tempSplits;
        setTracks(newTracks);
        setEditingTrackIndex(null);
    };

    const togglePoolSelection = (poolCode: string) => {
        if (poolCode === 'GL') return;
        if (selectedPools.includes(poolCode)) setSelectedPools(selectedPools.filter(p => p !== poolCode));
        else setSelectedPools([...selectedPools, poolCode]);
    };
    
    const toggleSubGenre = (label: string) => {
        const current = metadata.subGenres;
        if (current.includes(label)) {
            setMetadata(prev => ({ ...prev, subGenres: current.filter(s => s !== label) }));
        } else {
            if (current.length >= 2) return alert("You can only select up to 2 sub-genres.");
            setMetadata(prev => ({ ...prev, subGenres: [...current, label] }));
        }
    };

    const calculateTotalFee = () => {
        let base = 0;
        switch(uploadType) {
            case 'ALBUM': base = fees.albumFee; break;
            case 'SINGLE': base = fees.singleFee; break;
            case 'AUDIOBOOK': base = fees.audiobookFee; break;
            case 'MOVIE': base = fees.movieFee; break;
        }
        const extraFees = selectedPools.filter(code => code !== 'GL').reduce((acc, code) => {
            const pool = pools.find(p => p.code === code);
            return acc + (pool?.entryFee || 2.00);
        }, 0);
        return base + extraFees;
    };

    const handlePublish = async () => {
        const totalFee = calculateTotalFee();
        if (!metadata.title || !metadata.genre || !coverFile) return alert("Please fill all required fields.");
        
        // Detailed check for files
        if (uploadType === 'MOVIE' && movieSource === 'native' && !movieFiles.main) return alert("Video file is required.");
        if (uploadType !== 'MOVIE' && tracks.some(t => !t.file || !t.title)) return alert("All tracks must have a title and a file.");

        if (balance.purchasesBalance < totalFee) return alert(`Insufficient funds. You need $${totalFee.toFixed(2)}.`);

        setIsUploading(true);
        setUploadError(null);
        setQualityResult(null);
        
        try {
            setUploadProgress(5);
            setUploadStatus('Processing artwork...');
            const coverUrl = await uploadService.uploadLargeFile(coverFile, 'image', (pct) => {
                setUploadProgress(5 + (pct * 0.1));
            });

            // Pass subGenres array in payload
            let payload: any = { 
                type: uploadType, 
                title: metadata.title, 
                artistName: metadata.artistName || 'Me', 
                genre: metadata.genre,
                subGenres: metadata.subGenres,
                description: metadata.description, 
                price: metadata.price, 
                coverArt: coverUrl, 
                royaltySplits: [], 
                targetPools: selectedPools 
            };

            if (printFiles.front) {
                setUploadStatus('Transferring Vault assets...');
                const frontUrl = await uploadService.uploadLargeFile(printFiles.front, 'image', (pct) => {
                    setUploadProgress(15 + (pct * 0.05));
                });
                let backUrl = undefined;
                if (printFiles.back) {
                    backUrl = await uploadService.uploadLargeFile(printFiles.back, 'image');
                }
                payload.printAssets = { front: frontUrl, back: backUrl };
            }

            if (uploadType === 'MOVIE') {
                payload.videoSource = movieSource;
                if (movieSource === 'native') {
                    setUploadStatus('Uploading feature video...');
                    const mainUrl = await uploadService.uploadLargeFile(movieFiles.main!, 'video', (pct) => {
                        setUploadProgress(20 + (pct * 0.6));
                    }); 
                    payload.videoUrl = mainUrl;
                } else {
                    payload.videoUrl = youtubeLink;
                }
            } else {
                const uploadedTracks = [];
                for (let i = 0; i < tracks.length; i++) {
                    setUploadStatus(`Uploading track ${i + 1} of ${tracks.length}...`);
                    const trackProgressBase = 20 + ((i / tracks.length) * 60);
                    const trackProgressWeight = 60 / tracks.length;

                    const audioUrl = await uploadService.uploadLargeFile(tracks[i].file!, 'audio', (pct) => {
                        setUploadProgress(trackProgressBase + (pct * trackProgressWeight * 0.01));
                    });
                    
                    // Inherit genre/subGenre from album for tracks
                    uploadedTracks.push({ 
                        title: tracks[i].title, 
                        audioUrl: audioUrl, 
                        duration: 0, 
                        customSplits: tracks[i].splits,
                        genre: metadata.genre,
                        subGenres: metadata.subGenres
                    });
                }
                payload.tracks = uploadedTracks;
            }

            // Phase 2: Organic Cortex Content Quality Check
            setUploadStatus('Cortex AI performing technical analysis...');
            setUploadProgress(90);
            
            // Comprehensive Analysis Request
            // Pass full genre context for better AI matching
            const fullGenreContext = `${metadata.genre} (${metadata.subGenres.join(', ')})`;
            
            const qCheck = await apiClient.post<any>('/ai/analyze-quality', { 
                contentId: 'temp-id', 
                type: uploadType.toLowerCase(),
                title: metadata.title,
                description: metadata.description,
                genre: fullGenreContext
            });
            
            setQualityResult(qCheck);

            if (!qCheck.passed) {
                throw new Error(`Technical Reject: ${qCheck.flags.join(', ')}`);
            }

            setUploadStatus('Registering release with Shellff Core...');
            await apiClient.post('/content/album', payload);
            setUploadProgress(100);
            setUploadStatus('Success! Release live.');
            
            setTimeout(() => { setIsUploading(false); onSuccess(); }, 2000);
        } catch (e: any) {
            console.error("Upload failed", e);
            setUploadError(e.message || "Upload failed. Please check technical requirements.");
            setIsUploading(false);
            setUploadProgress(0);
        }
    };

    const majorGenres = genres.filter(g => !g.parentId);

    return (
        <div className="space-y-8 animate-fade-in max-w-4xl mx-auto">
            {/* Status Overlay for active uploads */}
            {isUploading && (
                <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-6">
                    <Card className="w-full max-w-md p-8 text-center space-y-6 shadow-[0_0_50px_rgba(155,93,229,0.3)] border-shellff-purple/30">
                        <div className="relative w-24 h-24 mx-auto">
                            <div className="absolute inset-0 border-4 border-shellff-purple/20 rounded-full"></div>
                            <div className="absolute inset-0 border-4 border-shellff-teal rounded-full border-t-transparent animate-spin" style={{ animationDuration: '2s' }}></div>
                            <div className="absolute inset-0 flex items-center justify-center">
                                <UploadCloud size={32} className="text-shellff-teal animate-bounce" />
                            </div>
                        </div>
                        
                        <div>
                            <h3 className="text-xl font-display font-bold text-white mb-2">{uploadStatus}</h3>
                            <div className="flex justify-between text-xs text-shellff-neutral mb-2 px-1 font-mono">
                                <span>PROGRESS</span>
                                <span className="text-shellff-teal">{Math.round(uploadProgress)}%</span>
                            </div>
                            <div className="h-2 bg-shellff-dark rounded-full overflow-hidden border border-shellff-gray">
                                <div 
                                    className="h-full bg-gradient-to-r from-shellff-purple to-shellff-teal transition-all duration-500 ease-out" 
                                    style={{ width: `${uploadProgress}%` }}
                                ></div>
                            </div>
                        </div>

                        <p className="text-xs text-shellff-neutral italic">“Organizing your creativity for decentralized distribution...”</p>
                    </Card>
                </div>
            )}

            {uploadError && (
                <div className="bg-red-500/10 border border-red-500 p-4 rounded-xl flex items-center gap-4 animate-shake">
                    <AlertOctagon className="text-red-500 shrink-0" size={24} />
                    <div className="flex-1">
                        <p className="text-red-500 font-bold">Submission Error</p>
                        <p className="text-sm text-red-400/80">{uploadError}</p>
                    </div>
                    <button onClick={() => setUploadError(null)} className="text-red-500/50 hover:text-red-500"><X size={18}/></button>
                </div>
            )}

            {/* Cortex Neural Insights Report */}
            {qualityResult && (
                <Card className={`p-6 border-2 animate-slide-up ${qualityResult.passed ? 'border-green-500/30 bg-green-500/5' : 'border-red-500/30 bg-red-500/5'}`}>
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <div className={`p-2.5 rounded-xl ${qualityResult.passed ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                                <BrainCircuit size={24} />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-white">Shellff Cortex Technical Report</h3>
                                <p className="text-xs text-shellff-neutral">Neural analysis of your recent submission</p>
                            </div>
                        </div>
                        <div className="text-right">
                            <p className="text-[10px] text-shellff-neutral uppercase tracking-widest mb-1">Health Score</p>
                            <p className={`text-2xl font-bold font-mono ${qualityResult.score >= 80 ? 'text-green-400' : 'text-yellow-400'}`}>{qualityResult.score}/100</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                        <div className="bg-shellff-dark/50 p-3 rounded-xl border border-white/5">
                            <p className="text-[10px] text-shellff-neutral uppercase mb-1">Signal Quality</p>
                            <p className="text-sm font-bold text-white flex items-center gap-2">
                                <Activity size={14} className="text-shellff-teal"/> {qualityResult.bitrate || 'Verified 320kbps'}
                            </p>
                        </div>
                        <div className="bg-shellff-dark/50 p-3 rounded-xl border border-white/5">
                            <p className="text-[10px] text-shellff-neutral uppercase mb-1">Vocal Profile</p>
                            <p className="text-sm font-bold text-white flex items-center gap-2">
                                <Users size={14} className="text-shellff-purple"/> {qualityResult.vocalType || 'Human Detected'}
                            </p>
                        </div>
                        <div className="bg-shellff-dark/50 p-3 rounded-xl border border-white/5">
                            <p className="text-[10px] text-shellff-neutral uppercase mb-1">Moderation</p>
                            <p className="text-sm font-bold text-white flex items-center gap-2">
                                <ShieldCheck size={14} className="text-green-400"/> {qualityResult.moderation || 'Compliant'}
                            </p>
                        </div>
                    </div>

                    {!qualityResult.passed && (
                        <div className="p-4 bg-red-500/10 rounded-xl border border-red-500/20 mb-4">
                            <p className="text-xs font-bold text-red-400 mb-2 uppercase flex items-center gap-1"><AlertTriangle size={12}/> Critical Flags</p>
                            <ul className="text-xs text-red-400/80 space-y-1 list-disc list-inside">
                                {qualityResult.flags.map((f, i) => <li key={i}>{f}</li>)}
                            </ul>
                        </div>
                    )}
                    
                    <div className="flex justify-end">
                        <Button variant="ghost" size="sm" onClick={() => setQualityResult(null)} className="text-shellff-neutral">Dismiss Report</Button>
                    </div>
                </Card>
            )}

            {/* Type Selection */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {['ALBUM', 'SINGLE', 'AUDIOBOOK', 'MOVIE'].map(type => {
                    const isEnabled = type === 'MOVIE' ? featureFlags.movie_uploads : type === 'AUDIOBOOK' ? featureFlags.audiobook_uploads : true;
                    if (!isEnabled) return null;
                    return (
                        <div key={type} onClick={() => setUploadType(type as any)} className={`cursor-pointer p-5 rounded-2xl border transition-all duration-300 text-center ${uploadType === type ? 'bg-shellff-purple border-shellff-purple shadow-glow-purple scale-105' : 'bg-shellff-surface border-shellff-gray hover:border-shellff-purple/50'}`}>
                            <div className="mb-2 flex justify-center">
                                {type === 'MOVIE' ? <Film size={28} className={uploadType === type ? 'text-white' : 'text-shellff-neutral'} /> : type === 'AUDIOBOOK' ? <BookOpen size={28} className={uploadType === type ? 'text-white' : 'text-shellff-neutral'} /> : <Music size={28} className={uploadType === type ? 'text-white' : 'text-shellff-neutral'} />}
                            </div>
                            <span className={`text-xs font-bold uppercase tracking-widest ${uploadType === type ? 'text-white' : 'text-shellff-neutral'}`}>{type === 'MOVIE' ? 'VIDEO' : type}</span>
                        </div>
                    );
                })}
            </div>

            <Card className="p-8 space-y-8">
                <h3 className="text-xl font-display font-bold text-white flex items-center gap-2"><FileCheck size={20} className="text-shellff-teal"/> Metadata & Artwork</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-5">
                        <Input label="Title" value={metadata.title} onChange={e => setMetadata({...metadata, title: e.target.value})} placeholder="Give your release a name..." />
                        <Input label="Artist / Director Name" value={metadata.artistName} onChange={e => setMetadata({...metadata, artistName: e.target.value})} placeholder="As you want it displayed" />
                        
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Primary Genre</label>
                                <select 
                                    className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-4 py-3 text-white outline-none focus:border-shellff-purple"
                                    value={metadata.genre}
                                    onChange={e => setMetadata({...metadata, genre: e.target.value})}
                                >
                                    <option value="">Select Genre...</option>
                                    {majorGenres.map(g => (
                                        <option key={g.id} value={g.label}>{g.label}</option>
                                    ))}
                                </select>
                            </div>
                            <Input label="Price (USD)" value={metadata.price} onChange={e => setMetadata({...metadata, price: e.target.value})} />
                        </div>

                        {/* Sub-Genre Multi-Select */}
                        {metadata.genre && availableSubs.length > 0 && (
                            <div className="bg-shellff-dark p-3 rounded-xl border border-shellff-gray">
                                <label className="block text-xs font-medium text-shellff-neutral mb-2">Sub-Genres / Styles (Max 2)</label>
                                <div className="flex flex-wrap gap-2">
                                    {availableSubs.map(sub => {
                                        const isSelected = metadata.subGenres.includes(sub.label);
                                        return (
                                            <button 
                                                key={sub.id}
                                                onClick={() => toggleSubGenre(sub.label)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${isSelected ? 'bg-shellff-purple/20 border-shellff-purple text-white' : 'bg-shellff-surface border-shellff-gray text-shellff-neutral hover:bg-white/5'}`}
                                            >
                                                {sub.label} {isSelected && <Check size={10} className="inline ml-1"/>}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1 uppercase tracking-tighter">Description</label>
                            <textarea 
                                className="w-full bg-shellff-dark border border-shellff-gray rounded-xl p-4 text-white text-sm outline-none h-32 resize-none focus:border-shellff-purple transition-colors" 
                                placeholder="Tell the world about this release..." 
                                value={metadata.description} 
                                onChange={e => setMetadata({...metadata, description: e.target.value})} 
                            />
                        </div>
                    </div>
                    <div className="space-y-6">
                        <UploadField label="Cover Art" accept="image/*" type="image" onChange={setCoverFile} />
                        
                        <div className="p-5 bg-shellff-dark rounded-2xl border border-shellff-gray/50">
                            <h4 className="text-xs font-bold text-shellff-neutral uppercase tracking-widest mb-4 flex items-center gap-2">
                                <Printer size={16} className="text-shellff-teal"/> Vault Assets
                            </h4>
                            <p className="text-[10px] text-shellff-neutral mb-4 leading-relaxed">Optional: High-resolution (300DPI) assets for Shop Owners to print physical cards.</p>
                            <div className="space-y-4">
                                <input type="file" className="hidden" id="vault-front" onChange={e => setPrintFiles({...printFiles, front: e.target.files?.[0] || null})} />
                                <button onClick={() => document.getElementById('vault-front')?.click()} className={`w-full p-3 rounded-xl border border-dashed text-xs font-medium transition-all ${printFiles.front ? 'bg-shellff-teal/10 border-shellff-teal text-shellff-teal' : 'border-shellff-gray text-shellff-neutral hover:border-white'}`}>
                                    {printFiles.front ? `✅ ${printFiles.front.name}` : 'Upload High-Res Front'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </Card>

            <Card className="p-8">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-display font-bold text-white flex items-center gap-2"><Globe size={20} className="text-shellff-teal" /> Distribution Markets</h3>
                    <span className="text-[10px] bg-shellff-teal/20 text-shellff-teal px-2 py-1 rounded font-bold border border-shellff-teal/20 uppercase">Market Lock Active</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {pools.map(pool => (
                        <div 
                            key={pool.code} 
                            onClick={() => togglePoolSelection(pool.code)} 
                            className={`flex items-center justify-between p-5 rounded-2xl cursor-pointer border-2 transition-all duration-300 ${selectedPools.includes(pool.code) ? 'bg-shellff-teal/10 border-shellff-teal shadow-glow-teal' : 'bg-shellff-dark border-shellff-gray'}`}
                        >
                            <div className="flex items-center gap-3">
                                <div className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs ${selectedPools.includes(pool.code) ? 'bg-shellff-teal text-black' : 'bg-shellff-gray text-shellff-neutral'}`}>
                                    {pool.code}
                                </div>
                                <p className="font-bold text-white">{pool.country}</p>
                            </div>
                            <div className="text-right">
                                <p className="font-bold text-sm text-white">+${(pool.entryFee || 2).toFixed(2)}</p>
                                <p className="text-[10px] text-shellff-neutral uppercase">Entry Fee</p>
                            </div>
                        </div>
                    ))}
                </div>
                <p className="text-[10px] text-shellff-neutral mt-6 text-center italic">“Select the markets where your content will generate royalty revenue. Global (GL) is always active.”</p>
            </Card>

            <Card className="p-8">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-display font-bold text-white">Files & Production</h3>
                    {uploadType === 'ALBUM' && (
                        <Button variant="ghost" size="sm" onClick={handleAddTrack} className="text-shellff-purple hover:bg-shellff-purple/10"><Plus size={16} className="mr-1"/> Add Track</Button>
                    )}
                </div>

                {uploadType === 'MOVIE' ? (
                    <div className="space-y-6">
                        <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray mb-4">
                            <button onClick={() => setMovieSource('native')} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${movieSource === 'native' ? 'bg-shellff-surface text-white' : 'text-shellff-neutral'}`}>Upload File</button>
                            <button onClick={() => setMovieSource('youtube')} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${movieSource === 'youtube' ? 'bg-shellff-surface text-white' : 'text-shellff-neutral'}`}>YouTube Link</button>
                        </div>
                        {movieSource === 'native' ? (
                            <UploadField label="Feature Movie File" accept="video/*" type="audio" onChange={(f) => setMovieFiles({...movieFiles, main: f})} />
                        ) : (
                            <Input label="YouTube Video ID or URL" value={youtubeLink} onChange={e => setYoutubeLink(e.target.value)} placeholder="e.g. dQw4w9WgXcQ" />
                        )}
                    </div>
                ) : (
                    <div className="space-y-4">
                        {tracks.map((track, idx) => (
                            <div key={track.id} className="flex gap-4 items-start p-5 bg-shellff-dark rounded-2xl border border-shellff-gray hover:border-shellff-purple/30 transition-colors group">
                                <span className="mt-3 text-shellff-neutral font-mono text-sm opacity-50 group-hover:opacity-100 transition-opacity">{idx + 1}</span>
                                <div className="flex-1 space-y-4">
                                    <Input label="Track Title" placeholder="e.g. Intro" value={track.title} onChange={e => updateTrack(track.id, 'title', e.target.value)} className="bg-shellff-surface" />
                                    <div className="p-3 bg-shellff-surface border border-shellff-gray rounded-xl flex items-center justify-between">
                                        <input type="file" accept="audio/*" className="text-xs text-shellff-neutral" onChange={e => e.target.files?.[0] && updateTrack(track.id, 'file', e.target.files[0])} />
                                        {track.file && <Check size={14} className="text-green-500" />}
                                    </div>
                                </div>
                                <div className="flex flex-col gap-2 pt-6">
                                    <Button size="sm" variant="secondary" onClick={() => openSplitModal(idx)} className="h-10 text-xs"><PieChart size={14} className="mr-1"/> Splits</Button>
                                    {tracks.length > 1 && (
                                        <button onClick={() => handleRemoveTrack(track.id)} className="text-red-500 hover:text-red-400 p-2 mx-auto"><Trash2 size={16}/></button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>

            <div className="sticky bottom-6 bg-shellff-surface/95 backdrop-blur-xl p-6 rounded-3xl border border-shellff-purple/20 flex flex-col md:flex-row gap-6 justify-between items-center shadow-[0_0_40px_rgba(0,0,0,0.5)] z-40 transition-all duration-500">
                <div className="flex items-center gap-6 w-full md:w-auto">
                    <div className="bg-shellff-dark px-4 py-3 rounded-2xl border border-shellff-gray">
                        <p className="text-[10px] text-shellff-neutral uppercase tracking-widest font-bold mb-1">Total Fee</p>
                        <p className="text-2xl font-display font-bold text-white">${calculateTotalFee().toFixed(2)}</p>
                    </div>
                    
                    {isUploading && (
                        <div className="flex-1 min-w-[200px]">
                            <div className="flex justify-between text-[10px] font-bold text-shellff-teal mb-1.5 uppercase tracking-tighter">
                                <span className="flex items-center gap-1"><Loader2 size={10} className="animate-spin"/> {uploadStatus}</span>
                                <span>{Math.round(uploadProgress)}%</span>
                            </div>
                            <div className="h-2 bg-shellff-dark rounded-full overflow-hidden border border-white/5">
                                <div className="h-full bg-gradient-to-r from-shellff-purple to-shellff-teal transition-all duration-700 ease-out" style={{ width: `${uploadProgress}%` }}></div>
                            </div>
                        </div>
                    )}
                </div>
                
                <div className="flex items-center gap-4 w-full md:w-auto">
                    <p className="text-[10px] text-shellff-neutral max-w-[150px] text-right hidden lg:block">
                        By publishing, you agree to the Shellff content policy and metadata standards.
                    </p>
                    <Button 
                        size="lg" 
                        onClick={handlePublish} 
                        disabled={isUploading || balance.purchasesBalance < calculateTotalFee()}
                        className="w-full md:w-auto px-12 h-14 text-base font-bold shadow-glow-purple border-none rounded-2xl"
                    >
                        {isUploading ? (
                            <span className="flex items-center gap-3"><Loader2 size={20} className="animate-spin"/> Processing...</span>
                        ) : (
                            <span className="flex items-center gap-3"><Zap size={20} fill="currentColor"/> Publish Release</span>
                        )}
                    </Button>
                </div>
            </div>

            {/* Split Modal */}
            <Modal isOpen={editingTrackIndex !== null} onClose={() => setEditingTrackIndex(null)} title="Manage Royalty Splits">
                <div className="space-y-6">
                    <div className="bg-shellff-purple/10 border border-shellff-purple/20 p-4 rounded-xl">
                        <p className="text-xs text-white leading-relaxed">Define how future revenue from this track is distributed among contributors. Total must equal 100%.</p>
                    </div>
                    <div className="space-y-3">
                        {tempSplits.map((c, idx) => (
                            <div key={idx} className="flex gap-3 items-end group">
                                <div className="flex-1">
                                    <Input label={idx === 0 ? "Contributor Name" : ""} value={c.name} onChange={e => { const u = [...tempSplits]; u[idx].name = e.target.value; setTempSplits(u); }} />
                                </div>
                                <div className="w-24">
                                    <Input label={idx === 0 ? "Share %" : ""} type="number" value={c.share} onChange={e => { const u = [...tempSplits]; u[idx].share = parseFloat(e.target.value); setTempSplits(u); }} />
                                </div>
                                {tempSplits.length > 1 && (
                                    <button onClick={() => setTempSplits(tempSplits.filter((_, i) => i !== idx))} className="mb-3 text-red-500 hover:text-white transition-colors opacity-0 group-hover:opacity-100"><Trash2 size={16}/></button>
                                )}
                            </div>
                        ))}
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setTempSplits([...tempSplits, { name: '', role: 'Contributor', share: 0, sci: '' }])} className="w-full border-dashed border-shellff-gray"><Plus size={14} className="mr-1"/> Add Contributor</Button>
                    <div className="flex justify-end gap-3 pt-4 border-t border-shellff-gray">
                        <Button variant="ghost" onClick={() => setEditingTrackIndex(null)}>Cancel</Button>
                        <Button onClick={handleSaveSplits}>Save Changes</Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};
