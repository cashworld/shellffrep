
import React, { useState, useEffect } from 'react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Zap, Hammer, Activity, ToggleLeft, ToggleRight, AlertTriangle, ShieldCheck } from 'lucide-react';
import { MiningConfig } from '../../types';
import { adminService } from '../../services/adminService';
import { apiClient } from '../../services/api';

const DEFAULT_CONFIG: MiningConfig = {
    enabled: true,
    baseRate: 0.001,
    globalDailyCap: 10000,
    userDailyCap: 50
};

export const AdminMining: React.FC = () => {
    const [config, setConfig] = useState<MiningConfig>(DEFAULT_CONFIG);
    const [stats, setStats] = useState({ totalMinedToday: 0, activeMiners: 0 });
    const [isSaving, setIsSaving] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setIsSyncing(true);
        try {
            const sysConfig = await adminService.getSystemConfig();
            if (sysConfig?.miningConfig) {
                setConfig({
                    ...DEFAULT_CONFIG,
                    ...sysConfig.miningConfig,
                    baseRate: sysConfig.miningConfig.baseRate ?? DEFAULT_CONFIG.baseRate,
                    globalDailyCap: sysConfig.miningConfig.globalDailyCap ?? DEFAULT_CONFIG.globalDailyCap,
                    userDailyCap: sysConfig.miningConfig.userDailyCap ?? DEFAULT_CONFIG.userDailyCap
                });
            }
            
            const liveStats = await apiClient.get<any>('/mining/stats').catch(() => ({ totalMinedToday: 0, activeMiners: 0 }));
            setStats(liveStats || { totalMinedToday: 0, activeMiners: 0 });
        } catch (e) {
            console.error("Mining config sync failed");
        } finally {
            setIsSyncing(false);
        }
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            await adminService.updateSystemConfig({ miningConfig: config });
            alert("Mining parameters updated.");
        } catch (e) {
            alert("Update failed.");
        } finally {
            setIsSaving(false);
        }
    };

    const toggleMining = () => {
        setConfig(prev => ({ ...prev, enabled: !prev.enabled }));
    };

    return (
        <div className="space-y-6 animate-fade-in pb-20">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        <Hammer size={24} className="text-shellff-teal" /> Mining & Tokenomics
                    </h3>
                    <p className="text-sm text-shellff-neutral">Control virtual SHC emission rates and caps.</p>
                </div>
                <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={loadData} isLoading={isSyncing}>Refresh Stats</Button>
                    <Button size="sm" onClick={handleSave} isLoading={isSaving}>Save Changes</Button>
                </div>
            </div>

            {/* Overview Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="p-6 border-l-4 border-l-shellff-teal bg-gradient-to-br from-shellff-surface to-teal-900/10">
                    <div className="flex justify-between items-start mb-2">
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest">Total Mined (24h)</p>
                        <Activity size={16} className="text-shellff-teal animate-pulse" />
                    </div>
                    <p className="text-3xl font-bold text-white">{(stats.totalMinedToday ?? 0).toFixed(2)} <span className="text-sm text-shellff-teal">vSHC</span></p>
                    <div className="h-1.5 bg-shellff-dark rounded-full mt-3 overflow-hidden">
                        <div className="h-full bg-shellff-teal" style={{ width: `${Math.min(100, ((stats.totalMinedToday ?? 0) / (config.globalDailyCap || 1)) * 100)}%` }}></div>
                    </div>
                    <p className="text-[10px] text-shellff-neutral mt-1 text-right">{Math.round(((stats.totalMinedToday ?? 0) / (config.globalDailyCap || 1)) * 100)}% of Daily Cap</p>
                </Card>

                <Card className="p-6 border-l-4 border-l-shellff-purple">
                    <div className="flex justify-between items-start mb-2">
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest">Active Miners</p>
                        <Zap size={16} className="text-shellff-purple" />
                    </div>
                    <p className="text-3xl font-bold text-white">{stats.activeMiners.toLocaleString()}</p>
                    <p className="text-[10px] text-shellff-neutral mt-2">Unique users earning in last hour</p>
                </Card>

                <Card className="p-6 border-l-4 border-l-green-500">
                     <div className="flex justify-between items-start mb-2">
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest">System Status</p>
                        <ShieldCheck size={16} className="text-green-500" />
                    </div>
                    <p className={`text-3xl font-bold ${config.enabled ? 'text-green-400' : 'text-red-400'}`}>
                        {config.enabled ? 'ONLINE' : 'PAUSED'}
                    </p>
                    <p className="text-[10px] text-shellff-neutral mt-2">Emission Engine State</p>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Configuration Panel */}
                <Card className="p-6">
                    <div className="flex justify-between items-center mb-6">
                        <h4 className="text-lg font-bold text-white">Emission Controls</h4>
                        <div className="flex items-center gap-2 p-2 bg-shellff-dark rounded-lg border border-shellff-gray">
                            <span className={`text-xs font-bold ${config.enabled ? 'text-green-400' : 'text-red-400'}`}>
                                {config.enabled ? 'Mining Active' : 'Mining Disabled'}
                            </span>
                            <button onClick={toggleMining}>
                                {config.enabled ? <ToggleRight size={24} className="text-green-400"/> : <ToggleLeft size={24} className="text-red-400"/>}
                            </button>
                        </div>
                    </div>

                    <div className="space-y-6">
                        <div>
                             <Input 
                                label="Base Emission Rate (vSHC / second)" 
                                type="number" 
                                step="0.0001" 
                                value={config.baseRate} 
                                onChange={e => setConfig({...config, baseRate: parseFloat(e.target.value)})} 
                            />
                            <p className="text-[10px] text-shellff-neutral mt-1 flex items-center gap-1">
                                <Zap size={10}/> Approx {((config.baseRate ?? 0) * 180).toFixed(2)} vSHC per 3-min song.
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                             <Input 
                                label="Global Daily Cap" 
                                type="number" 
                                value={config.globalDailyCap} 
                                onChange={e => setConfig({...config, globalDailyCap: parseInt(e.target.value)})} 
                            />
                             <Input 
                                label="User Daily Cap" 
                                type="number" 
                                value={config.userDailyCap} 
                                onChange={e => setConfig({...config, userDailyCap: parseInt(e.target.value)})} 
                            />
                        </div>
                        <p className="text-[10px] text-shellff-neutral italic">
                            Caps reset at 00:00 UTC. If global cap is hit, mining pauses for all users until reset.
                        </p>
                    </div>
                </Card>

                {/* Simulation / Info Panel */}
                <div className="space-y-6">
                    <Card className="p-6 bg-yellow-500/5 border-yellow-500/20">
                        <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                            <AlertTriangle size={18} className="text-yellow-500"/> Inflation Watch
                        </h4>
                        <div className="space-y-4 text-sm text-shellff-neutral">
                            <div className="flex justify-between border-b border-white/5 pb-2">
                                <span>Max Daily Emission</span>
                                <span className="text-white font-mono">{config.globalDailyCap.toLocaleString()} vSHC</span>
                            </div>
                            <div className="flex justify-between border-b border-white/5 pb-2">
                                <span>Projected Monthly Supply</span>
                                <span className="text-white font-mono">{(config.globalDailyCap * 30).toLocaleString()} vSHC</span>
                            </div>
                            <div className="flex justify-between pt-2">
                                <span>Max User Earnings (30 days)</span>
                                <span className="text-shellff-teal font-mono">{(config.userDailyCap * 30).toLocaleString()} vSHC</span>
                            </div>
                        </div>
                    </Card>

                    <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray text-center">
                        <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-2">Current Token Value (Peg)</p>
                        <p className="text-2xl font-bold text-white">100 vSHC = 1 SHC</p>
                        <Button variant="ghost" size="sm" className="mt-2 text-xs">Adjust Exchange Rate</Button>
                    </div>
                </div>
            </div>
        </div>
    );
};
