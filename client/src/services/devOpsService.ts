import type { Deployment, SystemHealth, Incident } from '../types';
import { apiClient } from './api';

export const devOpsService = {
  getDeployments: async (): Promise<Deployment[]> => {
    try {
        const data = await apiClient.get<Deployment[]>('/devops/deployments');
        return Array.isArray(data) ? data : [];
    } catch { return []; }
  },

  getHealthMetrics: async (): Promise<SystemHealth> => {
    try {
        return await apiClient.get<SystemHealth>('/devops/health');
    } catch { 
        // Fallback safety
        return { status: 'down', version: 'unknown', uptime: 0 }; 
    }
  },

  getIncidents: async (): Promise<Incident[]> => {
    try {
        const data = await apiClient.get<Incident[]>('/devops/incidents');
        return Array.isArray(data) ? data : [];
    } catch { return []; }
  },

  triggerRollback: async (deploymentId: string): Promise<boolean> => {
    // In a real scenario this would POST to trigger CD
    await new Promise(r => setTimeout(r, 2000));
    return true;
  },

  deployNewVersion: async (version: string): Promise<Deployment> => {
    // In real scenario this triggers CD
    const newDep: Deployment = {
        id: `dep-${Date.now()}`,
        version,
        commit: Math.random().toString(16).substr(2, 6),
        status: 'deploying',
        timestamp: new Date().toISOString(),
        deployedBy: 'Admin Console',
        environment: 'production'
    };
    return newDep;
  }
};