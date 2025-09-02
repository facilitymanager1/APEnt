// Dashboard API Client
// Example integration for frontend applications

import { useState, useEffect, useCallback } from 'react';

export interface DashboardConfig {
  apiBaseUrl: string;
  authToken: string;
  refreshInterval?: number;
  retryAttempts?: number;
}

export interface DashboardClient {
  config: DashboardConfig;
  
  // Core dashboard methods
  getDashboard(options?: DashboardOptions): Promise<DashboardResponse>;
  getSalesVelocity(timeframe?: string): Promise<SalesVelocityResponse>;
  getLiquidityPosition(timeframe?: string): Promise<LiquidityResponse>;
  getCampaignEffectiveness(timeframe?: string): Promise<CampaignResponse>;
  getAuditRiskScore(timeframe?: string): Promise<AuditResponse>;
  getCustomerHealth(timeframe?: string): Promise<CustomerResponse>;
  
  // Utility methods
  refreshData(): Promise<void>;
  subscribe(callback: (data: DashboardResponse) => void): () => void;
}

export interface DashboardOptions {
  timeframe?: '7d' | '30d' | '90d' | '1y';
  includeAlerts?: boolean;
  includeRecommendations?: boolean;
}

// Response interfaces
export interface DashboardResponse {
  timestamp: string;
  status: 'success' | 'error';
  data: {
    salesVelocity: SalesVelocityResponse;
    liquidityPosition: LiquidityResponse;
    campaignEffectiveness: CampaignResponse;
    auditRiskScore: AuditResponse;
    customerHealth: CustomerResponse;
    recentAlerts?: AlertResponse[];
    recommendations?: string[];
  };
}

export interface SalesVelocityResponse {
  totalSales: KPI;
  salesGrowthRate: KPI;
  conversionRate: KPI;
  averageOrderValue: KPI;
  trends: TrendResponse[];
}

export interface LiquidityResponse {
  currentCash: KPI;
  daysCashOnHand: KPI;
  workingCapital: KPI;
  cashFlowProjection: TrendResponse[];
}

export interface CampaignResponse {
  roi: KPI;
  conversionRate: KPI;
  costPerLead: KPI;
  activeCompaigns: number;
}

export interface AuditResponse {
  overallScore: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  riskFactors: Array<{
    factor: string;
    score: number;
    impact: 'low' | 'medium' | 'high';
  }>;
  lastAuditDate: string;
}

export interface CustomerResponse {
  averageHealthScore: KPI;
  atRiskCustomers: KPI;
  retentionRate: KPI;
  totalCustomers: number;
}

export interface TrendResponse {
  period: string;
  value: number;
  change: number;
  changePercent: number;
}

export interface AlertResponse {
  id: string;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  timestamp: string;
  actionRequired: boolean;
}

export interface HealthResponse {
  score: number;
  status: 'excellent' | 'good' | 'fair' | 'poor';
  factors: string[];
}

interface KPI {
  value: number;
  change: number;
  changePercent: number;
  trend: 'up' | 'down' | 'stable';
  timestamp: string;
}

// Create dashboard client
export function createDashboardClient(config: DashboardConfig): DashboardClient {
  let subscribers: Array<(data: DashboardResponse) => void> = [];
  let intervalId: NodeJS.Timeout | null = null;

  const client: DashboardClient = {
    config,
    
    async getDashboard(options: DashboardOptions = {}): Promise<DashboardResponse> {
      const params = new URLSearchParams({
        timeframe: options.timeframe || '30d',
        includeAlerts: String(options.includeAlerts !== false),
        includeRecommendations: String(options.includeRecommendations !== false)
      });

      const response = await fetch(`${config.apiBaseUrl}/dashboard?${params}`, {
        headers: {
          'Authorization': `Bearer ${config.authToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Dashboard API error: ${response.status} ${response.statusText}`);
      }

      return await response.json() as any;
    },

    async getSalesVelocity(timeframe = '30d'): Promise<SalesVelocityResponse> {
      const response = await fetch(`${config.apiBaseUrl}/dashboard/sales-velocity?timeframe=${timeframe}`, {
        headers: {
          'Authorization': `Bearer ${config.authToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Sales Velocity API error: ${response.status} ${response.statusText}`);
      }

      return await response.json() as any;
    },

    async getLiquidityPosition(timeframe = '30d'): Promise<LiquidityResponse> {
      const response = await fetch(`${config.apiBaseUrl}/dashboard/liquidity?timeframe=${timeframe}`, {
        headers: {
          'Authorization': `Bearer ${config.authToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Liquidity API error: ${response.status} ${response.statusText}`);
      }

      return await response.json() as any;
    },

    async getCampaignEffectiveness(timeframe = '30d'): Promise<CampaignResponse> {
      const response = await fetch(`${config.apiBaseUrl}/dashboard/campaigns?timeframe=${timeframe}`, {
        headers: {
          'Authorization': `Bearer ${config.authToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Campaign API error: ${response.status} ${response.statusText}`);
      }

      return await response.json() as any;
    },

    async getAuditRiskScore(timeframe = '30d'): Promise<AuditResponse> {
      const response = await fetch(`${config.apiBaseUrl}/dashboard/audit-risk?timeframe=${timeframe}`, {
        headers: {
          'Authorization': `Bearer ${config.authToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Audit Risk API error: ${response.status} ${response.statusText}`);
      }

      return await response.json() as any;
    },

    async getCustomerHealth(timeframe = '30d'): Promise<CustomerResponse> {
      const response = await fetch(`${config.apiBaseUrl}/dashboard/customer-health?timeframe=${timeframe}`, {
        headers: {
          'Authorization': `Bearer ${config.authToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Customer Health API error: ${response.status} ${response.statusText}`);
      }

      return await response.json() as any;
    },

    async refreshData(): Promise<void> {
      try {
        const dashboard = await this.getDashboard();
        subscribers.forEach(callback => callback(dashboard));
      } catch (error) {
        console.error('Error refreshing dashboard data:', error);
      }
    },

    subscribe(callback: (data: DashboardResponse) => void): () => void {
      subscribers.push(callback);
      
      // Start auto-refresh if configured and not already running
      if (config.refreshInterval && !intervalId) {
        intervalId = setInterval(() => {
          this.refreshData();
        }, config.refreshInterval);
      }

      // Return unsubscribe function
      return () => {
        subscribers = subscribers.filter(sub => sub !== callback);
        
        // Stop auto-refresh if no more subscribers
        if (subscribers.length === 0 && intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }
      };
    }
  };

  return client;
}

// React Hook (requires React in your project)
export function useDashboard(config: DashboardConfig) {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [client] = useState(() => createDashboardClient(config));

  useEffect(() => {
    let mounted = true;

    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await client.getDashboard();
        if (mounted) {
          setDashboard(data);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err : new Error('Unknown error'));
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchData();

    // Subscribe to updates
    const unsubscribe = client.subscribe((data) => {
      if (mounted) {
        setDashboard(data);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [client]);

  const refresh = useCallback(async () => {
    await client.refreshData();
  }, [client]);

  return {
    dashboard,
    loading,
    error,
    refresh,
    client
  };
}

// Note: React component example has been moved to dashboard-example.tsx to avoid JSX compilation errors in TypeScript files

// Types are already exported above, no need to re-export