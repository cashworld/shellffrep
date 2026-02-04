
import React, { useState, useEffect } from 'react';
import { User, PayoutMethod } from '../../types';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { CreditCard, Trash2, Plus, Landmark } from 'lucide-react';
import { walletService } from '../../services/walletService';

interface PayoutsTabProps {
    user: User;
    showToast: (type: 'success' | 'error', msg: string) => void;
}

export const PayoutsTab: React.FC<PayoutsTabProps> = ({ user, showToast }) => {
    const [payoutMethods, setPayoutMethods] = useState<PayoutMethod[]>([]);
    const [showAddPayout, setShowAddPayout] = useState(false);
    const [newPayout, setNewPayout] = useState({ type: 'FIAT', name: '', details: {} as any });
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        loadMethods();
    }, [user.id]);

    const loadMethods = async () => {
        setIsLoading(true);
        try {
            const methods = await walletService.getPayoutMethods();
            setPayoutMethods(Array.isArray(methods) ? methods : []);
        } catch (e) {
            console.error(e);
            setPayoutMethods([]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleAddPayoutMethod = async () => {
        try {
            await walletService.addPayoutMethod({
                userId: user.id,
                type: newPayout.type as any,
                name: newPayout.name,
                details: newPayout.details,
                isDefault: false
            });
            showToast('success', 'Payout method added');
            setShowAddPayout(false);
            loadMethods();
        } catch (e) {
            showToast('error', 'Failed to add method');
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Remove this payout method?')) return;
        try {
            await walletService.deletePayoutMethod(id);
            showToast('success', 'Method removed');
            loadMethods();
        } catch (e) {
            showToast('error', 'Failed to remove');
        }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-2"><CreditCard size={20} className="text-green-400"/> Withdrawal Methods</h3>
                    <p className="text-xs text-shellff-neutral mt-1">Manage linked accounts for cashing out earnings.</p>
                </div>
                <Button size="sm" onClick={() => setShowAddPayout(true)}><Plus size={16} className="mr-2"/> Add Method</Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {payoutMethods.map((method) => (
                    <div key={method.id} className="bg-shellff-dark rounded-xl p-5 border border-shellff-gray hover:border-shellff-purple transition-all flex items-start justify-between group">
                        <div className="flex items-start gap-4">
                            <div className="p-3 bg-shellff-surface rounded-lg text-shellff-neutral">
                                {method.type === 'FIAT' ? <Landmark size={20}/> : <CreditCard size={20}/>}
                            </div>
                            <div>
                                <p className="font-bold text-white text-sm">{method.name}</p>
                                <span className="text-[10px] font-bold text-shellff-neutral bg-shellff-surface px-2 py-0.5 rounded uppercase mt-1 inline-block">{method.type}</span>
                                {method.type === 'FIAT' ? (
                                    <p className="text-xs text-shellff-neutral mt-2 font-mono">{method.details.bankName} •••• {method.details.accountNumber?.slice(-4)}</p>
                                ) : (
                                    <p className="text-xs text-shellff-neutral mt-2 font-mono truncate max-w-[150px]">{method.details.address}</p>
                                )}
                            </div>
                        </div>
                        <button onClick={() => handleDelete(method.id)} className="p-2 text-shellff-neutral hover:text-red-500 hover:bg-white/5 rounded-lg transition-colors opacity-0 group-hover:opacity-100">
                            <Trash2 size={16} />
                        </button>
                    </div>
                ))}
                
                {/* Empty State Card */}
                {payoutMethods.length === 0 && !isLoading && (
                    <div className="col-span-full p-10 text-center border-2 border-dashed border-shellff-gray rounded-2xl bg-shellff-surface/30">
                        <CreditCard size={32} className="mx-auto mb-3 text-shellff-neutral opacity-50"/>
                        <p className="text-sm text-white font-medium">No payout methods linked.</p>
                        <p className="text-xs text-shellff-neutral mb-4">Add a bank account or crypto wallet to withdraw.</p>
                        <Button size="sm" variant="secondary" onClick={() => setShowAddPayout(true)}>Add Now</Button>
                    </div>
                )}
            </div>

            <Modal isOpen={showAddPayout} onClose={() => setShowAddPayout(false)} title="Add Payout Method">
                <div className="space-y-6">
                    <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray">
                        <button onClick={() => setNewPayout({...newPayout, type: 'FIAT'})} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${newPayout.type === 'FIAT' ? 'bg-shellff-surface text-white' : 'text-shellff-neutral'}`}>Bank Account</button>
                        <button onClick={() => setNewPayout({...newPayout, type: 'CRYPTO'})} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${newPayout.type === 'CRYPTO' ? 'bg-shellff-purple text-white' : 'text-shellff-neutral'}`}>Crypto Wallet</button>
                    </div>

                    <Input label="Label (e.g. My Chase Bank)" value={newPayout.name} onChange={e => setNewPayout({...newPayout, name: e.target.value})} placeholder="Give it a name" />
                    
                    {newPayout.type === 'FIAT' ? (
                        <div className="space-y-4 animate-fade-in">
                            <Input label="Bank Name" value={newPayout.details.bankName || ''} onChange={e => setNewPayout({...newPayout, details: {...newPayout.details, bankName: e.target.value}})} />
                            <Input label="Account Number" value={newPayout.details.accountNumber || ''} onChange={e => setNewPayout({...newPayout, details: {...newPayout.details, accountNumber: e.target.value}})} />
                            <Input label="Routing/Swift" value={newPayout.details.routing || ''} onChange={e => setNewPayout({...newPayout, details: {...newPayout.details, routing: e.target.value}})} />
                        </div>
                    ) : (
                        <div className="space-y-4 animate-fade-in">
                            <Input label="Wallet Address" value={newPayout.details.address || ''} onChange={e => setNewPayout({...newPayout, details: {...newPayout.details, address: e.target.value}})} />
                            <Input label="Network (e.g. Solana, TRON)" value={newPayout.details.network || ''} onChange={e => setNewPayout({...newPayout, details: {...newPayout.details, network: e.target.value}})} />
                        </div>
                    )}

                    <Button onClick={handleAddPayoutMethod} className="w-full">Save Method</Button>
                </div>
            </Modal>
        </div>
    );
};
