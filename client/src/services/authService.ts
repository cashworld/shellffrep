
import { User } from '../types';
import { apiClient } from './api';

export const generateSci = () => `SCI${Math.floor(100000 + Math.random() * 900000)}`;

export const authService = {
  validateCredentials: async (email: string, password: string): Promise<User | null> => {
    // In mock, allow any simple valid email
    if (email.includes('@') && password.length > 5) {
        // Return a mock user object immediately for step 1 of login flow
        const name = email.split('@')[0];
        // Note: Actual role will be determined by server in real app. Mocking here.
        // We return a "pre-auth" user object
        return {
            id: `u-${Date.now()}`,
            name: name.charAt(0).toUpperCase() + name.slice(1),
            email,
            role: 'listener', // Default assumption, backend corrects this
            availableRoles: ['listener'],
            avatar: `https://ui-avatars.com/api/?name=${name}&background=random`,
            isAuthenticated: false
        };
    }
    return null;
  },

  sendOtp: async (email: string, purpose: 'signup' | 'login' | 'reset' = 'login'): Promise<{ message: string, devCode?: string }> => {
    const response: any = await apiClient.post('/auth/otp/request', { email, purpose });
    return { message: response.message || 'Code sent to email', devCode: response.devCode };
  },

  verifyOtp: async (email: string, code: string): Promise<boolean> => {
      try {
          await apiClient.post('/auth/otp/verify', { email, code });
          return true;
      } catch (e) {
          return false;
      }
  },
  
  verifyOtpWithEmail: async (email: string, code: string): Promise<boolean> => {
      return authService.verifyOtp(email, code);
  },

  login: async (email: string, password: string): Promise<User | null> => {
      // Backend now sets HttpOnly cookies. We only need the user object.
      const data: any = await apiClient.post('/auth/login', { email, password });
      if (data && data.user) {
          return {
              ...data.user,
              availableRoles: data.user.availableRoles || [data.user.role || 'listener'],
              isAuthenticated: true
          };
      }
      return null;
  },

  register: async (userData: any): Promise<User> => {
    // Force listener role on registration
    const data: any = await apiClient.post('/auth/register', {
        ...userData,
        role: 'listener', // Hardcoded enforcement
        captchaToken: 'mock-token' 
    });
    return { ...data.user, isAuthenticated: false };
  },

  getProfile: async (): Promise<User | null> => {
      try {
          const user: any = await apiClient.get('/auth/profile');
          if (!user) throw new Error("No user found");
          
          return {
              ...user,
              isAuthenticated: true,
              availableRoles: user.availableRoles || [user.role || 'listener']
          };
      } catch (e) {
          return null;
      }
  },

  upgradeToCreator: async (currentUserId: string, artistName: string, handle?: string): Promise<{ sci: string, updatedRoles: any[], handle?: string }> => {
      try {
          const res = await apiClient.post<{ sci: string, updatedRoles: any[], handle?: string }>('/auth/upgrade', { artistName, handle });
          return res;
      } catch (e) {
          console.error("Upgrade failed", e);
          return { sci: '', updatedRoles: [] };
      }
  },

  requestPasswordReset: async (email: string): Promise<string> => {
    await apiClient.post('/auth/otp/request', { email });
    return 'Code sent';
  },

  confirmPasswordReset: async (email: string, code: string, newPass: string): Promise<boolean> => {
    await apiClient.post('/auth/reset-password', { email, code, newPassword: newPass });
    return true;
  }
};