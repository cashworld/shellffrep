import { PaymentProvider } from '../types';

// Use import.meta.env for Vite environment variables
export const INITIAL_PAYMENT_PROVIDERS: PaymentProvider[] = [
    { 
        id: 'stripe', 
        name: 'Stripe', 
        type: 'card', 
        enabled: true, 
        discountPercent: 0, 
        currency: 'USD',
        mode: 'test',
        webhookUrl: 'https://api.shellff.com/v1/webhooks/stripe',
        publicKey: import.meta.env.VITE_STRIPE_PK || '',
        // secretKey removed from frontend code for security
    },
    { 
        id: 'paystack', 
        name: 'Paystack', 
        type: 'card', 
        enabled: true, 
        discountPercent: 0, 
        currency: 'NGN/USD',
        mode: 'test',
        webhookUrl: 'https://api.shellff.com/v1/webhooks/paystack',
        publicKey: import.meta.env.VITE_PAYSTACK_PK || '',
        // secretKey removed from frontend code for security
    },
    { 
        id: 'opay', 
        name: 'OPay', 
        type: 'mobile_money', 
        enabled: true, 
        discountPercent: 0, 
        currency: 'NGN',
        mode: 'live',
        webhookUrl: 'https://api.shellff.com/v1/webhooks/opay',
        publicKey: import.meta.env.VITE_OPAY_PK || '',
        // secretKey removed from frontend code for security
    },
    { 
        id: 'myfatoorah', 
        name: 'MyFatoorah', 
        type: 'card', 
        enabled: true, 
        discountPercent: 0, 
        currency: 'KWD/SAR',
        mode: 'test',
        webhookUrl: 'https://api.shellff.com/v1/webhooks/myfatoorah',
        publicKey: import.meta.env.VITE_MYFATOORAH_TOKEN || '',
        // secretKey removed from frontend code for security
    },
    { 
        id: 'crypto', 
        name: 'Solana (USDC)', 
        type: 'crypto', 
        enabled: true, 
        discountPercent: 5, 
        currency: 'USDC',
        mode: 'live',
        webhookUrl: 'https://api.shellff.com/v1/webhooks/solana',
        publicKey: import.meta.env.VITE_SOLANA_TREASURY_PK || '',
        // secretKey removed from frontend code for security
    },
];

export const processDeposit = async (amount: number, providerId: string): Promise<{ success: boolean; txId: string }> => {
    // Simulate network latency and processing
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // In a real app, this would redirect to the provider's checkout page
    // For now, we simulate a successful transaction
    
    return {
        success: true,
        txId: `dep-${Date.now()}`
    };
};