
import React, { useState, useRef, useEffect } from 'react';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { UploadField } from '../../components/UploadField';
import { Modal } from '../../components/Modal';
import { HeroSlide, StorefrontSegment, Track, Album } from '../../types';
import { adminService } from '../../services/adminService';
import { catalogService } from '../../services/catalogService';
import { GripVertical, Shuffle, Plus, Edit2, Search, Check, Globe2, Map, ChevronDown, Trash2, Layout, Zap, Music, Film, BookOpen, X } from 'lucide-react';
import { MOCK_ALBUMS, MOCK_TRACKS, INITIAL_STOREFRONT_LAYOUT, HERO_SLIDES } from '../../constants';
import { CortexLogo } from '../../components/CortexLogo';

const ALL_REGIONS = [
    { code: 'AF', name: 'Africa', type: 'Continent' },
    { code: 'AS', name: 'Asia', type: 'Continent' },
    { code: 'EU', name: 'Europe', type: 'Continent' },
    { code: 'NA', name: 'North America', type: 'Continent' },
    { code: 'SA', name: 'South America', type: 'Continent' },
    { code: 'OC', name: 'Oceania', type: 'Continent' },
    { code: 'NG', name: 'Nigeria', type: 'Country' },
    { code: 'US', name: 'United States', type: 'Country' },
    { code: 'GB', name: 'United Kingdom', type: 'Country' },
    { code: 'JP', name: 'Japan', type: 'Country' },
];

const RegionMultiselect = ({ selectedCodes, onChange }: { selectedCodes: string[], onChange: (codes: string[]) => void }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const filteredRegions = ALL_REGIONS.filter(r => 
        r.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        r.code.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const toggleRegion = (code: string) => {
        if (selectedCodes.includes(code)) {
            onChange(selectedCodes.filter(c => c !== code));
        } else {
            onChange([...selectedCodes, code]);
        }
    };

    const getLabel = () => {
        if (!selectedCodes || selectedCodes.length === 0) return 'Global (All Regions)';
        if (selectedCodes.length === 1) {
            const region = ALL_REGIONS.find(r => r.code === selectedCodes[0]);
            return region ? region.name : selectedCodes[0];
        }
        return `${selectedCodes.length} Regions Selected`;
    };

    return (
        <div className="relative" ref={wrapperRef}>
            <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Target Regions</label>
            <button 
                className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-4 py-3 flex items-center justify-between hover:border-shellff-neutral transition-colors text-left"
                onClick={() => setIsOpen(!isOpen)}
            >
                <span className={`text-sm ${selectedCodes.length === 0 ? 'text-shellff-teal font-bold' : 'text-white'}`}>
                    <Globe2 size={16} className="inline mr-2 -mt-0.5" />
                    {getLabel()}
                </span>
                <ChevronDown size={16} className={`text-shellff-neutral transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-shellff-surface border border-shellff-gray rounded-xl shadow-2xl z-50 overflow-hidden animate-fade-in flex flex-col max-h-80">
                    <div className="p-2 border-b border-shellff-gray">
                        <div className="relative">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-shellff-neutral" />
                            <input 
                                type="text" 
                                placeholder="Search regions..." 
                                className="w-full bg-shellff-dark border border-shellff-gray rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:border-shellff-purple outline-none"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                autoFocus
                            />
                        </div>
                    </div>
                    <div className="overflow-y-auto flex-1 p-1 custom-scrollbar">
                        {filteredRegions.sort((a,b) => (a.type === 'Continent' ? -1 : 1)).map(region => {
                            const isSelected = selectedCodes.includes(region.code);
                            return (
                                <div 
                                    key={region.code}
                                    onClick={() => toggleRegion(region.code)}
                                    className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer text-sm mb-1 transition-colors
                                        ${isSelected ? 'bg-shellff-purple/20 text-white' : 'text-shellff-neutral hover:bg-white/5 hover:text-white'}
                                    `}
                                >
                                    <div className="flex items-center gap-2">
                                        {region.type === 'Continent' ? <Globe2 size={14} className="text-shellff-teal"/> : <Map size={14} className="opacity-50"/>}
                                        <span>{region.name}</span>
                                        {region.type === 'Continent' && <span className="text-[10px] bg-shellff-teal/20 text-shellff-teal px-1.5 rounded uppercase tracking-wider">Continent</span>}
                                    </div>
                                    {isSelected && <Check size={14} className="text-shellff-purple" />}
                                </div>
                            );
                        })}
                    </div>
                    {selectedCodes.length > 0 && (
                        <div className="p-2 border-t border-shellff-gray bg-shellff-dark/50">
                            <button onClick={() => { onChange([]); setIsOpen(false); }} className="w-full text-xs text-red-400 hover:text-red-300 py-1">
                                Clear Selection (Reset to Global)
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

interface AdminStorefrontProps {
    heroSlides: HeroSlide[];
    segments: StorefrontSegment[];
    onRefresh: () => void;
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminStorefront: React.FC<AdminStorefrontProps> = ({ heroSlides, segments, onRefresh, onNotify }) => {
    const [viewPlacement, setViewPlacement] = useState<'DASHBOARD' | 'DISCOVER'>('DASHBOARD');
    const [showSlideModal, setShowSlideModal] = useState(false);
    const [editingSlide, setEditingSlide] = useState<Partial<HeroSlide>>({});
    const [showSegmentModal, setShowSegmentModal] = useState(false);
    const [editingSegment, setEditingSegment] = useState<Partial<StorefrontSegment>>({});
    
    // Content Picker States
    const [showPicker, setShowPicker] = useState(false);
    const [pickerQuery, setPickerQuery] = useState('');
    const [pickerResults, setPickerResults] = useState<{tracks: Track[], albums: Album[]}>({ tracks: [], albums: [] });
    
    // Logic to merge initial layout into segments if they don't exist
    // This makes the hardcodes look like they were added from admin.
    const [localSegments, setLocalSegments] = useState<StorefrontSegment[]>([]);

    useEffect(() => {
        // Fallback to constants if API segments are empty
        if (!segments || segments.length === 0) {
            const stored = localStorage.getItem('shellff_storefront_overrides');
            if (stored) {
                try { setLocalSegments(JSON.parse(stored)); } catch { setLocalSegments(INITIAL_STOREFRONT_LAYOUT); }
            } else {
                setLocalSegments(INITIAL_STOREFRONT_LAYOUT);
            }
        } else {
            setLocalSegments(segments);
        }
    }, [segments]);

    const activeSegments = localSegments.filter(s => s.placement === viewPlacement || (!s.placement && viewPlacement === 'DASHBOARD'));

    const handleSaveSlide = async () => {
        try {
            if (editingSlide.id) {
                await adminService.updateHeroSlide(editingSlide.id, editingSlide);
            } else {
                await adminService.createHeroSlide(editingSlide);
            }
            onNotify('success', 'Hero slide saved.');
            setShowSlideModal(false);
            onRefresh();
        } catch (e) { onNotify('error', 'Failed to save slide.'); }
    };

    const handleDeleteSlide = async (id: string) => {
        if(confirm('Delete slide?')) {
            await adminService.deleteHeroSlide(id);
            onRefresh();
        }
    };

    const handleSaveSegment = async () => {
        try {
            let segmentId = editingSegment.id;
            if (segmentId) {
                await adminService.updateSegment(segmentId, editingSegment);
            } else {
                const newSegment = await adminService.createSegment(editingSegment.title!, activeSegments.length, viewPlacement) as { id: string };
                segmentId = newSegment.id;
            }
            
            // Always sync items (even empty array to clear items)
            if (segmentId) {
                const itemsToSync = (editingSegment.items || []).map((item: any) => ({
                    trackId: item.trackId || (item.type === 'MUSIC' && !item.tracks ? item.id : null),
                    albumId: item.albumId || (item.type !== 'MUSIC' || item.tracks ? item.id : null),
                    type: item.type
                }));
                await adminService.syncSegmentItems(segmentId, itemsToSync);
            }
            
            onNotify('success', 'Segment configuration synced.');
            setShowSegmentModal(false);
            onRefresh();
        } catch (e) { onNotify('error', 'Failed to save segment.'); }
    };

    const handleImageUpload = async (file: File | null) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => setEditingSlide({ ...editingSlide, image: e.target?.result as string });
        reader.readAsDataURL(file);
    };

    const handleSearchPicker = async (q: string) => {
        setPickerQuery(q);
        if (q.length > 2) {
            const res = await catalogService.search(q);
            setPickerResults({ tracks: res.tracks, albums: res.albums });
        } else {
            setPickerResults({ tracks: [], albums: [] });
        }
    };

    const addItemToSegment = (item: any, type: 'track' | 'album') => {
        const currentItems = [...(editingSegment.items || [])];
        if (currentItems.find(i => i.id === item.id)) return onNotify('error', 'Item already added');
        
        const newItem = { ...item, type: type === 'track' ? 'MUSIC' : (item.type || 'ALBUM') };
        setEditingSegment({ ...editingSegment, items: [...currentItems, newItem] });
        onNotify('success', 'Added to segment');
    };

    const removeItemFromSegment = (id: string) => {
        const currentItems = (editingSegment.items || []).filter(i => i.id !== id);
        setEditingSegment({ ...editingSegment, items: currentItems });
    };

    const moveItem = (index: number, direction: 'up' | 'down') => {
        const items = [...(editingSegment.items || [])];
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= items.length) return;
        
        const temp = items[index];
        items[index] = items[targetIndex];
        items[targetIndex] = temp;
        setEditingSegment({ ...editingSegment, items });
    };

    return (
        <div className="space-y-8 animate-fade-in pb-20">
            {/* View Switcher */}
            <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray max-w-md">
                <button 
                    onClick={() => setViewPlacement('DASHBOARD')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${viewPlacement === 'DASHBOARD' ? 'bg-shellff-surface text-white' : 'text-shellff-neutral'}`}
                >
                    <Layout size={14}/> Dashboard Layout
                </button>
                <button 
                    onClick={() => setViewPlacement('DISCOVER')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${viewPlacement === 'DISCOVER' ? 'bg-shellff-purple text-white shadow-glow-purple' : 'text-shellff-neutral'}`}
                >
                    <Search size={14}/> Discover Layout
                </button>
            </div>

            {viewPlacement === 'DASHBOARD' && (
                <section>
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-xl font-bold text-white">Hero Slides</h3>
                        <Button size="sm" onClick={() => { setEditingSlide({}); setShowSlideModal(true); }}>Add Slide</Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {(heroSlides.length > 0 ? heroSlides : HERO_SLIDES).map(slide => (
                            <div key={slide.id} className="relative aspect-video rounded-xl overflow-hidden group border border-shellff-gray">
                                <img src={slide.image} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-center items-center p-4 text-center">
                                    <h4 className="font-bold text-white text-lg">{slide.title}</h4>
                                    <div className="flex gap-2 mt-4">
                                        <Button size="sm" onClick={() => { setEditingSlide(slide); setShowSlideModal(true); }}>Edit</Button>
                                        <Button size="sm" variant="danger" onClick={() => handleDeleteSlide(slide.id)}>Delete</Button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            <section>
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-white">{viewPlacement === 'DASHBOARD' ? 'Dashboard' : 'Discover'} Segments</h3>
                    <Button size="sm" onClick={() => { setEditingSegment({ placement: viewPlacement, type: 'MUSIC', items: [], layout: 'carousel', isActive: true }); setShowSegmentModal(true); }}>Add Segment</Button>
                </div>
                <div className="space-y-2">
                    {activeSegments.map((seg, idx) => (
                        <div 
                            key={seg.id} 
                            className={`bg-shellff-surface p-4 rounded-xl border transition-all flex items-center gap-4 group ${seg.isAiCurated ? 'border-shellff-purple/40 bg-gradient-to-r from-shellff-surface to-purple-900/5' : 'border-shellff-gray'}`}
                        >
                            <div className="flex flex-col gap-1">
                                <button className="text-shellff-neutral hover:text-white" title="Move Up"><ChevronDown size={14} className="rotate-180"/></button>
                                <button className="text-shellff-neutral hover:text-white" title="Move Down"><ChevronDown size={14}/></button>
                            </div>
                            <div className="flex-1">
                                <h4 className="font-bold text-white flex items-center gap-2">
                                    {seg.title}
                                    {seg.isAiCurated && <span className="text-[10px] bg-shellff-purple text-white px-2 py-0.5 rounded-full flex items-center gap-1 font-bold uppercase tracking-widest animate-pulse"><CortexLogo size={12}/> Cortex AI</span>}
                                </h4>
                                <p className="text-xs text-shellff-neutral">
                                    {seg.isAiCurated ? `AI Focus: ${seg.type}` : `${seg.items?.length || 0} manual items`} • {seg.layout}
                                </p>
                            </div>
                            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button size="sm" variant="secondary" onClick={() => { setEditingSegment(seg); setShowSegmentModal(true); }}><Edit2 size={14}/></Button>
                                <Button size="sm" variant="danger" onClick={() => {
                                    if(confirm('Remove segment?')) {
                                        const next = localSegments.filter(s => s.id !== seg.id);
                                        setLocalSegments(next);
                                        localStorage.setItem('shellff_storefront_overrides', JSON.stringify(next));
                                        onNotify('success', 'Segment removed locally.');
                                    }
                                }}><Trash2 size={14}/></Button>
                            </div>
                        </div>
                    ))}
                    {activeSegments.length === 0 && (
                        <div className="p-10 text-center text-shellff-neutral border border-dashed border-shellff-gray rounded-xl">
                            No segments configured for this placement.
                        </div>
                    )}
                </div>
            </section>

            {/* Hero Slide Modal */}
            <Modal isOpen={showSlideModal} onClose={() => setShowSlideModal(false)} title={editingSlide.id ? "Edit Hero Slide" : "Add Hero Slide"}>
                <div className="space-y-6">
                    <Input 
                        label="Slide Title *" 
                        value={editingSlide.title || ''} 
                        onChange={e => setEditingSlide({...editingSlide, title: e.target.value})} 
                        placeholder="e.g. New Album Release"
                        data-testid="input-slide-title"
                    />
                    <Input 
                        label="Subtitle" 
                        value={editingSlide.subtitle || ''} 
                        onChange={e => setEditingSlide({...editingSlide, subtitle: e.target.value})} 
                        placeholder="Optional subtitle"
                        data-testid="input-slide-subtitle"
                    />
                    <div>
                        <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Description</label>
                        <textarea 
                            className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-4 py-3 text-white outline-none focus:border-shellff-purple min-h-[80px]"
                            value={editingSlide.description || ''}
                            onChange={e => setEditingSlide({...editingSlide, description: e.target.value})}
                            placeholder="Optional description"
                            data-testid="input-slide-description"
                        />
                    </div>
                    <UploadField 
                        label="Hero Image" 
                        accept="image/*" 
                        onChange={handleImageUpload} 
                        preview={editingSlide.image}
                        helperText="Recommended: 1920x1080 or 16:9 aspect ratio (optional - uses placeholder if not provided)"
                        data-testid="upload-slide-image"
                    />
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Slide Type</label>
                            <select 
                                className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-4 py-3 text-white outline-none"
                                value={editingSlide.type || 'album'}
                                onChange={e => setEditingSlide({...editingSlide, type: e.target.value as any})}
                                data-testid="select-slide-type"
                            >
                                <option value="album">Album Promo</option>
                                <option value="artist">Artist Feature</option>
                                <option value="event">Event/Campaign</option>
                                <option value="custom">Custom</option>
                            </select>
                        </div>
                        <Input 
                            label="Badge Text" 
                            value={editingSlide.badge || ''} 
                            onChange={e => setEditingSlide({...editingSlide, badge: e.target.value})} 
                            placeholder="e.g. NEW"
                            data-testid="input-slide-badge"
                        />
                    </div>
                    <RegionMultiselect 
                        selectedCodes={editingSlide.targetRegions || []} 
                        onChange={codes => setEditingSlide({...editingSlide, targetRegions: codes})} 
                    />
                    {!editingSlide.title?.trim() && (
                        <p className="text-xs text-amber-400">Title is required to save</p>
                    )}
                    <div className="flex gap-4 pt-4">
                        <Button variant="ghost" onClick={() => setShowSlideModal(false)} className="flex-1" data-testid="button-cancel-slide">Cancel</Button>
                        <Button 
                            onClick={handleSaveSlide} 
                            className="flex-1" 
                            data-testid="button-save-slide"
                            disabled={!editingSlide.title?.trim()}
                        >Save Slide</Button>
                    </div>
                </div>
            </Modal>

            {/* Segment Configuration Modal */}
            <Modal isOpen={showSegmentModal} onClose={() => setShowSegmentModal(false)} title="Configure Segment">
                <div className="space-y-6 max-h-[80vh] overflow-y-auto pr-2 custom-scrollbar">
                    <Input label="Segment Title" value={editingSegment.title || ''} onChange={e => setEditingSegment({...editingSegment, title: e.target.value})} placeholder="e.g. Recommended for You" />
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Page Placement</label>
                            <select 
                                className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-4 py-3 text-white outline-none focus:border-shellff-purple"
                                value={editingSegment.placement || viewPlacement}
                                onChange={e => setEditingSegment({...editingSegment, placement: e.target.value as any})}
                            >
                                <option value="DASHBOARD">Dashboard</option>
                                <option value="DISCOVER">Discover</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Display Layout</label>
                            <select 
                                className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-4 py-3 text-white outline-none"
                                value={editingSegment.layout || 'carousel'}
                                onChange={e => setEditingSegment({...editingSegment, layout: e.target.value as any})}
                            >
                                <option value="carousel">Horizontal Carousel</option>
                                <option value="grid">Grid (5 items/row)</option>
                                <option value="list">Vertical List (Best for Tracks)</option>
                            </select>
                        </div>
                    </div>

                    <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-purple/30 space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <CortexLogo size={18} />
                                <span className="text-sm font-bold text-white">Cortex AI Autopilot</span>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input type="checkbox" className="sr-only peer" checked={!!editingSegment.isAiCurated} onChange={e => setEditingSegment({...editingSegment, isAiCurated: e.target.checked})} />
                                <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:bg-shellff-purple after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full"></div>
                            </label>
                        </div>
                        
                        {editingSegment.isAiCurated ? (
                            <div className="animate-fade-in space-y-3 pt-2 border-t border-white/5">
                                <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">AI Focus Type</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {[
                                        { id: 'MUSIC', label: 'Music', icon: Music },
                                        { id: 'MOVIE', label: 'Video', icon: Film },
                                        { id: 'AUDIOBOOK', label: 'Books', icon: BookOpen }
                                    ].map(type => (
                                        <button 
                                            key={type.id}
                                            onClick={() => setEditingSegment({...editingSegment, type: type.id as any})}
                                            className={`p-3 rounded-xl border transition-all flex flex-col items-center gap-1 ${editingSegment.type === type.id ? 'bg-shellff-purple text-white border-shellff-purple' : 'bg-shellff-dark border-shellff-gray text-shellff-neutral'}`}
                                        >
                                            <type.icon size={16}/>
                                            <span className="text-[10px] font-bold uppercase">{type.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="animate-fade-in pt-2 border-t border-white/5">
                                <div className="flex justify-between items-center mb-4">
                                    <h4 className="text-xs font-bold text-white uppercase tracking-widest">Manual Content ({editingSegment.items?.length || 0})</h4>
                                    <Button size="sm" variant="secondary" onClick={() => setShowPicker(true)}><Plus size={14} className="mr-1"/> Add Content</Button>
                                </div>
                                <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar pr-1">
                                    {editingSegment.items?.map((item: any, i: number) => (
                                        <div key={`${item.id}-${i}`} className="flex items-center justify-between p-2 bg-black/40 rounded-lg border border-white/5">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="flex flex-col">
                                                    <button onClick={() => moveItem(i, 'up')} className="text-[8px] text-shellff-neutral hover:text-white disabled:opacity-30" disabled={i === 0}>▲</button>
                                                    <button onClick={() => moveItem(i, 'down')} className="text-[8px] text-shellff-neutral hover:text-white disabled:opacity-30" disabled={i === editingSegment.items!.length - 1}>▼</button>
                                                </div>
                                                <img src={item.albumArt || item.coverArt} className="h-8 w-8 rounded object-cover" />
                                                <div className="min-w-0">
                                                    <p className="text-xs text-white font-bold truncate">{item.title}</p>
                                                    <p className="text-[9px] text-shellff-neutral truncate">{item.artist}</p>
                                                </div>
                                            </div>
                                            <button onClick={() => removeItemFromSegment(item.id)} className="p-1.5 text-shellff-neutral hover:text-red-500"><Trash2 size={14}/></button>
                                        </div>
                                    ))}
                                    {!editingSegment.items?.length && <p className="text-center text-[10px] text-shellff-neutral py-4 italic">No content added yet.</p>}
                                </div>
                            </div>
                        )}
                    </div>

                    <RegionMultiselect 
                        selectedCodes={editingSegment.targetRegions || []}
                        onChange={(codes) => setEditingSegment({...editingSegment, targetRegions: codes})}
                    />

                    <Button onClick={handleSaveSegment} className="w-full">Save Segment</Button>
                </div>
            </Modal>

            {/* Content Picker Modal */}
            <Modal isOpen={showPicker} onClose={() => setShowPicker(false)} title="Select Content">
                <div className="space-y-4">
                    <div className="bg-shellff-purple/10 p-3 rounded-lg border border-shellff-purple/20 text-[10px] text-shellff-purple leading-relaxed">
                        Search by Title, Artist, PCID, or paste a public Shellff URL.
                    </div>
                    <Input icon="search" placeholder="Search or paste URL..." value={pickerQuery} onChange={e => handleSearchPicker(e.target.value)} autoFocus />
                    <div className="max-h-80 overflow-y-auto custom-scrollbar space-y-4 pr-1">
                        {pickerResults.tracks.length > 0 && (
                            <div>
                                <h5 className="text-[10px] font-bold text-shellff-neutral uppercase tracking-widest mb-2 flex items-center gap-2"><Music size={12}/> Tracks</h5>
                                {pickerResults.tracks.map(t => (
                                    <div key={t.id} className="flex items-center justify-between p-2 hover:bg-white/5 rounded-lg border border-transparent hover:border-white/10 cursor-pointer" onClick={() => addItemToSegment(t, 'track')}>
                                        <div className="flex items-center gap-3 min-w-0">
                                            <img src={t.albumArt} className="h-8 w-8 rounded" />
                                            <div className="min-w-0"><p className="text-xs text-white font-bold truncate">{t.title}</p><p className="text-[10px] text-shellff-neutral">{t.artist}</p></div>
                                        </div>
                                        <Plus size={14} className="text-shellff-teal shrink-0" />
                                    </div>
                                ))}
                            </div>
                        )}
                        {pickerResults.albums.length > 0 && (
                            <div>
                                <h5 className="text-[10px] font-bold text-shellff-neutral uppercase tracking-widest mb-2 flex items-center gap-2"><Layout size={12}/> Albums & Movies</h5>
                                {pickerResults.albums.map(a => (
                                    <div key={a.id} className="flex items-center justify-between p-2 hover:bg-white/5 rounded-lg border border-transparent hover:border-white/10 cursor-pointer" onClick={() => addItemToSegment(a, 'album')}>
                                        <div className="flex items-center gap-3 min-w-0">
                                            <img src={a.coverArt} className="h-8 w-8 rounded" />
                                            <div className="min-w-0"><p className="text-xs text-white font-bold truncate">{a.title}</p><p className="text-[10px] text-shellff-neutral">{a.artist} • {a.type}</p></div>
                                        </div>
                                        <Plus size={14} className="text-shellff-teal shrink-0" />
                                    </div>
                                ))}
                            </div>
                        )}
                        {pickerQuery.length > 2 && !pickerResults.tracks.length && !pickerResults.albums.length && (
                            <div className="text-center py-10 text-shellff-neutral space-y-2">
                                <Search size={24} className="mx-auto opacity-20" />
                                <p className="text-xs italic">No matching content found.</p>
                            </div>
                        )}
                    </div>
                    <Button variant="ghost" onClick={() => setShowPicker(false)} className="w-full">Done</Button>
                </div>
            </Modal>
        </div>
    );
};
