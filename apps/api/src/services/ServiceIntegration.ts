import axios, { AxiosResponse } from 'axios';
import { logger } from '@apent/common';

interface ServiceConfig {
  name: string;
  baseUrl: string;
  timeout: number;
  healthEndpoint: string;
}

interface ServiceResponse<T = any> {
  success: boolean;
  data: T;
  timestamp: Date;
  error?: string;
}

interface ServiceHealthCheck {
  name: string;
  status: 'up' | 'down' | 'degraded';
  responseTime: number;
  uptime: number;
  lastCheck: Date;
  error?: string;
}

export class ServiceIntegration {
  private services: Map<string, ServiceConfig> = new Map();
  private healthCache: Map<string, ServiceHealthCheck> = new Map();
  private readonly CACHE_TTL = 30 * 1000; // 30 seconds

  constructor() {
    this.initializeServices();
  }

  private initializeServices(): void {
    const basePort = 3001;
    const serviceNames = [
      'audit', 'crm', 'finance', 'procurement', 
      'inventory', 'incentive', 'reports', 'tally-sync'
    ];

    serviceNames.forEach((name, index) => {
      this.services.set(name, {
        name,
        baseUrl: `http://localhost:${basePort + index}`,
        timeout: 5000,
        healthEndpoint: '/health'
      });
    });
  }

  /**
   * Get sales data from CRM service
   */
  async getSalesData(timeframe: string): Promise<any> {
    try {
      const response = await this.callService('crm', '/api/sales/metrics', {
        timeframe,
        includeVelocity: true,
        includePipeline: true
      });

      return {
        totalSales: response.data?.totalSales || 0,
        salesGrowth: response.data?.growthRate || 0,
        averageOrderValue: response.data?.averageOrderValue || 0,
        conversionRate: response.data?.conversionRate || 0,
        pipelineValue: response.data?.pipelineValue || 0,
        dealsClosedToday: response.data?.dealsClosedToday || 0,
        activeDealCount: response.data?.activeDealCount || 0,
        salesCycleTime: response.data?.averageCycleTime || 0
      };
    } catch (error) {
      logger.warn('Failed to fetch sales data from CRM service', { error });
      return this.getMockSalesData();
    }
  }

  /**
   * Get financial data from Finance service
   */
  async getFinancialData(timeframe: string): Promise<any> {
    try {
      const response = await this.callService('finance', '/api/liquidity/metrics', {
        timeframe,
        includeCashFlow: true,
        includeRatios: true
      });

      return {
        currentRatio: response.data?.currentRatio || 0,
        quickRatio: response.data?.quickRatio || 0,
        cashPosition: response.data?.cashPosition || 0,
        accountsReceivable: response.data?.accountsReceivable || 0,
        accountsPayable: response.data?.accountsPayable || 0,
        workingCapital: response.data?.workingCapital || 0,
        cashFlowForecast: response.data?.cashFlowForecast || 0,
        burnRate: response.data?.burnRate || 0
      };
    } catch (error) {
      logger.warn('Failed to fetch financial data from Finance service', { error });
      return this.getMockFinancialData();
    }
  }

  /**
   * Get campaign data from CRM service
   */
  async getCampaignData(timeframe: string): Promise<any> {
    try {
      const response = await this.callService('crm', '/api/campaigns/effectiveness', {
        timeframe,
        includeROI: true,
        includeLeads: true
      });

      return {
        activeCampaigns: response.data?.activeCampaigns || 0,
        totalLeads: response.data?.totalLeads || 0,
        leadConversionRate: response.data?.leadConversionRate || 0,
        campaignROI: response.data?.campaignROI || 0,
        costPerLead: response.data?.costPerLead || 0,
        customerAcquisitionCost: response.data?.customerAcquisitionCost || 0,
        emailOpenRate: response.data?.emailOpenRate || 0,
        clickThroughRate: response.data?.clickThroughRate || 0
      };
    } catch (error) {
      logger.warn('Failed to fetch campaign data from CRM service', { error });
      return this.getMockCampaignData();
    }
  }

  /**
   * Get audit risk data from Audit service
   */
  async getAuditRiskData(timeframe: string): Promise<any> {
    try {
      const response = await this.callService('audit', '/api/rca/risk-metrics', {
        timeframe,
        includeFindings: true,
        includeCompliance: true
      });

      return {
        overallRiskScore: response.data?.overallRiskScore || 0,
        criticalFindings: response.data?.criticalFindings || 0,
        openVulnerabilities: response.data?.openVulnerabilities || 0,
        complianceScore: response.data?.complianceScore || 0,
        failureRate: response.data?.failureRate || 0,
        averageResolutionTime: response.data?.averageResolutionTime || 0,
        riskTrend: response.data?.riskTrend || 0,
        auditCoverage: response.data?.auditCoverage || 0
      };
    } catch (error) {
      logger.warn('Failed to fetch audit risk data from Audit service', { error });
      return this.getMockAuditRiskData();
    }
  }

  /**
   * Get customer health data from CRM service
   */
  async getCustomerHealthData(timeframe: string): Promise<any> {
    try {
      const response = await this.callService('crm', '/api/customers/health-metrics', {
        timeframe,
        includeNPS: true,
        includeSupport: true
      });

      return {
        npsScore: response.data?.npsScore || 0,
        customerSatisfaction: response.data?.customerSatisfaction || 0,
        churnRate: response.data?.churnRate || 0,
        customerLifetimeValue: response.data?.customerLifetimeValue || 0,
        activeCustomers: response.data?.activeCustomers || 0,
        supportTickets: response.data?.supportTickets || 0,
        averageResponseTime: response.data?.averageResponseTime || 0,
        firstCallResolution: response.data?.firstCallResolution || 0
      };
    } catch (error) {
      logger.warn('Failed to fetch customer health data from CRM service', { error });
      return this.getMockCustomerHealthData();
    }
  }

  /**
   * Check health of all services
   */
  async checkAllServicesHealth(): Promise<ServiceHealthCheck[]> {
    const healthChecks = await Promise.allSettled(
      Array.from(this.services.keys()).map(serviceName => 
        this.checkServiceHealth(serviceName)
      )
    );

    return healthChecks.map((result, index) => {
      const serviceName = Array.from(this.services.keys())[index];
      
      if (result.status === 'fulfilled') {
        return result.value;
      } else {
        return {
          name: serviceName,
          status: 'down' as const,
          responseTime: 0,
          uptime: 0,
          lastCheck: new Date(),
          error: result.reason?.message || 'Service check failed'
        };
      }
    });
  }

  /**
   * Check individual service health
   */
  async checkServiceHealth(serviceName: string): Promise<ServiceHealthCheck> {
    const cached = this.healthCache.get(serviceName);
    const now = new Date();

    // Return cached result if still valid
    if (cached && (now.getTime() - cached.lastCheck.getTime()) < this.CACHE_TTL) {
      return cached;
    }

    const service = this.services.get(serviceName);
    if (!service) {
      throw new Error(`Unknown service: ${serviceName}`);
    }

    const startTime = Date.now();
    
    try {
      const response = await axios.get(
        `${service.baseUrl}${service.healthEndpoint}`,
        { timeout: service.timeout }
      );

      const responseTime = Date.now() - startTime;
      const healthCheck: ServiceHealthCheck = {
        name: serviceName,
        status: response.status === 200 ? 'up' : 'degraded',
        responseTime,
        uptime: response.data?.uptime || 99.9,
        lastCheck: now
      };

      this.healthCache.set(serviceName, healthCheck);
      return healthCheck;

    } catch (error) {
      const responseTime = Date.now() - startTime;
      const healthCheck: ServiceHealthCheck = {
        name: serviceName,
        status: 'down',
        responseTime,
        uptime: 0,
        lastCheck: now,
        error: error instanceof Error ? error.message : 'Unknown error'
      };

      this.healthCache.set(serviceName, healthCheck);
      return healthCheck;
    }
  }

  /**
   * Get aggregated alerts from all services
   */
  async getAggregatedAlerts(): Promise<any> {
    try {
      const alertPromises = Array.from(this.services.keys()).map(async serviceName => {
        try {
          const response = await this.callService(serviceName, '/api/alerts/active', {});
          return {
            service: serviceName,
            alerts: response.data?.alerts || []
          };
        } catch (error) {
          return {
            service: serviceName,
            alerts: [],
            error: error instanceof Error ? error.message : 'Unknown error'
          };
        }
      });

      const results = await Promise.allSettled(alertPromises);
      
      const aggregatedAlerts = {
        critical: 0,
        warning: 0,
        info: 0,
        total: 0,
        recentAlerts: [] as any[]
      };

      results.forEach((result) => {
        if (result.status === 'fulfilled') {
          const serviceAlerts = result.value.alerts;
          serviceAlerts.forEach((alert: any) => {
            aggregatedAlerts.total++;
            aggregatedAlerts[alert.severity as keyof typeof aggregatedAlerts]++;
            
            if (aggregatedAlerts.recentAlerts.length < 10) {
              aggregatedAlerts.recentAlerts.push({
                ...alert,
                service: result.value.service
              });
            }
          });
        }
      });

      return aggregatedAlerts;

    } catch (error) {
      logger.warn('Failed to fetch aggregated alerts', { error });
      return this.getMockAlerts();
    }
  }

  /**
   * Get KPI trend data from services
   */
  async getKPITrendData(kpi: string, timeframe: string, granularity: string): Promise<any> {
    const [service, metric] = this.parseKPIString(kpi);
    
    try {
      const response = await this.callService(service, '/api/metrics/trends', {
        metric,
        timeframe,
        granularity
      });

      return response.data;

    } catch (error) {
      logger.warn(`Failed to fetch trend data for ${kpi}`, { error });
      return this.generateMockTrendData(timeframe, granularity);
    }
  }

  // Private helper methods

  private async callService(serviceName: string, endpoint: string, params: any): Promise<ServiceResponse> {
    const service = this.services.get(serviceName);
    if (!service) {
      throw new Error(`Unknown service: ${serviceName}`);
    }

    const startTime = Date.now();
    
    try {
      const response: AxiosResponse = await axios.get(
        `${service.baseUrl}${endpoint}`,
        {
          params,
          timeout: service.timeout,
          headers: {
            'Content-Type': 'application/json',
            'X-Request-ID': this.generateRequestId()
          }
        }
      );

      const responseTime = Date.now() - startTime;
      
      logger.debug(`Service call successful: ${serviceName}${endpoint}`, {
        serviceName,
        endpoint,
        responseTime,
        status: response.status
      });

      return {
        success: true,
        data: response.data,
        timestamp: new Date()
      };

    } catch (error) {
      const responseTime = Date.now() - startTime;
      
      logger.warn(`Service call failed: ${serviceName}${endpoint}`, {
        serviceName,
        endpoint,
        responseTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      throw error;
    }
  }

  private parseKPIString(kpi: string): [string, string] {
    // Parse KPI strings like "sales.totalSales" or "finance.cashPosition"
    const parts = kpi.split('.');
    if (parts.length !== 2) {
      return ['crm', kpi]; // Default to CRM service
    }
    return [parts[0], parts[1]];
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Mock data methods (fallbacks when services are unavailable)

  private getMockSalesData(): any {
    return {
      totalSales: 125000,
      salesGrowth: 5.9,
      averageOrderValue: 2500,
      conversionRate: 12.5,
      pipelineValue: 450000,
      dealsClosedToday: 8,
      activeDealCount: 45,
      salesCycleTime: 28
    };
  }

  private getMockFinancialData(): any {
    return {
      currentRatio: 2.5,
      quickRatio: 1.8,
      cashPosition: 850000,
      accountsReceivable: 320000,
      accountsPayable: 180000,
      workingCapital: 670000,
      cashFlowForecast: 95000,
      burnRate: 45000
    };
  }

  private getMockCampaignData(): any {
    return {
      activeCampaigns: 12,
      totalLeads: 1250,
      leadConversionRate: 18.5,
      campaignROI: 3.4,
      costPerLead: 45,
      customerAcquisitionCost: 185,
      emailOpenRate: 24.8,
      clickThroughRate: 3.2
    };
  }

  private getMockAuditRiskData(): any {
    return {
      overallRiskScore: 25,
      criticalFindings: 3,
      openVulnerabilities: 7,
      complianceScore: 92,
      failureRate: 2.1,
      averageResolutionTime: 18,
      riskTrend: -12,
      auditCoverage: 85
    };
  }

  private getMockCustomerHealthData(): any {
    return {
      npsScore: 72,
      customerSatisfaction: 4.3,
      churnRate: 2.8,
      customerLifetimeValue: 5400,
      activeCustomers: 2850,
      supportTickets: 45,
      averageResponseTime: 2.3,
      firstCallResolution: 78
    };
  }

  private getMockAlerts(): any {
    return {
      critical: 2,
      warning: 5,
      info: 12,
      total: 19,
      recentAlerts: [
        {
          id: 'alert-001',
          type: 'critical',
          message: 'Cash flow forecast below threshold',
          service: 'finance',
          timestamp: new Date(Date.now() - 5 * 60 * 1000)
        }
      ]
    };
  }

  private generateMockTrendData(timeframe: string, granularity: string): any {
    const points = this.getTimePoints(timeframe, granularity);
    const values = points.map((_, i) => Math.random() * 100 + 50);
    
    return {
      timestamps: points,
      values,
      targets: values.map(v => v * 1.1)
    };
  }

  private getTimePoints(timeframe: string, granularity: string): Date[] {
    const now = new Date();
    const points: Date[] = [];
    
    let intervalMs: number;
    let totalPoints: number;

    switch (granularity) {
      case '1m': intervalMs = 60 * 1000; break;
      case '5m': intervalMs = 5 * 60 * 1000; break;
      case '15m': intervalMs = 15 * 60 * 1000; break;
      case '1h': intervalMs = 60 * 60 * 1000; break;
      case '1d': intervalMs = 24 * 60 * 60 * 1000; break;
      default: intervalMs = 60 * 60 * 1000;
    }

    switch (timeframe) {
      case '1h': totalPoints = 12; break;
      case '24h': totalPoints = 24; break;
      case '7d': totalPoints = 168; break;
      case '30d': totalPoints = 30; break;
      default: totalPoints = 24;
    }

    for (let i = totalPoints - 1; i >= 0; i--) {
      points.push(new Date(now.getTime() - i * intervalMs));
    }

    return points;
  }
}
