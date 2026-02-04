
import axios, { AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { MOCK_ALBUMS, MOCK_ARTISTS, MOCK_TRACKS, MOCK_FEED, MOCK_NOTIFICATIONS, HERO_SLIDES, INITIAL_STOREFRONT_LAYOUT, INITIAL_TAXONOMY, MOCK_VENTURES, MOCK_MARKET_ITEMS, MOCK_INVENTORY_ITEMS, MOCK_ALICE_PORTFOLIO, MOCK_PATRONAGE_LISTINGS } from '../constants';
import { User, AdminDashboardStats, FeatureFlags, Playlist, WalletBalance } from '../types';

// Environment variable for API URL (defaults to same-origin for Replit)
export const API_BASE_URL = import.meta.env?.VITE_API_URL || '/api/v1';
const USE_MOCK = import.meta.env?.VITE_USE_MOCK === 'true'; // Default to FALSE for production backend

// --- MOCK STATE PERSISTENCE ---
const getStorage = (key: string, def: any) => {
    try {
        const val = localStorage.getItem(`mock_db_${key}`);
        return val ? JSON.parse(val) : def;
    } catch { return def; }
};
const setStorage = (key: string, val: any) => localStorage.setItem(`mock_db_${key}`, JSON.stringify(val));

// Initialize distinct wallets for demo users
const INITIAL_WALLETS: Record<string, WalletBalance> = {
    'u-l1': { 
        shc: 1250, sol: 0.5, fiat: 45.00, purchasesBalance: 15.00, 
        usdLocked: 0, qualifiedStreams: 100, streamsReceived: 0, softLocked: 0, isFrozen: false, 
        cryptoAddresses: { SOLANA: 'MockSolAddress123' }, 
        localBalances: { 'NGN': { available: 5000, locked: 0, purchases: 0 } },
        virtualShc: 0
    },
    'u-adebayo': {
        shc: 0, sol: 0, fiat: 0.00, purchasesBalance: 0, // Global Earnings (Fiat) starts at 0 but exists
        usdLocked: 0, qualifiedStreams: 0, streamsReceived: 0, softLocked: 0, isFrozen: false,
        cryptoAddresses: {},
        localBalances: { 'NGN': { available: 0, locked: 0, purchases: 10000 } }, // 10k NGN to start
        virtualShc: 0
    }
};

// Mock Database
const db = {
    user: getStorage('user', {
        id: 'u-l1',
        name: 'Alice (Demo)',
        email: 'alice@shellff.com',
        role: 'listener',
        availableRoles: ['listener', 'creator', 'shop', 'admin', 'manager'],
        avatar: 'https://ui-avatars.com/api/?name=Alice&background=random',
        isAuthenticated: true,
        contentPreferences: { music: true, movies: true, audiobooks: true },
        privacySettings: { allowPublicComments: true, showListeningActivity: true },
        ticketWallet: { balance: 150, localBalances: {}, history: [] },
        patronage: { points: 5, isActivePatron: true, earningMode: true, skipsRemaining: 3, status: 'active', cycleStartDate: new Date().toISOString(), spotlightPurchased: false, activeBoosts: [] },
        patronageSubscriptions: []
    } as User),
    playlists: getStorage('playlists', [] as Playlist[]),
    likes: getStorage('likes', [] as string[]),
    collection: getStorage('collection', ['a1', 'a2'] as string[]),
    history: getStorage('history', [] as any[]),
    wallets: getStorage('wallets', INITIAL_WALLETS) as Record<string, WalletBalance>,
    config: getStorage('config', {
        featureFlags: {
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
        } as FeatureFlags,
        socialConfig: { globalFeedEnabled: true, allowComments: true, reactionCosts: { standard: 0, premium: 5 } },
        adsConfig: { enabled: false },
        patronConfig: { enabled: true, pointThreshold: 10, cycleDurationDays: 30, gracePeriodHours: 24, pointWeights: { single: 1, album: 2, audiobook: 2, movie: 3 }, adShieldTiers: [{points:10, skips:5}] }
    }),
    patronageListings: getStorage('patronageListings', MOCK_PATRONAGE_LISTINGS)
};

// Create Axios Instance
const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true, // IMPORTANT: Send cookies
});

// --- MOCK ADAPTER ---
if (USE_MOCK) {
    console.log("⚠️ Shellff Running in MOCK MODE");
    
    axiosInstance.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        const { url, method, data } = config;
        const body = data ? JSON.parse(data) : {};
        
        await new Promise(r => setTimeout(r, 400)); // Simulate latency

        // Helper response
        const ok = (data: any) => ({ data, status: 200, statusText: 'OK', headers: {}, config });
        const err = (msg: string, status = 400) => { throw { response: { status, data: { message: msg } } }; };

        try {
            // --- AUTH ---
            if (url === '/auth/profile' && method === 'get') return ok(db.user);
            if (url === '/auth/login' && method === 'post') {
                db.user = { ...db.user, ...body }; // Update mock user basics
                
                // Switch context based on email for demo
                if (body.email === 'adebayo@shellff.com') {
                    db.user.id = 'u-adebayo';
                    db.user.name = 'Adebayo';
                    db.user.homeCountry = 'NG';
                    db.user.preferredEconomy = 'NGN';
                    
                    // IMPORTANT: Only clear if not already present, to persist across reloads in session
                    if (!db.user.patronageSubscriptions) db.user.patronageSubscriptions = [];
                    
                    // Ensure wallet exists in state or initialize default
                    if (!db.wallets['u-adebayo']) db.wallets['u-adebayo'] = JSON.parse(JSON.stringify(INITIAL_WALLETS['u-adebayo']));
                } else if (body.email === 'alice@shellff.com') {
                     db.user.id = 'u-l1';
                     db.user.name = 'Alice';
                     db.user.homeCountry = undefined;
                     db.user.preferredEconomy = undefined;
                     if (!db.wallets['u-l1']) db.wallets['u-l1'] = JSON.parse(JSON.stringify(INITIAL_WALLETS['u-l1']));
                }

                setStorage('user', db.user);
                return ok({ user: db.user });
            }
            if (url === '/auth/logout' && method === 'post') {
                return ok({ success: true });
            }
            if (url === '/auth/upgrade' && method === 'post') {
                db.user.role = 'creator';
                if (!db.user.availableRoles.includes('creator')) db.user.availableRoles.push('creator');
                db.user.sci = 'SCI-' + Date.now();
                setStorage('user', db.user);
                return ok({ sci: db.user.sci, updatedRoles: db.user.availableRoles });
            }

            // --- ADMIN / CONFIG ---
            if (url === '/admin/config' && method === 'get') return ok(db.config);
            if (url === '/admin/config' && method === 'put') {
                db.config = { ...db.config, ...body };
                setStorage('config', db.config);
                return ok(db.config);
            }
            if (url === '/admin/patronage/config') return ok(db.config.patronConfig);
            if (url === '/admin/taxonomy') return ok(INITIAL_TAXONOMY);
            if (url === '/admin/users') return ok([db.user]);
            if (url === '/admin/revenue/pools') return ok([]);
            if (url?.startsWith('/admin/revenue/pool-check')) return ok({ active: true, currency: 'NGN', country: 'Nigeria' });
            if (url === '/admin/ads/pending') return ok([]);
            if (url === '/admin/ads/active') return ok([]);
            
            if (url === '/admin/market/revenue') return ok([
                { region: 'GLOBAL', revenue: 15400.50, currency: 'USD', lastAdjusted: new Date().toISOString() },
                { region: 'NG', revenue: 50000, currency: 'NGN', lastAdjusted: new Date().toISOString() }
            ]);

            // --- CATALOG ---
            if (url?.startsWith('/catalog/storefront')) {
                const placementMatch = url.match(/placement=([^&]+)/);
                const placement = placementMatch ? placementMatch[1] : 'DASHBOARD';
                const filteredSegments = INITIAL_STOREFRONT_LAYOUT.filter(s => s.placement === placement);
                return ok({ hero: HERO_SLIDES, segments: filteredSegments });
            }
            if (url?.startsWith('/catalog/search')) return ok({ tracks: MOCK_TRACKS, albums: MOCK_ALBUMS, artists: MOCK_ARTISTS });
            if (url?.startsWith('/catalog/artist')) return ok(MOCK_ARTISTS[0]);

            // --- LIBRARY ---
            if (url === '/library/playlists' && method === 'get') return ok(db.playlists);
            if (url === '/library/playlists' && method === 'post') {
                const newPl = { id: `pl-${Date.now()}`, ...body, tracks: [] };
                db.playlists.push(newPl);
                setStorage('playlists', db.playlists);
                return ok(newPl);
            }
            if (url?.startsWith('/library/likes')) return ok(db.likes);
            if (url === '/library/history') return ok(db.history);
            if (url === '/library/collection') return ok(db.collection);

            // --- WALLET ---
            if (url === '/wallet/balance') {
                const uid = db.user.id;
                // Return the specific stateful wallet for the user, create deep copy to avoid ref issues
                if (!db.wallets[uid]) db.wallets[uid] = JSON.parse(JSON.stringify(INITIAL_WALLETS[uid] || INITIAL_WALLETS['u-l1']));
                return ok(db.wallets[uid]);
            }
            if (url === '/wallet/transactions') return ok([]);
            if (url === '/wallet/payout-methods') return ok([]);

            // --- SOCIAL ---
            if (url?.startsWith('/social/feed')) return ok(MOCK_FEED);
            if (url === '/social/post') return ok({ id: `post-${Date.now()}`, ...body, user: db.user });

            // --- MARKET ---
            if (url === '/market/items') return ok(MOCK_MARKET_ITEMS);
            if (url === '/market/inventory') return ok(MOCK_INVENTORY_ITEMS);
            if (url === '/market/ventures') return ok(MOCK_VENTURES);
            if (url === '/market/ventures/portfolio') return ok(MOCK_ALICE_PORTFOLIO);
            if (url === '/market/ventures/managed') return ok([]);
            
            // --- PATRONAGE MARKET (New) ---
            if (url === '/market/patronage/listings' && method === 'get') return ok(db.patronageListings);
            
            if (url === '/market/patronage/purchase' && method === 'post') {
                const { tierId } = body;
                // Find tier info
                let selectedTier: any = null;
                let selectedListing: any = null;

                // Flatten search
                for (const l of db.patronageListings) {
                    const found = l.tiers.find((t: any) => t.id === tierId);
                    if (found) {
                        selectedTier = found;
                        selectedListing = l;
                        break;
                    }
                }

                if (!selectedTier) return err("Tier not found");
                
                const price = selectedTier.price;
                const currency = selectedTier.currency;
                const uid = db.user.id;
                
                // Initialize wallet if missing in memory state
                if (!db.wallets[uid]) db.wallets[uid] = JSON.parse(JSON.stringify(INITIAL_WALLETS[uid] || INITIAL_WALLETS['u-l1']));
                const userWallet = db.wallets[uid];

                // Deduct Balance
                if (currency === 'USD') {
                    if ((userWallet.purchasesBalance || 0) < price) return err("Insufficient USD Balance");
                    userWallet.purchasesBalance -= price;
                } else {
                    const localWallet = userWallet.localBalances?.[currency];
                    if (!localWallet || localWallet.purchases < price) return err(`Insufficient ${currency} Balance`);
                    localWallet.purchases -= price;
                }

                // --- STACKED SUBSCRIPTION LOGIC (Queuing) ---
                if (!db.user.patronageSubscriptions) db.user.patronageSubscriptions = [];
                
                // Check for existing ACTIVE or QUEUED subscriptions for this specific listing
                const existingSubscriptions = db.user.patronageSubscriptions
                    .filter((s: any) => s.listing.id === selectedListing.id && (s.status === 'ACTIVE' || s.status === 'QUEUED'))
                    .sort((a: any, b: any) => new Date(b.endDate).getTime() - new Date(a.endDate).getTime()); // Sort desc to find latest end date

                const latestSub = existingSubscriptions[0];

                let status = 'ACTIVE';
                let startDate = new Date();
                const durationMs = (selectedTier.durationDays || 30) * 24 * 60 * 60 * 1000;
                
                // If there is an active/queued sub, queue this one after it
                if (latestSub) {
                    status = 'QUEUED';
                    startDate = new Date(latestSub.endDate);
                }
                
                const endDate = new Date(startDate.getTime() + durationMs);

                // Add Subscription
                const sub = {
                    id: `sub-${Date.now()}`,
                    userId: uid,
                    tier: selectedTier,
                    listing: selectedListing,
                    status: status,
                    startDate: startDate.toISOString(),
                    endDate: endDate.toISOString(),
                    purchaseDate: new Date().toISOString()
                };

                db.user.patronageSubscriptions.push(sub);
                
                // Persist updates
                db.wallets[uid] = userWallet;
                setStorage('wallets', db.wallets);
                setStorage('user', db.user);

                return ok({ success: true, subscription: sub });
            }

            // --- USERS ---
            if (url?.includes('/public')) return ok(db.user);
            if (url === '/users/sessions') return ok([{ id: 'sess-1', device: 'Current', lastActive: new Date(), isCurrent: true }]);
            if (url === '/users/ghosts') return ok([]);
            if (url === '/users/preferences' && method === 'post') {
                db.user = { 
                    ...db.user, 
                    contentPreferences: body.contentPreferences,
                    privacySettings: body.privacySettings
                };
                setStorage('user', db.user);
                return ok({ success: true });
            }
            if (url === '/users/earning-mode' && method === 'post') {
                if (db.user.patronage) {
                     db.user.patronage.earningMode = body.mode;
                     setStorage('user', db.user);
                }
                return ok({ success: true });
            }

            // Default fallback for unhandled mocks
            console.warn(`[Mock API] Unhandled route: ${method} ${url}`);
            return ok({});

        } catch (e) {
            console.error(e);
            return err('Mock Error');
        }
    };
}

// Unified API Client
export const apiClient = {
  get: async <T>(endpoint: string, config?: AxiosRequestConfig): Promise<T> => {
    try {
      const response: AxiosResponse<T> = await axiosInstance.get(endpoint, config);
      return response.data;
    } catch (error: any) {
      console.error(`API GET Error [${endpoint}]:`, error);
      throw error.response?.data || error.message;
    }
  },

  post: async <T>(endpoint: string, data?: any, config?: AxiosRequestConfig): Promise<T> => {
    try {
      const response: AxiosResponse<T> = await axiosInstance.post(endpoint, data, config);
      return response.data;
    } catch (error: any) {
      console.error(`API POST Error [${endpoint}]:`, error);
      throw error.response?.data || error.message;
    }
  },

  put: async <T>(endpoint: string, data?: any, config?: AxiosRequestConfig): Promise<T> => {
    try {
      const response: AxiosResponse<T> = await axiosInstance.put(endpoint, data, config);
      return response.data;
    } catch (error: any) {
      console.error(`API PUT Error [${endpoint}]:`, error);
      throw error.response?.data || error.message;
    }
  },

  patch: async <T>(endpoint: string, data?: any, config?: AxiosRequestConfig): Promise<T> => {
    try {
      const response: AxiosResponse<T> = await axiosInstance.patch(endpoint, data, config);
      return response.data;
    } catch (error: any) {
      console.error(`API PATCH Error [${endpoint}]:`, error);
      throw error.response?.data || error.message;
    }
  },

  delete: async <T>(endpoint: string, config?: AxiosRequestConfig): Promise<T> => {
    try {
      const response: AxiosResponse<T> = await axiosInstance.delete(endpoint, config);
      return response.data;
    } catch (error: any) {
      console.error(`API DELETE Error [${endpoint}]:`, error);
      throw error.response?.data || error.message;
    }
  },
  
  clearCache: () => {
      // No-op for mock
  }
};
