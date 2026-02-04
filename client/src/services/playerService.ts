
import { Track, RepeatMode, PlayerState } from '../types';

const PLAYER_STATE_KEY = 'shellff_player_state';
const PROGRESS_KEY = 'shellff_playback_progress';

export const playerService = {
  // Get Next Track based on Queue, Repeat Mode
  getNextTrack: (
    currentTrack: Track,
    queue: Track[],
    repeatMode: RepeatMode
  ): Track | null => {
    if (queue.length === 0) return null;

    if (repeatMode === 'one') return currentTrack;

    const currentIndex = queue.findIndex(t => t.id === currentTrack.id);
    
    if (currentIndex === -1) return queue[0];

    if (currentIndex < queue.length - 1) {
      return queue[currentIndex + 1];
    } else {
      // End of queue
      if (repeatMode === 'all') return queue[0];
      return null; // Stop playback
    }
  },

  // Get Previous Track
  getPrevTrack: (
    currentTrack: Track,
    queue: Track[]
  ): Track | null => {
     if (queue.length === 0) return null;
     const currentIndex = queue.findIndex(t => t.id === currentTrack.id);
     
     if (currentIndex > 0) {
       return queue[currentIndex - 1];
     }
     // If at start, return the same track (standard behavior: restarts song)
     return queue[0];
  },

  // Shuffle Logic: Fisher-Yates that keeps current track at top if playing
  shuffleQueue: (queue: Track[], currentTrackId?: string | null): Track[] => {
    const shuffled = [...queue];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    if (currentTrackId) {
        const currentIdx = shuffled.findIndex(t => t.id === currentTrackId);
        if (currentIdx > -1) {
            const [current] = shuffled.splice(currentIdx, 1);
            shuffled.unshift(current);
        }
    }

    return shuffled;
  },

  // --- Persistence ---
  savePlayerState: (state: PlayerState) => {
    try {
      localStorage.setItem(PLAYER_STATE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to save player state', e);
    }
  },

  loadPlayerState: (): PlayerState | null => {
    try {
      const stored = localStorage.getItem(PLAYER_STATE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      console.warn('Failed to load player state', e);
      return null;
    }
  },

  // --- Progress Tracking (New for Dashboard) ---
  saveProgress: (trackId: string, currentTime: number, duration: number) => {
      try {
          const allProgress = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
          // Only save if progress is significant (> 5% and < 95%) to avoid finished tracks clogging
          const pct = (currentTime / duration) * 100;
          if (pct > 5 && pct < 95) {
              allProgress[trackId] = { currentTime, duration, timestamp: Date.now() };
          } else {
              delete allProgress[trackId]; // Remove if finished or just started
          }
          localStorage.setItem(PROGRESS_KEY, JSON.stringify(allProgress));
      } catch (e) {}
  },

  getProgress: (trackId: string) => {
      try {
          const allProgress = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
          return allProgress[trackId] || null;
      } catch { return null; }
  },

  getAllProgress: () => {
      try {
          return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
      } catch { return {}; }
  }
};
