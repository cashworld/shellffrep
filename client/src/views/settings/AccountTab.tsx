
import React, { useState } from 'react';
import { User } from '../../types';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { UploadField } from '../../components/UploadField';
import { Shield, Lock, Download, Trash2, Check, Smartphone, AlertTriangle } from 'lucide-react';
import { userService } from '../../services/userService';
import { complianceService } from '../../services/complianceService';

interface AccountTabProps {
    user: User;
    onUpdateUser: (user: User) => void;
    onLogout: () => void;
    showToast: (type: 'success' | 'error', msg: string) => void;
}

export const AccountTab: React.FC<AccountTabProps> = ({ user, onUpdateUser, onLogout, showToast }) => {
    const [passwords, setPasswords] = useState({ current: '', new: '', confirm: '' });
    const [isSavingPass, setIsSavingPass] = useState(false);
    
    // KYC State
    const [showKycModal, setShowKycModal] = useState(false);
    const [kycFile, setKycFile] = useState<File | null>(null);
    const [isUploadingKyc, setIsUploadingKyc] = useState(false);

    // Data State
    const [isExporting, setIsExporting] = useState(false);

    const handlePasswordChange = async () => {
        if (passwords.new !== passwords.confirm) {
            return showToast('error', 'New passwords do not match');
        }
        setIsSavingPass(true);
        try {
            await userService.changePassword(passwords.current, passwords.new);
            showToast('success', 'Password changed successfully');
            setPasswords({ current: '', new: '', confirm: '' });
        } catch (e) {
            showToast('error', 'Failed to change password');
        } finally {
            setIsSavingPass(false);
        }
    };

    const handleKycSubmit = async () => {
        if (!kycFile) return;
        setIsUploadingKyc(true);
        try {
            await complianceService.submitKyc(kycFile, 'id_card');
            showToast('success', 'Documents submitted for review');
            setShowKycModal(false);
            setKycFile(null);
            onUpdateUser({ ...user, kycStatus: 'pending' });
        } catch (e) {
            showToast('error', 'Upload failed. Please try again.');
        } finally {
            setIsUploadingKyc(false);
        }
    };

    const handleDataExport = async () => {
        setIsExporting(true);
        try {
            await complianceService.requestExport(user.id, user.email || 'user@email.com');
            showToast('success', 'Export started. Check your email.');
        } catch (e) {
            showToast('error', 'Export request failed');
        } finally {
            setIsExporting(false);
        }
    };

    const handleDeleteAccount = async () => {
        const confirmText = prompt("Type 'DELETE' to confirm account deletion. This cannot be undone.");
        if (confirmText === 'DELETE') {
            await complianceService.requestDeletion(user.id);
            onLogout();
        }
    };

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Password Management */}
            <Card className="p-6">
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Lock size={18}/> Password</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                    <Input label="Current Password" type="password" value={passwords.current} onChange={e => setPasswords({...passwords, current: e.target.value})} />
                    <Input label="New Password" type="password" value={passwords.new} onChange={e => setPasswords({...passwords, new: e.target.value})} />
                    <Input label="Confirm New" type="password" value={passwords.confirm} onChange={e => setPasswords({...passwords, confirm: e.target.value})} />
                </div>
                <div className="flex justify-end">
                    <Button size="sm" onClick={handlePasswordChange} isLoading={isSavingPass} disabled={!passwords.current || !passwords.new}>Update Password</Button>
                </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Verification Card */}
                <Card className="p-6 h-full flex flex-col justify-between">
                    <div>
                        <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2"><Shield size={18}/> Verification (KYC)</h3>
                        <p className="text-xs text-shellff-neutral mb-4">Required for native withdrawals and shop features.</p>
                    </div>
                    <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-center">
                        <p className="text-xs text-shellff-neutral uppercase mb-2">Current Status</p>
                        {user.kycStatus === 'verified' ? (
                            <span className="inline-flex items-center gap-2 px-3 py-1 bg-green-500/10 text-green-500 rounded-full font-bold text-sm border border-green-500/20">
                                <Check size={14}/> Verified
                            </span>
                        ) : user.kycStatus === 'pending' ? (
                            <span className="inline-flex items-center gap-2 px-3 py-1 bg-yellow-500/10 text-yellow-500 rounded-full font-bold text-sm border border-yellow-500/20">
                                In Review
                            </span>
                        ) : (
                            <Button size="sm" variant="secondary" onClick={() => setShowKycModal(true)} className="w-full">Start Verification</Button>
                        )}
                    </div>
                </Card>

                {/* Hardware Anchor Card */}
                <Card className="p-6 h-full flex flex-col justify-between">
                    <div>
                        <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2"><Smartphone size={18}/> Device Anchor</h3>
                        <p className="text-xs text-shellff-neutral mb-4">Hardware binding protects your account from unauthorized farming.</p>
                    </div>
                    <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-center">
                        <p className="text-xs text-shellff-neutral uppercase mb-2">Primary Device Hash</p>
                        <p className="font-mono text-sm text-white truncate max-w-[200px] mx-auto bg-black/30 p-1 rounded">
                            {user.deviceAnchor ? user.deviceAnchor : 'Not Bound'}
                        </p>
                    </div>
                </Card>
            </div>

            {/* Danger Zone */}
            <div className="p-6 border border-red-900/30 bg-red-900/5 rounded-2xl">
                <h3 className="text-lg font-bold text-red-500 mb-4 flex items-center gap-2"><AlertTriangle size={18}/> Danger Zone</h3>
                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="text-sm text-shellff-neutral">
                        <p>Manage your personal data rights or permanently delete your account.</p>
                    </div>
                    <div className="flex gap-4">
                        <Button variant="secondary" onClick={handleDataExport} isLoading={isExporting} className="border-shellff-gray hover:border-white">
                            <Download size={16} className="mr-2"/> Export Data
                        </Button>
                        <Button variant="danger" onClick={handleDeleteAccount}>
                            <Trash2 size={16} className="mr-2"/> Delete Account
                        </Button>
                    </div>
                </div>
            </div>

            {/* KYC Modal */}
            <Modal isOpen={showKycModal} onClose={() => setShowKycModal(false)} title="Identity Verification">
                <div className="space-y-6">
                    <div className="bg-blue-500/10 border border-blue-500/30 p-4 rounded-xl">
                        <p className="text-sm text-blue-200">Shellff uses a decentralized AI verification engine. Your data is processed locally within the privacy enclave.</p>
                    </div>
                    <UploadField 
                        label="Government ID (Front)" 
                        accept="image/*" 
                        type="image" 
                        onChange={setKycFile} 
                    />
                    <Button onClick={handleKycSubmit} isLoading={isUploadingKyc} disabled={!kycFile} className="w-full">
                        Submit Documents
                    </Button>
                </div>
            </Modal>
        </div>
    );
};
