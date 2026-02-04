
import React, { useState } from 'react';
import { Modal } from '../../components/Modal';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Plus } from 'lucide-react';
import { generatePlaylistDetails } from '../../services/intelligenceService';
import { MOCK_TRACKS } from '../../constants';
import { Playlist, Track } from '../../types';
import { CortexLogo } from '../../components/CortexLogo';

interface CreatePlaylistModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCreate: (playlist: Playlist) => void;
    isOnline: boolean;
}

export const CreatePlaylistModal: React.FC<CreatePlaylistModalProps> = ({ isOpen, onClose, onCreate, isOnline }) => {
    const [playlistMode, setPlaylistMode] = useState<'manual' | 'ai'>('manual');
    const [playlistForm, setPlaylistForm] = useState({ title: '', description: '', prompt: '' });
    const [isGenerating, setIsGenerating] = useState(false);

    const handleCreate = async () => {
        if (!isOnline && playlistMode === 'ai') return alert("AI playlist generation requires an internet connection.");
        setIsGenerating(true);
        let newPlaylist: Playlist;
        if (playlistMode === 'ai') {
            const aiData = await generatePlaylistDetails(playlistForm.prompt, MOCK_TRACKS);
            newPlaylist = { id: `pl-${Date.now()}`, title: aiData.title, description: aiData.description, coverArt: `https://ui-avatars.com/api/?name=${aiData.title}&background=random`, trackIds: aiData.trackIds, createdBy: 'me', isAiGenerated: true };
        } else {
            newPlaylist = { id: `pl-${Date.now()}`, title: playlistForm.title || 'New Playlist', description: playlistForm.description, coverArt: `https://ui-avatars.com/api/?name=${playlistForm.title}&background=random`, trackIds: [], createdBy: 'me' };
        }
        
        onCreate(newPlaylist);
        setIsGenerating(false);
        onClose();
        setPlaylistForm({ title: '', description: '', prompt: '' });
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="New Playlist">
            <div className="space-y-6">
                <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray mb-4">
                    <button onClick={() => setPlaylistMode('manual')} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${playlistMode === 'manual' ? 'bg-shellff-surface text-white' : 'text-shellff-neutral'}`}>Manual</button>
                    <button onClick={() => setPlaylistMode('ai')} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${playlistMode === 'ai' ? 'bg-shellff-purple text-white shadow-glow-purple' : 'text-shellff-neutral'}`}>
                        <span className="flex items-center justify-center gap-1"><CortexLogo size={12}/> Cortex AI</span>
                    </button>
                </div>
                {playlistMode === 'manual' ? (
                    <>
                        <Input label="Playlist Title" value={playlistForm.title} onChange={e => setPlaylistForm({...playlistForm, title: e.target.value})} placeholder="My Awesome Mix" />
                        <Input label="Description (Optional)" value={playlistForm.description} onChange={e => setPlaylistForm({...playlistForm, description: e.target.value})} />
                    </>
                ) : (
                    <>
                        <div className="bg-shellff-purple/10 border border-shellff-purple/30 p-4 rounded-xl">
                            <p className="text-sm text-white font-bold mb-1 flex items-center gap-1"><CortexLogo size={14}/> Shellff Cortex</p>
                            <p className="text-xs text-shellff-neutral">Describe the vibe, and we'll build the playlist for you.</p>
                        </div>
                        <textarea className="w-full bg-shellff-dark border border-shellff-gray rounded-xl p-3 text-white text-sm focus:border-shellff-teal outline-none h-24 resize-none" placeholder="e.g. 80s synthwave for driving at night..." value={playlistForm.prompt} onChange={(e) => setPlaylistForm({...playlistForm, prompt: e.target.value})} />
                    </>
                )}
                <Button onClick={handleCreate} isLoading={isGenerating} className="w-full">Create Playlist</Button>
            </div>
        </Modal>
    );
};

interface AddToPlaylistModalProps {
    track: Track | null;
    playlists: Playlist[];
    onClose: () => void;
    onAddToPlaylist: (playlistId: string) => void;
    onCreateNew: () => void;
}

export const AddToPlaylistModal: React.FC<AddToPlaylistModalProps> = ({ track, playlists, onClose, onAddToPlaylist, onCreateNew }) => {
    if (!track) return null;
    return (
        <Modal isOpen={!!track} onClose={onClose} title="Add to Playlist">
            <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar">
                {playlists.map(p => (
                    <button key={p.id} onClick={() => onAddToPlaylist(p.id)} className="w-full text-left p-3 rounded-lg hover:bg-white/5 flex items-center gap-3 transition-colors border border-transparent hover:border-shellff-gray">
                        <div className="h-10 w-10 bg-shellff-gray rounded overflow-hidden"><img src={p.coverArt} className="w-full h-full object-cover" /></div>
                        <div><span className="text-white text-sm font-bold block">{p.title}</span><span className="text-shellff-neutral text-xs">{p.trackIds.length} tracks</span></div>
                    </button>
                ))}
                <Button variant="ghost" size="sm" onClick={onCreateNew} className="w-full mt-2 border-dashed border-shellff-gray"><Plus size={14} className="mr-2"/> Create New Playlist</Button>
            </div>
        </Modal>
    );
};
