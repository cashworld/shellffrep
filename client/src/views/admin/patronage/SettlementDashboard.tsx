
import React, { useState, useEffect } from 'react';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Modal } from '../../../components/Modal';
import { Input } from '../../../components/Input';
import { PatronageListing } from '../../../types';
import { apiClient } from '../../../services/api';
import { DollarSign, RefreshCw, Check, Globe } from 'lucide-react';

interface SettlementDashboardProps {
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const SettlementDashboard: React.FC<SettlementDashboardProps> = ({ onNotify }) => {
    const [listings, setListings] = useState<PatronageListing[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [settleTarget, setSettleTarget] = useState<PatronageListing | null>(null);
    const [split, setSplit] = useState({ creator: 70, platform: 30 });
    const [isProcessing, setIsProcessing] = useState(false);
    
    // Filter State
    const [poolFilter, setPoolFilter] = useState('ALL');

    useEffect(() => {
        loadListings();
    }, []);

    const loadListings = async () => {
        setIsLoading(true);
        try {
            const data = await apiClient.get<PatronageListing[]>('/market/patronage/listings');
            setListings(Array.isArray(data) ? data : []);
        } catch {
            setListings([]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSettle = async () => {
        if (!settleTarget) return;
        setIsProcessing(true);
        try {
            await apiClient.post(`/market/patronage/settle/${settleTarget.id}`, { split });
            onNotify('success', 'Market Settled. Funds distributed.');
            setSettleTarget(null);
            loadListings();
        } catch (e: any) {
            onNotify('error', e.message || 'Settlement failed');
        } finally {
            setIsProcessing(false);
        }
    };
    
    // Extract unique pools from listings
    const availablePools = Array.from(new Set(listings.map(l => l.poolCode)));

    const filteredListings = listings.filter(l => poolFilter === 'ALL' || l.poolCode === poolFilter);

    return (
        <div className="space-y-6 animate-fade-in">
             <div className="flex justify-between items-center">
                 <div className="flex items-center gap-2 bg-shellff-dark rounded-xl px-2 border border-shellff-gray">
                     <Globe size={16} className="text-shellff-neutral ml-2" />
                     <select 
                         className="bg-transparent text-white text-sm py-2 px-2 outline-none"
                         value={poolFilter}
                         onChange={e => setPoolFilter(e.target.value)}
                     >
                         <option value="ALL">All Pools</option>
                         <option value="GL">Global (USD)</option>
                         {availablePools.filter(p => p !== 'GL').map(p => (
                             <option key={p} value={p}>{p} Local</option>
                         ))}
                     </select>
                 </div>
                 <Button size="sm" variant="secondary" onClick={loadListings} isLoading={isLoading}><RefreshCw size={16}/></Button>
             </div>

             <Card className="p-0 overflow-hidden">
                 <table className="w-full text-left text-sm">
                     <thead className="bg-shellff-dark text-shellff-neutral uppercase text-xs">
                         <tr>
                             <th className="p-4">Content</th>
                             <th className="p-4">Creator</th>
                             <th className="p-4">Pool</th>
                             <th className="p-4">Status</th>
                             <th className="p-4 text-right">Escrow Balance</th>
                             <th className="p-4 text-right">Action</th>
                         </tr>
                     </thead>
                     <tbody className="divide-y divide-shellff-gray">
                         {filteredListings.map(l => (
                             <tr key={l.id} className="hover:bg-white/5">
                                 <td className="p-4 font-bold text-white">{l.contentTitle}</td>
                                 <td className="p-4 text-shellff-neutral">{l.creatorName}</td>
                                 <td className="p-4">
                                     <span className={`px-2 py-1 rounded text-[10px] font-bold ${l.poolCode === 'GL' ? 'bg-shellff-purple/20 text-shellff-purple' : 'bg-shellff-teal/20 text-shellff-teal'}`}>
                                         {l.poolCode}
                                     </span>
                                 </td>
                                 <td className="p-4"><span className={`px-2 py-1 rounded text-[10px] font-bold ${l.status === 'ACTIVE' ? 'bg-green-500/20 text-green-500' : 'bg-shellff-gray'}`}>{l.status}</span></td>
                                 <td className="p-4 text-right font-mono font-bold text-white">{l.currentRevenue.toLocaleString()} {l.currency}</td>
                                 <td className="p-4 text-right">
                                     <Button size="sm" onClick={() => setSettleTarget(l)} disabled={l.status !== 'ACTIVE' || l.currentRevenue <= 0}>Settle</Button>
                                 </td>
                             </tr>
                         ))}
                         {filteredListings.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-shellff-neutral">No markets found for this filter.</td></tr>}
                     </tbody>
                 </table>
             </Card>

             <Modal isOpen={!!settleTarget} onClose={() => setSettleTarget(null)} title="Distribute Escrow">
                 {settleTarget && (
                     <div className="space-y-6">
                         <div className="bg-shellff-dark p-4 rounded-xl text-center">
                             <p className="text-xs text-shellff-neutral uppercase mb-1">Total Gross</p>
                             <p className="text-3xl font-bold text-white">{settleTarget.currentRevenue} {settleTarget.currency}</p>
                         </div>
                         
                         <div className="grid grid-cols-2 gap-4">
                             <Input label="Creator Share (%)" type="number" value={split.creator} onChange={e => setSplit({ creator: parseFloat(e.target.value), platform: 100 - parseFloat(e.target.value) })} />
                             <Input label="Platform Share (%)" type="number" value={split.platform} disabled />
                         </div>

                         <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-xl space-y-2 text-sm">
                             <div className="flex justify-between">
                                 <span className="text-shellff-neutral">To Creator Wallet:</span>
                                 <span className="text-white font-bold">{(settleTarget.currentRevenue * (split.creator / 100)).toFixed(2)}</span>
                             </div>
                             <div className="flex justify-between">
                                 <span className="text-shellff-neutral">To Treasury:</span>
                                 <span className="text-white font-bold">{(settleTarget.currentRevenue * (split.platform / 100)).toFixed(2)}</span>
                             </div>
                         </div>

                         <Button onClick={handleSettle} isLoading={isProcessing} className="w-full">Confirm Settlement</Button>
                     </div>
                 )}
             </Modal>
        </div>
    );
};
