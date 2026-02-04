

import React, { useState, useEffect } from 'react';
import { Play, Share2, Heart, Disc, QrCode, ShoppingBag, Check, ExternalLink, Globe, Pause, BarChart2, Film, Info, Plus, Zap, Award } from 'lucide-react';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { Album, Track, Artist, ShcBoostConfig } from '../types';
import { MOCK_TRACKS } from '../constants';
import { SecureVideoPlayer } from '../components/SecureVideoPlayer';
import { adminService } from '../services/adminService';

interface AlbumDetailProps {
  album: Album;
  isOwned: boolean;
  onPurchase: (album: Album) => Promise<boolean>; // Updated type
  onPlay: (track: Track, queue: Track[]) => void;
  onBack: () => void;
  likedTrackIds?: string[];
  onToggleLike?: (trackId: string) => void;
  likedAlbumIds?: string[];
  onToggleAlbumLike?: (albumId: string) => void;
  currentTrackId?: string;
  isPlaying?: boolean;
  onViewArtist?: (artist: Artist) => void;
}

export const AlbumDetail: React.FC<AlbumDetailProps> = ({ 
    album, 
    isOwned, 
    onPurchase, 
    onPlay, 
    onBack,
    likedTrackIds = [],
    onToggleLike,
    likedAlbumIds = [],
    onToggleAlbumLike,
    currentTrackId,
    isPlaying,
    onViewArtist
}) => {
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);
  
  // Movie State
  const [showMoviePlayer, setShowMoviePlayer] = useState(false);
  const [activeVideoUrl, setActiveVideoUrl] = useState('');
  const [activeVideoTitle, setActiveVideoTitle] = useState('');
  const [activeVideoSource, setActiveVideoSource] = useState<'native' | 'youtube'>('native');

  // Patronage State
  const [activeBoost, setActiveBoost] = useState<ShcBoostConfig | null>(null);
  const [isSpotlight, setIsSpotlight] = useState(false);

  useEffect(() => {
      adminService.getShcBoosts().then(boosts => {
          const boost = boosts.find(b => b.contentId === album.id && b.isActive);
          if (boost) setActiveBoost(boost);
      }).catch(() => {});

      adminService.getPatronConfig().then(config => {
          if (config.spotlightContentId === album.id) setIsSpotlight(true);
      }).catch(() => {});
  }, [album.id]);

  // Determine Tracks / Chapters
  let albumTracks = MOCK_TRACKS.filter(t => album.tracks.includes(t.id));

  // Mock Gap Fill
  if (albumTracks.length === 0 && album.type !== 'MOVIE' && album.source !== 'native') {
      albumTracks = [1, 2, 3].map(i => ({
          id: `${album.id}-t${i}`,
          title: `${album.title} - ${album.type === 'AUDIOBOOK' ? 'Chapter' : 'Track'} ${i}`,
          artist: album.artist,
          albumArt: album.coverArt,
          duration: 180 + i * 10,
          source: 'native',
          externalId: `mock-ext-${i}`
      }));
  }

  const isNative = album.source === 'native' || !album.source;
  const isAlbumLiked = likedAlbumIds.includes(album.id);
  const isMovie = album.type === 'MOVIE';

  const handleBuyClick = async () => {
      setIsPurchasing(true);
      setPurchaseError(null);
      const success = await onPurchase(album);
      setIsPurchasing(false);
      if (success) {
          setShowPurchaseModal(false);
      } else {
          setPurchaseError("Insufficient balance in Purchases Wallet.");
      }
  };

  const playMovie = (url: string | undefined, title: string, source?: 'native' | 'youtube') => {
      if (url) {
          setActiveVideoUrl(url);
          setActiveVideoTitle(title);
          setActiveVideoSource(source || 'native');
          setShowMoviePlayer(true);
      }
  };

  const handleArtistClick = () => {
      if (onViewArtist && album.artistId) {
          onViewArtist({ id: album.artistId, name: album.artist } as Artist);
      }
  };

  const isFree = album.price === 'Stream Only' || album.price === 'Free' || album.price === '0';
  const canPlayMovie = isOwned || isFree;

  // --- MOVIE LAYOUT (NETFLIX STYLE) ---
  if (isMovie) {
      return (
        <div className="relative -m-6 md:-m-8 min-h-screen bg-[#141414] text-white overflow-hidden animate-fade-in">
            {/* Background Hero */}
            <div className="absolute inset-0 z-0">
                <img 
                    src={album.coverArt} 
                    alt={album.title} 
                    className="w-full h-[85vh] object-cover opacity-60"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/40 to-transparent"></div>
                <div className="absolute inset-0 bg-gradient-to-r from-[#141414] via-[#141414]/60 to-transparent"></div>
            </div>

            {/* Back Button */}
            <button 
                onClick={onBack} 
                className="absolute top-8 left-8 z-50 text-white/80 hover:text-white flex items-center gap-2 bg-black/30 backdrop-blur px-4 py-2 rounded-full transition-all hover:bg-black/50"
            >
                ← Back to Browse
            </button>

            {/* Content Container */}
            <div className="relative z-10 px-8 md:px-16 pt-[20vh] max-w-3xl">
                {/* Meta Badge */}
                <div className="flex items-center gap-3 mb-4">
                    <span className="bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded tracking-widest uppercase shadow-lg">
                        Shellff Original
                    </span>
                    <span className="text-sm font-bold text-gray-300">{album.year}</span>
                    <span className="border border-gray-500 text-gray-300 text-[10px] px-1 rounded">HD</span>
                    {activeBoost && (
                        <span className="bg-shellff-teal/20 text-shellff-teal border border-shellff-teal text-[10px] font-bold px-2 py-0.5 rounded uppercase flex items-center gap-1">
                            <Zap size={10} fill="currentColor"/> {activeBoost.multiplier}x Mining Boost
                        </span>
                    )}
                    {isSpotlight && (
                        <span className="bg-yellow-500 text-black text-[10px] font-bold px-2 py-0.5 rounded uppercase shadow-lg flex items-center gap-1">
                            <Award size={10} /> Must Buy
                        </span>
                    )}
                </div>

                {/* Title */}
                <h1 className="text-6xl md:text-8xl font-display font-bold text-white mb-6 drop-shadow-2xl leading-none">
                    {album.title}
                </h1>

                {/* Director & Genre */}
                <div className="flex items-center gap-4 text-lg text-gray-300 mb-6 font-medium">
                    <span className="text-green-400 font-bold">98% Match</span>
                    <span>{album.genre}</span>
                    {album.director && <span>Directed by {album.director}</span>}
                </div>

                {/* Description */}
                <p className="text-lg md:text-xl text-white/90 mb-8 leading-relaxed drop-shadow-md max-w-2xl">
                    {album.description}
                </p>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-4">
                    <button 
                        onClick={() => playMovie(album.videoUrl, album.title, album.videoSource)}
                        disabled={!canPlayMovie}
                        className={`flex items-center gap-3 px-8 py-3 rounded bg-white text-black font-bold text-lg hover:bg-white/90 transition-all ${!canPlayMovie ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                        <Play size={24} fill="currentColor" /> Play
                    </button>

                    {!isOwned && !isFree && (
                        <button 
                            onClick={() => setShowPurchaseModal(true)}
                            className="flex items-center gap-3 px-8 py-3 rounded bg-white/20 backdrop-blur text-white font-bold text-lg hover:bg-white/30 transition-all"
                        >
                            <ShoppingBag size={24} /> Buy {album.price}
                        </button>
                    )}

                    {isOwned && album.bonusVideoUrl && (
                        <button 
                            onClick={() => playMovie(album.bonusVideoUrl, `${album.title} (Bonus)`, 'native')}
                            className="flex items-center gap-3 px-6 py-3 rounded bg-gray-600/60 backdrop-blur text-white font-bold hover:bg-gray-600/80 transition-all"
                        >
                            <Film size={20} /> Bonus Content
                        </button>
                    )}

                    <button 
                        onClick={() => onToggleAlbumLike && onToggleAlbumLike(album.id)}
                        className={`p-3 rounded-full border-2 transition-all ${isAlbumLiked ? 'border-red-500 text-red-500 bg-red-500/10' : 'border-gray-400 text-gray-300 hover:border-white hover:text-white'}`}
                    >
                        {isAlbumLiked ? <Check size={20} /> : <Plus size={20} />}
                    </button>
                </div>
            </div>

            {/* Secure Video Player */}
            <SecureVideoPlayer 
                isOpen={showMoviePlayer} 
                onClose={() => setShowMoviePlayer(false)}
                videoSource={activeVideoSource}
                videoUrl={activeVideoUrl}
                title={activeVideoTitle}
                poster={album.coverArt}
            />

            {/* Purchase Modal (Shared logic) */}
            <Modal isOpen={showPurchaseModal} onClose={() => {setShowPurchaseModal(false); setPurchaseError(null);}} title="Unlock Movie">
                <div className="text-center space-y-6">
                    <div className="mx-auto rounded-lg overflow-hidden shadow-2xl mb-4 h-48 w-32">
                        <img src={album.coverArt} className="h-full w-full object-cover" />
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-white">{album.title}</h3>
                        <p className="text-shellff-teal text-lg">{album.price}</p>
                    </div>
                    
                    <p className="text-sm text-shellff-neutral px-4">
                        Purchase this movie to add it to your permanent collection. Watch instantly after purchase.
                    </p>

                    {activeBoost && (
                        <div className="p-3 bg-shellff-teal/10 border border-shellff-teal/30 rounded-lg text-xs text-shellff-teal flex items-center justify-center gap-2">
                            <Zap size={14}/> Grants {activeBoost.multiplier}x Mining Boost for {activeBoost.durationDays} days!
                        </div>
                    )}

                    {purchaseError && (
                        <div className="bg-red-500/10 border border-red-500 text-red-500 text-xs p-3 rounded-lg">
                            {purchaseError}
                        </div>
                    )}

                    <div className="flex gap-3 justify-center pt-4">
                        <Button variant="ghost" onClick={() => setShowPurchaseModal(false)}>Cancel</Button>
                        <Button onClick={handleBuyClick} className="px-8" isLoading={isPurchasing}>Confirm Purchase</Button>
                    </div>
                </div>
            </Modal>
        </div>
      );
  }

  // --- MUSIC/AUDIOBOOK LAYOUT (ORIGINAL) ---
  return (
    <div className="animate-fade-in pb-10">
      <button onClick={onBack} className="text-sm text-shellff-neutral hover:text-white mb-4 flex items-center gap-1">
        ← Back
      </button>

      <div className="flex flex-col md:flex-row gap-8 items-start mb-10">
        {/* Art Container */}
        <div className={`w-full md:w-80 flex-shrink-0 group relative aspect-square`}>
            <div className={`w-full h-full rounded-2xl overflow-hidden shadow-2xl border border-shellff-gray relative z-10`}>
                <img src={album.coverArt} alt={album.title} className="w-full h-full object-cover" />
            </div>
            
            {/* Vinyl Effect */}
            <div className="absolute top-2 -right-12 h-[95%] w-[95%] rounded-full bg-black border-4 border-gray-800 flex items-center justify-center -z-0 transition-transform group-hover:translate-x-6 duration-500">
                <div className="h-20 w-20 rounded-full bg-shellff-purple/20 border border-shellff-purple/50"></div>
            </div>

            {!isNative && (
                <div className="absolute top-4 left-4 z-20 bg-black/80 text-white text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                    <ExternalLink size={12} /> {album.source}
                </div>
            )}
        </div>

        {/* Info */}
        <div className="flex-1 space-y-4 pt-2">
            <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-[10px] bg-shellff-gray text-shellff-neutral px-2 py-0.5 rounded uppercase border border-shellff-gray">{album.type || 'ALBUM'}</span>
                    <h4 className="text-shellff-teal font-bold tracking-wider text-xs uppercase">{album.genre} • {album.year}</h4>
                    {activeBoost && (
                        <span className="bg-shellff-teal/20 text-shellff-teal border border-shellff-teal text-[10px] font-bold px-2 py-0.5 rounded uppercase flex items-center gap-1">
                            <Zap size={10} fill="currentColor"/> {activeBoost.multiplier}x Mining Boost
                        </span>
                    )}
                    {isSpotlight && (
                        <span className="bg-yellow-500 text-black text-[10px] font-bold px-2 py-0.5 rounded uppercase flex items-center gap-1">
                            <Award size={10} /> Must Buy
                        </span>
                    )}
                </div>
                <h1 className="text-4xl md:text-6xl font-display font-bold text-white mb-2 leading-tight">{album.title}</h1>
                <div className="flex items-center gap-2 text-shellff-neutral">
                    <img src={`https://ui-avatars.com/api/?name=${album.artist}&background=random`} className="h-6 w-6 rounded-full" />
                    <span 
                        className={`font-medium text-white ${onViewArtist ? 'cursor-pointer hover:underline' : ''}`}
                        onClick={handleArtistClick}
                    >
                        {album.artist}
                    </span>
                    {album.narrator && <span className="text-xs">• Narrated by {album.narrator}</span>}
                </div>
            </div>

            <p className="text-shellff-neutral max-w-xl text-sm leading-relaxed border-l-2 border-shellff-gray pl-4">
                {album.description}
            </p>

            <div className="flex flex-wrap gap-3 pt-4">
                <Button onClick={() => onPlay(albumTracks[0], albumTracks)} disabled={albumTracks.length === 0}>
                    <span className="flex items-center gap-2"><Play size={20} fill="currentColor"/> Play {album.type === 'AUDIOBOOK' ? 'Book' : 'Album'}</span>
                </Button>
                
                {/* Purchase Logic */}
                {isNative && (
                    isOwned ? (
                        <Button variant="secondary" disabled className="opacity-100 bg-shellff-teal/10 border-shellff-teal text-shellff-teal">
                            <span className="flex items-center gap-2"><Check size={20} /> Owned</span>
                        </Button>
                    ) : (
                        <Button variant="secondary" onClick={() => setShowPurchaseModal(true)}>
                            <span className="flex items-center gap-2"><ShoppingBag size={20} /> Buy {album.price}</span>
                        </Button>
                    )
                )}
                
                {onToggleAlbumLike && (
                    <button 
                        onClick={() => onToggleAlbumLike(album.id)}
                        className={`p-3 rounded-xl border transition-all ${isAlbumLiked ? 'border-shellff-purple text-shellff-purple bg-shellff-purple/10' : 'border-shellff-gray text-shellff-neutral hover:text-white hover:border-shellff-purple'}`}
                    >
                        <Heart size={20} fill={isAlbumLiked ? "currentColor" : "none"} />
                    </button>
                )}
            </div>
            
            <div className="flex flex-wrap items-center gap-4 text-xs text-shellff-neutral font-mono mt-2">
                <span className="flex items-center gap-1"><Disc size={14} /> Source: {isNative ? `Native (${album.barcode})` : album.source?.toUpperCase()}</span>
                {album.ipfsCid && (
                    <a href={`https://ipfs.io/ipfs/${album.ipfsCid}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-shellff-teal hover:underline">
                        <Globe size={14} /> View on IPFS (Web3 Storage)
                    </a>
                )}
            </div>
        </div>
      </div>

      {/* Content List (Tracks / Chapters) */}
      <div className="bg-shellff-surface/50 border border-shellff-gray/50 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-shellff-gray/50 flex text-xs text-shellff-neutral font-medium uppercase tracking-wider">
            <span className="w-8">#</span>
            <span className="flex-1">Title</span>
            <span className="w-16"></span>
            <span className="w-16 text-right">Time</span>
        </div>
        <div>
            {albumTracks.length > 0 ? albumTracks.map((track, idx) => {
                const isLiked = likedTrackIds.includes(track.id);
                // Active Track Logic
                const isTrackPlaying = currentTrackId === track.id && isPlaying;
                const isCurrent = currentTrackId === track.id;

                return (
                    <div 
                        key={track.id}
                        onClick={() => onPlay(track, albumTracks)} 
                        className={`group px-6 py-3.5 flex items-center cursor-pointer transition-all border-b border-shellff-gray/20 last:border-0 
                        ${isCurrent ? 'bg-shellff-purple/15 border-l-2 border-l-shellff-teal' : 'hover:bg-white/5 border-l-2 border-l-transparent'}`}
                    >
                        <span className={`w-8 font-mono text-sm flex items-center justify-center ${isCurrent ? 'text-shellff-teal' : 'text-shellff-neutral group-hover:hidden'}`}>
                            {isTrackPlaying ? (
                                <BarChart2 size={16} className="animate-pulse" />
                            ) : isCurrent ? (
                                <Play size={14} fill="currentColor"/>
                            ) : (
                                idx + 1
                            )}
                        </span>
                        <span className={`w-8 hidden items-center justify-center ${isCurrent ? 'hidden' : 'group-hover:flex'}`}>
                            <Play size={14} className="text-shellff-teal" fill="currentColor" />
                        </span>

                        <div className="flex-1 ml-2">
                            <h4 className={`font-medium text-sm transition-colors ${isCurrent ? 'text-shellff-teal' : 'text-white group-hover:text-shellff-teal'}`}>{track.title}</h4>
                            <span 
                                className={`text-xs text-shellff-neutral ${onViewArtist ? 'hover:text-white hover:underline cursor-pointer' : ''}`}
                                onClick={(e) => {
                                    if(onViewArtist) { e.stopPropagation(); onViewArtist({ id: album.artistId || '', name: album.artist } as Artist); }
                                }}
                            >
                                {track.artist}
                            </span>
                        </div>
                        <div className="w-16 text-center">
                            {onToggleLike && (
                                <button 
                                    onClick={(e) => { e.stopPropagation(); onToggleLike(track.id); }}
                                    className={`${isLiked ? 'text-shellff-purple opacity-100' : 'text-shellff-neutral opacity-0 group-hover:opacity-100'} hover:scale-110 transition-all`}
                                >
                                    <Heart size={16} fill={isLiked ? "currentColor" : "none"} />
                                </button>
                            )}
                        </div>
                        <div className="w-16 text-right text-xs text-shellff-neutral font-mono">
                            {Math.floor(track.duration / 60)}:{Math.floor(track.duration % 60).toString().padStart(2, '0')}
                        </div>
                    </div>
                );
            }) : (
                <div className="p-8 text-center text-shellff-neutral text-sm">
                    No {(album.type || 'ALBUM').toLowerCase() === 'audiobook' ? 'chapters' : 'tracks'} found.
                </div>
            )}
        </div>
      </div>

      {/* Purchase Modal */}
      <Modal isOpen={showPurchaseModal} onClose={() => {setShowPurchaseModal(false); setPurchaseError(null);}} title="Purchase Content">
         <div className="text-center space-y-6">
            <div className={`mx-auto rounded-xl overflow-hidden shadow-lg mb-4 h-24 w-24`}>
                <img src={album.coverArt} className="h-full w-full object-cover" />
            </div>
            <div>
                <h3 className="text-lg font-bold text-white">{album.title}</h3>
                <p className="text-shellff-teal">{album.price}</p>
            </div>
            
            <p className="text-sm text-shellff-neutral px-4">
                You are about to purchase this {(album.type || 'ALBUM').toLowerCase()}. Funds will be deducted from your Purchases Wallet.
            </p>

            {activeBoost && (
                <div className="p-3 bg-shellff-teal/10 border border-shellff-teal/30 rounded-lg text-xs text-shellff-teal flex items-center justify-center gap-2">
                    <Zap size={14}/> Grants {activeBoost.multiplier}x Mining Boost for {activeBoost.durationDays} days!
                </div>
            )}

            {isSpotlight && (
                <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg text-xs text-yellow-500 flex items-center justify-center gap-2">
                    <Award size={14}/> Required to unlock Patron Status.
                </div>
            )}

            {purchaseError && (
                <div className="bg-red-500/10 border border-red-500 text-red-500 text-xs p-3 rounded-lg">
                    {purchaseError}
                </div>
            )}

            <div className="flex gap-3 justify-center pt-2">
                <Button variant="ghost" onClick={() => setShowPurchaseModal(false)}>Cancel</Button>
                <Button onClick={handleBuyClick} isLoading={isPurchasing}>Confirm Payment</Button>
            </div>
         </div>
      </Modal>
    </div>
  );
};