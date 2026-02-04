
import React, { useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '../components/Button';
import { Tabs } from '../components/Tabs';
import { MOCK_ADMIN_METRICS } from '../constants';
import type { FeatureFlags, Album, TerritoryPool, User, Deployment, SystemHealth, AdminDashboardStats, Campaign, PaymentProvider } from '../types';
import { adminService } from '../services/adminService';
import { devOpsService } from '../services/devOpsService';
import { catalogService, StorefrontData } from '../services/catalogService';

// Sub-components
import { AdminDashboard } from './admin/AdminDashboard';
import { AdminFinancialHub } from './admin/AdminFinancialHub';
import { AdminTerritoryManagement } from './admin/AdminTerritoryManagement';
import { AdminStorefront } from './admin/AdminStorefront';
import { AdminUsers } from './admin/AdminUsers';
import { AdminModeration } from './admin/AdminModeration';
import { AdminSettings } from './admin/AdminSettings';
import { AdminDevOps } from './admin/AdminDevOps';
import { AdminBarcodes } from './admin/AdminBarcodes';
import { AdminIntelligence } from './admin/AdminIntelligence';
import { AdminSecurityIntelligence } from './admin/AdminSecurityIntelligence';
import { AdminCodeVault } from './admin/AdminCodeVault';
import { AdminPatronage } from './admin/AdminPatronage';
import { AdminEvents } from './admin/AdminEvents'; 
import { AdminComms } from './admin/AdminComms';
import { AdminMarket } from './admin/AdminMarket';
import { AdminVentures } from './admin/AdminVentures';
import { AdminAds } from './admin/AdminAds';
import { AdminSocialLive } from './admin/AdminSocialLive';
import { AdminMining } from './admin/AdminMining';

const DEFAULT_FLAGS: FeatureFlags = {
    s2e: true,
    usd_s2e: true,
    registration: true,
    crypto_withdrawals: true,
    album_uploads: true,
    singles_uploads: true,
    audiobook_uploads: true,
    movie_uploads: true,
    events: true,
    market: true,
    barcodes: true,
    feed: true,
    notifications: true,
    offline_mode: true,
    comments: true,
    creator_ventures: true,
    promotion_payment_source: 'purchases',
    require_ad_review: true,
    generate_barcodes: true,
    external_content: true,
    offline_external: false,
    youtube_music: true,
    youtube_videos: true,
    youtube_audiobooks: true,
    audiomack_integration: true,
    soundcloud_integration: true 
};

export const Admin: React.FC = () => {
    const [activeTab, setActiveTab] = useState('dashboard');
    const [notification, setNotification] = useState<{type: 'success' | 'error', message: string} | null>(null);
    const [isRefreshing, setIsRefreshing] = useState(false);
    
    // --- STATE ---
    const [dashboardStats, setDashboardStats] = useState<AdminDashboardStats>({
        totalUsers: 15420,
        totalStreams: 1204592,
        totalAlbums: 850,
        totalRevenue: 154200.50,
        publishing: { available: 12500, lifetime: 45000 },
        barcode: { available: 3200, lifetime: 12800 }
    });

    const [systemConfig, setSystemConfig] = useState<any>(null);
    const [featureFlags, setFeatureFlags] = useState<FeatureFlags>(DEFAULT_FLAGS);
    const [users, setUsers] = useState<User[]>([]);
    const [revenuePools, setRevenuePools] = useState<TerritoryPool[]>([]);
    const [health, setHealth] = useState<SystemHealth | null>(null);
    const [deployments, setDeployments] = useState<Deployment[]>([]);
    
    // New State for missing tabs
    const [storefrontData, setStorefrontData] = useState<StorefrontData>({ hero: [], segments: [] });
    const [pendingAlbums, setPendingAlbums] = useState<Album[]>([]);
    const [pendingAds, setPendingAds] = useState<Campaign[]>([]);
    const [codeStats, setCodeStats] = useState<any>(null);
    const [paymentProviders, setPaymentProviders] = useState<PaymentProvider[]>([]);

    const showNotification = (type: 'success' | 'error', message: string) => {
        setNotification({ type, message });
        setTimeout(() => setNotification(null), 4000);
    };

    useEffect(() => {
        loadAllData(false);
    }, []);

    const loadAllData = async (manual = true) => {
        if (manual) setIsRefreshing(true);
        try {
            const [config, sysHealth, sysDeps, sysUsers, pools, storefront, pAlbums, pAds, cStats, payProvs] = await Promise.all([
                adminService.getSystemConfig(),
                devOpsService.getHealthMetrics(),
                devOpsService.getDeployments(),
                adminService.getUsers(),
                adminService.getRevenuePools(),
                catalogService.getStorefront('DASHBOARD'),
                adminService.getPendingAlbums(),
                adminService.getPendingAds(),
                adminService.getCodeAnalytics(),
                adminService.getPaymentProviders()
            ]);

            setSystemConfig(config || {});
            if (config?.featureFlags) setFeatureFlags({ ...DEFAULT_FLAGS, ...config.featureFlags });
            setHealth(sysHealth);
            setDeployments(Array.isArray(sysDeps) ? sysDeps : []);
            setUsers(Array.isArray(sysUsers) ? sysUsers : []);
            setRevenuePools(Array.isArray(pools) ? pools : []);
            
            // Set new data with array safety
            setStorefrontData(storefront || { hero: [], segments: [] });
            setPendingAlbums(Array.isArray(pAlbums) ? pAlbums : []);
            setPendingAds(Array.isArray(pAds) ? pAds : []);
            setCodeStats(cStats || null);
            setPaymentProviders(Array.isArray(payProvs) ? payProvs : []);

            if (manual) showNotification('success', 'Data refreshed successfully.');
        } catch (e) {
            console.error(e);
            if (manual) showNotification('error', 'Failed to sync with system configuration.');
        } finally {
            if (manual) setIsRefreshing(false);
        }
    };

    return (
        <div className="space-y-6 max-w-6xl mx-auto pb-20 relative">
            <div className="flex items-center justify-between mb-2">
                <div>
                    <h2 className="text-3xl font-display font-bold text-white">Admin Console</h2>
                    <p className="text-shellff-neutral">Platform Governance & Oversight</p>
                </div>
                <div className="flex gap-3">
                    <Button variant="secondary" size="sm" onClick={() => loadAllData()} isLoading={isRefreshing}>
                        <RefreshCw size={16} className={`${isRefreshing ? 'animate-spin' : ''}`}/> Refresh Data
                    </Button>
                </div>
            </div>

            {notification && (
                <div className={`fixed bottom-4 right-4 z-50 px-6 py-3 rounded-xl shadow-2xl animate-slide-up font-bold ${notification.type === 'success' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'}`}>
                    {notification.message}
                </div>
            )}

            <Tabs 
                activeTab={activeTab}
                onChange={setActiveTab}
                tabs={[
                    { id: 'dashboard', label: 'Overview' },
                    { id: 'mining', label: 'Mining & Tokenomics' }, // New Tab
                    { id: 'financial_hub', label: 'Financial Hub' },
                    { id: 'storefront', label: 'Storefront' },
                    { id: 'social_live', label: 'Social & Live' },
                    { id: 'ads', label: 'Ad Studio' },
                    { id: 'territories', label: 'Territories' },
                    { id: 'ventures', label: 'Ventures' },
                    { id: 'market', label: 'Market' },
                    { id: 'patronage', label: 'Patronage' },
                    { id: 'events', label: 'Live Events' },
                    { id: 'moderation', label: 'Moderation' },
                    { id: 'barcodes', label: 'Barcodes' },
                    { id: 'intelligence', label: 'Intelligence' },
                    { id: 'security', label: 'Security' },
                    { id: 'vault', label: 'Code Vault' },
                    { id: 'users', label: 'Users' },
                    { id: 'comms', label: 'Comms' },
                    { id: 'devops', label: 'DevOps' },
                    { id: 'settings', label: 'Settings' }
                ]}
                className="mb-6 overflow-x-auto"
            />

            {activeTab === 'dashboard' && <AdminDashboard metrics={MOCK_ADMIN_METRICS} historicalAnalytics={[]} />}
            
            {activeTab === 'mining' && <AdminMining />}

            {activeTab === 'financial_hub' && (
                <AdminFinancialHub 
                    globalUsdConfig={systemConfig?.usdS2eConfig || {}} 
                    tokenomicsConfig={systemConfig?.tokenomicsConfig || {}} 
                    shcConfig={systemConfig?.shcConfig || {}} 
                    adStats={null} 
                    creatorWallets={[]} 
                    dashboardStats={dashboardStats} 
                    hotWallet={null} 
                    withdrawalConfig={systemConfig?.withdrawalConfig || {}} 
                    onRefresh={() => loadAllData()} 
                    onNotify={showNotification} 
                />
            )}
            
            {activeTab === 'storefront' && (
                <AdminStorefront 
                    heroSlides={storefrontData.hero} 
                    segments={storefrontData.segments} 
                    onRefresh={() => loadAllData()} 
                    onNotify={showNotification} 
                />
            )}

            {activeTab === 'social_live' && <AdminSocialLive onNotify={showNotification} />}
            
            {activeTab === 'ads' && <AdminAds />}
            
            {activeTab === 'territories' && (
                <AdminTerritoryManagement 
                    pools={revenuePools} 
                    globalUsdConfig={systemConfig?.usdS2eConfig || {}}
                    onRefresh={() => loadAllData()} 
                    onNotify={showNotification} 
                />
            )}
            
            {activeTab === 'ventures' && <AdminVentures onNotify={showNotification} />}
            
            {activeTab === 'market' && <AdminMarket onNotify={showNotification} />}
            
            {activeTab === 'patronage' && <AdminPatronage onNotify={showNotification} />}
            
            {activeTab === 'events' && <AdminEvents onNotify={showNotification} />}
            
            {activeTab === 'moderation' && (
                <AdminModeration 
                    pendingAlbums={pendingAlbums} 
                    pendingAds={pendingAds} 
                    featureFlags={featureFlags} 
                    onRefresh={() => loadAllData()} 
                    onNotify={showNotification} 
                />
            )}

            {activeTab === 'barcodes' && (
                <AdminBarcodes 
                    codeStats={codeStats} 
                    barcodeTiers={systemConfig?.barcodeConfig || []} 
                    onRefresh={() => loadAllData()} 
                    onNotify={showNotification} 
                />
            )}

            {activeTab === 'intelligence' && <AdminIntelligence onNotify={showNotification} />}
            
            {activeTab === 'security' && <AdminSecurityIntelligence onNotify={showNotification} />}
            
            {activeTab === 'vault' && <AdminCodeVault />}
            
            {activeTab === 'users' && <AdminUsers users={users} onRefresh={() => loadAllData()} onNotify={showNotification} />}
            
            {activeTab === 'comms' && <AdminComms onNotify={showNotification} />}
            
            {activeTab === 'devops' && <AdminDevOps health={health} deployments={deployments} />}
            
            {activeTab === 'settings' && (
                <AdminSettings 
                    featureFlags={featureFlags} 
                    s2eConfig={systemConfig?.s2eConfig || {}} 
                    antiFraudConfig={systemConfig?.antiFraudConfig || {}} 
                    barcodeTiers={systemConfig?.barcodeConfig || []} 
                    codeConfig={systemConfig?.codeConfig || {permittedChars:''}} 
                    currencies={[]} 
                    paymentProviders={paymentProviders} 
                    emailConfig={systemConfig?.emailConfig || {}} 
                    onNotify={showNotification} 
                />
            )}
        </div>
    );
};
