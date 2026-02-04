
import React, { useState, useEffect } from 'react';
import { ShoppingBag, Plus, Edit2, Lock, Unlock, Image as ImageIcon, Globe, DollarSign, Activity, TrendingUp, RotateCcw, Download, Trash2, Shield, Zap, Film, Star, Clock, AlertOctagon, History, Coins, Check } from 'lucide-react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { MarketItem, TerritoryPool, MarketRevenueRecord, SpendOption } from '../../types';
import { apiClient } from '../../services/api';
import { adminService } from '../../services/adminService';
import { exportToCSV } from '../../services/exportService';
import { MOCK_MARKET_ITEMS } from '../../constants';

interface AdminMarketProps {
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminMarket: React.FC<AdminMarketProps> = ({ onNotify }) => {
    const [activeSubTab, setActiveSubTab] = useState<'items' | 'revenue' | 'spends'>('items');
    const [items, setItems] = useState<MarketItem[]>(MOCK_MARKET_ITEMS);
    const [revenue, setRevenue] = useState<MarketRevenueRecord[]>([]);
    const [pools, setPools] = useState<TerritoryPool[]>([]);
    const [spendOptions, setSpendOptions] = useState<SpendOption[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isAdjusting, setIsAdjusting] = useState<string | null>(null);

    // Ledger Management State
    const [showDeductModal, setShowDeductModal] = useState<MarketRevenueRecord | null>(null);
    const [deductAmount, setDeductAmount] = useState('');

    const [editingItem, setEditingItem] = useState<Partial<MarketItem>>({
        name: '', description: '', category: 'utility', type: 'chrono_shield', icon: 'Shield', imageUrl: '', basePrice: 1.99, baseCurrency: 'USD', isActive: true, regionalOverrides: {}
    });

    // Spend Edit State
    const [showSpendModal, setShowSpendModal] = useState(false);
    const [editingSpend, setEditingSpend] = useState<Partial<SpendOption>>({ id: '', label: '', cost: 10, type: 'BOOST' });

    useEffect(() => {
        loadData();
    }, [activeSubTab]);

    const loadData = async () => {
        try {
            const [marketItems, territoryPools, config] = await Promise.all([
                apiClient.get<MarketItem[]>('/market/items').catch(() => MOCK_MARKET_ITEMS),
                adminService.getRevenuePools(),
                adminService.getSystemConfig()
            ]);
            
            const finalItems = Array.isArray(marketItems) && marketItems.length > 0 ? marketItems : MOCK_MARKET_ITEMS;
            setItems(finalItems);
            setPools(Array.isArray(territoryPools) ? territoryPools : []);
            
            if (config?.spendConfig && Array.isArray(config.spendConfig)) setSpendOptions(config.spendConfig);

            if (activeSubTab === 'revenue') {
                const revData = await apiClient.get<MarketRevenueRecord[]>('/admin/market/revenue').catch(() => []);
                // Ensure array to prevent .find error
                setRevenue(Array.isArray(revData) ? revData : []);
            }
        } catch (e) {
            console.warn("Market sync failed - using mock data", e);
            setItems(MOCK_MARKET_ITEMS);
            setRevenue([]);
        }
    };

    const handleSaveItem = async () => {
        setIsSaving(true);
        try {
            if (editingItem.id) {
                await apiClient.put(`/admin/market/items/${editingItem.id}`, editingItem);
            } else {
                await apiClient.post('/admin/market/items', editingItem);
            }
            onNotify('success', 'Market item updated');
            setShowModal(false);
            loadData();
        } catch (e) {
            onNotify('error', 'Save failed');
        } finally {
            setIsSaving(false);
        }
    };
    
    const handleSaveSpend = async () => {
        if (!editingSpend.label || !editingSpend.cost) return;
        setIsSaving(true);
        try {
            const newOption = { ...editingSpend, id: editingSpend.id || `spend-${Date.now()}` } as SpendOption;
            const updated = editingSpend.id 
                ? spendOptions.map(o => o.id === editingSpend.id ? newOption : o)
                : [...spendOptions, newOption];
            
            await adminService.updateSystemConfig({ spendConfig: updated });
            onNotify('success', 'Spend option saved');
            setShowSpendModal(false);
            loadData();
        } catch (e) { onNotify('error', 'Save failed'); }
        finally { setIsSaving(false); }
    };
    
    const handleDeleteSpend = async (id: string) => {
        if (!confirm("Delete spend option?")) return;
        try {
            const updated = spendOptions.filter(o => o.id !== id);
            await adminService.updateSystemConfig({ spendConfig: updated });
            onNotify('success', 'Spend option removed');
            loadData();
        } catch (e) { onNotify('error', 'Delete failed'); }
    };

    const toggleItemStatus = async (item: MarketItem) => {
        try {
            await apiClient.put(`/admin/market/items/${item.id}`, { isActive: !item.isActive });
            onNotify('success', `Item ${item.isActive ? 'deactivated' : 'activated'}`);
            loadData();
        } catch (e) { onNotify('error', 'Toggle failed'); }
    };

    const handleAdjustRevenue = async (region: string, action: 'RESET' | 'DEDUCT', amount?: number) => {
        setIsAdjusting(region);
        try {
            await apiClient.post('/admin/market/revenue/adjust', { region, amount, action });
            onNotify('success', `Revenue adjusted for ${region}`);
            setShowDeductModal(null);
            setDeductAmount('');
            loadData();
        } catch (e) {
            onNotify('error', 'Adjustment failed');
        } finally {
            setIsAdjusting(null);
        }
    };

    const setRegionalPrice = (poolCode: string, price: number, currency: string) => {
        const overrides = { ...(editingItem.regionalOverrides || {}) };
        if (price === 0) delete overrides[poolCode];
        else overrides[poolCode] = { price, currency };
        setEditingItem({ ...editingItem, regionalOverrides: overrides });
    };

    // Safe access to revenue array
    const safeRevenue = Array.isArray(revenue) ? revenue : [];

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header / Sub-tabs */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-shellff-surface p-4 rounded-2xl border border-shellff-gray">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-shellff-purple/20 text-shellff-purple rounded-xl">
                        <ShoppingBag size={24} />
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-white">Market & Gamification</h3>
                        <p className="text-xs text-shellff-neutral">Sourcing, revenue, and token sinks.</p>
                    </div>
                </div>
                <div className="flex gap-2 w-full md:w-auto">
                    <button onClick={() => setActiveSubTab('items')} className={`flex-1 md:flex-none px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeSubTab === 'items' ? 'bg-shellff-purple text-white shadow-glow-purple' : 'bg-shellff-dark border border-shellff-gray text-shellff-neutral hover:text-white'}`}>Catalog</button>
                    <button onClick={() => setActiveSubTab('spends')} className={`flex-1 md:flex-none px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeSubTab === 'spends' ? 'bg-shellff-teal text-black shadow-glow-teal' : 'bg-shellff-dark border border-shellff-gray text-shellff-neutral hover:text-white'}`}>Token Spends</button>
                    <button onClick={() => setActiveSubTab('revenue')} className={`flex-1 md:flex-none px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeSubTab === 'revenue' ? 'bg-shellff-purple text-white shadow-glow-purple' : 'bg-shellff-dark border border-shellff-gray text-shellff-neutral hover:text-white'}`}>Revenue Ledger</button>
                    
                    {activeSubTab === 'items' && <Button size="sm" onClick={() => { setEditingItem({ name: '', description: '', category: 'utility', type: 'chrono_shield', icon: 'Shield', imageUrl: '', basePrice: 1.99, baseCurrency: 'USD', isActive: true, regionalOverrides: {} }); setShowModal(true); }} className="md:ml-2"><Plus size={16}/></Button>}
                    {activeSubTab === 'spends' && <Button size="sm" onClick={() => { setEditingSpend({ label: '', cost: 100, type: 'AD_FREE' }); setShowSpendModal(true); }} className="md:ml-2"><Plus size={16}/></Button>}
                </div>
            </div>

            {activeSubTab === 'items' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {items.map(item => (
                        <Card key={item.id} className={`p-0 overflow-hidden flex flex-col ${!item.isActive ? 'opacity-60 grayscale border-dashed' : 'border-shellff-gray'}`}>
                            <div className="h-32 relative">
                                <img src={item.imageUrl} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/40" />
                                <div className="absolute top-2 right-2 flex gap-2">
                                    <button onClick={() => { setEditingItem(item); setShowModal(true); }} className="p-1.5 bg-black/60 backdrop-blur hover:bg-white/10 rounded text-shellff-teal"><Edit2 size={14}/></button>
                                    <button onClick={() => toggleItemStatus(item)} className={`p-1.5 bg-black/60 backdrop-blur hover:bg-white/10 rounded ${item.isActive ? 'text-red-400' : 'text-green-400'}`}>
                                        {item.isActive ? <Lock size={14}/> : <Unlock size={14}/>}
                                    </button>
                                </div>
                                <div className="absolute bottom-2 left-2 bg-shellff-purple text-white text-[8px] font-bold px-2 py-0.5 rounded uppercase tracking-widest">{item.category}</div>
                            </div>
                            <div className="p-5 flex-1 flex flex-col">
                                <h4 className="font-bold text-white text-sm">{item.name}</h4>
                                <p className="text-[10px] text-shellff-neutral mb-2">{item.type.replace(/_/g, ' ')}</p>
                                <p className="text-[10px] text-shellff-neutral flex-1 mb-4 leading-relaxed">{item.description}</p>
                                <div className="pt-4 border-t border-white/5 flex justify-between items-center">
                                    <div>
                                        <p className="text-[9px] text-shellff-neutral uppercase font-bold">Global Base</p>
                                        <p className="font-mono font-bold text-white text-sm">${(item.basePrice || 0).toFixed(2)}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[9px] text-shellff-neutral uppercase font-bold">Regional Overrides</p>
                                        <div className="flex gap-1 justify-end">
                                            {Object.keys(item.regionalOverrides || {}).map(code => (
                                                <span key={code} className="text-[8px] bg-shellff-teal/20 text-shellff-teal px-1 rounded font-bold border border-shellff-teal/20">{code}</span>
                                            ))}
                                            {Object.keys(item.regionalOverrides || {}).length === 0 && <span className="text-[8px] text-shellff-neutral">None</span>}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            )}
            
            {activeSubTab === 'spends' && (
                <div className="space-y-6">
                    <Card className="p-6 border-l-4 border-l-shellff-teal">
                        <div className="flex items-center gap-4">
                            <Coins size={24} className="text-shellff-teal"/>
                            <div>
                                <h3 className="text-lg font-bold text-white">vSHC Sink Mechanics</h3>
                                <p className="text-sm text-shellff-neutral">Define actions users can purchase with their mined Virtual SHC.</p>
                            </div>
                        </div>
                    </Card>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {spendOptions.map(opt => (
                            <Card key={opt.id} className="p-5 border-shellff-gray relative group">
                                <button onClick={() => handleDeleteSpend(opt.id)} className="absolute top-2 right-2 p-1.5 hover:bg-white/10 rounded text-shellff-neutral hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={16}/></button>
                                <div className="flex justify-between items-start mb-4">
                                    <div className="p-2 bg-shellff-dark rounded-lg border border-shellff-gray">
                                        {opt.type === 'BOOST' ? <Zap size={20} className="text-yellow-500"/> : opt.type === 'AD_FREE' ? <Shield size={20} className="text-blue-400"/> : <Star size={20} className="text-purple-400"/>}
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] text-shellff-neutral uppercase font-bold">Cost</p>
                                        <p className="text-xl font-bold text-white">{opt.cost} vSHC</p>
                                    </div>
                                </div>
                                <h4 className="font-bold text-white">{opt.label}</h4>
                                <p className="text-xs text-shellff-neutral mt-1">Type: {opt.type} {opt.duration ? `• ${opt.duration} Hours` : ''}</p>
                                <Button size="sm" variant="secondary" onClick={() => { setEditingSpend(opt); setShowSpendModal(true); }} className="w-full mt-4">Edit</Button>
                            </Card>
                        ))}
                         {spendOptions.length === 0 && (
                            <div className="col-span-full p-10 text-center border-dashed border-2 border-shellff-gray rounded-xl">
                                No spend options configured. Users can only accumulate vSHC.
                            </div>
                        )}
                    </div>
                </div>
            )}

            {activeSubTab === 'revenue' && (
                <div className="space-y-6 animate-fade-in">
                    {/* High Level Metrics */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <Card className="p-6 border-l-4 border-l-shellff-purple bg-gradient-to-br from-shellff-surface to-purple-900/5">
                            <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Global Inflows (USD)</p>
                            <p className="text-3xl font-display font-bold text-white">
                                ${safeRevenue.find(r => r.region === 'GLOBAL')?.revenue.toLocaleString() || '0.00'}
                            </p>
                        </Card>
                        <Card className="p-6 border-l-4 border-l-shellff-teal bg-gradient-to-br from-shellff-surface to-teal-900/5">
                            <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Regional Total (Local)</p>
                            <p className="text-3xl font-display font-bold text-white">
                                {safeRevenue.filter(r => r.region !== 'GLOBAL').length} Active Pools
                            </p>
                        </Card>
                    </div>

                    {/* Regional Ledger Table */}
                    <div className="bg-shellff-surface rounded-2xl border border-shellff-gray overflow-hidden shadow-2xl">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-shellff-dark text-shellff-neutral uppercase text-[10px] font-bold tracking-widest">
                                <tr>
                                    <th className="p-5">Region</th>
                                    <th className="p-5">Accumulated Revenue</th>
                                    <th className="p-5">Last Transaction</th>
                                    <th className="p-5 text-right">Ledger Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-shellff-gray/30">
                                {safeRevenue.map(record => (
                                    <tr key={record.region} className="hover:bg-white/5 transition-colors group">
                                        <td className="p-5">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-xl bg-shellff-dark flex items-center justify-center font-bold text-shellff-purple border border-shellff-gray group-hover:border-shellff-purple transition-all">{record.region}</div>
                                                <span className="font-bold text-white">{record.region === 'GLOBAL' ? 'Global Core' : `${record.region} Local Market`}</span>
                                            </div>
                                        </td>
                                        <td className="p-5">
                                            <div className="flex flex-col">
                                                <p className="text-xl font-mono font-bold text-green-400">
                                                    {record.revenue.toLocaleString()} <span className="text-xs text-shellff-neutral">{record.currency}</span>
                                                </p>
                                                {record.region !== 'GLOBAL' && (
                                                    <span className="text-[10px] text-shellff-neutral">Est. Value: ${(record.revenue / (pools.find(p => p.code === record.region)?.exchangeRate || 1)).toFixed(2)} USD</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-5 text-xs text-shellff-neutral">
                                            <div className="flex items-center gap-2">
                                                <Clock size={12}/>
                                                {new Date(record.lastAdjusted).toLocaleString()}
                                            </div>
                                        </td>
                                        <td className="p-5 text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button size="sm" variant="secondary" className="h-9 px-3 text-[10px]" onClick={() => setShowDeductModal(record)}>Deduct</Button>
                                                <Button size="sm" variant="danger" className="h-9 px-3 text-[10px]" onClick={() => {
                                                    if(confirm(`WARNING: This will permanently wipe all recorded revenue for the ${record.region} market. Reset ledger?`)) {
                                                        handleAdjustRevenue(record.region, 'RESET');
                                                    }
                                                }}>
                                                    <RotateCcw size={12} className="mr-1"/> Reset
                                                </Button>
                                                <button onClick={() => exportToCSV([record], `market_rev_${record.region}`)} className="p-2 hover:bg-white/5 rounded-lg text-shellff-neutral transition-colors"><Download size={16}/></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {safeRevenue.length === 0 && <tr><td colSpan={4} className="p-10 text-center text-shellff-neutral border-dashed border-2 border-shellff-gray/20 rounded-xl m-4">No revenue data found.</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Deduct Modal */}
            <Modal isOpen={!!showDeductModal} onClose={() => setShowDeductModal(null)} title={`Deduct: ${showDeductModal?.region}`}>
                {showDeductModal && (
                    <div className="space-y-6">
                        <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-xl flex items-center gap-4">
                            <AlertOctagon size={24} className="text-red-500"/>
                            <div>
                                <p className="text-white font-bold text-sm">Ledger Modification</p>
                                <p className="text-[10px] text-shellff-neutral">Removing funds from the recorded revenue ledger. Current balance: {showDeductModal.revenue.toLocaleString()} {showDeductModal.currency}</p>
                            </div>
                        </div>
                        <Input 
                            label={`Amount to Deduct (${showDeductModal.currency})`} 
                            type="number" 
                            value={deductAmount} 
                            onChange={e => setDeductAmount(e.target.value)} 
                            placeholder="0.00"
                            autoFocus
                        />
                        <div className="flex gap-2">
                            <Button variant="ghost" className="flex-1" onClick={() => setShowDeductModal(null)}>Cancel</Button>
                            <Button variant="danger" className="flex-1" onClick={() => handleAdjustRevenue(showDeductModal.region, 'DEDUCT', parseFloat(deductAmount))} disabled={!deductAmount || parseFloat(deductAmount) <= 0}>
                                Execute Deduction
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Catalog Edit Modal */}
            <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingItem.id ? "Edit Equipment" : "Add Market Item"}>
                <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-2 custom-scrollbar">
                    <div className="grid grid-cols-2 gap-4">
                        <Input label="Item Name" value={editingItem.name} onChange={e => setEditingItem({...editingItem, name: e.target.value})} />
                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Icon Representation</label>
                            <select className="w-full bg-shellff-dark border border-shellff-gray text-white rounded-xl px-4 py-3 outline-none" value={editingItem.icon} onChange={e => setEditingItem({...editingItem, icon: e.target.value})}>
                                <option value="Shield">Shield (Ad Shield)</option>
                                <option value="Zap">Zap (Neural Boost)</option>
                                <option value="Film">Film (Cinema Lens)</option>
                                <option value="Star">Star (Emblem)</option>
                                <option value="Clock">Clock (Streak Freeze)</option>
                                <option value="Box">Box (Generic)</option>
                            </select>
                        </div>
                    </div>

                    <Input label="Catchy Image URL (Unsplash)" value={editingItem.imageUrl} onChange={e => setEditingItem({...editingItem, imageUrl: e.target.value})} />
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Category</label>
                            <select className="w-full bg-shellff-dark border border-shellff-gray text-white rounded-xl px-4 py-3 outline-none" value={editingItem.category} onChange={e => setEditingItem({...editingItem, category: e.target.value as any})}>
                                <option value="utility">Utility (Consumable)</option>
                                <option value="booster">Booster (Active Buff)</option>
                                <option value="collection">Collection (Permanent)</option>
                                <option value="cosmetic">Cosmetic (Visual)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Logic Driver</label>
                            <select className="w-full bg-shellff-dark border border-shellff-gray text-white rounded-xl px-4 py-3 outline-none" value={editingItem.type} onChange={e => setEditingItem({...editingItem, type: e.target.value as any})}>
                                <option value="chrono_shield">Chrono-Shield</option>
                                <option value="mining_boost">Neural Boost</option>
                                <option value="skip_fuel">Skip-Fuel</option>
                                <option value="cinema_lens">Cinema Lens</option>
                                <option value="emblem">Territory Emblem</option>
                                <option value="stream_freeze">Stream Freeze</option>
                            </select>
                        </div>
                    </div>

                    <Input label="Consumer Description" value={editingItem.description} onChange={e => setEditingItem({...editingItem, description: e.target.value})} />
                    
                    <div className="grid grid-cols-2 gap-4">
                        <Input label="Global Base Price (USD)" type="number" step="0.01" value={editingItem.basePrice} onChange={e => setEditingItem({...editingItem, basePrice: parseFloat(e.target.value)})} />
                        <Input label="Logic Multiplier (x1.0+)" type="number" step="0.1" value={editingItem.multiplier || 1} onChange={e => setEditingItem({...editingItem, multiplier: parseFloat(e.target.value)})} />
                    </div>

                    <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                        <div className="flex justify-between items-center mb-4">
                            <h4 className="text-xs font-bold text-shellff-teal uppercase flex items-center gap-2"><Globe size={14}/> Territorial Pricing</h4>
                            <span className="text-[8px] text-shellff-neutral">Synced with TerritoryPools</span>
                        </div>
                        <div className="space-y-3">
                            {pools.filter(p => p.code !== 'US').map(pool => (
                                <div key={pool.code} className="flex items-center gap-3 bg-shellff-surface p-3 rounded-lg border border-white/5">
                                    <div className="w-10 h-10 rounded-lg bg-shellff-dark flex items-center justify-center font-bold text-[10px] text-shellff-neutral">{pool.code}</div>
                                    <div className="flex-1">
                                        <p className="text-[10px] text-white font-bold mb-1">{pool.country}</p>
                                        <Input 
                                            placeholder={`Price in ${pool.currency}`} 
                                            type="number" 
                                            className="h-8 py-1 text-xs" 
                                            value={editingItem.regionalOverrides?.[pool.code]?.price || ''}
                                            onChange={e => setRegionalPrice(pool.code, parseFloat(e.target.value) || 0, pool.currency)}
                                        />
                                    </div>
                                    <span className="text-[10px] text-shellff-teal font-mono">{pool.currency}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <Button onClick={handleSaveItem} isLoading={isSaving} className="w-full h-14 shadow-glow-purple border-none uppercase font-bold tracking-widest">
                        {editingItem.id ? 'Save System Changes' : 'Initialize Strategy Item'}
                    </Button>
                </div>
            </Modal>
            
            {/* Spend Modal */}
            <Modal isOpen={showSpendModal} onClose={() => setShowSpendModal(false)} title="Configure vSHC Spend">
                <div className="space-y-4">
                    <Input label="Action Label" value={editingSpend.label} onChange={e => setEditingSpend({...editingSpend, label: e.target.value})} placeholder="e.g. 1 Hour Ad-Free"/>
                    <Input label="Cost (vSHC)" type="number" value={editingSpend.cost} onChange={e => setEditingSpend({...editingSpend, cost: parseFloat(e.target.value)})}/>
                    
                    <div>
                        <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Perk Type</label>
                        <select className="w-full bg-shellff-dark border border-shellff-gray text-white rounded-xl px-4 py-3 outline-none" value={editingSpend.type} onChange={e => setEditingSpend({...editingSpend, type: e.target.value as any})}>
                            <option value="AD_FREE">Ad-Free Shield</option>
                            <option value="BOOST">Mining Boost</option>
                            <option value="BADGE">Profile Badge</option>
                        </select>
                    </div>

                    {editingSpend.type !== 'BADGE' && (
                        <Input label="Duration (Hours)" type="number" value={editingSpend.duration || 24} onChange={e => setEditingSpend({...editingSpend, duration: parseInt(e.target.value)})}/>
                    )}
                    
                    <Button onClick={handleSaveSpend} isLoading={isSaving} className="w-full">Save Option</Button>
                </div>
            </Modal>
        </div>
    );
};
