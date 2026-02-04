import { AnalyticsEvent, TimeSeriesData, CohortData } from '../types';
import { apiClient } from './api';

export const analyticsService = {
  // --- Event Ingestion ---
  trackEvent: (type: AnalyticsEvent['type'], meta?: any) => {
    // In production, this would fire to Segment, Mixpanel, or custom backend
    const event: AnalyticsEvent = {
        id: `evt-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        type,
        meta,
        timestamp: new Date().toISOString()
    };
    console.debug('[Analytics]', type, meta);
  },

  // --- Creator Analytics ---
  getCreatorStats: async (timeRange: '7d' | '30d' | '90d'): Promise<{ streams: TimeSeriesData[], earnings: TimeSeriesData[] }> => {
      try {
          return await apiClient.get<{ streams: TimeSeriesData[], earnings: TimeSeriesData[] }>(`/analytics/creator?range=${timeRange}`);
      } catch {
          return { streams: [], earnings: [] };
      }
  },

  // --- Platform Analytics (Admin) ---
  getUserGrowth: async (): Promise<TimeSeriesData[]> => {
      // Mock Data Generator for Admin Charts if API missing
      await new Promise(r => setTimeout(r, 600));
      const data: TimeSeriesData[] = [];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      
      let users = 5000;
      for (let i = 0; i < 12; i++) {
          users += Math.floor(Math.random() * 800) + 200;
          data.push({ date: months[i], value: users });
      }
      return data;
  },

  getCohorts: async (): Promise<CohortData[]> => {
      return [
          { date: 'Sep 04', size: 450, retention: [100, 78, 65, 58, 52, 48, 45, 42] },
          { date: 'Sep 11', size: 520, retention: [100, 80, 68, 62, 55, 50, 48] },
          { date: 'Sep 18', size: 480, retention: [100, 75, 62, 55, 48, 45] },
          { date: 'Sep 25', size: 600, retention: [100, 82, 70, 65, 60] },
          { date: 'Oct 02', size: 550, retention: [100, 79, 66, 60] },
          { date: 'Oct 09', size: 620, retention: [100, 85, 72] },
          { date: 'Oct 16', size: 580, retention: [100, 81] },
          { date: 'Oct 23', size: 700, retention: [100] },
      ];
  }
};