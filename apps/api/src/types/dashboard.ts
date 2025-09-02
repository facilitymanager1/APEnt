import { AuthRequest } from '../types';

// Re-export for external use
export { AuthRequest };

export interface KPIMetric {
  value: number;
  previousValue: number;
  change: number;
  changePercent: number;
  trend: 'up' | 'down' | 'stable';
  status: 'good' | 'warning' | 'critical';
  timestamp: Date;
  unit?: string;
  target?: number;
}

export interface SalesVelocityKPI {
  totalSales: KPIMetric;
  salesGrowthRate: KPIMetric;
  averageOrderValue: KPIMetric;
  conversionRate: KPIMetric;
  salesPipelineValue: KPIMetric;
  dealsClosedToday: KPIMetric;
  activeDealCount: KPIMetric;
  salesCycleTime: KPIMetric;
}

export interface LiquidityKPI {
  currentRatio: KPIMetric;
  quickRatio: KPIMetric;
  cashPosition: KPIMetric;
  accountsReceivable: KPIMetric;
  accountsPayable: KPIMetric;
  workingCapital: KPIMetric;
  cashFlowForecast: KPIMetric;
  burnRate: KPIMetric;
}

export interface CampaignEffectivenessKPI {
  activeCompaigns: KPIMetric;
  totalLeads: KPIMetric;
  leadConversionRate: KPIMetric;
  campaignROI: KPIMetric;
  costPerLead: KPIMetric;
  customerAcquisitionCost: KPIMetric;
  emailOpenRate: KPIMetric;
  clickThroughRate: KPIMetric;
}

export interface AuditRiskKPI {
  overallRiskScore: KPIMetric;
  criticalFindings: KPIMetric;
  openVulnerabilities: KPIMetric;
  complianceScore: KPIMetric;
  failureRate: KPIMetric;
  averageResolutionTime: KPIMetric;
  riskTrend: KPIMetric;
  auditCoverage: KPIMetric;
}

export interface CustomerHealthKPI {
  npsScore: KPIMetric;
  customerSatisfaction: KPIMetric;
  churnRate: KPIMetric;
  customerLifetimeValue: KPIMetric;
  activeCustomers: KPIMetric;
  supportTickets: KPIMetric;
  averageResponseTime: KPIMetric;
  firstCallResolution: KPIMetric;
}

export interface DashboardKPIs {
  salesVelocity: SalesVelocityKPI;
  liquidity: LiquidityKPI;
  campaignEffectiveness: CampaignEffectivenessKPI;
  auditRisk: AuditRiskKPI;
  customerHealth: CustomerHealthKPI;
  lastUpdated: Date;
}

export interface KPITrendData {
  timestamps: Date[];
  values: number[];
  targets?: number[];
}

export interface DashboardFilters {
  dateRange: {
    start: Date;
    end: Date;
  };
  services?: string[];
  departments?: string[];
  regions?: string[];
}

export interface AlertSummary {
  critical: number;
  warning: number;
  info: number;
  total: number;
  recentAlerts: Array<{
    id: string;
    type: 'critical' | 'warning' | 'info';
    message: string;
    service: string;
    timestamp: Date;
  }>;
}

export interface SystemHealth {
  overall: 'healthy' | 'degraded' | 'critical';
  services: Array<{
    name: string;
    status: 'up' | 'down' | 'degraded';
    responseTime: number;
    uptime: number;
    lastCheck: Date;
  }>;
  infrastructure: {
    cpu: number;
    memory: number;
    disk: number;
    network: number;
  };
}

export interface DashboardResponse {
  success: boolean;
  data: DashboardKPIs;
  alerts: AlertSummary;
  systemHealth: SystemHealth;
  timestamp: Date;
}

export interface ServiceKPIRequest {
  service: string;
  metrics: string[];
  timeframe: '1h' | '24h' | '7d' | '30d' | '90d';
  aggregation?: 'avg' | 'sum' | 'min' | 'max';
}
