import React, { useState, useEffect } from 'react';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Album, TerritoryPool, FeatureFlags, WalletBalance } from '../../types';
import { Globe, Rocket, Zap, CreditCard, Wallet, CheckCircle, BarChart3, AlertTriangle } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { walletService } from '../../services/walletService';
import { adService } from '../../services/adService';

interface PromotionWizardProps {
    album: Album;
    isOpen: boolean;
    onClose: () => void;
}

export const PromotionWizard: React.FC<PromotionWizardProps> = ({ album, isOpen, onClose }) => {
    const [step, setStep] = useState(1);
    const [pools, setPoolset] = useState<TerritoryPool[]>([]);
    const [balance, setBalance] = useState<WalletBalance>({ shc: 0, sol: 0, fiat: 0, purchasesBalance: 0, usdLocked: 0, qualifiedStreams: 0, streamsReceived: 0, softLocked: 0, isFrozen: false, cryptoAddresses: {}, localBalances: {} });
    const [flags, setFlags] = useState<FeatureFlags | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Form
    const [formData, setFormData] = useState({
        goal: 'growth',
        budget: 50,
        location: 'Global'
    });

    useEffect(() => {
        if (isOpen) {
            adminService.getRevenuePools().then(setPoolset).catch(() => []);
            adminService.getSystemConfig().then(c => setFlags(c.featureFlags)).catch(() => null);
            walletService.getBalance().then(setBalance).catch(() => null);
        }
    }, [isOpen]);

    const paymentSource = flags?.promotion_payment_source || 'purchases';
    const currentBalance = paymentSource === 'purchases' ? (balance?.purchasesBalance || 0) : (balance?.shc || 0);
    const currencyLabel = paymentSource === 'purchases' ? 'USD' : 'SHC';
    const canAfford = currentBalance >= formData.budget;

    const handleLaunch = async () => {
        if (!canAfford) return alert("Insufficient balance.");
        setIsSubmitting(true);
        try {
            await adService.createCampaign({
                name: `Native Promo: ${album.title}`,
                // Fix: changed 'goal' to 'objective' and mapped its values to match Campaign objective enum
                objective: formData.goal === 'growth' ? 'STREAMS' : 'AWARENESS',
                /* Fix: Changed format to uppercase 'AUDIO' to match type definition */
                format: 'AUDIO',
                /* Fix: Added missing required properties 'currency' and 'isLocal' to budget object */
                budget: { 
                    total: formData.budget, 
                    dailyCap: formData.budget / 10, 
                    spent: 0, 
                    bidAmount: 10, 
                    settlementCurrency: currencyLabel,
                    currency: currencyLabel,
                    isLocal: formData.location !== 'Global'
                },
                // Fix: changed 'targeting' to 'adSets' and 'creative' to 'creatives' as Campaign uses array relationships
                adSets: [{
                    id: `as-${Date.now()}`,
                    name: 'Auto-Generated Promotion Set',
                    locations: [formData.location],
                    genres: [album.genre],
                    miningProfile: 'ALL',
                    bidType: 'CPM',
                    bidAmount: 10
                }],
                creatives: [{
                    id: `cr-${Date.now()}`,
                    title: album.title,
                    assetUrl: album.coverArt,
                    clickUrl: '',
                    headline: album.title,
                    body: album.description,
                    promotedContentId: album.id
                }]
            });
            alert("Promotion live! Your content will now appear as a sponsored recommendation.");
            onClose();
        } catch (e) {
            alert("Failed to launch promotion.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Promote: ${album.title}`}>
            <div className="space-y-6">
                <div className="flex items-center gap-4 mb-8 bg-shellff-dark p-4 rounded-xl border border-white/5">
                    <img src={album.coverArt} className="w-16 h-16 rounded shadow-lg object-cover" />
                    <div>
                        <h4 className="text-white font-bold">{album.title}</h4>
                        <p className="text-xs text-shellff-neutral">{album.genre} • {album.type}</p>
                    </div>
                </div>

                <div className="flex items-center justify-between mb-8 px-4">
                    {[1, 2, 3].map(s => (
                        <div key={s} className={`flex flex-col items-center gap-2 ${step >= s ? 'text-shellff-purple' : 'text-shellff-neutral'}`}>
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold border-2 ${step >= s ? 'bg-shellff-purple border-shellff-purple text-white shadow-glow-purple' : 'bg-transparent border-shellff-gray'}`}>
                                {step > s ? <CheckCircle size={18}/> : s}
                            </div>
                            <span className="text-[10px] font-bold uppercase tracking-widest">{s === 1 ? 'Objective' : s === 2 ? 'Audience' : 'Payment'}</span>
                        </div>
                    ))}
                </div>

                {step === 1 && (
                    <div className="space-y-4 animate-fade-in">
                        <label className="block text-xs font-bold text-shellff-neutral uppercase ml-1">What is your goal?</label>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {[
                                { id: 'growth', label: 'Grow Fans', icon: Zap, desc: 'Maximize discovery for listeners of your genre.' },
                                { id: 'release', label: 'New Launch', icon: Rocket, desc: 'High priority placement for first 48 hours.' }
                            ].map(g => (
                                <div 
                                    key={g.id}
                                    onClick={() => setFormData({...formData, goal: g.id})}
                                    className={`p-5 rounded-2xl border transition-all cursor-pointer ${formData.goal === g.id ? 'bg-shellff-purple/10 border-shellff-purple ring-1 ring-shellff-purple' : 'bg-shellff-dark border-shellff-gray hover:bg-white/5'}`}
                                >
                                    <g.icon size={24} className={formData.goal === g.id ? 'text-shellff-purple' : 'text-shellff-neutral'} />
                                    <p className="text-sm font-bold text-white mt-3">{g.label}</p>
                                    <p className="text-[10px] text-shellff-neutral mt-1">{g.desc}</p>
                                </div>
                            ))}
                        </div>
                        <Button className="w-full mt-4" onClick={() => setStep(2)}>Next: Targeted Audience</Button>
                    </div>
                )}

                {step === 2 && (
                    <div className="space-y-6 animate-fade-in">
                        <div>
                            <label className="block text-xs font-bold text-shellff-neutral uppercase mb-3 ml-1">Target Market</label>
                            <div className="grid grid-cols-2 gap-3">
                                <button 
                                    onClick={() => setFormData({...formData, location: 'Global'})}
                                    className={`p-4 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition-all ${formData.location === 'Global' ? 'bg-shellff-teal/10 border-shellff-teal text-white shadow-glow-teal' : 'bg-shellff-dark border-shellff-gray text-shellff-neutral'}`}
                                >
                                    <Globe size={16}/> Global
                                </button>
                                {pools.map(p => (
                                    <button 
                                        key={p.code}
                                        onClick={() => setFormData({...formData, location: p.code})}
                                        className={`p-4 rounded-xl border text-sm font-bold transition-all ${formData.location === p.code ? 'bg-shellff-teal/10 border-shellff-teal text-white shadow-glow-teal' : 'bg-shellff-dark border-shellff-gray text-shellff-neutral'}`}
                                    >
                                        {p.country}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <Input 
                            label={`Promotion Budget (${currencyLabel})`} 
                            type="number" 
                            value={formData.budget} 
                            onChange={e => setFormData({...formData, budget: parseFloat(e.target.value)})} 
                        />

                        <div className="flex gap-2 pt-4">
                            <Button variant="ghost" className="flex-1" onClick={() => setStep(1)}>Back</Button>
                            <Button className="flex-1" onClick={() => setStep(3)}>Next: Confirm</Button>
                        </div>
                    </div>
                )}

                {step === 3 && (
                    <div className="space-y-6 animate-fade-in">
                        <div className="bg-shellff-dark p-6 rounded-2xl border border-shellff-gray text-center space-y-4">
                            <div className="flex flex-col items-center">
                                <p className="text-xs text-shellff-neutral uppercase font-bold mb-1">Estimated Reach</p>
                                <p className="text-4xl font-display font-bold text-shellff-teal flex items-center gap-2">
                                    <BarChart3 size={32}/> {(formData.budget * 250).toLocaleString()}
                                </p>
                                <p className="text-[10px] text-shellff-neutral">Estimated daily impressions in {formData.location}</p>
                            </div>
                            
                            <div className="h-px bg-white/5 w-full"></div>
                            
                            <div className="flex justify-between items-center px-4">
                                <div className="text-left">
                                    <p className="text-[10px] text-shellff-neutral uppercase font-bold">Payment Method</p>
                                    <p className="text-white text-sm font-bold flex items-center gap-2">
                                        {paymentSource === 'purchases' ? <CreditCard size={14}/> : <Wallet size={14}/>}
                                        {paymentSource === 'purchases' ? 'Purchases Wallet' : 'SHC Rewards'}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] text-shellff-neutral uppercase font-bold">Balance</p>
                                    <p className={`text-sm font-bold ${canAfford ? 'text-green-400' : 'text-red-500'}`}>{currentBalance.toLocaleString()} {currencyLabel}</p>
                                </div>
                            </div>
                        </div>

                        {!canAfford && (
                            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex gap-3 text-red-500">
                                <AlertTriangle className="shrink-0 mt-0.5" size={18} />
                                <p className="text-xs">Insufficient balance in your {paymentSource} wallet. Please top up or earn more rewards to launch this promotion.</p>
                            </div>
                        )}

                        <div className="flex gap-2">
                            <Button variant="ghost" className="flex-1" onClick={() => setStep(2)}>Back</Button>
                            <Button 
                                className="flex-[2] h-14 shadow-glow-purple font-bold uppercase tracking-widest" 
                                onClick={handleLaunch} 
                                isLoading={isSubmitting}
                                disabled={!canAfford}
                            >
                                Launch Promotion
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </Modal>
    );
};
