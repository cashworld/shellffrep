
import React, { useState } from 'react';
import { Card } from '../../components/Card';
import { Plus, MinusCircle, Lock } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { adminService } from '../../services/adminService';
import { WalletBalance, AdFinanceStats } from '../../types';

interface AdminAdFinanceProps {
    stats: AdFinanceStats | null;
    creatorWallets: (WalletBalance & { userId: string })[];
    onRefresh: () => void;
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminAdFinance: React.FC<AdminAdFinanceProps> = ({ stats, creatorWallets, onRefresh, onNotify }) => {
    const [adjustUser, setAdjustUser] = useState<{userId: string, type: 'credit' | 'debit' | 'freeze' | 'unfreeze'} | null>(null);
    const [amount, setAmount] = useState('');
    const [reason, setReason] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);

    const handleSubmit = async () => {
        if (!adjustUser) return;
        setIsProcessing(true);
        try {
            await adminService.adjustWallet(adjustUser.userId, adjustUser.type, parseFloat(amount), reason);
            onNotify('success', 'Wallet adjusted.');
            setAdjustUser(null);
            setAmount('');
            setReason('');
            onRefresh();
        } catch (e) {
            onNotify('error', 'Adjustment failed.');
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="space-y-6">
            <Card className="p-6">
                <h3 className="text-xl font-bold text-white mb-4">Ad Reconciliation</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                        <p className="text-xs text-shellff-neutral uppercase">Total Impressions</p>
                        <p className="text-2xl font-bold text-white">{(stats?.totalImpressions ?? 0).toLocaleString()}</p>
                    </div>
                    <div>
                        <p className="text-xs text-shellff-neutral uppercase">Revenue Deducted</p>
                        <p className="text-2xl font-bold text-white">${(stats?.totalRevenueDeducted ?? 0).toFixed(2)}</p>
                    </div>
                    <div>
                        <p className="text-xs text-shellff-neutral uppercase">Platform Share (20%)</p>
                        <p className="text-2xl font-bold text-green-400">${(stats?.platformShare ?? 0).toFixed(2)}</p>
                    </div>
                </div>
            </Card>

            <div>
                <h3 className="text-xl font-bold text-white mb-4">Creator Wallets</h3>
                <div className="bg-shellff-surface rounded-xl border border-shellff-gray overflow-hidden">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-shellff-dark text-xs uppercase text-shellff-neutral">
                            <tr>
                                <th className="p-3">User ID</th>
                                <th className="p-3">Available (USD)</th>
                                <th className="p-3">Locked (USD)</th>
                                <th className="p-3">Status</th>
                                <th className="p-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-shellff-gray">
                            {Array.isArray(creatorWallets) ? creatorWallets.map(w => (
                                <tr key={w.userId} className="hover:bg-white/5">
                                    <td className="p-3 font-mono">{w.userId}</td>
                                    <td className="p-3 font-bold text-white">${(w?.fiat ?? 0).toFixed(2)}</td>
                                    <td className="p-3 text-yellow-500">${(w?.softLocked ?? 0).toFixed(2)}</td>
                                    <td className="p-3">{w.isFrozen ? <span className="text-red-500 font-bold">FROZEN</span> : <span className="text-green-500">Active</span>}</td>
                                    <td className="p-3 text-right flex justify-end gap-2">
                                        <button onClick={() => setAdjustUser({ userId: w.userId, type: 'credit' })} className="p-1.5 hover:bg-white/10 rounded text-green-400"><Plus size={14}/></button>
                                        <button onClick={() => setAdjustUser({ userId: w.userId, type: 'debit' })} className="p-1.5 hover:bg-white/10 rounded text-red-400"><MinusCircle size={14}/></button>
                                        <button onClick={() => setAdjustUser({ userId: w.userId, type: w.isFrozen ? 'unfreeze' : 'freeze' })} className="p-1.5 hover:bg-white/10 rounded text-yellow-400"><Lock size={14}/></button>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={5} className="p-4 text-center text-shellff-neutral">No wallet data available.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <Modal isOpen={!!adjustUser} onClose={() => setAdjustUser(null)} title="Manage Wallet">
                <div className="space-y-4">
                    {adjustUser?.type === 'freeze' || adjustUser?.type === 'unfreeze' ? (
                        <>
                            <p className="text-white">Are you sure you want to {adjustUser?.type} this wallet?</p>
                            <Button onClick={handleSubmit} className="w-full" variant={adjustUser?.type === 'freeze' ? 'danger' : 'primary'}>Confirm</Button>
                        </>
                    ) : (
                        <>
                            <Input label="Amount" type="number" value={amount} onChange={e => setAmount(e.target.value)} />
                            <Input label="Reason / Reference" value={reason} onChange={e => setReason(e.target.value)} />
                            <Button onClick={handleSubmit} className="w-full" isLoading={isProcessing}>Process {adjustUser?.type === 'credit' ? 'Credit' : 'Debit'}</Button>
                        </>
                    )}
                </div>
            </Modal>
        </div>
    );
};
