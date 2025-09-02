/**
 * APEnt Load Test Orchestrator
 * Runs comprehensive load tests across all scenarios
 * Supports individual tests, full suite, and custom combinations
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js';

import { BASE_CONFIG, LOAD_STAGES } from '../config/base.js';
import {
  AuthUtils,
  DataGenerator,
  ResponseValidator,
  LoadTestUtils,
  MonitoringUtils
} from '../utils/common.js';

// Orchestrator metrics
const testSuiteCompletion = new Rate('test_suite_completion');
const overallSystemHealth = new Rate('overall_system_health');
const crossScenarioErrors = new Counter('cross_scenario_errors');
const testOrchestrationTime = new Trend('test_orchestration_duration');

// Test scenario configurations
const TEST_SCENARIOS = {
  'order-burst': {
    name: 'High-Volume Order Burst',
    weight: 0.4, // 40% of mixed load
    endpoints: ['/orders', '/orders/{id}/approve', '/orders/{id}/three-way-matching'],
    operations: ['create', 'modify', 'approve', 'cancel']
  },
  'referral-spike': {
    name: 'Referral Spike',
    weight: 0.35, // 35% of mixed load
    endpoints: ['/referrals', '/referrals/track', '/referrals/{id}/convert', '/referrals/{id}/payout'],
    operations: ['register', 'track', 'convert', 'payout']
  },
  'dashboard-queries': {
    name: 'Dashboard Queries',
    weight: 0.25, // 25% of mixed load
    endpoints: ['/dashboard/widgets/*', '/dashboard/reports/*', '/dashboard/realtime/*', '/dashboard/analytics/*'],
    operations: ['load', 'report', 'realtime', 'export']
  }
};

// Default orchestrator configuration
export let options = {
  stages: LOAD_STAGES.stress, // Use stress testing pattern for orchestrator
  thresholds: {
    ...BASE_CONFIG.thresholds,
    
    // Orchestrator-specific thresholds
    'test_suite_completion': ['rate>0.95'], // 95% test completion rate
    'overall_system_health': ['rate>0.90'], // 90% system health during mixed load
    'cross_scenario_errors': ['count<200'], // Less than 200 cross-scenario errors
    'test_orchestration_duration': ['p(95)<60000'], // Test orchestration under 60s
    
    // Enhanced system-wide thresholds
    'http_req_duration': ['p(90)<5000', 'p(95)<8000'], // More lenient for mixed load
    'http_req_failed': ['rate<0.15'], // 15% failure rate acceptable under stress
  }
};

export function setup() {
  MonitoringUtils.logTestStart('Load Test Orchestrator - Full Suite');
  
  // Verify all systems are ready
  const systemChecks = performSystemReadinessCheck();
  
  if (!systemChecks.allHealthy) {
    console.error('System readiness check failed:', systemChecks.issues);
    throw new Error('System not ready for load testing');
  }
  
  // Initialize test data
  const testData = initializeTestData();
  
  return {
    authHeaders: AuthUtils.getUserHeaders(),
    adminHeaders: AuthUtils.getAdminHeaders(),
    testStartTime: Date.now(),
    systemBaseline: systemChecks.baseline,
    testData: testData,
    scenarioCounters: initializeScenarioCounters()
  };
}

export default function(data) {
  const userId = __VU;
  const iteration = __ITER;
  
  // Determine which scenario to run based on weights
  const scenario = selectScenarioByWeight();
  
  // Execute the selected scenario
  group(`Scenario: ${scenario.name}`, () => {
    executeScenario(scenario, data);
  });
  
  // Cross-scenario health check (every 10th iteration)
  if (iteration % 10 === 0) {
    group('System Health Check', () => {
      performHealthCheck(data);
    });
  }
  
  // Record scenario execution
  data.scenarioCounters[scenario.key]++;
  
  LoadTestUtils.simulateUserBehavior();
}

/**
 * Select scenario based on configured weights
 */
function selectScenarioByWeight() {
  const random = Math.random();
  let cumulativeWeight = 0;
  
  for (const [key, scenario] of Object.entries(TEST_SCENARIOS)) {
    cumulativeWeight += scenario.weight;
    if (random <= cumulativeWeight) {
      return { ...scenario, key: key };
    }
  }
  
  // Fallback to first scenario
  return { ...TEST_SCENARIOS['order-burst'], key: 'order-burst' };
}

/**
 * Execute a specific test scenario
 */
function executeScenario(scenario, data) {
  const startTime = Date.now();
  
  try {
    switch (scenario.key) {
      case 'order-burst':
        executeOrderBurstScenario(data);
        break;
      case 'referral-spike':
        executeReferralSpikeScenario(data);
        break;
      case 'dashboard-queries':
        executeDashboardQueriesScenario(data);
        break;
      default:
        console.warn(`Unknown scenario: ${scenario.key}`);
    }
    
    testSuiteCompletion.add(1);
    
  } catch (error) {
    console.error(`Error in scenario ${scenario.key}:`, error.message);
    crossScenarioErrors.add(1);
    testSuiteCompletion.add(0);
  }
  
  const endTime = Date.now();
  testOrchestrationTime.add(endTime - startTime);
}

/**
 * Execute order burst scenario operations
 */
function executeOrderBurstScenario(data) {
  const operation = randomIntBetween(1, 100);
  
  if (operation <= 70) {
    // 70% - Create order
    const orderData = DataGenerator.generatePurchaseOrder();
    const response = http.post(
      `${BASE_CONFIG.apiUrl}/orders`,
      JSON.stringify(orderData),
      { headers: data.authHeaders }
    );
    ResponseValidator.validateOrderResponse(response);
    
  } else if (operation <= 85) {
    // 15% - Approve order
    const orderId = randomIntBetween(1, 1000);
    const response = http.put(
      `${BASE_CONFIG.apiUrl}/orders/${orderId}/approve`,
      JSON.stringify({ approvedBy: 'load-test-admin' }),
      { headers: data.adminHeaders }
    );
    ResponseValidator.validateResponse(response, 200);
    
  } else if (operation <= 95) {
    // 10% - Modify order
    const orderId = randomIntBetween(1, 1000);
    const response = http.patch(
      `${BASE_CONFIG.apiUrl}/orders/${orderId}`,
      JSON.stringify({ priority: 'urgent' }),
      { headers: data.authHeaders }
    );
    ResponseValidator.validateResponse(response, 200);
    
  } else {
    // 5% - Three-way matching
    const orderId = randomIntBetween(1, 1000);
    const matchingData = {
      grnNumber: `GRN-${Date.now()}`,
      invoiceNumber: `INV-${Date.now()}`
    };
    const response = http.post(
      `${BASE_CONFIG.apiUrl}/orders/${orderId}/three-way-matching`,
      JSON.stringify(matchingData),
      { headers: data.authHeaders }
    );
    ResponseValidator.validateResponse(response, 200);
  }
}

/**
 * Execute referral spike scenario operations
 */
function executeReferralSpikeScenario(data) {
  const operation = randomIntBetween(1, 100);
  
  if (operation <= 40) {
    // 40% - Register referral
    const referralData = DataGenerator.generateReferral();
    const response = http.post(
      `${BASE_CONFIG.apiUrl}/referrals`,
      JSON.stringify(referralData),
      { headers: data.authHeaders }
    );
    ResponseValidator.validateReferralResponse(response);
    
  } else if (operation <= 60) {
    // 20% - Track referral
    const trackingData = {
      trackingCode: `TRACK-${randomIntBetween(100000, 999999)}`,
      eventType: 'click',
      timestamp: new Date().toISOString()
    };
    const response = http.post(
      `${BASE_CONFIG.apiUrl}/referrals/track`,
      JSON.stringify(trackingData),
      { headers: data.authHeaders }
    );
    ResponseValidator.validateResponse(response, 200);
    
  } else if (operation <= 80) {
    // 20% - Convert referral
    const referralId = randomIntBetween(1, 1000);
    const conversionData = {
      conversionType: 'purchase',
      conversionValue: randomIntBetween(1000, 50000)
    };
    const response = http.post(
      `${BASE_CONFIG.apiUrl}/referrals/${referralId}/convert`,
      JSON.stringify(conversionData),
      { headers: data.authHeaders }
    );
    ResponseValidator.validateResponse(response, 200);
    
  } else {
    // 20% - Process payout
    const referralId = randomIntBetween(1, 1000);
    const payoutData = {
      payoutMethod: 'bank_transfer',
      bankDetails: { accountNumber: 'ACC123456', ifscCode: 'BARB0TEST01' }
    };
    const response = http.post(
      `${BASE_CONFIG.apiUrl}/referrals/${referralId}/payout`,
      JSON.stringify(payoutData),
      { headers: data.adminHeaders }
    );
    ResponseValidator.validateResponse(response, 200);
  }
}

/**
 * Execute dashboard queries scenario operations
 */
function executeDashboardQueriesScenario(data) {
  const operation = randomIntBetween(1, 100);
  
  if (operation <= 40) {
    // 40% - Load dashboard widget
    const widgetType = randomIntBetween(1, 4) === 1 ? 'order_count' : 
                      randomIntBetween(1, 3) === 1 ? 'revenue_trend' : 
                      randomIntBetween(1, 2) === 1 ? 'financial_analytics' : 'live_orders';
    
    const response = http.get(
      `${BASE_CONFIG.apiUrl}/dashboard/widgets/${widgetType}`,
      { headers: data.authHeaders }
    );
    ResponseValidator.validateDashboardResponse(response);
    
  } else if (operation <= 65) {
    // 25% - Generate report
    const reportType = randomIntBetween(1, 3) === 1 ? 'financial_summary' :
                      randomIntBetween(1, 2) === 1 ? 'procurement_analysis' : 'referral_performance';
    
    const reportParams = {
      dateRange: {
        start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        end: new Date().toISOString()
      }
    };
    
    const response = http.post(
      `${BASE_CONFIG.apiUrl}/dashboard/reports/${reportType}`,
      JSON.stringify(reportParams),
      { headers: data.authHeaders }
    );
    ResponseValidator.validateResponse(response, 200);
    
  } else if (operation <= 85) {
    // 20% - Real-time query
    const endpoint = randomIntBetween(1, 3) === 1 ? 'live-orders' :
                    randomIntBetween(1, 2) === 1 ? 'active-sessions' : 'system-metrics';
    
    const response = http.get(
      `${BASE_CONFIG.apiUrl}/dashboard/realtime/${endpoint}`,
      { headers: data.authHeaders }
    );
    ResponseValidator.validateResponse(response, 200);
    
  } else {
    // 15% - Export data
    const exportParams = {
      dataType: 'orders',
      format: 'csv',
      dateRange: {
        start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        end: new Date().toISOString()
      }
    };
    
    const response = http.post(
      `${BASE_CONFIG.apiUrl}/dashboard/export`,
      JSON.stringify(exportParams),
      { headers: data.authHeaders }
    );
    ResponseValidator.validateResponse(response, 200);
  }
}

/**
 * Perform system readiness check before starting tests
 */
function performSystemReadinessCheck() {
  console.log('Performing system readiness check...');
  
  const checks = {
    allHealthy: true,
    issues: [],
    baseline: {}
  };
  
  // Check main API health
  const apiHealth = http.get(`${BASE_CONFIG.baseUrl}/health`);
  const apiHealthy = check(apiHealth, { 'API is healthy': (r) => r.status === 200 });
  if (!apiHealthy) {
    checks.allHealthy = false;
    checks.issues.push('Main API is not healthy');
  }
  
  // Check database connectivity
  const dbHealth = http.get(`${BASE_CONFIG.apiUrl}/health/database`);
  const dbHealthy = check(dbHealth, { 'Database is healthy': (r) => r.status === 200 });
  if (!dbHealthy) {
    checks.allHealthy = false;
    checks.issues.push('Database is not accessible');
  }
  
  // Check external services
  const servicesHealth = http.get(`${BASE_CONFIG.apiUrl}/health/services`);
  const servicesHealthy = check(servicesHealth, { 'External services are healthy': (r) => r.status === 200 });
  if (!servicesHealthy) {
    checks.allHealthy = false;
    checks.issues.push('External services are not healthy');
  }
  
  // Capture baseline metrics
  const metricsResponse = http.get(`${BASE_CONFIG.apiUrl}/metrics`);
  if (metricsResponse.status === 200) {
    try {
      checks.baseline = JSON.parse(metricsResponse.body);
    } catch (error) {
      console.warn('Could not parse baseline metrics');
    }
  }
  
  return checks;
}

/**
 * Perform periodic health check during test execution
 */
function performHealthCheck(data) {
  const healthResponse = http.get(`${BASE_CONFIG.baseUrl}/health`);
  const isHealthy = check(healthResponse, {
    'System is still healthy': (r) => r.status === 200,
    'Response time acceptable': (r) => r.timings.duration < 10000
  });
  
  overallSystemHealth.add(isHealthy ? 1 : 0);
  
  if (!isHealthy) {
    console.warn(`Health check failed at iteration ${__ITER}: Status ${healthResponse.status}`);
    crossScenarioErrors.add(1);
  }
  
  // Check system resources (if endpoint available)
  const resourcesResponse = http.get(`${BASE_CONFIG.apiUrl}/metrics/resources`);
  if (resourcesResponse.status === 200) {
    try {
      const resources = JSON.parse(resourcesResponse.body);
      
      // Alert on high resource usage
      if (resources.memoryUsage > 90) {
        console.warn(`High memory usage detected: ${resources.memoryUsage}%`);
      }
      
      if (resources.cpuUsage > 85) {
        console.warn(`High CPU usage detected: ${resources.cpuUsage}%`);
      }
      
    } catch (error) {
      // Ignore parsing errors
    }
  }
}

/**
 * Initialize test data for all scenarios
 */
function initializeTestData() {
  console.log('Initializing test data...');
  
  return {
    orders: Array.from({ length: 1000 }, (_, i) => ({ id: i + 1 })),
    referrals: Array.from({ length: 1000 }, (_, i) => ({ id: i + 1 })),
    users: BASE_CONFIG.testData.users,
    suppliers: BASE_CONFIG.testData.purchaseOrders.suppliers
  };
}

/**
 * Initialize scenario execution counters
 */
function initializeScenarioCounters() {
  const counters = {};
  for (const key of Object.keys(TEST_SCENARIOS)) {
    counters[key] = 0;
  }
  return counters;
}

/**
 * Comprehensive stress test - runs all scenarios simultaneously
 */
export function comprehensiveStressTest(data) {
  console.log('Running comprehensive stress test...');
  
  // Execute multiple operations in parallel
  const operations = [
    () => executeOrderBurstScenario(data),
    () => executeReferralSpikeScenario(data),
    () => executeDashboardQueriesScenario(data)
  ];
  
  // Run 2-5 operations concurrently
  const concurrentOps = randomIntBetween(2, 5);
  
  for (let i = 0; i < concurrentOps; i++) {
    const operation = operations[i % operations.length];
    operation();
    sleep(0.1); // Small delay between concurrent operations
  }
}

export function teardown(data) {
  MonitoringUtils.logTestEnd('Load Test Orchestrator - Full Suite');
  
  const testDuration = (Date.now() - data.testStartTime) / 1000;
  console.log(`Full test suite completed in ${testDuration} seconds`);
  
  // Log scenario distribution
  console.log('Scenario Execution Distribution:');
  for (const [scenario, count] of Object.entries(data.scenarioCounters)) {
    const percentage = ((count / Object.values(data.scenarioCounters).reduce((a, b) => a + b, 0)) * 100).toFixed(2);
    console.log(`- ${TEST_SCENARIOS[scenario].name}: ${count} executions (${percentage}%)`);
  }
  
  // Log final system health
  console.log(`Final system health rate: ${(overallSystemHealth.rate * 100).toFixed(2)}%`);
  console.log(`Cross-scenario errors: ${crossScenarioErrors.count}`);
  console.log(`Test suite completion rate: ${(testSuiteCompletion.rate * 100).toFixed(2)}%`);
  
  // Final system health check
  const finalHealth = http.get(`${BASE_CONFIG.baseUrl}/health`);
  console.log(`Final health check status: ${finalHealth.status}`);
  
  // Generate load test summary
  generateLoadTestSummary(data, testDuration);
}

/**
 * Generate comprehensive load test summary
 */
function generateLoadTestSummary(data, testDuration) {
  const summary = {
    testDuration: `${testDuration} seconds`,
    scenarioDistribution: data.scenarioCounters,
    systemHealth: {
      overallHealthRate: overallSystemHealth.rate,
      crossScenarioErrors: crossScenarioErrors.count,
      testCompletionRate: testSuiteCompletion.rate
    },
    recommendations: []
  };
  
  // Generate recommendations based on results
  if (overallSystemHealth.rate < 0.9) {
    summary.recommendations.push('System health is below 90% - investigate resource constraints');
  }
  
  if (crossScenarioErrors.count > 100) {
    summary.recommendations.push('High error count detected - review error logs and system capacity');
  }
  
  if (testSuiteCompletion.rate < 0.95) {
    summary.recommendations.push('Test completion rate is low - check for timeout or resource issues');
  }
  
  console.log('Load Test Summary:', JSON.stringify(summary, null, 2));
}

// Alternative orchestrator configurations
export const quickSmokeTestOptions = {
  stages: [
    { duration: '30s', target: 10 },
    { duration: '1m', target: 10 },
    { duration: '30s', target: 0 }
  ],
  thresholds: {
    'http_req_duration': ['p(95)<3000'],
    'http_req_failed': ['rate<0.05']
  }
};

export const enduranceTestOptions = {
  stages: LOAD_STAGES.soak,
  thresholds: {
    ...options.thresholds,
    'http_req_duration': ['p(90)<8000'], // More lenient for long tests
    'http_req_failed': ['rate<0.20'] // Higher failure tolerance for endurance
  }
};
