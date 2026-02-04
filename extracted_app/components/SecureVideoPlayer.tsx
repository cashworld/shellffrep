
import React, { useRef, useState, useEffect } from 'react';
import { Play, Pause, Maximize2, X, Volume2, Volume1, VolumeX, Settings, Minimize2, Check, AlertCircle, ExternalLink, Share2 } from 'lucide-react';

interface SecureVideoPlayerProps {
  isOpen: boolean;
  onClose: () => void;
  videoSource: 'youtube' | 'native';
  videoUrl: string; // File URL or YT ID
  title: string;
  poster?: string; // Optional custom poster override
  onShare?: () => void;
}

export const SecureVideoPlayer: React.FC<SecureVideoPlayerProps> = ({ isOpen, onClose, videoSource, videoUrl, title, poster, onShare }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(100);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  
  // Custom Settings State
  const [showSettings, setShowSettings] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [hasError, setHasError] = useState(false);
  
  // Refs
  const containerRef = useRef<HTMLDivElement>(null);
  const nativeRef = useRef<HTMLVideoElement>(null);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  // YouTube State
  const [ytPlayer, setYtPlayer] = useState<any>(null);
  const [progressInterval, setProgressInterval] = useState<ReturnType<typeof setInterval> | null>(null);

  const [hasStarted, setHasStarted] = useState(false);

  // Reset state on open/close
  useEffect(() => {
    if (!isOpen) {
        setIsPlaying(false);
        setYtPlayer(null);
        setCurrentTime(0);
        setDuration(0);
        setHasStarted(false);
        setPlaybackSpeed(1);
        setShowSettings(false);
        setHasError(false);
        if (progressInterval) clearInterval(progressInterval);
        return;
    }

    if (!videoUrl) {
        setHasError(true);
        return;
    }

    if (videoSource === 'youtube') {
        if (!(window as any).YT || !(window as any).YT.Player) {
            const tag = document.createElement('script');
            tag.src = "https://www.youtube.com/iframe_api";
            const firstScriptTag = document.getElementsByTagName('script')[0];
            firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
            
            const previousCallback = (window as any).onYouTubeIframeAPIReady;
            (window as any).onYouTubeIframeAPIReady = () => {
                 if (previousCallback) previousCallback();
                 initializeYouTubePlayer();
            };
        } else {
            initializeYouTubePlayer();
        }
    }
  }, [isOpen, videoSource, videoUrl]);

  useEffect(() => {
      const handleFullscreenChange = () => {
          setIsFullScreen(!!document.fullscreenElement);
      };
      document.addEventListener('fullscreenchange', handleFullscreenChange);
      return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const initializeYouTubePlayer = () => {
      setHasError(false);
      setTimeout(() => {
          if (!document.getElementById('yt-player-container')) return;
          try {
             if (ytPlayer && ytPlayer.destroy) ytPlayer.destroy();
          } catch(e) {}

          const origin = window.location.origin;

          const player = new (window as any).YT.Player('yt-player-container', {
              height: '100%',
              width: '100%',
              videoId: videoUrl,
              playerVars: {
                  'playsinline': 1,
                  'controls': 0, // Hide native controls
                  'disablekb': 1,
                  'modestbranding': 1,
                  'rel': 0,
                  'showinfo': 0,
                  'iv_load_policy': 3,
                  'enablejsapi': 1, 
                  'origin': origin, // Critical for avoiding 150/153
                  'widget_referrer': origin
              },
              events: {
                  'onReady': (event: any) => {
                      setYtPlayer(event.target);
                      setDuration(event.target.getDuration());
                      event.target.setVolume(volume);
                      if (playbackSpeed !== 1) event.target.setPlaybackRate(playbackSpeed);
                  },
                  'onStateChange': (event: any) => {
                      const PlayerState = (window as any).YT.PlayerState;
                      if (event.data === PlayerState.PLAYING) {
                          setIsPlaying(true);
                          setHasStarted(true);
                          startProgressTracking(event.target);
                      } else {
                          setIsPlaying(false);
                          stopProgressTracking();
                      }
                      if (event.data === PlayerState.ENDED) {
                          setIsPlaying(false);
                          stopProgressTracking();
                      }
                  },
                  'onError': (event: any) => {
                      console.error("YouTube Player Error:", event.data);
                      if ([101, 150, 153].includes(event.data)) {
                          setHasError(true);
                      }
                  }
              }
          });
      }, 300);
  };

  const startProgressTracking = (player: any) => {
      if (progressInterval) clearInterval(progressInterval);
      const interval = setInterval(() => {
          if (player && typeof player.getCurrentTime === 'function') {
              setCurrentTime(player.getCurrentTime());
              if (!duration) setDuration(player.getDuration());
          }
      }, 500);
      setProgressInterval(interval);
  };

  const stopProgressTracking = () => {
      if (progressInterval) clearInterval(progressInterval);
  };

  // --- Controls Handlers ---

  const handlePlayPause = () => {
      if (videoSource === 'youtube' && ytPlayer && typeof ytPlayer.getPlayerState === 'function') {
          if (isPlaying) ytPlayer.pauseVideo();
          else {
              ytPlayer.playVideo();
              setHasStarted(true);
          }
      } else if (videoSource === 'native' && nativeRef.current) {
          if (isPlaying) nativeRef.current.pause();
          else {
              nativeRef.current.play().catch(e => console.error("Play failed", e));
              setHasStarted(true);
          }
      }
      setIsPlaying(!isPlaying);
  };

  const handleMuteToggle = () => {
      const newMuted = !isMuted;
      setIsMuted(newMuted);
      if (videoSource === 'youtube' && ytPlayer) {
          if (newMuted) ytPlayer.mute(); else ytPlayer.unMute();
      } else if (nativeRef.current) {
          nativeRef.current.muted = newMuted;
      }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newVol = parseInt(e.target.value);
      setVolume(newVol);
      if (videoSource === 'youtube' && ytPlayer) {
          ytPlayer.setVolume(newVol);
      } else if (nativeRef.current) {
          nativeRef.current.volume = newVol / 100;
      }
      if (newVol > 0 && isMuted) setIsMuted(false);
      if (newVol === 0 && !isMuted) setIsMuted(true);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newTime = parseFloat(e.target.value);
      setCurrentTime(newTime);
      if (videoSource === 'youtube' && ytPlayer) {
          ytPlayer.seekTo(newTime, true);
      } else if (nativeRef.current) {
          nativeRef.current.currentTime = newTime;
      }
  };

  const handleFullScreenToggle = () => {
      if (!document.fullscreenElement) {
          if (containerRef.current?.requestFullscreen) {
              containerRef.current.requestFullscreen();
          }
      } else {
          if (document.exitFullscreen) {
              document.exitFullscreen();
          }
      }
  };

  const handleChangeSpeed = (speed: number) => {
      setPlaybackSpeed(speed);
      if (videoSource === 'youtube' && ytPlayer) {
          ytPlayer.setPlaybackRate(speed);
      } else if (nativeRef.current) {
          nativeRef.current.playbackRate = speed;
      }
      setShowSettings(false);
  };

  const handleNativeTimeUpdate = () => {
      if (nativeRef.current) {
          setCurrentTime(nativeRef.current.currentTime);
          setDuration(nativeRef.current.duration);
      }
  };

  const handleError = () => {
      setHasError(true);
      setIsPlaying(false);
  };

  const formatTime = (time: number) => {
      if (!time || isNaN(time)) return "0:00";
      const h = Math.floor(time / 3600);
      const m = Math.floor((time % 3600) / 60);
      const s = Math.floor(time % 60);
      const mStr = m.toString().padStart(2, '0');
      const sStr = s.toString().padStart(2, '0');
      if (h > 0) return `${h}:${mStr}:${sStr}`;
      return `${m}:${sStr}`;
  };

  const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;

  const handleMouseMove = () => {
      setShowControls(true);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      if (isPlaying) {
          controlsTimeoutRef.current = setTimeout(() => setShowControls(false), 3000);
      }
  };

  if (!isOpen) return null;

  return (
    <div 
        ref={containerRef}
        className="fixed inset-0 z-[100] bg-black flex flex-col justify-center items-center group select-none"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => isPlaying && setShowControls(false)}
    >
        {/* Top Bar (Title & Close) */}
        <div className={`absolute top-0 left-0 right-0 p-6 flex justify-between items-center z-50 bg-gradient-to-b from-black/80 to-transparent transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}>
            <h2 className="text-white font-display font-bold text-lg drop-shadow-md line-clamp-1">{title}</h2>
            <div className="flex gap-2">
                {onShare && (
                    <button onClick={onShare} className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors backdrop-blur-sm">
                        <Share2 size={24} />
                    </button>
                )}
                <button onClick={onClose} className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors backdrop-blur-sm">
                    <X size={24} />
                </button>
            </div>
        </div>

        {/* Video Container */}
        <div className="relative w-full h-full flex items-center justify-center bg-black">
            
            {/* ERROR STATE */}
            {hasError && (
                <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black text-white p-8 text-center bg-opacity-90 backdrop-blur-sm">
                    <div className="bg-red-500/20 p-4 rounded-full mb-4 text-red-500"><AlertCircle size={32}/></div>
                    <h3 className="text-xl font-bold mb-2">Playback Restricted</h3>
                    <p className="text-shellff-neutral mb-4 max-w-md">
                        {videoSource === 'youtube' 
                            ? "This video owner has disabled embedding on external sites (Error 150/153)."
                            : "The video file could not be loaded."
                        }
                    </p>
                    {videoSource === 'youtube' && (
                        <>
                            <div className="bg-white/10 p-3 rounded-lg border border-white/20 mb-6 text-xs text-shellff-neutral max-w-sm">
                                <strong>Creator Tip:</strong> To fix this error, go to your YouTube Studio {'>'} Content {'>'} Video Details {'>'} Show More {'>'} Check <u>"Allow embedding"</u>.
                            </div>
                            <a 
                                href={`https://www.youtube.com/watch?v=${videoUrl}`} 
                                target="_blank" 
                                rel="noreferrer"
                                className="flex items-center gap-2 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-bold shadow-lg"
                            >
                                Watch on YouTube <ExternalLink size={16}/>
                            </a>
                        </>
                    )}
                </div>
            )}

            {/* YouTube Player */}
            {videoSource === 'youtube' && !hasError && (
                <div className="relative w-full h-full">
                    <div id="yt-player-container" className="w-full h-full pointer-events-none"></div>
                    <div 
                        className="absolute inset-0 bg-transparent z-40"
                        onClick={handlePlayPause}
                        onContextMenu={(e) => e.preventDefault()} 
                    ></div>
                </div>
            )}

            {/* Native Player */}
            {videoSource === 'native' && !hasError && videoUrl && (
                <video 
                    ref={nativeRef}
                    src={videoUrl}
                    className="w-full h-full object-contain"
                    onTimeUpdate={handleNativeTimeUpdate}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onEnded={() => setIsPlaying(false)}
                    onError={handleError}
                    onClick={handlePlayPause}
                    controls={false} 
                    playsInline
                />
            )}

            {/* POSTER OVERLAY */}
            {!hasStarted && !hasError && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black">
                    {poster && <img src={poster} alt={title} className="w-full h-full object-cover opacity-60" />}
                    <div className="absolute inset-0 bg-black/40"></div>
                    <button 
                        onClick={handlePlayPause}
                        className="relative z-10 w-24 h-24 bg-shellff-teal rounded-full flex items-center justify-center shadow-[0_0_40px_rgba(0,245,212,0.6)] hover:scale-110 transition-transform group/btn"
                    >
                        <Play size={40} fill="black" className="ml-2 text-black" />
                    </button>
                </div>
            )}

            {/* Control Bar */}
            <div className={`absolute bottom-0 left-0 right-0 px-6 pb-6 pt-20 bg-gradient-to-t from-black/90 via-black/50 to-transparent z-50 transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}>
                {/* Seeker */}
                <div className="flex items-center gap-3 mb-4 group/seeker">
                    <span className="text-xs text-white font-mono min-w-[40px] text-right">{formatTime(currentTime)}</span>
                    <div className="relative flex-1 h-1 bg-white/30 rounded-full cursor-pointer group-hover/seeker:h-2 transition-all">
                        <input 
                            type="range" 
                            min={0} 
                            max={duration || 100} 
                            step={0.1}
                            value={currentTime}
                            onChange={handleSeek}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                        <div 
                            className="h-full bg-shellff-purple rounded-full relative"
                            style={{ width: `${(currentTime / (duration || 1)) * 100}%` }}
                        >
                            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow opacity-0 group-hover/seeker:opacity-100 transition-opacity"></div>
                        </div>
                    </div>
                    <span className="text-xs text-white font-mono min-w-[40px]">{formatTime(duration)}</span>
                </div>

                {/* Buttons Row */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-6">
                        <button onClick={handlePlayPause} className="text-white hover:text-shellff-teal transition-colors">
                            {isPlaying ? <Pause size={32} fill="currentColor"/> : <Play size={32} fill="currentColor"/>}
                        </button>
                        
                        <div className="flex items-center gap-2 group/vol">
                            <button onClick={handleMuteToggle} className="text-white hover:text-shellff-purple transition-colors">
                                <VolumeIcon size={24} />
                            </button>
                            <div className="w-0 overflow-hidden group-hover/vol:w-24 transition-all duration-300">
                                <input 
                                    type="range" 
                                    min={0} 
                                    max={100} 
                                    value={isMuted ? 0 : volume} 
                                    onChange={handleVolumeChange}
                                    className="w-20 h-1 bg-white/30 rounded-lg appearance-none cursor-pointer accent-white"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        {/* Custom Settings Menu */}
                        <div className="relative">
                            <button onClick={() => setShowSettings(!showSettings)} className={`transition-colors ${showSettings ? 'text-shellff-purple rotate-90' : 'text-white hover:text-white/80'}`}>
                                <Settings size={24} />
                            </button>
                            
                            {showSettings && (
                                <div className="absolute bottom-full right-0 mb-4 bg-shellff-dark/95 border border-shellff-gray rounded-xl backdrop-blur-md p-1 w-40 overflow-hidden animate-fade-in shadow-2xl">
                                    <div className="text-[10px] text-shellff-neutral font-bold uppercase px-3 py-2 border-b border-white/10 mb-1 tracking-widest">Playback Speed</div>
                                    {[0.5, 1, 1.5, 2].map(speed => (
                                        <button
                                            key={speed}
                                            onClick={() => handleChangeSpeed(speed)}
                                            className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10 rounded flex justify-between items-center transition-colors"
                                        >
                                            {speed === 1 ? 'Normal' : `${speed}x`}
                                            {playbackSpeed === speed && <Check size={14} className="text-shellff-teal" />}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <button onClick={handleFullScreenToggle} className="text-white hover:text-white/80 transition-colors">
                            {isFullScreen ? <Minimize2 size={24} /> : <Maximize2 size={24} />}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>
  );
};
