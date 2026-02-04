
import { Report, ComplianceRequest } from '../types';
import { apiClient } from './api';

export const complianceService = {
  // --- Reports (Moderation) ---
  getReports: async (): Promise<Report[]> => {
    try {
        const data = await apiClient.get<Report[]>('/compliance/reports');
        return Array.isArray(data) ? data : [];
    } catch { return []; }
  },

  resolveReport: async (reportId: string, action: 'dismiss' | 'ban' | 'takedown'): Promise<boolean> => {
    try {
        await apiClient.post('/compliance/resolve-report', { reportId, action });
        return true;
    } catch { return false; }
  },

  // --- Compliance (GDPR/NDPR) ---
  getComplianceRequests: async (): Promise<ComplianceRequest[]> => {
    try {
        const data = await apiClient.get<ComplianceRequest[]>('/compliance/requests');
        return Array.isArray(data) ? data : [];
    } catch { return []; }
  },

  processComplianceRequest: async (requestId: string): Promise<boolean> => {
      console.log(`[Compliance] Processing request ${requestId}`);
      await new Promise(r => setTimeout(r, 1500));
      return true;
  },

  // --- User Facing ---
  requestExport: async (userId: string, email?: string): Promise<string> => {
      // Simulate creating a request via API
      await apiClient.post('/compliance/export', { userId, email });
      return `req-${Date.now()}`;
  },

  requestDeletion: async (userId: string): Promise<string> => {
      await apiClient.post('/compliance/delete-account', { userId });
      return `req-${Date.now()}`;
  },

  // --- KYC Submission ---
  submitKyc: async (file: File, type: string = 'id_card'): Promise<any> => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('type', type);

      const token = localStorage.getItem('access_token');
      // Use env-aware URL logic with safe access
      const baseUrl = (import.meta.env?.VITE_API_URL || 'http://localhost:3001/api/v1').replace(/\/$/, '');
      
      // For pure client-side mock simulation with safe access
      if (import.meta.env?.VITE_USE_MOCK !== 'false') {
          await new Promise(r => setTimeout(r, 1500));
          return { status: 'submitted' };
      }

      try {
          const response = await fetch(`${baseUrl}/users/kyc/upload`, {
              method: 'POST',
              headers: {
                  'Authorization': `Bearer ${token}`
              },
              body: formData
          });

          if (!response.ok) {
              const errText = await response.text();
              throw new Error(`KYC Upload failed: ${response.status} ${response.statusText}`);
          }
          return response.json();
      } catch (e: any) {
          throw e;
      }
  }
};
