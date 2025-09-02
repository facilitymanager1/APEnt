/**
 * Dashboard Queries Load Test
 * Simulates heavy dashboard usage with complex analytics queries
 * 
 * Scenarios tested:
 * 1. Real-time dashboard updates
 * 2. Complex analytics queries
 * 3. Large data set aggregations
 * 4. Concurrent user dashboard access
 * 5. Report generation under load
 * 6. Data export operations
 * 7. Filter and search performance
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { randomIntBetween, randomItem } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js';

import { BASE_CONFIG, LOAD_STAGES, PERFORMANCE_BENCHMARKS } from '../config/base.js';
import {
  AuthUtils,
  DataGenerator,
  ResponseValidator,
  LoadTestUtils,
  MonitoringUtils,
  dashboardQueryTime
} from '../utils/common.js';

// Test-specific metrics
const dashboardLoadTime = new Trend('dashboard_load_duration');
const reportGenerationTime = new Trend('report_generation_duration');
const analyticsQueryTime = new Trend('analytics_query_duration');
const dataExportTime = new Trend('data_export_duration');
const realtimeUpdateTime = new Trend('realtime_update_duration');
const filterQueryTime = new Trend('filter_query_duration');
const searchQueryTime = new Trend('search_query_duration');
const cacheHitRate = new Rate('cache_hit_rate');
const dashboardErrors = new Counter('dashboard_query_errors');
const concurrentDashboards = new Rate('concurrent_dashboard_success');
const largeDatasetQueries = new Counter('large_dataset_queries');

// Dashboard widget types and their complexity
const WIDGET_TYPES = {
  simple: ['order_count', 'total_revenue', 'active_users', 'pending_approvals'],
  medium: ['revenue_trend', 'order_status_breakdown', 'top_suppliers', 'department_spending'],
  complex: ['financial_analytics', 'predictive_insights', 'cross_department_analysis', 'roi_calculator'],
  realtime: ['live_orders', 'active_sessions', 'system_health', 'payment_processing']
};

// Test configuration
export let options = {
  stages: LOAD_STAGES.dashboardBurst, // Heavy dashboard usage pattern
  thresholds: {
    ...BASE_CONFIG.thresholds,
    
    // Dashboard-specific thresholds
    'dashboard_load_duration': [`p(90)<${PERFORMANCE_BENCHMARKS.dashboard.summary}`],
    'report_generation_duration': [`p(95)<${PERFORMANCE_BENCHMARKS.dashboard.reports}`],
    'realtime_update_duration': [`p(90)<${PERFORMANCE_BENCHMARKS.dashboard.realtime}`],
    'analytics_query_duration': ['p(95)<10000'], // 10 seconds for complex analytics
    
    // Performance thresholds
    'concurrent_dashboard_success': ['rate>0.95'], // 95% success for concurrent access
    'cache_hit_rate': ['rate>0.6'], // 60% cache hit rate expected
    'dashboard_query_errors': ['count<20'], // Less than 20 errors total
    'large_dataset_queries': ['count>50'] // Should handle many large queries
  }
};

export function setup() {
  MonitoringUtils.logTestStart('Dashboard Queries Load Test');
  
  // Verify dashboard API is ready
  const healthCheck = http.get(`${BASE_CONFIG.apiUrl}/dashboard/health`);
  check(healthCheck, {
    'dashboard API is healthy': (r) => r.status === 200
  });
  
  // Pre-warm cache with common queries
  preWarmDashboardCache();
  
  return {
    authHeaders: AuthUtils.getUserHeaders(),
    adminHeaders: AuthUtils.getAdminHeaders(),
    testStartTime: Date.now(),
    userSessions: generateUserSessions()
  };
}

export default function(data) {
  const userId = __VU;
  const iteration = __ITER;
  
  // Simulate different dashboard usage patterns
  const usagePattern = Math.random();
  
  if (usagePattern < 0.3) {
    // 30% - Load main dashboard
    loadMainDashboard(data);
  } else if (usagePattern < 0.5) {
    // 20% - Generate reports
    generateAnalyticsReport(data);
  } else if (usagePattern < 0.65) {
    // 15% - Real-time data queries
    queryRealtimeData(data);
  } else if (usagePattern < 0.8) {
    // 15% - Search and filter operations
    performSearchAndFilter(data);
  } else if (usagePattern < 0.9) {
    // 10% - Export data
    exportDashboardData(data);
  } else {
    // 10% - Complex analytics queries
    runComplexAnalytics(data);
  }
  
  LoadTestUtils.simulateUserBehavior();
}

/**
 * Load main dashboard with multiple widgets
 */
function loadMainDashboard(data) {
  const userSession = randomItem(data.userSessions);
  const dashboardConfig = generateDashboardConfig(userSession.role);
  
  const startTime = Date.now();
  
  // Load dashboard metadata first
  const metadataResponse = http.get(
    `${BASE_CONFIG.apiUrl}/dashboard/metadata?role=${userSession.role}`,
    { headers: data.authHeaders }
  );
  
  if (!ResponseValidator.validateResponse(metadataResponse, 200)) {
    dashboardErrors.add(1);
    return;
  }
  
  // Load dashboard widgets in parallel (simulate browser behavior)
  const widgetPromises = [];
  dashboardConfig.widgets.forEach((widget, index) => {
    // Small staggered delay to simulate real browser loading
    sleep(0.1 * index);
    
    const widgetStartTime = Date.now();
    const widgetResponse = http.get(
      `${BASE_CONFIG.apiUrl}/dashboard/widgets/${widget.type}?${buildWidgetParams(widget)}`,
      { headers: data.authHeaders }
    );
    const widgetEndTime = Date.now();
    
    const widgetDuration = widgetEndTime - widgetStartTime;
    dashboardQueryTime.add(widgetDuration);
    
    const isValid = ResponseValidator.validateResponse(widgetResponse, 200, {
      'has widget data': (r) => JSON.parse(r.body).data !== undefined,
      'has widget metadata': (r) => JSON.parse(r.body).metadata !== undefined
    });
    
    if (isValid) {
      // Check if response was from cache
      const cacheHeader = widgetResponse.headers['X-Cache-Status'];
      cacheHitRate.add(cacheHeader === 'HIT' ? 1 : 0);
      
      concurrentDashboards.add(1);
    } else {
      dashboardErrors.add(1);
    }
  });
  
  const endTime = Date.now();
  const totalDuration = endTime - startTime;
  dashboardLoadTime.add(totalDuration);
  
  // Simulate user interactions with loaded dashboard
  if (Math.random() < 0.4) {
    sleep(randomIntBetween(2, 5));
    simulateDashboardInteractions(dashboardConfig, data);
  }
}

/**
 * Generate analytics reports
 */
function generateAnalyticsReport(data) {
  const reportTypes = [
    'financial_summary',
    'procurement_analysis',
    'referral_performance',
    'supplier_evaluation',
    'department_spending',
    'compliance_audit',
    'inventory_analysis',
    'payment_trends'
  ];
  
  const reportType = randomItem(reportTypes);
  const reportParams = generateReportParameters(reportType);
  
  const startTime = Date.now();
  const response = http.post(
    `${BASE_CONFIG.apiUrl}/dashboard/reports/${reportType}`,
    JSON.stringify(reportParams),
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  reportGenerationTime.add(duration);
  
  const isValid = ResponseValidator.validateResponse(response, 200, {
    'has report data': (r) => JSON.parse(r.body).reportData !== undefined,
    'has generation metadata': (r) => JSON.parse(r.body).generatedAt !== undefined,
    'has record count': (r) => JSON.parse(r.body).recordCount !== undefined
  });
  
  if (isValid) {
    const reportData = JSON.parse(response.body);
    if (reportData.recordCount > 10000) {
      largeDatasetQueries.add(1);
    }
    
    // Simulate downloading report (30% chance)
    if (Math.random() < 0.3) {
      sleep(randomIntBetween(1, 3));
      downloadReport(reportData.reportId, data);
    }
  } else {
    dashboardErrors.add(1);
  }
}

/**
 * Query real-time data
 */
function queryRealtimeData(data) {
  const realtimeEndpoints = [
    'live-orders',
    'active-sessions',
    'payment-processing',
    'system-metrics',
    'alert-notifications',
    'inventory-updates',
    'user-activity',
    'financial-transactions'
  ];
  
  const endpoint = randomItem(realtimeEndpoints);
  const params = {
    limit: randomIntBetween(50, 200),
    refresh: true,
    includeMetrics: true
  };
  
  const startTime = Date.now();
  const response = http.get(
    `${BASE_CONFIG.apiUrl}/dashboard/realtime/${endpoint}?${new URLSearchParams(params).toString()}`,
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  realtimeUpdateTime.add(duration);
  
  ResponseValidator.validateResponse(response, 200, {
    'has realtime data': (r) => JSON.parse(r.body).data !== undefined,
    'has timestamp': (r) => JSON.parse(r.body).timestamp !== undefined,
    'response is fresh': (r) => {
      const timestamp = new Date(JSON.parse(r.body).timestamp);
      return (Date.now() - timestamp.getTime()) < 60000; // Less than 1 minute old
    }
  });
}

/**
 * Perform search and filter operations
 */
function performSearchAndFilter(data) {
  const searchQueries = [
    'suppliers with pending orders',
    'high-value transactions',
    'overdue payments',
    'compliance violations',
    'inventory shortages',
    'failed referrals',
    'system errors',
    'audit anomalies'
  ];
  
  const searchQuery = randomItem(searchQueries);
  const filters = DataGenerator.generateDashboardQuery().filters;
  
  const searchParams = {
    query: searchQuery,
    filters: filters,
    sortBy: randomItem(['date', 'amount', 'priority', 'status']),
    sortOrder: randomItem(['asc', 'desc']),
    page: 1,
    limit: randomIntBetween(20, 100)
  };
  
  const startTime = Date.now();
  const response = http.post(
    `${BASE_CONFIG.apiUrl}/dashboard/search`,
    JSON.stringify(searchParams),
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  searchQueryTime.add(duration);
  
  ResponseValidator.validateResponse(response, 200, {
    'has search results': (r) => JSON.parse(r.body).results !== undefined,
    'has total count': (r) => JSON.parse(r.body).totalCount !== undefined,
    'has facets': (r) => JSON.parse(r.body).facets !== undefined
  });
  
  // Simulate pagination (40% chance)
  if (Math.random() < 0.4) {
    simulatePagination(searchParams, data);
  }
}

/**
 * Export dashboard data
 */
function exportDashboardData(data) {
  const exportTypes = ['csv', 'xlsx', 'pdf', 'json'];
  const dataTypes = ['orders', 'referrals', 'payments', 'inventory', 'analytics'];
  
  const exportParams = {
    dataType: randomItem(dataTypes),
    format: randomItem(exportTypes),
    dateRange: {
      start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days ago
      end: new Date().toISOString()
    },
    filters: DataGenerator.generateDashboardQuery().filters,
    includeHeaders: true,
    compressed: Math.random() > 0.5
  };
  
  const startTime = Date.now();
  const response = http.post(
    `${BASE_CONFIG.apiUrl}/dashboard/export`,
    JSON.stringify(exportParams),
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  dataExportTime.add(duration);
  
  const isValid = ResponseValidator.validateResponse(response, 200, {
    'has export URL': (r) => JSON.parse(r.body).downloadUrl !== undefined,
    'has file info': (r) => JSON.parse(r.body).fileInfo !== undefined
  });
  
  if (isValid) {
    const exportData = JSON.parse(response.body);
    if (exportData.fileInfo.size > 10000000) { // 10MB+
      largeDatasetQueries.add(1);
    }
  }
}

/**
 * Run complex analytics queries
 */
function runComplexAnalytics(data) {
  const analyticsQueries = [
    {
      type: 'trend_analysis',
      params: {
        metrics: ['revenue', 'orders', 'referrals'],
        period: '90d',
        granularity: 'daily',
        includeProjections: true
      }
    },
    {
      type: 'correlation_analysis',
      params: {
        variables: ['marketing_spend', 'referral_rate', 'conversion_rate'],
        period: '180d',
        confidence: 0.95
      }
    },
    {
      type: 'cohort_analysis',
      params: {
        cohortType: 'acquisition',
        period: '365d',
        metrics: ['retention', 'ltv', 'churn']
      }
    },
    {
      type: 'predictive_modeling',
      params: {
        model: 'revenue_forecast',
        horizon: '30d',
        includeConfidenceIntervals: true
      }
    }
  ];
  
  const analyticsQuery = randomItem(analyticsQueries);
  
  const startTime = Date.now();
  const response = http.post(
    `${BASE_CONFIG.apiUrl}/dashboard/analytics/${analyticsQuery.type}`,
    JSON.stringify(analyticsQuery.params),
    { headers: data.authHeaders }
  );
  const endTime = Date.now();
  
  const duration = endTime - startTime;
  analyticsQueryTime.add(duration);
  
  ResponseValidator.validateResponse(response, 200, {
    'has analytics data': (r) => JSON.parse(r.body).results !== undefined,
    'has computation metadata': (r) => JSON.parse(r.body).computation !== undefined,
    'has confidence metrics': (r) => JSON.parse(r.body).confidence !== undefined
  });
  
  largeDatasetQueries.add(1); // Complex analytics always use large datasets
}

/**
 * Generate dashboard configuration based on user role
 */
function generateDashboardConfig(role) {
  const configs = {
    admin: {
      widgets: [
        ...WIDGET_TYPES.simple.slice(0, 4),
        ...WIDGET_TYPES.medium.slice(0, 3),
        ...WIDGET_TYPES.complex.slice(0, 2),
        ...WIDGET_TYPES.realtime.slice(0, 2)
      ]
    },
    manager: {
      widgets: [
        ...WIDGET_TYPES.simple.slice(0, 3),
        ...WIDGET_TYPES.medium.slice(0, 4),
        ...WIDGET_TYPES.complex.slice(0, 1)
      ]
    },
    user: {
      widgets: [
        ...WIDGET_TYPES.simple.slice(0, 2),
        ...WIDGET_TYPES.medium.slice(0, 2),
        ...WIDGET_TYPES.realtime.slice(0, 1)
      ]
    }
  };
  
  return configs[role] || configs.user;
}

/**
 * Generate report parameters based on report type
 */
function generateReportParameters(reportType) {
  const baseParams = {
    dateRange: {
      start: new Date(Date.now() - randomIntBetween(7, 90) * 24 * 60 * 60 * 1000).toISOString(),
      end: new Date().toISOString()
    },
    format: 'detailed',
    includeCharts: true
  };
  
  switch (reportType) {
    case 'financial_summary':
      return {
        ...baseParams,
        currencies: ['INR'],
        includeBudgetComparison: true,
        breakdownBy: ['department', 'category']
      };
    
    case 'procurement_analysis':
      return {
        ...baseParams,
        suppliers: randomItem(['all', 'top10', 'problematic']),
        includeLeadTimes: true,
        performanceMetrics: true
      };
    
    case 'referral_performance':
      return {
        ...baseParams,
        channels: BASE_CONFIG.testData.referrals.channels,
        includeConversionFunnel: true,
        cohortAnalysis: true
      };
    
    default:
      return baseParams;
  }
}

/**
 * Build widget parameters
 */
function buildWidgetParams(widget) {
  const params = new URLSearchParams({
    timeRange: randomItem(['1h', '24h', '7d', '30d']),
    refresh: Math.random() > 0.7 ? 'true' : 'false'
  });
  
  if (WIDGET_TYPES.complex.includes(widget.type)) {
    params.append('includeProjections', 'true');
    params.append('granularity', 'hourly');
  }
  
  return params.toString();
}

/**
 * Simulate dashboard interactions
 */
function simulateDashboardInteractions(dashboardConfig, data) {
  const interactions = ['filter', 'drill_down', 'refresh', 'resize'];
  const interaction = randomItem(interactions);
  
  switch (interaction) {
    case 'filter':
      const filterParams = DataGenerator.generateDashboardQuery().filters;
      http.post(
        `${BASE_CONFIG.apiUrl}/dashboard/filter`,
        JSON.stringify(filterParams),
        { headers: data.authHeaders }
      );
      break;
      
    case 'drill_down':
      const widget = randomItem(dashboardConfig.widgets);
      http.get(
        `${BASE_CONFIG.apiUrl}/dashboard/widgets/${widget}/details`,
        { headers: data.authHeaders }
      );
      break;
      
    case 'refresh':
      const refreshWidget = randomItem(dashboardConfig.widgets);
      http.get(
        `${BASE_CONFIG.apiUrl}/dashboard/widgets/${refreshWidget}?refresh=true`,
        { headers: data.authHeaders }
      );
      break;
  }
}

/**
 * Simulate pagination through search results
 */
function simulatePagination(searchParams, data) {
  const maxPages = randomIntBetween(2, 5);
  
  for (let page = 2; page <= maxPages; page++) {
    const paginatedParams = { ...searchParams, page: page };
    
    const startTime = Date.now();
    const response = http.post(
      `${BASE_CONFIG.apiUrl}/dashboard/search`,
      JSON.stringify(paginatedParams),
      { headers: data.authHeaders }
    );
    const endTime = Date.now();
    
    filterQueryTime.add(endTime - startTime);
    
    ResponseValidator.validateResponse(response, 200);
    
    sleep(randomIntBetween(1, 2)); // User reading time
  }
}

/**
 * Download generated report
 */
function downloadReport(reportId, data) {
  const response = http.get(
    `${BASE_CONFIG.apiUrl}/dashboard/reports/${reportId}/download`,
    { headers: data.authHeaders }
  );
  
  ResponseValidator.validateResponse(response, 200, {
    'has file content': (r) => r.body.length > 0
  });
}

/**
 * Pre-warm dashboard cache
 */
function preWarmDashboardCache() {
  console.log('Pre-warming dashboard cache...');
  
  const commonQueries = [
    '/dashboard/widgets/order_count',
    '/dashboard/widgets/total_revenue',
    '/dashboard/widgets/revenue_trend',
    '/dashboard/realtime/live-orders'
  ];
  
  commonQueries.forEach(query => {
    http.get(`${BASE_CONFIG.apiUrl}${query}`, { headers: AuthUtils.getUserHeaders() });
    sleep(0.1);
  });
}

/**
 * Generate user sessions for testing
 */
function generateUserSessions() {
  return Array.from({ length: 100 }, (_, i) => ({
    userId: i + 1,
    role: i % 5 === 0 ? 'admin' : (i % 3 === 0 ? 'manager' : 'user'),
    department: randomItem(['procurement', 'finance', 'operations', 'sales'])
  }));
}

export function teardown(data) {
  MonitoringUtils.logTestEnd('Dashboard Queries Load Test');
  
  const testDuration = (Date.now() - data.testStartTime) / 1000;
  console.log(`Test completed in ${testDuration} seconds`);
  
  // Log final metrics
  console.log('Dashboard Performance Summary:');
  console.log(`- Average dashboard load time: ${dashboardLoadTime.avg}ms`);
  console.log(`- Average report generation time: ${reportGenerationTime.avg}ms`);
  console.log(`- Average analytics query time: ${analyticsQueryTime.avg}ms`);
  console.log(`- Average real-time update time: ${realtimeUpdateTime.avg}ms`);
  console.log(`- Cache hit rate: ${(cacheHitRate.rate * 100).toFixed(2)}%`);
  console.log(`- Total dashboard errors: ${dashboardErrors.count}`);
  console.log(`- Large dataset queries processed: ${largeDatasetQueries.count}`);
}

// Alternative scenarios for different dashboard usage patterns
export const realtimeDashboardOptions = {
  stages: [
    { duration: '30s', target: 20 },  // Initial users
    { duration: '2m', target: 200 },  // Heavy real-time monitoring
    { duration: '5m', target: 200 },  // Sustained monitoring
    { duration: '30s', target: 0 }    // Cool down
  ],
  thresholds: {
    ...options.thresholds,
    'realtime_update_duration': ['p(90)<500'] // Faster real-time requirements
  }
};

export const reportingBurstOptions = {
  stages: [
    { duration: '1m', target: 10 },   // Normal usage
    { duration: '30s', target: 100 }, // End-of-month reporting burst
    { duration: '10m', target: 100 }, // Sustained reporting
    { duration: '1m', target: 0 }     // Cool down
  ],
  thresholds: {
    ...options.thresholds,
    'report_generation_duration': ['p(95)<15000'] // Allow more time for complex reports
  }
};
