/**
 * Utility functions for APEnt load testing
 * Common functions used across different test scenarios
 */

import { check, sleep } from 'k6';
import { Rate, Trend, Counter, Gauge } from 'k6/metrics';
import { randomItem, randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js';
import { BASE_CONFIG, HTTP_OPTIONS, CUSTOM_METRICS } from '../config/base.js';

// Custom metrics
export const orderProcessingTime = new Trend(CUSTOM_METRICS.orderProcessingTime);
export const referralProcessingTime = new Trend(CUSTOM_METRICS.referralProcessingTime);
export const dashboardQueryTime = new Trend(CUSTOM_METRICS.dashboardQueryTime);
export const paymentProcessingTime = new Trend(CUSTOM_METRICS.paymentProcessingTime);
export const ordersPerSecond = new Rate(CUSTOM_METRICS.ordersPerSecond);
export const referralsPerSecond = new Rate(CUSTOM_METRICS.referralsPerSecond);
export const errorRate = new Rate('errors');
export const successRate = new Rate('success');

/**
 * Authentication utilities
 */
export class AuthUtils {
  static getAuthHeaders(token = null) {
    const authToken = token || BASE_CONFIG.userToken;
    return {
      ...HTTP_OPTIONS.headers,
      'Authorization': `Bearer ${authToken}`
    };
  }
  
  static getAdminHeaders() {
    return this.getAuthHeaders(BASE_CONFIG.adminToken);
  }
  
  static getUserHeaders() {
    return this.getAuthHeaders(BASE_CONFIG.userToken);
  }
}

/**
 * Data generation utilities
 */
export class DataGenerator {
  static generatePurchaseOrder() {
    const supplier = randomItem(BASE_CONFIG.testData.purchaseOrders.suppliers);
    const category = randomItem(BASE_CONFIG.testData.purchaseOrders.categories);
    const amount = randomIntBetween(
      BASE_CONFIG.testData.purchaseOrders.minAmount,
      BASE_CONFIG.testData.purchaseOrders.maxAmount
    );
    
    return {
      supplierId: supplier.id,
      supplierName: supplier.name,
      category: category,
      items: this.generateOrderItems(),
      totalAmount: amount,
      currency: 'INR',
      priority: randomItem(['low', 'normal', 'high', 'urgent']),
      department: randomItem(['procurement', 'operations', 'finance', 'IT']),
      requestedBy: randomItem(BASE_CONFIG.testData.users).id,
      deliveryDate: new Date(Date.now() + randomIntBetween(7, 30) * 24 * 60 * 60 * 1000).toISOString(),
      notes: `Load test order - ${Date.now()}`
    };
  }
  
  static generateOrderItems() {
    const itemCount = randomIntBetween(1, 10);
    const items = [];
    
    for (let i = 0; i < itemCount; i++) {
      items.push({
        name: `Item ${i + 1}`,
        description: `Load test item ${i + 1}`,
        quantity: randomIntBetween(1, 100),
        unitPrice: randomIntBetween(10, 1000),
        category: randomItem(BASE_CONFIG.testData.purchaseOrders.categories)
      });
    }
    
    return items;
  }
  
  static generateReferral() {
    const referrer = randomItem(BASE_CONFIG.testData.users);
    const channel = randomItem(BASE_CONFIG.testData.referrals.channels);
    const source = randomItem(BASE_CONFIG.testData.referrals.sources);
    
    return {
      referrerId: referrer.id,
      referrerEmail: referrer.email,
      refereeEmail: `referee${Date.now()}@example.com`,
      refereeName: `Test Referee ${Date.now()}`,
      channel: channel,
      source: source,
      campaignId: `campaign-${randomIntBetween(1, 10)}`,
      incentiveRate: randomItem(BASE_CONFIG.testData.referrals.incentiveRates),
      metadata: {
        userAgent: 'k6-load-test',
        ip: '127.0.0.1',
        timestamp: new Date().toISOString()
      }
    };
  }
  
  static generateDashboardQuery() {
    const queryType = randomItem(BASE_CONFIG.testData.dashboardQueries);
    const timeRange = randomItem(['1h', '24h', '7d', '30d', '90d']);
    const filters = this.generateFilters(queryType);
    
    return {
      queryType: queryType,
      timeRange: timeRange,
      filters: filters,
      aggregation: randomItem(['sum', 'avg', 'count', 'max', 'min']),
      groupBy: randomItem(['date', 'category', 'department', 'user', 'supplier'])
    };
  }
  
  static generateFilters(queryType) {
    const baseFilters = {
      department: randomItem(['procurement', 'finance', 'sales', 'operations', 'all']),
      status: randomItem(['active', 'completed', 'pending', 'cancelled', 'all'])
    };
    
    switch (queryType) {
      case 'orders-summary':
        return {
          ...baseFilters,
          amountRange: { min: 1000, max: 100000 },
          supplier: randomItem(['all', ...BASE_CONFIG.testData.purchaseOrders.suppliers.slice(0, 5).map(s => s.name)])
        };
        
      case 'referral-performance':
        return {
          ...baseFilters,
          channel: randomItem(['all', ...BASE_CONFIG.testData.referrals.channels]),
          incentiveType: randomItem(['percentage', 'fixed', 'tiered'])
        };
        
      case 'financial-overview':
        return {
          ...baseFilters,
          currency: 'INR',
          includeProjections: Math.random() > 0.5
        };
        
      default:
        return baseFilters;
    }
  }
  
  static generatePayment() {
    const amount = randomIntBetween(1000, 100000);
    return {
      orderId: randomIntBetween(1, 10000),
      amount: amount,
      currency: 'INR',
      paymentMethod: randomItem(['bank_transfer', 'upi', 'card', 'wallet']),
      bankDetails: {
        accountNumber: `ACC${randomIntBetween(100000, 999999)}`,
        ifscCode: 'BARB0TEST01',
        bankName: 'Bank of Baroda'
      },
      reference: `PAY-${Date.now()}-${randomIntBetween(1000, 9999)}`
    };
  }
}

/**
 * Response validation utilities
 */
export class ResponseValidator {
  static validateResponse(response, expectedStatus = 200, customChecks = {}) {
    const checks = {
      'status is correct': (r) => r.status === expectedStatus,
      'response time < 5s': (r) => r.timings.duration < 5000,
      'has response body': (r) => r.body && r.body.length > 0,
      ...customChecks
    };
    
    const result = check(response, checks);
    
    // Record metrics
    if (result) {
      successRate.add(1);
    } else {
      errorRate.add(1);
    }
    
    return result;
  }
  
  static validateOrderResponse(response) {
    return this.validateResponse(response, 201, {
      'has order ID': (r) => JSON.parse(r.body).id !== undefined,
      'has total amount': (r) => JSON.parse(r.body).totalAmount !== undefined,
      'has status': (r) => JSON.parse(r.body).status !== undefined
    });
  }
  
  static validateReferralResponse(response) {
    return this.validateResponse(response, 201, {
      'has referral ID': (r) => JSON.parse(r.body).referralId !== undefined,
      'has tracking code': (r) => JSON.parse(r.body).trackingCode !== undefined,
      'has incentive details': (r) => JSON.parse(r.body).incentive !== undefined
    });
  }
  
  static validateDashboardResponse(response) {
    return this.validateResponse(response, 200, {
      'has data array': (r) => Array.isArray(JSON.parse(r.body).data),
      'has metadata': (r) => JSON.parse(r.body).metadata !== undefined,
      'response time < 3s for dashboard': (r) => r.timings.duration < 3000
    });
  }
  
  static validatePaymentResponse(response) {
    return this.validateResponse(response, 200, {
      'has payment ID': (r) => JSON.parse(r.body).paymentId !== undefined,
      'has status': (r) => JSON.parse(r.body).status !== undefined,
      'has transaction reference': (r) => JSON.parse(r.body).transactionRef !== undefined
    });
  }
}

/**
 * Load testing utilities
 */
export class LoadTestUtils {
  static randomSleep(min = 1, max = 5) {
    sleep(randomIntBetween(min, max));
  }
  
  static thinkTime() {
    // Simulate user think time between actions
    sleep(randomIntBetween(1, 3));
  }
  
  static simulateUserBehavior() {
    // Simulate realistic user behavior patterns
    const actions = [
      () => sleep(0.5), // Quick action
      () => sleep(2),   // Normal action
      () => sleep(5),   // Slow action (reading, thinking)
    ];
    
    const weights = [0.6, 0.3, 0.1]; // 60% quick, 30% normal, 10% slow
    const rand = Math.random();
    
    if (rand < weights[0]) {
      actions[0]();
    } else if (rand < weights[0] + weights[1]) {
      actions[1]();
    } else {
      actions[2]();
    }
  }
  
  static recordCustomMetric(metricName, value) {
    switch (metricName) {
      case 'order_processing':
        orderProcessingTime.add(value);
        ordersPerSecond.add(1);
        break;
      case 'referral_processing':
        referralProcessingTime.add(value);
        referralsPerSecond.add(1);
        break;
      case 'dashboard_query':
        dashboardQueryTime.add(value);
        break;
      case 'payment_processing':
        paymentProcessingTime.add(value);
        break;
    }
  }
  
  static handleError(response, operation) {
    console.error(`Error in ${operation}: Status ${response.status}, Body: ${response.body}`);
    errorRate.add(1);
    
    // Determine if error is retryable
    const retryableErrors = [502, 503, 504, 429];
    if (retryableErrors.includes(response.status)) {
      console.log(`Retryable error detected for ${operation}, implementing backoff`);
      sleep(randomIntBetween(1, 5)); // Exponential backoff simulation
      return true;
    }
    
    return false;
  }
}

/**
 * Database utilities for load testing
 */
export class DatabaseUtils {
  static async setupTestData() {
    // This would typically connect to test database and create test data
    console.log('Setting up test data...');
    
    // Generate test users, suppliers, etc.
    return {
      users: BASE_CONFIG.testData.users,
      suppliers: BASE_CONFIG.testData.purchaseOrders.suppliers
    };
  }
  
  static async cleanupTestData() {
    console.log('Cleaning up test data...');
    // Clean up any test data created during load testing
  }
}

/**
 * Monitoring and reporting utilities
 */
export class MonitoringUtils {
  static logTestStart(scenarioName) {
    console.log(`Starting load test scenario: ${scenarioName}`);
    console.log(`Configuration: ${JSON.stringify({
      baseUrl: BASE_CONFIG.baseUrl,
      duration: BASE_CONFIG.defaultDuration,
      vus: BASE_CONFIG.defaultVus
    })}`);
  }
  
  static logTestEnd(scenarioName) {
    console.log(`Completed load test scenario: ${scenarioName}`);
  }
  
  static logMetrics(metrics) {
    console.log('Test Metrics:', JSON.stringify(metrics, null, 2));
  }
}

export default {
  AuthUtils,
  DataGenerator,
  ResponseValidator,
  LoadTestUtils,
  DatabaseUtils,
  MonitoringUtils
};
