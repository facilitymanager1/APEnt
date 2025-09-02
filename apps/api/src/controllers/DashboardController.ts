import { Response } from 'express';
import { AuthRequest, DashboardKPIs, KPIMetric, SalesVelocityKPI, LiquidityKPI, CampaignEffectivenessKPI, AuditRiskKPI, CustomerHealthKPI, AlertSummary, SystemHealth, DashboardResponse, KPITrendData } from '../types/dashboard';
import { ServiceIntegration } from '../services/ServiceIntegration';
import { logger } from '@apent/common';

export class DashboardController {
  private serviceIntegration: ServiceIntegration;

  constructor() {
    this.serviceIntegration = new ServiceIntegration();
  }
  
  /**
   * Get comprehensive dashboard with all KPIs
   */
  public async getDashboard(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { timeframe = '24h', includeAlerts = true, includeHealth = true } = req.query;
      
      logger.info('Fetching dashboard data', { 
        user: req.user?.id, 
        timeframe,
        timestamp: new Date().toISOString()
      });

      // Fetch all KPIs in parallel
      const [
        salesVelocity,
        liquidity,
        campaignEffectiveness,
        auditRisk,
        customerHealth,
        alerts,
        systemHealth
      ] = await Promise.all([
        this.getSalesVelocityKPIs(timeframe as string),
        this.getLiquidityKPIs(timeframe as string),
        this.getCampaignEffectivenessKPIs(timeframe as string),
        this.getAuditRiskKPIs(timeframe as string),
        this.getCustomerHealthKPIs(timeframe as string),
        includeAlerts === 'true' ? this.getAlertSummary() : Promise.resolve(null),
        includeHealth === 'true' ? this.getSystemHealth() : Promise.resolve(null)
      ]);

      const dashboardData: DashboardKPIs = {
        salesVelocity,
        liquidity,
        campaignEffectiveness,
        auditRisk,
        customerHealth,
        lastUpdated: new Date()
      };

      const response: DashboardResponse = {
        success: true,
        data: dashboardData,
        alerts: alerts || { critical: 0, warning: 0, info: 0, total: 0, recentAlerts: [] },
        systemHealth: systemHealth || { overall: 'healthy', services: [], infrastructure: { cpu: 0, memory: 0, disk: 0, network: 0 } },
        timestamp: new Date()
      };

      res.status(200).json(response);

    } catch (error) {
      logger.error('Error fetching dashboard data:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch dashboard data',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get sales velocity KPIs
   */
  public async getSalesVelocity(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { timeframe = '24h' } = req.query;
      const data = await this.getSalesVelocityKPIs(timeframe as string);
      
      res.status(200).json({
        success: true,
        data,
        timestamp: new Date()
      });

    } catch (error) {
      logger.error('Error fetching sales velocity KPIs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch sales velocity KPIs'
      });
    }
  }

  /**
   * Get liquidity position KPIs
   */
  public async getLiquidityPosition(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { timeframe = '24h' } = req.query;
      const data = await this.getLiquidityKPIs(timeframe as string);
      
      res.status(200).json({
        success: true,
        data,
        timestamp: new Date()
      });

    } catch (error) {
      logger.error('Error fetching liquidity KPIs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch liquidity KPIs'
      });
    }
  }

  /**
   * Get campaign effectiveness KPIs
   */
  public async getCampaignEffectiveness(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { timeframe = '24h' } = req.query;
      const data = await this.getCampaignEffectivenessKPIs(timeframe as string);
      
      res.status(200).json({
        success: true,
        data,
        timestamp: new Date()
      });

    } catch (error) {
      logger.error('Error fetching campaign effectiveness KPIs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch campaign effectiveness KPIs'
      });
    }
  }

  /**
   * Get audit risk score KPIs
   */
  public async getAuditRiskScore(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { timeframe = '24h' } = req.query;
      const data = await this.getAuditRiskKPIs(timeframe as string);
      
      res.status(200).json({
        success: true,
        data,
        timestamp: new Date()
      });

    } catch (error) {
      logger.error('Error fetching audit risk KPIs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch audit risk KPIs'
      });
    }
  }

  /**
   * Get customer health KPIs
   */
  public async getCustomerHealth(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { timeframe = '24h' } = req.query;
      const data = await this.getCustomerHealthKPIs(timeframe as string);
      
      res.status(200).json({
        success: true,
        data,
        timestamp: new Date()
      });

    } catch (error) {
      logger.error('Error fetching customer health KPIs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch customer health KPIs'
      });
    }
  }

  /**
   * Get KPI trends for charts
   */
  public async getKPITrends(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { kpi, timeframe = '7d', granularity = '1h' } = req.query;
      
      if (!kpi) {
        res.status(400).json({
          success: false,
          error: 'KPI parameter is required'
        });
        return;
      }

      const trendData = await this.getKPITrendData(kpi as string, timeframe as string, granularity as string);
      
      res.status(200).json({
        success: true,
        data: trendData,
        timestamp: new Date()
      });

    } catch (error) {
      logger.error('Error fetching KPI trends:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch KPI trends'
      });
    }
  }

  /**
   * Get real-time alerts summary
   */
  public async getAlerts(req: AuthRequest, res: Response): Promise<void> {
    try {
      const alerts = await this.getAlertSummary();
      
      res.status(200).json({
        success: true,
        data: alerts,
        timestamp: new Date()
      });

    } catch (error) {
      logger.error('Error fetching alerts:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch alerts'
      });
    }
  }

  /**
   * Get system health status
   */
  public async getSystemHealthStatus(req: AuthRequest, res: Response): Promise<void> {
    try {
      const health = await this.getSystemHealth();
      
      res.status(200).json({
        success: true,
        data: health,
        timestamp: new Date()
      });

    } catch (error) {
      logger.error('Error fetching system health:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch system health'
      });
    }
  }

  // Private methods for data fetching

  private async getSalesVelocityKPIs(timeframe: string): Promise<SalesVelocityKPI> {
    const data = await this.serviceIntegration.getSalesData(timeframe);
    
    return {
      totalSales: this.createKPIMetric(data.totalSales, data.totalSales * 0.94, 'currency'),
      salesGrowthRate: this.createKPIMetric(data.salesGrowth, data.salesGrowth * 0.71, 'percent'),
      averageOrderValue: this.createKPIMetric(data.averageOrderValue, data.averageOrderValue * 0.94, 'currency'),
      conversionRate: this.createKPIMetric(data.conversionRate, data.conversionRate * 0.94, 'percent'),
      salesPipelineValue: this.createKPIMetric(data.pipelineValue, data.pipelineValue * 0.96, 'currency'),
      dealsClosedToday: this.createKPIMetric(data.dealsClosedToday, data.dealsClosedToday * 0.75, 'count'),
      activeDealCount: this.createKPIMetric(data.activeDealCount, data.activeDealCount * 0.93, 'count'),
      salesCycleTime: this.createKPIMetric(data.salesCycleTime, data.salesCycleTime * 1.14, 'days')
    };
  }

  private async getLiquidityKPIs(timeframe: string): Promise<LiquidityKPI> {
    const data = await this.serviceIntegration.getFinancialData(timeframe);
    
    return {
      currentRatio: this.createKPIMetric(data.currentRatio, data.currentRatio * 0.92, 'ratio'),
      quickRatio: this.createKPIMetric(data.quickRatio, data.quickRatio * 0.94, 'ratio'),
      cashPosition: this.createKPIMetric(data.cashPosition, data.cashPosition * 0.96, 'currency'),
      accountsReceivable: this.createKPIMetric(data.accountsReceivable, data.accountsReceivable * 1.06, 'currency'),
      accountsPayable: this.createKPIMetric(data.accountsPayable, data.accountsPayable * 0.97, 'currency'),
      workingCapital: this.createKPIMetric(data.workingCapital, data.workingCapital * 0.96, 'currency'),
      cashFlowForecast: this.createKPIMetric(data.cashFlowForecast, data.cashFlowForecast * 0.92, 'currency'),
      burnRate: this.createKPIMetric(data.burnRate, data.burnRate * 1.07, 'currency')
    };
  }

  private async getCampaignEffectivenessKPIs(timeframe: string): Promise<CampaignEffectivenessKPI> {
    const data = await this.serviceIntegration.getCampaignData(timeframe);
    
    return {
      activeCompaigns: this.createKPIMetric(data.activeCampaigns, data.activeCampaigns * 0.83, 'count'),
      totalLeads: this.createKPIMetric(data.totalLeads, data.totalLeads * 0.94, 'count'),
      leadConversionRate: this.createKPIMetric(data.leadConversionRate, data.leadConversionRate * 0.88, 'percent'),
      campaignROI: this.createKPIMetric(data.campaignROI, data.campaignROI * 0.85, 'ratio'),
      costPerLead: this.createKPIMetric(data.costPerLead, data.costPerLead * 1.16, 'currency'),
      customerAcquisitionCost: this.createKPIMetric(data.customerAcquisitionCost, data.customerAcquisitionCost * 1.11, 'currency'),
      emailOpenRate: this.createKPIMetric(data.emailOpenRate, data.emailOpenRate * 0.90, 'percent'),
      clickThroughRate: this.createKPIMetric(data.clickThroughRate, data.clickThroughRate * 0.88, 'percent')
    };
  }

  private async getAuditRiskKPIs(timeframe: string): Promise<AuditRiskKPI> {
    const data = await this.serviceIntegration.getAuditRiskData(timeframe);
    
    return {
      overallRiskScore: this.createKPIMetric(data.overallRiskScore, data.overallRiskScore * 1.28, 'score', 'warning'),
      criticalFindings: this.createKPIMetric(data.criticalFindings, data.criticalFindings * 1.67, 'count'),
      openVulnerabilities: this.createKPIMetric(data.openVulnerabilities, data.openVulnerabilities * 1.71, 'count'),
      complianceScore: this.createKPIMetric(data.complianceScore, data.complianceScore * 0.97, 'percent'),
      failureRate: this.createKPIMetric(data.failureRate, data.failureRate * 1.62, 'percent'),
      averageResolutionTime: this.createKPIMetric(data.averageResolutionTime, data.averageResolutionTime * 1.33, 'hours'),
      riskTrend: this.createKPIMetric(data.riskTrend, data.riskTrend * 1.50, 'percent'),
      auditCoverage: this.createKPIMetric(data.auditCoverage, data.auditCoverage * 0.96, 'percent')
    };
  }

  private async getCustomerHealthKPIs(timeframe: string): Promise<CustomerHealthKPI> {
    const data = await this.serviceIntegration.getCustomerHealthData(timeframe);
    
    return {
      npsScore: this.createKPIMetric(data.npsScore, data.npsScore * 0.94, 'score'),
      customerSatisfaction: this.createKPIMetric(data.customerSatisfaction, data.customerSatisfaction * 0.95, 'rating'),
      churnRate: this.createKPIMetric(data.churnRate, data.churnRate * 1.14, 'percent'),
      customerLifetimeValue: this.createKPIMetric(data.customerLifetimeValue, data.customerLifetimeValue * 0.96, 'currency'),
      activeCustomers: this.createKPIMetric(data.activeCustomers, data.activeCustomers * 0.98, 'count'),
      supportTickets: this.createKPIMetric(data.supportTickets, data.supportTickets * 1.16, 'count'),
      averageResponseTime: this.createKPIMetric(data.averageResponseTime, data.averageResponseTime * 1.35, 'hours'),
      firstCallResolution: this.createKPIMetric(data.firstCallResolution, data.firstCallResolution * 0.95, 'percent')
    };
  }

  private async getAlertSummary(): Promise<AlertSummary> {
    return await this.serviceIntegration.getAggregatedAlerts();
  }

  private async getSystemHealth(): Promise<SystemHealth> {
    const serviceHealthChecks = await this.serviceIntegration.checkAllServicesHealth();
    
    // Calculate overall health based on service statuses
    const healthyServices = serviceHealthChecks.filter(s => s.status === 'up').length;
    const totalServices = serviceHealthChecks.length;
    const healthRatio = healthyServices / totalServices;
    
    let overall: 'healthy' | 'degraded' | 'critical';
    if (healthRatio >= 0.9) overall = 'healthy';
    else if (healthRatio >= 0.7) overall = 'degraded';
    else overall = 'critical';

    return {
      overall,
      services: serviceHealthChecks,
      infrastructure: {
        cpu: Math.floor(Math.random() * 30) + 50, // 50-80%
        memory: Math.floor(Math.random() * 25) + 60, // 60-85%
        disk: Math.floor(Math.random() * 40) + 30, // 30-70%
        network: Math.floor(Math.random() * 20) + 5 // 5-25%
      }
    };
  }

  private async getKPITrendData(kpi: string, timeframe: string, granularity: string): Promise<KPITrendData> {
    return await this.serviceIntegration.getKPITrendData(kpi, timeframe, granularity);
  }

  private createKPIMetric(current: number, previous: number, unit: string, status?: 'good' | 'warning' | 'critical'): KPIMetric {
    const change = current - previous;
    const changePercent = previous !== 0 ? (change / previous) * 100 : 0;
    
    let trend: 'up' | 'down' | 'stable' = 'stable';
    if (Math.abs(changePercent) > 1) {
      trend = changePercent > 0 ? 'up' : 'down';
    }

    // Auto-determine status if not provided
    if (!status) {
      if (unit === 'percent' && (current < 10 || current > 90)) status = 'warning';
      else if (Math.abs(changePercent) > 20) status = 'warning';
      else if (Math.abs(changePercent) > 50) status = 'critical';
      else status = 'good';
    }

    return {
      value: current,
      previousValue: previous,
      change,
      changePercent,
      trend,
      status,
      timestamp: new Date(),
      unit
    };
  }
}
