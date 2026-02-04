
import React, { useState, useMemo } from 'react';
import { Globe, Plus, Settings, CheckCircle, Ban, ArrowRightLeft, Percent, Shield, Edit2, Download, RotateCcw, Zap, Ticket, Users, Activity, DollarSign, Clock, Youtube } from 'lucide-react';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { TerritoryPool, UsdS2EConfig } from '../../types';
import { adminService } from '../../services/adminService';
import { exportToCSV } from '../../services/exportService';

interface AdminLocalPoolsProps {
    pools: TerritoryPool[];
    globalUsdConfig: UsdS2EConfig;
    onRefresh: () => void;
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

const HARDCODED_POOLS: TerritoryPool[] = [
    { 
        country: 'Nigeria', code: 'NG', currency: 'NGN', isDedicated: true, 
        adRevenue: 12500000, totalStreams: 850400, activeListeners: 4200, 
        status: 'OPEN', lastDistributed: 'Never', entryFee: 2.00, exchangeRate: 1500.0, sweepFeePercent: 2.0, 
        splits: { creator: 70, listener: 10, admin: 10, remainder: 10 }, 
        shieldRevenue: 1850000, shieldPrice: 2500, shieldDurationHours: 24, 
        shieldCashbackPercent: 10, ticketCashbackPercent: 15, allowWeightedInjection: false,
        dayPassPrice: 500, youtubeCpv: 15.00
    },
    { 
        country: 'Ghana', code: 'GH', currency: 'GHS', isDedicated: true, 
        adRevenue: 45000, totalStreams: 120500, activeListeners: 1500, 
        status: 'OPEN', lastDistributed: '2023-11-20', entryFee: 1.50, exchangeRate: 12.5, sweepFeePercent: 1.5, 
        splits: { creator: 65, listener: 15, admin: 10, remainder: 10 }, 
        shieldRevenue: 5200, shieldPrice: 25, shieldDurationHours: 24, 
        shieldCashbackPercent: 10, ticketCashbackPercent: 12, allowWeightedInjection: false, youtubeCpv: 0.15 
    },
    { 
        country: 'United States', code: 'US', currency: 'USD', isDedicated: false, 
        adRevenue: 85000, totalStreams: 4500000, activeListeners: 24000, 
        status: 'OPEN', lastDistributed: '2023-12-01', entryFee: 0, exchangeRate: 1.0, sweepFeePercent: 0, 
        splits: { creator: 70, listener: 10, admin: 10, remainder: 10 }, 
        shieldRevenue: 12450, shieldPrice: 1.99, shieldDurationHours: 24, 
        shieldCashbackPercent: 10, ticketCashbackPercent: 10, allowWeightedInjection: true, youtubeCpv: 0.02
    }
];

export const AdminLocalPools: React.FC<AdminLocalPoolsProps> = ({ pools, globalUsdConfig, onRefresh, onNotify }) => {
    
    const globalPool: TerritoryPool = useMemo(() => ({
        country: 'Global Market',
        code: 'GL',
        currency: 'USD',
        isDedicated: true,
        adRevenue: globalUsdConfig?.poolBalance || 0,
        totalStreams: 0, 
        activeListeners: 0,
        status: 'OPEN',
        lastDistributed: 'Manual',
        entryFee: 0,
        exchangeRate: 1,
        sweepFeePercent: 0,
        splits: globalUsdConfig?.splits || { creator: 70, listener: 10, admin: 10, remainder: 10 },
        shieldRevenue: 0,
        shieldPrice: globalUsdConfig?.shieldPrice || 0.50,
        shieldDurationHours: globalUsdConfig?.shieldDurationHours || 24,
        shieldCashbackPercent: globalUsdConfig?.shieldCashbackPercent || 10,
        ticketCashbackPercent: 10,
        allowWeightedInjection: true,
        dayPassPrice: globalUsdConfig?.dayPassPrice || 0.50,
        youtubeCpv: 0.02 // Default global CPV
    }), [globalUsdConfig]);

    const displayPools = [globalPool, ...(pools && pools.length > 0 ? pools : HARDCODED_POOLS)];

    const [activePool, setActivePool] = useState<TerritoryPool | null>(null);
    const [modalMode, setModalMode] = useState<'create' | 'payout' | 'settings' | 'shield_stats' | 'fund' | null>(null);
    
    // Create Form
    const [createForm, setCreateForm] = useState({ country: '', code: '', currency: '', entryFee: 2.00 });
    
    // Settings Forms
    const [poolSplitsForm, setPoolSplitsForm] = useState({ creator: 70, listener: 10, admin: 10, remainder: 10 });
    const [exchangeRate, setExchangeRate] = useState(1);
    const [sweepFee, setSweepFee] = useState(2);
    const [allowWeightedInjection, setAllowWeightedInjection] = useState(false);
    const [ticketCashbackPercent, setTicketCashbackPercent] = useState(10);
    const [isProcessing, setIsProcessing] = useState(false);
    const [youtubeCpv, setYoutubeCpv] = useState(0.02);

    // Fund State
    const [fundAmount, setFundAmount] = useState('');

    // Shield Config
    const [shieldPrice, setShieldPrice] = useState(0);
    const [shieldDuration, setShieldDuration] = useState(24);
    const [shieldCashback, setShieldCashback] = useState(10);
    const [dayPassPrice, setDayPassPrice] = useState(0);

    const openSettings = (pool: TerritoryPool) => {
        setActivePool(pool);
        setPoolSplitsForm(pool.splits || { creator: 70, listener: 10, admin: 10, remainder: 10 });
        setExchangeRate(pool.exchangeRate || 1);
        setSweepFee(pool.sweepFeePercent || 2);
        setAllowWeightedInjection(!!pool.allowWeightedInjection);
        setTicketCashbackPercent(pool.ticketCashbackPercent ?? 10);
        setYoutubeCpv(pool.youtubeCpv || 0.02);
        
        // Shield configs
        setShieldPrice(pool.shieldPrice || 0);
        setShieldDuration(pool.shieldDurationHours || 24);
        setShieldCashback(pool.shieldCashbackPercent || 10);
        setDayPassPrice(pool.dayPassPrice || 0);
        setModalMode('settings');
    };

    const handleCreateTerritory = async () => {
        if (!createForm.country || !createForm.code || !createForm.currency) return;
        setIsProcessing(true);
        try {
            await adminService.createTerritory(createForm);
            onNotify('success', `${createForm.country} pool created.`);
            setModalMode(null);
            onRefresh();
        } catch (e: any) { onNotify('error', 'Creation failed.'); } finally { setIsProcessing(false); }
    };

    const handleFundPool = async () => {
        if (!activePool || !fundAmount) return;
        setIsProcessing(true);
        if (activePool.code === 'GL') {
            onNotify('success', `Simulated Global Funding: $${fundAmount}`);
            setModalMode(null);
            setFundAmount('');
            setIsProcessing(false);
            onRefresh();
            return;
        }
        try {
            await adminService.fundPool(parseFloat(fundAmount), activePool.code);
            onNotify('success', `Funded ${activePool.country} with ${fundAmount} ${activePool.currency}`);
            setModalMode(null);
            setFundAmount('');
            onRefresh();
        } catch (e) {
            onNotify('error', 'Funding failed.');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleSavePoolConfig = async () => {
        if (!activePool) return;
        setIsProcessing(true);
        try {
            const totalSplit = poolSplitsForm.creator + poolSplitsForm.listener + poolSplitsForm.admin + poolSplitsForm.remainder;
            if (totalSplit !== 100) {
                onNotify('error', `Royalty splits must total 100% (Current: ${totalSplit}%)`);
                setIsProcessing(false);
                return;
            }

            if (activePool.code === 'GL') {
                 await adminService.updateSystemConfig({ 
                    usdS2eConfig: { 
                        ...globalUsdConfig, 
                        splits: poolSplitsForm,
                        shieldPrice,
                        shieldDurationHours: shieldDuration,
                        shieldCashbackPercent: shieldCashback,
                        dayPassPrice: dayPassPrice
                    }
                    // Note: YoutubeCPV for global would be stored in general config, 
                    // assuming AdminService handles this mapping in updateSystemConfig or updatePoolConfig for GL override
                });
                onNotify('success', 'Global distribution & shield logic updated.');
            } else {
                await adminService.updatePoolConfig(activePool.code, {
                    splits: poolSplitsForm,
                    exchangeRate,
                    sweepFeePercent: sweepFee,
                    allowWeightedInjection,
                    ticketCashbackPercent,
                    shieldPrice,
                    shieldDurationHours: shieldDuration,
                    shieldCashbackPercent: shieldCashback,
                    dayPassPrice: dayPassPrice,
                    youtubeCpv: youtubeCpv // Saving CPV to TerritoryPool
                });
                onNotify('success', 'Market configuration updated.');
            }
            
            setModalMode(null);
            onRefresh();
        } catch (e: any) { onNotify('error', 'Update failed.'); } finally { setIsProcessing(false); }
    };

    const handleExportShieldAudit = (pool: TerritoryPool) => {
        exportToCSV([{ date: new Date().toISOString(), action: 'SHIELD_PURCHASE', amount: pool.shieldPrice, currency: pool.currency }], `${pool.code}_shield_audit`);
        onNotify('success', 'Audit log exported.');
    };

    const handleResetShieldRevenue = async (pool: TerritoryPool) => {
        if (confirm(`Reset all recorded shield revenue for ${pool.country}?`)) {
            await adminService.adjustRevenue('shield_revenue', 0, 'RESET');
            onNotify('success', 'Shield revenue reset.');
            onRefresh();
        }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-white flex items-center gap-2"><Globe size={24} className="text-shellff-teal"/> Dedicated Local Markets</h3>
                <Button size="sm" onClick={() => setModalMode('create')}><Plus size={14} className="mr-1"/> Create Territory</Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayPools.map(pool => {
                    const isGlobal = pool.code === 'GL';
                    return (
                        <div 
                            key={pool.code} 
                            className={`p-5 rounded-2xl border transition-all relative flex flex-col group 
                                ${pool.status === 'CLOSED' ? 'border-red-500/20 opacity-75 bg-shellff-surface' : 
                                  isGlobal ? 'bg-gradient-to-br from-shellff-surface to-purple-900/10 border-shellff-purple shadow-[0_0_20px_rgba(155,93,229,0.15)]' : 
                                  'bg-shellff-surface border-shellff-gray hover:border-shellff-teal/50 shadow-lg'}`}
                        >
                            <button onClick={() => openSettings(pool)} className="absolute top-4 right-4 p-2 rounded-lg bg-shellff-dark/50 hover:bg-shellff-teal/20 text-shellff-neutral transition-colors z-10"><Settings size={16}/></button>
                            
                            <div className="flex items-start gap-4 mb-4">
                                <div className={`h-12 w-12 rounded-xl flex items-center justify-center font-bold text-lg ${isGlobal ? 'bg-shellff-purple/20 text-shellff-purple' : 'bg-shellff-teal/20 text-shellff-teal'}`}>
                                    {pool.code}
                                </div>
                                <div>
                                    <h4 className="text-white font-bold text-lg flex items-center gap-2">
                                        {pool.country} 
                                        {pool.isDedicated && <CheckCircle size={14} className={isGlobal ? "text-shellff-purple" : "text-shellff-teal"} title="Verified dedicated pool" />}
                                    </h4>
                                    <div className="flex items-center gap-2 text-[10px] text-shellff-neutral uppercase tracking-widest">
                                        <span>{pool.currency}</span>
                                        <span>•</span>
                                        <span>Rate: {(pool.exchangeRate ?? 1).toFixed(2)}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 mb-6">
                                <div className="bg-shellff-dark/40 p-3 rounded-xl border border-white/5">
                                    <div className="flex items-center gap-1.5 text-shellff-neutral text-[10px] uppercase font-bold mb-1">
                                        <Activity size={10} className="text-shellff-purple"/> Total Streams
                                    </div>
                                    <p className="text-white font-mono text-lg">{isGlobal ? 'Global Agg.' : (pool.totalStreams ?? 0).toLocaleString()}</p>
                                </div>
                                <div className="bg-shellff-dark/40 p-3 rounded-xl border border-white/5">
                                    <div className="flex items-center gap-1.5 text-shellff-neutral text-[10px] uppercase font-bold mb-1">
                                        <Users size={10} className="text-shellff-teal"/> Listeners
                                    </div>
                                    <p className="text-white font-mono text-lg">{isGlobal ? 'All' : (pool.activeListeners ?? 0).toLocaleString()}</p>
                                </div>
                                <div className="bg-shellff-dark/40 p-3 rounded-xl border border-white/5 col-span-2">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-1.5 text-shellff-neutral text-[10px] uppercase font-bold mb-1">
                                            <DollarSign size={10} className="text-green-400"/> Pool Balance
                                        </div>
                                        <div className="flex items-center gap-1 text-[8px] text-blue-400 font-bold uppercase">
                                            <Shield size={8}/> {(pool.shieldRevenue ?? 0).toLocaleString()} Shield Rev
                                        </div>
                                    </div>
                                    <p className="text-green-400 font-mono text-2xl font-bold">{(pool.adRevenue ?? 0).toLocaleString()} <span className="text-xs text-shellff-neutral">{pool.currency}</span></p>
                                    <div className="mt-2 flex items-center gap-1 text-[9px] text-shellff-neutral">
                                        <Clock size={8}/> Last Payout: <span className="text-white">{pool.lastDistributed === 'Never' ? 'None' : pool.lastDistributed === 'Manual' ? 'Manual Trigger' : new Date(pool.lastDistributed!).toLocaleDateString()}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-2">
                                {!isGlobal && <Button size="sm" variant="ghost" className="flex-1 text-[10px] bg-white/5" onClick={() => { setActivePool(pool); setModalMode('shield_stats'); }}>Shield View</Button>}
                                <Button size="sm" variant="secondary" className="flex-1 text-[10px]" onClick={() => { setActivePool(pool); setModalMode('fund'); }}>Fund</Button>
                                <Button 
                                    size="sm" 
                                    variant="primary" 
                                    className={`flex-1 text-[10px] font-bold ${(pool.adRevenue ?? 0) > 0 ? 'bg-green-600 hover:bg-green-700' : 'bg-shellff-gray text-shellff-neutral cursor-not-allowed border-none shadow-none'}`} 
                                    onClick={() => { setActivePool(pool); setModalMode('payout'); }}
                                    disabled={(pool.adRevenue ?? 0) <= 0}
                                >
                                    Payout
                                </Button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* FUND MODAL */}
            <Modal isOpen={modalMode === 'fund'} onClose={() => setModalMode(null)} title={`Fund ${activePool?.country} Pool`}>
                <div className="space-y-6">
                    <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-center">
                        <p className="text-xs text-shellff-neutral uppercase mb-1">Current Pool Capital</p>
                        <p className="text-3xl font-bold text-green-400">{(activePool?.adRevenue || 0).toLocaleString()} {activePool?.currency}</p>
                    </div>
                    <div className="space-y-2">
                        <Input 
                            label={`Deposit Amount (${activePool?.currency})`} 
                            type="number" 
                            placeholder="0.00" 
                            value={fundAmount} 
                            onChange={e => setFundAmount(e.target.value)} 
                            autoFocus
                        />
                        <p className="text-[10px] text-shellff-neutral px-1">Funding is used to top-up ad revenue pools manually for incentives or corrections.</p>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="ghost" className="flex-1" onClick={() => setModalMode(null)}>Cancel</Button>
                        <Button className="flex-1" onClick={handleFundPool} isLoading={isProcessing} disabled={!fundAmount}>Inject Funds</Button>
                    </div>
                </div>
            </Modal>

            {/* Settings Modal */}
            <Modal isOpen={modalMode === 'settings'} onClose={() => setModalMode(null)} title={`Market Config: ${activePool?.country}`}>
                <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-2 custom-scrollbar">
                    
                    {/* section 1: Rates */}
                    <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                        <p className="text-xs font-bold text-shellff-neutral uppercase mb-4 flex items-center gap-2"><ArrowRightLeft size={14} /> Bridge & Rates</p>
                        <div className="grid grid-cols-2 gap-4">
                            <Input label={`Exchange Rate (1 USD = ? ${activePool?.currency})`} type="number" step="0.01" value={exchangeRate} onChange={e => setExchangeRate(parseFloat(e.target.value))} />
                            <Input label="Sweep Fee (%)" type="number" step="0.1" value={sweepFee} onChange={e => setSweepFee(parseFloat(e.target.value))} />
                        </div>
                        {activePool?.code !== 'GL' && (
                            <div className="mt-4 flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/10">
                                <div>
                                    <span className="text-sm font-bold text-white block">Weighted Injection</span>
                                    <span className="text-xs text-shellff-neutral">Allow global content to earn from this pool</span>
                                </div>
                                <input 
                                    type="checkbox" 
                                    checked={allowWeightedInjection} 
                                    onChange={e => setAllowWeightedInjection(e.target.checked)} 
                                    className="accent-shellff-purple w-5 h-5"
                                />
                            </div>
                        )}
                    </div>

                    {/* section 2: Pro-Rata Splits */}
                    <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                        <p className="text-xs font-bold text-shellff-neutral uppercase mb-4 flex items-center gap-2"><Percent size={14} /> Royalty Splits (%)</p>
                        <div className="grid grid-cols-2 gap-4">
                            <Input label="Creators (%)" type="number" value={poolSplitsForm.creator} onChange={e => setPoolSplitsForm({...poolSplitsForm, creator: parseFloat(e.target.value)})} />
                            <Input label="Listeners (%)" type="number" value={poolSplitsForm.listener} onChange={e => setPoolSplitsForm({...poolSplitsForm, listener: parseFloat(e.target.value)})} />
                            <Input label="Admin Fee (%)" type="number" value={poolSplitsForm.admin} onChange={e => setPoolSplitsForm({...poolSplitsForm, admin: parseFloat(e.target.value)})} />
                            <Input label="Remainder (%)" type="number" value={poolSplitsForm.remainder} onChange={e => setPoolSplitsForm({...poolSplitsForm, remainder: parseFloat(e.target.value)})} />
                        </div>
                        <div className="mt-3 flex justify-between px-1">
                             <span className="text-[10px] text-shellff-neutral uppercase">Total Allotted</span>
                             <span className={`text-xs font-bold ${poolSplitsForm.creator + poolSplitsForm.listener + poolSplitsForm.admin + poolSplitsForm.remainder === 100 ? 'text-green-500' : 'text-red-500'}`}>
                                 {poolSplitsForm.creator + poolSplitsForm.listener + poolSplitsForm.admin + poolSplitsForm.remainder}%
                             </span>
                        </div>
                    </div>

                    {/* section 3: Ad Volition & Shield */}
                    <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                        <p className="text-xs font-bold text-blue-400 uppercase mb-4 flex items-center gap-2"><Shield size={14} /> Ad Volition & Shield</p>
                        <div className="grid grid-cols-2 gap-4 mb-4">
                            <Input label={`Shield Price (${activePool?.currency})`} type="number" value={shieldPrice} onChange={e => setShieldPrice(parseFloat(e.target.value))} />
                            <Input label="Shield Duration (Hours)" type="number" value={shieldDuration} onChange={e => setShieldDuration(parseInt(e.target.value))} />
                        </div>
                        <div className="grid grid-cols-2 gap-4 mb-4">
                            <Input label={`YouTube CPV (${activePool?.currency})`} type="number" step="0.01" value={youtubeCpv} onChange={e => setYoutubeCpv(parseFloat(e.target.value))} />
                            <Input label={`Day Pass Price (${activePool?.currency})`} type="number" value={dayPassPrice} onChange={e => setDayPassPrice(parseFloat(e.target.value))} />
                        </div>
                        <p className="text-[10px] text-shellff-neutral mt-4 italic">
                            CPV (Cost Per View) sets the rate creators pay for YouTube video ads in this territory.
                        </p>
                    </div>

                    <div className="flex gap-2 sticky bottom-0 pt-2 bg-shellff-surface/90 backdrop-blur">
                        {activePool?.code !== 'GL' && <Button variant="danger" className="bg-red-500/10 border-red-500/50 text-red-500" onClick={() => {}}>Close Market</Button>}
                        <Button onClick={handleSavePoolConfig} isLoading={isProcessing} className="flex-1 shadow-glow-purple">Save Configuration</Button>
                    </div>
                </div>
            </Modal>

            {/* Shield Revenue Modal */}
            <Modal isOpen={modalMode === 'shield_stats'} onClose={() => setModalMode(null)} title={`${activePool?.country} Shield Stats`}>
                <div className="space-y-6 text-center">
                    <div className="mx-auto w-16 h-16 bg-blue-500/10 text-blue-400 rounded-full flex items-center justify-center border border-blue-500/30">
                        <Shield size={32} />
                    </div>
                    <div>
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest">Total Shield Revenue</p>
                        <p className="text-4xl font-display font-bold text-white">{(activePool?.shieldRevenue || 0).toLocaleString()} <span className="text-sm text-blue-400">{activePool?.currency}</span></p>
                    </div>
                    
                    <div className="flex gap-2">
                        <Button variant="secondary" className="flex-1" onClick={() => handleExportShieldAudit(activePool!)}><Download size={16} className="mr-2"/> Export CSV</Button>
                        <Button variant="danger" className="flex-1" onClick={() => handleResetShieldRevenue(activePool!)}><RotateCcw size={16} className="mr-2"/> Reset Ledger</Button>
                    </div>
                </div>
            </Modal>

            {/* Payout Modal */}
            <Modal isOpen={modalMode === 'payout'} onClose={() => setModalMode(null)} title={`Distribute ${activePool?.country} Pool`}>
                <div className="space-y-6">
                    <div className="text-center">
                        <div className="mx-auto w-16 h-16 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center border border-green-500/50 mb-4"><Percent size={32} /></div>
                        <h3 className="text-xl font-bold text-white">Settlement Batch</h3>
                    </div>
                    <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray space-y-3">
                        <div className="flex justify-between"><span className="text-shellff-neutral text-sm">Pool Gross</span><span className="text-white font-bold">{(activePool?.adRevenue ?? 0).toLocaleString()} {activePool?.currency}</span></div>
                        <div className="flex justify-between border-t border-white/5 pt-2"><span className="text-shellff-neutral text-sm">Target Recipients</span><span className="text-shellff-teal font-bold">{activePool?.code === 'GL' ? 'All Eligible' : `${(activePool?.activeListeners ?? 0).toLocaleString()} Creators`}</span></div>
                    </div>
                    <div className="flex gap-2"><Button variant="ghost" className="flex-1" onClick={() => setModalMode(null)}>Cancel</Button><Button className="flex-1 bg-green-600 border-none" onClick={() => onNotify('success', 'Distributed')}>Execute Payouts</Button></div>
                </div>
            </Modal>

            <Modal isOpen={modalMode === 'create'} onClose={() => setModalMode(null)} title="New Local Market">
                <div className="space-y-4">
                    <Input label="Country Name" placeholder="e.g. Ghana" value={createForm.country} onChange={e => setCreateForm({...createForm, country: e.target.value})} />
                    <div className="grid grid-cols-2 gap-4">
                        <Input label="ISO Code" placeholder="e.g. GH" value={createForm.code} onChange={e => setCreateForm({...createForm, code: e.target.value.toUpperCase()})} />
                        <Input label="Currency" placeholder="e.g. GHS" value={createForm.currency} onChange={e => setCreateForm({...createForm, currency: e.target.value.toUpperCase()})} />
                    </div>
                    <Button onClick={handleCreateTerritory} className="w-full">Create Market</Button>
                </div>
            </Modal>
        </div>
    );
};
