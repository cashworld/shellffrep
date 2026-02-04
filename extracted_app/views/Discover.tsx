




import React, { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { Track, Album, Artist, TaxonomyNode, StorefrontSegment } from '../types';
import { MOCK_TRACKS, MOCK_ALBUMS, MOCK_ARTISTS } from '../constants';
import { catalogService, SearchResults } from '../services/catalogService';
import { CortexLogo } from '../components/CortexLogo';
import { getAiRecommendations } from '../services/intelligenceService';

// Sub-views
import { DiscoverLanding } from '../components/discover/DiscoverLanding';
import { DiscoverExplorer } from '../components/discover/DiscoverExplorer';
import { DiscoverProgressive } from '../components/discover/DiscoverProgressive';
import { DiscoverResults } from '../components/discover/DiscoverResults';

interface DiscoverProps {
  onPlay: (track: Track, queue?: Track[]) => void;
  onViewAlbum: (album: Album) => void;
  onViewArtist: (artist: Artist) => void;
  currentTrack?: Track | null;
  isPlaying?: boolean;
  onNavigate: (view: any, params?: any) => void;
  initialType?: string; 
}

type DiscoverState = 'LANDING' | 'FOCUSED' | 'PROGRESSIVE' | 'RESULTS';

export const Discover: React.FC<DiscoverProps> = ({ 
    onPlay, onViewAlbum, onViewArtist, currentTrack, isPlaying, onNavigate, initialType = 'All' 
}) => {
    const [viewState, setViewState] = useState<DiscoverState>('LANDING');
    const [searchQuery, setSearchQuery] = useState('');
    const [worlds, setWorlds] = useState<TaxonomyNode[]>([]);
    const [dynamicSegments, setDynamicSegments] = useState<StorefrontSegment[]>([]);
    
    // Search Results State
    const [finalResults, setFinalResults] = useState<{ tracks: Track[], albums: Album[], artists: Artist[], worlds: TaxonomyNode[] }>({ tracks: [], albums: [], artists: [], worlds: [] });
    const [progressiveData, setProgressiveData] = useState<{ worlds: TaxonomyNode[], artists: Artist[], drops: Album[] }>({ worlds: [], artists: [], drops: [] });
    
    // Cortex State
    const [showAiModal, setShowAiModal] = useState(false);
    const [moodInput, setMoodInput] = useState('');
    const [isAiLoading, setIsAiLoading] = useState(false);
    const [aiResults, setAiResults] = useState<Track[] | null>(null);

    useEffect(() => {
        // Load Taxonomy (Genres/Worlds) from Backend
        catalogService.getGenres('MUSIC').then(data => {
            setWorlds(data);
        });

        // Load Dynamic Segments for Discover Page
        catalogService.getStorefront('DISCOVER').then(data => {
            setDynamicSegments(data.segments);
        });
    }, []);

    // Handle initial type if passed via navigation
    useEffect(() => {
        if (initialType && initialType !== 'All') {
            setSearchQuery(initialType);
            setViewState('RESULTS');
            handleFullSearch(initialType);
        }
    }, [initialType]);

    // State Machine Transition Logic
    useEffect(() => {
        if (searchQuery.length === 0) {
             // If input focused but empty -> FOCUSED, else LANDING is handled by onBlur/onFocus handlers
             // We'll let the handlers drive LANDING <-> FOCUSED transition for empty query
             if (viewState === 'RESULTS' || viewState === 'PROGRESSIVE') {
                 setViewState('FOCUSED');
             }
        } else if (searchQuery.length < 3) {
            setViewState('PROGRESSIVE');
            handleProgressiveSearch(searchQuery);
        } else {
            setViewState('RESULTS');
            handleFullSearch(searchQuery);
        }
    }, [searchQuery]);

    const handleFocus = () => {
        if (searchQuery.length === 0) setViewState('FOCUSED');
    };

    const handleBlur = () => {
        // Delay to allow click events on suggestions
        setTimeout(() => {
            if (searchQuery.length === 0) setViewState('LANDING');
        }, 200);
    };

    const handleClearSearch = () => {
        setSearchQuery('');
        setViewState('LANDING');
    };

    const handleProgressiveSearch = async (q: string) => {
        const lowerQ = q.toLowerCase();
        // Local taxonomy filtering for instant feedback
        const matchedWorlds = worlds.filter(w => w.label.toLowerCase().startsWith(lowerQ));
        
        // Fetch predictive matches from service
        const res = await catalogService.search(q);
        
        setProgressiveData({
            worlds: matchedWorlds,
            artists: res.artists.slice(0, 5),
            drops: res.albums.slice(0, 5)
        });
    };

    const handleFullSearch = async (q: string) => {
        const res = await catalogService.search(q);
        const matchedWorlds = worlds.filter(w => w.label.toLowerCase().includes(q.toLowerCase()));
        
        setFinalResults({
            tracks: res.tracks,
            albums: res.albums,
            artists: res.artists,
            worlds: matchedWorlds
        });
    };

    const handleWorldClick = (world: TaxonomyNode) => {
        // Deep link to genre search
        setSearchQuery(world.label);
        // State will auto-transition to RESULTS via useEffect
    };
    
    // --- Cortex AI ---
    const handleAiSearch = async () => {
        if (!moodInput) return;
        setIsAiLoading(true);
        const results = await getAiRecommendations(moodInput, MOCK_TRACKS);
        setAiResults(results);
        setIsAiLoading(false);
    };
    
    // --- Format Explorer Navigation Logic ---
    const handleTypeClick = (typeId: string) => {
        switch(typeId) {
            case 'Creators': 
                onNavigate('section_detail', { segmentId: 'discover-artists' }); 
                break;
            case 'Drops': 
                onNavigate('section_detail', { segmentId: 'discover-albums' }); 
                break;
            case 'Live': 
                onNavigate('events'); 
                break;
            default: 
                // For Music, Videos, Audiobooks, we filter the search context or go to specific view
                setSearchQuery(typeId); 
        }
    };

    return (
        <div className="min-h-full pb-20 px-4 md:px-8 max-w-7xl mx-auto">
            
            {/* Header & Search Area */}
            <div className={`transition-all duration-500 ease-out flex flex-col ${viewState === 'LANDING' ? 'mt-10 mb-10' : 'mt-4 mb-6'}`}>
                {viewState === 'LANDING' && (
                    <h1 className="text-5xl md:text-7xl font-display font-bold text-white mb-8 animate-slide-up">Discover</h1>
                )}
                
                <div className="relative group z-30">
                    <div className={`absolute inset-0 bg-gradient-to-r from-shellff-purple/20 to-shellff-teal/20 rounded-2xl blur-xl transition-opacity duration-500 ${viewState !== 'LANDING' ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}></div>
                    <div className="relative flex gap-4">
                        <div className="flex-1 relative">
                            <Search className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${viewState !== 'LANDING' ? 'text-shellff-purple' : 'text-shellff-neutral'}`} size={20} />
                            <input 
                                className={`w-full bg-shellff-surface/90 backdrop-blur-xl border transition-all duration-300 rounded-2xl pl-12 pr-10 text-white placeholder-shellff-neutral/50 focus:outline-none focus:border-shellff-purple
                                    ${viewState === 'LANDING' ? 'h-16 text-lg border-shellff-gray' : 'h-14 text-base border-shellff-purple/50 shadow-glow-purple'}
                                `}
                                placeholder="Search for artists, worlds, or vibes..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                onFocus={handleFocus}
                                onBlur={handleBlur}
                            />
                            {searchQuery && (
                                <button 
                                    onClick={handleClearSearch}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-shellff-neutral hover:text-white p-1 rounded-full hover:bg-white/10"
                                >
                                    <X size={16} />
                                </button>
                            )}
                        </div>
                        {viewState === 'LANDING' && (
                            <Button 
                                className="h-16 px-8 rounded-2xl bg-gradient-to-r from-shellff-purple to-shellff-teal border-none shadow-glow-purple hidden md:flex items-center gap-2"
                                onClick={() => setShowAiModal(true)}
                            >
                                <CortexLogo size={24} /> Cortex AI
                            </Button>
                        )}
                         <Button 
                                className="h-14 w-14 md:h-16 md:w-auto md:px-8 rounded-2xl bg-shellff-surface border border-shellff-gray hover:border-shellff-teal md:hidden flex items-center justify-center gap-2 text-white"
                                onClick={() => setShowAiModal(true)}
                            >
                                <CortexLogo size={24} />
                        </Button>
                    </div>
                </div>
            </div>

            {/* View State Rendering */}
            <div className={`transition-opacity duration-500 ${viewState === 'FOCUSED' ? 'opacity-100' : ''}`}>
                {viewState === 'LANDING' && (
                    <DiscoverLanding 
                        worlds={worlds}
                        segments={dynamicSegments}
                        onWorldClick={handleWorldClick} 
                        onViewAlbum={onViewAlbum} 
                        onNavigate={onNavigate}
                        onPlay={onPlay}
                        currentTrack={currentTrack}
                        isPlaying={isPlaying}
                    />
                )}

                {viewState === 'FOCUSED' && (
                    <DiscoverExplorer 
                        worlds={worlds} 
                        onWorldClick={handleWorldClick}
                        onTypeClick={handleTypeClick}
                    />
                )}

                {viewState === 'PROGRESSIVE' && (
                    <DiscoverProgressive 
                        query={searchQuery}
                        matchedWorlds={progressiveData.worlds}
                        matchedArtists={progressiveData.artists}
                        matchedDrops={progressiveData.drops}
                        onWorldClick={handleWorldClick}
                        onArtistClick={onViewArtist}
                        onDropClick={onViewAlbum}
                        onBack={handleClearSearch}
                    />
                )}

                {viewState === 'RESULTS' && (
                    <DiscoverResults 
                        results={finalResults}
                        onPlay={onPlay}
                        onViewAlbum={onViewAlbum}
                        onViewArtist={onViewArtist}
                        onWorldClick={handleWorldClick}
                        onToggleLike={() => {}} // Mock like for now
                        likedTrackIds={[]}
                        currentTrackId={currentTrack?.id}
                        isPlaying={isPlaying}
                        onBack={handleClearSearch}
                    />
                )}
            </div>

            {/* Cortex Modal */}
            <Modal isOpen={showAiModal} onClose={() => { setShowAiModal(false); setAiResults(null); }} title="Shellff Cortex">
                 <div className="space-y-6">
                    {!aiResults ? (
                        <>
                            <div className="bg-shellff-purple/10 border border-shellff-purple/30 p-4 rounded-xl flex gap-4 items-center">
                                <div className="h-10 w-10 bg-shellff-purple text-white rounded-full flex items-center justify-center shrink-0">
                                    <CortexLogo size={20} />
                                </div>
                                <div>
                                    <h4 className="text-white font-bold text-sm">Ask Shellff Cortex</h4>
                                    <p className="text-xs text-shellff-neutral">Describe your mood, activity, or desired vibe.</p>
                                </div>
                            </div>
                            <textarea 
                                className="w-full bg-shellff-dark border border-shellff-gray rounded-xl p-4 text-white focus:border-shellff-teal outline-none h-32 resize-none"
                                placeholder="e.g. Energetic synthwave for a late night coding session..."
                                value={moodInput}
                                onChange={(e) => setMoodInput(e.target.value)}
                            />
                            <div className="flex justify-end">
                                <Button onClick={handleAiSearch} isLoading={isAiLoading} disabled={!moodInput}>
                                    Activate
                                </Button>
                            </div>
                        </>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex justify-between items-center">
                                <h4 className="text-white font-bold">Cortex Picks</h4>
                                <button onClick={() => setAiResults(null)} className="text-xs text-shellff-teal hover:underline">Try Again</button>
                            </div>
                            <div className="space-y-2">
                                 {aiResults.map((track) => (
                                     <div 
                                        key={track.id} 
                                        onClick={() => onPlay(track, aiResults)}
                                        className="flex items-center gap-3 bg-shellff-dark p-3 rounded-lg border border-shellff-gray cursor-pointer hover:bg-white/5 transition-colors"
                                     >
                                         <img src={track.albumArt} className="h-10 w-10 rounded object-cover" />
                                         <div>
                                             <p className="text-white text-sm font-medium">{track.title}</p>
                                             <p className="text-xs text-shellff-neutral">{track.artist}</p>
                                         </div>
                                     </div>
                                 ))}
                            </div>
                        </div>
                    )}
                 </div>
            </Modal>
        </div>
    );
};