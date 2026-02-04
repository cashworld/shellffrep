
import React, { useState, useEffect, Suspense, lazy, useTransition, useCallback, useRef } from 'react';
import { Layout } from './components/Layout';
import { Player } from './components/Player';
import { Modal } from './components/Modal';
import { Button } from './components/Button';
import { Toast } from './components/Toast';
import { Globe, Loader2, Zap, Check } from 'lucide-react';
import { ViewState, Track, User, Album, Playlist, Artist, FeatureFlags, WalletBalance, RepeatMode, Notification } from './types';

// Import safe accessor functions from constants
import { 
    isValidUser, 
    isValidWalletBalance,
    isValidUsdS2EConfig,
    getLocalBalance,
    getSafeUsdS2EConfig,
    DEFAULT_USER
} from './constants';

import { authService } from './services/authService';
import { streamService } from './services/streamService';
import { notificationService } from './services/notificationService';
import { playerService } from './services/playerService';
import { libraryService } from './services/libraryService';
import { apiClient } from './services/api'; 
import { MOCK_ARTISTS } from './constants';
import { adminService } from './services/adminService';
import { walletService } from './services/walletService';
import { ComposerModal } from './components/ComposerModal';
import { uiService } from './services/uiService';
import { CreatorOnboardingModal } from './components/CreatorOnboardingModal';
import { PWAUpdatePrompt } from './components/PWAUpdatePrompt';
import { OfflineIndicator } from './components/OfflineIndicator';

// Lazy Loaded Views
const Dashboard = lazy(() => import('./views/Dashboard').then(m => ({ default: m.Dashboard })));
const Wallet = lazy(() => import('./views/Wallet').then(m => ({ default: m.Wallet })));
const Admin = lazy(() => import('./views/Admin').then(m => ({ default: m.Admin })));
const Upload = lazy(() => import('./views/Upload').then(m => ({ default: m.Upload })));
const Discover = lazy(() => import('./views/Discover').then(m => ({ default: m.Discover })));
const Login = lazy(() => import('./views/Login').then(m => ({ default: m.Login })));
const Signup = lazy(() => import('./views/Signup').then(m => ({ default: m.Signup })));
const AlbumDetail = lazy(() => import('./views/AlbumDetail').then(m => ({ default: m.AlbumDetail })));
const ArtistDetail = lazy(() => import('./views/ArtistDetail').then(m => ({ default: m.ArtistDetail })));
const Library = lazy(() => import('./views/Library').then(m => ({ default: m.Library })));
const Settings = lazy(() => import('./views/Settings').then(m => ({ default: m.Settings })));
const AdManager = lazy(() => import('./views/AdManager').then(m => ({ default: m.AdManager }))); 
const SectionDetail = lazy(() => import('./views/SectionDetail').then(m => ({ default: m.SectionDetail }))); 
const Shop = lazy(() => import('./views/Shop').then(m => ({ default: m.Shop })));
const Events = lazy(() => import('./views/Events').then(m => ({ default: m.Events })));
const LiveStage = lazy(() => import('./views/LiveStage').then(m => ({ default: m.LiveStage })));
const Market = lazy(() => import('./views/Market').then(m => ({ default: m.Market })));
const Feed = lazy(() => import('./views/Feed').then(m => ({ default: m.Feed })));
const PostDetail = lazy(() => import('./views/PostDetail').then(m => ({ default: m.PostDetail })));
const Profile = lazy(() => import('./views/Profile').then(m => ({ default: m.Profile })));
const Portfolio = lazy(() => import('./views/Portfolio').then(m => ({ default: m.Portfolio })));
const ManagerConsole = lazy(() => import('./views/ManagerConsole').then(m => ({ default: m.ManagerConsole })));

const ViewLoading = () => (
    <div className="flex-1 flex flex-col items-center justify-center p-20 animate-fade-in">
        <div className="relative w-16 h-16 mb-4">
            <div className="absolute inset-0 border-4 border-shellff-purple/20 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-shellff-purple rounded-full border-t-transparent animate-spin"></div>
        </div>
        <p className="text-shellff-neutral font-medium animate-pulse">Syncing Shellff...</p>
    </div>
);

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

const App: React.FC = () => {
  const [isPending, startTransition] = useTransition();
  const [currentView, setCurrentView] = useState<ViewState>('login');
  const [viewHistory, setViewHistory] = useState<{ view: ViewState, params: any }[]>([]); 
  const [viewParams, setViewParams] = useState<any>({}); 
  
  // SAFE: Use DEFAULT_USER instead of inline object to prevent null issues
  const [user, setUser] = useState<User>(DEFAULT_USER);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlags>(DEFAULT_FLAGS);
  const [toastNotification, setToastNotification] = useState<Notification | null>(null);
  
  const [showAddMarketModal, setShowAddMarketModal] = useState(false);
  const [detectedPool, setDetectedPool] = useState<{ active: boolean, currency: string, country: string, countryCode: string } | null>(null);
  const [isProvisioning, setIsProvisioning] = useState(false);
  
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [trackQueue, setTrackQueue] = useState<Track[]>([]);
  const [originalQueue, setOriginalQueue] = useState<Track[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playerState, setPlayerState] = useState({ 
    repeatMode: 'off' as RepeatMode, 
    isShuffled: false, 
    volume: 80, 
    isMuted: false 
  });

  const [ownedAlbumIds, setOwnedAlbumIds] = useState<string[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [likedTrackIds, setLikedTrackIds] = useState<string[]>([]);
  const [likedAlbumIds, setLikedAlbumIds] = useState<string[]>([]);
  const [history, setHistory] = useState<Track[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<Album | null>(null); 
  const [selectedArtist, setSelectedArtist] = useState<Artist | null>(null); 

  const [initialRedeemCode, setInitialRedeemCode] = useState<string>('');
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  // Global Composer State
  const [showGlobalComposer, setShowGlobalComposer] = useState(false);
  const [composerAttachment, setComposerAttachment] = useState<Track | Album | null>(null);
  
  // Onboarding
  const [showOnboarding, setShowOnboarding] = useState(false);

  // FIX: Track mounted state to prevent state updates after unmount
  const isMountedRef = useRef(true);

  // FIX: Track notification service connection for cleanup
  const notificationConnectionRef = useRef<any>(null);

  // FIX: Safe feature flag loading with comprehensive null checks
  useEffect(() => {
      let cancelled = false;
      
      const loadFeatureFlags = async () => {
          try {
              const config = await adminService.getSystemConfig();
              
              // SAFE: Check config exists and has featureFlags property
              if (!cancelled && config != null && typeof config === 'object') {
                  if ('featureFlags' in config && config.featureFlags != null) {
                      setFeatureFlags({ ...DEFAULT_FLAGS, ...config.featureFlags });
                  }
              }
          } catch (error) {
              console.warn('Failed to load feature flags, using defaults:', error);
              // SAFE: Use defaults on error
              if (!cancelled) {
                  setFeatureFlags(DEFAULT_FLAGS);
              }
          }
      };

      loadFeatureFlags();

      // CLEANUP: Cancel async operation on unmount
      return () => {
          cancelled = true;
      };
  }, []);

  // FIX: Safe user data loading with proper error handling
  const loadUserData = useCallback(async (userId: string) => {
      if (!userId || !isMountedRef.current) return;

      try {
          // SAFE: All promises have .catch() fallbacks
          const [uPlaylists, uLikes, uAlbumLikes, uHistory, uCollection] = await Promise.all([
              libraryService.getPlaylists(userId).catch(() => [] as Playlist[]),
              libraryService.getLikedTrackIds(userId).catch(() => [] as string[]),
              libraryService.getLikedAlbumIds(userId).catch(() => [] as string[]),
              libraryService.getHistory(userId).catch(() => [] as Track[]),
              libraryService.getCollection(userId).catch(() => [] as string[])
          ]);

          // SAFE: Only update state if still mounted
          if (isMountedRef.current) {
              // SAFE: Ensure arrays, never undefined
              setPlaylists(Array.isArray(uPlaylists) ? uPlaylists : []);
              setLikedTrackIds(Array.isArray(uLikes) ? uLikes : []);
              setLikedAlbumIds(Array.isArray(uAlbumLikes) ? uAlbumLikes : []);
              setHistory(Array.isArray(uHistory) ? uHistory : []);
              setOwnedAlbumIds(Array.isArray(uCollection) ? uCollection : []);
          }
      } catch (e) { 
          console.warn("Library load issues detected:", e);
      }
  }, []); // No deps - stable callback

  // FIX: Safe profile refresh with validation
  const refreshProfile = useCallback(async () => {
      try {
          const profile = await authService.getProfile();
          
          // SAFE: Validate user data before setting
          if (profile != null && isValidUser(profile) && isMountedRef.current) {
              setUser(profile);
          }
      } catch (error) {
          console.warn('Failed to refresh profile:', error);
      }
  }, []);

  // FIX: Install prompt handler with cleanup
  useEffect(() => {
      const handler = (e: any) => {
          e.preventDefault();
          setInstallPrompt(e);
      };
      
      window.addEventListener('beforeinstallprompt', handler);
      
      // CLEANUP: Always remove listener
      return () => {
          window.removeEventListener('beforeinstallprompt', handler);
      };
  }, []);

  const handleInstallClick = useCallback(() => {
      if (!installPrompt) return;
      
      installPrompt.prompt();
      installPrompt.userChoice.then((choiceResult: any) => {
          if (choiceResult.outcome === 'accepted') {
              console.log('User accepted the PWA prompt');
          }
          setInstallPrompt(null);
      }).catch((error: any) => {
          console.error('Install prompt error:', error);
      });
  }, [installPrompt]);

  // FIX: Main auth check with comprehensive null safety and cleanup
  useEffect(() => {
      let cancelled = false;
      
      const checkAuth = async () => {
          try {
              const profile = await authService.getProfile();
              const params = new URLSearchParams(window.location.search);
              const code = params.get('c') || params.get('code');
              
              // SAFE: Validate profile before using
              if (!cancelled && profile != null && isValidUser(profile)) {
                  setUser(profile);
                  
                  // SAFE: Connect notifications with ref for cleanup
                  notificationConnectionRef.current = notificationService.connect();
                  
                  // SAFE: Load user data
                  await loadUserData(profile.id);
                  
                  // FIX: Batch all state updates in single transition
                  startTransition(() => {
                      if (code) {
                          setInitialRedeemCode(code);
                          setCurrentView('library');
                          try {
                              window.history.replaceState({}, document.title, window.location.pathname);
                          } catch (e) {
                              console.warn('Failed to update history:', e);
                          }
                      } else {
                          const pendingCode = localStorage.getItem('pending_redeem_code');
                          if (pendingCode) {
                              setInitialRedeemCode(pendingCode);
                              setCurrentView('library');
                              try {
                                  localStorage.removeItem('pending_redeem_code');
                              } catch (e) {
                                  console.warn('Failed to clear pending code:', e);
                              }
                          } else {
                              // View Persistence Logic with safe access
                              const lastView = localStorage.getItem('shellff_last_view') as ViewState;
                              const validLastView = lastView && isViewAllowed(lastView, profile.role) ? lastView : null;

                              if (window.location.hash === '#events') {
                                  setCurrentView('events');
                              } else if (window.location.hash === '#manager') {
                                  setCurrentView('manager_console');
                              } else {
                                  // Smart Routing with Persistence
                                  if (profile.role === 'manager') setCurrentView('manager_console');
                                  else if (validLastView) setCurrentView(validLastView);
                                  else if (profile.role === 'shop') setCurrentView('shop');
                                  else if (profile.role === 'creator') setCurrentView('upload');
                                  else setCurrentView('dashboard');
                              }
                          }
                      }
                  });

                  // Geo Check with safe null handling
                  try {
                      const geoRes = await fetch('https://ipapi.co/json/').catch(() => null);
                      
                      if (!cancelled && geoRes != null && geoRes.ok) {
                          const geoData = await geoRes.json().catch(() => null);
                          
                          if (geoData != null && geoData.country_code) {
                              const poolCheck = await apiClient.get<any>(
                                  `/admin/revenue/pool-check/${geoData.country_code}`
                              ).catch(() => ({ active: false }));
                              
                              // SAFE: Validate poolCheck response
                              if (poolCheck != null && poolCheck.active === true) {
                                  const wallet = await walletService.getBalance().catch(() => null);
                                  
                                  // SAFE: Use safe accessor for localBalances
                                  if (wallet != null && isValidWalletBalance(wallet)) {
                                      const localBalance = getLocalBalance(wallet, poolCheck.currency);
                                      
                                      // Check if currency wallet doesn't exist (all values are 0)
                                      if (localBalance.available === 0 && localBalance.locked === 0) {
                                          setDetectedPool({ 
                                              active: true, 
                                              currency: poolCheck.currency || '', 
                                              country: poolCheck.country || '',
                                              countryCode: geoData.country_code
                                          });
                                          setShowAddMarketModal(true);
                                      }
                                  }
                              }
                          }
                      }
                  } catch (error) {
                      console.warn("Market discovery check bypassed:", error);
                  }
              } else if (!cancelled) {
                  // No authenticated profile
                  if (code) {
                      try {
                          localStorage.setItem('pending_redeem_code', code);
                          window.history.replaceState({}, document.title, window.location.pathname);
                      } catch (e) {
                          console.warn('Failed to save pending code:', e);
                      }
                  }
                  startTransition(() => {
                      setCurrentView('login');
                  });
              }
          } catch (error) {
              console.error('Auth check failed:', error);
              if (!cancelled) {
                  startTransition(() => {
                      setCurrentView('login');
                  });
              }
          }
      };

      checkAuth();

      // CLEANUP: Cancel async operations and disconnect notifications
      return () => {
          cancelled = true;
          if (notificationConnectionRef.current) {
              try {
                  notificationService.disconnect();
                  notificationConnectionRef.current = null;
              } catch (e) {
                  console.warn('Failed to disconnect notifications:', e);
              }
          }
      };
  }, []); // Run once on mount

  // Helper to validate if a persisted view is still accessible
  const isViewAllowed = useCallback((view: ViewState, role: string): boolean => {
      if (view === 'manager_console' && role !== 'manager') return false;
      if (view === 'upload' && role !== 'creator') return false;
      if (view === 'shop' && role !== 'shop') return false;
      if (view === 'admin' && role !== 'admin') return false;
      return true;
  }, []);

  // FIX: View persistence with safe localStorage access
  useEffect(() => {
      if (user.isAuthenticated && currentView !== 'login' && currentView !== 'signup') {
          try {
              localStorage.setItem('shellff_last_view', currentView);
          } catch (e) {
              console.warn('Failed to persist view:', e);
          }
      }
  }, [currentView, user.isAuthenticated]);

  // FIX: Stream logging with proper null checks and cleanup
  useEffect(() => {
      let cancelled = false;
      
      const logStream = async () => {
          // SAFE: Check all required values exist
          if (currentTrack != null && 
              currentTrack.id != null && 
              isPlaying && 
              user.isAuthenticated &&
              !cancelled) {
              
              try {
                  await streamService.logStart(currentTrack);
                  
                  if (!cancelled && user.id) {
                      const updatedHistory = await libraryService.addToHistory(user.id, currentTrack);
                      if (!cancelled && Array.isArray(updatedHistory)) {
                          setHistory(updatedHistory);
                      }
                  }
              } catch (error) {
                  console.warn('Failed to log stream:', error);
              }
          }
      };

      logStream();

      // CLEANUP: Cancel async operations
      return () => {
          cancelled = true;
      };
  }, [currentTrack?.id, isPlaying, user.isAuthenticated, user.id]);

  // FIX: Track finish handler with safe null checks
  const handleTrackFinish = useCallback(async () => {
      if (currentTrack != null && currentTrack.duration != null) {
          try {
              await streamService.logEnd(currentTrack, currentTrack.duration);
          } catch (error) {
              console.warn('Failed to log track end:', error);
          }
          handleNextTrack();
      }
  }, [currentTrack]);

  // FIX: Provision local market with validation
  const handleProvisionLocalMarket = useCallback(async () => {
      if (detectedPool == null) return;
      
      setIsProvisioning(true);
      try {
          await apiClient.post('/users/setup-local-wallets', { 
              currency: detectedPool.currency,
              countryCode: detectedPool.countryCode
          });
          
          // FIX: Safe state update with validation
          setUser(prev => ({
              ...prev,
              preferredEconomy: detectedPool.currency,
              homeCountry: detectedPool.countryCode
          }));
          
          setShowAddMarketModal(false);
          alert(`Successfully added ${detectedPool.country} Market to your account!`);
      } catch (e) {
          console.error('Market provision failed:', e);
          alert("Failed to initialize local market. Please try again in Settings.");
      } finally {
          setIsProvisioning(false);
      }
  }, [detectedPool]);

  // FIX: Login handler with batched state updates
  const handleLogin = useCallback(async (u: User) => {
      // SAFE: Validate user object
      if (u == null || !isValidUser(u)) {
          console.error('Invalid user data provided to handleLogin');
          return;
      }
      
      // FIX: Batch all state updates
      startTransition(() => {
          setUser(u);
          
          const pendingCode = localStorage.getItem('pending_redeem_code');
          
          if (pendingCode) {
              setInitialRedeemCode(pendingCode);
              setCurrentView('library');
              try {
                  localStorage.removeItem('pending_redeem_code');
              } catch (e) {
                  console.warn('Failed to clear pending code:', e);
              }
          } else {
              // Priority: Manager -> Persisted View -> Default Role View
              const lastView = localStorage.getItem('shellff_last_view') as ViewState;
              const validLastView = lastView && isViewAllowed(lastView, u.role) ? lastView : null;

              if (u.role === 'manager') setCurrentView('manager_console');
              else if (validLastView) setCurrentView(validLastView);
              else if (u.role === 'shop') setCurrentView('shop');
              else if (u.role === 'creator') setCurrentView('upload');
              else setCurrentView('dashboard');
          }
      });
      
      // Connect notifications after state is set
      notificationConnectionRef.current = notificationService.connect();
      
      // Load user data
      await loadUserData(u.id);
  }, [isViewAllowed, loadUserData]);

  // FIX: Logout with comprehensive cleanup
  const handleLogout = useCallback(async () => {
      try {
          await apiClient.post('/auth/logout');
          
          // Cleanup notifications
          if (notificationConnectionRef.current) {
              try {
                  notificationService.disconnect();
                  notificationConnectionRef.current = null;
              } catch (e) {
                  console.warn('Failed to disconnect notifications:', e);
              }
          }
          
          // Clear localStorage
          try {
              localStorage.removeItem('shellff_last_view');
          } catch (e) {
              console.warn('Failed to clear localStorage:', e);
          }
          
          // FIX: Batch all state resets
          startTransition(() => {
              setUser(DEFAULT_USER);
              setCurrentView('login');
              setCurrentTrack(null);
              setOwnedAlbumIds([]);
              setPlaylists([]);
              setLikedTrackIds([]);
              setLikedAlbumIds([]);
              setHistory([]);
              setViewHistory([]);
              setTrackQueue([]);
              setOriginalQueue([]);
              setIsPlaying(false);
          });
          
          // Clear API cache
          apiClient.clearCache();
      } catch (error) {
          console.error('Logout failed:', error);
      }
  }, []);

  // FIX: Play track handler with safe queue handling
  const handlePlayTrack = useCallback((track: Track, queue?: Track[]) => {
      // SAFE: Validate track
      if (track == null || track.id == null) {
          console.warn('Invalid track provided to handlePlayTrack');
          return;
      }

      if (currentTrack?.id === track.id) {
          setIsPlaying(!isPlaying);
      } else {
          setCurrentTrack(track);
          
          if (Array.isArray(queue) && queue.length > 0) {
              setOriginalQueue(queue);
              
              if (playerState.isShuffled) {
                  const shuffled = playerService.shuffleQueue(queue, track.id);
                  setTrackQueue(Array.isArray(shuffled) ? shuffled : queue);
              } else {
                  setTrackQueue(queue);
              }
          }
          
          setIsPlaying(true);
      }
  }, [currentTrack?.id, isPlaying, playerState.isShuffled]);

  // FIX: Next track handler with safe queue access
  const handleNextTrack = useCallback(() => {
      // SAFE: Check current track and queue exist
      if (currentTrack == null || !Array.isArray(trackQueue) || trackQueue.length === 0) {
          setIsPlaying(false);
          return;
      }

      try {
          const next = playerService.getNextTrack(currentTrack, trackQueue, playerState.repeatMode);
          
          if (next != null && next.id != null) {
              setCurrentTrack(next);
          } else {
              setIsPlaying(false);
          }
      } catch (error) {
          console.error('Failed to get next track:', error);
          setIsPlaying(false);
      }
  }, [currentTrack, trackQueue, playerState.repeatMode]);

  // FIX: Previous track handler with safe queue access
  const handlePrevTrack = useCallback(() => {
      // SAFE: Check current track and queue exist
      if (currentTrack == null || !Array.isArray(trackQueue) || trackQueue.length === 0) {
          return;
      }

      try {
          const prev = playerService.getPrevTrack(currentTrack, trackQueue);
          
          if (prev != null && prev.id != null) {
              setCurrentTrack(prev);
          }
      } catch (error) {
          console.error('Failed to get previous track:', error);
      }
  }, [currentTrack, trackQueue]);

  const handleToggleShuffle = useCallback(() => {
      const newShuffle = !playerState.isShuffled;
      setPlayerState(p => ({ ...p, isShuffled: newShuffle }));
      
      if (newShuffle && Array.isArray(trackQueue) && trackQueue.length > 0) {
          const shuffled = playerService.shuffleQueue(originalQueue, currentTrack?.id);
          setTrackQueue(Array.isArray(shuffled) ? shuffled : trackQueue);
      } else if (!newShuffle && Array.isArray(originalQueue)) {
          setTrackQueue(originalQueue);
      }
  }, [playerState.isShuffled, trackQueue, originalQueue, currentTrack?.id]);

  const handleToggleRepeat = useCallback(() => {
      setPlayerState(p => ({
          ...p,
          repeatMode: p.repeatMode === 'off' ? 'all' : p.repeatMode === 'all' ? 'one' : 'off'
      }));
  }, []);

  const handleViewAlbum = useCallback((album: Album) => {
      if (album != null) {
          setSelectedAlbum(album);
          handleNavigate('album_detail');
      }
  }, []);

  const handleViewArtist = useCallback((artist: Artist) => {
      if (artist != null) {
          setSelectedArtist(artist);
          handleNavigate('artist_detail');
      }
  }, []);

  const handleViewArtistById = useCallback((artistId: string) => {
      if (artistId == null) return;
      
      const artist = MOCK_ARTISTS.find(a => a.id === artistId);
      if (artist != null) {
          handleViewArtist(artist);
      }
  }, []);

  // FIX: Purchase handler with proper error feedback
  const handlePurchase = useCallback(async (album: Album): Promise<boolean> => {
      if (album == null || album.id == null) {
          console.error('Invalid album provided to handlePurchase');
          return false;
      }

      try {
          const res: any = await apiClient.post(`/content/purchase/${album.id}`, {});
          
          const message = res?.message || `Purchased ${album.title}!`;
          alert(message);
          
          // Reload user data
          await loadUserData(user.id);
          
          // Refresh profile
          await refreshProfile();
          
          return true;
      } catch (e: any) {
          console.error("Purchase failed:", e);
          
          // FIX: Provide user feedback instead of silent failure
          const errorMessage = e?.message || 'Purchase failed. Please try again.';
          alert(errorMessage);
          
          return false;
      }
  }, [user.id, loadUserData, refreshProfile]);

  const handleUpdateUser = useCallback((updatedUser: User) => {
      if (updatedUser != null && isValidUser(updatedUser)) {
          setUser(updatedUser);
      }
  }, []);

  const handleCreatePlaylist = useCallback(async (p: Playlist) => {
      if (p == null || user.id == null) return;
      
      try {
          const updated = await libraryService.createPlaylist(user.id, p);
          if (Array.isArray(updated)) {
              setPlaylists(updated);
          }
      } catch (error) {
          console.error('Failed to create playlist:', error);
      }
  }, [user.id]);

  const handleDeletePlaylist = useCallback(async (id: string) => {
      if (id == null || user.id == null) return;
      
      try {
          const updated = await libraryService.deletePlaylist(user.id, id);
          if (Array.isArray(updated)) {
              setPlaylists(updated);
          }
      } catch (error) {
          console.error('Failed to delete playlist:', error);
      }
  }, [user.id]);

  const handleToggleLike = useCallback(async (trackId: string) => {
      if (trackId == null || user.id == null) return;
      
      try {
          const updated = await libraryService.toggleLike(user.id, trackId, 'TRACK');
          if (Array.isArray(updated)) {
              setLikedTrackIds(updated);
          }
      } catch (error) {
          console.error('Failed to toggle track like:', error);
      }
  }, [user.id]);

  const handleToggleAlbumLike = useCallback(async (albumId: string) => {
      if (albumId == null || user.id == null) return;
      
      try {
          const updated = await libraryService.toggleLike(user.id, albumId, 'ALBUM');
          if (Array.isArray(updated)) {
              setLikedAlbumIds(updated);
          }
      } catch (error) {
          console.error('Failed to toggle album like:', error);
      }
  }, [user.id]);

  const handleAddToPlaylist = useCallback(async (pid: string, tid: string) => {
      if (pid == null || tid == null || user.id == null) return;
      
      try {
          const updated = await libraryService.addTrackToPlaylist(user.id, pid, tid);
          if (Array.isArray(updated)) {
              setPlaylists(updated);
          }
      } catch (error) {
          console.error('Failed to add track to playlist:', error);
      }
  }, [user.id]);

  const handleNavigate = useCallback((view: ViewState, params?: any) => {
      // Save scroll position for feed
      if (currentView === 'feed') {
          const mainEl = document.getElementById('main-content');
          if (mainEl != null) {
              try {
                  uiService.saveScrollPosition('feed', mainEl.scrollTop);
              } catch (e) {
                  console.warn('Failed to save scroll position:', e);
              }
          }
      }

      // FIX: Batch navigation state updates
      startTransition(() => {
          setViewHistory(prev => [...prev, { view: currentView, params: viewParams }]); 
          setCurrentView(view);
          setViewParams(params || {}); 
      });
  }, [currentView, viewParams]);

  const handleBack = useCallback(() => {
      startTransition(() => {
          if (Array.isArray(viewHistory) && viewHistory.length > 0) {
              const prev = viewHistory[viewHistory.length - 1];
              setViewHistory(prevHist => prevHist.slice(0, -1)); 
              setCurrentView(prev?.view || 'dashboard');
              setViewParams(prev?.params || {});
          } else {
              setCurrentView('dashboard'); 
              setViewParams({});
          }
      });
  }, [viewHistory]);
  
  // Unified Context Switcher Logic
  const handleContextSwitch = useCallback((targetRole: 'listener' | 'creator' | 'shop') => {
      // Validate capability
      if (!Array.isArray(user.availableRoles) || !user.availableRoles.includes(targetRole)) {
          console.warn('User does not have access to role:', targetRole);
          return;
      }

      const updatedUser = { ...user, role: targetRole };
      setUser(updatedUser);
      
      startTransition(() => {
          if (targetRole === 'creator') setCurrentView('upload');
          else if (targetRole === 'shop') setCurrentView('shop');
          else setCurrentView('dashboard');
      });

      setToastNotification({
          id: `switch-${Date.now()}`,
          type: 'info',
          title: 'Context Switched',
          message: `Switched to ${targetRole.charAt(0).toUpperCase() + targetRole.slice(1)} Mode.`,
          timestamp: 'Just now',
          read: true
      });
  }, [user]);

  const handleUpgradeToCreator = useCallback(async () => {
      setShowOnboarding(true);
  }, []);

  const handleStudioActivated = useCallback(async (data: { artistName: string, avatar: File | null, focus: string, genre: string, handle?: string }) => {
      if (data == null || user.id == null) return;

      try {
          const res = await authService.upgradeToCreator(user.id, data.artistName, data.handle);
          
          if (res != null) {
              const updatedUser: User = { 
                  ...user, 
                  sci: res.sci, 
                  availableRoles: Array.isArray(res.updatedRoles) ? res.updatedRoles : user.availableRoles,
                  handle: res.handle,
                  role: 'creator' as any
              };
              
              setUser(updatedUser);
              setShowOnboarding(false);
              
              startTransition(() => setCurrentView('upload'));
              
              setToastNotification({
                  id: `upgrade-${Date.now()}`,
                  type: 'success',
                  title: 'Creator Studio Unlocked',
                  message: `Welcome, Creator! Your SCI is ${res.sci}.`,
                  timestamp: 'Now',
                  read: false
              });
          }
      } catch (error) {
          console.error('Failed to upgrade to creator:', error);
          alert('Failed to activate creator studio. Please try again.');
      }
  }, [user]);

  const handleOpenShare = useCallback((item: Track | Album) => {
      if (item != null) {
          setComposerAttachment(item);
          setShowGlobalComposer(true);
      }
  }, []);

  const handleGlobalPost = useCallback(async (content: string, attachment?: Track | Album) => {
      console.log("Posting:", content, attachment);
      alert("Posted to your feed!");
  }, []);

  // FIX: Cleanup on unmount
  useEffect(() => {
      return () => {
          isMountedRef.current = false;
          
          // Cleanup notification service
          if (notificationConnectionRef.current) {
              try {
                  notificationService.disconnect();
              } catch (e) {
                  console.warn('Failed to disconnect notifications on unmount:', e);
              }
          }
      };
  }, []);

  const renderView = () => {
      // FIX: Safe feature flag checks
      const eventsEnabled = featureFlags?.events === true;
      const marketEnabled = featureFlags?.market === true;
      const feedEnabled = featureFlags?.feed === true;

      if (currentView === 'live_stage' && viewParams?.eventId) {
          if (!eventsEnabled) {
              return <Suspense fallback={<ViewLoading />}><Dashboard onPlay={handlePlayTrack} onViewAlbum={handleViewAlbum} currentTrack={currentTrack} isPlaying={isPlaying} onNavigate={handleNavigate} user={user} /></Suspense>;
          }
          return (
              <Suspense fallback={<ViewLoading />}>
                  <LiveStage eventId={viewParams.eventId} onClose={handleBack} user={user} />
              </Suspense>
          );
      }

      switch(currentView) {
          case 'login': return <Suspense fallback={<ViewLoading />}><Login onLogin={handleLogin} onNavigateSignup={() => startTransition(() => setCurrentView('signup'))} /></Suspense>;
          case 'signup': return <Suspense fallback={<ViewLoading />}><Signup onSignup={handleLogin} onNavigateLogin={() => startTransition(() => setCurrentView('login'))} /></Suspense>;
          case 'dashboard': return <Suspense fallback={<ViewLoading />}><Dashboard onPlay={handlePlayTrack} onViewAlbum={handleViewAlbum} currentTrack={currentTrack} isPlaying={isPlaying} onNavigate={handleNavigate} user={user} /></Suspense>;
          case 'wallet': return <Suspense fallback={<ViewLoading />}><Wallet user={user} /></Suspense>;
          case 'upload': return <Suspense fallback={<ViewLoading />}><Upload /></Suspense>;
          case 'ad_manager': return <Suspense fallback={<ViewLoading />}><AdManager /></Suspense>;
          case 'shop': return <Suspense fallback={<ViewLoading />}><Shop user={user} /></Suspense>;
          
          case 'events': return eventsEnabled ? (
              <Suspense fallback={<ViewLoading />}><Events onNavigate={handleNavigate} user={user} /></Suspense>
          ) : <Suspense fallback={<ViewLoading />}><Dashboard onPlay={handlePlayTrack} onViewAlbum={handleViewAlbum} currentTrack={currentTrack} isPlaying={isPlaying} onNavigate={handleNavigate} user={user} /></Suspense>;
          
          case 'market': return marketEnabled ? (
              <Suspense fallback={<ViewLoading />}><Market user={user} onRefreshUser={refreshProfile} /></Suspense>
          ) : <Suspense fallback={<ViewLoading />}><Dashboard onPlay={handlePlayTrack} onViewAlbum={handleViewAlbum} currentTrack={currentTrack} isPlaying={isPlaying} onNavigate={handleNavigate} user={user} /></Suspense>;
          
          case 'discover': return <Suspense fallback={<ViewLoading />}><Discover onPlay={handlePlayTrack} onViewAlbum={handleViewAlbum} onViewArtist={handleViewArtist} currentTrack={currentTrack} isPlaying={isPlaying} initialType={viewParams.initialType} onNavigate={handleNavigate} /></Suspense>;
          
          case 'feed': return feedEnabled ? (
              <Suspense fallback={<ViewLoading />}>
                  <Feed 
                      onPlay={handlePlayTrack} 
                      onViewAlbum={handleViewAlbum} 
                      onNavigate={handleNavigate}
                      currentTrack={currentTrack}
                      isPlaying={isPlaying}
                      likedTrackIds={likedTrackIds}
                      onToggleLike={handleToggleLike}
                      user={user}
                  />
              </Suspense>
          ) : <Suspense fallback={<ViewLoading />}><Dashboard onPlay={handlePlayTrack} onViewAlbum={handleViewAlbum} currentTrack={currentTrack} isPlaying={isPlaying} onNavigate={handleNavigate} user={user} /></Suspense>;
          
          case 'post_detail': return feedEnabled ? (
              <Suspense fallback={<ViewLoading />}>
                  <PostDetail 
                      params={viewParams}
                      onBack={handleBack}
                      onNavigate={handleNavigate}
                      onPlay={handlePlayTrack}
                      onViewAlbum={handleViewAlbum}
                      onToggleLike={handleToggleLike}
                      likedTrackIds={likedTrackIds}
                      user={user}
                      isPlaying={isPlaying}
                      currentTrack={currentTrack}
                  />
              </Suspense>
          ) : <Suspense fallback={<ViewLoading />}><Dashboard onPlay={handlePlayTrack} onViewAlbum={handleViewAlbum} currentTrack={currentTrack} isPlaying={isPlaying} onNavigate={handleNavigate} user={user} /></Suspense>;
          
          case 'profile': return (
              <Suspense fallback={<ViewLoading />}>
                  <Profile 
                      userId={viewParams.id} 
                      handle={viewParams.handle}
                      onBack={handleBack} 
                      onPlay={handlePlayTrack}
                      onViewAlbum={handleViewAlbum}
                      currentTrackId={currentTrack?.id}
                      isPlaying={isPlaying}
                  />
              </Suspense>
          );
          
          case 'portfolio': return marketEnabled ? (
              <Suspense fallback={<ViewLoading />}><Portfolio /></Suspense>
          ) : <Suspense fallback={<ViewLoading />}><Dashboard onPlay={handlePlayTrack} onViewAlbum={handleViewAlbum} currentTrack={currentTrack} isPlaying={isPlaying} onNavigate={handleNavigate} user={user} /></Suspense>;
          
          case 'manager_console': return <Suspense fallback={<ViewLoading />}><ManagerConsole /></Suspense>;
          case 'section_detail': return <Suspense fallback={<ViewLoading />}><SectionDetail params={viewParams} onBack={handleBack} onPlay={handlePlayTrack} onViewAlbum={handleViewAlbum} currentTrack={currentTrack} isPlaying={isPlaying} onViewArtist={handleViewArtistById} /></Suspense>;
          case 'library': return (
              <Suspense fallback={<ViewLoading />}>
                  <Library 
                      onViewAlbum={handleViewAlbum}
                      ownedAlbumIds={ownedAlbumIds}
                      onRefreshData={() => loadUserData(user.id)}
                      onPlay={handlePlayTrack}
                      playlists={playlists}
                      onCreatePlaylist={handleCreatePlaylist}
                      onDeletePlaylist={handleDeletePlaylist}
                      history={history}
                      likedTrackIds={likedTrackIds}
                      onToggleLike={handleToggleLike}
                      onAddToPlaylist={handleAddToPlaylist}
                      isOnline={true}
                      currentTrack={currentTrack} 
                      isPlaying={isPlaying}
                      likedAlbumIds={likedAlbumIds}
                      initialRedeemCode={initialRedeemCode}
                      onClearInitialCode={() => setInitialRedeemCode('')}
                      onViewArtist={handleViewArtistById}
                  />
              </Suspense>
          );
          case 'album_detail': return selectedAlbum ? (
              <Suspense fallback={<ViewLoading />}>
                  <AlbumDetail 
                      album={selectedAlbum} 
                      isOwned={ownedAlbumIds.includes(selectedAlbum.id)}
                      onPurchase={handlePurchase}
                      onPlay={handlePlayTrack}
                      onBack={handleBack}
                      likedTrackIds={likedTrackIds}
                      onToggleLike={handleToggleLike}
                      likedAlbumIds={likedAlbumIds}
                      onToggleAlbumLike={handleToggleAlbumLike}
                      currentTrackId={currentTrack?.id}
                      isPlaying={isPlaying}
                      onViewArtist={handleViewArtistById}
                  />
              </Suspense>
          ) : <Suspense fallback={<ViewLoading />}><Dashboard onPlay={handlePlayTrack} onViewAlbum={handleViewAlbum} currentTrack={currentTrack} isPlaying={isPlaying} onNavigate={handleNavigate} user={user} /></Suspense>;
          case 'artist_detail': return selectedArtist ? (
              <Suspense fallback={<ViewLoading />}>
                  <ArtistDetail
                      artist={selectedArtist}
                      onPlay={handlePlayTrack}
                      onViewAlbum={handleViewAlbum}
                      onBack={handleBack}
                      currentTrackId={currentTrack?.id}
                      isPlaying={isPlaying}
                  />
              </Suspense>
          ) : <Suspense fallback={<ViewLoading />}><Discover onPlay={handlePlayTrack} onViewAlbum={handleViewAlbum} onViewArtist={handleViewArtist} currentTrack={currentTrack} isPlaying={isPlaying} initialType={viewParams.initialType} onNavigate={handleNavigate} /></Suspense>;
          case 'settings': return <Suspense fallback={<ViewLoading />}><Settings user={user} onUpdateUser={handleUpdateUser} onLogout={handleLogout} onUpgradeToCreator={handleUpgradeToCreator} onNavigate={handleNavigate} /></Suspense>;
          case 'admin': return <Suspense fallback={<ViewLoading />}><Admin /></Suspense>;
          default: return <Suspense fallback={<ViewLoading />}><Dashboard onPlay={handlePlayTrack} onViewAlbum={handleViewAlbum} currentTrack={currentTrack} isPlaying={isPlaying} onNavigate={handleNavigate} user={user} /></Suspense>;
      }
  };

  if (currentView === 'login' || currentView === 'signup') {
      return <Suspense fallback={<ViewLoading />}>{renderView()}</Suspense>;
  }
  
  if (currentView === 'live_stage') {
      return renderView();
  }

  return (
      <Layout 
          currentView={currentView} 
          onNavigate={(view) => { 
              startTransition(() => { 
                  setViewHistory([]); 
                  setCurrentView(view); 
              }); 
          }} 
          user={user} 
          onLogout={handleLogout}
          installPrompt={installPrompt}
          onInstall={handleInstallClick}
          featureFlags={featureFlags}
          onSwitchContext={handleContextSwitch} 
          onUpgradeToCreator={handleUpgradeToCreator}
      >
          {renderView()}
          <div className="h-32 md:h-24"></div> 
          <Player 
              currentTrack={currentTrack}
              trackQueue={trackQueue}
              onTrackFinish={handleTrackFinish}
              onNext={handleNextTrack}
              onPrev={handlePrevTrack} 
              onPlayQueueTrack={setCurrentTrack}
              repeatMode={playerState.repeatMode}
              toggleRepeat={handleToggleRepeat}
              isShuffled={playerState.isShuffled}
              toggleShuffle={handleToggleShuffle}
              volume={playerState.volume}
              onVolumeChange={(v) => setPlayerState(p => ({...p, volume: v}))}
              isMuted={playerState.isMuted}
              onToggleMute={() => setPlayerState(p => ({...p, isMuted: !p.isMuted}))}
              isLiked={currentTrack ? likedTrackIds.includes(currentTrack.id) : false}
              onToggleLike={() => currentTrack && handleToggleLike(currentTrack.id)}
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying(!isPlaying)}
              user={user}
              onShare={handleOpenShare}
          />

          <ComposerModal 
              isOpen={showGlobalComposer} 
              onClose={() => setShowGlobalComposer(false)} 
              onPost={handleGlobalPost} 
              initialAttachment={composerAttachment}
              currentUser={user}
          />

          {toastNotification && (
              <Toast 
                  notification={toastNotification} 
                  onClose={() => setToastNotification(null)}
              />
          )}
          
          <CreatorOnboardingModal 
              isOpen={showOnboarding}
              onClose={() => setShowOnboarding(false)}
              onComplete={handleStudioActivated}
              currentUser={user}
          />

          <Modal isOpen={showAddMarketModal} onClose={() => setShowAddMarketModal(false)} title={`New Local Market Available! 🇳🇬`}>
              <div className="space-y-6 text-center">
                  <div className="mx-auto w-16 h-16 bg-shellff-teal/20 text-shellff-teal rounded-full flex items-center justify-center border border-shellff-teal/50 mb-4">
                      <Globe size={32} />
                  </div>
                  <div>
                      <h3 className="text-xl font-bold text-white">Welcome to {detectedPool?.country || 'your region'}!</h3>
                      <p className="text-sm text-shellff-neutral mt-2">
                          We detected you are in a supported Local Market. Would you like to add local currency wallets to your account?
                      </p>
                  </div>
                  <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray text-left space-y-3">
                      <div className="flex items-center gap-3">
                          <Check size={16} className="text-shellff-teal" />
                          <span className="text-xs text-white">Add Local {detectedPool?.currency || 'Currency'} Wallets</span>
                      </div>
                  </div>
                  <div className="flex flex-col gap-3">
                      <Button onClick={handleProvisionLocalMarket} isLoading={isProvisioning} className="w-full">
                          Add Local Market
                      </Button>
                      <button 
                          onClick={() => setShowAddMarketModal(false)} 
                          className="text-xs text-shellff-neutral hover:text-white underline"
                      >
                          Maybe Later
                      </button>
                  </div>
              </div>
          </Modal>
          <PWAUpdatePrompt />
          <OfflineIndicator />
      </Layout>
  );
};

export default App;
