
import React, { useState, useEffect } from 'react';
import { User, GhostIdentity } from '../../types';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { UploadField } from '../../components/UploadField';
import { Ghost, Plus, Trash2, Info, User as UserIcon } from 'lucide-react';
import { apiClient } from '../../services/api';
import { uploadService } from '../../services/uploadService';

interface IdentitiesTabProps {
    user: User;
    showToast: (type: 'success' | 'error', msg: string) => void;
}

export const IdentitiesTab: React.FC<IdentitiesTabProps> = ({ user, showToast }) => {
    const [ghosts, setGhosts] = useState<GhostIdentity[]>([]);
    const [isCreating, setIsCreating] = useState(false);
    const [newGhost, setNewGhost] = useState({ handle: '', displayName: '', avatar: null as File | null });

    useEffect(() => {
        loadGhosts();
    }, []);

    const loadGhosts = async () => {
        try {
            const data = await apiClient.get<GhostIdentity[]>('/users/ghosts');
            setGhosts(Array.isArray(data) ? data : []);
        } catch (e) {
            console.error(e);
        }
    };

    const handleCreate = async () => {
        if (!newGhost.handle || !newGhost.displayName) return showToast('error', 'Fill required fields');
        
        setIsCreating(true);
        try {
            let avatarUrl = `https://ui-avatars.com/api/?name=${newGhost.displayName}&background=000&color=fff`;
            if (newGhost.avatar) {
                avatarUrl = await uploadService.uploadLargeFile(newGhost.avatar, 'image');
            }

            await apiClient.post('/users/ghosts', {
                handle: newGhost.handle,
                displayName: newGhost.displayName,
                avatar: avatarUrl
            });
            
            showToast('success', 'Ghost Identity Created');
            setNewGhost({ handle: '', displayName: '', avatar: null });
            loadGhosts();
        } catch (e: any) {
            showToast('error', e.message || 'Creation failed');
        } finally {
            setIsCreating(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Permanently delete this identity? This action cannot be undone.')) return;
        try {
            await apiClient.delete(`/users/ghosts/${id}`);
            showToast('success', 'Identity removed');
            loadGhosts();
        } catch (e) {
            showToast('error', 'Deletion failed');
        }
    };

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Info Banner */}
            <div className="p-5 bg-shellff-dark border-l-4 border-l-shellff-teal rounded-r-xl border-y border-r border-shellff-gray flex items-start gap-4">
                <div className="p-2 bg-shellff-teal/10 rounded-full text-shellff-teal shrink-0">
                    <Ghost size={24} />
                </div>
                <div>
                    <h3 className="text-white font-bold text-sm">Privacy & Persona Management</h3>
                    <p className="text-xs text-shellff-neutral mt-1 leading-relaxed max-w-2xl">
                        Ghost Identities allow you to engage in the feed pseudonymously without linking back to your main listener profile. 
                        Ghosts cannot gain followers or be verified, but they protect your main identity when commenting or reposting.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Create Form */}
                <Card className="p-6">
                    <h4 className="font-bold text-white mb-4 flex items-center gap-2">
                        <Plus size={18} className="text-shellff-purple"/> Create New Identity
                    </h4>
                    <div className="space-y-4">
                        <Input 
                            label="Ghost Handle" 
                            placeholder="@ShadowUser" 
                            value={newGhost.handle} 
                            onChange={e => setNewGhost({...newGhost, handle: e.target.value})} 
                        />
                        <Input 
                            label="Display Name" 
                            placeholder="Shadow User" 
                            value={newGhost.displayName} 
                            onChange={e => setNewGhost({...newGhost, displayName: e.target.value})} 
                        />
                        <UploadField 
                            label="Ghost Avatar (Optional)" 
                            accept="image/*" 
                            type="image" 
                            onChange={f => setNewGhost({...newGhost, avatar: f})} 
                        />
                        <Button 
                            onClick={handleCreate} 
                            isLoading={isCreating} 
                            className="w-full mt-2"
                            disabled={!newGhost.handle || !newGhost.displayName}
                        >
                            Summon Ghost
                        </Button>
                        <p className="text-[10px] text-shellff-neutral text-center mt-2">
                            Limit: {ghosts.length} / 2 active ghosts.
                        </p>
                    </div>
                </Card>

                {/* Existing Identities */}
                <div>
                    <h4 className="font-bold text-white mb-4 flex items-center gap-2">
                        <UserIcon size={18} className="text-shellff-teal"/> Active Identities
                    </h4>
                    <div className="space-y-3">
                        {ghosts.map(ghost => (
                            <div key={ghost.id} className="p-4 bg-shellff-surface rounded-xl border border-shellff-gray flex items-center gap-4 group hover:border-shellff-teal transition-colors">
                                <img src={ghost.avatar} className="w-12 h-12 rounded-full object-cover border border-white/10" />
                                <div className="flex-1 min-w-0">
                                    <h5 className="font-bold text-white text-sm truncate">{ghost.displayName}</h5>
                                    <p className="text-xs text-shellff-teal font-mono truncate">{ghost.handle}</p>
                                </div>
                                <button 
                                    onClick={() => handleDelete(ghost.id)} 
                                    className="p-2 text-shellff-neutral hover:text-red-500 hover:bg-white/5 rounded-lg transition-colors"
                                    title="Delete Identity"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        ))}
                        
                        {ghosts.length === 0 && (
                            <div className="p-10 text-center border-2 border-dashed border-shellff-gray rounded-2xl">
                                <Ghost size={32} className="mx-auto mb-3 text-shellff-neutral opacity-30" />
                                <p className="text-shellff-neutral text-sm">No ghost identities found.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
