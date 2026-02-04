
import { Track, Playlist } from '../types';
import { MOCK_TRACKS } from '../constants';
import { apiClient } from './api';
import { localContentService } from './localContentService';

// Helper to resolve Track IDs to objects (used for LocalStorage fallback)
const resolveTracks = (ids: string[]): Track[] => {
    return ids.map(id => MOCK_TRACKS.find(t => t.id === id)).filter(Boolean) as Track[];
};

export const libraryService = {
  
  // --- COLLECTION (Owned) ---
  getCollection: async (userId: string): Promise<string[]> => {
      const key = `shellff_collection_${userId}`;
      try {
          const ids = await apiClient.get<string[]>('/library/collection');
          if (Array.isArray(ids)) {
              localStorage.setItem(key, JSON.stringify(ids));
              return ids;
          }
          return [];
      } catch (e) {
          try {
              const cached = JSON.parse(localStorage.getItem(key) || '[]');
              return Array.isArray(cached) ? cached : [];
          } catch { return []; }
      }
  },

  // --- LIKES ---
  getLikedTrackIds: async (userId: string): Promise<string[]> => {
    const key = `shellff_likes_${userId}`;
    const localKey = `shellff_local_likes_${userId}`;
    
    try {
        // Get internal IDs
        const ids = await apiClient.get<string[]>('/library/likes?type=TRACK');
        if (Array.isArray(ids)) {
            localStorage.setItem(key, JSON.stringify(ids));
        }
        
        // Get local tracks
        const localIds: string[] = JSON.parse(localStorage.getItem(localKey) || '[]');

        return [...(Array.isArray(ids) ? ids : []), ...localIds];
    } catch (e) {
        try {
            const cached = JSON.parse(localStorage.getItem(key) || '[]');
            const localIds: string[] = JSON.parse(localStorage.getItem(localKey) || '[]');
            return [...(Array.isArray(cached) ? cached : []), ...localIds];
        } catch { return []; }
    }
  },

  getAllLikedTracks: async (userId: string): Promise<Track[]> => {
      const ids = await libraryService.getLikedTrackIds(userId);
      const internalTracks = ids.map(id => MOCK_TRACKS.find(t => t.id === id)).filter(Boolean) as Track[];
      
      let localTracks: Track[] = [];
      try {
          localTracks = await localContentService.getAllTracks();
      } catch (e) { console.warn("Failed to load local tracks", e); }
      
      const likedLocalTracks = localTracks.filter(t => ids.includes(t.id));
      
      const map = new Map<string, Track>();
      [...internalTracks, ...likedLocalTracks].forEach(t => map.set(t.id, t));
      
      return Array.from(map.values());
  },

  getLikedAlbumIds: async (userId: string): Promise<string[]> => {
    const key = `shellff_album_likes_${userId}`;
    try {
        const ids = await apiClient.get<string[]>('/library/likes?type=ALBUM');
        if (Array.isArray(ids)) {
            localStorage.setItem(key, JSON.stringify(ids));
            return ids;
        }
        return [];
    } catch (e) {
        try {
            const cached = JSON.parse(localStorage.getItem(key) || '[]');
            return Array.isArray(cached) ? cached : [];
        } catch { return []; }
    }
  },

  toggleLike: async (userId: string, target: string | Track, type: 'TRACK' | 'ALBUM' = 'TRACK'): Promise<string[]> => {
    const targetId = typeof target === 'string' ? target : target.id;
    const isLocal = targetId.startsWith('local-');

    if (type === 'TRACK') {
        const key = `shellff_likes_${userId}`;
        const localKey = `shellff_local_likes_${userId}`;

        if (isLocal) {
            let localLikes: string[] = JSON.parse(localStorage.getItem(localKey) || '[]');
            if (localLikes.includes(targetId)) {
                localLikes = localLikes.filter(id => id !== targetId);
            } else {
                localLikes.push(targetId);
            }
            localStorage.setItem(localKey, JSON.stringify(localLikes));
            return await libraryService.getLikedTrackIds(userId);
        }

        let likes = [];
        try { likes = JSON.parse(localStorage.getItem(key) || '[]'); } catch {}
        const index = likes.indexOf(targetId);
        const newLikes = index > -1 ? likes.filter((id: string) => id !== targetId) : [targetId, ...likes];
        localStorage.setItem(key, JSON.stringify(newLikes));

        try { await apiClient.post('/library/likes', { targetId, type }); } catch (e) { console.warn("Sync like failed", e); }
        
        const localLikes: string[] = JSON.parse(localStorage.getItem(localKey) || '[]');
        return [...newLikes, ...localLikes];
    }

    const key = `shellff_album_likes_${userId}`;
    let likes = JSON.parse(localStorage.getItem(key) || '[]');
    const index = likes.indexOf(targetId);
    const newLikes = index > -1 ? likes.filter((id: string) => id !== targetId) : [targetId, ...likes];
    localStorage.setItem(key, JSON.stringify(newLikes));
    try { await apiClient.post('/library/likes', { targetId, type }); } catch {}
    
    return newLikes;
  },

  // --- PLAYLISTS ---
  getPlaylists: async (userId: string): Promise<Playlist[]> => {
     const key = `shellff_playlists_${userId}`;
     try {
         const remote = await apiClient.get<any[]>('/library/playlists');
         if (Array.isArray(remote)) {
             const mapped = remote.map(p => ({
                 id: p.id,
                 title: p.title,
                 description: p.description,
                 coverArt: p.coverArt,
                 createdBy: p.creatorId === userId ? 'me' : p.creatorId,
                 isAiGenerated: p.isAiGenerated,
                 trackIds: p.tracks?.map((t: any) => t.id) || [],
                 followers: p.followers || 0,
                 isFollowed: false,
                 collaborators: p.collaborators || []
             }));
             localStorage.setItem(key, JSON.stringify(mapped));
             return mapped;
         }
         return [];
     } catch (e) {
         try {
            const stored = JSON.parse(localStorage.getItem(key) || '[]');
            return Array.isArray(stored) ? stored : [];
         } catch { return []; }
     }
  },

  getFollowedPlaylists: async (userId: string): Promise<Playlist[]> => {
      try {
          const remote = await apiClient.get<any[]>('/library/playlists/followed');
          return remote.map(p => ({
              id: p.id,
              title: p.title,
              description: p.description,
              coverArt: p.coverArt,
              createdBy: p.creatorId || 'unknown',
              isAiGenerated: p.isAiGenerated,
              trackIds: p.tracks?.map((t: any) => t.id) || [],
              followers: p.followers || 1,
              isFollowed: true
          }));
      } catch (e) { return []; }
  },

  followPlaylist: async (playlistId: string): Promise<boolean> => {
      try {
          await apiClient.post(`/library/playlists/${playlistId}/follow`, {});
          return true;
      } catch (e) { return false; }
  },

  unfollowPlaylist: async (playlistId: string): Promise<boolean> => {
      try {
          await apiClient.delete(`/library/playlists/${playlistId}/follow`);
          return true;
      } catch (e) { return false; }
  },

  createPlaylist: async (userId: string, playlist: Playlist): Promise<Playlist[]> => {
      const current = await libraryService.getPlaylists(userId);
      const updated = [...current, playlist];
      const key = `shellff_playlists_${userId}`;
      localStorage.setItem(key, JSON.stringify(updated));

      try {
          await apiClient.post('/library/playlists', {
              title: playlist.title,
              description: playlist.description,
              coverArt: playlist.coverArt,
              trackIds: playlist.trackIds
          });
      } catch (e) { console.error(e); }

      return updated;
  },

  deletePlaylist: async (userId: string, id: string): Promise<Playlist[]> => {
      const current = await libraryService.getPlaylists(userId);
      const updated = current.filter(p => p.id !== id);
      const key = `shellff_playlists_${userId}`;
      localStorage.setItem(key, JSON.stringify(updated));

      try {
          await apiClient.delete(`/library/playlists/${id}`);
      } catch (e) { console.error(e); }

      return updated;
  },

  addTrackToPlaylist: async (userId: string, playlistId: string, trackId: string): Promise<Playlist[]> => {
      const current = await libraryService.getPlaylists(userId);
      const updated = current.map(p => {
          if (p.id === playlistId && !p.trackIds.includes(trackId)) {
              return { ...p, trackIds: [...p.trackIds, trackId] };
          }
          return p;
      });
      const key = `shellff_playlists_${userId}`;
      localStorage.setItem(key, JSON.stringify(updated));

      if (!trackId.startsWith('local-')) {
          try {
              await apiClient.post(`/library/playlists/${playlistId}/tracks`, { trackId });
          } catch (e) { console.error(e); }
      }

      return updated;
  },

  addCollaborator: async (playlistId: string, userId: string) => {
      return apiClient.post(`/library/playlists/${playlistId}/collaborators`, { userId });
  },

  removeCollaborator: async (playlistId: string, userId: string) => {
      return apiClient.delete(`/library/playlists/${playlistId}/collaborators/${userId}`);
  },

  getHistory: async (userId: string): Promise<Track[]> => {
      const key = `shellff_history_${userId}`;
      try {
          const history = await apiClient.get<Track[]>('/library/history');
          if (Array.isArray(history)) {
              const mapped = history.map(t => ({ ...t, source: t.source || 'native' }));
              return mapped;
          }
          return [];
      } catch (e) {
          try {
            const ids = JSON.parse(localStorage.getItem(key) || '[]');
            return resolveTracks(Array.isArray(ids) ? ids : []);
          } catch { return []; }
      }
  },

  addToHistory: async (userId: string, track: Track): Promise<Track[]> => {
      const key = `shellff_history_${userId}`;
      let currentIds: string[] = [];
      try {
          currentIds = JSON.parse(localStorage.getItem(key) || '[]');
          if (!Array.isArray(currentIds)) currentIds = [];
      } catch {}
      
      const newIds = [track.id, ...currentIds.filter((id: string) => id !== track.id)].slice(0, 50);
      localStorage.setItem(key, JSON.stringify(newIds));

      if (!track.id.startsWith('local-')) {
          try {
              await apiClient.post('/library/history', { trackId: track.id });
          } catch (e) {}
      }

      return resolveTracks(newIds);
  }
};
