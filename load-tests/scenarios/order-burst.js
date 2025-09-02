/**
 * High-Volume Order Burst Load Test
 * Simulates sudden spikes in purchase order creation and processing
 * 
 * Scenarios tested:
 * 1. Normal order flow
 * 2. Peak order bursts (10x normal volume)
 * 3. Sustained high volume
 * 4. Order processing pipeline stress
 * 5. Database connection pooling under load
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js';

import { BASE_CONFIG, LOAD_STAGES, PERFORMANCE_BENCHMARKS } from '../config/base.js';
import {
  AuthUtils,
  DataGenerator,
  ResponseValidator,
  LoadTestUtils,
  MonitoringUtils,
  orderProcessingTime,
  ordersPerSecond
} from '../utils/common.js';

// Test-specific metrics
const orderCreationTime = new Trend('order_creation_duration');
const orderApprovalTime = new Trend('order_approval_duration');
const orderModificationTime = new Trend('order_modification_duration');
const orderCancellationTime = new Trend('order_cancellation_duration');
const threeWayMatchingTime = new Trend('three_way_matching_duration');
const orderErrors = new Counter('order_processing_errors');
const concurrentOrders = new Rate('concurrent_orders_success');

// Test configuration
export let options = {
  stages: LOAD_STAGES.spike, // Use spike testing pattern
  thresholds: {
    ...BASE_CONFIG.thresholds,
    
    // Order-specific thresholds
    'order_creation_duration': [`p(90)<${PERFORMANCE_BENCHMARKS.purchaseOrder.creation}`],
    'order_approval_duration': [`p(90)<${PERFORMANCE_BENCHMARKS.purchaseOrder.approval}`],
    'order_modification_duration': [`p(90)<${PERFORMANCE_BENCHMARKS.purchaseOrder.modification}`],
    'three_way_matching_duration': ['p(95)<3000'], // 3 seconds for complex matching
    
    // Volume thresholds
    'concurrent_orders_success': ['rate>0.95'], // 95% success rate for concurrent orders
    'order_processing_errors': ['count<100'], // Less than 100 errors total
    'orders_per_second': ['rate>5'] // At least 5 orders per second during peak
  },
  
  // Extended timeout for high-volume scenarios
  timeout: '60s'
};

export function setup() {
  MonitoringUtils.logTestStart('High-Volume Order Burst');
  
  // Verify system is ready
  const healthCheck = http.get(`${BASE_CONFIG.baseUrl}/health`);
  check(healthCheck, {
    'system is healthy': (r) => r.status === 200
  });
  
  return {
    authHeaders: AuthUtils.getUserHeaders(),
    adminHeaders: AuthUtils.getAdminHeaders(),
    testStartTime: Date.now()
  };
}

export default function(data) {
  // Simulate different user behaviors based on virtual user ID
  const userId = __VU;
  const iteration = __ITER;
  
  // 70% order creation, 15% order modification, 10% approval, 5% cancellation
  const actionProbability = Math.random();
  
  if (actionProbability < 0.7) {
    createPurchaseOrder(data);
  } else if (actionProbability < 0.85) {
    modifyExistingOrder(data);
  } else if (actionProbability < 0.95) {
    approveOrder(data);
  } else {
    cancelOrder(data);
  }
  
  // Simulate user think time
  LoadTestUtils.simulateUserBehavior();
}

/**
 * Create a new purchase order
 */
function createPurchaseOrder(data) {
  const orderData = DataGenerator.generatePurchaseOrder();
  
  const startTime = Date.now();
  const response = http.post(
    `${BASE_CONFIG.apiUrl}/orders`,
    JSON.stringify(orderData),
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  // Record metrics
  const duration = endTime - startTime;
  orderCreationTime.add(duration);
  orderProcessingTime.add(duration);
  ordersPerSecond.add(1);
  
  const isValid = ResponseValidator.validateOrderResponse(response);
  
  if (isValid) {
    concurrentOrders.add(1);
    
    // Store order ID for subsequent operations
    const orderResponse = JSON.parse(response.body);
    const orderId = orderResponse.id;
    
    // Simulate immediate follow-up actions (25% chance)
    if (Math.random() < 0.25) {
      sleep(randomIntBetween(1, 3));
      performFollowUpActions(orderId, data);
    }
    
  } else {
    orderErrors.add(1);
    LoadTestUtils.handleError(response, 'order creation');
  }
}

/**
 * Modify an existing order
 */
function modifyExistingOrder(data) {
  // Use a random order ID (simulate existing orders)
  const orderId = randomIntBetween(1, 1000);
  const modifications = {
    priority: 'urgent',
    notes: `Modified during load test at ${Date.now()}`,
    items: DataGenerator.generateOrderItems().slice(0, 3) // Add/modify some items
  };
  
  const startTime = Date.now();
  const response = http.patch(
    `${BASE_CONFIG.apiUrl}/orders/${orderId}`,
    JSON.stringify(modifications),
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  orderModificationTime.add(duration);
  
  const isValid = ResponseValidator.validateResponse(response, 200, {
    'has modified fields': (r) => {
      const body = JSON.parse(r.body);
      return body.priority === 'urgent';
    }
  });
  
  if (!isValid) {
    orderErrors.add(1);
  }
}

/**
 * Approve an order (admin action)
 */
function approveOrder(data) {
  const orderId = randomIntBetween(1, 1000);
  const approvalData = {
    status: 'approved',
    approvedBy: 'load-test-admin',
    approvalNotes: 'Approved during load test',
    approvalDate: new Date().toISOString()
  };
  
  const startTime = Date.now();
  const response = http.put(
    `${BASE_CONFIG.apiUrl}/orders/${orderId}/approve`,
    JSON.stringify(approvalData),
    { headers: data.adminHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  orderApprovalTime.add(duration);
  
  const isValid = ResponseValidator.validateResponse(response, 200, {
    'order is approved': (r) => JSON.parse(r.body).status === 'approved'
  });
  
  if (isValid) {
    // Trigger three-way matching simulation (30% chance)
    if (Math.random() < 0.3) {
      simulateThreeWayMatching(orderId, data);
    }
  } else {
    orderErrors.add(1);
  }
}

/**
 * Cancel an order
 */
function cancelOrder(data) {
  const orderId = randomIntBetween(1, 1000);
  const cancellationData = {
    reason: 'Load test cancellation',
    cancelledBy: 'load-test-user'
  };
  
  const startTime = Date.now();
  const response = http.delete(
    `${BASE_CONFIG.apiUrl}/orders/${orderId}`,
    JSON.stringify(cancellationData),
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  orderCancellationTime.add(duration);
  
  ResponseValidator.validateResponse(response, 200, {
    'order is cancelled': (r) => JSON.parse(r.body).status === 'cancelled'
  });
}

/**
 * Simulate three-way matching process (PO, GRN, Invoice)
 */
function simulateThreeWayMatching(orderId, data) {
  const matchingData = {
    orderId: orderId,
    grnNumber: `GRN-${Date.now()}-${randomIntBetween(1000, 9999)}`,
    invoiceNumber: `INV-${Date.now()}-${randomIntBetween(1000, 9999)}`,
    matchingRules: ['quantity', 'price', 'delivery_date']
  };
  
  const startTime = Date.now();
  const response = http.post(
    `${BASE_CONFIG.apiUrl}/orders/${orderId}/three-way-matching`,
    JSON.stringify(matchingData),
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  threeWayMatchingTime.add(duration);
  
  ResponseValidator.validateResponse(response, 200, {
    'matching completed': (r) => JSON.parse(r.body).matchingStatus !== undefined,
    'has discrepancies field': (r) => JSON.parse(r.body).discrepancies !== undefined
  });
}

/**
 * Perform follow-up actions after order creation
 */
function performFollowUpActions(orderId, data) {
  // Check order status
  const statusResponse = http.get(
    `${BASE_CONFIG.apiUrl}/orders/${orderId}`,
    { headers: data.authHeaders }
  );
  
  ResponseValidator.validateResponse(statusResponse, 200);
  
  // Add attachments (simulate file upload)
  const attachmentData = {
    fileName: `order-${orderId}-attachment.pdf`,
    fileType: 'application/pdf',
    description: 'Load test attachment'
  };
  
  const attachmentResponse = http.post(
    `${BASE_CONFIG.apiUrl}/orders/${orderId}/attachments`,
    JSON.stringify(attachmentData),
    { headers: data.authHeaders }
  );
  
  ResponseValidator.validateResponse(attachmentResponse, 201);
}

/**
 * Stress test: Create multiple orders rapidly
 */
export function stressTest(data) {
  const batchSize = randomIntBetween(5, 15);
  const orderPromises = [];
  
  console.log(`Creating batch of ${batchSize} orders simultaneously`);
  
  for (let i = 0; i < batchSize; i++) {
    const orderData = DataGenerator.generatePurchaseOrder();
    
    const response = http.post(
      `${BASE_CONFIG.apiUrl}/orders`,
      JSON.stringify(orderData),
      { headers: data.authHeaders }
    );
    
    const isValid = ResponseValidator.validateOrderResponse(response);
    concurrentOrders.add(isValid ? 1 : 0);
    
    if (!isValid) {
      orderErrors.add(1);
    }
    
    // Small delay between requests in batch
    sleep(0.1);
  }
  
  ordersPerSecond.add(batchSize);
}

export function teardown(data) {
  MonitoringUtils.logTestEnd('High-Volume Order Burst');
  
  const testDuration = (Date.now() - data.testStartTime) / 1000;
  console.log(`Test completed in ${testDuration} seconds`);
  
  // Log final metrics
  console.log('Order Processing Performance Summary:');
  console.log(`- Average order creation time: ${orderCreationTime.avg}ms`);
  console.log(`- Average approval time: ${orderApprovalTime.avg}ms`);
  console.log(`- Average three-way matching time: ${threeWayMatchingTime.avg}ms`);
  console.log(`- Total order errors: ${orderErrors.count}`);
}

// Alternative scenario for sustained high volume
export const sustainedVolumeOptions = {
  stages: LOAD_STAGES.stress,
  thresholds: {
    ...options.thresholds,
    'order_creation_duration': ['p(95)<5000'], // More lenient under sustained load
    'concurrent_orders_success': ['rate>0.90'] // 90% success rate acceptable
  }
};

// Scenario for gradual ramp-up testing
export const gradualRampOptions = {
  stages: LOAD_STAGES.gradual,
  thresholds: options.thresholds
};
