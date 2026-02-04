
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, Maximize2, Repeat, Shuffle, Type, ChevronDown, Shield, TrendingUp, MessageSquare, Radio, Share2, Zap, Heart } from 'lucide-react';
import { Track, RepeatMode, User, PromotionConfig, PatronConfig, PartySession, Reaction, AdDecision, AntiFraudConfig } from '../types';
import { getOfflineAudioUrl } from '../services/downloadService';
import { adService } from '../services/adService';
import { adminService } from '../services/adminService';
import { localContentService } from '../services/localContentService'; 
import { notificationService } from '../services/notificationService';
import { streamService } from '../services/streamService';
import { playerService } from '../services/playerService';
import { LyricsView } from './LyricsView';
import { ReactionOverlay } from './ReactionOverlay';
import Hls from 'hls.js';
import { Button } from './Button'; 
import { CommentSection } from './CommentSection';
import { ImaPlayer } from './ImaPlayer';
import { StepUpModal } from './StepUpModal';

interface PlayerProps {
  currentTrack: Track | null;
  trackQueue: Track[];
  onTrackFinish?: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  onPlayQueueTrack: (track: Track) => void;
  repeatMode: RepeatMode;
  toggleRepeat: () => void;
  isShuffled: boolean;
  toggleShuffle: () => void;
  isLiked?: boolean;
  onToggleLike?: () => void;
  volume: number;
  onVolumeChange: (volume: number) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  user: User;
  onShare?: (track: Track) => void; 
}

export const Player: React.FC<PlayerProps> = ({ 
  currentTrack, trackQueue, onTrackFinish, onNext, onPrev, onPlayQueueTrack,
  repeatMode, toggleRepeat, isShuffled, toggleShuffle, isLiked, onToggleLike,
  volume, onVolumeChange, isMuted, onToggleMute, isPlaying, onTogglePlay, user, onShare
}) => {
  const [progress, setProgress] = useState(0); 
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [shieldCountdown, setShieldCountdown] = useState<string | null>(null);
  
  const [partySession, setPartySession] = useState<PartySession | null>(null);
  const [isPartyHost, setIsPartyHost] = useState(false);
  const [showPartyMenu, setShowPartyMenu] = useState(false);
  const [reactions, setReactions] = useState<Reaction[]>([]);

  const [showVolitionOffer, setShowVolitionOffer] = useState(false);
  
  const isDraggingSeek = useRef(false);
  const rafRef = useRef<number | null>(null);
  const deviceId = useRef<string>(localStorage.getItem('shellff_device_id') || Math.random().toString(36).substr(2, 9));
  const entropyRef = useRef({ lastJitter: 0, seekCount: 0, pauseCount: 0, lastTick: Date.now() });

  const [activeAd, setActiveAd] = useState<AdDecision | null>(null);
  const [songsSinceAd, setSongsSinceAd] = useState(0);
  const [songsSincePromo, setSongsSincePromo] = useState(0);
  const [promoConfig, setPromoConfig] = useState<PromotionConfig | null>(null);
  const [patronConfig, setPatronConfig] = useState<PatronConfig | null>(null);
  
  // Phase 2: Proof of Life
  const [antiFraudConfig, setAntiFraudConfig] = useState<AntiFraudConfig>({ entropyThreshold: 0.8, proofIntervalMinutes: 60 } as any);
  const [lastInteractionTime, setLastInteractionTime] = useState(Date.now());
  const [showProofOfLife, setShowProofOfLife] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const ytPlayerRef = useRef<any>(null); 
  const blobUrlRef = useRef<string | null>(null);

  // Resume State Check
  useEffect(() => {
      if (currentTrack) {
          const saved = playerService.getProgress(currentTrack.id);
          if (saved && saved.currentTime > 0) {
              // We don't auto-seek to prevent jarring experience, 
              // but we could set initial time if just loaded.
              // For now, this is just recording, seeking happens on user action in Dashboard
          }
      }
  }, [currentTrack?.id]);

  // Persist Progress Interval
  useEffect(() => {
      if (!isPlaying || !currentTrack || !duration) return;
      const saveInterval = setInterval(() => {
          playerService.saveProgress(currentTrack.id, currentTime, duration);
      }, 5000); // Save every 5s
      return () => clearInterval(saveInterval);
  }, [isPlaying, currentTrack?.id, currentTime, duration]);

  const source = activeAd ? (activeAd.format === 'VIDEO' ? 'youtube' : 'native') : (currentTrack?.source || 'native');
  const isNative = source === 'native' || source === 'local_device'; 
  const isYouTube = source === 'youtube';
  const isSoundCloud = source === 'soundcloud';
  const isImaAd = activeAd?.type === 'GOOGLE_IMA';

  // Strict Earning Check: Only if authenticated AND NOT a creator
  const isMiningActive = currentTrack?.source === 'native' && 
                         !activeAd && 
                         user.isAuthenticated && 
                         !user.availableRoles.includes('creator');
  
  useEffect(() => {
    adminService.getPromotionConfig().then(setPromoConfig);
    adminService.getPatronConfig().then(setPatronConfig).catch(() => {});
    adminService.getSystemConfig().then(c => {
         if (c.antiFraudConfig) setAntiFraudConfig(c.antiFraudConfig);
    });
  }, []);

  // Interaction reset
  useEffect(() => {
      const resetTimer = () => setLastInteractionTime(Date.now());
      window.addEventListener('click', resetTimer);
      window.addEventListener('keydown', resetTimer);
      return () => {
          window.removeEventListener('click', resetTimer);
          window.removeEventListener('keydown', resetTimer);
      };
  }, []);

  // Proof of Life Checker
  useEffect(() => {
      if (!isPlaying || !isMiningActive) return;
      
      const interval = setInterval(() => {
          const limit = (antiFraudConfig.proofIntervalMinutes || 60) * 60 * 1000;
          if (Date.now() - lastInteractionTime > limit) {
              onTogglePlay(); // Pause playback
              setShowProofOfLife(true);
          }
      }, 60000); // Check every minute
      
      return () => clearInterval(interval);
  }, [isPlaying, isMiningActive, lastInteractionTime, antiFraudConfig.proofIntervalMinutes]);

  useEffect(() => {
      const unsubscribe = notificationService.onReactionReceived((reaction) => {
          if (reaction.trackId === currentTrack?.id) {
              setReactions(prev => [...prev, reaction]);
              setTimeout(() => {
                  setReactions(prev => prev.filter(r => r.id !== reaction.id));
              }, 4000);
          }
      });
      return unsubscribe;
  }, [currentTrack?.id]);

  useEffect(() => {
      if (currentTrack) {
          streamService.getReactions(currentTrack.id).then(setReactions);
      }
  }, [currentTrack?.id]);

  useEffect(() => {
      const unsubscribe = notificationService.onPartySync((state) => {
          if (partySession && !isPartyHost) {
              if (state.trackId !== currentTrack?.id) {
                  const track = trackQueue.find(t => t.id === state.trackId);
                  if (track) onPlayQueueTrack(track);
              }
              
              if (Math.abs(currentTime - state.timestamp) > 2) {
                 if (audioRef.current) audioRef.current.currentTime = state.timestamp;
                 if (ytPlayerRef.current) ytPlayerRef.current.seekTo(state.timestamp, true);
                 setCurrentTime(state.timestamp);
              }

              if (state.isPlaying !== isPlaying) {
                  onTogglePlay();
              }
          }
      });
      return unsubscribe;
  }, [partySession, isPartyHost, currentTrack, currentTime, isPlaying]);

  const activeMultipliers = useMemo(() => {
    if (!user.inventory) return [];
    return user.inventory.filter(i => 
        i.isActivated && 
        i.multiplier && 
        i.multiplier > 1 &&
        (!i.expiresAt || new Date(i.expiresAt).getTime() > Date.now())
    );
  }, [user.inventory, currentTime]);

  const totalMultiplier = useMemo(() => {
      if (activeMultipliers.length === 0) return 1;
      return Math.max(...activeMultipliers.map(m => m.multiplier || 1));
  }, [activeMultipliers]);

  const isShieldActive = useMemo(() => {
    if (user.patronage?.tempPassExpiresAt && new Date(user.patronage.tempPassExpiresAt).getTime() > Date.now()) return true;
    if (user.patronage?.adShieldExpiresAt && new Date(user.patronage.adShieldExpiresAt).getTime() > Date.now()) return true;
    return false;
  }, [user.patronage?.adShieldExpiresAt, user.patronage?.tempPassExpiresAt, currentTime]);

  useEffect(() => {
      const tempPass = user.patronage?.tempPassExpiresAt ? new Date(user.patronage.tempPassExpiresAt).getTime() : 0;
      const shield = user.patronage?.adShieldExpiresAt ? new Date(user.patronage.adShieldExpiresAt).getTime() : 0;
      const expiry = Math.max(tempPass, shield);

      if (expiry <= Date.now()) {
          setShieldCountdown(null);
          return;
      }

      const interval = setInterval(() => {
          const diff = expiry - Date.now();
          if (diff <= 0) {
              setShieldCountdown(null);
              clearInterval(interval);
          } else {
              const h = Math.floor(diff / (1000 * 60 * 60));
              const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
              const s = Math.floor((diff % (1000 * 60)) / 1000);
              setShieldCountdown(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
          }
      }, 1000);
      return () => clearInterval(interval);
  }, [user.patronage?.adShieldExpiresAt, user.patronage?.tempPassExpiresAt]);

  useEffect(() => {
      localStorage.setItem('shellff_device_id', deviceId.current);
  }, []);

  useEffect(() => {
    if (!isYouTube || !ytPlayerRef.current) return;
    const targetId = isExpanded ? 'yt-player-target-expanded' : 'yt-player-target';
    const target = document.getElementById(targetId);
    const host = document.getElementById('yt-player-host');
    if (target && host) { target.appendChild(host); }
  }, [isExpanded, isYouTube]);

  useEffect(() => {
    // Suspend Native/YouTube playback if IMA Ad is active
    if (isImaAd) {
        if (audioRef.current) audioRef.current.pause();
        if (ytPlayerRef.current?.pauseVideo) ytPlayerRef.current.pauseVideo();
        return;
    }

    const syncPlayback = async () => {
        if (isNative && audioRef.current) {
            try { if (isPlaying) await audioRef.current.play(); else audioRef.current.pause(); } catch (e) {}
        } else if (isYouTube && ytPlayerRef.current?.getPlayerState) {
            try { if (isPlaying) ytPlayerRef.current.playVideo(); else ytPlayerRef.current.pauseVideo(); } catch (e) {}
        }
    };
    syncPlayback();
  }, [isPlaying, isNative, isYouTube, isImaAd]);

  useEffect(() => {
    if (isPlaying && !isDraggingSeek.current && !isImaAd) {
        const update = () => {
            let t = 0;
            if (audioRef.current && isNative) {
                t = audioRef.current.currentTime;
                const d = audioRef.current.duration;
                setCurrentTime(t);
                if (d && !isNaN(d)) setProgress((t / d) * 100);
            } else if (isYouTube && ytPlayerRef.current?.getCurrentTime) {
                t = ytPlayerRef.current.getCurrentTime();
                const d = ytPlayerRef.current.getDuration();
                setCurrentTime(t);
                if (d && !isNaN(d)) setProgress((t / d) * 100);
            }
            
            if (isPartyHost && partySession && Math.floor(t) % 5 === 0) { 
                streamService.syncParty(partySession.id, { timestamp: t, isPlaying, trackId: currentTrack?.id || '' });
            }
            
            rafRef.current = requestAnimationFrame(update);
        };
        rafRef.current = requestAnimationFrame(update);
    } else if (rafRef.current) { cancelAnimationFrame(rafRef.current); }
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [isPlaying, isNative, isYouTube, isPartyHost, partySession, isImaAd]);

  useEffect(() => {
      if (!isPartyHost || !partySession || !isPlaying) return;
      const interval = setInterval(() => {
          streamService.syncParty(partySession.id, { timestamp: currentTime, isPlaying, trackId: currentTrack?.id || '' });
      }, 4000);
      return () => clearInterval(interval);
  }, [isPartyHost, partySession, isPlaying, currentTime, currentTrack?.id]);


  useEffect(() => {
      if (!isPlaying || !currentTrack || activeAd || !user.isAuthenticated) return;
      const heartbeatInterval = setInterval(async () => {
          const now = Date.now();
          const jitter = Math.abs((now - entropyRef.current.lastTick) - 10000) / 10000;
          entropyRef.current.lastTick = now;
          const signal = {
              trackId: currentTrack.id,
              deviceId: deviceId.current,
              entropy: { jitter, seekCount: entropyRef.current.seekCount, pauseCount: entropyRef.current.pauseCount, volumeLevel: volume }
          };
          try {
              const res = await streamService.sendHeartbeat(signal);
              if (res.status === 'denied') {
                  onTogglePlay();
                  if (res.reason === 'active_on_another_device') alert("Session active elsewhere.");
                  if (res.reason === 'STEP_UP_REQUIRED') alert("Security check required. Please reload or re-login.");
              }
          } catch (e) {}
          entropyRef.current.seekCount = 0;
          entropyRef.current.pauseCount = 0;
      }, 10000); 
      return () => clearInterval(heartbeatInterval);
  }, [isPlaying, currentTrack?.id, user.isAuthenticated, activeAd, volume]);

  const cleanupMedia = () => {
    if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }
    if (blobUrlRef.current) { URL.revokeObjectURL(blobUrlRef.current); blobUrlRef.current = null; }
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.src = ""; audioRef.current.load(); }
  };

  useEffect(() => {
    // Only load native/youtube tracks if NOT using IMA
    if (isImaAd) {
        setIsExpanded(true); // Force expand for video ad
        return;
    }

    const loadTrack = async () => {
        cleanupMedia();
        setProgress(0);
        setCurrentTime(0);
        const trackToLoad = activeAd ? { id: 'ad', audioUrl: activeAd.assetUrl, externalId: activeAd.assetUrl, duration: 30, source: activeAd.format === 'VIDEO' ? 'youtube' : 'native' } : currentTrack;
        if (!trackToLoad) return;
        if (trackToLoad.source === 'native' || trackToLoad.source === 'local_device') await initializeNative(trackToLoad);
        else if (trackToLoad.source === 'youtube') initializeYouTube(trackToLoad);
    };
    loadTrack();
    return cleanupMedia;
  }, [currentTrack?.id, activeAd]); 

  const initializeNative = async (track: any) => {
      if (!audioRef.current) return;
      let src = track.audioUrl;
      if (!activeAd && track.id) {
          if (track.source === 'local_device') {
              const bUrl = await localContentService.getBlobUrl(track.id);
              if (bUrl) { src = bUrl; blobUrlRef.current = bUrl; }
          } else {
              const offUrl = await getOfflineAudioUrl(track.id);
              if (offUrl) { src = offUrl; blobUrlRef.current = offUrl; }
          }
      }
      if (!src) return;
      if (src.endsWith('.m3u8')) {
          if (Hls.isSupported()) {
              const hls = new Hls(); hls.loadSource(src); hls.attachMedia(audioRef.current);
              hls.on(Hls.Events.MANIFEST_PARSED, () => { if (isPlaying) audioRef.current?.play().catch(() => {}); });
              hlsRef.current = hls;
          } else if (audioRef.current.canPlayType('application/vnd.apple.mpegurl')) {
              audioRef.current.src = src; if (isPlaying) audioRef.current.play().catch(() => {});
          }
      } else { audioRef.current.src = src; if (isPlaying) audioRef.current.play().catch(() => {}); }
      audioRef.current.volume = isMuted ? 0 : volume / 100;
  };

  const initializeYouTube = (track: any) => {
      if (activeAd) setIsExpanded(true);
      if (!(window as any).YT?.Player) { setTimeout(() => initializeYouTube(track), 1000); return; }
      
      const config = {
          videoId: track.externalId,
          playerVars: { 
              'autoplay': 1, 
              'controls': activeAd ? 0 : 1, 
              'playsinline': 1, 
              'origin': window.location.origin, 
              'disablekb': activeAd ? 1 : 0 
          },
          events: {
              'onReady': (e: any) => { e.target.setVolume(isMuted ? 0 : volume); if (isPlaying) e.target.playVideo(); },
              'onStateChange': (e: any) => { 
                  if (e.data === (window as any).YT.PlayerState.ENDED) {
                      if (activeAd) {
                          grantAdReward();
                      } else {
                          handleTrackEnd(); 
                      }
                  }
              }
          }
      };

      if (ytPlayerRef.current?.loadVideoById) {
          ytPlayerRef.current.loadVideoById(track.externalId);
          ytPlayerRef.current.setVolume(isMuted ? 0 : volume);
          if (isPlaying) ytPlayerRef.current.playVideo();
      } else {
          ytPlayerRef.current = new (window as any).YT.Player('yt-player-host', config);
      }
  };

  const handleSeek = (val: number) => {
      if (activeAd) return; 
      if (partySession && !isPartyHost) return; 

      entropyRef.current.seekCount++;
      const seekTime = (val / 100) * duration;
      setProgress(val);
      setCurrentTime(seekTime);
      if (isNative && audioRef.current) audioRef.current.currentTime = seekTime;
      if (isYouTube && ytPlayerRef.current) ytPlayerRef.current.seekTo(seekTime, true);
      
      if (isPartyHost && partySession) {
          streamService.syncParty(partySession.id, { timestamp: seekTime, isPlaying, trackId: currentTrack?.id || '' });
      }
  };

  const grantAdReward = async () => {
      if (activeAd && !activeAd.isHouse) {
          // Only track if it's internal. IMA tracks itself via vast.
          if (activeAd.type !== 'GOOGLE_IMA') await adService.trackMetric(activeAd.id, 'VIEW');
      }
      setActiveAd(null);
      const duration = patronConfig?.adGateDurationMinutes || 60;
      const h = Math.floor(duration / 60);
      const m = duration % 60;
      setShieldCountdown(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:00`);
      if (activeAd?.title === 'Ad for Shield Reward') alert(`Ad Complete! You earned ${duration} minutes of ad-free listening.`);
      handleTrackEnd(); 
  };

  const handleTrackEnd = async () => {
      // Clear progress
      if (currentTrack) {
          playerService.saveProgress(currentTrack.id, 0, duration);
      }
      
      if (activeAd) { setActiveAd(null); return; }
      if (patronConfig?.adGateEnabled && !isShieldActive && songsSinceAd >= 2 && Math.random() > 0.5) {
          setShowVolitionOffer(true);
          return;
      }

      const nextSongsSincePromo = songsSincePromo + 1;
      const density = promoConfig?.injectionDensity || 5;

      if (nextSongsSincePromo >= density) {
          // No video category promotion in audio player
          const promotedTrack = await adService.getPromotedInjection('MUSIC', currentTrack?.genre);
          if (promotedTrack) {
              setSongsSincePromo(0);
              onPlayQueueTrack(promotedTrack);
              return;
          }
      }

      if (source === 'native' && songsSinceAd >= 3 && !isShieldActive) {
          const ad = await adService.getAdDecision({ genre: currentTrack?.genre, location: 'Global' });
          if (ad) { setActiveAd(ad); setSongsSinceAd(0); return; }
      }

      setSongsSinceAd(prev => prev + 1);
      setSongsSincePromo(nextSongsSincePromo);
      onTrackFinish?.();
  };

  const handleWatchVolitionAd = async () => {
      setShowVolitionOffer(false);
      const ad = await adService.getAdDecision({ genre: 'premium', location: 'Global', format: 'VIDEO' });
      if (ad) {
          setActiveAd({ ...ad, title: 'Ad for Shield Reward' });
          setIsExpanded(true); 
      } else {
          handleTrackEnd();
      }
  };

  const handleSkipVolition = () => {
      setShowVolitionOffer(false);
      handleTrackEnd(); 
  };

  const handleStartParty = async () => {
      if (!currentTrack) return;
      const session = await streamService.createParty(currentTrack.id);
      if (session) {
          setPartySession(session);
          setIsPartyHost(true);
          notificationService.joinParty(session.id);
          alert("Party Started! Listeners can now sync with you.");
      }
      setShowPartyMenu(false);
  };

  const handlePostReaction = async (emoji: string, isPremium: boolean) => {
      if (!currentTrack) return;
      await streamService.postReaction(currentTrack.id, emoji, currentTime, isPremium);
  };

  const formatTime = (time: number) => {
      if (!isFinite(time) || isNaN(time) || time < 0) return '0:00';
      const m = Math.floor(time / 60);
      const s = Math.floor(time % 60).toString().padStart(2, '0');
      return `${m}:${s}`;
  };

  const handleProofSuccess = () => {
      setLastInteractionTime(Date.now());
      onTogglePlay(); // Resume
  };

  if (!currentTrack && !activeAd) return null;
  
  const displayTitle = activeAd ? activeAd.title : currentTrack?.title;
  const displayArtist = activeAd ? 'Sponsored' : currentTrack?.artist;
  const displayArt = activeAd ? 'https://picsum.photos/800/800?grayscale' : (currentTrack?.albumArt || `https://ui-avatars.com/api/?name=${encodeURIComponent(displayTitle || 'Track')}`);
  const progressColor = activeAd ? 'bg-yellow-500' : isShieldActive ? 'bg-blue-400 shadow-[0_0_10px_rgba(96,165,250,0.8)]' : !user.isAuthenticated ? 'bg-shellff-teal' : 'bg-shellff-purple';

  return (
    <>
        <audio ref={audioRef} onEnded={handleTrackEnd} onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)} style={{ display: 'none' }} />
        {currentTrack && <LyricsView track={currentTrack} currentTime={currentTime} isOpen={showLyrics} onClose={() => setShowLyrics(false)} onSeek={(time) => handleSeek((time / duration) * 100)} />}
        
        {currentTrack && (
            <CommentSection 
                trackId={currentTrack.id} 
                isOpen={showComments} 
                onClose={() => setShowComments(false)}
                user={user}
            />
        )}

        <StepUpModal 
            isOpen={showProofOfLife}
            onClose={() => setShowProofOfLife(false)}
            onSuccess={handleProofSuccess}
            reason="You've been listening for a while! Please confirm you're still here to continue earning rewards."
        />

        {/* --- FULLSCREEN EXPANDED PLAYER --- */}
        {isExpanded && (
            <div className="fixed inset-0 z-[150] bg-black text-white animate-fade-in flex flex-col">
                <div className="absolute inset-0 z-0">
                    <img src={displayArt} className="w-full h-full object-cover scale-150 blur-[100px] opacity-40" />
                    <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/20 to-black/90"></div>
                </div>

                {/* Reaction Overlay */}
                <div className="absolute inset-x-0 bottom-32 top-32 z-10 pointer-events-none">
                    <ReactionOverlay 
                        reactions={reactions} 
                        currentTime={currentTime} 
                        duration={duration} 
                    />
                </div>

                <div className="relative z-10 p-6 flex justify-between items-center">
                    <button onClick={() => setIsExpanded(false)} className="p-3 bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-md transition-all active:scale-90" disabled={!!activeAd}>
                        <ChevronDown size={28} />
                    </button>
                    <div className="text-center flex flex-col items-center">
                        <p className="text-[10px] font-bold text-shellff-neutral uppercase tracking-widest mb-2">Now Playing</p>
                        <div className="flex gap-2 items-center">
                            {isMiningActive && (
                                <div className={`px-4 py-1.5 rounded-full border-2 border-shellff-teal animate-breathing-teal flex items-center gap-2 bg-transparent ${!isPlaying ? 'animation-paused' : ''}`}>
                                    <Zap size={14} className="text-shellff-teal fill-current" />
                                    <span className="text-xs font-bold text-shellff-teal tracking-widest uppercase font-sans" style={{ fontSize: '11px' }}>
                                        Mining {totalMultiplier > 1 && <span className="ml-1 text-white">x{totalMultiplier}</span>}
                                    </span>
                                </div>
                            )}
                            {partySession && (
                                <div className="px-4 py-1.5 rounded-full border-2 border-red-500 bg-red-900/20 flex items-center gap-2">
                                    <Radio size={14} className="text-red-500 animate-pulse" />
                                    <span className="text-xs font-bold text-red-500 tracking-widest uppercase font-sans" style={{ fontSize: '11px' }}>
                                        {isPartyHost ? 'Hosting Party' : 'Listening Party'}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="w-12 h-12">
                         {!activeAd && (
                             <>
                                 <button onClick={() => setShowPartyMenu(!showPartyMenu)} className="p-3 bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-md text-white transition-colors relative">
                                     <Radio size={24} />
                                 </button>
                                 {showPartyMenu && (
                                     <div className="absolute top-20 right-6 bg-shellff-surface border border-shellff-gray rounded-xl p-2 w-48 z-20 shadow-2xl">
                                         {partySession ? (
                                             <div className="text-center p-2">
                                                 <p className="text-xs text-white font-bold mb-1">Party Active</p>
                                                 <p className="text-[10px] text-shellff-neutral mb-2">ID: {partySession.id}</p>
                                                 <Button size="sm" variant="danger" className="w-full h-8 text-xs" onClick={() => { streamService.leaveParty(partySession.id); setPartySession(null); setIsPartyHost(false); }}>Leave</Button>
                                             </div>
                                         ) : (
                                             <Button size="sm" className="w-full text-xs" onClick={handleStartParty}>Start Listening Party</Button>
                                         )}
                                     </div>
                                 )}
                             </>
                         )}
                    </div>
                </div>

                <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-8 pb-10">
                    {/* Volition Offer Overlay */}
                    {showVolitionOffer && (
                        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm animate-fade-in">
                            <div className="text-center p-8 max-w-sm">
                                <div className="mx-auto w-16 h-16 bg-blue-500/20 text-blue-400 rounded-full flex items-center justify-center border border-blue-500/50 mb-4 animate-bounce">
                                    <Shield size={32} />
                                </div>
                                <h3 className="text-2xl font-bold text-white mb-2">Ad Volition Offer</h3>
                                <p className="text-shellff-neutral mb-6">
                                    Watch 1 short premium ad now to unlock <strong>{patronConfig?.adGateDurationMinutes || 60} minutes</strong> of uninterrupted, ad-free listening.
                                </p>
                                <div className="space-y-3">
                                    <Button onClick={handleWatchVolitionAd} className="w-full shadow-glow-teal">
                                        Watch Ad & Earn Shield
                                    </Button>
                                    <button onClick={handleSkipVolition} className="text-sm text-shellff-neutral hover:text-white underline">
                                        No thanks, play standard ads
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {isImaAd ? (
                        <div className="w-full max-w-4xl aspect-video rounded-3xl overflow-hidden shadow-2xl bg-black border border-white/10 relative">
                             <ImaPlayer 
                                vastTag={activeAd?.vastTag || ''} 
                                onAdComplete={grantAdReward} 
                                onError={grantAdReward} // Fail open on ad error
                             />
                        </div>
                    ) : isYouTube ? (
                        <div id="yt-player-target-expanded" className="w-full max-w-4xl aspect-video rounded-3xl overflow-hidden shadow-2xl bg-black border border-white/10 relative">
                             {activeAd && <div className="absolute inset-0 z-20 cursor-default"></div>}
                        </div>
                    ) : (
                        <div className="w-full max-w-sm aspect-square rounded-3xl overflow-hidden shadow-2xl border border-white/10">
                            <img src={displayArt} className="w-full h-full object-cover" />
                        </div>
                    )}

                    <div className="w-full max-w-sm mt-10">
                        <div className="flex justify-between items-end mb-6">
                            <div className="min-w-0">
                                <h2 className="text-3xl font-display font-bold text-white truncate drop-shadow-md">{displayTitle}</h2>
                                <p className="text-lg text-shellff-neutral font-medium truncate">{displayArtist}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button onClick={() => currentTrack && onShare && onShare(currentTrack)} className="p-2 text-shellff-neutral hover:text-white transition-colors" disabled={!!activeAd}>
                                    <Share2 size={24} />
                                </button>
                                <button onClick={() => setShowComments(true)} className="p-2 text-shellff-neutral hover:text-white transition-colors" disabled={!!activeAd}>
                                    <MessageSquare size={24} />
                                </button>
                                <button onClick={onToggleLike} className={`p-2 transition-all ${isLiked ? 'text-shellff-purple scale-110' : 'text-shellff-neutral hover:text-white'}`} disabled={!!activeAd}>
                                    <Heart size={28} fill={isLiked ? "currentColor" : "none"} />
                                </button>
                            </div>
                        </div>
                        <div className="space-y-2 mb-8">
                            <div className="relative h-2 bg-white/10 rounded-full overflow-hidden group cursor-pointer">
                                <input 
                                    type="range" 
                                    min={0} 
                                    max={100} 
                                    step={0.1} 
                                    value={progress || 0} 
                                    onChange={(e) => handleSeek(parseFloat(e.target.value))} 
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20" 
                                    disabled={!!activeAd || (!!partySession && !isPartyHost)} 
                                />
                                <div className={`h-full ${progressColor}`} style={{ width: `${progress}%` }}></div>
                            </div>
                            <div className="flex justify-between text-xs font-mono text-shellff-neutral"><span>{formatTime(currentTime)}</span><span>{formatTime(duration)}</span></div>
                        </div>
                        
                        {/* Reaction Bar */}
                        <div className="flex justify-center gap-4 mb-6">
                            <button disabled={!!activeAd} onClick={() => handlePostReaction('🔥', false)} className="text-2xl hover:scale-125 transition-transform p-2 rounded-full hover:bg-white/5 disabled:opacity-30">🔥</button>
                            <button disabled={!!activeAd} onClick={() => handlePostReaction('💜', false)} className="text-2xl hover:scale-125 transition-transform p-2 rounded-full hover:bg-white/5 disabled:opacity-30">💜</button>
                            <button disabled={!!activeAd} onClick={() => handlePostReaction('🤯', false)} className="text-2xl hover:scale-125 transition-transform p-2 rounded-full hover:bg-white/5 disabled:opacity-30">🤯</button>
                            <button 
                                disabled={!!activeAd}
                                onClick={() => handlePostReaction('🚀', true)} 
                                className="text-2xl hover:scale-125 transition-transform p-2 rounded-full bg-yellow-500/10 border border-yellow-500/30 hover:bg-yellow-500/20 disabled:opacity-30" 
                                title="Premium Reaction (5 SHC)"
                            >
                                🚀
                            </button>
                        </div>

                        <div className="flex items-center justify-between">
                            <button onClick={toggleShuffle} className={`p-2 ${isShuffled ? 'text-shellff-teal' : 'text-shellff-neutral'}`} disabled={!!activeAd}><Shuffle size={24}/></button>
                            <button onClick={onPrev} className="p-2 text-white" disabled={!!activeAd || (!!partySession && !isPartyHost)}><SkipBack size={36} fill="currentColor"/></button>
                            <button onClick={onTogglePlay} className={`h-20 w-20 rounded-full flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition-all ${activeAd ? 'bg-gray-600 cursor-not-allowed' : 'bg-white text-black'}`} disabled={!!activeAd || (!!partySession && !isPartyHost)}>
                                {isPlaying ? <Pause size={36} fill="currentColor"/> : <Play size={36} fill="currentColor" className="ml-1.5"/>}
                            </button>
                            <button onClick={onNext} className="p-2 text-white" disabled={!!activeAd || (!!partySession && !isPartyHost)}><SkipForward size={36} fill="currentColor"/></button>
                            <button onClick={toggleRepeat} className={`p-2 ${repeatMode !== 'off' ? 'text-shellff-teal' : 'text-shellff-neutral'}`} disabled={!!activeAd}><Repeat size={24}/></button>
                        </div>
                    </div>
                </div>
            </div>
        )}

        <div className="hidden"><div id="yt-player-host" className="w-full h-full"></div></div>

        {isSoundCloud ? (
            <div className="fixed bottom-0 left-0 right-0 z-[100] bg-shellff-surface border-t border-shellff-gray h-20 md:h-24 flex items-center shadow-2xl">
                <div className="w-full h-full relative"><iframe src={`https://w.soundcloud.com/player/?url=${currentTrack?.audioUrl || ''}&auto_play=true`} width="100%" height="100%" frameBorder="no" allow="autoplay" className="w-full h-full"/></div>
            </div>
        ) : (
            <div className={`fixed bottom-0 left-0 right-0 bg-shellff-surface border-t z-[90] backdrop-blur-lg h-32 md:h-24 pb-2 md:pb-0 ${activeAd ? 'border-shellff-purple' : 'border-shellff-gray'}`}>
                <div id="yt-player-target" className={`fixed z-[160] transition-all bg-black overflow-hidden pointer-events-none ${isYouTube && !isExpanded ? 'block bottom-[14px] left-4 w-12 h-12 opacity-0' : 'hidden'}`}></div>

                {/* --- MOBILE PLAYER LAYOUT (REVISED) --- */}
                <div className="md:hidden h-full flex flex-col justify-between px-4 pb-2 pt-2">
                    {/* Top Row: Info & Expand */}
                    <div className="flex gap-3 items-center">
                        <div className="h-10 w-10 shrink-0 rounded-lg overflow-hidden bg-shellff-gray border border-shellff-gray/50 relative cursor-pointer" onClick={() => setIsExpanded(true)}>
                             <img src={displayArt} className="w-full h-full object-cover" />
                        </div>
                        
                        <div className="flex-1 min-w-0" onClick={() => setIsExpanded(true)}>
                             <h4 className="text-white font-bold text-sm truncate">{displayTitle}</h4>
                             <p className="text-xs text-shellff-neutral truncate">{displayArtist}</p>
                        </div>

                        <div className="flex gap-2">
                             <button onClick={() => setShowLyrics(true)} className="p-2 text-shellff-neutral"><Type size={16}/></button>
                             <button onClick={() => setIsExpanded(true)} className="p-2 text-white"><Maximize2 size={20}/></button>
                        </div>
                    </div>

                    {/* Middle: Progress Bar */}
                    <div className="w-full h-1 bg-shellff-gray rounded-full relative group mt-1 mb-1">
                        <input type="range" min={0} max={100} step={0.1} value={progress || 0} onChange={(e) => handleSeek(parseFloat(e.target.value))} className="absolute -top-2 -bottom-2 w-full h-full opacity-0 z-20" disabled={!!activeAd || (!!partySession && !isPartyHost)}/>
                        <div className={`h-full rounded-full ${progressColor}`} style={{ width: `${progress}%` }}></div>
                    </div>

                    {/* Bottom Row: Full Controls */}
                    <div className="flex justify-between items-center px-2">
                         <button onClick={toggleShuffle} className={`p-2 ${isShuffled ? 'text-shellff-teal' : 'text-shellff-neutral'}`} disabled={!!activeAd}><Shuffle size={18}/></button>
                         <button onClick={onPrev} className="p-2 text-white" disabled={!!activeAd || (!!partySession && !isPartyHost)}><SkipBack size={24} fill="currentColor"/></button>
                         <button onClick={() => { entropyRef.current.pauseCount++; onTogglePlay(); }} className={`h-10 w-10 rounded-full flex items-center justify-center shadow-lg ${activeAd ? 'bg-shellff-gray' : !user.isAuthenticated ? 'bg-shellff-teal text-black' : 'bg-shellff-purple text-white'}`} disabled={!!activeAd || (!!partySession && !isPartyHost)}>
                            {isPlaying ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor" className="ml-0.5"/>}
                         </button>
                         <button onClick={onNext} className="p-2 text-white" disabled={!!activeAd || (!!partySession && !isPartyHost)}><SkipForward size={24} fill="currentColor"/></button>
                         <button onClick={toggleRepeat} className={`p-2 ${repeatMode !== 'off' ? 'text-shellff-teal' : 'text-shellff-neutral'}`} disabled={!!activeAd}><Repeat size={18}/></button>
                    </div>
                </div>

                {/* --- DESKTOP PLAYER LAYOUT --- */}
                <div className="hidden md:flex h-full items-center justify-between px-8">
                    <div className="flex items-center gap-4 w-1/3 min-w-0 cursor-pointer" onClick={() => setIsExpanded(true)}>
                        <div className="h-12 w-12 shrink-0 rounded-lg overflow-hidden bg-shellff-gray relative shadow-md">
                            <img src={displayArt} className="w-full h-full object-cover" />
                        </div>
                        <div className="overflow-hidden">
                            <h4 className="text-white font-medium truncate text-base">{displayTitle}</h4>
                            <div className="flex items-center gap-2">
                                <p className="text-xs text-shellff-neutral truncate">{displayArtist}</p>
                                {isShieldActive && <Shield size={10} className="text-blue-400" title="Chrono-Shield Enabled" />}
                                {totalMultiplier > 1 && <div className="flex items-center gap-1 text-shellff-teal font-bold text-[10px] animate-pulse" title={`Neural Boost: x${totalMultiplier}`}><TrendingUp size={10}/> x{totalMultiplier}</div>}
                                {partySession && <span className="text-[10px] bg-red-600 text-white px-1.5 py-0.5 rounded font-bold animate-pulse">LIVE</span>}
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-col items-center flex-1 max-w-xl px-4">
                        <div className="flex items-center gap-6 mb-2">
                            <button onClick={onPrev} disabled={!!activeAd || (!!partySession && !isPartyHost)} className="text-shellff-neutral hover:text-white"><SkipBack size={20} fill="currentColor" /></button>
                            <button onClick={onTogglePlay} className={`h-10 w-10 rounded-full flex items-center justify-center transition-transform hover:scale-105 ${activeAd ? 'bg-shellff-gray' : !user.isAuthenticated ? 'bg-shellff-teal text-black' : 'bg-shellff-purple text-white'}`} disabled={!!activeAd || (!!partySession && !isPartyHost)}>
                                {isPlaying ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor" className="ml-0.5"/>}
                            </button>
                            <button onClick={onNext} disabled={!!activeAd || (!!partySession && !isPartyHost)} className="text-shellff-neutral hover:text-white"><SkipForward size={20} fill="currentColor" /></button>
                        </div>
                        <div className="w-full flex items-center gap-3 text-xs text-shellff-neutral font-mono">
                            <span>{formatTime(currentTime)}</span>
                            <div className="relative flex-1 h-1 bg-shellff-gray rounded-full group">
                                <input type="range" min={0} max={100} step={0.1} value={progress || 0} onChange={(e) => handleSeek(parseFloat(e.target.value))} onMouseDown={() => { isDraggingSeek.current = true; }} onMouseUp={() => { isDraggingSeek.current = false; }} className="absolute -top-2 -bottom-2 w-full h-full opacity-0 cursor-pointer z-10" disabled={!!activeAd || (!!partySession && !isPartyHost)} />
                                <div className={`absolute left-0 h-full rounded-full pointer-events-none ${progressColor}`} style={{ width: `${progress}%` }}></div>
                            </div>
                            <span>{formatTime(duration)}</span>
                        </div>
                    </div>
                    <div className="flex items-center justify-end gap-4 w-1/3">
                        <button onClick={() => currentTrack && onShare && onShare(currentTrack)} className="text-shellff-neutral hover:text-white p-2" disabled={!!activeAd}><Share2 size={18}/></button>
                        <button onClick={() => handlePostReaction('🔥', false)} className="text-xl hover:scale-110 transition-transform hidden lg:block" disabled={!!activeAd}>🔥</button>
                        <button onClick={() => setShowLyrics(true)} className={`transition-colors flex flex-col items-center group relative ${showLyrics ? 'text-shellff-teal' : 'text-shellff-neutral'}`} disabled={!!activeAd}>
                            <Type size={18} /><span className="text-[8px] font-bold uppercase mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity">Lyrics</span>
                        </button>
                        <button onClick={() => setShowComments(true)} className={`transition-colors text-shellff-neutral hover:text-white`} disabled={!!activeAd}>
                            <MessageSquare size={18} />
                        </button>
                        <div className="flex items-center gap-2 w-28">
                            <button onClick={onToggleMute} disabled={!!activeAd}>{isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
                            <input type="range" min={0} max={100} value={isMuted ? 0 : volume} onChange={(e) => onVolumeChange(Number(e.target.value))} className="w-full h-1 bg-shellff-gray rounded-lg appearance-none cursor-pointer accent-white" disabled={!!activeAd} />
                        </div>
                        <button onClick={() => setIsExpanded(true)} className="text-shellff-neutral hover:text-white transition-transform hover:scale-110" disabled={!!activeAd}><Maximize2 size={18} /></button>
                    </div>
                </div>
            </div>
        )}
    </>
  );
};
