




import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Input } from './Input';
import { UploadField } from './UploadField';
import { Check, UploadCloud, Mic2, Video, BookOpen } from 'lucide-react';
import { TaxonomyNode, User } from '../types';
import { catalogService } from '../services/catalogService';
import { authService } from '../services/authService';

interface CreatorOnboardingModalProps {
    isOpen: boolean;
    onClose: () => void;
    onComplete: (data: { artistName: string, avatar: File | null, focus: string, genre: string, handle?: string }) => void;
    currentUser?: User; // Pass current user to pre-fill handle
}

export const CreatorOnboardingModal: React.FC<CreatorOnboardingModalProps> = ({ isOpen, onClose, onComplete, currentUser }) => {
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState<{
        artistName: string;
        handle: string;
        avatar: File | null;
        focus: 'MUSIC' | 'MOVIE' | 'AUDIOBOOK';
        genre: string;
        legal: boolean;
        split: boolean;
    }>({
        artistName: '',
        handle: currentUser?.handle || '', // Pre-fill with existing listener handle
        avatar: null,
        focus: 'MUSIC',
        genre: '',
        legal: false,
        split: false
    });
    
    const [genres, setGenres] = useState<TaxonomyNode[]>([]);

    useEffect(() => {
        if (formData.focus) {
            catalogService.getGenres(formData.focus).then(setGenres);
        }
    }, [formData.focus]);

    // Update handle if user prop changes and form is empty (safety sync)
    useEffect(() => {
        if (currentUser?.handle && !formData.handle) {
            setFormData(prev => ({...prev, handle: currentUser.handle || '' }));
        }
    }, [currentUser]);

    const handleNext = async () => {
        if (step === 1 && (!formData.artistName)) return alert("Artist Name required");
        // Handle is optional but encouraged
        
        // Validate handle format
        if (step === 1 && formData.handle && !formData.handle.startsWith('@')) {
             setFormData(prev => ({...prev, handle: '@' + prev.handle}));
        }

        if (step === 2 && !formData.genre) return alert("Genre required");
        if (step === 3 && (!formData.legal || !formData.split)) return alert("You must agree to the terms.");
        
        if (step < 3) {
            setStep(prev => prev + 1);
        } else {
             onComplete({
                artistName: formData.artistName,
                avatar: formData.avatar,
                focus: formData.focus,
                genre: formData.genre,
                handle: formData.handle
            });
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Activate Creator Studio">
            <div className="space-y-6 min-h-[400px] flex flex-col">
                {/* Progress */}
                <div className="flex justify-between mb-4 px-8">
                    {[1, 2, 3].map(i => (
                        <div key={i} className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all ${step >= i ? 'bg-shellff-purple border-shellff-purple text-white' : 'border-shellff-gray text-shellff-neutral'}`}>
                            {i}
                        </div>
                    ))}
                </div>

                <div className="flex-1">
                    {step === 1 && (
                        <div className="space-y-6 animate-fade-in">
                            <div className="text-center">
                                <h3 className="text-xl font-bold text-white">Identity & Brand</h3>
                                <p className="text-sm text-shellff-neutral">How will you appear to fans?</p>
                            </div>
                            
                            <UploadField label="Studio Avatar" accept="image/*" type="image" onChange={f => setFormData({...formData, avatar: f})} />
                            <Input label="Creator / Artist Name" value={formData.artistName} onChange={e => setFormData({...formData, artistName: e.target.value})} placeholder="e.g. Cyberwave" />
                            <Input label="Studio Handle (@)" value={formData.handle} onChange={e => setFormData({...formData, handle: e.target.value})} placeholder="@cyberwave" />
                            <p className="text-xs text-shellff-neutral -mt-4">Keep your existing handle or set a new one for your artist brand.</p>
                        </div>
                    )}

                    {step === 2 && (
                        <div className="space-y-6 animate-fade-in">
                            <div className="text-center">
                                <h3 className="text-xl font-bold text-white">Content Classification</h3>
                                <p className="text-sm text-shellff-neutral">Help Shellff Cortex categorize your initial vibe.</p>
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                                {[
                                    { id: 'MUSIC', label: 'Music', icon: Mic2 },
                                    { id: 'MOVIE', label: 'Video', icon: Video },
                                    { id: 'AUDIOBOOK', label: 'Books', icon: BookOpen }
                                ].map(t => (
                                    <button
                                        key={t.id}
                                        onClick={() => setFormData({...formData, focus: t.id as any, genre: ''})}
                                        className={`p-4 rounded-xl border flex flex-col items-center gap-2 transition-all ${formData.focus === t.id ? 'bg-shellff-purple/20 border-shellff-purple text-white' : 'bg-shellff-dark border-shellff-gray text-shellff-neutral hover:bg-white/5'}`}
                                    >
                                        <t.icon size={24}/>
                                        <span className="text-xs font-bold uppercase">{t.label}</span>
                                    </button>
                                ))}
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Primary Genre</label>
                                <select 
                                    className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-4 py-3 text-white outline-none focus:border-shellff-purple"
                                    value={formData.genre}
                                    onChange={e => setFormData({...formData, genre: e.target.value})}
                                >
                                    <option value="">Select Genre...</option>
                                    {genres.map(g => (
                                        <option key={g.id} value={g.label}>{g.label}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="space-y-6 animate-fade-in">
                             <div className="text-center">
                                <h3 className="text-xl font-bold text-white">Rights & Agreements</h3>
                                <p className="text-sm text-shellff-neutral">Legal compliance required for monetization.</p>
                            </div>

                            <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray max-h-40 overflow-y-auto text-xs text-shellff-neutral leading-relaxed">
                                <p className="font-bold text-white mb-2">Shellff Distribution Agreement</p>
                                <p>By activating your studio, you confirm that:</p>
                                <ul className="list-disc pl-4 space-y-1 mt-1">
                                    <li>You own or control 100% of the rights to content you upload.</li>
                                    <li>You agree to the 70/30 Royalty Split (Creator/Platform) standard.</li>
                                    <li>You understand S2E rewards are subject to anti-fraud verification.</li>
                                </ul>
                            </div>

                            <div className="space-y-3">
                                <div className="flex items-center gap-3 p-3 bg-shellff-surface rounded-lg cursor-pointer" onClick={() => setFormData({...formData, legal: !formData.legal})}>
                                    <div className={`w-5 h-5 rounded border flex items-center justify-center ${formData.legal ? 'bg-shellff-purple border-shellff-purple' : 'border-shellff-gray'}`}>
                                        {formData.legal && <Check size={14} className="text-white"/>}
                                    </div>
                                    <span className="text-sm text-white">I certify I own rights to my content.</span>
                                </div>
                                <div className="flex items-center gap-3 p-3 bg-shellff-surface rounded-lg cursor-pointer" onClick={() => setFormData({...formData, split: !formData.split})}>
                                    <div className={`w-5 h-5 rounded border flex items-center justify-center ${formData.split ? 'bg-shellff-purple border-shellff-purple' : 'border-shellff-gray'}`}>
                                        {formData.split && <Check size={14} className="text-white"/>}
                                    </div>
                                    <span className="text-sm text-white">I agree to the Royalty Split terms.</span>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="pt-4 border-t border-shellff-gray flex justify-between">
                    <Button variant="ghost" onClick={step === 1 ? onClose : () => setStep(step - 1)}>
                        {step === 1 ? 'Cancel' : 'Back'}
                    </Button>
                    <Button onClick={handleNext} className="px-8 shadow-glow-purple">
                        {step === 3 ? 'Initialize Studio' : 'Next Step'}
                    </Button>
                </div>
            </div>
        </Modal>
    );
};
