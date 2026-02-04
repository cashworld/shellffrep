
import React, { useState } from 'react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { ShieldAlert, Megaphone, Play, Music, CheckCircle, Type, Trash2, Edit3, Save } from 'lucide-react';
import { Album, Campaign, FeatureFlags, Track, LyricLine } from '../../types';
import { adminService } from '../../services/adminService';
import { apiClient } from '../../services/api';

interface AdminModerationProps {
    pendingAlbums: Album[];
    pendingAds: Campaign[];
    featureFlags: FeatureFlags;
    onRefresh: () => void;
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminModeration: React.FC<AdminModerationProps> = ({ pendingAlbums = [], pendingAds = [], featureFlags, onRefresh, onNotify }) => {
    // Ensure arrays even if props are undefined
    const safeAlbums = Array.isArray(pendingAlbums) ? pendingAlbums : [];
    const safeAds = Array.isArray(pendingAds) ? pendingAds : [];
    
    const [contentSearchQuery, setContentSearchQuery] = useState('');
    const [contentSearchResults, setContentSearchResults] = useState<Album[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [showTakedown, setShowTakedown] = useState<Album | null>(null);
    const [takedownReason, setTakedownReason] = useState('');
    const [processing, setProcessing] = useState<Record<string, boolean>>({});

    // Lyrics Edit State
    const [editingLyrics, setEditingLyrics] = useState<{ track: Track, text: string } | null>(null);
    const [isSavingLyrics, setIsSavingLyrics] = useState(false);

    const handleApproveAlbum = async (id: string) => {
        if (processing[id]) return;
        setProcessing(prev => ({...prev, [id]: true}));
        try {
            await adminService.approveAlbum(id);
            onNotify('success', 'Album approved.');
            onRefresh();
        } catch (e) { onNotify('error', 'Approval failed.'); }
        finally { setProcessing(prev => ({...prev, [id]: false})); }
    };

    const handleRejectAlbum = async (id: string) => {
        const reason = prompt("Rejection Reason:");
        if (!reason) return;
        if (processing[id]) return;
        setProcessing(prev => ({...prev, [id]: true}));
        try {
            await adminService.rejectAlbum(id, reason);
            onNotify('success', 'Album rejected.');
            onRefresh();
        } catch (e) { onNotify('error', 'Rejection failed.'); }
        finally { setProcessing(prev => ({...prev, [id]: false})); }
    };

    const handleReviewAd = async (id: string, status: 'active' | 'rejected') => {
        setProcessing(prev => ({...prev, [id]: true}));
        try {
            await adminService.reviewAd(id, status);
            onNotify('success', `Campaign ${status}.`);
            onRefresh();
        } catch (e) { onNotify('error', 'Review failed.'); }
        finally { setProcessing(prev => ({...prev, [id]: false})); }
    };

    const handleSearchContent = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!contentSearchQuery) return;
        setIsSearching(true);
        try {
            const res = await adminService.searchLiveContent(contentSearchQuery);
            setContentSearchResults(res);
        } finally { setIsSearching(false); }
    };

    const handleTakedown = async () => {
        if (!showTakedown || !takedownReason) return;
        try {
            await adminService.takedownContent(showTakedown.id, takedownReason);
            onNotify('success', 'Content taken down.');
            setShowTakedown(null);
            setTakedownReason('');
            setContentSearchResults(prev => prev.filter(a => a.id !== showTakedown.id));
        } catch (e) { onNotify('error', 'Takedown failed.'); }
    };

    const handleEditLyrics = (track: Track) => {
        const lyricText = track.lyrics ? track.lyrics.map(l => `[${l.time}] ${l.text}`).join('\n') : '';
        setEditingLyrics({ track, text: lyricText });
    };

    const handleSaveLyrics = async () => {
        if (!editingLyrics) return;
        setIsSavingLyrics(true);
        try {
            // Simple parser for [time] text format
            const lines = editingLyrics.text.split('\n').map(line => {
                const match = line.match(/\[(\d+\.?\d*)\]\s*(.*)/);
                if (match) return { time: parseFloat(match[1]), text: match[2].trim() };
                return null;
            }).filter(Boolean);

            await apiClient.put(`/content/lyrics/${editingLyrics.track.id}`, { lyrics: lines });
            onNotify('success', 'Lyrics updated and correction saved to Cortex.');
            setEditingLyrics(null);
            onRefresh();
        } catch (e) { onNotify('error', 'Save failed.'); }
        finally { setIsSavingLyrics(false); }
    };

    return (
        <div className="space-y-8 pb-20">
            <Card className="p-6 border-red-900/30">
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><ShieldAlert size={18} className="text-red-500"/> Live Content Management</h3>
                <form onSubmit={handleSearchContent} className="flex gap-4 mb-4">
                    <Input placeholder="Search active albums by Title, Artist, or PCID..." value={contentSearchQuery} onChange={e => setContentSearchQuery(e.target.value)} className="flex-1" />
                    <Button type="submit" variant="secondary" isLoading={isSearching}>Search</Button>
                </form>
                
                {contentSearchResults.length > 0 && (
                    <div className="space-y-4 max-h-[500px] overflow-y-auto custom-scrollbar bg-black/20 p-4 rounded-xl border border-shellff-gray/30">
                        {contentSearchResults.map(album => (
                            <div key={album.id} className="flex flex-col gap-3 p-3 bg-shellff-surface rounded-lg border border-shellff-gray">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <img src={album.coverArt} className="w-12 h-12 rounded object-cover"/>
                                        <div>
                                            <p className="text-sm font-bold text-white">{album.title}</p>
                                            <p className="text-xs text-shellff-neutral">{album.artist} • {album.pcid || album.id}</p>
                                        </div>
                                    </div>
                                    <Button size="sm" variant="danger" onClick={() => setShowTakedown(album)}>Takedown</Button>
                                </div>
                                {/* Track Lyrics Inspection (Deep Link) */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2 pt-2 border-t border-white/5">
                                    {/* Mocking track expansion for demo */}
                                    <p className="text-[10px] text-shellff-neutral uppercase font-bold col-span-2">Track Lyrics Audit</p>
                                    {[1, 2].map(i => (
                                        <div key={i} className="flex items-center justify-between bg-black/30 p-2 rounded">
                                            <span className="text-xs text-white truncate">Track {i}</span>
                                            <button 
                                                onClick={() => handleEditLyrics({ id: `t-${i}`, title: `Track ${i}`, artist: album.artist, albumArt: album.coverArt, duration: 200, source: 'native' })}
                                                className="text-shellff-teal hover:text-white transition-colors"
                                            >
                                                <Edit3 size={14}/>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>

            {/* Ads Queue */}
            {featureFlags.require_ad_review && (
                <div>
                    <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2"><Megaphone size={20}/> Ad Review Queue</h3>
                    <div className="space-y-4">
                        {safeAds.length > 0 ? safeAds.map(ad => (
                            <div key={ad.id} className="bg-shellff-surface p-4 rounded-xl border border-shellff-gray flex gap-4 items-center">
                                <div className="h-16 w-16 bg-shellff-dark rounded flex items-center justify-center border border-shellff-gray">
                                    <Megaphone size={24} className="text-shellff-neutral"/>
                                </div>
                                <div className="flex-1">
                                    <h4 className="font-bold text-white">{ad.name}</h4>
                                    <p className="text-xs text-shellff-neutral truncate">{ad.creative.title} • {ad.format}</p>
                                    {ad.creative.assetUrl && <a href={ad.creative.assetUrl} target="_blank" className="text-xs text-shellff-teal hover:underline flex items-center gap-1 mt-1"><Play size={10}/> Preview Asset</a>}
                                </div>
                                <div className="flex gap-2">
                                    <Button size="sm" className="bg-green-600 border-none" onClick={() => handleReviewAd(ad.id, 'active')} disabled={processing[ad.id]}>Approve</Button>
                                    <Button size="sm" variant="danger" onClick={() => handleReviewAd(ad.id, 'rejected')} disabled={processing[ad.id]}>Reject</Button>
                                </div>
                            </div>
                        )) : (
                            <div className="p-6 text-center text-shellff-neutral border border-dashed border-shellff-gray rounded-xl text-sm">No ads pending review.</div>
                        )}
                    </div>
                </div>
            )}

            <div>
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2"><Music size={20}/> Album Queue</h3>
                <div className="space-y-4">
                    {safeAlbums.length > 0 ? safeAlbums.map(album => (
                        <div key={album.id} className="bg-shellff-surface p-4 rounded-xl border border-shellff-gray flex gap-4">
                            <img src={album.coverArt} className="w-24 h-24 rounded object-cover bg-shellff-dark" />
                            <div className="flex-1">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h4 className="text-lg font-bold text-white">{album.title}</h4>
                                        <p className="text-sm text-shellff-neutral">{album.artist} • {album.tracks?.length} tracks</p>
                                        <p className="text-xs text-shellff-purple mt-1">{album.pcid}</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white border-none" onClick={() => handleApproveAlbum(album.id)} disabled={processing[album.id]}>Approve</Button>
                                        <Button size="sm" variant="danger" onClick={() => handleRejectAlbum(album.id)} disabled={processing[album.id]}>Reject</Button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )) : (
                        <div className="p-10 text-center text-shellff-neutral border border-dashed border-shellff-gray rounded-xl">
                            <CheckCircle size={32} className="mx-auto mb-2 opacity-30 text-green-500" />
                            <p>All caught up! No pending submissions.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Lyrics Editor Modal */}
            <Modal isOpen={!!editingLyrics} onClose={() => setEditingLyrics(null)} title="Neural Lyrics Correction">
                {editingLyrics && (
                    <div className="space-y-6">
                        <div className="bg-shellff-teal/10 border border-shellff-teal/30 p-4 rounded-xl flex gap-3">
                            <Type className="text-shellff-teal shrink-0 mt-1" size={24} />
                            <div>
                                <p className="text-white font-bold text-sm">Format: [seconds] text</p>
                                <p className="text-xs text-shellff-neutral">Correct the local transcription below. Shellff Cortex will use this correction to improve future independent models.</p>
                            </div>
                        </div>
                        
                        <div className="flex items-center gap-3 px-1">
                            <img src={editingLyrics.track.albumArt} className="w-10 h-10 rounded" />
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-white truncate">{editingLyrics.track.title}</p>
                                <p className="text-[10px] text-shellff-neutral uppercase">{editingLyrics.track.artist}</p>
                            </div>
                        </div>

                        <textarea 
                            value={editingLyrics.text}
                            onChange={(e) => setEditingLyrics({...editingLyrics, text: e.target.value})}
                            className="w-full h-[300px] bg-shellff-dark border border-shellff-gray rounded-xl p-4 text-sm font-mono text-white focus:border-shellff-purple outline-none custom-scrollbar"
                            placeholder="[0.00] In the beginning..."
                        />

                        <div className="flex gap-2">
                            <Button variant="ghost" onClick={() => setEditingLyrics(null)} className="flex-1">Cancel</Button>
                            <Button onClick={handleSaveLyrics} isLoading={isSavingLyrics} className="flex-[2]">
                                <Save size={18} className="mr-2"/> Save Correction
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>

            <Modal isOpen={!!showTakedown} onClose={() => setShowTakedown(null)} title="Confirm Takedown">
                <div className="space-y-4">
                    <div className="bg-red-500/10 border border-red-500 p-4 rounded-xl flex gap-4 items-center">
                        <ShieldAlert size={24} className="text-red-500" />
                        <div>
                            <p className="text-white font-bold">Unpublish {showTakedown?.title}</p>
                            <p className="text-xs text-shellff-neutral">This action will immediately hide content from all listeners.</p>
                        </div>
                    </div>
                    <Input label="Takedown Reason" placeholder="e.g. Copyright Violation (DMCA)" value={takedownReason} onChange={e => setTakedownReason(e.target.value)} autoFocus />
                    <div className="flex gap-2 justify-end">
                        <Button variant="ghost" onClick={() => setShowTakedown(null)}>Cancel</Button>
                        <Button variant="danger" onClick={handleTakedown} disabled={!takedownReason}>Confirm Takedown</Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};
