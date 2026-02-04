
import React, { useState, useEffect } from 'react';
import { ChevronLeft, Heart, Play, Plus, Trash2, CheckCircle, UserPlus, UserCheck, Users, X } from 'lucide-react';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { Input } from '../../components/Input';
import { Track, Playlist, Artist, User } from '../../types';
import { TrackRow } from './TrackRow';
import { MOCK_TRACKS } from '../../constants';
import { catalogService } from '../../services/catalogService';
import { libraryService } from '../../services/libraryService';
import { authService } from '../../services/authService';
import { apiClient } from '../../services/api';

interface PlaylistDetailProps {
    playlist: Playlist | 'liked';
    likedTracksFull: Track[];
    importedTracks: Track[];
    onBack: () => void;
    onPlay: (track: Track, queue: Track[]) => void;
    onDeletePlaylist: (id: string) => void;
    onAddToPlaylist: (playlistId: string, trackId: string) => void;
    likedTrackIds: string[];
    onToggleLike: (track: Track) => void;
    currentTrackId?: string;
    isPlaying: boolean;
    onViewArtist?: (artist: Artist) => void;
}

export const PlaylistDetail: React.FC<PlaylistDetailProps> = ({ 
    playlist, likedTracksFull, importedTracks, onBack, onPlay, onDeletePlaylist, onAddToPlaylist, likedTrackIds, onToggleLike, currentTrackId, isPlaying, onViewArtist 
}) => {
    const [showAddTracksModal, setShowAddTracksModal] = useState(false);
    const [showCollaboratorsModal, setShowCollaboratorsModal] = useState(false);
    const [trackSearchQuery, setTrackSearchQuery] = useState('');
    const [trackSearchResults, setTrackSearchResults] = useState<Track[]>([]);
    
    // Social State
    const [isFollowed, setIsFollowed] = useState(false);
    const [followerCount, setFollowerCount] = useState(0);
    const [isProcessingFollow, setIsProcessingFollow] = useState(false);
    const [isOwner, setIsOwner] = useState(false);
    const [collaborators, setCollaborators] = useState<string[]>([]);
    
    // Collab Add
    const [collabEmail, setCollabEmail] = useState('');

    const isLikedView = playlist === 'liked';
    const allTracksPool = [...MOCK_TRACKS, ...importedTracks];
    
    // SAFE ACCESS: Check if it's actually a Playlist object before access
    const p = !isLikedView ? (playlist as Playlist) : null;
    
    const playlistData = isLikedView ? { 
        id: 'liked',
        title: 'Liked Songs', 
        description: `${likedTracksFull.length} tracks`,
        coverArt: '',
        tracks: likedTracksFull 
    } : {
        ...p!,
        tracks: p ? allTracksPool.filter(t => p.trackIds?.includes(t.id)) : []
    };

    useEffect(() => {
        if (!isLikedView && p) {
            setIsFollowed(!!p.isFollowed);
            setFollowerCount(p.followers || 0);
            setCollaborators(p.collaborators || []);

            // Check ownership
            const checkOwner = async () => {
                const user = await authService.getProfile();
                if (user && p.createdBy === user.id) {
                    setIsOwner(true);
                } else if (p.createdBy === 'me') { // Local fallback
                    setIsOwner(true);
                } else {
                    setIsOwner(false);
                }
            };
            checkOwner();
        }
    }, [playlist]);

    const handleAddTrackSearch = async (val: string) => {
        setTrackSearchQuery(val);
        if (val.length > 2) {
            const res = await catalogService.search(val);
            setTrackSearchResults(res.tracks);
        } else setTrackSearchResults([]);
    };

    const toggleFollow = async () => {
        if (isLikedView || isOwner || !p) return;
        setIsProcessingFollow(true);
        const pId = p.id;
        
        if (isFollowed) {
            const success = await libraryService.unfollowPlaylist(pId);
            if (success) {
                setIsFollowed(false);
                setFollowerCount(prev => Math.max(0, prev - 1));
            }
        } else {
            const success = await libraryService.followPlaylist(pId);
            if (success) {
                setIsFollowed(true);
                setFollowerCount(prev => prev + 1);
            }
        }
        setIsProcessingFollow(false);
    };

    const handleAddCollaborator = async () => {
        if (!collabEmail || !p) return;
        try {
            const fakeId = `u-${collabEmail.split('@')[0]}`;
            const res: any = await libraryService.addCollaborator(p.id, fakeId);
            setCollaborators(res.collaborators);
            alert(`Added ${collabEmail} as collaborator`);
            setCollabEmail('');
        } catch (e) {
            alert("Failed to add collaborator");
        }
    };

    const handleRemoveCollaborator = async (uid: string) => {
        if (!p) return;
        try {
            const res: any = await libraryService.removeCollaborator(p.id, uid);
            setCollaborators(res.collaborators);
        } catch (e) {
            alert("Failed to remove");
        }
    };

    return (
        <div className="animate-fade-in pb-10 max-w-5xl mx-auto">
            <button onClick={onBack} className="text-sm text-shellff-neutral hover:text-white mb-6 flex items-center gap-2">
                <ChevronLeft size={16}/> Back
            </button>
            
            <div className="flex flex-col md:flex-row items-end gap-6 mb-8 pb-6 border-b border-shellff-gray">
                {isLikedView ? (
                    <div className="h-40 w-40 bg-gradient-to-br from-indigo-900 to-shellff-purple rounded-xl flex items-center justify-center shadow-2xl shrink-0">
                        <Heart size={64} className="text-white fill-white" />
                    </div>
                ) : (
                    <img src={playlistData.coverArt} className="h-40 w-40 rounded-xl shadow-2xl object-cover shrink-0" />
                )}
                <div className="flex-1 w-full">
                    <div className="flex justify-between items-start">
                        <h4 className="text-xs font-bold text-shellff-neutral uppercase tracking-widest mb-1">Playlist</h4>
                        {!isLikedView && isOwner && (
                            <button onClick={() => setShowCollaboratorsModal(true)} className="text-xs text-shellff-purple hover:underline flex items-center gap-1">
                                <Users size={12}/> {collaborators.length} Collaborators
                            </button>
                        )}
                    </div>
                    <h1 className="text-4xl md:text-5xl font-display font-bold text-white mb-2 leading-tight">{playlistData.title}</h1>
                    <p className="text-sm text-shellff-neutral mb-4">{playlistData.description}</p>
                    
                    {!isLikedView && p && (
                        <div className="flex items-center gap-2 text-xs text-shellff-neutral mb-4">
                            <span>Created by <strong className="text-white">{p.createdBy === 'me' ? 'You' : p.createdBy}</strong></span>
                            <span>•</span>
                            <span>{followerCount} Likes</span>
                        </div>
                    )}

                    <div className="flex flex-wrap items-center gap-4">
                        <Button onClick={() => onPlay(playlistData.tracks[0], playlistData.tracks)} disabled={playlistData.tracks.length === 0}>
                            <span className="flex items-center gap-2"><Play size={20} fill="currentColor"/> Play</span>
                        </Button>
                        
                        {!isLikedView && (isOwner || collaborators.length > 0) && (
                            <Button variant="secondary" onClick={() => { setTrackSearchQuery(''); setTrackSearchResults([]); setShowAddTracksModal(true); }}>
                                <span className="flex items-center gap-2"><Plus size={20}/> Add Songs</span>
                            </Button>
                        )}

                        {!isLikedView && !isOwner && (
                            <Button variant="secondary" onClick={toggleFollow} disabled={isProcessingFollow} className={isFollowed ? "bg-shellff-purple/10 border-shellff-purple text-shellff-purple" : ""}>
                                <span className="flex items-center gap-2">
                                    {isFollowed ? <UserCheck size={20}/> : <UserPlus size={20}/>} 
                                    {isFollowed ? 'Following' : 'Follow'}
                                </span>
                            </Button>
                        )}

                        {!isLikedView && isOwner && (
                            <button 
                                onClick={() => { if(p && confirm('Delete playlist?')) { onDeletePlaylist(p.id); onBack(); } }}
                                className="text-shellff-neutral hover:text-red-500 transition-colors ml-auto p-2"
                                title="Delete Playlist"
                            >
                                <Trash2 size={20} />
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <div className="space-y-1">
                    {playlistData.tracks.length > 0 ? (
                        playlistData.tracks.map((track, idx) => (
                            <TrackRow 
                                key={`${track.id}-${idx}`} 
                                track={track} 
                                idx={idx} 
                                onPlay={() => onPlay(track, playlistData.tracks)}
                                isLiked={likedTrackIds.includes(track.id)}
                                onToggleLike={() => onToggleLike(track)}
                                onAddToPlaylist={() => {}} // Can't add to playlist from inside playlist detail easily without context
                                isPlaying={isPlaying && currentTrackId === track.id}
                                isCurrent={currentTrackId === track.id}
                                onViewArtist={onViewArtist}
                            />
                        ))
                    ) : (
                        <div className="p-10 text-center text-shellff-neutral">
                            <p className="mb-4">No tracks in this playlist.</p>
                            {!isLikedView && (isOwner || collaborators.length > 0) && (
                                <Button variant="ghost" onClick={() => { setTrackSearchQuery(''); setTrackSearchResults([]); setShowAddTracksModal(true); }}>
                                    Find Tracks to Add
                                </Button>
                            )}
                        </div>
                    )}
            </div>

            <Modal isOpen={showAddTracksModal} onClose={() => setShowAddTracksModal(false)} title="Add Songs to Playlist">
                <div className="space-y-4 h-[60vh] flex flex-col">
                    <Input icon="search" placeholder="Search for tracks..." value={trackSearchQuery} onChange={(e) => handleAddTrackSearch(e.target.value)} autoFocus />
                    <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2">
                        {trackSearchResults.length > 0 ? (
                            trackSearchResults.map(track => {
                                const isAlreadyAdded = p?.trackIds?.includes(track.id);
                                return (
                                    <div key={track.id} className="flex items-center justify-between p-3 hover:bg-white/5 rounded-lg border border-transparent hover:border-shellff-gray">
                                        <div className="flex items-center gap-3"><img src={track.albumArt} className="h-10 w-10 rounded object-cover" /><div><p className="text-white font-bold text-sm">{track.title}</p><p className="text-shellff-neutral text-xs">{track.artist}</p></div></div>
                                        {isAlreadyAdded ? (<span className="text-xs text-shellff-teal flex items-center gap-1"><CheckCircle size={14}/> Added</span>) : (<Button size="sm" variant="secondary" onClick={() => p && onAddToPlaylist(p.id, track.id)}>Add</Button>)}
                                    </div>
                                );
                            })
                        ) : (<div className="text-center text-shellff-neutral py-10">{trackSearchQuery ? "No tracks found." : "Search to find songs."}</div>)}
                    </div>
                </div>
            </Modal>

            <Modal isOpen={showCollaboratorsModal} onClose={() => setShowCollaboratorsModal(false)} title="Manage Collaborators">
                <div className="space-y-6">
                    <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                        <p className="text-sm text-white font-bold mb-2">Invite User</p>
                        <div className="flex gap-2">
                            <Input placeholder="User Email (e.g. bob@shellff.com)" value={collabEmail} onChange={e => setCollabEmail(e.target.value)} className="flex-1" />
                            <Button size="sm" onClick={handleAddCollaborator}>Invite</Button>
                        </div>
                    </div>
                    
                    <div>
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-3">Current Editors</p>
                        <div className="space-y-2">
                            {collaborators.map(uid => (
                                <div key={uid} className="flex justify-between items-center p-3 bg-white/5 rounded-lg">
                                    <div className="flex items-center gap-3">
                                        <div className="h-8 w-8 bg-shellff-purple/20 rounded-full flex items-center justify-center text-shellff-purple font-bold text-xs">{uid.substring(0,2).toUpperCase()}</div>
                                        <span className="text-sm text-white">{uid}</span>
                                    </div>
                                    <button onClick={() => handleRemoveCollaborator(uid)} className="text-shellff-neutral hover:text-red-500"><X size={16}/></button>
                                </div>
                            ))}
                            {collaborators.length === 0 && <p className="text-sm text-shellff-neutral italic">No collaborators yet.</p>}
                        </div>
                    </div>
                </div>
            </Modal>
        </div>
    );
};
