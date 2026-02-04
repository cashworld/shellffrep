
import { apiClient } from './api';
import { VaultListing, RedemptionCode } from '../types';

export const vaultService = {
    // Creator
    mintToVault: async (data: { albumId: string, quantity: number, price: number, currency: string, targetCountry: string }) => {
        return apiClient.post('/vault/mint', data);
    },

    recallListing: async (listingId: string) => {
        return apiClient.post(`/vault/recall/${listingId}`, {});
    },

    // Shop
    getMarketplace: async (country?: string): Promise<VaultListing[]> => {
        try {
            const query = country ? `?country=${country}` : '';
            const res = await apiClient.get<VaultListing[]>(`/vault/marketplace${query}`);
            return Array.isArray(res) ? res : [];
        } catch (e) {
            return [];
        }
    },

    purchaseListing: async (listingId: string, quantity: number) => {
        return apiClient.post('/vault/purchase', { listingId, quantity });
    },

    getInventory: async () => {
        return apiClient.get<any[]>('/vault/inventory');
    },

    // Admin
    getConfigs: async () => {
        return apiClient.get('/vault/config');
    },

    updateConfig: async (data: any) => {
        return apiClient.put('/vault/config', data);
    }
};
