
import React, { useState, useEffect } from 'react';
import { DollarSign, Plus, Unlock, Flame, ShoppingBag, Globe, RefreshCw, Edit2, Download, PieChart, Settings, Shield } from 'lucide-react';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { UsdS2EConfig, TokenomicsConfig, ShcConfig, RevenueType } from '../../types';
import { exportToCSV } from '../../services/exportService';
import { adminService } from '../../services/adminService';

// HARDCODED MOCK
const STATIC_COMMISSIONS = {
    'Global': { total: 540.00, currency: 'USD' },
    'Nigeria': { total: 125000, currency: 'NGN' },
    'UK': { total: 450, currency: 'GBP' }
};

interface AdminRevenueProps {
    globalUsdConfig: UsdS2EConfig;
    tokenomicsConfig: TokenomicsConfig;
    shcConfig: ShcConfig;
    onRefresh: () => void;
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminRevenue: React.FC<AdminRevenueProps> = ({ 
    globalUsdConfig, 
    tokenomicsConfig, 
    shcConfig, 
    onRefresh, 
    onNotify 
}) => {
    // FIX: Deep merge fallback to prevent 'undefined is not an object' error
    const safeGlobalConfig = {
        minutesPerUsd: 1000,
        poolBalance: 0,
        totalLockedUsd: 0,
        incubatorSplitPercent: 30, // Default 30%
        ...globalUsdConfig,
        splits: {
            creator: 70, 
            listener: 10, 
            admin: 10, 
            remainder: 10,
            ...(globalUsdConfig?.splits || {})
        }
    };

    const [commissionStats, setCommissionStats] = useState<Record<string, { total: number, currency: string }>>(STATIC_COMMISSIONS);
    const [shieldRevenue, setShieldRevenue] = useState(1540.00); 
    const [showFundModal, setShowFundModal] = useState(false);
    const [fundAmount, setFundAmount] = useState('');
    
    const [localTokenomics, setLocalTokenomics] = useState<TokenomicsConfig>(tokenomicsConfig || {
        buybackEnabled: false,
        buybackPercent: 10,
        burnSchedule: 'daily'
    });

    const [editModalOpen, setEditModalOpen] = useState(false);
    const [editTarget, setEditTarget] = useState<{type: RevenueType, label: string, currentValue: number} | null>(null);
    const [newValue, setNewValue] = useState('');
    
    const [showSplitModal, setShowSplitModal] = useState(false);
    const [splitForm, setSplitForm] = useState(safeGlobalConfig.splits);
    const [incubatorSplit, setIncubatorSplit] = useState(safeGlobalConfig.incubatorSplitPercent);

    useEffect(() => {
        if (globalUsdConfig?.splits) {
            setSplitForm({ ...safeGlobalConfig.splits, ...globalUsdConfig.splits });
            setIncubatorSplit(globalUsdConfig.incubatorSplitPercent ?? 30);
        }
    }, [globalUsdConfig]);

    useEffect(() => {
        if (tokenomicsConfig) {
            setLocalTokenomics(tokenomicsConfig);
        }
    }, [tokenomicsConfig]);

    const handleFundGlobal = () => {
        onNotify('success', `Simulated funding: $${fundAmount}`);
        setShowFundModal(false);
        setFundAmount('');
    };

    const handleGlobalUnlock = () => {
        onNotify('success', 'Unlocked simulated distribution.');
    };

    const openEdit = (type: RevenueType, label: string, val: number) => {
        setEditTarget({ type, label, currentValue: val });
        setNewValue(val.toString());
        setEditModalOpen(true);
    };

    const confirmEdit = () => {
        if (!editTarget) return;
        if (editTarget.type === 'shop_commission') {
            setCommissionStats(prev => ({
                ...prev,
                'Global': { ...prev['Global'], total: parseFloat(newValue) }
            }));
        } else if (editTarget.type === 'shield_revenue') {
            setShieldRevenue(parseFloat(newValue));
            adminService.adjustRevenue('shield_revenue', parseFloat(newValue), 'EDIT');
        }
        onNotify('success', `${editTarget.label} updated locally.`);
        setEditModalOpen(false);
    };

    const handleSaveSplits = async () => {
        const total = splitForm.creator + splitForm.listener + splitForm.admin + splitForm.remainder;
        if (total !== 100) return onNotify('error', `Splits must equal 100% (Current: ${total}%)`);
        
        try {
            await adminService.updateSystemConfig({ 
                usdS2eConfig: { 
                    ...safeGlobalConfig, 
                    splits: splitForm,
                    incubatorSplitPercent: incubatorSplit 
                } 
            });
            onNotify('success', 'Global distribution logic updated.');
            setShowSplitModal(false);
            onRefresh();
        } catch (e) {
            onNotify('error', 'Update failed.');
        }
    };

    const handleExportAudit = (type: RevenueType, filename: string) => {
        const mockData = [
            { id: 'aud-1', type, old: 0, new: 100, action: 'SYSTEM_INFLOW', date: new Date().toISOString() },
            { id: 'aud-2', type, old: 100, new: 250, action: 'USER_PURCHASE', date: new Date().toISOString() }
        ];
        exportToCSV(mockData, filename);
        onNotify('success', 'Audit log exported.');
    };

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex justify-between items-center mb-2">
                <h3 className="text-xl font-bold text-white flex items-center gap-2"><DollarSign size={24} className="text-green-400"/> Revenue & Payouts</h3>
                <div className="flex gap-2">
                    <button onClick={onRefresh} className="p-2 bg-shellff-dark border border-shellff-gray rounded-xl text-shellff-neutral hover:text-white transition-colors">
                        <RefreshCw size={14}/>
                    </button>
                    <Button size="sm" variant="secondary" onClick={() => setShowFundModal(true)}><Plus size={14} className="mr-1"/> Fund Global Pool</Button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <Card className="p-6 border-l-4 border-l-blue-400 relative group bg-gradient-to-br from-shellff-surface to-blue-900/5">
                    <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEdit('shield_revenue', 'Chrono-Shield Revenue (Global)', shieldRevenue)} className="p-1 text-shellff-neutral hover:text-white bg-black/50 rounded"><Edit2 size={12}/></button>
                        <button onClick={() => handleExportAudit('shield_revenue', 'shield_revenue_audit')} className="p-1 text-shellff-neutral hover:text-shellff-teal bg-black/50 rounded"><Download size={12}/></button>
                    </div>
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1 flex items-center gap-1"><Shield size={10}/> Shield Revenue</p>
                    <p className="text-3xl font-bold text-blue-400">${shieldRevenue.toFixed(2)}</p>
                    <p className="text-[10px] text-shellff-neutral mt-1">Total global ad-free purchases</p>
                </Card>

                <Card className="p-6 border-l-4 border-l-yellow-500">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Pending Creator Payouts</p>
                    <p className="text-3xl font-bold text-white">${(safeGlobalConfig.totalLockedUsd ?? 0).toFixed(2)}</p>
                </Card>
                
                <Card className="p-6 border-l-4 border-l-shellff-purple relative group">
                    <button 
                        onClick={() => setShowSplitModal(true)} 
                        className="absolute top-2 right-2 p-1 text-shellff-neutral hover:text-white bg-black/50 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Configure Logic"
                    >
                        <Settings size={12}/>
                    </button>
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1 flex items-center gap-1"><PieChart size={12}/> Global Logic</p>
                    <div className="mt-2 space-y-1">
                        <div className="flex justify-between text-xs">
                            <span className="text-shellff-neutral">Creators</span>
                            <span className="text-green-400 font-bold">{safeGlobalConfig.splits.creator}%</span>
                        </div>
                        <div className="flex justify-between text-xs">
                            <span className="text-shellff-neutral">Listeners</span>
                            <span className="text-shellff-teal font-bold">{safeGlobalConfig.splits.listener}%</span>
                        </div>
                        <div className="flex justify-between text-xs">
                            <span className="text-shellff-neutral">Admin/Res</span>
                            <span className="text-white font-bold">{safeGlobalConfig.splits.admin + safeGlobalConfig.splits.remainder}%</span>
                        </div>
                    </div>
                </Card>
            </div>

            <Card className="p-6 border-shellff-teal/20">
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><ShoppingBag size={18} className="text-shellff-teal"/> Shop Commissions (Vault Sales)</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray relative group">
                        <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => openEdit('shop_commission', 'Shop Commission (Global)', commissionStats['Global']?.total || 0)} className="p-1 text-shellff-neutral hover:text-white"><Edit2 size={12}/></button>
                            <button onClick={() => handleExportAudit('shop_commission', 'shop_commission_audit')} className="p-1 text-shellff-neutral hover:text-shellff-teal"><Download size={12}/></button>
                        </div>
                        <div className="flex items-center gap-2 mb-2">
                            <Globe size={16} className="text-blue-400"/>
                            <span className="text-sm font-bold text-white">Global (USD)</span>
                        </div>
                        <p className="text-2xl font-mono text-green-400">${(commissionStats['Global']?.total || 0).toFixed(2)}</p>
                    </div>

                    {Object.entries(commissionStats).filter(([k]) => k !== 'Global').map(([country, stat]) => {
                        const s = stat as { total: number, currency: string };
                        return (
                            <div key={country} className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray relative group">
                                <button onClick={() => handleExportAudit('shop_commission', `shop_audit_${country}`)} className="absolute top-2 right-2 p-1 text-shellff-neutral hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"><Download size={12}/></button>
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="text-sm font-bold text-white">{country}</span>
                                </div>
                                <p className="text-2xl font-mono text-shellff-teal">{s.total.toLocaleString()} <span className="text-sm">{s.currency}</span></p>
                            </div>
                        );
                    })}
                </div>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <Card className="p-6">
                    <h3 className="text-lg font-bold text-white mb-4">Payout Cycle</h3>
                    <p className="text-sm text-shellff-neutral mb-6">
                        Unlocking the pool distributes available funds to creators based on their accumulated "Locked USD".
                    </p>
                    <Button onClick={handleGlobalUnlock} className="w-full bg-green-600 hover:bg-green-700 border-none">
                        <Unlock size={18} className="mr-2"/> Trigger Unlock & Distribute
                    </Button>
                </Card>

                <Card className="p-6">
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Flame size={18} className="text-orange-500"/> Buyback & Burn</h3>
                    <div className="space-y-4">
                        <div className="flex justify-between items-center">
                            <span className="text-sm text-shellff-neutral">Auto-Buyback Enabled</span>
                            <input 
                                type="checkbox" 
                                checked={localTokenomics.buybackEnabled} 
                                onChange={e => setLocalTokenomics({...localTokenomics, buybackEnabled: e.target.checked})} 
                                className="accent-shellff-purple"
                            />
                        </div>
                        <Input 
                            label="Percentage of Revenue (%)" 
                            type="number" 
                            value={localTokenomics.buybackPercent} 
                            onChange={e => setLocalTokenomics({...localTokenomics, buybackPercent: parseFloat(e.target.value)})} 
                        />
                        <Button onClick={() => onNotify('success', 'Tokenomics Saved')} className="w-full" variant="secondary">Save Tokenomics</Button>
                    </div>
                </Card>
            </div>

            <Modal isOpen={showFundModal} onClose={() => setShowFundModal(false)} title="Fund Global Pool">
                <div className="space-y-4">
                    <Input label="Amount (USD)" type="number" value={fundAmount} onChange={e => setFundAmount(e.target.value)} autoFocus />
                    <Button onClick={handleFundGlobal} className="w-full">Confirm Funding</Button>
                </div>
            </Modal>
            
            <Modal isOpen={editModalOpen} onClose={() => setEditModalOpen(false)} title={`Adjust ${editTarget?.label}`}>
                <div className="space-y-4">
                    <div className="bg-yellow-500/10 border border-yellow-500 p-3 rounded-lg text-xs text-yellow-500">
                        Warning: This will manually overwrite the ledger value. Use for corrections only.
                    </div>
                    <Input label="New Value" type="number" value={newValue} onChange={e => setNewValue(e.target.value)} />
                    <Button onClick={confirmEdit} className="w-full">Confirm Adjustment</Button>
                </div>
            </Modal>

            <Modal isOpen={showSplitModal} onClose={() => setShowSplitModal(false)} title="Configure Global Distribution">
                <div className="space-y-6">
                    <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                         <div className="flex items-center justify-between mb-2">
                             <span className="text-sm font-bold text-white">Pro-Rata Model</span>
                             <span className={`text-xs font-bold ${splitForm.creator + splitForm.listener + splitForm.admin + splitForm.remainder === 100 ? 'text-green-500' : 'text-red-500'}`}>
                                 Total: {splitForm.creator + splitForm.listener + splitForm.admin + splitForm.remainder}%
                             </span>
                         </div>
                         <div className="h-2 w-full bg-black rounded-full overflow-hidden flex">
                             <div className="h-full bg-green-500" style={{ width: `${splitForm.creator}%` }}></div>
                             <div className="h-full bg-shellff-teal" style={{ width: `${splitForm.listener}%` }}></div>
                             <div className="h-full bg-shellff-purple" style={{ width: `${splitForm.admin}%` }}></div>
                             <div className="h-full bg-gray-500" style={{ width: `${splitForm.remainder}%` }}></div>
                         </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <Input label="Creator Share (%)" type="number" value={splitForm.creator} onChange={e => setSplitForm({...splitForm, creator: parseFloat(e.target.value)})} />
                        <Input label="Listener Rewards (%)" type="number" value={splitForm.listener} onChange={e => setSplitForm({...splitForm, listener: parseFloat(e.target.value)})} />
                        <Input label="Admin Fee (%)" type="number" value={splitForm.admin} onChange={e => setSplitForm({...splitForm, admin: parseFloat(e.target.value)})} />
                        <Input label="Reserve/Remainder (%)" type="number" value={splitForm.remainder} onChange={e => setSplitForm({...splitForm, remainder: parseFloat(e.target.value)})} />
                    </div>

                    <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                        <h4 className="text-sm font-bold text-white mb-2">Incubator Routing</h4>
                        <Input 
                            label="Reserve Split (%)" 
                            type="number" 
                            value={incubatorSplit} 
                            onChange={e => setIncubatorSplit(parseFloat(e.target.value))} 
                        />
                        <p className="text-[10px] text-shellff-neutral mt-2">
                            Percentage of ad revenue from inactive regions held in reserve to incentivize future market launch.
                        </p>
                    </div>

                    <Button onClick={handleSaveSplits} className="w-full">Save Distribution Logic</Button>
                </div>
            </Modal>
        </div>
    );
};
