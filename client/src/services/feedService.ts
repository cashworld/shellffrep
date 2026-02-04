
import { Activity } from '../types';
import { apiClient } from './api';

// Local storage key for following
const FOLLOWING_KEY = 'shellff_followed_ids';

export interface PostDetails {
    main: Activity;
    parent?: Activity;
    replies: Activity[];
}

export const feedService = {
    getFeed: async (userId: string, type: 'foryou' | 'following' | 'communities' = 'foryou'): Promise<Activity[]> => {
        try {
            const data = await apiClient.get<Activity[]>(`/social/feed?type=${type}`);
            return Array.isArray(data) ? data : [];
        } catch (e) {
            console.error("Failed to fetch feed", e);
            return [];
        }
    },

    getPost: async (id: string): Promise<PostDetails | null> => {
        try {
            return await apiClient.get<PostDetails>(`/social/post/${id}`);
        } catch (e) {
            console.error("Failed to fetch post", e);
            return null;
        }
    },

    createPost: async (content: string, attachment?: any, replyToId?: string) => {
        const payload: any = { content, replyToId };
        if (attachment) {
            payload.mediaId = attachment.id;
            payload.mediaType = attachment.type || (attachment.duration ? 'TRACK' : 'ALBUM');
        }
        return apiClient.post('/social/post', payload);
    },

    repost: async (referenceId: string, content?: string) => {
        return apiClient.post('/social/repost', { referenceId, content });
    },

    trackView: async (postId: string) => {
        // Fire and forget
        apiClient.post(`/social/view/${postId}`, {}).catch(() => {});
    },

    search: async (query: string): Promise<{ top: Activity[], latest: Activity[], people: any[] }> => {
        try {
            return await apiClient.get<{ top: Activity[], latest: Activity[], people: any[] }>(`/social/search?q=${encodeURIComponent(query)}`);
        } catch (e) {
            return { top: [], latest: [], people: [] };
        }
    },

    getWhoToFollow: async (): Promise<any[]> => {
        try {
            const res = await apiClient.get<any[]>('/social/sidebar/who-to-follow');
            return Array.isArray(res) ? res : [];
        } catch { return []; }
    },

    getFollowedIds: (): string[] => {
        try {
            return JSON.parse(localStorage.getItem(FOLLOWING_KEY) || '[]');
        } catch { return []; }
    },

    isFollowing: (targetId: string): boolean => {
        const ids = feedService.getFollowedIds();
        return ids.includes(targetId);
    },

    followUser: async (targetId: string): Promise<boolean> => {
        try {
            await apiClient.post(`/social/follow/${targetId}`, {});
            const ids = feedService.getFollowedIds();
            if (!ids.includes(targetId)) {
                ids.push(targetId);
                localStorage.setItem(FOLLOWING_KEY, JSON.stringify(ids));
            }
            return true;
        } catch (e) {
            console.error("Failed to follow user", e);
            return false;
        }
    },

    unfollowUser: async (targetId: string): Promise<boolean> => {
        try {
            await apiClient.delete(`/social/follow/${targetId}`);
            let ids = feedService.getFollowedIds();
            ids = ids.filter(id => id !== targetId);
            localStorage.setItem(FOLLOWING_KEY, JSON.stringify(ids));
            return true;
        } catch (e) {
            console.error("Failed to unfollow user", e);
            return false;
        }
    },

    toggleLike: async (postId: string): Promise<{ liked: boolean }> => {
        try {
            return await apiClient.post<{ liked: boolean }>(`/social/like/${postId}`, {});
        } catch (e) {
            console.error("Failed to toggle like", e);
            return { liked: false };
        }
    },

    reply: async (postId: string, content: string): Promise<Activity | null> => {
        try {
            return await apiClient.post<Activity>('/social/reply', { postId, content });
        } catch (e) {
            console.error("Failed to post reply", e);
            return null;
        }
    }
};
