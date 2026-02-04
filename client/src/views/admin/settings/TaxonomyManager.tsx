


import React, { useState, useEffect } from 'react';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { TaxonomyNode } from '../../../types';
import { Tag, Plus, X, Eye, EyeOff, ChevronRight, Layers, Star, Palette } from 'lucide-react';
import { catalogService } from '../../../services/catalogService';
import { apiClient } from '../../../services/api';

interface TaxonomyManagerProps {
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

const THEMES = [
    { id: 'purple', label: 'Neon Purple', class: 'bg-gradient-to-br from-[#9B5DE5] to-[#2A2A2A]' },
    { id: 'teal', label: 'Teal Depth', class: 'bg-gradient-to-br from-[#00F5D4] to-[#0f3d3e]' },
    { id: 'midnight', label: 'Midnight', class: 'bg-gradient-to-br from-[#2A2A2A] to-black' },
    { id: 'sunrise', label: 'Sunrise', class: 'bg-gradient-to-br from-[#f59e0b] to-[#b91c1c]' },
    { id: 'ocean', label: 'Ocean', class: 'bg-gradient-to-br from-[#06b6d4] to-[#1e3a8a]' },
    { id: 'gold', label: 'Gold Rush', class: 'bg-gradient-to-br from-[#FFD700] to-[#5C4033]' },
    { id: 'blue', label: 'Electric Blue', class: 'bg-gradient-to-br from-[#3b82f6] to-[#1e3a8a]' },
    { id: 'orange', label: 'Sunset Orange', class: 'bg-gradient-to-br from-[#f97316] to-[#7c2d12]' },
    { id: 'pink', label: 'Neon Pink', class: 'bg-gradient-to-br from-[#ec4899] to-[#831843]' },
    { id: 'neon', label: 'Cyber Neon', class: 'bg-gradient-to-br from-[#10b981] to-[#047857]' },
    { id: 'chill', label: 'Chill Blue', class: 'bg-gradient-to-br from-[#60a5fa] to-[#1d4ed8]' },
    { id: 'jazz', label: 'Smooth Jazz', class: 'bg-gradient-to-br from-[#a855f7] to-[#4c1d95]' },
    { id: 'classic', label: 'Classic Sepia', class: 'bg-gradient-to-br from-[#d97706] to-[#78350f]' },
    { id: 'reggae', label: 'Rasta Vibes', class: 'bg-gradient-to-br from-[#22c55e] to-[#facc15]' },
    { id: 'synth', label: 'Synthwave', class: 'bg-gradient-to-br from-[#d946ef] to-[#4338ca]' },
    { id: 'red', label: 'Action Red', class: 'bg-gradient-to-br from-[#ef4444] to-[#7f1d1d]' }
];

export const TaxonomyManager: React.FC<TaxonomyManagerProps> = ({ onNotify }) => {
    const [taxonomy, setTaxonomy] = useState<TaxonomyNode[]>([]);
    const [activeCategory, setActiveCategory] = useState<'MUSIC' | 'MOVIE' | 'AUDIOBOOK'>('MUSIC');
    const [selectedMajorId, setSelectedMajorId] = useState<string | null>(null);
    
    // Forms
    const [newMajorLabel, setNewMajorLabel] = useState('');
    const [newMajorTheme, setNewMajorTheme] = useState('purple');
    const [newMajorFeatured, setNewMajorFeatured] = useState(false);

    const [newSubLabel, setNewSubLabel] = useState('');
    
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setIsLoading(true);
        try {
            // Fetch ALL (including disabled)
            const all = await catalogService.getGenres(); 
            setTaxonomy(all);
            
            // Auto-select first major if available
            const firstMajor = all.find(t => t.category === activeCategory && !t.parentId);
            if (firstMajor) setSelectedMajorId(firstMajor.id);
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleAdd = async (isSub: boolean) => {
        const label = isSub ? newSubLabel : newMajorLabel;
        if (!label.trim()) return;
        if (isSub && !selectedMajorId) return onNotify('error', 'Select a major genre first.');

        const newNode: TaxonomyNode = {
            id: `tax-${Date.now()}`,
            label: label.trim(),
            category: activeCategory,
            isEnabled: true,
            isSystem: false,
            parentId: isSub ? selectedMajorId! : undefined,
            theme: isSub ? undefined : newMajorTheme,
            isFeatured: isSub ? undefined : newMajorFeatured
        };
        
        setIsSaving(true);
        try {
            await apiClient.post('/admin/taxonomy', newNode);
            setTaxonomy([...taxonomy, newNode]);
            if (isSub) setNewSubLabel('');
            else {
                setNewMajorLabel('');
                setNewMajorTheme('purple');
                setNewMajorFeatured(false);
                setSelectedMajorId(newNode.id);
            }
            onNotify('success', `${label} added to ${isSub ? 'Sub-Genres' : 'Major Genres'}`);
        } catch (e) {
            // Local fallback for demo
            setTaxonomy([...taxonomy, newNode]);
            if (isSub) setNewSubLabel('');
            else {
                setNewMajorLabel('');
                setNewMajorTheme('purple');
                setNewMajorFeatured(false);
                setSelectedMajorId(newNode.id);
            }
        } finally {
            setIsSaving(false);
        }
    };

    const handleToggle = async (id: string) => {
        const node = taxonomy.find(t => t.id === id);
        if (!node) return;
        
        const updated = taxonomy.map(t => t.id === id ? { ...t, isEnabled: !t.isEnabled } : t);
        setTaxonomy(updated);
        try {
            await apiClient.put(`/admin/taxonomy/${id}`, { isEnabled: !node.isEnabled });
        } catch (e) {}
    };

    const handleDelete = async (id: string) => {
        // Check for children if deleting a major
        const children = taxonomy.filter(t => t.parentId === id);
        if (children.length > 0) {
            return onNotify('error', 'Cannot delete Major Genre with existing sub-genres. Delete children first.');
        }

        if (!confirm("Delete this genre? Content tagged with it may lose visibility.")) return;
        
        const updated = taxonomy.filter(t => t.id !== id);
        setTaxonomy(updated);
        if (selectedMajorId === id) setSelectedMajorId(null);
        try {
            await apiClient.delete(`/admin/taxonomy/${id}`);
        } catch (e) {}
    };

    // Filter Logic
    const majors = taxonomy.filter(t => t.category === activeCategory && !t.parentId);
    const subs = selectedMajorId ? taxonomy.filter(t => t.parentId === selectedMajorId) : [];
    const selectedMajor = majors.find(m => m.id === selectedMajorId);

    return (
        <Card className="p-6">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <Tag size={20} className="text-shellff-teal"/> Genre Taxonomy & Worlds
                </h3>
            </div>

            <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray mb-6">
                {['MUSIC', 'MOVIE', 'AUDIOBOOK'].map(cat => (
                    <button 
                        key={cat}
                        onClick={() => { setActiveCategory(cat as any); setSelectedMajorId(null); }}
                        className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${activeCategory === cat ? 'bg-shellff-purple text-white shadow-glow-purple' : 'text-shellff-neutral hover:text-white'}`}
                    >
                        {cat === 'MOVIE' ? 'Video' : cat === 'AUDIOBOOK' ? 'Books' : 'Music'}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* MAJOR GENRES COLUMN */}
                <div className="flex flex-col h-[600px]">
                    <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-bold text-white uppercase tracking-wider">Major Genres / Worlds</h4>
                        <span className="text-xs text-shellff-neutral">{majors.length} items</span>
                    </div>
                    
                    <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray mb-4 space-y-4">
                        <Input 
                            placeholder="New Major Genre..." 
                            value={newMajorLabel} 
                            onChange={e => setNewMajorLabel(e.target.value)} 
                            onKeyDown={e => e.key === 'Enter' && handleAdd(false)}
                        />
                        <div className="flex items-center gap-2">
                            <select 
                                className="flex-1 bg-shellff-surface border border-shellff-gray text-white text-xs rounded-lg px-2 py-2 outline-none"
                                value={newMajorTheme}
                                onChange={e => setNewMajorTheme(e.target.value)}
                            >
                                {THEMES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                            </select>
                            <label className="flex items-center gap-2 text-xs text-shellff-neutral cursor-pointer bg-shellff-surface px-3 py-2 rounded-lg border border-shellff-gray">
                                <input type="checkbox" checked={newMajorFeatured} onChange={e => setNewMajorFeatured(e.target.checked)} className="accent-shellff-purple" />
                                <Star size={12} className={newMajorFeatured ? 'text-yellow-500 fill-yellow-500' : ''}/> Featured
                            </label>
                            <Button size="sm" onClick={() => handleAdd(false)} isLoading={isSaving} disabled={!newMajorLabel}><Plus size={16}/></Button>
                        </div>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-2 border border-shellff-gray/30 rounded-xl p-2 bg-shellff-dark/30">
                        {majors.map(node => (
                            <div 
                                key={node.id}
                                onClick={() => setSelectedMajorId(node.id)}
                                className={`flex items-center justify-between p-3 rounded-lg cursor-pointer border transition-all ${selectedMajorId === node.id ? 'bg-shellff-purple/20 border-shellff-purple' : 'bg-shellff-surface border-transparent hover:bg-white/5'}`}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-3 h-3 rounded-full ${THEMES.find(t => t.id === node.theme)?.class || 'bg-gray-500'}`}></div>
                                    <div className="flex flex-col">
                                        <div className="flex items-center gap-2">
                                            {selectedMajorId === node.id && <ChevronRight size={14} className="text-shellff-purple"/>}
                                            <span className={`text-sm font-medium ${!node.isEnabled ? 'opacity-50 line-through' : 'text-white'}`}>{node.label}</span>
                                        </div>
                                        {node.isFeatured && <span className="text-[9px] text-yellow-500 font-bold flex items-center gap-1"><Star size={8} fill="currentColor"/> Featured World</span>}
                                    </div>
                                </div>
                                <div className="flex gap-1">
                                    <button onClick={(e) => { e.stopPropagation(); handleToggle(node.id); }} className={`p-1 hover:bg-white/10 rounded ${node.isEnabled ? 'text-green-500' : 'text-shellff-neutral'}`}>
                                        {node.isEnabled ? <Eye size={14}/> : <EyeOff size={14}/>}
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); handleDelete(node.id); }} className="p-1 hover:bg-white/10 rounded text-red-500">
                                        <X size={14}/>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* SUB-GENRES COLUMN */}
                <div className="flex flex-col h-[600px]">
                    <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                            <Layers size={14}/> {selectedMajor ? `${selectedMajor.label} Subs` : 'Sub-Genres'}
                        </h4>
                        <span className="text-xs text-shellff-neutral">{subs.length} items</span>
                    </div>
                    <div className="flex gap-2 mb-4">
                        <Input 
                            placeholder={selectedMajor ? `Add to ${selectedMajor.label}...` : "Select a major genre first"} 
                            value={newSubLabel} 
                            onChange={e => setNewSubLabel(e.target.value)} 
                            onKeyDown={e => e.key === 'Enter' && handleAdd(true)}
                            className="flex-1"
                            disabled={!selectedMajorId}
                        />
                        <Button size="sm" onClick={() => handleAdd(true)} isLoading={isSaving} disabled={!newSubLabel || !selectedMajorId}><Plus size={16}/></Button>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-2 border border-shellff-gray/30 rounded-xl p-2 bg-shellff-dark/30">
                        {selectedMajorId ? (
                            subs.length > 0 ? (
                                subs.map(node => (
                                    <div key={node.id} className="flex items-center justify-between p-3 rounded-lg bg-shellff-surface border border-transparent hover:border-shellff-gray transition-all">
                                        <span className={`text-sm font-medium ${!node.isEnabled ? 'opacity-50 line-through' : 'text-white'}`}>{node.label}</span>
                                        <div className="flex gap-1">
                                            <button onClick={() => handleToggle(node.id)} className={`p-1 hover:bg-white/10 rounded ${node.isEnabled ? 'text-green-500' : 'text-shellff-neutral'}`}>
                                                {node.isEnabled ? <Eye size={14}/> : <EyeOff size={14}/>}
                                            </button>
                                            <button onClick={() => handleDelete(node.id)} className="p-1 hover:bg-white/10 rounded text-red-500">
                                                <X size={14}/>
                                            </button>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-shellff-neutral text-sm opacity-50">
                                    <p>No sub-genres yet.</p>
                                </div>
                            )
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-shellff-neutral text-sm opacity-50">
                                <ChevronRight size={32} className="mb-2"/>
                                <p>Select a Major Genre to view sub-categories.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Card>
    );
};
