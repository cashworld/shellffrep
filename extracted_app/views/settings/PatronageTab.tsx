
import React, { useState } from 'react';
import { User, PatronConfig } from '../../types';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Crown, Zap, Shield, ToggleRight, ToggleLeft, AlertTriangle, Clock, ChevronRight, CheckCircle, Award } from 'lucide-react';
import { apiClient } from '../../services/api';
import { walletService } from '../../services/walletService';

interface PatronageTabProps {
    user: User;
    config: PatronConfig | null;
    onUpdateUser: (user: User) => void;
    showToast: (type: 'success' | 'error', msg: string) => void;
    onNavigate?: (view: string) => void;
}

export const PatronageTab: React.FC<PatronageTabProps> = ({ user, config, onUpdateUser, showToast, onNavigate }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [isPurchasingShield, setIsPurchasingShield] = useState(false);

    // Safe Defaults
    const patron = user.patronage || { 
        points: 0, 
        isActivePatron: false, 
        earningMode: true, 
        skipsRemaining: 0, 
        status: 'inactive' as const,
        cycleStartDate: new Date().toISOString(),
        spotlightPurchased: false,
        activeBoosts: [],
        adShieldExpiresAt: undefined,
        tempPassExpiresAt: undefined
    };

    // Calculate Active State from Subscriptions
    // SAFE: Filter only subs with valid tier
    const activeSubs = user.patronageSubscriptions?.filter(s => s.status === 'ACTIVE' && s.tier) || [];
    const queuedSubs = user.patronageSubscriptions?.filter(s => s.status === 'QUEUED') || [];

    // Derive Perks
    const isSubscribedAdFree = activeSubs.some(s => s.tier?.isAdFree);
    const activeMultiplier = activeSubs.reduce((max, s) => Math.max(max, s.tier?.miningMultiplier || 1), 1);
    
    // Shield Logic
    const shieldExpiry = patron.adShieldExpiresAt ? new Date(patron.adShieldExpiresAt).getTime() : 0;
    const tempPassExpiry = patron.tempPassExpiresAt ? new Date(patron.tempPassExpiresAt).getTime() : 0;
    const isShieldActive = isSubscribedAdFree || shieldExpiry > Date.now() || tempPassExpiry > Date.now();

    const getShieldStatusText = () => {
        if (isSubscribedAdFree) return "Active via Subscription";
        if (shieldExpiry > Date.now()) return `Day Pass Active`;
        if (tempPassExpiry > Date.now()) return `Ad Break Reward Active`;
        return "Inactive";
    };

    const toggleEarningMode = async () => {
        const newMode = !patron.earningMode;
        const penalty = config?.earningModePenalty || 'ALL_REWARDS';
        
        if (!newMode && penalty !== 'NONE') {
            if (!confirm(`Warning: Disabling Earning Mode may pause your ${penalty === 'ALL_REWARDS' ? 'USD & SHC' : penalty} rewards. Continue?`)) {
                return;
            }
        }

        setIsLoading(true);
        try {
            await apiClient.post('/users/earning-mode', { mode: newMode });
            onUpdateUser({ 
                ...user, 
                patronage: { ...patron, earningMode: newMode } 
            });
            showToast('success', `Earning Mode ${newMode ? 'Enabled' : 'Disabled'}`);
        } catch (e: any) {
            showToast('error', e.message || 'Update failed');
        } finally {
            setIsLoading(false);
        }
    };

    const handleBuyShield = async () => {
        setIsPurchasingShield(true);
        try {
            await walletService.purchaseAdShield();
            showToast('success', 'Day Pass Activated!');
            onUpdateUser({
                ...user,
                patronage: { 
                    ...patron, 
                    adShieldExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() 
                }
            });
        } catch (e: any) {
            showToast('error', e.message || "Purchase failed");
        } finally {
            setIsPurchasingShield(false);
        }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            
            {/* Active Subscriptions Section */}
            <div className="space-y-4">
                <div className="flex justify-between items-center px-1">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Crown size={20} className="text-yellow-500 fill-yellow-500"/> My Patronages
                    </h3>
                    {onNavigate && (
                        <button onClick={() => onNavigate('market')} className="text-xs text-shellff-teal hover:underline flex items-center gap-1 font-medium transition-colors">
                            Browse Market <ChevronRight size={14}/>
                        </button>
                    )}
                </div>
                
                {activeSubs.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {activeSubs.map(sub => (
                            <Card key={sub.id} className="p-4 flex items-center gap-4 border-shellff-purple/30 bg-gradient-to-r from-shellff-surface to-purple-900/10">
                                <img src={sub.listing?.contentArt} className="w-14 h-14 rounded-lg object-cover shadow-md" alt="Art"/>
                                <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-white truncate text-base">{sub.listing?.contentTitle}</h4>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-shellff-purple">{sub.tier?.name} Tier</span>
                                        {(sub.tier?.miningMultiplier || 1) > 1 && (
                                            <span className="text-[10px] bg-shellff-teal/10 text-shellff-teal px-1.5 py-0.5 rounded font-bold flex items-center gap-1">
                                                <Zap size={8} fill="currentColor"/> {sub.tier?.miningMultiplier}x
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[10px] text-shellff-neutral mt-1">
                                        Renews: {new Date(sub.endDate || '').toLocaleDateString()}
                                    </p>
                                </div>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <div className="p-8 text-center border-2 border-dashed border-shellff-gray rounded-2xl bg-shellff-surface/30">
                        <Award size={32} className="mx-auto mb-3 text-shellff-neutral opacity-50"/>
                        <p className="text-white font-medium mb-1">No Active Patronages</p>
                        <p className="text-sm text-shellff-neutral mb-4 max-w-xs mx-auto">Support creators directly to unlock Ad-Free listening, special badges, and Mining Boosts.</p>
                        {onNavigate && (
                            <Button onClick={() => onNavigate('market')} variant="secondary" size="sm">
                                Find Creators to Back
                            </Button>
                        )}
                    </div>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Earning Mode */}
                <Card className="p-6 border-shellff-teal/20">
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <h4 className="font-bold text-white flex items-center gap-2"><Zap size={18} className="text-green-400 fill-green-400"/> Earning Mode</h4>
                            <p className="text-[10px] text-shellff-neutral mt-1 uppercase tracking-wider">Stream-to-Earn</p>
                        </div>
                        <button onClick={toggleEarningMode} disabled={isLoading} className="transition-transform active:scale-95">
                            {patron.earningMode ? <ToggleRight size={40} className="text-green-500"/> : <ToggleLeft size={40} className="text-shellff-neutral"/>}
                        </button>
                    </div>
                    
                    <div className="flex items-center justify-between bg-shellff-dark p-4 rounded-xl border border-shellff-gray mb-4">
                        <span className="text-sm text-shellff-neutral font-medium">Network Multiplier</span>
                        <span className="text-2xl font-mono font-bold text-shellff-teal">x{activeMultiplier.toFixed(1)}</span>
                    </div>

                    <div className={`p-3 rounded-lg border flex items-start gap-3 ${patron.earningMode ? 'bg-green-500/10 border-green-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
                        {patron.earningMode ? <CheckCircle size={16} className="text-green-400 shrink-0 mt-0.5"/> : <AlertTriangle size={16} className="text-red-400 shrink-0 mt-0.5"/>}
                        <div>
                            <p className={`text-xs font-bold ${patron.earningMode ? 'text-green-400' : 'text-red-400'}`}>
                                {patron.earningMode ? 'Rewards Active' : 'Rewards Paused'}
                            </p>
                            <p className="text-[10px] text-shellff-neutral mt-1 leading-relaxed">
                                {patron.earningMode ? 'You are earning SHC tokens for every qualified stream.' : 'Enable to start earning tokens while you listen.'}
                            </p>
                        </div>
                    </div>
                </Card>

                {/* Ad Shield */}
                <Card className="p-6 border-blue-500/20">
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <h4 className="font-bold text-white flex items-center gap-2"><Shield size={18} className="text-blue-400 fill-blue-400"/> Ad Shield</h4>
                            <p className="text-[10px] text-shellff-neutral mt-1 uppercase tracking-wider">Interruption Blocker</p>
                        </div>
                        {isShieldActive && <span className="text-[10px] bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded uppercase font-bold border border-blue-500/30">Active</span>}
                    </div>

                    <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-center mb-4">
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1 font-bold">Current Status</p>
                        <p className={`font-bold text-lg ${isShieldActive ? 'text-white' : 'text-shellff-neutral/50'}`}>
                            {getShieldStatusText()}
                        </p>
                    </div>

                    {!isShieldActive ? (
                         <div className="text-center">
                             <p className="text-xs text-shellff-neutral mb-4 leading-relaxed">
                                 Tired of ads? Buy a 24-hour pass or subscribe to any Creator Patronage.
                             </p>
                             <Button size="sm" onClick={handleBuyShield} isLoading={isPurchasingShield} className="w-full bg-blue-600 hover:bg-blue-700 border-none">
                                 Buy Day Pass (${config?.globalDayPassPrice || 0.50})
                             </Button>
                         </div>
                    ) : (
                        <div className="bg-blue-500/10 border border-blue-500/30 p-3 rounded-lg flex items-center justify-center gap-2 text-xs text-blue-300">
                            <Clock size={14} className="shrink-0"/> Enjoy uninterrupted listening.
                        </div>
                    )}
                </Card>
            </div>
        </div>
    );
};
