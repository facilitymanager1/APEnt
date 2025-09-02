# APEnt Dashboard API Documentation

## Overview

The Dashboard API provides comprehensive real-time KPIs across all business services in the APEnt ecosystem. It aggregates data from multiple microservices to deliver actionable insights through a unified interface.

## Base URL
```
https://api.apent.com/api/dashboard
```

## Authentication
All dashboard endpoints require authentication via Bearer token in the Authorization header.

```http
Authorization: Bearer <your_jwt_token>
```

## Endpoints

### 1. Get Comprehensive Dashboard
```http
GET /api/dashboard
```

Returns all KPIs, alerts, and system health in a single response.

**Query Parameters:**
- `timeframe` (optional): `1h | 24h | 7d | 30d | 90d` - Default: `24h`
- `includeAlerts` (optional): `true | false` - Default: `true`
- `includeHealth` (optional): `true | false` - Default: `true`

**Response:**
```json
{
  "success": true,
  "data": {
    "salesVelocity": { /* SalesVelocityKPI */ },
    "liquidity": { /* LiquidityKPI */ },
    "campaignEffectiveness": { /* CampaignEffectivenessKPI */ },
    "auditRisk": { /* AuditRiskKPI */ },
    "customerHealth": { /* CustomerHealthKPI */ },
    "lastUpdated": "2025-08-08T12:00:00.000Z"
  },
  "alerts": {
    "critical": 2,
    "warning": 5,
    "info": 12,
    "total": 19,
    "recentAlerts": [
      {
        "id": "alert-001",
        "type": "critical",
        "message": "Cash flow forecast below threshold",
        "service": "finance",
        "timestamp": "2025-08-08T11:55:00.000Z"
      }
    ]
  },
  "systemHealth": {
    "overall": "healthy",
    "services": [
      {
        "name": "audit",
        "status": "up",
        "responseTime": 45,
        "uptime": 99.9,
        "lastCheck": "2025-08-08T12:00:00.000Z"
      }
    ],
    "infrastructure": {
      "cpu": 68,
      "memory": 72,
      "disk": 45,
      "network": 12
    }
  },
  "timestamp": "2025-08-08T12:00:00.000Z"
}
```

### 2. Sales Velocity KPIs
```http
GET /api/dashboard/sales-velocity
```

Returns sales performance and velocity metrics from CRM and procurement services.

**KPI Metrics:**
- `totalSales`: Total sales value
- `salesGrowthRate`: Period-over-period growth rate
- `averageOrderValue`: Average value per order
- `conversionRate`: Lead to customer conversion rate
- `salesPipelineValue`: Total pipeline value
- `dealsClosedToday`: Deals closed today
- `activeDealCount`: Current active deals
- `salesCycleTime`: Average sales cycle duration

### 3. Liquidity Position KPIs
```http
GET /api/dashboard/liquidity-position
```

Returns financial liquidity and cash flow metrics from finance service.

**KPI Metrics:**
- `currentRatio`: Current assets to current liabilities
- `quickRatio`: Quick assets to current liabilities
- `cashPosition`: Available cash and equivalents
- `accountsReceivable`: Outstanding receivables
- `accountsPayable`: Outstanding payables
- `workingCapital`: Current assets minus current liabilities
- `cashFlowForecast`: Projected cash flow
- `burnRate`: Monthly cash burn rate

### 4. Campaign Effectiveness KPIs
```http
GET /api/dashboard/campaign-effectiveness
```

Returns marketing campaign performance metrics from CRM service.

**KPI Metrics:**
- `activeCampaigns`: Currently running campaigns
- `totalLeads`: Total leads generated
- `leadConversionRate`: Lead to opportunity conversion
- `campaignROI`: Return on marketing investment
- `costPerLead`: Average cost to acquire a lead
- `customerAcquisitionCost`: Average cost to acquire a customer
- `emailOpenRate`: Email campaign open rate
- `clickThroughRate`: Email campaign click-through rate

### 5. Audit Risk Score KPIs
```http
GET /api/dashboard/audit-risk-score
```

Returns audit and compliance risk metrics from audit service.

**KPI Metrics:**
- `overallRiskScore`: Aggregate risk score (0-100)
- `criticalFindings`: Number of critical audit findings
- `openVulnerabilities`: Number of open security vulnerabilities
- `complianceScore`: Compliance adherence percentage
- `failureRate`: System failure rate percentage
- `averageResolutionTime`: Average time to resolve issues
- `riskTrend`: Risk score trend (positive = improving)
- `auditCoverage`: Percentage of systems covered by audits

### 6. Customer Health KPIs
```http
GET /api/dashboard/customer-health
```

Returns customer satisfaction and support metrics from CRM service.

**KPI Metrics:**
- `npsScore`: Net Promoter Score
- `customerSatisfaction`: Average satisfaction rating (1-5)
- `churnRate`: Customer churn rate percentage
- `customerLifetimeValue`: Average customer lifetime value
- `activeCustomers`: Number of active customers
- `supportTickets`: Current open support tickets
- `averageResponseTime`: Average support response time
- `firstCallResolution`: First call resolution percentage

### 7. KPI Trends
```http
GET /api/dashboard/trends
```

Returns time-series trend data for specific KPIs.

**Query Parameters:**
- `kpi` (required): KPI identifier (e.g., `sales.totalSales`, `finance.cashPosition`)
- `timeframe` (optional): `1h | 24h | 7d | 30d | 90d` - Default: `7d`
- `granularity` (optional): `1m | 5m | 15m | 1h | 1d` - Default: `1h`

**Response:**
```json
{
  "success": true,
  "data": {
    "timestamps": ["2025-08-01T00:00:00.000Z", ...],
    "values": [125000, 128000, ...],
    "targets": [130000, 132000, ...] // Optional
  },
  "timestamp": "2025-08-08T12:00:00.000Z"
}
```

### 8. Real-time Alerts
```http
GET /api/dashboard/alerts
```

Returns current system alerts aggregated from all services.

**Response:**
```json
{
  "success": true,
  "data": {
    "critical": 2,
    "warning": 5,
    "info": 12,
    "total": 19,
    "recentAlerts": [
      {
        "id": "alert-001",
        "type": "critical",
        "message": "Cash flow forecast below threshold",
        "service": "finance",
        "timestamp": "2025-08-08T11:55:00.000Z"
      }
    ]
  },
  "timestamp": "2025-08-08T12:00:00.000Z"
}
```

### 9. System Health Status
```http
GET /api/dashboard/system-health
```

Returns health status of all microservices and infrastructure.

**Response:**
```json
{
  "success": true,
  "data": {
    "overall": "healthy",
    "services": [
      {
        "name": "audit",
        "status": "up",
        "responseTime": 45,
        "uptime": 99.9,
        "lastCheck": "2025-08-08T12:00:00.000Z"
      }
    ],
    "infrastructure": {
      "cpu": 68,
      "memory": 72,
      "disk": 45,
      "network": 12
    }
  },
  "timestamp": "2025-08-08T12:00:00.000Z"
}
```

## KPI Metric Structure

All KPI metrics follow a consistent structure:

```json
{
  "value": 125000,
  "previousValue": 118000,
  "change": 7000,
  "changePercent": 5.93,
  "trend": "up",
  "status": "good",
  "timestamp": "2025-08-08T12:00:00.000Z",
  "unit": "currency"
}
```

**Fields:**
- `value`: Current metric value
- `previousValue`: Previous period value for comparison
- `change`: Absolute change from previous period
- `changePercent`: Percentage change from previous period
- `trend`: Direction of change (`up`, `down`, `stable`)
- `status`: Health status (`good`, `warning`, `critical`)
- `timestamp`: When the metric was calculated
- `unit`: Unit of measurement (`currency`, `percent`, `count`, `days`, `hours`, `score`, `rating`, `ratio`)

## Error Responses

All endpoints return consistent error responses:

```json
{
  "success": false,
  "error": "Error message",
  "message": "Detailed error description",
  "timestamp": "2025-08-08T12:00:00.000Z"
}
```

**Common HTTP Status Codes:**
- `200` - Success
- `400` - Bad Request (invalid parameters)
- `401` - Unauthorized (missing or invalid token)
- `403` - Forbidden (insufficient permissions)
- `429` - Too Many Requests (rate limit exceeded)
- `500` - Internal Server Error

## Rate Limits

Dashboard APIs are rate-limited to:
- **100 requests per minute** per authenticated user
- **Burst limit:** 10 requests per 10 seconds

## Real-time Updates

For real-time dashboard updates, consider:

1. **Polling**: Query endpoints every 30-60 seconds
2. **WebSockets**: Connect to `/api/dashboard/ws` for real-time updates
3. **Server-Sent Events**: Subscribe to `/api/dashboard/events`

## Service Integration

The Dashboard API integrates with the following APEnt services:

- **CRM Service**: Sales velocity, campaign effectiveness, customer health
- **Finance Service**: Liquidity position, cash flow metrics
- **Audit Service**: Risk scores, compliance metrics
- **Procurement Service**: Sales data, order metrics
- **Inventory Service**: Stock levels, turnover rates
- **Incentive Service**: Reward program metrics
- **Reports Service**: Historical data aggregation
- **Tally-Sync Service**: ERP integration status

## Usage Examples

### Basic Dashboard Query
```javascript
const response = await fetch('/api/dashboard?timeframe=24h', {
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
});
const dashboard = await response.json();
```

### Sales Velocity with Error Handling
```javascript
try {
  const response = await fetch('/api/dashboard/sales-velocity', {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
  
  const { data } = await response.json();
  console.log(`Total Sales: ${data.totalSales.value} (${data.totalSales.changePercent}%)`);
} catch (error) {
  console.error('Failed to fetch sales velocity:', error);
}
```

### KPI Trend Data
```javascript
const trendResponse = await fetch('/api/dashboard/trends?kpi=sales.totalSales&timeframe=7d&granularity=1h', {
  headers: { 'Authorization': `Bearer ${token}` }
});
const trendData = await trendResponse.json();

// Use with chart library
const chartData = {
  labels: trendData.data.timestamps,
  datasets: [{
    label: 'Total Sales',
    data: trendData.data.values,
    borderColor: 'rgb(75, 192, 192)',
    tension: 0.1
  }]
};
```

## Best Practices

1. **Cache Responses**: Cache dashboard data for 30-60 seconds to reduce load
2. **Handle Errors**: Always implement proper error handling with fallbacks
3. **Use Appropriate Timeframes**: Choose timeframes based on your use case
4. **Monitor Rate Limits**: Implement exponential backoff for rate limit scenarios
5. **Validate Permissions**: Ensure users have appropriate service permissions
6. **Real-time Updates**: Use WebSockets or SSE for real-time dashboards

## Support

For API support, contact the APEnt development team or file an issue in the APEnt repository.
