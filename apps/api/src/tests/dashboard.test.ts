import request from 'supertest';
import express from 'express';
import { dashboardRoutes } from '../src/routes/dashboard';
import { DashboardController } from '../src/controllers/DashboardController';

// Mock dependencies
jest.mock('../src/services/ServiceIntegration');
jest.mock('@apent/common', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn()
  }
}));

// Mock authentication middleware
jest.mock('../src/middleware/auth', () => ({
  authenticateToken: (req: any, res: any, next: any) => {
    req.user = {
      id: 'test-user-id',
      email: 'test@example.com',
      permissions: ['dashboard:read', 'crm:read', 'finance:read', 'audit:read']
    };
    next();
  }
}));

jest.mock('../src/middleware/validation', () => ({
  validateDashboardRequest: (req: any, res: any, next: any) => next()
}));

const app = express();
app.use(express.json());
app.use('/api/dashboard', dashboardRoutes);

describe('Dashboard API Endpoints', () => {
  
  describe('GET /api/dashboard', () => {
    it('should return comprehensive dashboard data', async () => {
      const response = await request(app)
        .get('/api/dashboard')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('salesVelocity');
      expect(response.body.data).toHaveProperty('liquidity');
      expect(response.body.data).toHaveProperty('campaignEffectiveness');
      expect(response.body.data).toHaveProperty('auditRisk');
      expect(response.body.data).toHaveProperty('customerHealth');
      expect(response.body.data).toHaveProperty('lastUpdated');
      expect(response.body).toHaveProperty('alerts');
      expect(response.body).toHaveProperty('systemHealth');
      expect(response.body).toHaveProperty('timestamp');
    });

    it('should accept timeframe query parameter', async () => {
      const response = await request(app)
        .get('/api/dashboard?timeframe=7d')
        .expect(200);

      expect(response.body.success).toBe(true);
    });

    it('should accept includeAlerts and includeHealth parameters', async () => {
      const response = await request(app)
        .get('/api/dashboard?includeAlerts=false&includeHealth=false')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.alerts).toEqual({ critical: 0, warning: 0, info: 0, total: 0, recentAlerts: [] });
    });
  });

  describe('GET /api/dashboard/sales-velocity', () => {
    it('should return sales velocity KPIs', async () => {
      const response = await request(app)
        .get('/api/dashboard/sales-velocity')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('totalSales');
      expect(response.body.data).toHaveProperty('salesGrowthRate');
      expect(response.body.data).toHaveProperty('averageOrderValue');
      expect(response.body.data).toHaveProperty('conversionRate');
      expect(response.body.data).toHaveProperty('salesPipelineValue');
      expect(response.body.data).toHaveProperty('dealsClosedToday');
      expect(response.body.data).toHaveProperty('activeDealCount');
      expect(response.body.data).toHaveProperty('salesCycleTime');

      // Verify KPI metric structure
      expect(response.body.data.totalSales).toHaveProperty('value');
      expect(response.body.data.totalSales).toHaveProperty('previousValue');
      expect(response.body.data.totalSales).toHaveProperty('change');
      expect(response.body.data.totalSales).toHaveProperty('changePercent');
      expect(response.body.data.totalSales).toHaveProperty('trend');
      expect(response.body.data.totalSales).toHaveProperty('status');
      expect(response.body.data.totalSales).toHaveProperty('timestamp');
      expect(response.body.data.totalSales).toHaveProperty('unit');
    });
  });

  describe('GET /api/dashboard/liquidity-position', () => {
    it('should return liquidity position KPIs', async () => {
      const response = await request(app)
        .get('/api/dashboard/liquidity-position')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('currentRatio');
      expect(response.body.data).toHaveProperty('quickRatio');
      expect(response.body.data).toHaveProperty('cashPosition');
      expect(response.body.data).toHaveProperty('accountsReceivable');
      expect(response.body.data).toHaveProperty('accountsPayable');
      expect(response.body.data).toHaveProperty('workingCapital');
      expect(response.body.data).toHaveProperty('cashFlowForecast');
      expect(response.body.data).toHaveProperty('burnRate');
    });
  });

  describe('GET /api/dashboard/campaign-effectiveness', () => {
    it('should return campaign effectiveness KPIs', async () => {
      const response = await request(app)
        .get('/api/dashboard/campaign-effectiveness')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('activeCompaigns');
      expect(response.body.data).toHaveProperty('totalLeads');
      expect(response.body.data).toHaveProperty('leadConversionRate');
      expect(response.body.data).toHaveProperty('campaignROI');
      expect(response.body.data).toHaveProperty('costPerLead');
      expect(response.body.data).toHaveProperty('customerAcquisitionCost');
      expect(response.body.data).toHaveProperty('emailOpenRate');
      expect(response.body.data).toHaveProperty('clickThroughRate');
    });
  });

  describe('GET /api/dashboard/audit-risk-score', () => {
    it('should return audit risk score KPIs', async () => {
      const response = await request(app)
        .get('/api/dashboard/audit-risk-score')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('overallRiskScore');
      expect(response.body.data).toHaveProperty('criticalFindings');
      expect(response.body.data).toHaveProperty('openVulnerabilities');
      expect(response.body.data).toHaveProperty('complianceScore');
      expect(response.body.data).toHaveProperty('failureRate');
      expect(response.body.data).toHaveProperty('averageResolutionTime');
      expect(response.body.data).toHaveProperty('riskTrend');
      expect(response.body.data).toHaveProperty('auditCoverage');
    });
  });

  describe('GET /api/dashboard/customer-health', () => {
    it('should return customer health KPIs', async () => {
      const response = await request(app)
        .get('/api/dashboard/customer-health')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('npsScore');
      expect(response.body.data).toHaveProperty('customerSatisfaction');
      expect(response.body.data).toHaveProperty('churnRate');
      expect(response.body.data).toHaveProperty('customerLifetimeValue');
      expect(response.body.data).toHaveProperty('activeCustomers');
      expect(response.body.data).toHaveProperty('supportTickets');
      expect(response.body.data).toHaveProperty('averageResponseTime');
      expect(response.body.data).toHaveProperty('firstCallResolution');
    });
  });

  describe('GET /api/dashboard/trends', () => {
    it('should return KPI trend data', async () => {
      const response = await request(app)
        .get('/api/dashboard/trends?kpi=sales.totalSales&timeframe=7d&granularity=1h')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('timestamps');
      expect(response.body.data).toHaveProperty('values');
      expect(Array.isArray(response.body.data.timestamps)).toBe(true);
      expect(Array.isArray(response.body.data.values)).toBe(true);
    });

    it('should require kpi parameter', async () => {
      const response = await request(app)
        .get('/api/dashboard/trends')
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('KPI parameter is required');
    });
  });

  describe('GET /api/dashboard/alerts', () => {
    it('should return alert summary', async () => {
      const response = await request(app)
        .get('/api/dashboard/alerts')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('critical');
      expect(response.body.data).toHaveProperty('warning');
      expect(response.body.data).toHaveProperty('info');
      expect(response.body.data).toHaveProperty('total');
      expect(response.body.data).toHaveProperty('recentAlerts');
      expect(Array.isArray(response.body.data.recentAlerts)).toBe(true);
    });
  });

  describe('GET /api/dashboard/system-health', () => {
    it('should return system health status', async () => {
      const response = await request(app)
        .get('/api/dashboard/system-health')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('overall');
      expect(response.body.data).toHaveProperty('services');
      expect(response.body.data).toHaveProperty('infrastructure');
      expect(Array.isArray(response.body.data.services)).toBe(true);
      expect(response.body.data.infrastructure).toHaveProperty('cpu');
      expect(response.body.data.infrastructure).toHaveProperty('memory');
      expect(response.body.data.infrastructure).toHaveProperty('disk');
      expect(response.body.data.infrastructure).toHaveProperty('network');
    });
  });

  describe('Error Handling', () => {
    it('should handle service integration errors gracefully', async () => {
      // Mock service integration to throw error
      const mockServiceIntegration = require('../src/services/ServiceIntegration');
      mockServiceIntegration.ServiceIntegration.prototype.getSalesData = jest.fn().mockRejectedValue(new Error('Service unavailable'));

      const response = await request(app)
        .get('/api/dashboard/sales-velocity')
        .expect(200); // Should still return 200 with fallback data

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });
  });

  describe('KPI Metric Structure', () => {
    it('should have consistent KPI metric structure across all endpoints', async () => {
      const endpoints = [
        '/api/dashboard/sales-velocity',
        '/api/dashboard/liquidity-position',
        '/api/dashboard/campaign-effectiveness',
        '/api/dashboard/audit-risk-score',
        '/api/dashboard/customer-health'
      ];

      for (const endpoint of endpoints) {
        const response = await request(app)
          .get(endpoint)
          .expect(200);

        // Check that all KPI metrics have the required structure
        const data = response.body.data;
        for (const [kpiName, kpiValue] of Object.entries(data)) {
          expect(kpiValue).toHaveProperty('value');
          expect(kpiValue).toHaveProperty('previousValue');
          expect(kpiValue).toHaveProperty('change');
          expect(kpiValue).toHaveProperty('changePercent');
          expect(kpiValue).toHaveProperty('trend');
          expect(kpiValue).toHaveProperty('status');
          expect(kpiValue).toHaveProperty('timestamp');
          expect(kpiValue).toHaveProperty('unit');
          expect(['up', 'down', 'stable']).toContain((kpiValue as any).trend);
          expect(['good', 'warning', 'critical']).toContain((kpiValue as any).status);
        }
      }
    });
  });

  describe('Performance', () => {
    it('should respond to dashboard requests within reasonable time', async () => {
      const startTime = Date.now();
      
      const response = await request(app)
        .get('/api/dashboard')
        .expect(200);
      
      const responseTime = Date.now() - startTime;
      expect(responseTime).toBeLessThan(5000); // Should respond within 5 seconds
      expect(response.body.success).toBe(true);
    });
  });
});
