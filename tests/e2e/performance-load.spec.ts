/**
 * Performance and Load Testing Suite
 * Tests system behavior under various load conditions
 */

import { test, expect } from '@playwright/test';
import { DatabaseHelper } from '../helpers/database.helper';
import { ApiHelper } from '../helpers/api.helper';
import { ProcurementFlowHelper } from '../helpers/procurement-flow.helper';

test.describe('Performance and Load Tests', () => {
  let dbHelper: DatabaseHelper;
  let apiHelper: ApiHelper;

  test.beforeAll(async () => {
    dbHelper = new DatabaseHelper();
    apiHelper = new ApiHelper();
  });

  test.afterAll(async () => {
    await dbHelper.disconnect();
  });

  test('Concurrent Purchase Order Processing', async ({ browser }) => {
    const concurrentUsers = 10;
    const contexts = [];
    
    // Create multiple browser contexts to simulate concurrent users
    for (let i = 0; i < concurrentUsers; i++) {
      const context = await browser.newContext();
      const page = await context.newPage();
      contexts.push({ context, page, helper: new ProcurementFlowHelper(page) });
    }

    test.step('Process Multiple POs Simultaneously', async () => {
      const startTime = Date.now();
      
      const promises = contexts.map(async ({ page, helper }, index) => {
        const testData = {
          userId: `perf_user_${index}`,
          vendorId: `perf_vendor_${index}`,
          productId: `perf_product_${index}`,
          poNumber: `PO-PERF-${Date.now()}-${index}`
        };

        await dbHelper.setupTestData(testData);
        
        try {
          await page.goto('/dashboard');
          await helper.login(`test${index}@apent.com`, 'password123');
          
          const poData = {
            vendorId: testData.vendorId,
            items: [
              {
                productId: testData.productId,
                quantity: 50 + (index * 10),
                unitPrice: 1000 + (index * 100),
                totalPrice: (50 + (index * 10)) * (1000 + (index * 100))
              }
            ]
          };
          
          await helper.createPurchaseOrder(poData);
          await helper.approvePurchaseOrder(testData.poNumber);
          
          return { success: true, testData };
        } catch (error) {
          console.error(`PO creation failed for user ${index}:`, error);
          return { success: false, error: error.message, testData };
        }
      });

      const results = await Promise.allSettled(promises);
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      const successful = results.filter(r => r.status === 'fulfilled' && r.value.success).length;
      const failed = results.length - successful;
      
      console.log(`Performance Results: ${successful}/${concurrentUsers} successful in ${duration}ms`);
      console.log(`Average time per PO: ${duration / successful}ms`);
      
      expect(successful).toBeGreaterThan(concurrentUsers * 0.9); // 90% success rate
      expect(duration).toBeLessThan(60000); // Complete within 1 minute
    });

    // Cleanup
    for (const { context } of contexts) {
      await context.close();
    }
  });

  test('Database Performance Under Load', async () => {
    const operationsCount = 1000;
    
    test.step('Mass Data Creation', async () => {
      const startTime = Date.now();
      
      const promises = [];
      for (let i = 0; i < operationsCount; i++) {
        const testData = {
          userId: `load_user_${i}`,
          vendorId: `load_vendor_${i}`,
          productId: `load_product_${i}`,
          poNumber: `PO-LOAD-${i}`
        };
        
        promises.push(dbHelper.setupTestData(testData));
      }
      
      await Promise.all(promises);
      const endTime = Date.now();
      
      const duration = endTime - startTime;
      const avgTimePerOperation = duration / operationsCount;
      
      console.log(`Database Load Test: ${operationsCount} operations in ${duration}ms`);
      console.log(`Average time per operation: ${avgTimePerOperation.toFixed(2)}ms`);
      
      expect(avgTimePerOperation).toBeLessThan(50); // Less than 50ms per operation
    });

    test.step('Query Performance Test', async () => {
      const queryStartTime = Date.now();
      
      // Test complex queries
      const promises = [
        dbHelper.getCompleteFlowSummary('PO-LOAD-1'),
        dbHelper.getCompleteFlowSummary('PO-LOAD-100'),
        dbHelper.getCompleteFlowSummary('PO-LOAD-500'),
        dbHelper.getUserIncentiveBalance('load_user_1'),
        dbHelper.getUserIncentiveBalance('load_user_100')
      ];
      
      await Promise.all(promises);
      const queryEndTime = Date.now();
      const queryDuration = queryEndTime - queryStartTime;
      
      console.log(`Complex queries completed in ${queryDuration}ms`);
      expect(queryDuration).toBeLessThan(5000); // Less than 5 seconds
    });
  });

  test('API Endpoint Performance', async () => {
    test.step('Three-Way Matching Performance', async () => {
      const iterations = 50;
      const promises = [];
      
      const startTime = Date.now();
      
      for (let i = 0; i < iterations; i++) {
        promises.push(
          apiHelper.verifyThreeWayMatching(
            `PO-LOAD-${i}`,
            `GRN-LOAD-${i}`,
            `INV-LOAD-${i}`
          ).catch(error => ({ error: error.message }))
        );
      }
      
      const results = await Promise.all(promises);
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      const successful = results.filter(r => !r.error).length;
      const avgResponseTime = duration / iterations;
      
      console.log(`Three-way matching: ${successful}/${iterations} in ${duration}ms`);
      console.log(`Average response time: ${avgResponseTime.toFixed(2)}ms`);
      
      expect(avgResponseTime).toBeLessThan(200); // Less than 200ms per request
      expect(successful / iterations).toBeGreaterThan(0.95); // 95% success rate
    });

    test.step('Incentive Calculation Performance', async () => {
      const calculations = 100;
      const startTime = Date.now();
      
      const promises = Array.from({ length: calculations }, (_, i) =>
        apiHelper.calculateIncentiveRules({
          userId: `load_user_${i}`,
          transactionType: 'PROCUREMENT_COMMISSION',
          baseAmount: 100000 + (i * 1000),
          referenceData: { poNumber: `PO-LOAD-${i}` }
        }).catch(error => ({ error: error.message }))
      );
      
      const results = await Promise.all(promises);
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      const successful = results.filter(r => !r.error).length;
      console.log(`Incentive calculations: ${successful}/${calculations} in ${duration}ms`);
      
      expect(duration / calculations).toBeLessThan(100); // Less than 100ms per calculation
    });
  });
});

test.describe('Stress Tests - System Limits', () => {
  let dbHelper: DatabaseHelper;
  
  test.beforeAll(async () => {
    dbHelper = new DatabaseHelper();
  });

  test('Maximum Concurrent Transactions', async ({ browser }) => {
    const maxConcurrentTransactions = 50;
    
    test.step('Simulate High Transaction Volume', async () => {
      const contexts = [];
      
      // Create browser contexts for concurrent testing
      for (let i = 0; i < maxConcurrentTransactions; i++) {
        const context = await browser.newContext();
        const page = await context.newPage();
        contexts.push({ context, page });
      }
      
      const startTime = Date.now();
      
      const transactionPromises = contexts.map(async ({ page }, index) => {
        const testData = {
          userId: `stress_user_${index}`,
          vendorId: `stress_vendor_${index}`,
          productId: `stress_product_${index}`,
          poNumber: `PO-STRESS-${index}`
        };
        
        try {
          await dbHelper.setupTestData(testData);
          
          // Simulate rapid transaction processing
          const helper = new ProcurementFlowHelper(page);
          await page.goto('/dashboard');
          await helper.login(`stress${index}@apent.com`, 'password123');
          
          // Create PO
          await helper.createPurchaseOrder({
            vendorId: testData.vendorId,
            items: [
              {
                productId: testData.productId,
                quantity: 10,
                unitPrice: 1000,
                totalPrice: 10000
              }
            ]
          });
          
          return { success: true, userId: testData.userId };
        } catch (error) {
          return { success: false, error: error.message, userId: testData.userId };
        }
      });
      
      const results = await Promise.allSettled(transactionPromises);
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      const successful = results.filter(
        r => r.status === 'fulfilled' && r.value.success
      ).length;
      
      console.log(`Stress Test Results:`);
      console.log(`- Concurrent transactions: ${maxConcurrentTransactions}`);
      console.log(`- Successful: ${successful}`);
      console.log(`- Failed: ${maxConcurrentTransactions - successful}`);
      console.log(`- Total duration: ${duration}ms`);
      console.log(`- Success rate: ${((successful / maxConcurrentTransactions) * 100).toFixed(2)}%`);
      
      // Cleanup
      for (const { context } of contexts) {
        await context.close();
      }
      
      // System should handle at least 80% of concurrent transactions
      expect(successful / maxConcurrentTransactions).toBeGreaterThan(0.8);
    });
  });

  test('Database Connection Pool Limits', async () => {
    test.step('Test Connection Pool Exhaustion', async () => {
      const connectionAttempts = 100;
      const promises = [];
      
      for (let i = 0; i < connectionAttempts; i++) {
        promises.push(
          dbHelper.getPurchaseOrder(`PO-STRESS-${i % 10}`).catch(error => ({
            error: error.message
          }))
        );
      }
      
      const results = await Promise.all(promises);
      const successful = results.filter(r => !r.error).length;
      const failed = connectionAttempts - successful;
      
      console.log(`Connection Pool Test: ${successful}/${connectionAttempts} successful`);
      console.log(`Failed connections: ${failed}`);
      
      // System should handle most connections gracefully
      expect(successful / connectionAttempts).toBeGreaterThan(0.9);
    });
  });
});

test.describe('Recovery and Resilience Tests', () => {
  let apiHelper: ApiHelper;
  
  test.beforeAll(async () => {
    apiHelper = new ApiHelper();
  });

  test('Transaction Recovery After System Restart', async ({ page }) => {
    const helper = new ProcurementFlowHelper(page);
    const testData = {
      userId: `recovery_user`,
      vendorId: `recovery_vendor`,
      productId: `recovery_product`,
      poNumber: `PO-RECOVERY-${Date.now()}`
    };

    test.step('Create Incomplete Transaction', async () => {
      // Simulate a transaction that gets interrupted
      await page.goto('/dashboard');
      await helper.login('test@apent.com', 'password123');
      
      await helper.createPurchaseOrder({
        vendorId: testData.vendorId,
        items: [
          {
            productId: testData.productId,
            quantity: 100,
            unitPrice: 1500,
            totalPrice: 150000
          }
        ]
      });
      
      // Simulate system interruption during approval
      await apiHelper.simulateDelayedProcessing(testData.poNumber, 5);
    });

    test.step('Verify Recovery on System Restart', async () => {
      // Simulate system restart by creating new page context
      await page.reload();
      await helper.login('test@apent.com', 'password123');
      
      // Check if transaction can be completed
      await helper.approvePurchaseOrder(testData.poNumber);
      
      // Verify transaction integrity
      const auditTrail = await apiHelper.getAuditTrail(testData.poNumber, 'PURCHASE_ORDER');
      
      expect(auditTrail.events).toContainEqual(
        expect.objectContaining({
          action: 'CREATED',
          status: 'COMPLETED'
        })
      );
      
      expect(auditTrail.events).toContainEqual(
        expect.objectContaining({
          action: 'APPROVED',
          status: 'COMPLETED'
        })
      );
    });
  });

  test('Network Failure Recovery', async ({ page }) => {
    test.step('Simulate Network Interruption', async () => {
      // Simulate offline mode
      await page.context().setOffline(true);
      
      const helper = new ProcurementFlowHelper(page);
      await page.goto('/dashboard');
      
      // Verify graceful handling of network failure
      const networkError = page.waitForEvent('pageerror');
      
      try {
        await helper.login('test@apent.com', 'password123');
      } catch (error) {
        expect(error.message).toContain('network');
      }
      
      // Restore network
      await page.context().setOffline(false);
      
      // Verify recovery
      await page.reload();
      await helper.login('test@apent.com', 'password123');
      await expect(page).toHaveURL('/dashboard');
    });
  });
});
