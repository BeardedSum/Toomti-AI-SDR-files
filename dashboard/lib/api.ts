/**
 * API Client
 *
 * Client for communicating with the Express backend API.
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

async function fetchApi<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }

  const result: ApiResponse<T> = await response.json();

  if (!result.success) {
    throw new Error(result.error?.message || 'Unknown error');
  }

  return result.data as T;
}

// Dashboard API
export const api = {
  // Dashboard stats
  getDashboardStats: async () => {
    try {
      return await fetchApi<{
        totalLeads: number;
        highPriorityLeads: number;
        signalsDetected: number;
        responseRate: number;
      }>('/dashboard/stats');
    } catch {
      // Return mock data if API fails
      return {
        totalLeads: 147,
        highPriorityLeads: 23,
        signalsDetected: 89,
        responseRate: 18.5,
      };
    }
  },

  // Get recent signals
  getRecentSignals: async (limit = 10) => {
    try {
      return await fetchApi<
        Array<{
          id: string;
          companyName: string;
          category: string;
          score: number;
          detectedAt: string;
          sourceType: string;
        }>
      >(`/signals/recent?limit=${limit}`);
    } catch {
      // Mock data
      return [
        {
          id: '1',
          companyName: 'ABC Haulage Nigeria Ltd',
          category: 'THEFT_FRAUD',
          score: 85,
          detectedAt: new Date().toISOString(),
          sourceType: 'JOB_POST',
        },
        {
          id: '2',
          companyName: 'Lagos Logistics Co',
          category: 'MANUAL_ADMIN',
          score: 72,
          detectedAt: new Date(Date.now() - 3600000).toISOString(),
          sourceType: 'NEWS_ARTICLE',
        },
        {
          id: '3',
          companyName: 'Kano Transport Services',
          category: 'REACTIVE_MAINTENANCE',
          score: 68,
          detectedAt: new Date(Date.now() - 7200000).toISOString(),
          sourceType: 'COMPANY_WEBSITE',
        },
      ];
    }
  },

  // Get top leads
  getTopLeads: async (limit = 10) => {
    try {
      return await fetchApi<
        Array<{
          id: string;
          companyName: string;
          score: number;
          primarySignal: string;
          status: string;
          lastActivity: string;
        }>
      >(`/leads/top?limit=${limit}`);
    } catch {
      // Mock data
      return [
        {
          id: '1',
          companyName: 'ABC Haulage Nigeria Ltd',
          score: 85,
          primarySignal: 'THEFT_FRAUD',
          status: 'Hot',
          lastActivity: new Date().toISOString(),
        },
        {
          id: '2',
          companyName: 'Lagos Logistics Co',
          score: 72,
          primarySignal: 'MANUAL_ADMIN',
          status: 'Warm',
          lastActivity: new Date(Date.now() - 86400000).toISOString(),
        },
        {
          id: '3',
          companyName: 'Port Harcourt Fleet Services',
          score: 68,
          primarySignal: 'LEGACY_TECH',
          status: 'Warm',
          lastActivity: new Date(Date.now() - 172800000).toISOString(),
        },
        {
          id: '4',
          companyName: 'Abuja Express Haulage',
          score: 61,
          primarySignal: 'REACTIVE_MAINTENANCE',
          status: 'Cold',
          lastActivity: new Date(Date.now() - 259200000).toISOString(),
        },
      ];
    }
  },

  // Score a lead
  scoreLead: async (companyId: string) => {
    return await fetchApi<{
      totalScore: number;
      primarySignal: string;
      components: Record<string, number>;
    }>(`/leads/${companyId}/score`, {
      method: 'POST',
    });
  },

  // Detect signals
  detectSignals: async (keywords: string[]) => {
    return await fetchApi<{
      signals: Array<{
        id: string;
        companyName: string;
        category: string;
        score: number;
      }>;
      sourcesScanned: {
        jobBoards: number;
        news: number;
        directories: number;
      };
    }>('/signals/detect', {
      method: 'POST',
      body: JSON.stringify({ keywords }),
    });
  },

  // Sync lead to CRM
  syncToCRM: async (leadId: string) => {
    return await fetchApi<{ success: boolean }>(`/leads/${leadId}/sync`, {
      method: 'POST',
    });
  },

  // Generate research
  generateResearch: async (companyId: string) => {
    return await fetchApi<{
      research: string;
      pitchAngle: string;
      decisionMakers: Array<{ name: string; title: string }>;
    }>(`/research/${companyId}/generate`, {
      method: 'POST',
    });
  },

  // Preview outreach
  previewOutreach: async (companyId: string, channel: string) => {
    return await fetchApi<{
      subject?: string;
      message: string;
      suggestedSendTime: string;
    }>(`/outreach/${companyId}/preview`, {
      method: 'POST',
      body: JSON.stringify({ channel }),
    });
  },

  // Enrich company
  enrichCompany: async (domain: string) => {
    return await fetchApi<{
      name: string;
      industry: string;
      employeeCount: string;
      location: string;
    }>('/enrichment/company', {
      method: 'POST',
      body: JSON.stringify({ domain }),
    });
  },

  // Analyze company website
  analyzeWebsite: async (domain: string) => {
    return await fetchApi<{
      companyName: string;
      services: string[];
      techStack: Array<{ name: string; category: string }>;
      fleetSize: { min: number; max: number } | null;
      contacts: Array<{ name?: string; email?: string; phone?: string }>;
    }>('/signals/analyze', {
      method: 'POST',
      body: JSON.stringify({ domain }),
    });
  },
};

export default api;
