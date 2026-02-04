
import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Input } from './Input';
import { Zap, Globe, ArrowRight, Wallet, AlertTriangle } from 'lucide-react';
import { walletService } from '../services/walletService';
import { adminService } from '../services/adminService';
import { TippingConfig, WalletBalance, TerritoryPool } from '../types';

interface TipModalProps {
    isOpen: boolean;
    onClose: () => void;
    targetUserId: string;
    targetUserName: string;
}

export const TipModal: React.FC<TipModalProps> = ({ isOpen, onClose, targetUserId, targetUserName }) => {
    const [amount, setAmount] = useState('');
    const [currency, setCurrency] = useState('SHC');
    const [config, setConfig] = useState<TippingConfig | null>(null);
    const [balance, setBalance] = useState<WalletBalance | null>(null);
    const [pools, setPools] = useState<TerritoryPool[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [estimate, setEstimate] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            loadData();
        }
    }, [isOpen]);

    useEffect(() => {
        calculateEstimate();
    }, [amount, currency, pools]);

    const loadData = async () => {
        try {
            const [sysConfig, bal, poolList] = await Promise.all([
                adminService.getSystemConfig(),
                walletService.getBalance(),
                adminService.getRevenuePools()
            ]);
            setConfig(sysConfig.tippingConfig || { enabled: true, allowShc: true, allowFiat: true, allowCrossBorder: true, fiatFeePercent: 5 });
            setBalance(bal);
            setPools(poolList);
        } catch (e) { console.error(e); }
    };

    const calculateEstimate = () => {
        if (!amount || isNaN(parseFloat(amount))) {
            setEstimate(null);
            return;
        }

        const val = parseFloat(amount);
        
        if (currency === 'SHC') {
            setEstimate(`${val} SHC`);
            return;
        }

        if (currency === 'USD') {
            const fee = val * ((config?.fiatFeePercent || 5) / 100);
            setEstimate(`~$${(val - fee).toFixed(2)} USD (after fees)`);
            return;
        }

        // Local Currency
        const pool = pools.find(p => p.currency === currency);
        if (pool) {
            const rate = pool.exchangeRate || 1;
            const usdVal = val / rate;
            const fee = usdVal * ((config?.fiatFeePercent || 5) / 100);
            setEstimate(`~$${(usdVal - fee).toFixed(2)} USD (Global Credit)`);
        }
    };

    const handleTip = async () => {
        if (!amount) return;
        setIsProcessing(true);
        try {
            await walletService.tipUser(targetUserId, parseFloat(amount), currency);
            alert(`Sent ${amount} ${currency} to ${targetUserName}!`);
            onClose();
            setAmount('');
        } catch (e: any) {
            alert(e.message || "Tip failed");
        } finally {
            setIsProcessing(false);
        }
    };

    const getAvailableBalance = () => {
        if (!balance) return 0;
        if (currency === 'SHC') return balance.shc;
        if (currency === 'USD') return balance.purchasesBalance;
        return (balance.localBalances as any)?.[currency]?.purchases || 0;
    };

    const available = getAvailableBalance();
    const canAfford = available >= parseFloat(amount || '0');

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Tip ${targetUserName}`}>
            <div className="space-y-6">
                {/* Method Selector */}
                <div>
                    <label className="block text-xs font-medium text-shellff-neutral mb-2 ml-1">Select Asset</label>
                    <div className="grid grid-cols-3 gap-2">
                        {config?.allowShc && (
                            <button onClick={() => setCurrency('SHC')} className={`p-3 rounded-xl border text-center transition-all ${currency === 'SHC' ? 'bg-shellff-purple text-white border-shellff-purple shadow-glow-purple' : 'bg-shellff-dark border-shellff-gray text-shellff-neutral'}`}>
                                <Zap size={20} className="mx-auto mb-1"/>
                                <span className="text-xs font-bold">SHC</span>
                            </button>
                        )}
                        {config?.allowFiat && (
                            <button onClick={() => setCurrency('USD')} className={`p-3 rounded-xl border text-center transition-all ${currency === 'USD' ? 'bg-green-600 text-white border-green-600' : 'bg-shellff-dark border-shellff-gray text-shellff-neutral'}`}>
                                <Globe size={20} className="mx-auto mb-1"/>
                                <span className="text-xs font-bold">USD</span>
                            </button>
                        )}
                        {config?.allowFiat && config.allowCrossBorder && balance?.localBalances && Object.keys(balance.localBalances).map(curr => (
                            <button key={curr} onClick={() => setCurrency(curr)} className={`p-3 rounded-xl border text-center transition-all ${currency === curr ? 'bg-shellff-teal text-black border-shellff-teal' : 'bg-shellff-dark border-shellff-gray text-shellff-neutral'}`}>
                                <Wallet size={20} className="mx-auto mb-1"/>
                                <span className="text-xs font-bold">{curr}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                    <div className="flex justify-between text-xs mb-1">
                        <span className="text-shellff-neutral">Available</span>
                        <span className={`font-bold ${canAfford ? 'text-green-400' : 'text-red-500'}`}>{available.toLocaleString()} {currency}</span>
                    </div>
                    <Input 
                        label={`Amount to Send (${currency})`} 
                        type="number" 
                        value={amount} 
                        onChange={e => setAmount(e.target.value)} 
                        autoFocus
                    />
                </div>

                {estimate && (
                    <div className="p-3 bg-shellff-surface rounded-xl border border-shellff-gray/50 flex items-center justify-between text-sm">
                        <span className="text-shellff-neutral">Receiver Gets:</span>
                        <span className="text-white font-bold flex items-center gap-2">
                             {estimate} <ArrowRight size={14}/>
                        </span>
                    </div>
                )}

                {currency !== 'SHC' && currency !== 'USD' && (
                     <div className="flex items-start gap-2 bg-blue-500/10 p-3 rounded-lg border border-blue-500/30">
                         <Globe size={14} className="text-blue-400 mt-0.5 shrink-0"/>
                         <p className="text-[10px] text-blue-200">
                             Smart Routing: Your {currency} will be auto-converted to Global USD for the creator.
                         </p>
                     </div>
                )}

                <Button onClick={handleTip} disabled={!canAfford || !amount || isProcessing} isLoading={isProcessing} className="w-full h-14 font-bold shadow-glow-purple">
                    Confirm Tip
                </Button>
            </div>
        </Modal>
    );
};
