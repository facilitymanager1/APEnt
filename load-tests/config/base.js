/**
 * Base configuration for APEnt load testing
 * Contains common settings and environment variables
 */

export const BASE_CONFIG = {
  // Environment Configuration
  baseUrl: __ENV.BASE_URL || 'http://localhost:3000',
  apiUrl: __ENV.API_URL || 'http://localhost:3000/api',
  
  // Authentication
  adminToken: __ENV.ADMIN_TOKEN || 'admin-test-token',
  userToken: __ENV.USER_TOKEN || 'user-test-token',
  
  // Database Configuration
  dbUrl: __ENV.TEST_DATABASE_URL || 'postgresql://localhost:5432/apent_test',
  
  // External Services
  bobApiUrl: __ENV.BOB_API_URL || 'https://api-sandbox.bankofbaroda.in',
  tallyUrl: __ENV.TALLY_URL || 'http://localhost:9000',
  
  // Load Test Configuration
  defaultDuration: __ENV.DURATION || '30s',
  defaultVus: parseInt(__ENV.VUS) || 10,
  rampUpTime: __ENV.RAMP_UP || '10s',
  
  // Thresholds
  thresholds: {
    http_req_duration: ['p(90)<2000', 'p(95)<3000'], // 90% of requests under 2s, 95% under 3s
    http_req_failed: ['rate<0.1'], // Less than 10% failures
    http_reqs: ['rate>10'], // At least 10 requests per second
    checks: ['rate>0.9'], // 90% of checks should pass
  },
  
  // Test Data Configuration
  testData: {
    // Purchase Order test data
    purchaseOrders: {
      minAmount: 1000,
      maxAmount: 100000,
      categories: ['Electronics', 'Office Supplies', 'Software', 'Hardware', 'Services'],
      suppliers: Array.from({length: 50}, (_, i) => ({
        id: i + 1,
        name: `Supplier ${i + 1}`,
        email: `supplier${i + 1}@example.com`
      }))
    },
    
    // Referral test data
    referrals: {
      channels: ['website', 'mobile', 'partner', 'direct'],
      sources: ['google', 'facebook', 'linkedin', 'organic', 'referral'],
      incentiveRates: [0.01, 0.02, 0.03, 0.05, 0.1] // 1% to 10%
    },
    
    // User test data
    users: Array.from({length: 1000}, (_, i) => ({
      id: i + 1,
      email: `user${i + 1}@example.com`,
      role: i % 10 === 0 ? 'admin' : 'user',
      department: ['procurement', 'finance', 'sales', 'operations'][i % 4]
    })),
    
    // Dashboard query patterns
    dashboardQueries: [
      'orders-summary',
      'financial-overview',
      'referral-performance',
      'inventory-status',
      'compliance-alerts',
      'audit-logs',
      'user-activity',
      'payment-status'
    ]
  }
};

// Common HTTP options
export const HTTP_OPTIONS = {
  headers: {
    'Content-Type': 'application/json',
    'User-Agent': 'k6-load-test/1.0'
  },
  timeout: '30s'
};

// Stage configurations for different load patterns
export const LOAD_STAGES = {
  // Gradual ramp-up for normal load testing
  gradual: [
    { duration: '2m', target: 10 },   // Ramp up to 10 users
    { duration: '5m', target: 50 },   // Ramp up to 50 users
    { duration: '10m', target: 100 }, // Ramp up to 100 users
    { duration: '5m', target: 100 },  // Stay at 100 users
    { duration: '3m', target: 0 },    // Ramp down
  ],
  
  // Spike testing for sudden load bursts
  spike: [
    { duration: '30s', target: 10 },  // Normal load
    { duration: '1m', target: 500 },  // Sudden spike
    { duration: '2m', target: 500 },  // Maintain spike
    { duration: '30s', target: 10 },  // Return to normal
    { duration: '30s', target: 0 },   // Cool down
  ],
  
  // Stress testing for maximum capacity
  stress: [
    { duration: '2m', target: 50 },   // Warm up
    { duration: '5m', target: 200 },  // High load
    { duration: '5m', target: 400 },  // Very high load
    { duration: '10m', target: 800 }, // Extreme load
    { duration: '2m', target: 0 },    // Cool down
  ],
  
  // Soak testing for endurance
  soak: [
    { duration: '5m', target: 100 },  // Ramp up
    { duration: '60m', target: 100 }, // Sustained load
    { duration: '5m', target: 0 },    // Cool down
  ],
  
  // Volume testing for referral spikes
  referralSpike: [
    { duration: '1m', target: 20 },   // Normal referral rate
    { duration: '30s', target: 200 }, // 10x spike in referrals
    { duration: '5m', target: 200 },  // Maintain high referral rate
    { duration: '2m', target: 20 },   // Return to normal
    { duration: '1m', target: 0 },    // Cool down
  ],
  
  // Dashboard query burst testing
  dashboardBurst: [
    { duration: '30s', target: 30 },  // Normal dashboard usage
    { duration: '1m', target: 300 },  // Heavy dashboard usage (reports, analytics)
    { duration: '3m', target: 300 },  // Sustained heavy usage
    { duration: '30s', target: 30 },  // Return to normal
    { duration: '30s', target: 0 },   // Cool down
  ]
};

// Custom metrics for APEnt-specific monitoring
export const CUSTOM_METRICS = {
  orderProcessingTime: 'order_processing_duration',
  referralProcessingTime: 'referral_processing_duration',
  dashboardQueryTime: 'dashboard_query_duration',
  paymentProcessingTime: 'payment_processing_duration',
  inventoryUpdateTime: 'inventory_update_duration',
  auditLogTime: 'audit_log_duration',
  
  // Business metrics
  ordersPerSecond: 'orders_per_second',
  referralsPerSecond: 'referrals_per_second',
  revenuePerSecond: 'revenue_per_second',
  
  // System metrics
  databaseConnections: 'database_connections',
  memoryUsage: 'memory_usage_mb',
  cpuUsage: 'cpu_usage_percent'
};

// Error patterns and expected responses
export const ERROR_PATTERNS = {
  retryableErrors: [502, 503, 504, 429], // Gateway errors, rate limits
  clientErrors: [400, 401, 403, 404],    // Client errors
  serverErrors: [500, 501, 502, 503],    // Server errors
  
  // Expected error rates under load
  acceptableErrorRate: 0.05, // 5% error rate acceptable under extreme load
  warningErrorRate: 0.02,    // 2% error rate triggers warning
};

// Performance benchmarks specific to APEnt operations
export const PERFORMANCE_BENCHMARKS = {
  purchaseOrder: {
    creation: 2000,      // 2 seconds max for PO creation
    approval: 1000,      // 1 second max for approval
    modification: 1500,  // 1.5 seconds max for modification
  },
  
  referral: {
    registration: 500,   // 500ms max for referral registration
    tracking: 200,       // 200ms max for tracking updates
    calculation: 1000,   // 1 second max for commission calculation
  },
  
  dashboard: {
    summary: 3000,       // 3 seconds max for dashboard summary
    reports: 5000,       // 5 seconds max for complex reports
    realtime: 1000,      // 1 second max for real-time updates
  },
  
  payment: {
    initiation: 3000,    // 3 seconds max for payment initiation
    validation: 1000,    // 1 second max for validation
    confirmation: 2000,  // 2 seconds max for confirmation
  }
};

export default BASE_CONFIG;
