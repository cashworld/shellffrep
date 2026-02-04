


import { Track, FeatureFlags } from '../types';
import { offlineStorage } from './offlineStorage';

// Fix: Hardcoded market to true for immediate visibility
const DEFAULT_FLAGS: FeatureFlags = {
    s2e: true,
    usd_s2e: true,
    registration: true,
    crypto_withdrawals: false,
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
    soundcloud_integration: false
};

const getFlags = (): FeatureFlags => {
    try {
        const stored = localStorage.getItem('shellff_feature_flags');
        return stored ? { ...DEFAULT_FLAGS, ...JSON.parse(stored) } : DEFAULT_FLAGS;
    } catch {
        return DEFAULT_FLAGS;
    }
};

export const downloadTrack = async (track: Track): Promise<boolean> => {
  const flags = getFlags();

  if (!flags.offline_mode) {
      alert("Offline mode is disabled by Admin.");
      return false;
  }

  console.log(`[DownloadService] Starting download for: ${track.title} (${track.source})`);
  
  try {
      if (track.source === 'youtube') {
          if (!flags.offline_external) {
              alert("Admin has disabled offline downloads for external content.");
              return false;
          }
          console.log('[DownloadService] Simulating external download...');
          await new Promise(r => setTimeout(r, 2000));
          const dummyBlob = new Blob(["mock-external-content"], { type: 'text/plain' });
          await offlineStorage.saveTrack(track, dummyBlob);
          return true;
      }

      const response = await fetch(track.audioUrl || '');
      if (!response.ok) throw new Error('Network error');
      
      const blob = await response.blob();
      await offlineStorage.saveTrack(track, blob);
      
      console.log(`[DownloadService] Download complete: ${track.title}`);
      return true;
  } catch (e) {
      console.error('[DownloadService] Failed:', e);
      return false;
  }
};

export const removeDownload = async (trackId: string): Promise<boolean> => {
  try {
      await offlineStorage.removeTrack(trackId);
      return true;
  } catch (e) {
      return false;
  }
};

export const getDownloadedTrackIds = async (): Promise<string[]> => {
  return await offlineStorage.getAllTrackIds();
};

export const getOfflineAudioUrl = async (trackId: string): Promise<string | null> => {
    const record = await offlineStorage.getTrack(trackId);
    if (record) {
        if (record.metadata.source === 'youtube') {
            return null; 
        }
        return URL.createObjectURL(record.blob);
    }
    return null;
};

export const isTrackDownloaded = async (trackId: string): Promise<boolean> => {
  const ids = await offlineStorage.getAllTrackIds();
  return ids.includes(trackId);
};