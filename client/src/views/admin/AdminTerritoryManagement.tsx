
import React from 'react';
import { Globe, Map, Settings, ArrowRightLeft, ShieldCheck } from 'lucide-react';
import { Card } from '../../components/Card';
import { AdminLocalPools } from './AdminLocalPools';
import { TerritoryPool, UsdS2EConfig } from '../../types';

interface AdminTerritoryManagementProps {
    pools: TerritoryPool[];
    globalUsdConfig: UsdS2EConfig;
    onRefresh: () => void;
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminTerritoryManagement: React.FC<AdminTerritoryManagementProps> = ({ pools, globalUsdConfig, onRefresh, onNotify }) => {
    return (
        <div className="space-y-6 animate-fade-in">
            <div className="bg-gradient-to-r from-shellff-dark to-shellff-teal/10 p-6 rounded-2xl border border-shellff-teal/20 mb-6">
                <div className="flex items-center gap-4 mb-4">
                    <div className="p-3 bg-shellff-teal/20 text-shellff-teal rounded-xl">
                        <Globe size={24} />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-white">Territory & Local Markets</h2>
                        <p className="text-xs text-shellff-neutral">Configure Regional Payouts, Multi-Currency Bridges, and Cascading Provisioning.</p>
                    </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-shellff-dark/50 p-4 rounded-xl border border-white/5">
                        <div className="flex items-center gap-2 text-shellff-teal font-bold mb-1 text-sm">
                            <ArrowRightLeft size={14}/> Bridge Protocol
                        </div>
                        <p className="text-[10px] text-shellff-neutral leading-relaxed">
                            Auto-converts non-resident local earnings to Global USD using real-time exchange rates and sweep fees.
                        </p>
                    </div>
                    <div className="bg-shellff-dark/50 p-4 rounded-xl border border-white/5">
                        <div className="flex items-center gap-2 text-shellff-purple font-bold mb-1 text-sm">
                            <ShieldCheck size={14}/> Provisioning Lock
                        </div>
                        <p className="text-[10px] text-shellff-neutral leading-relaxed">
                            Hard-anchors users to a home territory upon first redemption to prevent VPN-based pool hopping.
                        </p>
                    </div>
                    <div className="bg-shellff-dark/50 p-4 rounded-xl border border-white/5">
                        <div className="flex items-center gap-2 text-white font-bold mb-1 text-sm">
                            <Map size={14}/> Dedicated Ad Pools
                        </div>
                        <p className="text-[10px] text-shellff-neutral leading-relaxed">
                            Local advertisers fund regional pools. Creators earn based on listener residency attribution.
                        </p>
                    </div>
                </div>
            </div>

            <AdminLocalPools 
                pools={pools} 
                globalUsdConfig={globalUsdConfig}
                onRefresh={onRefresh} 
                onNotify={onNotify} 
            />
        </div>
    );
};
