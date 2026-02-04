
export type ViewState = 'login' | 'signup' | 'admin_login' | 'dashboard' | 'discover' | 'wallet' | 'admin' | 'upload' | 'album_detail' | 'artist_detail' | 'library' | 'settings' | 'ad_manager' | 'section_detail' | 'shop' | 'events' | 'live_stage' | 'market' | 'feed' | 'post_detail' | 'profile' | 'manager_console';

export type RepeatMode = 'off' | 'all' | 'one';

export interface GhostIdentity {
  id: string;
  userId: string;
  handle: string;
  displayName: string;
  avatar: string;
  isDefault: boolean;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email?: string;
  handle?: string;
  role: 'listener' | 'creator' | 'admin' | 'shop' | 'manager';
  availableRoles: string[];
  avatar: string;
  isAuthenticated: boolean;
  contentPreferences?: {
    music: boolean;
    movies: boolean;
    audiobooks: boolean;
    atmosphere?: boolean; 
    localContributionPct?: number;
  };
  privacySettings?: {
    allowPublicComments: boolean;
    showListeningActivity: boolean;
  };
  ticketWallet?: TicketWallet;
  patronage?: UserPatronage;
  inventory?: UserInventoryItem[];
  ghostIdentities?: GhostIdentity[];
  sci?: string;
  trustScore?: number;
  deviceAnchor?: string;
  kycStatus?: 'unverified' | 'pending' | 'verified' | 'rejected';
  homeCountry?: string;
  joinedAt?: string;
  lastLogin?: string;
  country?: string;
  preferredEconomy?: string;
  isBanned?: boolean;
  virtualShc?: number;
  shcStatus?: 'VIRTUAL' | 'HYBRID' | 'ONCHAIN';
  
  // New: Active Subscriptions
  patronageSubscriptions?: UserPatronageSubscription[];
  walletSubscription?: WalletSubscription;
}

export interface TaxonomyNode {
    id: string;
    label: string;
    category: 'MUSIC' | 'MOVIE' | 'AUDIOBOOK';
    isEnabled: boolean;
    isSystem: boolean; 
    parentId?: string;
    theme?: string;
    coverImage?: string; 
    isFeatured?: boolean;
}

export interface TicketWallet {
  balance: number;
  localBalances: Record<string, number>;
  history: any[];
}

export interface UserPatronage {
  points: number;
  cycleStartDate: string;
  isActivePatron: boolean;
  skipsRemaining: number;
  spotlightPurchased: boolean;
  activeBoosts: any[];
  earningMode: boolean;
  status: 'active' | 'grace' | 'inactive';
  tempPassExpiresAt?: string;
  gracePeriodExpiresAt?: string;
  adShieldExpiresAt?: string;
}

// --- NEW PATRONAGE MARKET TYPES ---

export interface PatronageListing {
    id: string;
    creatorId: string;
    creatorName: string;
    contentId: string; // Album ID
    contentTitle: string;
    contentArt: string;
    poolCode: string; // e.g. 'NG' or 'GL'
    currentRevenue: number; // Escrow Balance
    currency: string;
    status: 'ACTIVE' | 'SETTLED' | 'ARCHIVED';
    tiers: PatronageTier[];
    createdAt: string;
    settledAt?: string;
    previewUrl?: string; // New field for media previews
    featuredOnDiscover?: boolean; // Admin-controlled feature flag
    featuredOrder?: number; // Display order on Discover
}

export interface PatronageTier {
    id: string;
    listingId: string;
    name: string; // Bronze, Silver, Gold
    price: number;
    currency: string;
    durationDays: number;
    boosterDurationDays: number;
    dailySkips: number; // -1 for unlimited
    isAdFree: boolean;
    miningMultiplier: number;
    perkDescription?: string;
}

export interface UserPatronageSubscription {
    id: string;
    userId: string;
    tier: PatronageTier;
    listing: PatronageListing; // Snapshot for display
    status: 'ACTIVE' | 'QUEUED' | 'EXPIRED' | 'CANCELLED';
    startDate?: string;
    endDate?: string;
    purchaseDate: string;
}

export interface WalletSubscription {
    id: string;
    userId: string;
    amount: number;
    currency: string;
    frequencyDays: number;
    nextChargeDate: string;
    isActive: boolean;
    paymentMethodId?: string;
}

// ----------------------------------

export interface Track {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  artistName?: string;
  albumArt: string;
  duration: number;
  source: 'native' | 'youtube' | 'soundcloud' | 'audiomack' | 'local_device';
  audioUrl?: string;
  videoUrl?: string;
  mediaType?: 'AUDIO' | 'VIDEO';
  genre?: string;
  subGenres?: string[];
  isExplicit?: boolean;
  externalId?: string;
  albumId?: string;
  localFile?: Blob;
  lyrics?: LyricLine[];
  pcid?: string;
  isPromoted?: boolean;
}

export interface LyricLine {
    time: number;
    text: string;
}

export interface Album {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  artistName?: string;
  creatorId?: string;
  coverArt: string;
  year: string;
  genre: string;
  subGenres?: string[];
  price: string;
  description: string;
  barcode: string;
  tracks: string[];
  status: 'approved' | 'pending' | 'rejected';
  source?: 'native' | 'youtube' | 'soundcloud' | 'audiomack';
  type: 'ALBUM' | 'SINGLE' | 'AUDIOBOOK' | 'MOVIE';
  videoUrl?: string;
  videoSource?: 'native' | 'youtube';
  bonusVideoUrl?: string;
  narrator?: string;
  ipfsCid?: string;
  pcid?: string;
  printAssets?: any;
  targetPools?: string[];
  director?: string;
}

export interface Artist {
  id: string;
  name: string;
  bio?: string;
  avatar: string;
  coverImage?: string;
  genres: string[];
  followers?: number;
  verified?: boolean;
  sci?: string;
}

export interface Playlist {
    id: string;
    title: string;
    description: string;
    coverArt: string;
    trackIds: string[];
    createdBy: string;
    creatorId?: string;
    isAiGenerated?: boolean;
    followers?: number;
    isFollowed?: boolean;
    collaborators?: string[];
}

export interface HeroSlide {
  id: string;
  type: 'welcome' | 'featured' | 'ad';
  title: string;
  subtitle?: string;
  description?: string;
  image: string;
  primaryCta: { label: string, actionId: string };
  secondaryCta?: { label: string, actionId: string };
  badge?: string;
  order?: number;
}

export interface StorefrontSegment {
  id: string;
  title: string;
  placement: 'DASHBOARD' | 'DISCOVER';
  layout: 'carousel' | 'list' | 'grid';
  type: 'MUSIC' | 'MOVIE' | 'AUDIOBOOK' | 'MIX';
  isAiCurated: boolean;
  items: (Track | Album)[];
  isRandom?: boolean;
  order?: number;
  isActive?: boolean;
  targetRegions?: string[];
}

export interface Transaction {
  id: string;
  walletId?: string;
  type: string;
  amount: number | string;
  currency: string;
  status: string;
  description: string;
  method?: string;
  timestamp?: string;
  date?: string;
  txHash?: string;
}

export interface LocalBalance {
    available: number;
    locked: number;
    purchases: number;
    isNative?: boolean;
}

export interface WalletBalance {
  id?: string;
  userId?: string;
  shc: number;
  sol: number;
  fiat: number;
  purchasesBalance: number;
  usdLocked: number;
  qualifiedStreams: number;
  streamsReceived: number;
  softLocked: number;
  isFrozen: boolean;
  cryptoAddresses: Record<string, string>;
  localBalances: Record<string, LocalBalance>;
  externalWalletAddress?: string;
  depositAddress?: string;
  encryptedPrivKey?: string;
  virtualShc?: number;
}

export interface AdminMetric {
    label: string;
    value: string | number;
    trend: number;
    trendUp: boolean;
}

export interface NotificationActor {
  id: string;
  name: string;
  avatar: string;
}

export type NotificationType = 
  | 'LIKE' 
  | 'REPOST' 
  | 'REPLY' 
  | 'MENTION' 
  | 'FOLLOW' 
  | 'MINT' 
  | 'SYSTEM' 
  | 'info' 
  | 'success' 
  | 'warning' 
  | 'alert';

export interface Notification {
  id: string;
  userId?: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actors?: NotificationActor[];
  targetId?: string;
  targetType?: 'POST' | 'ALBUM' | 'PROFILE';
}

export type VentureStatus = 'PROPOSED' | 'FUNDING' | 'ACTIVE' | 'PUBLISHED' | 'SETTLED' | 'CANCELLED';

export interface MediaSnippet {
    url: string;
    title: string;
    duration?: number;
    type: 'audio' | 'video';
    poster?: string;
}

export interface PresentationMedia {
    audio: MediaSnippet[];
    video: MediaSnippet[];
}

export interface Venture {
    id: string;
    creatorId: string;
    creatorName: string;
    title: string;
    description: string;
    type: 'ALBUM' | 'SINGLE' | 'MOVIE';
    scope?: 'PROJECT' | 'CREATOR';
    coverArt: string;
    fundingGoal: number;
    keyPrice: number;
    baseCurrency: string;
    forceLocalCurrency?: boolean;
    exchangeRateLock?: number;
    totalKeys: number;
    keysSold: number;
    status: VentureStatus;
    totalYieldInjected?: number;
    currentYieldPerKey?: number;
    yieldDivertPercent?: number;
    allowMultipleKeys?: boolean;
    maxKeysPerUser?: number;
    contentId?: string;
    targetDemographics?: string;
    roiProjection?: string;
    createdAt?: string;
    presentationMedia?: PresentationMedia;
    managerId?: string;
    manager?: { id: string, name: string, avatar: string };
    yieldIndices?: Record<string, number>;
}

export interface ProjectKey {
    id: string;
    userId: string;
    ventureId: string;
    venture?: Venture;
    purchasePrice: number;
    purchaseCurrency: string;
    purchaseExchangeRate?: number;
    deviceAnchor: string;
    yieldEarned: number;
    quantity: number;
    purchaseDate?: string;
    lastSeenIndices?: Record<string, number>;
    claimableYield?: Record<string, number>;
}

export interface VentureReport {
    ventureId: string;
    totalRevenueInjected: number;
    totalDistributed: number;
    investorCount: number;
    transactionHistory: {
        id: string;
        date: string;
        type: string;
        amount: number;
        currency: string;
        description: string;
    }[];
}

export interface MarketItem {
    id: string;
    name: string;
    description: string;
    category: 'utility' | 'booster' | 'collection' | 'cosmetic';
    type: 'chrono_shield' | 'skip_fuel' | 'mining_boost' | 'cinema_lens' | 'emblem' | 'stream_freeze' | 'golden_record';
    icon?: string;
    imageUrl: string;
    basePrice: number;
    baseCurrency: string;
    isActive: boolean;
    regionalOverrides?: Record<string, { price: number, currency: string }>;
    multiplier?: number;
    durationHours?: number;
}

export interface UserInventoryItem {
    id: string;
    itemId: string;
    name: string;
    category: string;
    type: string;
    icon?: string;
    imageUrl: string;
    multiplier?: number;
    durationHours?: number;
    isActivated: boolean;
    activatedAt?: string;
    expiresAt?: string;
    quantity: number;
    isConsumable: boolean;
    purchasedAt: string;
    status?: string;
}

export interface MarketRevenueRecord {
    id: string;
    region: string;
    revenue: number;
    currency: string;
    lastAdjusted: string;
}

export interface Campaign {
    id: string;
    advertiserId: string;
    name: string;
    objective: 'AWARENESS' | 'STREAMS' | 'CONVERSIONS' | 'YOUTUBE_VIEW';
    format: 'AUDIO' | 'VIDEO' | 'DISPLAY';
    status: 'PENDING' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'REJECTED';
    budget: {
        total: number;
        dailyCap: number;
        spent: number;
        currency: string;
        isLocal: boolean;
        bidAmount?: number;
        settlementCurrency?: string;
    };
    adSets: AdSet[];
    creatives: AdCreative[];
    metrics?: {
        impressions: number;
        clicks: number;
        streams: number;
        cost: number;
    };
    videoUrl?: string;
    createdAt?: string;
}

export interface AdSet {
    id: string;
    name: string;
    locations: string[];
    genres: string[];
    miningProfile: string;
    bidType: 'CPM' | 'CPC' | 'CPS';
    bidAmount: number;
}

export interface AdCreative {
    id: string;
    title: string;
    headline?: string;
    body?: string;
    assetUrl: string;
    clickUrl?: string;
    cortexScript?: string;
    promotedContentId?: string;
    clipStart?: number;
    clipEnd?: number;
}

export interface AdvertiserProfile {
    id: string;
    userId: string;
    businessName: string;
    industry: string;
    primaryTerritory: string;
    kycStatus: string;
    status: string;
    user?: User;
}

export interface AdDecision {
    id: string;
    title: string;
    assetUrl: string;
    clickUrl?: string;
    format?: string;
    isHouse?: boolean;
    type?: string;
    vastTag?: string;
}

export interface TerritoryIncubator {
    id: string;
    countryCode: string;
    countryName: string;
    reserveBalance: number;
    status: 'INCUBATING' | 'READY';
    seedThreshold: number;
    investorCount: number;
    listenerDensity: number;
    missedOpportunities?: number;
}

export interface GatingCondition {
    type: 'KEY' | 'TOKEN' | 'PATRON';
    name: string;
    amount?: number;
    ventureId?: string;
}

export interface Activity {
    id: string;
    type: 'POST' | 'REPOST' | 'QUOTE' | 'REPLY' | 'RELEASE' | 'LISTEN' | 'MINT' | 'PURCHASE' | 'BACKING' | 'PROMOTED';
    userId: string;
    userName: string;
    userAvatar: string;
    timestamp: string;
    content?: string;
    mediaAttachment?: Track | Album | { 
        id: string; 
        title: string; 
        artist: string; 
        type: string; 
        duration?: number; 
        mediaType?: 'AUDIO' | 'VIDEO';
        videoUrl?: string;
        coverArt?: string;
        source?: string;
        albumArt?: string;
    }; 
    targetId?: string;
    referenceActivity?: Activity;
    gating?: GatingCondition;
    stats?: {
        views: number;
        likes: number;
        reposts: number;
        comments: number;
    };
    isAutoGenerated?: boolean;
    promotedMeta?: {
        campaignId: string;
        clickUrl: string;
        headline: string;
        ctaText: string;
    };
    isGhost?: boolean;
    handle?: string;
}

export interface Comment {
    id: string;
    userId: string;
    userName: string;
    userAvatar: string;
    text: string;
    timestamp: string;
    likes: number;
    isCreator: boolean;
    audioUrl?: string;
    duration?: number;
}

export interface Reaction {
    id: string;
    userId: string;
    userName?: string;
    trackId: string;
    emoji: string;
    timestamp: number;
    isPremium: boolean;
    createdAt?: number;
}

export interface PartySession {
    id: string;
    hostId: string;
    hostName?: string;
    trackId: string;
    trackName?: string;
    isPlaying: boolean;
    timestamp: number;
    listeners: number;
}

export interface TrendingTopic {
    tag: string;
    count: number;
    growth: number;
}

export interface ViralContent {
    id: string;
    title: string;
    artist: string;
    type: string;
    shareCount: number;
    coverArt: string;
}

export interface SocialTrends {
    hashtags: TrendingTopic[];
    viralContent: ViralContent[];
}

export interface FeatureFlags {
    s2e: boolean;
    usd_s2e: boolean;
    registration: boolean;
    crypto_withdrawals: boolean;
    album_uploads: boolean;
    singles_uploads: boolean;
    audiobook_uploads: boolean;
    movie_uploads: boolean;
    events: boolean;
    market: boolean;
    barcodes: boolean;
    feed: boolean;
    notifications: boolean;
    offline_mode: boolean;
    comments: boolean;
    creator_ventures: boolean;
    promotion_payment_source: 'purchases' | 'earnings';
    require_ad_review: boolean;
    generate_barcodes: boolean;
    external_content: boolean;
    offline_external: boolean;
    youtube_music: boolean;
    youtube_videos: boolean;
    youtube_audiobooks: boolean;
    audiomack_integration: boolean;
    soundcloud_integration: boolean;
}

export interface S2EConfig {
    enabled: boolean;
    ratePerStream: number;
    creatorRatePerStream: number;
    adminFeePercent: number;
    dailyCap: number;
    minDuration: number;
    albumFee: number;
    singleFee: number;
    audiobookFee: number;
    movieFee: number;
    publishingFee?: number;
}

export interface MiningConfig {
    enabled: boolean;
    baseRate: number;
    globalDailyCap: number;
    userDailyCap: number;
}

export interface SpendOption {
    id: string;
    label: string;
    cost: number;
    type: 'BOOST' | 'AD_FREE' | 'BADGE';
    duration?: number;
    icon?: string;
}

export interface UsdS2EConfig {
    minutesPerUsd: number;
    splits: { creator: number; listener: number; admin: number; remainder: number };
    poolBalance?: number;
    totalLockedUsd?: number;
    incubatorSplitPercent?: number;
    shieldPrice?: number;
    shieldDurationHours?: number;
    shieldCashbackPercent?: number;
    dayPassPrice?: number;
}

export interface GhostConfig {
    maxPerUser: number;
    allowGhostComments: boolean;
}

export interface ShcConfig {
    enabled: boolean;
    dailyPool: number;
    splits: { listener: number; creator: number; admin: number };
}

export interface TokenomicsConfig {
    buybackEnabled: boolean;
    buybackPercent: number;
    burnSchedule: 'daily' | 'weekly';
}

export interface AntiFraudConfig {
    minStreamDuration: number;
    maxSameTrackVelocity: number;
    maxConcurrentStreams: number;
    blockedIps: string[];
    botChallengeThreshold?: number;
    entropyThreshold?: number;
    proofIntervalMinutes?: number;
}

export interface WithdrawalConfig {
    unverifiedLimit: number;
    verifiedLimit: number;
    minWithdrawal: number;
}

export interface EmailConfig {
    smtpHost: string;
    smtpPort: number;
    smtpUser: string;
    smtpPass: string;
    fromEmail: string;
    secure: boolean;
}

export interface AdsConfig {
    enabled: boolean;
    publisherId?: string;
    adUnitPathAudio?: string;
    adUnitPathDisplay?: string;
    vastTagUrl?: string;
}

export interface TippingConfig {
    enabled: boolean;
    allowShc: boolean;
    allowFiat: boolean;
    allowCrossBorder: boolean;
    fiatFeePercent: number;
}

export interface SocialConfig {
    globalFeedEnabled: boolean;
    allowComments: boolean;
    allowReactions: boolean;
    reactionCosts: { standard: number; premium: number };
    contentModerationLevel: string;
    patronCharacterLimit?: number;
    standardCharacterLimit?: number;
    allowAutoFeed?: boolean;
    adFrequency?: number;
    cortexEnabled?: boolean;
    cortexPersonality?: 'support' | 'witty' | 'edgy';
    cortexScope?: number;
}

export interface AiSystemConfig {
    playbackIntegrity?: any;
    securityIntelligence?: AiSecurityIntelligenceConfig;
    contentQuality?: any;
    creatorAuthenticity?: any;
    listenerBehavior?: any;
    crossFormat?: any;
    releaseTiming?: any;
    contentLifecycle?: any;
    fraudRisk?: any;
    audiobookAttention?: any;
    videoEngagement?: any;
    contextAware?: any;
    communityHealth?: any;
    shellffReplay?: any;
    externalAudio?: any;
    playlistIntelligence?: any;
    analyticsIntelligence?: any;
    kycVision?: any;
}

export interface AiSecurityIntelligenceConfig {
    jitterThreshold: number;
    entropyWeight: number;
    enforceSingleStream: boolean;
    patternAbuseSensitivity: string;
    monitoredIps: string[];
    flaggedClusters: any[];
}

export interface PatronConfig {
    enabled: boolean;
    pointThreshold: number;
    cycleDurationDays: number;
    gracePeriodHours: number;
    pointWeights: { single: number; album: number; audiobook: number; movie: number };
    spotlightContentId?: string;
    adShieldTiers: { points: number; skips: number }[];
    ticketCashbackPercent: number;
    earningModePenalty: EarningPenalty;
    globalDayPassPrice: number;
    adGateEnabled: boolean;
    adGateDurationMinutes: number;
}

export type EarningPenalty = 'ALL_REWARDS' | 'USD_ONLY' | 'SHC_ONLY' | 'NONE';

export interface PromotionConfig {
    autoApprove: boolean;
    injectionDensity: number;
    allowCategoryMixture: boolean;
    dailyMixtureCap: number;
    strictGenreMatching: boolean;
    showPromotedBadge: boolean;
    trustThresholdForAuto: number;
}

export interface ShcBoostConfig {
    id: string;
    contentId: string;
    contentName?: string;
    contentType?: string;
    multiplier: number;
    durationDays: number;
    isActive: boolean;
}

export interface TerritoryPool {
    country: string;
    code: string;
    currency: string;
    isDedicated: boolean;
    adRevenue: number;
    totalStreams?: number;
    activeListeners?: number;
    status: 'OPEN' | 'CLOSED' | 'LOCKED';
    lastDistributed?: string;
    entryFee?: number;
    exchangeRate?: number;
    sweepFeePercent?: number;
    splits?: { creator: number; listener: number; admin: number; remainder: number };
    shieldRevenue?: number;
    shieldPrice?: number;
    shieldDurationHours?: number;
    shieldCashbackPercent?: number;
    ticketCashbackPercent?: number;
    allowWeightedInjection?: boolean;
    dayPassPrice?: number;
    youtubeCpv?: number;
}

export interface AdminDashboardStats {
    totalUsers: number;
    totalStreams: number;
    totalAlbums: number;
    totalRevenue: number;
    publishing: { available: number; lifetime: number };
    barcode: { available: number; lifetime: number };
}

export interface Deployment {
    id: string;
    version: string;
    commit: string;
    status: 'deploying' | 'success' | 'failed';
    timestamp: string;
    deployedBy: string;
    environment: string;
}

export interface SystemHealth {
    status: 'ok' | 'degraded' | 'down';
    version: string;
    uptime: number;
    apiLatency?: number;
    errorRate?: number;
}

export interface Incident {
    id: string;
    title: string;
    status: 'open' | 'resolved';
    severity: 'critical' | 'major' | 'minor';
}

export interface AdFinanceStats {
    totalImpressions: number;
    totalRevenueDeducted: number;
    platformShare: number;
}

export interface BarcodeTier {
    min: number;
    max: number | null;
    price: number;
}

export interface CurrencyConfig {
    code: string;
    symbol: string;
    name: string;
    isCrypto: boolean;
    exchangeRate: number;
}

export interface PaymentProvider {
    id: string;
    name: string;
    type: 'card' | 'crypto' | 'mobile_money';
    enabled: boolean;
    discountPercent: number;
    currency: string;
    mode: 'test' | 'live';
    webhookUrl: string;
    publicKey: string;
    secretKey?: string;
}

export interface PayoutMethod {
    id: string;
    userId: string;
    type: 'FIAT' | 'CRYPTO';
    name: string;
    details: any;
    isDefault: boolean;
    createdAt?: string;
}

export interface VaultConfig {
    country: string;
    isEnabled: boolean;
    commissionPercent: number;
    minPrice: number;
    maxPrice: number;
}

export interface VaultListing {
    id: string;
    creatorId: string;
    albumId: string;
    batchId: string;
    quantity: number;
    initialQuantity: number;
    price: number;
    currency: string;
    targetCountry: string;
    status: 'ACTIVE' | 'RECALLED' | 'SOLD_OUT';
    album?: Album;
    creator?: User;
    createdAt?: string;
}

export interface RedemptionCode {
    id: string;
    code: string;
    albumId: string;
    batchId: string;
    status: 'GENERATED' | 'ACTIVE' | 'VAULT' | 'SHOP_OWNED' | 'REDEEMED' | 'RECALLED';
    ownerId: string;
    pcid?: string;
    redeemedBy?: string;
    redeemedAt?: string;
}

export type RevenueType = 'market_revenue' | 'shield_revenue' | 'publishing' | 'barcode' | 'in_live_commission' | 'virtual_stream_commission' | 'shop_commission';

export interface RevenueAuditLog {
    id: string;
    adminId: string;
    revenueType: RevenueType;
    oldValue: number | string;
    newValue: number | string;
    action: string;
    timestamp: string | Date;
}

export interface AnalyticsEvent {
    id: string;
    type: 'PAGE_VIEW' | 'CLICK' | 'STREAM' | 'ERROR';
    meta?: any;
    timestamp: string;
}

export interface TimeSeriesData {
    date: string;
    value: number;
}

export interface CohortData {
    date: string;
    size: number;
    retention: number[];
}

export interface ComplianceRequest {
    id: string;
    userId: string;
    type: 'EXPORT' | 'DELETE_ACCOUNT';
    status: 'PENDING' | 'COMPLETED' | 'REJECTED';
    createdAt?: string;
}

export interface Report {
    id: string;
    targetId: string;
    targetType: 'COMMENT' | 'USER' | 'ALBUM' | 'TRACK';
    reason: string;
    status: 'PENDING' | 'RESOLVED' | 'DISMISSED';
    reporterId: string;
    createdAt?: string;
}

export type ContentCategory = 'MUSIC' | 'MOVIE' | 'AUDIOBOOK';

export interface Session {
    id: string;
    userId: string;
    device: string;
    ip: string;
    location: string;
    lastActive: string;
    isCurrent: boolean;
}

export interface PlayerState {
    repeatMode: RepeatMode;
    isShuffled: boolean;
    volume: number;
    isMuted: boolean;
}

export interface Contributor {
    name: string;
    role: string;
    share: number;
    sci?: string;
}

export interface LiveEvent {
    id: string;
    title: string;
    artist: { id: string; name: string; avatar: string };
    description: string;
    coverImage: string;
    videoUrl: string;
    startTime: string;
    status: 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED' | 'PENDING';
    ticketPrice: number;
    currency: string;
    isAdSupported: boolean;
    viewCount: number;
    isVertical: boolean;
    eventType: 'VIRTUAL' | 'PHYSICAL';
    ticketsSold?: number;
    location?: string;
    venueCapacity?: number;
}

export interface EventConfig {
    adminCommissionAdSupported: number;
    adminCommissionAdFree: number;
    sparkValueUsd: number;
    sparkValueLocal: number;
    physicalFlatFee: number;
    autoApprovePhysical: boolean;
}

export interface DeviceFingerprint {
    hash: string;
}
