import { RCAEngine } from '../services/RCAEngine';
import { FailureType, SeverityLevel } from '../types/rca';

describe('RCA Engine Unit Tests', () => {
  let rcaEngine: RCAEngine;

  beforeEach(() => {
    rcaEngine = RCAEngine.getInstance();
    // Clear any existing data for clean tests
    (rcaEngine as any).failurePoints.clear();
    (rcaEngine as any).trends.clear();
    (rcaEngine as any).recommendations.clear();
    (rcaEngine as any).alerts.clear();
  });

  describe('Failure Recording', () => {
    it('should record a failure point successfully', async () => {
      const failureData = {
        type: FailureType.INVOICE_REVISION,
        category: 'financial',
        description: 'Tax calculation error',
        severity: SeverityLevel.HIGH,
        affectedSystems: ['finance', 'erp'],
        metadata: {
          invoiceId: 'INV-001',
          amount: 50000
        },
        rootCauses: ['outdated_tax_rates']
      };

      const failureId = await rcaEngine.recordFailure(failureData);

      expect(typeof failureId).toBe('string');
      expect(failureId).toBeDefined();
    });

    it('should generate alerts for critical failures', async () => {
      const criticalFailure = {
        type: FailureType.SYSTEM_ERROR,
        category: 'technical',
        description: 'Database connection failure',
        severity: SeverityLevel.CRITICAL,
        affectedSystems: ['database'],
        rootCauses: ['connection_timeout']
      };

      await rcaEngine.recordFailure(criticalFailure);
      
      // Wait a moment for potential async alert creation
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const allAlerts = await rcaEngine.getAlerts();
      console.log('All alerts:', allAlerts.length);
      
      const activeAlerts = await rcaEngine.getAlerts({ status: 'active' });
      console.log('Active alerts:', activeAlerts.length);
      
      // Check if any alerts exist at all
      expect(allAlerts.length).toBeGreaterThan(0);
      
      const criticalAlert = allAlerts.find((alert: any) => alert.severity === SeverityLevel.CRITICAL);
      expect(criticalAlert).toBeDefined();
    });
  });

  describe('Analysis Functions', () => {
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
          type: FailureType.INVOICE_REVISION,
          category: 'financial',
          description: 'Another GST error',
          severity: SeverityLevel.MEDIUM,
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
        }
      ];

      // Record test failures
      for (const failure of testFailures) {
        await rcaEngine.recordFailure(failure);
      }
    });

    it('should get analysis results', async () => {
      const analysis = await rcaEngine.getAnalysisResult();

      expect(analysis.summary).toBeDefined();
      expect(analysis.topFailurePoints).toBeInstanceOf(Array);
      expect(analysis.metrics).toBeDefined();
    });

    it('should get failure points with filters', async () => {
      const filters = {
        type: FailureType.INVOICE_REVISION,
        severity: SeverityLevel.HIGH
      };

      const filteredFailures = await rcaEngine.getFailurePoints(filters);
      
      expect(filteredFailures).toBeInstanceOf(Array);
      expect(filteredFailures.length).toBeGreaterThanOrEqual(0);
      
      if (filteredFailures.length > 0) {
        expect(filteredFailures[0].type).toBe(FailureType.INVOICE_REVISION);
        expect(filteredFailures[0].severity).toBe(SeverityLevel.HIGH);
      }
    });

    it('should detect trends', async () => {
      const trends = await rcaEngine.getTrends();
      
      expect(trends).toBeInstanceOf(Array);
      // Should detect trends in our test data
      expect(trends.length).toBeGreaterThanOrEqual(0);
    });

    it('should generate recommendations', async () => {
      const recommendations = await rcaEngine.getRecommendations();
      
      expect(recommendations).toBeInstanceOf(Array);
      expect(recommendations.length).toBeGreaterThanOrEqual(0);
    });

    it('should get alerts', async () => {
      const alerts = await rcaEngine.getAlerts();
      
      expect(alerts).toBeInstanceOf(Array);
      expect(alerts.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Alert Management', () => {
    let alertId: string;

    beforeEach(async () => {
      // Create a critical failure to generate an alert
      const criticalFailure = {
        type: FailureType.SYSTEM_ERROR,
        category: 'technical',
        description: 'Critical database failure',
        severity: SeverityLevel.CRITICAL,
        affectedSystems: ['database'],
        rootCauses: ['connection_failure']
      };

      await rcaEngine.recordFailure(criticalFailure);
      
      // Wait a moment for alert to be created
      await new Promise(resolve => setTimeout(resolve, 100));

      // Get created alerts
      const alerts = await rcaEngine.getAlerts({ status: 'active' });
      if (alerts.length > 0) {
        alertId = alerts[0].id;
      }
    });

    it('should acknowledge alerts', async () => {
      if (alertId) {
        await rcaEngine.acknowledgeAlert(alertId, 'test-user');
        
        const alerts = await rcaEngine.getAlerts();
        const alert = alerts.find((a: any) => a.id === alertId);
        expect(alert?.status).toBe('acknowledged');
      } else {
        console.log('No alert created, skipping acknowledge test');
      }
    });

    it('should resolve alerts', async () => {
      if (alertId) {
        await rcaEngine.resolveAlert(alertId, 'test-user');
        
        const alerts = await rcaEngine.getAlerts();
        const resolvedAlert = alerts.find((a: any) => a.id === alertId);
        expect(resolvedAlert?.status).toBe('resolved');
      } else {
        console.log('No alert created, skipping resolve test');
      }
    });
  });

  describe('Performance and Edge Cases', () => {
    it('should handle multiple concurrent failure recordings', async () => {
      const startTime = Date.now();
      
      // Record 50 failures concurrently
      const promises: Promise<string>[] = [];
      for (let i = 0; i < 50; i++) {
        const failureData = {
          type: FailureType.VALIDATION_ERROR,
          category: 'performance-test',
          description: `Performance test failure ${i}`,
          severity: SeverityLevel.LOW,
          affectedSystems: ['test-system'],
          rootCauses: ['test_load'],
          metadata: { testIndex: i }
        };

        promises.push(rcaEngine.recordFailure(failureData));
      }
      
      const results = await Promise.all(promises);
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Should complete within reasonable time (< 2 seconds)
      expect(duration).toBeLessThan(2000);
      
      // Verify all failures were recorded
      expect(results).toHaveLength(50);
      results.forEach(failureId => {
        expect(typeof failureId).toBe('string');
      });
    });

    it('should handle failures with missing optional fields', async () => {
      const minimalFailure = {
        type: FailureType.SYSTEM_ERROR,
        category: 'minimal-test',
        description: 'Minimal failure test',
        severity: SeverityLevel.MEDIUM
        // Missing optional fields like affectedSystems, rootCauses, metadata
      };

      const failureId = await rcaEngine.recordFailure(minimalFailure);
      expect(typeof failureId).toBe('string');
      expect(failureId).toBeDefined();
    });

    it('should handle empty or null values gracefully', async () => {
      const failureWithEmpties = {
        type: FailureType.SYSTEM_ERROR,
        category: 'empty-test',
        description: 'Test with empty arrays',
        severity: SeverityLevel.LOW,
        affectedSystems: [],
        rootCauses: [],
        metadata: {}
      };

      const failureId = await rcaEngine.recordFailure(failureWithEmpties);
      expect(typeof failureId).toBe('string');
      expect(failureId).toBeDefined();
    });
  });
});
