
import { apiClient } from './api';
import { 
    FeatureFlags, S2EConfig, AntiFraudConfig, BarcodeTier, 
    CurrencyConfig, PaymentProvider, EmailConfig, 
    AdminDashboardStats, TerritoryPool, User, 
    ShcBoostConfig, PatronConfig, PromotionConfig,
    AiSystemConfig, MiningConfig, Campaign
} from '../types';

export const adminService = {
    // Config
    getSystemConfig: () => apiClient.get<any>('/admin/config'),
    updateSystemConfig: (data: any) => apiClient.put('/admin/config', data),
    
    // Mining
    getMiningConfig: () => apiClient.get<MiningConfig>('/mining/config'),
    updateMiningConfig: (data: MiningConfig) => apiClient.put('/mining/config', data),

    // Users
    getUsers: () => apiClient.get<User[]>('/admin/users'),
    updateUserStatus: (id: string, isBanned: boolean) => apiClient.put(`/admin/users/${id}/status`, { isBanned }),
    createManager: (data: any) => apiClient.post('/admin/users/create-manager', data),
    resetUserPassword: (id: string, newPassword: string) => apiClient.post(`/admin/users/${id}/reset-password`, { newPassword }),
    getFlaggedSessions: () => apiClient.get<any[]>('/admin/security/flagged'),
    seizeAssets: (userId: string, reason: string) => apiClient.post('/admin/users/seize-assets', { userId, reason }),

    // Finance
    getRevenuePools: () => apiClient.get<TerritoryPool[]>('/admin/revenue/pools'),
    createTerritory: (data: any) => apiClient.post('/admin/revenue/territories', data),
    fundPool: (amount: number, countryCode: string) => apiClient.post('/admin/revenue/fund', { amount, countryCode }),
    updatePoolConfig: (code: string, data: any) => apiClient.put(`/admin/revenue/pools/${code}`, data),
    adjustRevenue: (type: string, amount: number, action: string) => apiClient.post('/admin/market/revenue/adjust', { type, amount, action }),
    
    adjustWallet: (userId: string, type: 'credit'|'debit', amount: number, reason: string) => 
        apiClient.post('/admin/finance/wallet/adjust', { userId, type, amount, reason }),
    
    sweepHotWallet: (amount: number, destination: string) => apiClient.post('/admin/finance/sweep', { amount, destination }),
    createVoucher: (amount: number, currency: string) => apiClient.post('/admin/finance/voucher', { amount, currency }),
    adjustPlatformRevenue: (stream: string, amount: number, type: string) => apiClient.post('/admin/finance/adjust', { stream, amount, type }),

    // Content
    getPendingAlbums: () => apiClient.get<any[]>('/admin/content/pending-albums'),
    approveAlbum: (id: string) => apiClient.put(`/admin/content/albums/${id}/approve`, {}),
    rejectAlbum: (id: string, reason: string) => apiClient.put(`/admin/content/albums/${id}/reject`, { reason }),
    takedownContent: (id: string, reason: string) => apiClient.post(`/admin/content/takedown`, { targetId: id, reason }),
    searchLiveContent: (q: string) => apiClient.get<any[]>(`/admin/content/search?q=${encodeURIComponent(q)}`),
    
    // Ads
    getPendingAds: () => apiClient.get<Campaign[]>('/admin/ads/pending'),
    getActiveAds: () => apiClient.get<Campaign[]>('/admin/ads/active'),
    reviewAd: (id: string, status: string) => apiClient.post('/admin/ads/review', { campaignId: id, status }),
    getPromotionConfig: () => apiClient.get<PromotionConfig>('/admin/promotion/config'),
    updatePromotionConfig: (config: PromotionConfig) => apiClient.put('/admin/promotion/config', config),

    // Storefront
    createHeroSlide: (data: any) => apiClient.post('/admin/storefront/hero', data),
    updateHeroSlide: (id: string, data: any) => apiClient.put(`/admin/storefront/hero/${id}`, data),
    deleteHeroSlide: (id: string) => apiClient.delete(`/admin/storefront/hero/${id}`),
    createSegment: (title: string, order: number, placement: string) => apiClient.post('/admin/storefront/segment', { title, order, placement }),
    updateSegment: (id: string, data: any) => apiClient.put(`/admin/storefront/segment/${id}`, data),
    syncSegmentItems: (segmentId: string, items: any[]) => apiClient.put(`/admin/storefront/segment/${segmentId}/items`, { items }),

    // Infra & Codes
    getCodeAnalytics: () => apiClient.get('/admin/codes/analytics'),
    lookupPCID: (pcid: string) => apiClient.get(`/admin/codes/lookup/${pcid}`),
    saveBarcodeConfig: (tiers: BarcodeTier[]) => apiClient.put('/admin/codes/config', { tiers }),
    invalidatePcidRange: (start: string, end: string) => apiClient.post('/admin/codes/invalidate-range', { start, end }),

    // Vault Config
    getVaultConfigs: () => apiClient.get<any[]>('/admin/vault/configs'),
    updateVaultConfigs: (configs: any[]) => apiClient.put('/admin/vault/configs', configs),
    addVaultConfig: (config: any) => apiClient.post('/admin/vault/configs', config),

    getPaymentProviders: () => apiClient.get<PaymentProvider[]>('/admin/payments/providers'),
    updatePaymentProviders: (providers: PaymentProvider[]) => apiClient.put('/admin/payments/providers', { providers }),

    // AI & Security
    getAiConfig: () => apiClient.get<AiSystemConfig>('/admin/ai/config'),
    updateAiConfig: (config: AiSystemConfig) => apiClient.put('/admin/ai/config', config),
    massFreezeCluster: (anchor: string, reason: string) => apiClient.post('/admin/security/clusters/mass-freeze', { anchor, reason }),
    
    // Patronage & Social
    getPatronConfig: () => apiClient.get<PatronConfig>('/admin/patronage/config'),
    updatePatronConfig: (config: PatronConfig) => apiClient.put('/admin/patronage/config', config),
    getShcBoosts: () => apiClient.get<ShcBoostConfig[]>('/admin/patronage/boosts'),
    addShcBoost: (data: any) => apiClient.post('/admin/patronage/boosts', data),
    removeShcBoost: (id: string) => apiClient.delete(`/admin/patronage/boosts/${id}`),
    
    getActiveParties: () => apiClient.get<any[]>('/admin/social/parties'),
    terminateParty: (id: string) => apiClient.post(`/admin/social/parties/${id}/terminate`, {}),
    getReportedComments: () => apiClient.get<any[]>('/admin/social/reports'),
    resolveReport: (id: string, action: string) => apiClient.post(`/admin/social/reports/${id}/resolve`, { action }),
    getSocialTrends: () => apiClient.get<any>('/admin/social/trends'),
    sendBroadcast: (title: string, message: string, type: string) => apiClient.post('/notifications/broadcast', { title, message, type }),
    
    // Ads
    getIncubators: () => apiClient.get<any[]>('/ads/incubators'),
};
