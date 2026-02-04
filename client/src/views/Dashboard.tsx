
import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, TrendingUp, Music, Disc, Cloud, Shield, Award, Zap, ChevronRight as ArrowIcon } from 'lucide-react';
import { Button } from '../components/Button';
import { Track, Album, HeroSlide, StorefrontSegment, User, Artist } from '../types';
import { catalogService } from '../services/catalogService';
import { SegmentCarousel } from '../components/SegmentCarousel';
import { MOCK_ALBUMS, MOCK_TRACKS } from '../constants';
import { ListenerDashboard } from './dashboard/ListenerDashboard';

interface DashboardProps {
  onPlay: (track: Track, queue?: Track[]) => void;
  onViewAlbum: (album: Album) => void;
  currentTrack?: Track | null;
  isPlaying?: boolean;
  onNavigate: (view: any, params?: any) => void;
  user: User;
}

export const Dashboard: React.FC<DashboardProps> = ({ onPlay, onViewAlbum, currentTrack, isPlaying, onNavigate, user }) => {
  // ROUTING LOGIC: If listener, show new design. If Creator/Shop/Admin, show legacy metrics dashboard (for now).
  if (user.role === 'listener' || (user.role === 'admin' && window.location.hash === '#listener_view')) {
      return (
          <ListenerDashboard 
            user={user}
            onPlay={onPlay}
            onViewAlbum={onViewAlbum}
            onViewArtist={(artist: Artist) => onNavigate('artist_detail', { id: artist.id })} // Adapt navigation
            onNavigate={onNavigate}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
          />
      );
  }

  // --- LEGACY / CREATOR DASHBOARD BELOW ---

  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  const [segments, setSegments] = useState<StorefrontSegment[]>([]);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
      catalogService.getStorefront('DASHBOARD').then((data) => {
          setHeroSlides(data.hero);
          setSegments(data.segments);
          setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = setInterval(() => {
        setCurrentSlideIndex(prev => (prev + 1) % heroSlides.length);
    }, 8000); 
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  const nextSlide = () => {
    setCurrentSlideIndex((prev) => (prev + 1) % heroSlides.length);
  };

  const prevSlide = () => {
    setCurrentSlideIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  };

  const currentSlide = heroSlides[currentSlideIndex];

  const filteredSegments = segments.filter(seg => {
      if (!user?.contentPreferences) return true;
      const prefs = user.contentPreferences;
      if (seg.type === 'MUSIC' && !prefs.music) return false;
      if (seg.type === 'MOVIE' && !prefs.movies) return false;
      if (seg.type === 'AUDIOBOOK' && !prefs.audiobooks) return false;
      return true;
  });

  if (loading) return (
    <div className="flex-1 flex flex-col items-center justify-center p-20 animate-pulse min-h-[60vh]">
        <div className="relative w-16 h-16 mb-4">
            <div className="absolute inset-0 border-4 border-shellff-purple/20 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-shellff-purple rounded-full border-t-transparent animate-spin"></div>
        </div>
        <p className="text-shellff-neutral font-medium">Syncing Shellff Catalog...</p>
    </div>
  );

  return (
    <div className="space-y-12 animate-fade-in pb-20">
      
      {/* Hero Carousel */}
      {currentSlide && (
          <section className="relative w-full h-[450px] overflow-hidden rounded-3xl border border-shellff-gray shadow-2xl group transition-all duration-700 bg-shellff-dark">
              <div 
                className="absolute inset-0 bg-cover bg-center transition-transform duration-1000 scale-105 group-hover:scale-110"
                style={{ backgroundImage: `url('${currentSlide.image}')` }}
              >
                  <img src={currentSlide.image} className="hidden" />
              </div>
              
              <div className="absolute inset-0 bg-gradient-to-t from-shellff-dark via-shellff-dark/40 to-transparent opacity-90" />
              {currentSlide.type === 'welcome' && (
                  <div className="absolute inset-0 bg-gradient-to-br from-shellff-purple/40 via-transparent to-shellff-teal/40 mix-blend-overlay" />
              )}
              
              <div className="relative z-10 h-full flex flex-col justify-end p-8 md:p-12 items-start">
                  {currentSlide.badge && (
                      <span className="bg-shellff-purple text-white text-[10px] font-bold px-3 py-1 rounded-full mb-4 uppercase tracking-widest shadow-glow-purple animate-slide-up">
                          {currentSlide.badge}
                      </span>
                  )}
                  <h1 className="text-4xl md:text-6xl font-display font-bold text-white mb-2 leading-tight max-w-3xl animate-slide-up">
                      {currentSlide.title}
                  </h1>
                  <p className="text-lg text-white/80 max-w-2xl mb-6 animate-slide-up" style={{ animationDelay: '0.1s' }}>
                      {currentSlide.description || currentSlide.subtitle}
                  </p>
                  
                  <div className="flex gap-4 animate-slide-up" style={{ animationDelay: '0.2s' }}>
                      <Button className="px-8" onClick={() => onNavigate(currentSlide.primaryCta.actionId)}>
                          {currentSlide.primaryCta.label}
                      </Button>
                      {currentSlide.secondaryCta && (
                          <Button variant="secondary" onClick={() => onNavigate(currentSlide.secondaryCta!.actionId)}>
                              {currentSlide.secondaryCta.label}
                          </Button>
                      )}
                  </div>
              </div>

              <button 
                  onClick={(e) => { e.stopPropagation(); prevSlide(); }}
                  className="absolute left-6 top-1/2 -translate-y-1/2 z-40 p-3 rounded-full bg-black/40 text-white hover:bg-shellff-purple hover:scale-110 transition-all border border-white/10 backdrop-blur-md opacity-0 group-hover:opacity-100 hidden md:flex"
              >
                  <ChevronLeft size={24} />
              </button>
              <button 
                  onClick={(e) => { e.stopPropagation(); nextSlide(); }}
                  className="absolute right-6 top-1/2 -translate-y-1/2 z-40 p-3 rounded-full bg-black/40 text-white hover:bg-shellff-purple hover:scale-110 transition-all border border-white/10 backdrop-blur-md opacity-0 group-hover:opacity-100 hidden md:flex"
              >
                  <ChevronRight size={24} />
              </button>

              <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-3 z-20">
                  {heroSlides.map((_, idx) => (
                      <div 
                          key={idx} 
                          onClick={() => setCurrentSlideIndex(idx)}
                          className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${idx === currentSlideIndex ? 'w-10 bg-shellff-teal shadow-glow-teal' : 'w-2 bg-white/30 hover:bg-white/50'}`}
                      ></div>
                  ))}
              </div>
          </section>
      )}

      {/* Dynamic Segments */}
      {filteredSegments.map((segment) => (
          <div key={segment.id} className="relative">
              {segment.layout === 'list' ? (
                  <section>
                      <div className="flex justify-between items-center mb-6">
                          <h3 className="text-2xl font-display font-bold text-white flex items-center gap-2">
                              {segment.title}
                              {segment.isAiCurated && <Zap size={18} className="text-shellff-teal" title="Personalized for you" />}
                          </h3>
                          <button 
                              className="text-sm text-shellff-teal hover:text-white font-medium transition-colors"
                              onClick={() => onNavigate('section_detail', { segmentId: segment.id })}
                          >
                              See all
                          </button>
                      </div>
                      <div className="bg-shellff-surface/50 border border-shellff-gray/50 rounded-2xl overflow-hidden p-2">
                          {segment.items.slice(0, 5).map((item: any, idx) => {
                              const isTrackPlaying = isPlaying && currentTrack?.id === item.id;
                              return (
                                  <div 
                                      key={item.id} 
                                      onClick={() => onPlay(item, segment.items as Track[])}
                                      className={`group px-4 py-3 flex items-center gap-4 cursor-pointer transition-colors rounded-xl hover:bg-white/5 ${isTrackPlaying ? 'bg-shellff-purple/10' : ''}`}
                                  >
                                      <span className="w-6 text-sm font-mono text-shellff-neutral flex justify-center">
                                          {isTrackPlaying ? <div className="w-1 h-4 bg-shellff-purple animate-pulse mx-auto"></div> : idx + 1}
                                      </span>
                                      <img src={item.albumArt || item.coverArt} className="h-10 w-10 rounded object-cover shadow-sm bg-shellff-dark" />
                                      <div className="flex-1 min-w-0">
                                          <h4 className={`font-bold text-sm truncate ${isTrackPlaying ? 'text-shellff-purple' : 'text-white group-hover:text-shellff-teal'}`}>{item.title}</h4>
                                          <p className="text-xs text-shellff-neutral truncate">{item.artist}</p>
                                      </div>
                                      <div className="text-xs text-shellff-neutral font-mono mr-2">
                                          {Math.floor(item.duration / 60)}:{(item.duration % 60).toString().padStart(2, '0')}
                                      </div>
                                  </div>
                              );
                          })}
                      </div>
                  </section>
              ) : (
                  <>
                      <SegmentCarousel 
                          title={segment.title}
                          items={segment.items}
                          type={segment.type}
                          isRandom={segment.isRandom}
                          onPlay={onPlay}
                          onViewAlbum={onViewAlbum}
                          currentTrack={currentTrack}
                          isPlaying={isPlaying}
                      />
                      <button 
                          className="absolute top-2 right-2 text-sm text-shellff-teal hover:text-white font-medium transition-colors z-20"
                          onClick={() => onNavigate('section_detail', { segmentId: segment.id })}
                      >
                          See all
                      </button>
                  </>
              )}
          </div>
      ))}
    </div>
  );
};
