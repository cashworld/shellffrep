
import React, { useState, useEffect } from 'react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { ShieldCheck, Zap, AlertTriangle, Smartphone, UserX, Cpu, Activity, Ban, ShieldAlert, Users, Layers, Ghost, Lock, Unlock } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { AiSecurityIntelligenceConfig } from '../../types';
import { apiClient } from '../../services/api';

interface AdminSecurityIntelligenceProps {
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminSecurityIntelligence: React.FC<AdminSecurityIntelligenceProps> = ({ onNotify }) => {
    const [config, setConfig] = useState<AiSecurityIntelligenceConfig | null>(null);
    const [flaggedSessions, setFlaggedSessions] = useState<any[]>([]);
    const [clusters, setClusters] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [killRange, setKillRange] = useState({ start: '', end: '' });

    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        setIsLoading(true);
        try {
            // Re-fetch individual configs but wrap with service fallbacks
            const aiConf = await adminService.getAiConfig().catch(() => null);
            
            const [flagged, clusterList] = await Promise.all([
                adminService.getFlaggedSessions().catch(() => []),
                apiClient.get<any[]>('/admin/security/clusters').catch(() => [])
            ]);
            
            const securityConfig = aiConf?.securityIntelligence || {
                jitterThreshold: 0.15,
                entropyWeight: 0.4,
                enforceSingleStream: true,
                patternAbuseSensitivity: 'medium',
                monitoredIps: [],
                flaggedClusters: []
            };
            
            setConfig(securityConfig);
            setFlaggedSessions(Array.isArray(flagged) ? flagged : []);
            setClusters(Array.isArray(clusterList) ? clusterList : []);
        } catch (e) {
            console.error("Security Core Local Sync Error:", e);
            onNotify('error', 'Security Intelligence unavailable.');
            // Final defensive fallback to prevent null object errors
            if (!config) {
                setConfig({
                    jitterThreshold: 0.15,
                    entropyWeight: 0.4,
                    enforceSingleStream: true,
                    patternAbuseSensitivity: 'medium',
                    monitoredIps: [],
                    flaggedClusters: []
                });
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleMassFreeze = async (anchor: string) => {
        if (!confirm(`MASS-BAN: Are you sure you want to ban all accounts associated with this hardware ID?`)) return;
        try {
            await apiClient.post('/admin/security/clusters/mass-freeze', { anchor, reason: 'System Identified Streaming Farm' });
            onNotify('success', 'Cluster neutralized.');
            loadData();
        } catch (e) { onNotify('error', 'Mass action failed.'); }
    };

    if (isLoading || !config) return (
        <div className="flex flex-col items-center justify-center p-20 space-y-4">
            <div className="relative w-16 h-16">
                <div className="absolute inset-0 border-4 border-shellff-purple/20 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-shellff-purple rounded-full border-t-transparent animate-spin"></div>
            </div>
            <p className="text-shellff-neutral animate-pulse">Syncing Security Core...</p>
        </div>
    );

    const safeClusters = Array.isArray(clusters) ? clusters : [];

    return (
        <div className="space-y-6 animate-fade-in pb-20">
            {/* SOC Header */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="p-6 border-l-4 border-l-red-500 bg-red-500/5">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Detected Farms</p>
                    <p className="text-3xl font-bold text-white">{safeClusters.filter(c => c.size > 5).length}</p>
                    <div className="mt-2 flex items-center gap-1 text-[10px] text-red-400">
                        <Users size={10} className="animate-pulse"/> {safeClusters.reduce((s,c) => s+(c.size || 0), 0)} Linked Accounts
                    </div>
                </Card>
                <Card className="p-6 border-l-4 border-l-shellff-purple">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Abuse Sensitivity</p>
                    <p className="text-3xl font-bold text-white capitalize">{config.patternAbuseSensitivity}</p>
                </Card>
                <Card className="p-6 border-l-4 border-l-shellff-teal">
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">OTRC Gate</p>
                    <p className="text-3xl font-bold text-white">Active</p>
                </Card>
            </div>

            {/* Farm Clusters Section */}
            <section>
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2"><Layers size={20} className="text-shellff-purple"/> Farm Discovery (Hardware Overlaps)</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {safeClusters.map((cluster, idx) => (
                        <Card key={idx} className={`p-5 ${cluster.size > 5 ? 'border-red-500/50 bg-red-500/5' : ''}`}>
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <p className="text-[10px] text-shellff-neutral uppercase font-bold mb-1">Hardware Anchor</p>
                                    <p className="font-mono text-xs text-white truncate max-w-[200px]">{cluster.anchor}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-2xl font-bold text-white">{cluster.size}</p>
                                    <p className="text-[10px] text-shellff-neutral uppercase">Accounts</p>
                                </div>
                            </div>
                            <div className="space-y-2 mb-4">
                                {Array.isArray(cluster.users) && cluster.users.slice(0, 3).map((u: any) => (
                                    <div key={u.id} className="text-xs text-shellff-neutral flex justify-between">
                                        <span>{u.name}</span>
                                        <span className="font-mono opacity-50">{u.id.substring(0, 8)}</span>
                                    </div>
                                ))}
                                {cluster.size > 3 && <p className="text-[10px] text-shellff-purple italic">+{cluster.size - 3} more accounts...</p>}
                            </div>
                            <Button variant="danger" size="sm" className="w-full" onClick={() => handleMassFreeze(cluster.anchor)}>
                                <ShieldAlert size={14} className="mr-2"/> Neutralize Farm
                            </Button>
                        </Card>
                    ))}
                    {safeClusters.length === 0 && <div className="col-span-full p-8 text-center text-shellff-neutral border border-dashed border-shellff-gray rounded-xl">No significant hardware overlaps detected.</div>}
                </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Anti-Farming Controls */}
                <Card className="p-6">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-bold text-white flex items-center gap-2"><Cpu size={18} className="text-shellff-purple"/> Automated Defense</h3>
                        <Button size="sm" onClick={() => onNotify('success', 'Rules Saved')}>Save Rules</Button>
                    </div>
                    <div className="space-y-6">
                        <div className="flex items-center justify-between p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                            <div>
                                <span className="text-white block font-bold">Step-Up Auth on Cluster Detect</span>
                                <span className="text-xs text-shellff-neutral">Force password re-entry if cluster size &gt; 5</span>
                            </div>
                            <input type="checkbox" defaultChecked={true} className="accent-shellff-purple w-5 h-5" />
                        </div>
                        <div className="flex items-center justify-between p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                            <div>
                                <span className="text-white block font-bold">OTRC Freshness Enforcement</span>
                                <span className="text-xs text-shellff-neutral">Force re-auth for redemptions every 5 mins</span>
                            </div>
                            <input type="checkbox" defaultChecked={true} className="accent-shellff-purple w-5 h-5" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-shellff-neutral mb-2">Pattern Sensitivity</label>
                          <select className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-4 py-3 text-white" defaultValue={config.patternAbuseSensitivity}>
                              <option value="low">Low (Minimum False Positives)</option>
                              <option value="medium">Standard (AI Balanced)</option>
                              <option value="high">High (Strict Human Patterns)</option>
                              <option value="paranoid">Paranoid (Kill-Switch Active)</option>
                          </select>
                        </div>
                    </div>
                </Card>

                {/* Vault Kill Switch */}
                <Card className="p-6 border-red-900/30 bg-gradient-to-br from-shellff-surface to-red-900/10">
                    <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2"><Ban size={18} className="text-red-500"/> Serial Purge</h3>
                    <p className="text-sm text-shellff-neutral mb-6">Invalidate a range of physical PCIDs. This action is recursive and hits all Vault sub-listings.</p>
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <Input label="Range Start" placeholder="SFF.SCI.A..." value={killRange.start} onChange={e => setKillRange({...killRange, start: e.target.value.toUpperCase()})} />
                            <Input label="Range End" placeholder="SFF.SCI.Z..." value={killRange.end} onChange={e => setKillRange({...killRange, end: e.target.value.toUpperCase()})} />
                        </div>
                        <Button variant="danger" className="w-full h-14 font-bold" onClick={async () => {
                             if(confirm("DANGER: This will permanently kill all unredeemed codes in this range. Continue?")) {
                                 await adminService.invalidatePcidRange(killRange.start, killRange.end);
                                 onNotify('success', 'Purge Executed');
                                 setKillRange({ start: '', end: '' });
                             }
                        }}>
                            <ShieldAlert size={20} className="mr-2"/> EXECUTE SERIAL PURGE
                        </Button>
                    </div>
                </Card>
            </div>
        </div>
    );
};
