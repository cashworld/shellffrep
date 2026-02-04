
import React, { useEffect, useState } from 'react';
import { Play, CheckCircle, Music, Disc, ChevronLeft, Mic2, Heart, Pause, UserPlus, UserCheck, Shield, Flag } from 'lucide-react';
import { Button } from '../components/Button';
import { AlbumCard } from '../components/AlbumCard';
import { Artist, Album, Track } from '../types';
import { catalogService } from '../services/catalogService';
import { feedService } from '../services/feedService';
import { userService } from '../services/userService';

interface ArtistDetailProps {
  artist: Artist;
  onPlay: (track: Track, queue?: Track[]) => void;
  onViewAlbum: (album: Album) => void;
  onBack: () => void;
  currentTrackId?: string;
  isPlaying?: boolean;
}

export const ArtistDetail: React.FC<ArtistDetailProps> = ({ 
    artist, 
    onPlay, 
    onViewAlbum, 
    onBack,
    currentTrackId,
    isPlaying = false
}) => {
  const [details, setDetails] = useState<Artist>(artist);
  const [topTracks, setTopTracks] = useState<Track[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);

  useEffect(() => {
      setDetails(artist); // Reset on ID change
      setIsFollowing(feedService.isFollowing(artist.id));
  }, [artist.id]);

  useEffect(() => {
      // Fetch artist discography
      const loadData = async () => {
          setIsLoading(true);
          try {
              if (!details.bio || !details.coverImage || !details.genres) {
                  const fullProfile = await catalogService.getArtistById(artist.id);
                  if (fullProfile) {
                      setDetails(fullProfile);
                  }
              }

              if (artist.name) {
                  const results = await catalogService.search(artist.name);
                  const artistTracks = (results?.tracks || []).filter(t => t.artist === artist.name);
                  const artistAlbums = (results?.albums || []).filter(a => a.artist === artist.name);
                  
                  setTopTracks(artistTracks.slice(0, 5));
                  setAlbums(artistAlbums);
              }
          } catch (e) {
              console.error(e);
          } finally {
              setIsLoading(false);
          }
      };
      loadData();
  }, [artist.id, artist.name]);

  const handlePlayArtist = () => {
      if (topTracks.length > 0) {
          onPlay(topTracks[0], topTracks);
      }
  };

  const handleFollowToggle = async () => {
      if (isFollowing) {
          await feedService.unfollowUser(artist.id);
          setIsFollowing(false);
      } else {
          await feedService.followUser(artist.id);
          setIsFollowing(true);
      }
  };

  const handleBlock = async () => {
      if (confirm(`Block ${artist.name}? You won't see their content anymore.`)) {
          await userService.blockUser(artist.id);
          onBack();
      }
  };

  const handleReport = async () => {
      const reason = prompt("Reason for reporting:");
      if (reason) {
          await userService.reportUser(artist.id, reason);
          alert("Report submitted.");
      }
  };

  const formatDuration = (seconds: number) => {
      if (!seconds) return '0:00';
      const m = Math.floor(seconds / 60);
      const s = Math.floor(seconds % 60).toString().padStart(2, '0');
      return `${m}:${s}`;
  };

  const displayCover = details.coverImage || 'https://picsum.photos/1600/800';
  const displayAvatar = details.avatar || `https://ui-avatars.com/api/?name=${details.name}&background=random`;
  const displayBio = details.bio || 'No biography available.';
  const displayGenres = details.genres || [];

  return (
    <div className="animate-fade-in pb-20">
        <button onClick={onBack} className="text-sm text-shellff-neutral hover:text-white mb-6 flex items-center gap-2">
            <ChevronLeft size={16}/> Back
        </button>

        {/* Artist Header */}
        <div className="relative rounded-3xl overflow-hidden mb-10 border border-shellff-gray group">
            {/* Banner Background */}
            <div className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105" 
                 style={{ backgroundImage: `url(${displayCover})` }}>
                <div className="absolute inset-0 bg-gradient-to-t from-shellff-dark via-shellff-dark/80 to-transparent"></div>
                <div className="absolute inset-0 bg-gradient-to-r from-shellff-dark via-shellff-dark/50 to-transparent"></div>
            </div>

            <div className="relative z-10 p-8 md:p-12 flex flex-col md:flex-row items-end gap-8">
                <div className="relative">
                    <img src={displayAvatar} alt={details.name} className="w-32 h-32 md:w-48 md:h-48 rounded-full border-4 border-shellff-dark shadow-2xl object-cover" />
                    {details.verified && (
                        <div className="absolute bottom-2 right-2 bg-shellff-dark rounded-full p-1 border border-shellff-gray">
                            <CheckCircle size={24} className="text-blue-400 fill-current" />
                        </div>
                    )}
                </div>
                
                <div className="flex-1 mb-2">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 mb-2">
                            <span className="px-3 py-1 bg-shellff-teal/20 text-shellff-teal text-xs font-bold rounded-full uppercase tracking-widest border border-shellff-teal/30">Artist</span>
                            {details.verified && <span className="px-3 py-1 bg-blue-500/20 text-blue-400 text-xs font-bold rounded-full uppercase tracking-widest border border-blue-500/30">Verified</span>}
                        </div>
                        
                        <div className="flex gap-2">
                             <button onClick={handleReport} className="text-shellff-neutral hover:text-yellow-500 p-2" title="Report">
                                 <Flag size={16}/>
                             </button>
                             <button onClick={handleBlock} className="text-shellff-neutral hover:text-red-500 p-2" title="Block">
                                 <Shield size={16}/>
                             </button>
                        </div>
                    </div>
                    <h1 className="text-5xl md:text-7xl font-display font-bold text-white mb-4 leading-none">{details.name}</h1>
                    <p className="text-shellff-neutral max-w-2xl text-sm md:text-base leading-relaxed line-clamp-2 md:line-clamp-none">
                        {displayBio}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-4">
                        {displayGenres.map(g => (
                            <span key={g} className="text-xs bg-shellff-surface border border-shellff-gray px-3 py-1 rounded-full text-white">{g}</span>
                        ))}
                    </div>
                </div>

                <div className="flex gap-4 shrink-0">
                    <Button size="lg" className="rounded-full shadow-glow-purple px-8" onClick={handlePlayArtist} disabled={topTracks.length === 0}>
                        <span className="flex items-center gap-2">
                            <Play fill="currentColor" /> Play
                        </span>
                    </Button>
                    <Button 
                        size="lg" 
                        variant="secondary" 
                        className={`rounded-full px-6 transition-all ${isFollowing ? 'bg-shellff-purple/10 border-shellff-purple text-shellff-purple' : ''}`}
                        onClick={handleFollowToggle}
                    >
                        <span className="flex items-center gap-2">
                            {isFollowing ? <UserCheck size={20} /> : <UserPlus size={20} />} 
                            {isFollowing ? 'Following' : 'Follow'}
                        </span>
                    </Button>
                </div>
            </div>
        </div>

        {/* Content */}
        <div className="space-y-12">
            {/* Top Tracks */}
            {topTracks.length > 0 && (
                <section>
                    <h3 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
                        <Music size={24} className="text-shellff-purple" /> Popular Tracks
                    </h3>
                    <div className="space-y-2">
                        {topTracks.map((track, idx) => {
                            const isTrackPlaying = currentTrackId === track.id && isPlaying;
                            return (
                                <div 
                                    key={track.id} 
                                    onClick={() => onPlay(track, topTracks)}
                                    className={`group flex items-center gap-4 p-3 rounded-xl cursor-pointer border transition-all ${isTrackPlaying ? 'bg-shellff-surface border-shellff-purple/50' : 'border-transparent hover:bg-shellff-surface hover:border-shellff-gray'}`}
                                >
                                    <div className="w-8 text-center font-mono text-shellff-neutral group-hover:text-white text-sm">
                                        {isTrackPlaying ? <div className="h-4 w-4 mx-auto animate-pulse bg-shellff-purple rounded-full" /> : idx + 1}
                                    </div>
                                    <div className="relative h-12 w-12 rounded bg-shellff-gray overflow-hidden">
                                        <img src={track.albumArt} className="h-full w-full object-cover" />
                                        <div className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity ${isTrackPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                                            {isTrackPlaying ? <Pause size={16} fill="white" className="text-white"/> : <Play size={16} fill="white" className="text-white"/>}
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className={`font-bold text-sm ${isTrackPlaying ? 'text-shellff-purple' : 'text-white'}`}>{track.title}</h4>
                                        <p className="text-xs text-shellff-neutral">{formatDuration(track.duration)}</p>
                                    </div>
                                    <button className="p-2 text-shellff-neutral hover:text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Heart size={18} />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Discography */}
            {albums.length > 0 && (
                <section>
                    <h3 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
                        <Disc size={24} className="text-shellff-teal" /> Discography
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
                        {albums.map(album => (
                            <AlbumCard 
                                key={album.id} 
                                album={album} 
                                onClick={() => onViewAlbum(album)} 
                                isPlaying={isPlaying && currentTrackId ? album.tracks.includes(currentTrackId) : false}
                                isCurrent={false}
                            />
                        ))}
                    </div>
                </section>
            )}

            {topTracks.length === 0 && albums.length === 0 && !isLoading && (
                <div className="py-20 text-center text-shellff-neutral border border-dashed border-shellff-gray rounded-2xl">
                    <Mic2 size={48} className="mx-auto mb-4 opacity-20" />
                    <p>No releases found for this artist.</p>
                </div>
            )}
        </div>
    </div>
  );
};
