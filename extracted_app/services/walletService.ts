
import { apiClient } from './api';
import { WalletBalance, Transaction, PayoutMethod } from '../types';

export const walletService = {
    
    getBalance: async (): Promise<WalletBalance & { cryptoAddresses?: any }> => {
        const data: any = await apiClient.get('/wallet/balance');
        return {
            shc: data.shc || 0,
            sol: data.sol || 0,
            fiat: data.fiat || 0,
            localBalances: data.localBalances || {},
            purchasesBalance: data.purchasesBalance || 0,
            softLocked: data.softLocked || 0,
            isFrozen: data.isFrozen || false,
            usdLocked: data.usdLocked || 0,
            qualifiedStreams: data.qualifiedStreams || 0,
            streamsReceived: data.streamsReceived || 0,
            cryptoAddresses: data.cryptoAddresses || {},
            externalWalletAddress: data.externalWalletAddress
        };
    },

    getTransactions: async (): Promise<Transaction[]> => {
        const txs: any[] = await apiClient.get('/wallet/transactions');
        return txs.map(tx => ({
            id: tx.id,
            type: (tx.type || 'unknown').toLowerCase(),
            amount: `${tx.currency} ${Number(tx.amount).toLocaleString()}`,
            date: new Date(tx.timestamp).toLocaleDateString(),
            status: (tx.status || 'pending').toLowerCase(),
            method: tx.method,
            txHash: tx.txHash,
            currency: tx.currency,
            description: tx.description
        }));
    },

    linkWallet: async (publicKey: string, signature: string, message: string) => {
        return apiClient.post('/wallet/link', { publicKey, signature, message });
    },

    deposit: async (amount: number, currency: string, provider: string, network?: string) => {
        return apiClient.post('/wallet/deposit', { amount, currency, paymentProvider: provider, network });
    },

    withdraw: async (amount: number, currency: string, payoutMethodId: string) => {
        return apiClient.post('/wallet/withdraw', { amount, currency, payoutMethodId });
    },

    sweepToGlobal: async (currency: string, amount: number) => {
        return apiClient.post('/wallet/sweep-to-global', { currency, amount });
    },

    claimShc: async (amount: number) => {
        return apiClient.post('/wallet/claim-shc', { amount });
    },

    redeemVoucher: async (code: string) => {
        return apiClient.post('/wallet/redeem', { code });
    },

    purchaseAdShield: async () => {
        return apiClient.post('/wallet/shield/purchase', {});
    },

    tipUser: async (targetUserId: string, amount: number, currency: string, postId?: string) => {
        return apiClient.post('/wallet/tip', { targetUserId, amount, currency, postId });
    },

    getPayoutMethods: async (): Promise<PayoutMethod[]> => {
        return await apiClient.get<PayoutMethod[]>('/wallet/payout-methods');
    },

    addPayoutMethod: async (method: Partial<PayoutMethod>): Promise<PayoutMethod> => {
        return apiClient.post<PayoutMethod>('/wallet/payout-methods', method);
    },

    updatePayoutMethod: async (id: string, updates: Partial<PayoutMethod>): Promise<void> => {
        return apiClient.put(`/wallet/payout-methods/${id}`, updates);
    },

    deletePayoutMethod: async (id: string): Promise<void> => {
        return apiClient.delete(`/wallet/payout-methods/${id}`);
    }
};
