# APEnt Telemetry and Monitoring Guide

This document describes the comprehensive telemetry system implemented for APEnt, including metrics collection, centralized logging, alerting, and observability.

## Overview

APEnt's monitoring stack provides:
- **Metrics Collection**: Prometheus with custom business metrics
- **Visualization**: Grafana dashboards for services and business KPIs
- **Centralized Logging**: Loki with structured logging and correlation IDs
- **Alerting**: AlertManager with business-critical alert routing
- **Compliance Monitoring**: Specialized tracking for GST/TDS operations

## Architecture

```
┌─────────────────┐    ┌──────────────┐    ┌─────────────────┐
│   APEnt Services│────│  Prometheus  │────│    Grafana      │
│                 │    │              │    │                 │
│ • API Gateway   │    │   Metrics    │    │  Dashboards     │
│ • Finance       │    │ Collection   │    │                 │
│ • Procurement   │    └──────────────┘    └─────────────────┘
│ • CRM           │           │                        │
│ • Audit         │           │                        │
│ • Tally Sync    │           │                        │
└─────────────────┘           │                        │
         │                    │                        │
         │            ┌──────────────┐          ┌─────────────┐
         │            │ AlertManager │          │    Loki     │
         │            │              │          │             │
         │            │   Alerts &   │          │ Log Storage │
         └────────────│ Notifications│◄─────────│& Querying   │
                      └──────────────┘          └─────────────┘
                                                       ▲
                                                       │
                                              ┌─────────────┐
                                              │  Promtail   │
                                              │             │
                                              │Log Shipping │
                                              └─────────────┘
```

## Components

### 1. Prometheus (Metrics Collection)

**Purpose**: Collects and stores time-series metrics from all APEnt services.

**Configuration**: `monitoring/prometheus/prometheus.yml`

**Key Metrics Collected**:
- HTTP request duration and rate
- Database query performance
- Queue depth and processing rate
- Tally sync lag and errors
- Business transaction volume
- GST/TDS compliance metrics
- Infrastructure metrics (CPU, memory, disk)

**Custom Business Metrics**:
```typescript
// HTTP Performance
apent_http_request_duration_seconds
apent_http_requests_total
apent_api_response_size_bytes

// Database Metrics
apent_db_query_duration_seconds
apent_db_connection_pool

// Queue Metrics
apent_queue_depth
apent_queue_processed_total

// Tally Integration
apent_tally_sync_lag_seconds
apent_tally_sync_errors_total

// Business Metrics
apent_payment_processing_duration_seconds
apent_payment_errors_total
apent_gst_compliance_errors_total
apent_tds_calculation_errors_total
apent_transaction_volume_total
```

**Access**: http://localhost:9090

### 2. Grafana (Visualization)

**Purpose**: Provides dashboards and visualization for metrics and logs.

**Configuration**: `monitoring/grafana/grafana.ini`

**Pre-configured Dashboards**:

#### APEnt Services Overview (`apent-overview`)
- Service error rates (5xx errors)
- Response time percentiles (P50, P95, P99)
- Service availability status
- Request rates by endpoint
- Queue depth monitoring
- Tally sync lag tracking
- PostgreSQL replication status

#### APEnt Database Monitoring (`apent-database`)
- Database connections (active vs max)
- Operation rates (INSERT, UPDATE, DELETE, SELECT)
- I/O performance metrics
- Cache hit ratios
- Replication lag monitoring
- Database sizes by schema
- Lock monitoring by type

**Access**: http://localhost:3000
- Username: `admin`
- Password: `admin123` (configurable via environment)

### 3. Loki (Centralized Logging)

**Purpose**: Aggregates and queries logs from all APEnt services with structured correlation.

**Configuration**: `monitoring/loki/loki.yml`

**Log Structure**:
```json
{
  "@timestamp": "2025-08-08 15:30:45.123",
  "level": "info",
  "message": "HTTP Request Completed",
  "service": "finance-service",
  "correlationId": "123e4567-e89b-12d3-a456-426614174000",
  "userId": "user_123",
  "sessionId": "sess_456",
  "method": "POST",
  "url": "/api/payments",
  "status": 200,
  "duration": 145.67
}
```

**Log Categories**:
- **Application Logs**: Service operations and business logic
- **Audit Logs**: Compliance and security events
- **Error Logs**: Application errors and exceptions
- **Security Logs**: Authentication and authorization events
- **Business Logs**: Transaction and financial operations

**Correlation IDs**: Every request receives a unique correlation ID that tracks the request across all services.

### 4. Promtail (Log Shipping)

**Purpose**: Collects logs from APEnt services and ships them to Loki.

**Configuration**: `monitoring/loki/promtail.yml`

**Log Sources**:
- APEnt service logs (`/app/logs/combined.log`)
- Error logs (`/app/logs/error.log`)
- Audit logs (`/app/logs/audit.log`)
- Container logs (Docker)
- System logs (PostgreSQL, Redis)

### 5. AlertManager (Alert Management)

**Purpose**: Manages alert routing, grouping, and notifications.

**Configuration**: `monitoring/alertmanager/alertmanager.yml`

**Alert Categories**:

#### Critical Alerts (Immediate Notification)
- Service down
- High error rates (>5%)
- Critical latency (>5s)
- Database connection exhaustion
- Payment gateway failures

#### Business Critical Alerts
- GST compliance failures
- TDS calculation errors
- Payment processing issues
- Revenue-impacting errors

#### Security Alerts
- Authentication failures
- Unauthorized access attempts
- Data breach indicators
- Security policy violations

#### Infrastructure Alerts
- High CPU/memory usage
- Low disk space
- Database replication lag
- Queue processing stalls

**Notification Channels**:
- **Email**: Different teams based on alert category
- **Slack**: Real-time notifications for critical issues
- **PagerDuty**: 24/7 escalation for critical alerts

## Deployment

### Prerequisites

1. Docker and Docker Compose
2. Core APEnt services running
3. Network connectivity between services

### Quick Start

```bash
# Deploy monitoring stack
./scripts/deploy-monitoring.sh

# Check status
./scripts/deploy-monitoring.sh --status

# View logs
./scripts/deploy-monitoring.sh --logs

# Stop monitoring
./scripts/deploy-monitoring.sh --stop
```

### Manual Deployment

```bash
# Start core services first
docker-compose up -d postgres-primary postgres-replica redis-service redis-queue-service

# Deploy monitoring stack
docker-compose -f docker-compose.monitoring.yml up -d

# Verify services
docker-compose -f docker-compose.monitoring.yml ps
```

## Configuration

### Environment Variables

Required environment variables in `docker-compose.env`:

```bash
# Database
POSTGRES_PASSWORD=secure_password_change_me
POSTGRES_REPLICATION_PASSWORD=replication_password

# Redis
REDIS_PASSWORD=redis_password
REDIS_QUEUE_PASSWORD=redis_queue_password

# Grafana
GRAFANA_ADMIN_PASSWORD=admin123
GRAFANA_SECRET_KEY=change_me_secret_key_12345

# AlertManager
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USERNAME=alerts@apent.com
SMTP_PASSWORD=smtp_password
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
PAGERDUTY_ROUTING_KEY=your_pagerduty_key
```

### Custom Metrics in Application Code

#### Adding HTTP Metrics

```typescript
import { metricsMiddleware } from '@apent/common';

// Add to Express app
app.use(metricsMiddleware('finance-service'));
```

#### Database Query Tracking

```typescript
import { trackDBQuery } from '@apent/common';

const users = await trackDBQuery(
  'SELECT',
  'users',
  'finance-service',
  () => db.query('SELECT * FROM users WHERE active = true')
);
```

#### Business Event Logging

```typescript
import { businessEventLog, complianceLog } from '@apent/common';

// Log business events
businessEventLog('payment_processed', {
  amount: 10000,
  gateway: 'razorpay',
  currency: 'INR'
});

// Log compliance events
complianceLog('GST', 'calculate_tax', {
  invoiceId: 'INV-001',
  gstAmount: 1800
}, 'success');
```

## Dashboards

### Service Health Dashboard

**Purpose**: Monitor overall system health and performance.

**Key Panels**:
- Service availability (up/down status)
- Error rate trends
- Response time distribution
- Request volume by service
- Infrastructure metrics

### Business KPIs Dashboard

**Purpose**: Track business-critical metrics and operations.

**Key Panels**:
- Transaction volume and value
- Payment success rates
- GST compliance status
- TDS calculation accuracy
- Revenue trends

### Database Performance Dashboard

**Purpose**: Monitor database health and performance.

**Key Panels**:
- Connection pool utilization
- Query performance metrics
- Replication lag
- Lock contention
- Storage utilization

## Alerting

### Alert Rules

#### Service Level Alerts
```yaml
# High error rate
- alert: HighErrorRate
  expr: rate(apent_http_requests_total{status=~"5.."}[5m]) / rate(apent_http_requests_total[5m]) * 100 > 5
  for: 2m
  labels:
    severity: critical
  annotations:
    summary: "High error rate on service {{ $labels.service }}"
```

#### Business Alerts
```yaml
# Payment gateway failure
- alert: PaymentGatewayDown
  expr: rate(apent_payment_errors_total[5m]) > 0.1
  for: 30s
  labels:
    severity: critical
    category: business_critical
```

### Alert Routing

Alerts are routed based on:
- **Severity**: critical, warning, info
- **Category**: business_critical, security, compliance, infrastructure
- **Service**: api-gateway, finance, procurement, etc.

## Log Analysis

### Correlation ID Tracking

Every request gets a unique correlation ID that can be used to trace the request across all services:

```bash
# Find all logs for a specific request
{correlationId="123e4567-e89b-12d3-a456-426614174000"}

# Find error logs for a user
{level="error", userId="user_123"}

# Find payment-related logs
{payment="true"} |= "payment_processed"
```

### Common Log Queries

```bash
# All errors in the last hour
{level="error"} |= ""

# High-latency requests
{duration > 1000} |= "HTTP Request Completed"

# Failed login attempts
{level="warn"} |= "authentication_failed"

# Database connection issues
{service="finance-service"} |= "database" |= "connection"
```

## Monitoring Best Practices

### 1. Correlation IDs
- Every request must have a correlation ID
- Pass correlation IDs between services
- Include correlation IDs in all log entries

### 2. Structured Logging
- Use JSON format for all logs
- Include consistent fields (timestamp, level, service, etc.)
- Add business context to logs

### 3. Metric Naming
- Use consistent naming conventions
- Include service name in metric names
- Use appropriate metric types (counter, gauge, histogram)

### 4. Alert Fatigue Prevention
- Set appropriate thresholds
- Use alert inhibition rules
- Group related alerts
- Set different notification channels by severity

### 5. Performance Monitoring
- Monitor all business-critical flows
- Track database query performance
- Monitor third-party integrations (Tally, payment gateways)
- Set up synthetic monitoring for key user journeys

## Troubleshooting

### Common Issues

#### Prometheus Not Collecting Metrics
1. Check service discovery configuration
2. Verify metrics endpoints are accessible
3. Check network connectivity between services

#### Grafana Dashboards Not Loading
1. Verify Prometheus datasource configuration
2. Check query syntax in panels
3. Ensure metrics are being collected

#### Logs Not Appearing in Loki
1. Check Promtail configuration
2. Verify log file paths
3. Check Loki ingestion limits

#### Alerts Not Firing
1. Verify alert rule syntax
2. Check AlertManager configuration
3. Test notification channels

### Log Analysis

```bash
# Check service logs
docker-compose -f docker-compose.monitoring.yml logs prometheus
docker-compose -f docker-compose.monitoring.yml logs grafana
docker-compose -f docker-compose.monitoring.yml logs loki

# Check application logs
docker-compose logs finance-service
docker-compose logs procurement-service
```

## Security Considerations

### 1. Access Control
- Secure Grafana with proper authentication
- Limit Prometheus query access
- Protect AlertManager configuration

### 2. Data Retention
- Set appropriate log retention policies
- Configure metric retention periods
- Implement log archival for compliance

### 3. Sensitive Data
- Avoid logging sensitive information (passwords, tokens)
- Mask PII in logs
- Secure metric export endpoints

## Compliance and Audit

### Audit Logging
All business-critical operations are logged with:
- User identification
- Timestamp (IST timezone)
- Operation details
- Result status
- Compliance context (GST/TDS)

### Regulatory Requirements
- **GST Compliance**: All GST calculations and submissions are tracked
- **TDS Compliance**: TDS deductions and payments are monitored
- **Financial Audit**: All financial transactions are logged with correlation IDs
- **Data Privacy**: PII handling is logged and monitored

### Retention Policies
- **Application Logs**: 30 days
- **Audit Logs**: 7 years (regulatory requirement)
- **Metrics**: 90 days
- **Error Logs**: 90 days

## Performance Optimization

### Metric Collection
- Use appropriate scrape intervals
- Implement metric cardinality limits
- Use recording rules for complex queries

### Log Processing
- Optimize log parsing patterns
- Implement log sampling for high-volume services
- Use structured logging to reduce parsing overhead

### Dashboard Performance
- Use appropriate time ranges
- Implement query caching
- Optimize dashboard queries

## Maintenance

### Regular Tasks
- Review alert thresholds monthly
- Clean up unused dashboards
- Update monitoring configurations
- Review log retention policies

### Updates
- Keep monitoring components updated
- Review security patches
- Update monitoring queries as services evolve

## Integration with APEnt Services

The monitoring system is deeply integrated with APEnt's Indian business operations:

### Tally ERP Integration
- Monitors sync lag and errors
- Tracks data consistency
- Alerts on sync failures

### Payment Gateway Monitoring
- Tracks payment success rates
- Monitors gateway response times
- Alerts on payment failures

### GST/TDS Compliance
- Monitors tax calculations
- Tracks compliance deadlines
- Alerts on regulatory violations

### Bank Integration (Bank of Baroda)
- Monitors API response times
- Tracks transaction success rates
- Alerts on integration failures

This comprehensive monitoring system ensures APEnt maintains high availability, performance, and compliance while providing deep visibility into business operations.
