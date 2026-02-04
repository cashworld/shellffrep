
import React, { useState, useEffect } from 'react';
import { Card } from '../../components/Card';
import { ResponsiveContainer, AreaChart, CartesianGrid, XAxis, YAxis, Tooltip, Area } from 'recharts';
import { TrendingUp, Megaphone, ShieldCheck, AlertTriangle, CheckCircle, Play, Eye } from 'lucide-react';
import { AdminMetric, Campaign } from '../../types';
import { Button } from '../../components/Button';
import { apiClient } from '../../services/api';

interface AdminDashboardProps {
    metrics: AdminMetric[];
    historicalAnalytics: any[];
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ metrics, historicalAnalytics }) => {
    const [pendingAds, setPendingAds] = useState<Campaign[]>([]);
    const [isLoadingAds, setIsLoadingAds] = useState(false);

    useEffect(() => {
        loadPendingAds();
    }, []);

    const loadPendingAds = async () => {
        setIsLoadingAds(true);
        try {
            const res = await apiClient.get<Campaign[]>('/admin/ads/pending');
            setPendingAds(Array.isArray(res) ? res : []);
        } catch (e) {
            setPendingAds([]);
        } finally {
            setIsLoadingAds(false);
        }
    };

    const handleAdReview = async (id: string, status: 'ACTIVE' | 'REJECTED') => {
        try {
            await apiClient.post('/admin/ads/review', { campaignId: id, status });
            setPendingAds(prev => prev.filter(a => a.id !== id));
        } catch (e) {
            alert('Review action failed');
        }
    };

    return (
        <div className="space-y-8 animate-fade-in pb-20">
            {/* Top Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {metrics.map((metric, idx) => (
                    <Card key={idx} className="p-6">
                        <p className="text-sm text-shellff-neutral uppercase tracking-widest">{metric.label}</p>
                        <div className="flex items-end justify-between mt-2">
                            <h3 className="text-3xl font-bold text-white font-display">{metric.value}</h3>
                            <span className={`text-sm font-bold flex items-center gap-1 ${metric.trendUp ? 'text-green-500' : 'text-red-500'}`}>
                                {metric.trendUp ? '↑' : '↓'} {metric.trend}%
                            </span>
                        </div>
                    </Card>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Main Chart */}
                <Card className="p-6 lg:col-span-2">
                    <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                        <TrendingUp size={20} className="text-shellff-purple"/> Global Stream Activity
                    </h3>
                    <div className="h-80 w-full">
                        {historicalAnalytics.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={historicalAnalytics}>
                                    <defs>
                                        <linearGradient id="colorStreams" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#9B5DE5" stopOpacity={0.8}/>
                                            <stop offset="95%" stopColor="#9B5DE5" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                                    <XAxis dataKey="date" stroke="#666" fontSize={12} />
                                    <YAxis stroke="#666" fontSize={12} />
                                    <Tooltip contentStyle={{ backgroundColor: '#1E1E1E', border: '1px solid #333' }} />
                                    <Area type="monotone" dataKey="totalStreams" stroke="#9B5DE5" fillOpacity={1} fill="url(#colorStreams)" name="Streams" />
                                    <Area type="monotone" dataKey="activeUsers" stroke="#00F5D4" fill="transparent" name="Listeners" />
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="h-full flex items-center justify-center text-shellff-neutral border border-dashed border-shellff-gray rounded-xl">Historical ledger syncing...</div>
                        )}
                    </div>
                </Card>

                {/* Ad Studio Review Queue */}
                <Card className="p-6 border-shellff-purple/30 bg-gradient-to-br from-shellff-surface to-purple-900/5">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-bold text-white flex items-center gap-2">
                            <Megaphone size={20} className="text-shellff-purple" /> Studio Queue
                        </h3>
                        <span className="bg-shellff-purple text-white text-[10px] px-2 py-1 rounded-full font-bold">{pendingAds.length} PENDING</span>
                    </div>

                    <div className="space-y-4 max-h-[350px] overflow-y-auto pr-1 custom-scrollbar">
                        {pendingAds.map(ad => (
                            <div key={ad.id} className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray group">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="h-10 w-10 bg-shellff-surface rounded-lg flex items-center justify-center border border-shellff-gray text-shellff-neutral">
                                        <Play size={18} />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-bold text-white truncate">{ad.name}</p>
                                        <p className="text-[10px] text-shellff-neutral uppercase">Target: {(ad.targeting as any).locations[0] || 'Global'}</p>
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <Button size="sm" variant="ghost" className="flex-1 text-[10px] h-8 bg-white/5" onClick={() => window.open((ad.creative as any).assetUrl, '_blank')}>
                                        <Eye size={12} className="mr-1"/> Preview
                                    </Button>
                                    <Button size="sm" variant="danger" className="flex-1 text-[10px] h-8" onClick={() => handleAdReview(ad.id, 'REJECTED')}>
                                        Reject
                                    </Button>
                                    <Button size="sm" className="flex-1 text-[10px] h-8 bg-green-600 border-none" onClick={() => handleAdReview(ad.id, 'ACTIVE')}>
                                        Approve
                                    </Button>
                                </div>
                            </div>
                        ))}
                        {pendingAds.length === 0 && !isLoadingAds && (
                            <div className="text-center py-10 text-shellff-neutral">
                                <CheckCircle size={32} className="mx-auto mb-2 opacity-20 text-green-500" />
                                <p className="text-xs">No ads pending review.</p>
                            </div>
                        )}
                        {isLoadingAds && <div className="text-center py-10 animate-pulse text-shellff-neutral text-xs">Syncing queue...</div>}
                    </div>
                    
                    <Button variant="ghost" className="w-full mt-6 text-xs text-shellff-purple" onClick={() => window.location.hash = 'admin_ads'}>
                        Manage All Studio Campaigns →
                    </Button>
                </Card>
            </div>
        </div>
    );
};
