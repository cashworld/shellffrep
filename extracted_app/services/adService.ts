
import { apiClient } from './api';
import { Campaign, AdvertiserProfile, TerritoryIncubator, AdCreative, AdSet, Track, ContentCategory, AdDecision } from '../types';

export const adService = {
    // --- Advertiser Core ---
    getProfile: async (): Promise<AdvertiserProfile | null> => {
        return await apiClient.get<AdvertiserProfile>('/ads/profile');
    },

    onboardBusiness: async (data: { businessName: string; industry: string; primaryTerritory: string }): Promise<AdvertiserProfile> => {
        return apiClient.post<AdvertiserProfile>('/ads/profile', data);
    },

    // --- Campaign Management ---
    getCampaigns: async (): Promise<Campaign[]> => {
        const data = await apiClient.get<Campaign[]>('/ads/campaigns');
        return Array.isArray(data) ? data : [];
    },

    createCampaign: async (campaign: Partial<Campaign>): Promise<Campaign> => {
        return apiClient.post<Campaign>('/ads/campaigns', campaign);
    },

    updateCampaignStatus: async (id: string, status: Campaign['status']): Promise<void> => {
        await apiClient.put(`/ads/campaigns/${id}/status`, { status });
    },

    // Ad selection for the player (INTERRUPTIVE)
    getAdDecision: async (targeting: { genre?: string, location?: string, format?: string }): Promise<AdDecision | null> => {
        const formatParam = targeting.format ? `&format=${targeting.format}` : '';
        const decision = await apiClient.get<AdDecision>(`/ads/decision?genre=${targeting.genre || ''}&location=${targeting.location || 'Global'}${formatParam}`);
        return decision;
    },

    // NEW: Get Native Display Ads for Feed (NON-INTERRUPTIVE)
    getFeedAds: async (userId: string): Promise<Campaign[]> => {
        try {
            // In a real app, pass targeting info here
            const campaigns = await apiClient.get<Campaign[]>('/ads/campaigns/active?format=DISPLAY');
            const displayCampaigns = Array.isArray(campaigns) ? campaigns : [];
            
            // Mock Fallback if API returns empty (for demo visibility)
            if (displayCampaigns.length === 0) {
                return [{
                    id: 'cmp-mock-display',
                    advertiserId: 'u-shop1',
                    name: 'Vinyl Haven Promo',
                    objective: 'CONVERSIONS',
                    format: 'DISPLAY',
                    status: 'ACTIVE',
                    budget: { total: 100, spent: 10, dailyCap: 5, currency: 'USD', isLocal: false },
                    adSets: [],
                    creatives: [{
                        id: 'cr-1',
                        title: 'Limited Edition Vinyl',
                        headline: 'Collect the Classics',
                        body: 'Exclusive signed vinyls from Cyberwave now available in the Vault. Free shipping on orders over $50.',
                        assetUrl: 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&w=800&q=80',
                        clickUrl: '#shop'
                    }],
                    createdAt: new Date().toISOString()
                } as Campaign];
            }
            return displayCampaigns;
        } catch (e) {
            return [];
        }
    },

    // Track Ad Metrics
    trackMetric: async (campaignId: string, type: 'VIEW' | 'CLICK' | 'IMPRESSION'): Promise<void> => {
        await apiClient.post(`/ads/track/${campaignId}`, { type });
    },

    // NEW: Native Promoted Content Injection decision (NON-INTERRUPTIVE)
    getPromotedInjection: async (category: ContentCategory, genre?: string): Promise<Track | null> => {
        const res = await apiClient.get<Track>(`/ads/promoted-suggestion?category=${category}&genre=${genre || ''}`);
        if (res) return { ...res, isPromoted: true };
        return null;
    },

    // --- Cortex Lab (Sovereign AI) ---
    generateCortexScript: async (prompt: string): Promise<{ script: string }> => {
        return apiClient.post<{ script: string }>('/ai/cortex/copywriter', { prompt });
    },

    generateNeuralVoice: async (script: string, voiceId: string): Promise<{ audioUrl: string }> => {
        return apiClient.post<{ audioUrl: string }>('/ai/cortex/piper-tts', { script, voiceId });
    },

    // --- Territory Incubator ---
    getIncubators: async (): Promise<TerritoryIncubator[]> => {
        const data = await apiClient.get<TerritoryIncubator[]>('/ads/incubators');
        return data || [];
    },

    // --- Admin Governance ---
    getAdminQueue: async (): Promise<Campaign[]> => {
        return await apiClient.get<Campaign[]>('/admin/ads/pending');
    },

    reviewCampaign: async (id: string, action: 'APPROVE' | 'REJECT', reason?: string): Promise<void> => {
        await apiClient.post(`/admin/ads/review/${id}`, { action, reason });
    }
};
