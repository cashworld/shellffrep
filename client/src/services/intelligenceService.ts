
import { apiClient } from './api';
import { Track } from "../types";

/**
 * Shellff Cortex - Internal Intelligence Layer
 * Zero-dependency AI services running locally.
 */

// --- CONTENT MODERATION ---
export const checkContentModeration = async (title: string, description: string): Promise<{ safe: boolean; reason?: string }> => {
    try {
        return await apiClient.post<{ safe: boolean; reason?: string }>('/ai/moderation', { title, description });
    } catch (error) {
        // Permissive fallback for demo
        return { safe: true }; 
    }
}

// --- INTELLIGENT DISCOVERY ---
export const getAiRecommendations = async (mood: string, availableTracks: Track[]): Promise<Track[]> => {
  try {
    const results = await apiClient.post<any[]>('/ai/smart-match', { 
        prompt: mood 
    });
    
    if (Array.isArray(results) && results.length > 0) {
        return results.map((item, idx) => ({
            id: item.id || `ai-rec-${Date.now()}-${idx}`,
            title: item.title || 'Unknown Title',
            artist: item.artist || 'Unknown Artist',
            artistName: item.artist || 'Unknown Artist',
            source: item.source || 'native',
            externalId: item.externalId,
            audioUrl: item.audioUrl,
            albumArt: item.albumArt || `https://ui-avatars.com/api/?name=${encodeURIComponent(item.title)}&background=random&color=fff`,
            duration: item.duration || 0,
            genre: 'Cortex Pick'
        }));
    }

    const lowerMood = mood.toLowerCase();
    return availableTracks.filter(t => 
        t.genre?.toLowerCase().includes(lowerMood) || 
        t.title.toLowerCase().includes(lowerMood)
    ).slice(0, 5);

  } catch (error) {
    // Graceful fallback to simple search
    const lowerMood = mood.toLowerCase();
    return availableTracks.filter(t => 
        t.genre?.toLowerCase().includes(lowerMood) || 
        t.title.toLowerCase().includes(lowerMood)
    ).slice(0, 5);
  }
};

// --- PLAYLIST GENERATION ---
export const generatePlaylistDetails = async (promptInput: string, availableTracks: Track[]): Promise<{ title: string; description: string; trackIds: string[] }> => {
  try {
    return await apiClient.post<{ title: string; description: string; trackIds: string[] }>('/ai/playlist', { 
        prompt: promptInput 
    });
  } catch (error) {
    // Heuristic fallback
    const title = promptInput.length > 20 ? promptInput.substring(0, 20) + "..." : promptInput;
    return { 
        title: `Cortex: ${title}`, 
        description: "Generated via local heuristic backup.", 
        trackIds: availableTracks.slice(0, 5).map(t => t.id) 
    };
  }
};
