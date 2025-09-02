# Tally Sync Service

A comprehensive enterprise-grade service for synchronizing data between your applications and Tally ERP, featuring both traditional daemon mode and modern enhanced API capabilities with sales invoice import and ledger reconciliation.

## Features

### Core Capabilities
- **Sales Invoice Import**: Import sales invoices from JSON or XML format directly into Tally
- **Bulk Operations**: Process multiple invoices in batches with configurable batch sizes
- **Ledger Reconciliation**: Compare and reconcile ledger balances between systems
- **Real-time Monitoring**: Live status updates and event-driven architecture
- **Dual Connectivity**: Support for both XML Gateway and ODBC connections
- **Error Recovery**: Comprehensive error handling with retry mechanisms

### Operating Modes

#### 1. Enhanced Mode (Recommended)
Modern API-first approach with advanced features:
- RESTful API endpoints for all operations
- Real-time sales invoice import
- Advanced reconciliation engine
- Bulk processing capabilities
- Event-driven architecture

#### 2. Daemon Mode (Legacy)
Traditional background service approach:
- Scheduled background synchronization
- Cron-based reconciliation
- Health monitoring daemon
- Legacy API compatibility

### Reconciliation Engine
- **Automatic Reconciliation**: Compare APEnt and Tally data for accuracy
- **Mismatch Detection**: Identify amount, date, and ledger mismatches
- **Severity Classification**: Categorize mismatches by severity (LOW, MEDIUM, HIGH, CRITICAL)
- **Auto-Resolution**: Automatically resolve minor mismatches based on configurable thresholds
- **Detailed Reporting**: Generate comprehensive reconciliation reports

### Operations & Monitoring
- **REST API**: Full REST API for daemon control and monitoring
- **Scheduled Jobs**: Cron-based scheduling for automated sync operations
- **Real-time Status**: Live daemon status and job monitoring
- **Error Logging**: Comprehensive error tracking and logging
- **Performance Metrics**: Track sync performance and success rates

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   APEnt ERP     │    │  Tally Sync      │    │   Tally ERP     │
│                 │    │   Service        │    │                 │
│  ┌───────────┐  │    │                  │    │  ┌───────────┐  │
│  │ Sales     │◄─┼────┼─► Enhanced API   ├────┼─►│ Vouchers  │  │
│  │ Invoices  │  │    │  │ XML Service   │    │  │ Ledgers   │  │
│  │ Payments  │  │    │  │ ODBC Service  │◄┼────┼──┤ Accounts  │  │
│  │ Bulk Ops  │  │    │  └─────────────┘ │    │  └───────────┘  │
│  └───────────┘  │    │                  │    │                 │
│                 │    │  ┌─────────────┐ │    │                 │
│  ┌───────────┐  │    │  │Reconciliation│ │    │                 │
│  │ Ledger    │◄─┼────┼──┤   Engine    │ │    │                 │
│  │ Data      │  │    │  └─────────────┘ │    │                 │
│  └───────────┘  │    └──────────────────┘    └─────────────────┘
```

### Prerequisites
- Node.js 16+ and npm
- Tally ERP 9 with ODBC Server enabled
- Network connectivity between APEnt and Tally systems

### Setup
```bash
# Install dependencies
npm install

# Build the TypeScript code
npm run build

# Copy environment configuration
cp .env.example .env
```

### Configuration
Create a `.env` file with the following configuration:

```env
# Tally Server Configuration
TALLY_HOST=localhost
TALLY_PORT=9000
TALLY_COMPANY=Your Company Name

# XML Gateway Configuration
TALLY_XML_GATEWAY_URL=http://localhost:9000
TALLY_XML_TIMEOUT=30000
TALLY_XML_RETRY_ATTEMPTS=3

# ODBC Configuration
TALLY_ODBC_CONNECTION=Driver={Tally ODBC Driver};Server=localhost;Port=9000;Company=Your Company Name
TALLY_ODBC_TIMEOUT=60000
TALLY_ODBC_POOL_SIZE=5

# Sync Configuration
TALLY_SYNC_INTERVAL=*/5 * * * *
TALLY_BATCH_SIZE=100
TALLY_MAX_RETRIES=3
TALLY_RETRY_DELAY=1000

# Reconciliation Configuration
TALLY_RECONCILIATION_ENABLED=true
TALLY_RECONCILIATION_SCHEDULE=0 2 * * *
TALLY_RECONCILIATION_THRESHOLD=0.95
TALLY_TOLERANCE_AMOUNT=0.01

# API Configuration
TALLY_API_PORT=3001

# Logging Configuration
TALLY_LOG_LEVEL=info
TALLY_DETAILED_LOGGING=false
```

## Usage

### Starting the Service

#### Development Mode
```bash
npm run dev
```

#### Production Mode
```bash
npm start
```

#### Using PM2 (Recommended for Production)
```bash
npm install -g pm2
pm2 start ecosystem.config.js
pm2 logs tally-sync
pm2 monit
```

### API Endpoints

#### Daemon Control
- `GET /api/daemon/status` - Get daemon status
- `GET /api/daemon/health` - Health check
- `POST /api/daemon/restart` - Restart daemon

#### Sync Operations
- `POST /api/sync/push-vouchers` - Push vouchers to Tally
- `POST /api/sync/pull-ledgers` - Pull ledger data from Tally
- `POST /api/sync/reconcile` - Perform reconciliation
- `POST /api/sync/retry-failed` - Retry failed operations

#### Job Management
- `GET /api/jobs` - Get all sync jobs
- `GET /api/jobs/recent/:limit?` - Get recent sync jobs
- `GET /api/jobs/:jobId` - Get specific sync job

### Example API Usage

#### Push Vouchers
```bash
curl -X POST http://localhost:3001/api/sync/push-vouchers \\
  -H "Content-Type: application/json" \\
  -d '{
    "vouchers": [
      {
        "id": "SALE001",
        "type": "SALES",
        "date": "2024-01-15",
        "amount": 1000.00,
        "customer": "Customer ABC",
        "items": [...]
      }
    ]
  }'
```

#### Check Daemon Status
```bash
curl http://localhost:3001/api/daemon/status
```

#### Perform Health Check
```bash
curl http://localhost:3001/api/daemon/health
```

## Service Configuration

### Sync Intervals
The service supports cron-based scheduling:
- `*/5 * * * *` - Every 5 minutes
- `0 */1 * * *` - Every hour
- `0 9 * * *` - Daily at 9 AM
- `0 9 * * 1-5` - Weekdays at 9 AM

### Reconciliation Settings
- **Threshold**: Minimum accuracy percentage required (0-1)
- **Tolerance**: Amount tolerance for minor discrepancies
- **Auto-resolution**: Automatically resolve LOW severity mismatches

### Batch Processing
- **Batch Size**: Number of vouchers processed in each batch
- **Retry Logic**: Exponential backoff with configurable max retries
- **Timeout Handling**: Separate timeouts for XML and ODBC operations

## Monitoring & Troubleshooting

### Health Checks
The service provides comprehensive health monitoring:
- Tally server connectivity
- ODBC connection status
- XML gateway availability
- Database connectivity

### Logging
Structured logging with configurable levels:
- **DEBUG**: Detailed operation logs
- **INFO**: General information (default)
- **WARN**: Warning conditions
- **ERROR**: Error conditions only

### Error Handling
- Automatic retry with exponential backoff
- Detailed error logging with context
- Graceful degradation for network issues
- Dead letter queue for failed operations

### Performance Monitoring
Track key metrics:
- Sync success/failure rates
- Processing times
- Queue lengths
- Error frequencies

## Data Types

### Supported Voucher Types
- **Sales Vouchers**: Customer sales transactions
- **Purchase Vouchers**: Supplier purchase transactions
- **Payment Vouchers**: Outgoing payments
- **Receipt Vouchers**: Incoming payments
- **Journal Vouchers**: General journal entries

### Reconciliation Types
- **Amount Mismatches**: Value differences between systems
- **Date Mismatches**: Transaction date discrepancies
- **Ledger Mismatches**: Account mapping differences
- **Missing Records**: Records present in one system only

## Security Considerations

### Network Security
- Use VPN or secure network connections
- Configure firewalls for required ports only
- Enable SSL/TLS for API endpoints

### Data Protection
- Mask sensitive data in logs
- Implement proper authentication for API access
- Regular backup of sync logs and configurations

### Access Control
- Restrict API access to authorized systems only
- Use strong passwords for Tally ODBC connections
- Regular rotation of connection credentials

## Performance Optimization

### Batch Size Tuning
- Start with 100 vouchers per batch
- Increase for high-volume scenarios
- Monitor memory usage and adjust accordingly

### Connection Pooling
- Configure appropriate ODBC pool size
- Monitor connection utilization
- Adjust based on concurrent operations

### Scheduling Optimization
- Avoid peak business hours for large syncs
- Stagger different sync types
- Use reconciliation during off-hours

## Troubleshooting Guide

### Common Issues

#### Connection Failures
```bash
# Check Tally server status
curl http://localhost:9000

# Test ODBC connection
npm run test:odbc

# Verify network connectivity
ping <tally-server-ip>
```

#### Sync Failures
```bash
# Check recent job status
curl http://localhost:3001/api/jobs/recent/10

# Retry failed operations
curl -X POST http://localhost:3001/api/sync/retry-failed

# Check health status
curl http://localhost:3001/api/daemon/health
```

#### Performance Issues
- Monitor batch sizes and processing times
- Check system resource utilization
- Review error logs for bottlenecks
- Optimize database queries if needed

### Log Analysis
```bash
# View recent logs
tail -f logs/combined.log

# Search for errors
grep "ERROR" logs/combined.log

# Monitor sync operations
grep "SYNC" logs/combined.log | tail -100
```

## Development

### Project Structure
```
src/
├── api.ts                 # REST API server
├── index.ts              # Main entry point
├── main.ts               # Alternative entry point for daemon-only mode
├── services/
│   ├── TallySyncDaemon.ts     # Main daemon orchestrator
│   ├── TallyXMLService.ts     # XML-based Tally operations
│   ├── TallyODBCService.ts    # ODBC-based Tally operations
│   └── TallyReconciliationService.ts  # Reconciliation engine
└── types/
    └── index.ts          # TypeScript type definitions
```

### Building
```bash
npm run build     # Build TypeScript
npm run dev       # Development mode with hot reload
npm run test      # Run test suite
npm run lint      # Code linting
```

### Testing
```bash
# Unit tests
npm run test:unit

# Integration tests
npm run test:integration

# End-to-end tests
npm run test:e2e

# Test specific service
npm run test -- --grep "TallyXMLService"
```

## Contributing
1. Fork the repository
2. Create a feature branch
3. Implement changes with tests
4. Update documentation
5. Submit a pull request

## License
MIT License - see LICENSE file for details

## Support
For technical support:
- Check the troubleshooting guide
- Review error logs
- Contact the development team
- Create GitHub issues for bugs/features
