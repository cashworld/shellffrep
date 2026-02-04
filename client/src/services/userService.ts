
import { User, Session } from '../types';
import { apiClient } from './api';

export const userService = {
  updateProfile: async (user: User): Promise<User> => {
    return {
      ...user,
      avatar: user.avatar || `https://ui-avatars.com/api/?name=${user.name}&background=random`
    };
  },

  getPublicProfile: async (userId: string): Promise<User | null> => {
      try {
          return await apiClient.get<User>(`/users/${userId}/public`);
      } catch (e) {
          return null;
      }
  },

  blockUser: async (userId: string): Promise<boolean> => {
      try {
          await apiClient.post(`/users/${userId}/block`, {});
          return true;
      } catch (e) { return false; }
  },

  reportUser: async (userId: string, reason: string): Promise<boolean> => {
      try {
          await apiClient.post(`/users/${userId}/report`, { reason });
          return true;
      } catch (e) { return false; }
  },

  changePassword: async (oldPass: string, newPass: string): Promise<boolean> => {
    if (newPass.length < 6) throw new Error("Password too short");
    return true;
  },

  getSessions: async (): Promise<Session[]> => {
    try {
        const data = await apiClient.get<any[]>('/users/sessions');
        return data.map((s: any) => ({
            id: s.id,
            userId: s.userId,
            device: s.device,
            location: s.location || 'Unknown',
            lastActive: new Date(s.lastActive).toLocaleString(),
            isCurrent: s.isCurrent,
            ip: s.ip
        }));
    } catch (e) {
        return [];
    }
  },

  revokeSession: async (id: string): Promise<boolean> => {
    try {
        await apiClient.delete(`/users/sessions/${id}`);
        return true;
    } catch (e) {
        return false;
    }
  }
};
