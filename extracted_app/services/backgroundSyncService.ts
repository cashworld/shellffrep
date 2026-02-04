
import { libraryService } from './libraryService';
import { notificationService } from './notificationService';
import { authService } from './authService';

const QUEUE_KEY = 'shellff_offline_queue';

interface OfflineAction {
  id: string;
  type: 'LIKE_TRACK' | 'CREATE_PLAYLIST' | 'ADD_TO_PLAYLIST';
  payload: any;
  timestamp: number;
}

export const backgroundSyncService = {
  getQueue: (): OfflineAction[] => {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    } catch { return []; }
  },

  enqueue: (type: OfflineAction['type'], payload: any) => {
    const queue = backgroundSyncService.getQueue();
    const action: OfflineAction = {
      id: `act-${Date.now()}`,
      type,
      payload,
      timestamp: Date.now()
    };
    queue.push(action);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    
    console.log(`[BackgroundSync] Enqueued action: ${type}`);

    if ('serviceWorker' in navigator && 'SyncManager' in window) {
      navigator.serviceWorker.ready.then((sw) => {
        return (sw as any).sync.register('sync-offline-actions');
      }).catch(err => console.warn('Background Sync registration failed:', err));
    }
  },

  sync: async () => {
    const queue = backgroundSyncService.getQueue();
    if (queue.length === 0) return;

    const user = await authService.getProfile();
    if (!user) {
        console.warn("[BackgroundSync] Cannot sync: User not authenticated.");
        return;
    }
    const userId = user.id;

    console.log(`[BackgroundSync] Processing ${queue.length} items...`);
    const failed: OfflineAction[] = [];
    let successCount = 0;

    for (const action of queue) {
      try {
        switch (action.type) {
          case 'LIKE_TRACK':
            await libraryService.toggleLike(userId, action.payload.trackId); 
            break;
          case 'CREATE_PLAYLIST':
            await libraryService.createPlaylist(userId, action.payload.playlist);
            break;
          case 'ADD_TO_PLAYLIST':
            await libraryService.addTrackToPlaylist(userId, action.payload.playlistId, action.payload.trackId);
            break;
        }
        successCount++;
      } catch (e) {
        console.error('Sync failed for item', action, e);
        failed.push(action);
      }
    }

    localStorage.setItem(QUEUE_KEY, JSON.stringify(failed));
    
    if (successCount > 0) {
       notificationService.emit({
           id: `sync-${Date.now()}`,
           type: 'success',
           title: 'Back Online',
           message: `${successCount} pending actions synchronized.`,
           timestamp: 'Just now',
           read: false
       });
    }
  }
};
