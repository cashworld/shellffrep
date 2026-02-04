
import React, { useState } from 'react';
import { DollarSign } from 'lucide-react';
import { Tabs } from '../../components/Tabs';
import { AdminRevenue } from './AdminRevenue';
import { AdminAdFinance } from './AdminAdFinance';
import { AdminFinance } from './AdminFinance';
import { UsdS2EConfig, TokenomicsConfig, ShcConfig, AdFinanceStats, WalletBalance, AdminDashboardStats, WithdrawalConfig } from '../../types';

interface AdminFinancialHubProps {
    globalUsdConfig: UsdS2EConfig;
    tokenomicsConfig: TokenomicsConfig;
    shcConfig: ShcConfig;
    adStats: AdFinanceStats | null;
    creatorWallets: (WalletBalance & { userId: string })[];
    dashboardStats: AdminDashboardStats | null;
    hotWallet: { address: string; solBalance: number } | null;
    withdrawalConfig: WithdrawalConfig;
    onRefresh: () => void;
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminFinancialHub: React.FC<AdminFinancialHubProps> = (props) => {
    const [subTab, setSubTab] = useState('revenue');

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between bg-shellff-surface p-4 rounded-2xl border border-shellff-gray gap-4">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-shellff-purple/20 text-shellff-purple rounded-xl">
                        <DollarSign size={24} />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-white">Financial Hub</h2>
                        <p className="text-xs text-shellff-neutral">Consolidated treasury and revenue operations</p>
                    </div>
                </div>
                <div className="w-full xl:w-auto overflow-hidden">
                    <Tabs 
                        activeTab={subTab}
                        onChange={setSubTab}
                        tabs={[
                            { id: 'revenue', label: 'Platform Revenue' },
                            { id: 'ad_finance', label: 'Ad Reconciliation' },
                            { id: 'treasury', label: 'Treasury & Hot Wallet' }
                        ]}
                        className="border-none"
                    />
                </div>
            </div>

            {subTab === 'revenue' && (
                <AdminRevenue 
                    globalUsdConfig={props.globalUsdConfig} 
                    tokenomicsConfig={props.tokenomicsConfig} 
                    shcConfig={props.shcConfig} 
                    onRefresh={props.onRefresh} 
                    onNotify={props.onNotify} 
                />
            )}

            {subTab === 'ad_finance' && (
                <AdminAdFinance 
                    stats={props.adStats} 
                    creatorWallets={props.creatorWallets} 
                    onRefresh={props.onRefresh} 
                    onNotify={props.onNotify} 
                />
            )}

            {subTab === 'treasury' && (
                <AdminFinance 
                    dashboardStats={props.dashboardStats} 
                    hotWallet={props.hotWallet} 
                    withdrawalConfig={props.withdrawalConfig} 
                    codeStats={null} 
                    onRefresh={props.onRefresh} 
                    onNotify={props.onNotify} 
                />
            )}
        </div>
    );
};
