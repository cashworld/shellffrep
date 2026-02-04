import React, { useState, useEffect } from 'react';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Venture, ProjectKey, WalletBalance } from '../types';
import { apiClient } from '../services/api';
import { walletService } from '../services/walletService';
import { TrendingUp, DollarSign, ArrowRight, Activity, PieChart, RefreshCw, UserCheck, ShieldCheck, Clock, Rocket } from 'lucide-react';

export const Portfolio: React.FC = () => {
    const [portfolio, setPortfolio] = useState<ProjectKey[]>([]);
    const [balance, setBalance] = useState<WalletBalance | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [claimingId, setClaimingId] = useState<string | null>(null);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setIsLoading(true);
        try {
            const [pData, bData] = await Promise.all([
                apiClient.get<ProjectKey[]>('/market/ventures/portfolio'),
                walletService.getBalance()
            ]);
            setPortfolio(pData || []);
            setBalance(bData);
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleClaim = async (keyId: string) => {
        setClaimingId(keyId);
        try {
            await apiClient.post(`/market/ventures/claim/${keyId}`, {});
            alert("Yield claimed successfully!");
            loadData();
        } catch (e: any) {
            alert(e.message || "Claim failed");
        } finally {
            setClaimingId(null);
        }
    };

    const handleClaimAll = async () => {
        setClaimingId('ALL');
        try {
            await apiClient.post(`/market/ventures/claim-all`, {});
            alert("All yields claimed!");
            loadData();
        } catch (e: any) {
            alert(e.message || "Bulk claim failed");
        } finally {
            setClaimingId(null);
        }
    };

    const totalYieldValue = portfolio.reduce((acc, item) => {
        // Simple approximation for demo. In reality, sum across currencies.
        const claimable = item.claimableYield?.['USD'] || 0;
        return acc + claimable;
    }, 0);

    return (
        <div className="space-y-8 animate-fade-in pb-20 max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-3xl font-display font-bold text-white">Investment Portfolio</h2>
                    <p className="text-shellff-neutral text-sm">Manage your Venture Nodes and claim Dividend Yields.</p>
                </div>
                <div className="flex gap-3">
                    <Button variant="secondary" size="sm" onClick={loadData} disabled={isLoading}>
                        <RefreshCw size={16} className={`mr-2 ${isLoading ? 'animate-spin' : ''}`}/> Refresh
                    </Button>
                    <Button onClick={handleClaimAll} disabled={totalYieldValue <= 0 || isLoading} className="shadow-glow-teal">
                        <DollarSign size={16} className="mr-2"/> Claim All Yields (${totalYieldValue.toFixed(2)})
                    </Button>
                </div>
            </div>

            {/* Overview Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="p-6 border-l-4 border-l-shellff-purple bg-gradient-to-br from-shellff-surface to-purple-900/10">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Total Active Nodes</p>
                    <p className="text-3xl font-bold text-white">{portfolio.reduce((sum, k) => sum + k.quantity, 0)}</p>
                </Card>
                <Card className="p-6 border-l-4 border-l-green-500 bg-gradient-to-br from-shellff-surface to-green-900/10">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Lifetime Yield Earned</p>
                    <p className="text-3xl font-bold text-green-400">${portfolio.reduce((sum, k) => sum + (k.yieldEarned || 0), 0).toFixed(2)}</p>
                </Card>
                <Card className="p-6 border-l-4 border-l-shellff-teal bg-gradient-to-br from-shellff-surface to-teal-900/10">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Pending Claimable</p>
                    <p className="text-3xl font-bold text-white flex items-center gap-2">
                        ${totalYieldValue.toFixed(2)} <span className="text-xs font-normal text-shellff-teal bg-shellff-teal/10 px-2 py-0.5 rounded">Ready</span>
                    </p>
                </Card>
            </div>

            {/* Portfolio Grid */}
            <div className="grid grid-cols-1 gap-4">
                {portfolio.map(key => {
                    const venture = key.venture;
                    const claimableUSD = key.claimableYield?.['USD'] || 0;
                    const hasManager = !!venture?.managerId;
                    
                    return (
                        <Card key={key.id} className="p-0 overflow-hidden border-shellff-gray hover:border-shellff-purple transition-all">
                            <div className="flex flex-col md:flex-row">
                                {/* Visual */}
                                <div className="md:w-64 h-48 md:h-auto relative bg-black">
                                    <img src={venture?.coverArt} className="w-full h-full object-cover opacity-80" />
                                    <div className="absolute inset-0 bg-gradient-to-r from-black/50 to-transparent" />
                                    <div className="absolute top-3 left-3 bg-shellff-purple text-white text-[10px] font-bold px-2 py-1 rounded uppercase tracking-widest shadow-lg">
                                        {venture?.type} Node
                                    </div>
                                    {hasManager && (
                                        <div className="absolute bottom-3 left-3 bg-blue-600 text-white text-[10px] font-bold px-2 py-1 rounded uppercase flex items-center gap-1 shadow-lg border border-blue-400/50">
                                            <ShieldCheck size={12}/> Managed
                                        </div>
                                    )}
                                </div>

                                {/* Details */}
                                <div className="flex-1 p-6 flex flex-col justify-between">
                                    <div className="flex justify-between items-start mb-4">
                                        <div>
                                            <h3 className="text-xl font-bold text-white">{venture?.title}</h3>
                                            <div className="flex items-center gap-2 mt-1">
                                                <p className="text-sm text-shellff-neutral">{venture?.creatorName}</p>
                                                {hasManager && (
                                                    <span className="text-[10px] text-blue-400 flex items-center gap-1 bg-blue-900/20 px-2 py-0.5 rounded border border-blue-500/30">
                                                        <UserCheck size={10}/> Shellff Manager Active
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-bold text-white">{key.quantity} Nodes Owned</p>
                                            <p className="text-xs text-shellff-neutral">Acquired: {new Date(key.purchaseDate || Date.now()).toLocaleDateString()}</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4 bg-shellff-dark p-4 rounded-xl border border-shellff-gray/50">
                                        <div>
                                            <p className="text-[10px] text-shellff-neutral uppercase tracking-wider">Purchase Price</p>
                                            <p className="text-sm font-mono text-white">${Number(key.purchasePrice).toFixed(2)}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-shellff-neutral uppercase tracking-wider">Total Yield</p>
                                            <p className="text-sm font-mono text-green-400">${Number(key.yieldEarned).toFixed(2)}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-shellff-neutral uppercase tracking-wider">ROI</p>
                                            <p className="text-sm font-mono text-shellff-teal">{((Number(key.yieldEarned) / Number(key.purchasePrice)) * 100).toFixed(1)}%</p>
                                        </div>
                                        <div className="flex items-center justify-end">
                                            {claimableUSD > 0 ? (
                                                <Button 
                                                    size="sm" 
                                                    onClick={() => handleClaim(key.id)} 
                                                    isLoading={claimingId === key.id}
                                                    className="bg-green-600 hover:bg-green-700 border-none shadow-glow-green animate-pulse"
                                                >
                                                    Claim ${claimableUSD.toFixed(2)}
                                                </Button>
                                            ) : (
                                                <span className="text-xs text-shellff-neutral italic flex items-center gap-1"><Clock size={12}/> Yield Pending</span>
                                            )}
                                        </div>
                                    </div>
                                    
                                    {/* Yield History Mini-Log */}
                                    <div className="mt-2 pt-2 border-t border-shellff-gray/30">
                                        <p className="text-[10px] text-shellff-neutral uppercase font-bold mb-2 flex items-center gap-1">
                                            <Activity size={10}/> Recent Distribution Activity
                                        </p>
                                        <div className="space-y-1">
                                            {/* Mock logs for demo if real ones missing */}
                                            <div className="flex justify-between text-xs text-shellff-neutral">
                                                <span>External Injection (Spotify Q3)</span>
                                                <span className="text-green-400">+$0.45 / Node</span>
                                            </div>
                                            <div className="flex justify-between text-xs text-shellff-neutral">
                                                <span>Shellff Stream Yield (Oct)</span>
                                                <span className="text-green-400">+$0.02 / Node</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </Card>
                    );
                })}

                {portfolio.length === 0 && !isLoading && (
                    <div className="p-20 text-center border-2 border-dashed border-shellff-gray rounded-2xl bg-shellff-surface/30">
                        <Rocket size={48} className="mx-auto mb-4 text-shellff-neutral opacity-50"/>
                        <h3 className="text-xl font-bold text-white mb-2">No Active Investments</h3>
                        <p className="text-shellff-neutral mb-6">Start backing projects in the Venture Market to earn yield.</p>
                        <Button onClick={() => window.location.hash = 'market'}>Browse Ventures</Button>
                    </div>
                )}
            </div>
        </div>
    );
};
