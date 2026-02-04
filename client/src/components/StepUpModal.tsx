
import React, { useState } from 'react';
import { Modal } from './Modal';
import { Input } from './Input';
import { Button } from './Button';
import { ShieldCheck, Lock } from 'lucide-react';
import { apiClient } from '../services/api';

interface StepUpModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    reason?: string;
}

export const StepUpModal: React.FC<StepUpModalProps> = ({ isOpen, onClose, onSuccess, reason }) => {
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleVerify = async () => {
        setIsLoading(true);
        setError('');
        try {
            // High-security endpoint that creates a 'fresh' session claim
            await apiClient.post('/auth/step-up', { password });
            onSuccess();
            onClose();
        } catch (e) {
            setError('Verification failed. Incorrect password.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Security Re-Verification">
            <div className="space-y-6 text-center">
                <div className="mx-auto w-16 h-16 bg-shellff-purple/20 text-shellff-purple rounded-full flex items-center justify-center border border-shellff-purple/50">
                    <Lock size={32} />
                </div>
                <div>
                    <h3 className="text-white text-lg font-bold">Secure Action Required</h3>
                    <p className="text-sm text-shellff-neutral mt-1">
                        {reason || "For your security, please re-enter your password to proceed with this high-risk action."}
                    </p>
                </div>

                <div className="space-y-4">
                    <Input 
                        type="password" 
                        placeholder="Confirm Password" 
                        value={password} 
                        onChange={e => setPassword(e.target.value)} 
                        autoFocus
                    />
                    {error && <p className="text-red-500 text-xs font-bold">{error}</p>}
                </div>

                <div className="flex gap-2">
                    <Button variant="ghost" className="flex-1" onClick={onClose}>Cancel</Button>
                    <Button className="flex-1" onClick={handleVerify} isLoading={isLoading} disabled={!password}>Verify Identity</Button>
                </div>
                
                <p className="text-[10px] text-shellff-neutral opacity-50">Shellff OTRC (One-Time Redemption Confirmation) Active</p>
            </div>
        </Modal>
    );
};
