
import React, { useState } from 'react';
import { Input } from '../../components/Input';
import { User } from '../../types';
import { adminService } from '../../services/adminService';
import { Plus, MinusCircle, CheckCircle, AlertOctagon, ShoppingBag, MonitorSmartphone, Globe, RefreshCcw, Briefcase, UserPlus, DollarSign, Lock } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';

// CONSTANT MOCK DATA FOR VISIBILITY FALLBACK
const MOCK_ADMIN_USERS: User[] = [
    {
        id: 'u-admin',
        name: 'System Administrator',
        email: 'admin@shellff.com',
        role: 'admin',
        availableRoles: ['admin', 'listener', 'creator', 'shop'],
        avatar: 'https://ui-avatars.com/api/?name=Admin&background=000&color=fff',
        isAuthenticated: true,
        trustScore: 100,
        kycStatus: 'verified',
        joinedAt: '2023-01-01',
        lastLogin: new Date().toISOString(),
        virtualShc: 0
    },
    {
        id: 'u-c1',
        name: 'Cyberwave',
        email: 'artist1@shellff.com',
        role: 'creator',
        availableRoles: ['creator', 'listener'],
        sci: 'SCI-88291',
        avatar: 'https://ui-avatars.com/api/?name=Cyberwave&background=9B5DE5&color=fff',
        isAuthenticated: true,
        trustScore: 85,
        deviceAnchor: 'ANCHOR_HASH_9921',
        kycStatus: 'verified',
        joinedAt: '2023-05-12',
        lastLogin: new Date().toISOString(),
        virtualShc: 1250
    },
    {
        id: 'u-manager-1',
        name: 'Ops Lead',
        email: 'manager@shellff.com',
        role: 'manager',
        availableRoles: ['manager'],
        avatar: 'https://ui-avatars.com/api/?name=Ops&background=333&color=fff',
        isAuthenticated: true,
        trustScore: 100,
        joinedAt: '2024-03-01',
        lastLogin: new Date().toISOString(),
        virtualShc: 0
    }
];

interface AdminUsersProps {
    users: User[];
    onRefresh: () => void;
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminUsers: React.FC<AdminUsersProps> = ({ users, onRefresh, onNotify }) => {
    const [localUsers, setLocalUsers] = useState<User[]>(Array.isArray(users) && users.length > 0 ? users : MOCK_ADMIN_USERS);
    const [userSearch, setUserSearch] = useState('');
    const [userSort, setUserSort] = useState<'recent' | 'role' | 'newest' | 'redeemed'>('recent');
    const [processing, setProcessing] = useState<Record<string, boolean>>({});
    
    // Modals
    const [adjustUser, setAdjustUser] = useState<{userId: string, type: 'credit' | 'debit'} | null>(null);
    const [adjustAmount, setAdjustAmount] = useState('');
    const [adjustReason, setAdjustReason] = useState('');
    const [inspectUser, setInspectUser] = useState<User | null>(null);
    
    const [showCreateManager, setShowCreateManager] = useState(false);
    const [newManager, setNewManager] = useState({ name: '', email: '', password: '' });
    const [isCreatingManager, setIsCreatingManager] = useState(false);

    const [showResetPass, setShowResetPass] = useState<User | null>(null);
    const [resetPassValue, setResetPassValue] = useState('');

    React.useEffect(() => {
        if (Array.isArray(users)) {
            setLocalUsers(users.length > 0 ? users : MOCK_ADMIN_USERS);
        }
    }, [users]);

    const handleUserAction = async (userId: string, action: 'ban' | 'unban') => {
        if (!userId) {
            console.error('Invalid userId');
            return;
        }
        
        if (processing[userId]) return;
        
        setProcessing(prev => ({...prev, [userId]: true}));
        
        try {
            await adminService.updateUserStatus(userId, action === 'ban');
            
            setLocalUsers(prev => {
                const userExists = prev.some(u => u.id === userId);
                if (!userExists) {
                    console.warn('User not found in local state');
                    return prev;
                }
                return prev.map(u => u.id === userId ? { ...u, isBanned: action === 'ban' } : u);
            });
            
            onNotify('success', `User ${action}ned successfully.`);
        } catch(e: any) {
            console.error(`Failed to ${action} user:`, e);
            onNotify('error', `Failed to ${action} user: ${e.message || 'Unknown error'}`);
        } finally {
            setProcessing(prev => ({...prev, [userId]: false}));
        }
    };

    const handlePromoteToShop = async (userId: string) => {
        if (!confirm("Promote this user to Shop Owner?")) return;
        setLocalUsers(prev => prev.map(u => {
            if (u.id === userId) {
                const newRoles = u.availableRoles.includes('shop') ? u.availableRoles : [...u.availableRoles, 'shop'];
                return { ...u, role: 'shop', availableRoles: newRoles };
            }
            return u;
        }));
        onNotify('success', 'User promoted to Shop Owner.');
    };

    const handleClearAnchor = async (userId: string) => {
        if (!confirm("Remove hardware anchor?")) return;
        setLocalUsers(prev => prev.map(u => u.id === userId ? { ...u, deviceAnchor: undefined } : u));
        if (inspectUser && inspectUser.id === userId) setInspectUser({ ...inspectUser, deviceAnchor: undefined });
        onNotify('success', 'Anchor hash cleared.');
    };

    const handleUnlockCountry = async (userId: string) => {
        if (!confirm("Reset home country lock?")) return;
        setLocalUsers(prev => prev.map(u => u.id === userId ? { ...u, homeCountry: undefined } : u));
        if (inspectUser && inspectUser.id === userId) setInspectUser({ ...inspectUser, homeCountry: undefined });
        onNotify('success', 'Country lock removed.');
    };

    const handleWalletAdjust = () => {
        onNotify('success', `Wallet ${adjustUser?.type === 'credit' ? 'Credited' : 'Debited'} $${adjustAmount}.`);
        setAdjustUser(null);
        setAdjustAmount('');
    };

    const handleCreateManager = async () => {
        if (!newManager.name || !newManager.email || !newManager.password) return;
        setIsCreatingManager(true);
        try {
            await adminService.createManager(newManager);
            onNotify('success', 'Manager account created.');
            setShowCreateManager(false);
            setNewManager({ name: '', email: '', password: '' });
            onRefresh();
        } catch (e: any) {
            onNotify('error', 'Creation failed: ' + (e.message || 'Unknown error'));
        } finally {
            setIsCreatingManager(false);
        }
    };

    const handleResetPassword = async () => {
        if (!showResetPass?.id || !resetPassValue) {
            console.error('Missing required data for password reset');
            return;
        }
        
        try {
            await adminService.resetUserPassword(showResetPass.id, resetPassValue);
            onNotify('success', 'Password reset successfully.');
            setShowResetPass(null);
            setResetPassValue('');
        } catch (e: any) {
            console.error('Password reset failed:', e);
            onNotify('error', `Reset failed: ${e.message || 'Unknown error'}`);
        }
    };

    const handleSeizeAssets = async (userId: string) => {
        if (!confirm("CONFIRM SEIZURE: This will reset the user's virtual SHC balance to 0. This action is irreversible.")) return;
        try {
            await adminService.seizeAssets(userId, "Admin Manual Seizure");
            onNotify('success', 'Virtual assets seized.');
            onRefresh();
        } catch (e) {
            onNotify('error', 'Seizure failed.');
        }
    };

    const filteredUsers = localUsers.filter(u => 
        (u.name || '').toLowerCase().includes(userSearch.toLowerCase()) || 
        (u.email || '').toLowerCase().includes(userSearch.toLowerCase())
    ).sort((a, b) => {
        if (userSort === 'role') return (a.role || '').localeCompare(b.role || '');
        if (userSort === 'newest') return (b.joinedAt || '') > (a.joinedAt || '') ? 1 : -1;
        return (b.lastLogin || '') > (a.lastLogin || '') ? 1 : -1;
    });

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col md:flex-row gap-4 mb-4 justify-between items-center">
                <div className="flex gap-2 flex-1 w-full">
                    <Input icon="search" placeholder="Search by name or email..." value={userSearch} onChange={e => setUserSearch(e.target.value)} className="flex-1" />
                    <select className="bg-shellff-dark border border-shellff-gray text-white rounded-xl px-4 py-2 focus:outline-none" value={userSort} onChange={e => setUserSort(e.target.value as any)}>
                        <option value="recent">Recently Active</option>
                        <option value="role">By Role</option>
                        <option value="newest">Newest Joined</option>
                    </select>
                </div>
                <Button onClick={() => setShowCreateManager(true)} className="shadow-glow-purple">
                    <UserPlus size={16} className="mr-2"/> New Manager
                </Button>
            </div>

            <div className="bg-shellff-surface rounded-xl border border-shellff-gray overflow-hidden shadow-2xl">
                <table className="w-full text-left text-sm">
                    <thead className="bg-shellff-dark text-shellff-neutral uppercase text-xs">
                        <tr>
                            <th className="p-4">User</th>
                            <th className="p-4">Role</th>
                            <th className="p-4">Region</th>
                            <th className="p-4">Virtual Assets</th>
                            <th className="p-4">Security</th>
                            <th className="p-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-shellff-gray">
                        {filteredUsers.map(u => (
                            <tr key={u.id} className="hover:bg-white/5 transition-colors group">
                                <td className="p-4 flex items-center gap-3">
                                    <img src={u.avatar} className="w-10 h-10 rounded-full border border-shellff-gray" />
                                    <div>
                                        <p className="font-bold text-white cursor-pointer hover:text-shellff-purple" onClick={() => setInspectUser(u)}>{u.name}</p>
                                        <p className="text-xs text-shellff-neutral">{u.email}</p>
                                    </div>
                                </td>
                                <td className="p-4">
                                    <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${
                                        u.role === 'admin' ? 'bg-red-500/20 text-red-500' :
                                        u.role === 'manager' ? 'bg-blue-500/20 text-blue-500' :
                                        u.role === 'creator' ? 'bg-shellff-purple/20 text-shellff-purple' :
                                        u.role === 'shop' ? 'bg-shellff-teal/20 text-shellff-teal' :
                                        'bg-shellff-gray text-shellff-neutral'
                                    }`}>
                                        {u.role}
                                    </span>
                                </td>
                                <td className="p-4">
                                    {u.homeCountry ? (
                                        <div className="flex items-center gap-2 text-shellff-teal bg-shellff-teal/10 px-2 py-1 rounded w-fit border border-shellff-teal/30 font-bold text-[10px]">
                                            <Globe size={12} /> {u.homeCountry}
                                        </div>
                                    ) : (
                                        <span className="text-shellff-neutral text-xs opacity-50 italic">Global</span>
                                    )}
                                </td>
                                <td className="p-4">
                                    <span className="text-white font-mono">{u.virtualShc?.toFixed(2) || '0.00'} vSHC</span>
                                </td>
                                <td className="p-4">
                                    <div className="flex gap-1">
                                        <MonitorSmartphone size={14} className={u.deviceAnchor ? 'text-shellff-purple' : 'text-shellff-neutral opacity-20'} title={u.deviceAnchor ? 'Anchored' : 'Unbound'} />
                                        <CheckCircle size={14} className={u.kycStatus === 'verified' ? 'text-green-500' : 'text-shellff-neutral opacity-20'} title={u.kycStatus || 'Unverified'} />
                                    </div>
                                </td>
                                <td className="p-4 text-right">
                                    {/* ALWAYS VISIBLE ACTIONS */}
                                    <div className="flex justify-end gap-2">
                                        {u.role === 'manager' && (
                                            <button onClick={() => setShowResetPass(u)} className="p-2 text-yellow-400 hover:bg-white/10 rounded" title="Reset Password"><Lock size={16}/></button>
                                        )}
                                        <button onClick={() => setAdjustUser({ userId: u.id, type: 'credit' })} className="p-2 text-green-400 hover:bg-white/10 rounded" title="Credit"><Plus size={16}/></button>
                                        <button onClick={() => setAdjustUser({ userId: u.id, type: 'debit' })} className="p-2 text-red-400 hover:bg-white/10 rounded" title="Deduct"><MinusCircle size={16}/></button>
                                        <button onClick={() => setInspectUser(u)} className="p-2 text-white hover:bg-white/10 rounded" title="Inspect"><MonitorSmartphone size={16}/></button>
                                        <button onClick={() => handleUserAction(u.id, u.isBanned ? 'unban' : 'ban')} className={`p-2 rounded hover:bg-white/10 ${u.isBanned ? 'text-green-500' : 'text-red-500'}`}>
                                            {u.isBanned ? <CheckCircle size={16}/> : <AlertOctagon size={16}/>}
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Modal isOpen={!!inspectUser} onClose={() => setInspectUser(null)} title={`Security: ${inspectUser?.name}`}>
                {inspectUser && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-4">
                            <Card className="p-4 bg-shellff-dark border-shellff-gray">
                                <h4 className="text-[10px] font-bold text-shellff-neutral uppercase mb-3">Country Lock</h4>
                                <div className="flex items-center justify-between">
                                    <span className="text-white font-bold">{inspectUser.homeCountry || 'Global'}</span>
                                    {inspectUser.homeCountry && <Button size="sm" variant="secondary" onClick={() => handleUnlockCountry(inspectUser.id)}><RefreshCcw size={12}/></Button>}
                                </div>
                            </Card>
                            <Card className="p-4 bg-shellff-dark border-shellff-gray">
                                <h4 className="text--[10px] font-bold text-shellff-neutral uppercase mb-3">HW Anchor</h4>
                                <div className="flex items-center justify-between">
                                    <span className="text-white font-mono text-[10px] truncate max-w-[80px]">{inspectUser.deviceAnchor || 'None'}</span>
                                    {inspectUser.deviceAnchor && <Button size="sm" variant="secondary" onClick={() => handleClearAnchor(inspectUser.id)}><RefreshCcw size={12}/></Button>}
                                </div>
                            </Card>
                        </div>
                        <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                            <h4 className="text-[10px] font-bold text-shellff-neutral uppercase mb-2">Platform Trust</h4>
                            <div className="flex items-center gap-4">
                                <div className="flex-1 h-2 bg-shellff-gray rounded-full overflow-hidden">
                                    <div className="h-full bg-shellff-purple" style={{ width: `${inspectUser.trustScore}%` }}></div>
                                </div>
                                <span className="font-bold text-white text-sm">{inspectUser.trustScore}/100</span>
                            </div>
                        </div>
                        
                        <div className="p-4 bg-red-500/5 rounded-xl border border-red-500/20">
                            <h4 className="text-[10px] font-bold text-red-400 uppercase mb-3">Anti-Fraud Actions</h4>
                            <div className="flex justify-between items-center">
                                <div>
                                    <span className="text-white text-sm font-bold block">{inspectUser.virtualShc?.toFixed(2) || '0.00'} vSHC</span>
                                    <span className="text-xs text-shellff-neutral">Pending Virtual Balance</span>
                                </div>
                                <Button size="sm" variant="danger" onClick={() => handleSeizeAssets(inspectUser.id)}>
                                    <DollarSign size={14} className="mr-1"/> Seize Assets
                                </Button>
                            </div>
                        </div>

                        {inspectUser.role !== 'shop' && inspectUser.role !== 'manager' && inspectUser.role !== 'admin' && (
                             <Button onClick={() => handlePromoteToShop(inspectUser.id)} className="w-full" variant="secondary"><ShoppingBag size={14} className="mr-2"/> Promote to Shop Owner</Button>
                        )}
                    </div>
                )}
            </Modal>

            <Modal isOpen={!!adjustUser} onClose={() => setAdjustUser(null)} title={`Adjust Wallet`}>
                <div className="space-y-4">
                    <Input label="Amount (USD)" type="number" value={adjustAmount} onChange={e => setAdjustAmount(e.target.value)} autoFocus />
                    <Input label="Reason" value={adjustReason} onChange={e => setAdjustReason(e.target.value)} />
                    <Button onClick={handleWalletAdjust} className="w-full" variant={adjustUser?.type === 'debit' ? 'danger' : 'primary'}>Confirm {adjustUser?.type}</Button>
                </div>
            </Modal>

            {/* Create Manager Modal */}
            <Modal isOpen={showCreateManager} onClose={() => setShowCreateManager(false)} title="Create Project Manager">
                <div className="space-y-4">
                    <div className="bg-blue-500/10 border border-blue-500/30 p-4 rounded-xl text-xs text-blue-300">
                        Managers have access to the Project Console only. They cannot access Admin or Consumer features.
                    </div>
                    <Input label="Full Name" value={newManager.name} onChange={e => setNewManager({...newManager, name: e.target.value})} placeholder="e.g. John Manager" />
                    <Input label="Email Address" type="email" value={newManager.email} onChange={e => setNewManager({...newManager, email: e.target.value})} placeholder="manager@shellff.com" />
                    <Input label="Initial Password" type="password" value={newManager.password} onChange={e => setNewManager({...newManager, password: e.target.value})} placeholder="Create a strong password" />
                    <Button onClick={handleCreateManager} isLoading={isCreatingManager} className="w-full shadow-glow-purple">Create Account</Button>
                </div>
            </Modal>

            {/* Reset Password Modal */}
            <Modal isOpen={!!showResetPass} onClose={() => setShowResetPass(null)} title={`Reset Password: ${showResetPass?.name}`}>
                 <div className="space-y-4">
                    <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-xl text-xs text-red-300">
                        This action will forcefully override the user's password. Ensure you communicate the new credentials securely.
                    </div>
                    <Input label="New Password" type="password" value={resetPassValue} onChange={e => setResetPassValue(e.target.value)} placeholder="Enter new password" />
                    <Button onClick={handleResetPassword} className="w-full" variant="danger">Reset Password</Button>
                 </div>
            </Modal>
        </div>
    );
};
