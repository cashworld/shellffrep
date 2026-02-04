
import React, { useState } from 'react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { QrCode, Search, Trash2, Printer, AlertOctagon, CheckCircle, XCircle, Plus, Eye, ShieldAlert } from 'lucide-react';
import { BarcodeTier } from '../../types';
import { adminService } from '../../services/adminService';
import { apiClient } from '../../services/api';

interface AdminBarcodesProps {
    codeStats: any;
    barcodeTiers: BarcodeTier[];
    onRefresh: () => void;
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminBarcodes: React.FC<AdminBarcodesProps> = ({ codeStats, barcodeTiers, onRefresh, onNotify }) => {
    const [viewMode, setViewMode] = useState<'batches' | 'lookup' | 'config'>('batches');
    const [pcidSearch, setPcidSearch] = useState('');
    const [lookupResult, setLookupResult] = useState<any>(null);
    const [isSearching, setIsSearching] = useState(false);
    const [localTiers, setLocalTiers] = useState<BarcodeTier[]>(barcodeTiers);
    
    // Batch Audit State
    const [auditBatchId, setAuditBatchId] = useState<string | null>(null);
    const [auditCodes, setAuditCodes] = useState<any[]>([]);
    const [isLoadingAudit, setIsLoadingAudit] = useState(false);
    
    // Invalidation State
    const [invalidationRange, setInvalidationRange] = useState({ start: '', end: '' });
    const [showInvalidateModal, setShowInvalidateModal] = useState(false);

    const handleLookup = async () => {
        if (!pcidSearch) return;
        setIsSearching(true);
        try {
            const res = await adminService.lookupPCID(pcidSearch);
            setLookupResult(res);
        } catch (e) {
            setLookupResult({ found: false });
        } finally {
            setIsSearching(false);
        }
    };

    const handleInspectBatch = async (batchId: string) => {
        setAuditBatchId(batchId);
        setIsLoadingAudit(true);
        try {
            const codes = await apiClient.get<any[]>(`/vault/batch/${batchId}`);
            setAuditCodes(codes || []);
        } catch (e) {
            onNotify('error', 'Failed to load batch.');
        } finally {
            setIsLoadingAudit(false);
        }
    };

    const handleInvalidateRange = async () => {
        if (!auditBatchId) return;
        try {
            await apiClient.post(`/vault/batch/${auditBatchId}/invalidate`, {
                start: invalidationRange.start ? parseInt(invalidationRange.start) : undefined,
                end: invalidationRange.end ? parseInt(invalidationRange.end) : undefined
            });
            onNotify('success', 'Codes invalidated.');
            setShowInvalidateModal(false);
            handleInspectBatch(auditBatchId); // Refresh list
        } catch (e) {
            onNotify('error', 'Invalidation failed.');
        }
    };

    const handleSaveTiers = async () => {
        try {
            await adminService.saveBarcodeConfig(localTiers);
            onNotify('success', 'Pricing tiers updated.');
        } catch (e) {
            onNotify('error', 'Failed to save tiers.');
        }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Top Metrics Board */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="p-4 border-l-4 border-l-shellff-purple">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest">Total Generated</p>
                    <p className="text-2xl font-bold text-white">{codeStats?.totalGenerated || 0}</p>
                </Card>
                <Card className="p-4 border-l-4 border-l-green-500">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest">Redeemed</p>
                    <p className="text-2xl font-bold text-white">{codeStats?.totalRedeemed || 0}</p>
                </Card>
                <Card className="p-4 border-l-4 border-l-shellff-teal">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest">Redemption Rate</p>
                    <p className="text-2xl font-bold text-white">{(codeStats?.redemptionRate || 0).toFixed(1)}%</p>
                </Card>
                <Card className="p-4 border-l-4 border-l-red-500">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest">Active Batches</p>
                    <p className="text-2xl font-bold text-white">{codeStats?.activeBatches || 0}</p>
                </Card>
            </div>

            {/* Main Workspace */}
            <div className="flex gap-2 border-b border-shellff-gray pb-1">
                <button onClick={() => setViewMode('batches')} className={`px-4 py-2 text-sm font-bold rounded-t-lg ${viewMode === 'batches' ? 'bg-shellff-surface text-white border-b-2 border-shellff-purple' : 'text-shellff-neutral hover:text-white'}`}>Batch Audit</button>
                <button onClick={() => setViewMode('lookup')} className={`px-4 py-2 text-sm font-bold rounded-t-lg ${viewMode === 'lookup' ? 'bg-shellff-surface text-white border-b-2 border-shellff-purple' : 'text-shellff-neutral hover:text-white'}`}>PCID Inspector</button>
                <button onClick={() => setViewMode('config')} className={`px-4 py-2 text-sm font-bold rounded-t-lg ${viewMode === 'config' ? 'bg-shellff-surface text-white border-b-2 border-shellff-purple' : 'text-shellff-neutral hover:text-white'}`}>Pricing & Config</button>
            </div>

            {viewMode === 'batches' && (
                <>
                    {/* Batch List */}
                    {!auditBatchId ? (
                        <Card className="p-0 overflow-hidden">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-shellff-dark text-shellff-neutral text-xs uppercase">
                                    <tr>
                                        <th className="p-4">Batch ID</th>
                                        <th className="p-4">Content</th>
                                        <th className="p-4">Quantity</th>
                                        <th className="p-4">Created</th>
                                        <th className="p-4 text-right">Audit</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-shellff-gray">
                                    {(codeStats?.recentBatches || []).map((batch: any) => (
                                        <tr key={batch.batchId} className="hover:bg-white/5 transition-colors">
                                            <td className="p-4 font-mono text-shellff-teal">{batch.batchId}</td>
                                            <td className="p-4">
                                                <p className="font-bold text-white">{batch.albumName}</p>
                                                <p className="text-xs text-shellff-neutral">{batch.albumType}</p>
                                            </td>
                                            <td className="p-4 font-bold text-white">{batch.count}</td>
                                            <td className="p-4 text-shellff-neutral">{new Date(batch.date).toLocaleDateString()}</td>
                                            <td className="p-4 text-right">
                                                <Button size="sm" variant="secondary" className="text-xs h-7 px-2" onClick={() => handleInspectBatch(batch.batchId)}>
                                                    <Eye size={14} className="mr-1"/> Inspect
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </Card>
                    ) : (
                        /* Specific Batch Audit View */
                        <div className="space-y-4">
                            <div className="flex justify-between items-center bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                                <div>
                                    <h3 className="font-bold text-white text-lg">Batch: {auditBatchId}</h3>
                                    <p className="text-xs text-shellff-neutral">Total Codes: {auditCodes.length}</p>
                                </div>
                                <div className="flex gap-2">
                                    <Button size="sm" variant="danger" onClick={() => setShowInvalidateModal(true)}>
                                        <ShieldAlert size={14} className="mr-1"/> Invalidate Range
                                    </Button>
                                    <Button size="sm" variant="ghost" onClick={() => setAuditBatchId(null)}>Close Audit</Button>
                                </div>
                            </div>

                            <Card className="p-0 overflow-hidden max-h-[500px] overflow-y-auto custom-scrollbar">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-shellff-dark text-shellff-neutral uppercase sticky top-0">
                                        <tr>
                                            <th className="p-3">Index</th>
                                            <th className="p-3">Code</th>
                                            <th className="p-3">Hash (Hidden)</th>
                                            <th className="p-3">Owner</th>
                                            <th className="p-3">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-shellff-gray/50">
                                        {auditCodes.map((code, idx) => (
                                            <tr key={code.id} className="hover:bg-white/5">
                                                <td className="p-3 text-shellff-neutral">{idx + 1}</td>
                                                <td className="p-3 font-mono">{code.code}</td>
                                                <td className="p-3 font-mono opacity-50">{code.verificationHash?.substring(0,8)}...</td>
                                                <td className="p-3">{code.owner?.name || 'Creator'} <span className="opacity-50 text-[10px]">({code.owner?.role})</span></td>
                                                <td className="p-3">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${code.status === 'REDEEMED' ? 'bg-green-500/20 text-green-500' : code.status === 'RECALLED' ? 'bg-red-500/20 text-red-500' : 'bg-shellff-gray text-shellff-neutral'}`}>
                                                        {code.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </Card>
                        </div>
                    )}
                </>
            )}

            {viewMode === 'lookup' && (
                <div className="space-y-6">
                    <div className="flex gap-4">
                        <Input placeholder="Enter PCID or Code (e.g. SFF.SCI... or SHL-...)" value={pcidSearch} onChange={e => setPcidSearch(e.target.value)} className="flex-1" />
                        <Button onClick={handleLookup} isLoading={isSearching} disabled={!pcidSearch}><Search size={18} className="mr-2"/> Inspect</Button>
                    </div>

                    {lookupResult && (
                        <Card className="p-6">
                            {lookupResult.found ? (
                                <div className="space-y-6">
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <h3 className="text-xl font-bold text-white mb-1">PCID: {lookupResult.pcid}</h3>
                                            <p className="text-sm text-shellff-neutral font-mono">Code: {lookupResult.code}</p>
                                        </div>
                                        <span className={`px-3 py-1 rounded text-xs font-bold uppercase ${lookupResult.status === 'ACTIVE' ? 'bg-green-500/20 text-green-500' : lookupResult.status === 'REDEEMED' ? 'bg-shellff-teal/20 text-shellff-teal' : 'bg-red-500/20 text-red-500'}`}>
                                            {lookupResult.status}
                                        </span>
                                    </div>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                                        <div>
                                            <p className="text-xs text-shellff-neutral uppercase mb-1">Content</p>
                                            <p className="font-bold text-white">{lookupResult.album?.title}</p>
                                            <p className="text-xs text-shellff-neutral">ID: {lookupResult.album?.id}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-shellff-neutral uppercase mb-1">Creator</p>
                                            <p className="font-bold text-white">{lookupResult.creator?.name}</p>
                                            <p className="text-xs text-shellff-neutral">{lookupResult.creator?.sci}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-shellff-neutral uppercase mb-1">Batch ID</p>
                                            <p className="font-mono text-white">{lookupResult.batchId}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-shellff-neutral uppercase mb-1">Redemption Info</p>
                                            {lookupResult.redeemedBy ? (
                                                <>
                                                    <p className="font-bold text-white">{lookupResult.redeemedBy.name}</p>
                                                    <p className="text-xs text-shellff-neutral">at {new Date(lookupResult.redeemedBy.at).toLocaleString()}</p>
                                                </>
                                            ) : <p className="text-shellff-neutral text-sm italic">Not Redeemed</p>}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center py-10 text-shellff-neutral">
                                    <AlertOctagon size={32} className="mx-auto mb-2 opacity-50"/>
                                    <p>PCID or Code not found.</p>
                                </div>
                            )}
                        </Card>
                    )}
                </div>
            )}

            {viewMode === 'config' && (
                <Card className="p-6">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-xl font-bold text-white">Bulk Pricing Tiers</h3>
                        <Button size="sm" onClick={() => setLocalTiers([...localTiers, { min: 0, max: 0, price: 0.10 }])}><Plus size={14}/> Add Tier</Button>
                    </div>
                    <div className="space-y-2 mb-6">
                        {localTiers.map((tier, idx) => (
                            <div key={idx} className="flex gap-2 items-end bg-shellff-dark p-3 rounded-lg border border-shellff-gray">
                                <Input label="Min Qty" type="number" value={tier.min} onChange={e => {
                                    const newTiers = [...localTiers];
                                    newTiers[idx].min = parseInt(e.target.value);
                                    setLocalTiers(newTiers);
                                }} />
                                <Input label="Max Qty (0 = ∞)" type="number" value={tier.max ?? 0} onChange={e => {
                                    const newTiers = [...localTiers];
                                    const val = parseInt(e.target.value);
                                    newTiers[idx].max = val === 0 ? null : val;
                                    setLocalTiers(newTiers);
                                }} />
                                <Input label="Price/Code ($)" type="number" value={tier.price} onChange={e => {
                                    const newTiers = [...localTiers];
                                    newTiers[idx].price = parseFloat(e.target.value);
                                    setLocalTiers(newTiers);
                                }} />
                                <button onClick={() => setLocalTiers(localTiers.filter((_, i) => i !== idx))} className="mb-3 text-red-500 hover:text-red-400 p-2"><Trash2 size={16}/></button>
                            </div>
                        ))}
                    </div>
                    <div className="flex justify-end">
                        <Button onClick={handleSaveTiers}>Save Configuration</Button>
                    </div>
                </Card>
            )}

            {/* Invalidation Modal */}
            <Modal isOpen={showInvalidateModal} onClose={() => setShowInvalidateModal(false)} title="Invalidate Partial Batch">
                <div className="space-y-4">
                    <div className="bg-red-500/10 border border-red-500 p-4 rounded-xl flex items-center gap-3">
                        <AlertOctagon size={24} className="text-red-500"/>
                        <div>
                            <p className="font-bold text-white">Danger Zone</p>
                            <p className="text-xs text-shellff-neutral">This will permanently invalidate codes in the selected range.</p>
                        </div>
                    </div>
                    <p className="text-sm text-white">Specify range of indices to kill (leave empty for ALL unredeemed):</p>
                    <div className="grid grid-cols-2 gap-4">
                        <Input label="Start Index" type="number" value={invalidationRange.start} onChange={e => setInvalidationRange({...invalidationRange, start: e.target.value})} placeholder="0" />
                        <Input label="End Index" type="number" value={invalidationRange.end} onChange={e => setInvalidationRange({...invalidationRange, end: e.target.value})} placeholder="e.g. 50" />
                    </div>
                    <div className="flex gap-2">
                        <Button variant="ghost" onClick={() => setShowInvalidateModal(false)} className="flex-1">Cancel</Button>
                        <Button variant="danger" onClick={handleInvalidateRange} className="flex-1">Confirm Invalidation</Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};
