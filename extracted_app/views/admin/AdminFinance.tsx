
import React, { useState } from 'react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { Wallet, Copy, CreditCard, RefreshCw, Download, TrendingUp, Flame } from 'lucide-react';
import { AdminDashboardStats, WithdrawalConfig } from '../../types';
import { adminService } from '../../services/adminService';
import { apiClient } from '../../services/api';

interface AdminFinanceProps {
    dashboardStats: AdminDashboardStats | null;
    hotWallet: { address: string; solBalance: number } | null;
    withdrawalConfig: WithdrawalConfig;
    codeStats: any;
    onRefresh: () => void;
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminFinance: React.FC<AdminFinanceProps> = ({ dashboardStats, hotWallet, withdrawalConfig, onRefresh, onNotify }) => {
    const [showSweepModal, setShowSweepModal] = useState(false);
    const [sweepDestination, setSweepDestination] = useState('');
    const [voucherForm, setVoucherForm] = useState({ amount: '10', currency: 'USD' });
    const [generatedCode, setGeneratedCode] = useState('');
    const [localWithdrawalConfig, setLocalWithdrawalConfig] = useState(withdrawalConfig);
    const [projectedRate, setProjectedRate] = useState(0.01);
    const [isUpdatingRate, setIsUpdatingRate] = useState(false);

    const handleSweepWallet = async () => {
        if (!sweepDestination || !hotWallet?.solBalance) return;
        try {
            await adminService.sweepHotWallet(hotWallet.solBalance, sweepDestination);
            onNotify('success', 'Sweep initiated.');
            setShowSweepModal(false);
        } catch (e) {
            onNotify('error', 'Sweep failed.');
        }
    };

    const handleSaveWithdrawalConfig = async () => {
        try {
            await adminService.updateSystemConfig({ withdrawalConfig: localWithdrawalConfig });
            onNotify('success', 'Withdrawal limits updated.');
        } catch (e) { onNotify('error', 'Failed.'); }
    };

    const handleGenerateVoucher = async () => {
        try {
            const res = await adminService.createVoucher(Number(voucherForm.amount), voucherForm.currency) as any;
            setGeneratedCode(res.code);
            onNotify('success', 'Voucher generated successfully.');
        } catch (e) { onNotify('error', "Failed."); }
    };

    const handleAdjustRevenue = async (stream: 'publishing' | 'barcode') => {
        const amount = prompt(`Enter amount to adjust ${stream} revenue (use negative to debit):`);
        if (amount) {
            try {
                const val = parseFloat(amount);
                await adminService.adjustPlatformRevenue(stream, Math.abs(val), val > 0 ? 'credit' : 'debit');
                onNotify('success', 'Adjustment complete.');
                onRefresh();
            } catch (e) {
                onNotify('error', 'Adjustment failed.');
            }
        }
    };
    
    const handleUpdateRate = async () => {
        setIsUpdatingRate(true);
        try {
            await adminService.updateSystemConfig({ projectedExchangeRate: projectedRate });
            onNotify('success', 'Exchange rate updated. Users notified.');
        } catch(e) {
             onNotify('error', 'Failed to update rate.');
        } finally {
            setIsUpdatingRate(false);
        }
    };
    
    const handleDownloadSnapshot = async () => {
        try {
            // Need direct access to axios response for blob download, usually handled via specialized service or window open
            // Here we use window.open for simplicity if auth cookie works, else fetch blob
             window.open(`${import.meta.env.VITE_API_URL}/admin/finance/airdrop-snapshot`, '_blank');
             onNotify('success', 'Snapshot downloading...');
        } catch (e) {
            onNotify('error', 'Download failed.');
        }
    };

    return (
        <div className="space-y-8">
            {/* Treasury Card */}
            <Card className="p-6 bg-gradient-to-r from-shellff-dark to-purple-900/10 border-purple-500/20">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2"><Wallet size={24}/> Treasury Hot Wallet</h3>
                    <Button size="sm" onClick={() => setShowSweepModal(true)} disabled={!hotWallet?.solBalance}>Sweep to Cold Storage</Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Public Address</p>
                        <div className="flex items-center gap-2 font-mono bg-black/30 p-2 rounded text-sm">
                            <span className="truncate">{hotWallet?.address || 'Loading...'}</span>
                            <Copy size={14} className="cursor-pointer hover:text-white" onClick={() => navigator.clipboard.writeText(hotWallet?.address || '')} />
                        </div>
                    </div>
                    <div>
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Available Balance</p>
                        <p className="text-3xl font-bold text-white">{(hotWallet?.solBalance ?? 0).toFixed(4)} <span className="text-sm font-normal text-shellff-teal">SOL</span></p>
                    </div>
                </div>
            </Card>
            
            {/* Token Economy Control */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <Card className="p-6">
                     <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><TrendingUp size={18} className="text-shellff-teal"/> Token Valuation</h3>
                     <div className="space-y-4">
                         <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray flex justify-between items-center">
                             <div>
                                 <p className="text-xs text-shellff-neutral">Projected Rate</p>
                                 <p className="text-white font-bold">100 vSHC = {projectedRate} USD</p>
                             </div>
                             <div className="w-24">
                                 <Input type="number" step="0.01" value={projectedRate} onChange={e => setProjectedRate(parseFloat(e.target.value))} />
                             </div>
                         </div>
                         <Button className="w-full" onClick={handleUpdateRate} isLoading={isUpdatingRate}>Broadcast Rate Update</Button>
                     </div>
                 </Card>
                 
                 <Card className="p-6">
                     <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Flame size={18} className="text-red-500"/> Burn & Airdrop</h3>
                     <div className="space-y-4">
                         <div className="grid grid-cols-2 gap-4 text-center">
                             <div className="bg-shellff-dark p-3 rounded-lg border border-shellff-gray">
                                 <p className="text-xs text-shellff-neutral">Total Mined</p>
                                 <p className="font-mono text-white text-lg">1.2M</p>
                             </div>
                             <div className="bg-shellff-dark p-3 rounded-lg border border-shellff-gray">
                                 <p className="text-xs text-shellff-neutral">Total Burned</p>
                                 <p className="font-mono text-red-400 text-lg">450K</p>
                             </div>
                         </div>
                         <Button variant="secondary" className="w-full" onClick={handleDownloadSnapshot}>
                             <Download size={16} className="mr-2"/> Download Airdrop Snapshot
                         </Button>
                     </div>
                 </Card>
            </div>

            <Card className="p-6">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2"><CreditCard size={18}/> Withdrawal Limits</h3>
                    <Button size="sm" onClick={handleSaveWithdrawalConfig}>Save Limits</Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <Input label="Minimum Withdrawal ($)" type="number" value={localWithdrawalConfig.minWithdrawal} onChange={e => setLocalWithdrawalConfig({...localWithdrawalConfig, minWithdrawal: parseFloat(e.target.value)})} />
                    <Input label="Unverified Limit ($/Month)" type="number" value={localWithdrawalConfig.unverifiedLimit} onChange={e => setLocalWithdrawalConfig({...localWithdrawalConfig, unverifiedLimit: parseFloat(e.target.value)})} />
                    <Input label="Verified Limit ($/Month)" type="number" value={localWithdrawalConfig.verifiedLimit} onChange={e => setLocalWithdrawalConfig({...localWithdrawalConfig, verifiedLimit: parseFloat(e.target.value)})} />
                </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="p-6">
                    <p className="text-xs text-shellff-neutral uppercase">Gross Revenue</p>
                    <p className="text-3xl font-bold text-white">${(dashboardStats?.totalRevenue ?? 0).toLocaleString()}</p>
                </Card>
                <Card className="p-6 border-l-4 border-l-purple-500">
                    <p className="text-xs text-shellff-neutral uppercase">Publishing Fees</p>
                    <div className="flex justify-between items-end">
                        <p className="text-2xl font-bold text-white">${(dashboardStats?.publishing?.available ?? 0).toLocaleString()}</p>
                        <Button size="sm" variant="ghost" className="text-xs h-6 px-2" onClick={() => handleAdjustRevenue('publishing')}>Adjust</Button>
                    </div>
                </Card>
                <Card className="p-6 border-l-4 border-l-teal-500">
                    <p className="text-xs text-shellff-neutral uppercase">Barcode Fees</p>
                    <div className="flex justify-between items-end">
                        <p className="text-2xl font-bold text-white">${(dashboardStats?.barcode?.available ?? 0).toLocaleString()}</p>
                        <Button size="sm" variant="ghost" className="text-xs h-6 px-2" onClick={() => handleAdjustRevenue('barcode')}>Adjust</Button>
                    </div>
                </Card>
            </div>

            <div className="grid grid-cols-1 gap-8">
                <div>
                    <h3 className="text-xl font-bold text-white mb-4">Generate Voucher</h3>
                    <Card className="p-6">
                        <div className="flex gap-4 items-end">
                            <Input label="Amount" type="number" value={voucherForm.amount} onChange={e => setVoucherForm({...voucherForm, amount: e.target.value})} />
                            <div className="w-32">
                                <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Currency</label>
                                <select className="w-full bg-shellff-surface border border-shellff-gray text-white rounded-xl px-4 py-3 focus:outline-none" value={voucherForm.currency} onChange={e => setVoucherForm({...voucherForm, currency: e.target.value})}>
                                    <option value="USD">USD</option>
                                    <option value="SHC">SHC</option>
                                </select>
                            </div>
                            <Button onClick={handleGenerateVoucher}>Generate</Button>
                        </div>
                        {generatedCode && (
                            <div className="mt-4 p-4 bg-green-500/10 border border-green-500 rounded-xl text-center">
                                <p className="text-xs text-green-400 font-bold uppercase mb-1">Voucher Created</p>
                                <p className="text-2xl font-mono text-white tracking-widest">{generatedCode}</p>
                            </div>
                        )}
                    </Card>
                </div>
            </div>

            <Modal isOpen={showSweepModal} onClose={() => setShowSweepModal(false)} title="Sweep Treasury">
                <div className="space-y-4">
                    <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-center">
                        <p className="text-xs text-shellff-neutral uppercase">Available to Sweep</p>
                        <p className="text-2xl font-bold text-white">{(hotWallet?.solBalance ?? 0).toFixed(4)} SOL</p>
                    </div>
                    <Input label="Destination Address (Cold Storage)" placeholder="Solana Wallet Address" value={sweepDestination} onChange={e => setSweepDestination(e.target.value)} />
                    <Button onClick={handleSweepWallet} className="w-full" disabled={!sweepDestination}>Initialize Transfer</Button>
                </div>
            </Modal>
        </div>
    );
};
