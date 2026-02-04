
import React, { useState, useEffect } from 'react';
import { QrCode, Plus, Search } from 'lucide-react';
import { Button } from '../components/Button';
import { Album, Playlist, Track, Artist } from '../types';
import { MOCK_ALBUMS, MOCK_TRACKS } from '../constants';
import { libraryService } from '../services/libraryService';
import { localContentService } from '../services/localContentService';
import { backgroundSyncService } from '../services/backgroundSyncService';
import { notificationService } from '../services/notificationService';
import { useMediaQuery } from '../hooks/useMediaQuery';

// Sub-views
import { OwnedView } from './library/OwnedView';
import { PlaylistsView } from './library/PlaylistsView';
import { ResumeView } from './library/ResumeView';
import { ImportedView } from './library/ImportedView';
import { PlaylistDetail } from './library/PlaylistDetail';
import { LibraryMobileHome } from './library/LibraryMobileHome';

// Modals
import { CreatePlaylistModal, AddToPlaylistModal } from './library/LibraryModals';
import { RedeemModal } from './library/RedeemModal';

interface LibraryProps {
  onViewAlbum: (album: Album) => void;
  ownedAlbumIds: string[];
  onRefreshData: () => void;
  onPlay: (track: Track, queue: Track[]) => void;
  playlists: Playlist[];
  onCreatePlaylist: (playlist: Playlist) => void;
  onDeletePlaylist: (id: string) => void;
  history: Track[];
  likedTrackIds: string[];
  onToggleLike: (track: Track) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  isOnline: boolean;
  currentTrack?: Track | null;
  isPlaying?: boolean;
  likedAlbumIds?: string[];
  onViewArtist?: (artist: Artist) => void; 
  initialRedeemCode?: string;
  onClearInitialCode?: () => void;
}

export const Library: React.FC<LibraryProps> = ({ 
    onViewAlbum, ownedAlbumIds, onRefreshData, onPlay, playlists, onCreatePlaylist, onDeletePlaylist,
    history, likedTrackIds, onToggleLike, onAddToPlaylist, isOnline, currentTrack, isPlaying,
    onViewArtist, initialRedeemCode, onClearInitialCode
}) => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    
    // Top-Level State
    // Default to 'OVERVIEW' for mobile first strategy, mapped to 'OWNED' on desktop if needed
    const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'OWNED' | 'PLAYLISTS' | 'SAVED' | 'IMPORTED'>('OVERVIEW');
    const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | 'liked' | null>(null);
    
    // Data State
    const [ownedItems, setOwnedItems] = useState<Album[]>([]);
    const [followedPlaylists, setFollowedPlaylists] = useState<Playlist[]>([]);
    const [importedTracks, setImportedTracks] = useState<Track[]>([]);
    const [likedTracksFull, setLikedTracksFull] = useState<Track[]>([]);

    // Modals
    const [showRedeem, setShowRedeem] = useState(false);
    const [showCreatePlaylist, setShowCreatePlaylist] = useState(false);
    const [showAddToPlaylist, setShowAddToPlaylist] = useState<Track | null>(null);

    // Initial Load & Effects
    useEffect(() => {
        // Resolve Owned Items
        const items = MOCK_ALBUMS.filter(a => ownedAlbumIds.includes(a.id));
        setOwnedItems(items);

        // Load Followed Playlists & Liked Tracks
        const loadSocial = async () => {
            const userId = localStorage.getItem('access_token') || '';
            if (userId) {
                const followed = await libraryService.getFollowedPlaylists(userId);
                setFollowedPlaylists(followed);
                const liked = await libraryService.getAllLikedTracks(userId);
                setLikedTracksFull(liked);
            }
        };
        loadSocial();
        
        // Load Local Files
        localContentService.getAllTracks().then(setImportedTracks);

    }, [ownedAlbumIds, likedTrackIds.length]);

    // Handle Deep Link
    useEffect(() => {
        if (initialRedeemCode) {
            setShowRedeem(true);
        }
    }, [initialRedeemCode]);
    
    // Desktop: Default to OWNED if OVERVIEW selected
    useEffect(() => {
        if (!isMobile && activeTab === 'OVERVIEW') {
            setActiveTab('OWNED');
        }
    }, [isMobile]);

    // Wrappers
    const handleCreatePlaylistWrapper = (newPlaylist: Playlist) => {
        if (isOnline) onCreatePlaylist(newPlaylist);
        else {
            backgroundSyncService.enqueue('CREATE_PLAYLIST', { playlist: newPlaylist });
            notificationService.emit({ id: `queue-${Date.now()}`, type: 'info', title: 'Offline Mode', message: 'Playlist creation queued.', timestamp: 'Now', read: false });
        }
    };

    const handleAddToPlaylistWrapper = (playlistId: string) => {
        if (showAddToPlaylist) {
            if (isOnline) onAddToPlaylist(playlistId, showAddToPlaylist.id);
            else {
                backgroundSyncService.enqueue('ADD_TO_PLAYLIST', { playlistId, trackId: showAddToPlaylist.id });
                notificationService.emit({ id: `queue-${Date.now()}`, type: 'info', title: 'Offline Mode', message: 'Track add queued.', timestamp: 'Now', read: false });
            }
            setShowAddToPlaylist(null);
        }
    };

    // --- RENDER ---

    if (selectedPlaylist) {
        return (
            <PlaylistDetail 
                playlist={selectedPlaylist}
                likedTracksFull={likedTracksFull}
                importedTracks={importedTracks}
                onBack={() => setSelectedPlaylist(null)} 
                onPlay={onPlay}
                onDeletePlaylist={onDeletePlaylist}
                onAddToPlaylist={onAddToPlaylist}
                likedTrackIds={likedTrackIds}
                onToggleLike={onToggleLike}
                currentTrackId={currentTrack?.id}
                isPlaying={!!isPlaying}
                onViewArtist={onViewArtist}
            />
        );
    }

    return (
        <div className="max-w-7xl mx-auto h-full flex flex-col px-4 md:px-6">
            
            {/* Header: Different for Mobile vs Desktop */}
            {(!isMobile || activeTab === 'OVERVIEW') && (
                <header className="flex items-center justify-between py-4 md:py-6">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-display font-bold text-white tracking-tight">My Shellff</h1>
                        <p className="text-xs text-shellff-neutral font-medium uppercase tracking-widest">Your Space</p>
                    </div>
                    <div className="flex gap-3">
                        <button 
                            className="p-2 bg-shellff-surface rounded-full border border-shellff-gray text-shellff-neutral md:hidden"
                            onClick={() => { /* Trigger mobile search modal - implemented in OwnedView or global? OwnedView handles filter. Global search remains via Discover. */ }}
                        >
                             <Search size={20}/>
                        </button>
                        <button 
                            onClick={() => setShowRedeem(true)}
                            className="p-2 bg-shellff-surface rounded-full border border-shellff-gray text-white hover:border-shellff-teal transition-colors"
                            title="Redeem Code"
                        >
                            <QrCode size={20} />
                        </button>
                        {activeTab === 'PLAYLISTS' && (
                            <button 
                                onClick={() => setShowCreatePlaylist(true)}
                                className="p-2 bg-shellff-purple text-white rounded-full shadow-glow-purple hover:scale-105 transition-transform"
                                title="New Playlist"
                            >
                                <Plus size={20} />
                            </button>
                        )}
                    </div>
                </header>
            )}

            {/* Desktop Navigation Chips (Hidden on Mobile unless logic requires) */}
            <div className={`flex gap-2 overflow-x-auto pb-6 scrollbar-hide shrink-0 ${isMobile ? 'hidden' : ''}`}>
                {[
                    { id: 'OWNED', label: 'Owned' },
                    { id: 'PLAYLISTS', label: 'Playlists' },
                    { id: 'SAVED', label: 'Saved & Recent' },
                    { id: 'IMPORTED', label: 'Device Files' }
                ].map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`px-5 py-2.5 rounded-full text-sm font-bold whitespace-nowrap transition-all ${
                            activeTab === tab.id 
                                ? 'bg-white text-black' 
                                : 'bg-shellff-surface text-shellff-neutral border border-shellff-gray hover:text-white hover:border-white/20'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* View Router */}
            <div className="flex-1 overflow-hidden">
                {isMobile && activeTab === 'OVERVIEW' && (
                    <LibraryMobileHome 
                        ownedItems={ownedItems}
                        playlists={playlists}
                        history={history}
                        onNavigateTab={(t) => setActiveTab(t as any)}
                        onPlay={onPlay}
                        onViewAlbum={onViewAlbum}
                        onSelectPlaylist={setSelectedPlaylist}
                        isPlaying={!!isPlaying}
                        currentTrackId={currentTrack?.id}
                    />
                )}

                {(activeTab === 'OWNED') && (
                    <OwnedView 
                        items={ownedItems} 
                        onViewAlbum={onViewAlbum} 
                        onViewArtist={onViewArtist}
                        onRedeem={() => setShowRedeem(true)} 
                        onBack={isMobile ? () => setActiveTab('OVERVIEW') : undefined}
                    />
                )}

                {(activeTab === 'PLAYLISTS') && (
                    <PlaylistsView 
                        playlists={playlists} 
                        followedPlaylists={followedPlaylists} 
                        likedTracksCount={likedTracksFull.length}
                        onSelect={setSelectedPlaylist} 
                        onCreateNew={() => setShowCreatePlaylist(true)}
                        onBack={isMobile ? () => setActiveTab('OVERVIEW') : undefined}
                    />
                )}

                {activeTab === 'SAVED' && (
                    <div className="pt-4 md:pt-0">
                        {isMobile && (
                             <button onClick={() => setActiveTab('OVERVIEW')} className="text-sm text-shellff-neutral hover:text-white mb-4 flex items-center gap-2">
                                <Search size={0} className="w-0"/> {/* Spacer */}
                                ← Back
                            </button>
                        )}
                        <ResumeView 
                            history={history} 
                            onPlay={onPlay} 
                            onToggleLike={onToggleLike}
                            onAddToPlaylist={(t) => setShowAddToPlaylist(t)}
                            likedTrackIds={likedTrackIds}
                            currentTrackId={currentTrack?.id}
                            isPlaying={!!isPlaying}
                            onViewArtist={onViewArtist}
                        />
                    </div>
                )}

                {activeTab === 'IMPORTED' && (
                    <div className="pt-4 md:pt-0 h-full">
                        {isMobile && (
                             <button onClick={() => setActiveTab('OVERVIEW')} className="text-sm text-shellff-neutral hover:text-white mb-4 flex items-center gap-2">
                                ← Back
                            </button>
                        )}
                        <ImportedView 
                            tracks={importedTracks} 
                            onRefresh={() => localContentService.getAllTracks().then(setImportedTracks)}
                            onPlay={onPlay}
                            likedTrackIds={likedTrackIds}
                            onToggleLike={onToggleLike}
                            onAddToPlaylist={(t) => setShowAddToPlaylist(t)}
                            isPlaying={!!isPlaying}
                            currentTrackId={currentTrack?.id}
                            onViewArtist={onViewArtist}
                        />
                    </div>
                )}
            </div>

            {/* Modals */}
            <RedeemModal 
                isOpen={showRedeem} 
                onClose={() => { setShowRedeem(false); if(onClearInitialCode) onClearInitialCode(); }} 
                initialCode={initialRedeemCode}
                onSuccess={onRefreshData}
            />

            <CreatePlaylistModal 
                isOpen={showCreatePlaylist} 
                onClose={() => setShowCreatePlaylist(false)} 
                onCreate={handleCreatePlaylistWrapper} 
                isOnline={isOnline} 
            />

            <AddToPlaylistModal 
                track={showAddToPlaylist} 
                playlists={playlists} 
                onClose={() => setShowAddToPlaylist(null)} 
                onAddToPlaylist={handleAddToPlaylistWrapper} 
                onCreateNew={() => { setShowAddToPlaylist(null); setShowCreatePlaylist(true); }} 
            />
        </div>
    );
};
