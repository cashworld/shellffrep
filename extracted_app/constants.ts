
import { Track, Album, Artist, User, Playlist, LocalBalance, WalletBalance, UsdS2EConfig, HeroSlide, StorefrontSegment, TaxonomyNode } from './types';

// ============================================================================
// SAFE DEFAULT VALUES
// ============================================================================

/**
 * Safe default user - use this instead of inline empty objects
 * Ensures all required fields are present with safe defaults
 */
export const DEFAULT_USER: User = {
    id: '',
    name: '',
    email: '',
    role: 'listener',
    availableRoles: [],
    avatar: '',
    isAuthenticated: false,
    sci: undefined,
    handle: undefined,
    preferredEconomy: undefined,
    homeCountry: undefined
};

/**
 * Safe default local balance - prevents null/undefined errors
 */
export const DEFAULT_LOCAL_BALANCE: LocalBalance = {
    available: 0,
    locked: 0,
    purchases: 0,
    isNative: false
};

// ============================================================================
// MOCK DATA - TYPE SAFE
// ============================================================================

export const MOCK_TRACKS: Track[] = [
    {
        id: '1',
        title: 'Neon Highway',
        artist: 'Cyberwave',
        albumId: '1',
        artistId: 'artist1',
        artistName: 'Cyberwave',
        duration: 245,
        audioUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
        albumArt: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=500&auto=format',
        source: 'native',
        genre: 'Electronic'
    },
    {
        id: '2',
        title: 'Midnight Run',
        artist: 'Synthwave Society',
        albumId: '2',
        artistId: 'artist2',
        artistName: 'Synthwave Society',
        duration: 298,
        audioUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        albumArt: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=500&auto=format',
        source: 'native',
        genre: 'Synthwave'
    },
    {
        id: '3',
        title: 'Electric Dreams',
        artist: 'Neon Pulse',
        albumId: '3',
        artistId: 'artist3',
        artistName: 'Neon Pulse',
        duration: 267,
        audioUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
        albumArt: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=500&auto=format',
        source: 'native',
        genre: 'Electronic'
    },
    {
        id: '4',
        title: 'Chrome Heart',
        artist: 'Digital Nomad',
        albumId: '4',
        artistId: 'artist4',
        artistName: 'Digital Nomad',
        duration: 223,
        audioUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        albumArt: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format',
        source: 'native',
        genre: 'Electronic'
    },
    {
        id: '5',
        title: 'Neon Nights',
        artist: 'Retrowave',
        albumId: '5',
        artistId: 'artist1',
        artistName: 'Cyberwave',
        duration: 289,
        audioUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
        albumArt: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format',
        source: 'native',
        genre: 'Retrowave'
    }
];

export const MOCK_ALBUMS: Album[] = [
    {
        id: '1',
        title: 'Digital Dreams',
        artist: 'Cyberwave',
        artistId: 'artist1',
        coverArt: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=500&auto=format',
        year: '2024',
        genre: 'Electronic',
        price: '9.99',
        description: 'A journey through digital landscapes and synthetic emotions.',
        barcode: '123456789012',
        tracks: ['1', '5'],
        status: 'approved',
        type: 'ALBUM'
    },
    {
        id: '2',
        title: 'Night Drive',
        artist: 'Synthwave Society',
        artistId: 'artist2',
        coverArt: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=500&auto=format',
        year: '2024',
        genre: 'Synthwave',
        price: '8.99',
        description: 'Late night cruising through neon-lit streets.',
        barcode: '234567890123',
        tracks: ['2'],
        status: 'approved',
        type: 'ALBUM'
    },
    {
        id: '3',
        title: 'Voltage',
        artist: 'Neon Pulse',
        artistId: 'artist3',
        coverArt: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=500&auto=format',
        year: '2024',
        genre: 'Electronic',
        price: '7.99',
        description: 'High-energy electronic beats that pulse with life.',
        barcode: '345678901234',
        tracks: ['3'],
        status: 'approved',
        type: 'ALBUM'
    },
    {
        id: '4',
        title: 'Cyber Soul',
        artist: 'Digital Nomad',
        artistId: 'artist4',
        coverArt: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format',
        year: '2024',
        genre: 'Electronic',
        price: '9.49',
        description: 'Where technology meets humanity in perfect harmony.',
        barcode: '456789012345',
        tracks: ['4'],
        status: 'approved',
        type: 'ALBUM'
    }
];

export const MOCK_ARTISTS: Artist[] = [
    {
        id: 'artist1',
        name: 'Cyberwave',
        avatar: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=200&auto=format',
        bio: 'Creating digital soundscapes since 2020. Pioneer of cyber-electronic fusion.',
        genres: ['Electronic', 'Synthwave', 'Cyber'],
        followers: 15420,
        verified: true
    },
    {
        id: 'artist2',
        name: 'Synthwave Society',
        avatar: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=200&auto=format',
        bio: 'Collective of synthwave producers bringing 80s aesthetics to modern sounds.',
        genres: ['Synthwave', 'Retrowave'],
        followers: 28900,
        verified: true
    },
    {
        id: 'artist3',
        name: 'Neon Pulse',
        avatar: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=200&auto=format',
        bio: 'High-energy electronic music producer. Known for electrifying live performances.',
        genres: ['Electronic', 'EDM', 'House'],
        followers: 19560,
        verified: true
    },
    {
        id: 'artist4',
        name: 'Digital Nomad',
        avatar: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=200&auto=format',
        bio: 'Traveling the world, making music that transcends borders.',
        genres: ['Electronic', 'Ambient', 'World'],
        followers: 34200,
        verified: true
    }
];

export const MOCK_PLAYLISTS: Playlist[] = [
    {
        id: 'playlist1',
        title: 'Late Night Vibes',
        description: 'Perfect for coding sessions after dark',
        coverArt: MOCK_ALBUMS[0].coverArt,
        trackIds: ['1', '2', '3'],
        createdBy: 'user1',
        followers: 234
    },
    {
        id: 'playlist2',
        title: 'Morning Energy',
        description: 'Start your day with high-energy beats',
        coverArt: MOCK_ALBUMS[2].coverArt,
        trackIds: ['3', '4'],
        createdBy: 'user1',
        followers: 156
    }
];

// ============================================================================
// OTHER MOCK CONSTANTS
// ============================================================================

export const APP_NAME = 'Shellff';

export const INITIAL_TAXONOMY: TaxonomyNode[] = [
    { id: 'g-m-1', label: 'Afrobeats', category: 'MUSIC', isEnabled: true, isSystem: false, theme: 'sunrise', isFeatured: true, coverImage: 'https://images.unsplash.com/photo-1619983081563-430f63602796?q=80&w=600&auto=format&fit=crop' },
    { id: 'g-m-2', label: 'Amapiano', category: 'MUSIC', isEnabled: true, isSystem: false, theme: 'gold', coverImage: 'https://images.unsplash.com/photo-1598387993441-a364f854c3e1?q=80&w=800&auto=format&fit=crop' },
    { id: 'g-m-3', label: 'Hip-Hop', category: 'MUSIC', isEnabled: true, isSystem: false, theme: 'midnight', isFeatured: true, coverImage: 'https://images.unsplash.com/photo-1525362081669-2b476bb628c3?auto=format&fit=crop&w=600&q=80' },
    { id: 'g-m-10', label: 'Electronic', category: 'MUSIC', isEnabled: true, isSystem: false, theme: 'neon', isFeatured: true, coverImage: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=600&q=80' },
    { id: 'g-v-1', label: 'Music Video', category: 'MOVIE', isEnabled: true, isSystem: false, theme: 'red', coverImage: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=600&q=80' },
    { id: 'g-b-1', label: 'Fiction', category: 'AUDIOBOOK', isEnabled: true, isSystem: false, theme: 'purple', coverImage: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80' }
];

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'slide-welcome',
    type: 'welcome',
    title: 'Welcome to Shellff',
    subtitle: 'Stream and Share Music',
    description: 'The future of decentralized music streaming.',
    image: 'https://images.unsplash.com/photo-1737302998863-6e7252d55a02?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=1080&q=80',
    primaryCta: { label: 'Start Listening', actionId: 'discover' },
    badge: 'WEB3 STREAMING'
  }
];

export const MOCK_NOTIFICATIONS = [
    {
        id: 'n-1', type: 'LIKE', title: 'liked your post', message: 'The production on track 3 is absolute insanity. 🤯', timestamp: '2m', read: false,
        actors: [ { id: 'u-l1', name: 'Alice', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80' } ],
        targetId: 'f-1', targetType: 'POST'
    },
    {
        id: 'n-3', type: 'SYSTEM', title: 'Payout Processed', message: 'Your monthly royalty of 1,250 SHC has been deposited to your wallet.', timestamp: '5h', read: true
    }
];

export const MOCK_ADMIN_METRICS = [
    { label: 'Total Revenue', value: '$154,200', trend: 12.5, trendUp: true },
    { label: 'Active Users', value: '15,420', trend: 8.4, trendUp: true },
    { label: 'Ad Impressions', value: '1.2M', trend: 22.1, trendUp: true }
];

export const MOCK_VENTURES = [
    {
        id: 'v-1',
        creatorId: 'u-c1',
        creatorName: 'Cyberwave',
        title: 'Neon Tokyo Tour 2024',
        description: 'Funding the first ever holographic synthwave tour across Japan.',
        type: 'ALBUM',
        coverArt: 'https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=800&q=80',
        fundingGoal: 50000,
        keyPrice: 100,
        baseCurrency: 'USD',
        totalKeys: 500,
        keysSold: 320,
        status: 'FUNDING',
        totalYieldInjected: 4500,
        currentYieldPerKey: 14.06,
        yieldDivertPercent: 20,
        allowMultipleKeys: true,
        maxKeysPerUser: 10,
        roiProjection: 'Estimated 15% APY based on ticket sales.',
        createdAt: new Date().toISOString()
    }
];

export const MOCK_MARKET_ITEMS = [
     { id: 'mi-1', name: 'Chrono-Shield 24h', description: 'Blocks all ads for 24 hours.', category: 'utility', type: 'chrono_shield', icon: 'Shield', imageUrl: 'https://images.unsplash.com/photo-1614064641938-3bcee52970f9?auto=format&fit=crop&w=400&q=80', basePrice: 1.99, baseCurrency: 'USD', isActive: true, durationHours: 24 }
];

export const MOCK_INVENTORY_ITEMS = [];
export const MOCK_ALICE_PORTFOLIO = [];

export const MOCK_PATRONAGE_LISTINGS = [
    {
        id: 'pl-1',
        creatorId: 'u-c1',
        creatorName: 'Cyberwave',
        contentId: '1',
        contentTitle: 'Neon Nights VIP',
        contentArt: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=800&q=80',
        poolCode: 'GL',
        currentRevenue: 1250,
        currency: 'USD',
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        previewUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
        tiers: [
            { id: 't-1-bronze', listingId: 'pl-1', name: 'Bronze', price: 5, currency: 'USD', durationDays: 30, boosterDurationDays: 30, dailySkips: 50, isAdFree: true, miningMultiplier: 1.0 },
            { id: 't-1-gold', listingId: 'pl-1', name: 'Gold', price: 25, currency: 'USD', durationDays: 30, boosterDurationDays: 30, dailySkips: -1, isAdFree: true, miningMultiplier: 1.5 }
        ]
    }
];

export const INITIAL_STOREFRONT_LAYOUT: StorefrontSegment[] = [
    {
        id: 'seg-dash-1',
        title: 'Trending Now',
        placement: 'DASHBOARD',
        layout: 'carousel',
        type: 'MUSIC',
        isAiCurated: false,
        items: [MOCK_TRACKS[0], MOCK_TRACKS[1], MOCK_TRACKS[2]]
    },
    {
        id: 'seg-disc-1',
        title: 'Fresh Finds',
        placement: 'DISCOVER',
        layout: 'carousel',
        type: 'MUSIC',
        isAiCurated: false,
        items: [MOCK_ALBUMS[0], MOCK_ALBUMS[1]]
    }
];

export const MOCK_FEED = [
    {
        id: 'f-1',
        type: 'RELEASE',
        userId: 'u-c1',
        userName: 'Cyberwave',
        userAvatar: 'https://ui-avatars.com/api/?name=Cyberwave&background=9B5DE5&color=fff',
        timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(), 
        content: 'Just dropped "Neon Tokyo"! 🌃 This album is a journey through the synthwave aesthetic. 🎹✨ #synthwave #newmusic',
        mediaAttachment: { ...MOCK_ALBUMS[0], type: 'ALBUM' },
        stats: { views: 1205, likes: 340, reposts: 45, comments: 12 }
    }
];

// ============================================================================
// VALIDATION HELPERS & SAFE ACCESSORS
// ============================================================================

export function isValidUser(user: any): user is User {
    return !!(user && typeof user === 'object' && typeof user.id === 'string');
}

export function isValidWalletBalance(balance: any): balance is WalletBalance {
     return !!(balance && typeof balance === 'object' && typeof balance.shc === 'number');
}

export function isValidUsdS2EConfig(config: any): config is UsdS2EConfig {
    return !!(config && typeof config === 'object' && typeof config.minutesPerUsd === 'number');
}

export function getLocalBalance(wallet: WalletBalance, currency: string) {
    if (!wallet || !wallet.localBalances) return { available: 0, locked: 0, purchases: 0 };
    return wallet.localBalances[currency] || { available: 0, locked: 0, purchases: 0 };
}

export function getSafeUsdS2EConfig(config: any): UsdS2EConfig {
    if (isValidUsdS2EConfig(config)) return config;
    return {
        minutesPerUsd: 1000,
        splits: { creator: 70, listener: 10, admin: 10, remainder: 10 },
        incubatorSplitPercent: 30
    };
}

export function isValidEmail(email: string | null | undefined): boolean {
    if (!email || typeof email !== 'string') return false;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

export function isValidUrl(url: string | null | undefined): boolean {
    if (!url || typeof url !== 'string') return false;
    try {
        new URL(url);
        return true;
    } catch {
        return false;
    }
}

export function isValidPrice(price: number | null | undefined): boolean {
    if (price == null || typeof price !== 'number') return false;
    return price >= 0 && !isNaN(price) && isFinite(price);
}

export function isValidTrack(track: any): track is Track {
    if (!track || typeof track !== 'object') return false;
    return (
        typeof track.id === 'string' &&
        typeof track.title === 'string' &&
        typeof track.artist === 'string' &&
        typeof track.duration === 'number' &&
        track.duration > 0
    );
}

export function isValidAlbum(album: any): album is Album {
    if (!album || typeof album !== 'object') return false;
    return (
        typeof album.id === 'string' &&
        typeof album.title === 'string' &&
        typeof album.artist === 'string' &&
        typeof album.artistId === 'string' &&
        typeof album.trackCount === 'number' &&
        album.trackCount >= 0
    );
}
