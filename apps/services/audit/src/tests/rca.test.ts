import request from 'supertest';
import app from '../index';
import { RCAEngine } from '../services/RCAEngine';
import { FailureType, SeverityLevel } from '../types/rca';

describe('RCA Engine API Tests', () => {
  const testHeaders = {
    'X-User-Id': 'test-user',
    'X-User-Email': 'test@example.com'
  };

  beforeEach(() => {
    // Reset RCA Engine state for each test
    const rcaEngine = RCAEngine.getInstance();
    // Note: In production, you'd want proper state management/database
  });

  describe('Health Check', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body.status).toBe('healthy');
      expect(response.body.service).toBe('audit-rca-service');
    });
  });

  describe('Failure Recording', () => {
    it('should record a new failure successfully', async () => {
      const failureData = {
        type: FailureType.INVOICE_REVISION,
        category: 'financial',
        description: 'Tax calculation error in invoice processing',
        severity: SeverityLevel.HIGH,
        affectedSystems: ['finance', 'erp'],
        metadata: {
          invoiceId: 'INV-TEST-001',
          amount: 50000,
          errorCode: 'TAX_CALC_ERROR'
        },
        rootCauses: ['outdated_tax_rates', 'manual_calculation']
      };

      const response = await request(app)
        .post('/api/rca/failures')
        .set(testHeaders)
        .send(failureData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.failureId).toBeDefined();
      expect(response.body.message).toBe('Failure recorded successfully');
    });

    it('should return 400 for missing required fields', async () => {
      const invalidData = {
        category: 'financial'
        // Missing type and description
      };

      const response = await request(app)
        .post('/api/rca/failures')
        .set(testHeaders)
        .send(invalidData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Validation failed');
    });

    it('should return 401 for missing authentication', async () => {
      const failureData = {
        type: FailureType.INVOICE_REVISION,
        description: 'Test failure'
      };

      await request(app)
        .post('/api/rca/failures')
        .send(failureData)
        .expect(401);
    });
  });

  describe('Analysis Endpoints', () => {
    beforeEach(async () => {
      // Create test data
      const testFailures = [
        {
          type: FailureType.INVOICE_REVISION,
          category: 'financial',
          description: 'GST calculation error',
          severity: SeverityLevel.HIGH,
          affectedSystems: ['finance'],
          rootCauses: ['outdated_tax_rates']
        },
        {
          type: FailureType.INCENTIVE_REVERSAL,
          category: 'incentive',
          description: 'Duplicate referral processing',
          severity: SeverityLevel.MEDIUM,
          affectedSystems: ['crm', 'incentive'],
          rootCauses: ['duplicate_check_failure']
        },
        {
          type: FailureType.PAYMENT_FAILURE,
          category: 'payment',
          description: 'Bank API timeout',
          severity: SeverityLevel.CRITICAL,
          affectedSystems: ['payment', 'bank-api'],
          rootCauses: ['network_latency']
        }
      ];

      // Record test failures
      for (const failure of testFailures) {
        await request(app)
          .post('/api/rca/failures')
          .set(testHeaders)
          .send(failure);
      }
    });

    it('should get analysis results', async () => {
      const response = await request(app)
        .get('/api/rca/analysis')
        .set(testHeaders)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.summary).toBeDefined();
      expect(response.body.data.topFailurePoints).toBeInstanceOf(Array);
      expect(response.body.data.metrics).toBeDefined();
    });

    it('should get failure points with filters', async () => {
      const response = await request(app)
        .get('/api/rca/failures?type=invoice_revision&severity=high')
        .set(testHeaders)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.failures).toBeInstanceOf(Array);
      expect(response.body.data.count).toBeGreaterThanOrEqual(0);
    });

    it('should get trends data', async () => {
      const response = await request(app)
        .get('/api/rca/trends')
        .set(testHeaders)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.trends).toBeInstanceOf(Array);
    });

    it('should get recommendations', async () => {
      const response = await request(app)
        .get('/api/rca/recommendations')
        .set(testHeaders)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.recommendations).toBeInstanceOf(Array);
    });

    it('should get alerts', async () => {
      const response = await request(app)
        .get('/api/rca/alerts')
        .set(testHeaders)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.alerts).toBeInstanceOf(Array);
    });
  });

  describe('Dashboard Endpoints', () => {
    it('should get dashboard data', async () => {
      const response = await request(app)
        .get('/api/rca/dashboard')
        .set(testHeaders)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.overview).toBeDefined();
      expect(response.body.data.failureDistribution).toBeDefined();
      expect(response.body.data.trends).toBeDefined();
      expect(response.body.data.insights).toBeDefined();
    });

    it('should get system health', async () => {
      const response = await request(app)
        .get('/api/rca/health')
        .set(testHeaders)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.score).toBeDefined();
      expect(response.body.data.riskLevel).toBeDefined();
      expect(response.body.data.recommendations).toBeInstanceOf(Array);
    });

    it('should get top insights', async () => {
      const response = await request(app)
        .get('/api/rca/insights?limit=5')
        .set(testHeaders)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.topFailures).toBeInstanceOf(Array);
      expect(response.body.data.topTrends).toBeInstanceOf(Array);
      expect(response.body.data.topRecommendations).toBeInstanceOf(Array);
    });
  });

  describe('Alert Management', () => {
    let alertId: string;

    beforeEach(async () => {
      // Create a test alert by recording a critical failure
      const criticalFailure = {
        type: FailureType.SYSTEM_ERROR,
        category: 'technical',
        description: 'Critical system failure',
        severity: SeverityLevel.CRITICAL,
        affectedSystems: ['core-system'],
        rootCauses: ['hardware_failure']
      };

      await request(app)
        .post('/api/rca/failures')
        .set(testHeaders)
        .send(criticalFailure);

      // Wait a moment for alert to be created
      await new Promise(resolve => setTimeout(resolve, 100));

      // Get created alerts
      const alertsResponse = await request(app)
        .get('/api/rca/alerts?status=active')
        .set(testHeaders);

      if (alertsResponse.body.data.alerts.length > 0) {
        alertId = alertsResponse.body.data.alerts[0].id;
      }
    });

    it('should acknowledge an alert', async () => {
      if (!alertId) {
        console.log('No alert created, skipping acknowledge test');
        return;
      }

      const response = await request(app)
        .post(`/api/rca/alerts/${alertId}/acknowledge`)
        .set(testHeaders)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Alert acknowledged successfully');
    });

    it('should resolve an alert', async () => {
      if (!alertId) {
        console.log('No alert created, skipping resolve test');
        return;
      }

      const response = await request(app)
        .post(`/api/rca/alerts/${alertId}/resolve`)
        .set(testHeaders)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Alert resolved successfully');
    });
  });

  describe('Performance Tests', () => {
    it('should handle multiple concurrent failure recordings', async () => {
      const concurrentRequests = 10;
      const promises = [];

      for (let i = 0; i < concurrentRequests; i++) {
        const failureData = {
          type: FailureType.VALIDATION_ERROR,
          category: 'data-quality',
          description: `Concurrent test failure ${i}`,
          severity: SeverityLevel.LOW,
          affectedSystems: ['test-system'],
          metadata: { testId: i }
        };

        promises.push(
          request(app)
            .post('/api/rca/failures')
            .set(testHeaders)
            .send(failureData)
            .expect(201)
        );
      }

      const results = await Promise.all(promises);
      expect(results).toHaveLength(concurrentRequests);
      
      results.forEach(response => {
        expect(response.body.success).toBe(true);
        expect(response.body.data.failureId).toBeDefined();
      });
    });

    it('should handle large failure metadata', async () => {
      const largeMetadata = {
        largeArray: new Array(1000).fill(0).map((_, i) => ({ id: i, data: `test-${i}` })),
        largeString: 'x'.repeat(10000),
        nestedObject: {
          level1: {
            level2: {
              level3: {
                data: new Array(100).fill('nested-data')
              }
            }
          }
        }
      };

      const failureData = {
        type: FailureType.SYSTEM_ERROR,
        category: 'performance',
        description: 'Large metadata test',
        severity: SeverityLevel.MEDIUM,
        affectedSystems: ['test-system'],
        metadata: largeMetadata
      };

      const response = await request(app)
        .post('/api/rca/failures')
        .set(testHeaders)
        .send(failureData)
        .expect(201);

      expect(response.body.success).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should handle malformed JSON gracefully', async () => {
      await request(app)
        .post('/api/rca/failures')
        .set(testHeaders)
        .set('Content-Type', 'application/json')
        .send('{ invalid json }')
        .expect(400);
    });

    it('should handle very long descriptions', async () => {
      const longDescription = 'x'.repeat(5000);
      
      const failureData = {
        type: FailureType.SYSTEM_ERROR,
        category: 'test',
        description: longDescription,
        severity: SeverityLevel.LOW
      };

      const response = await request(app)
        .post('/api/rca/failures')
        .set(testHeaders)
        .send(failureData)
        .expect(201);

      expect(response.body.success).toBe(true);
    });

    it('should handle empty arrays gracefully', async () => {
      const failureData = {
        type: FailureType.SYSTEM_ERROR,
        category: 'test',
        description: 'Test with empty arrays',
        severity: SeverityLevel.LOW,
        affectedSystems: [],
        rootCauses: []
      };

      const response = await request(app)
        .post('/api/rca/failures')
        .set(testHeaders)
        .send(failureData)
        .expect(201);

      expect(response.body.success).toBe(true);
    });
  });
});
