
import { Track, Reaction, PartySession } from '../types';
import { apiClient } from './api';
import { notificationService } from './notificationService';

export const streamService = {
    
    logStart: async (track: Track, partyId?: string) => {
        try {
            await apiClient.post('/stream/track', {
                trackId: track.id,
                event: 'start',
                partyId // Include party context
            });
        } catch (e) {
            console.warn("Stream start log failed", e);
        }
    },

    logEnd: async (track: Track, durationPlayed: number): Promise<{ rewarded: boolean; amount?: number }> => {
        try {
            const response: any = await apiClient.post('/stream/track', {
                trackId: track.id,
                event: 'end',
                duration: durationPlayed
            });
            return {
                rewarded: response.rewarded,
                amount: response.amount
            };
        } catch (e) {
            console.warn("Stream end log failed", e);
            return { rewarded: false };
        }
    },

    sendHeartbeat: async (data: { trackId: string, deviceId: string, entropy: any }) => {
        try {
            return await apiClient.post<{ status: string, reason?: string }>('/stream/heartbeat', data);
        } catch (e) {
            return { status: 'error' };
        }
    },

    getStats: async () => {
        try {
            return await apiClient.get('/stream/stats');
        } catch (e) {
            return { totalStreams: 0 };
        }
    },

    // --- REACTION METHODS ---
    getReactions: async (trackId: string): Promise<Reaction[]> => {
        try {
            return await apiClient.get<Reaction[]>(`/stream/reactions/${trackId}`);
        } catch (e) { return []; }
    },

    postReaction: async (trackId: string, emoji: string, timestamp: number, isPremium: boolean): Promise<Reaction | null> => {
        try {
            const reaction = await apiClient.post<Reaction>('/stream/reaction', { trackId, emoji, timestamp, isPremium });
            // Emit socket event to notify others immediately
            notificationService.emitReaction(trackId, reaction);
            return reaction;
        } catch (e) {
            console.error("Failed to post reaction", e);
            return null;
        }
    },

    // --- PARTY METHODS ---
    createParty: async (trackId: string): Promise<PartySession | null> => {
        try {
            return await apiClient.post<PartySession>('/stream/party/create', { trackId });
        } catch (e) { return null; }
    },

    joinParty: (partyId: string) => {
        notificationService.joinParty(partyId);
    },

    leaveParty: (partyId: string) => {
        notificationService.leaveParty(partyId);
    },

    syncParty: (partyId: string, state: { timestamp: number, isPlaying: boolean, trackId: string }) => {
        notificationService.syncParty(partyId, state);
    }
};
