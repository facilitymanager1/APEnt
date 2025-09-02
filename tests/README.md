# E2E Testing Guide for APEnt Procurement Flow

## Overview

This comprehensive E2E test suite simulates the complete APEnt procurement flow from Purchase Order creation through to Incentive Payouts, including all edge cases and failure scenarios.

## Test Coverage

### 🔄 **Complete Flow Tests** (`procurement-flow.spec.ts`)
- **Happy Path**: PO → GRN → Invoice → BoB Payment → Tally Sync → Incentive → Payout
- **Payment Retry Scenarios**: Failed payments with automatic retry logic
- **Order Cancellation**: Complete cancellation with incentive clawback
- **Three-way Matching**: PO, GRN, and Invoice validation

### ⚡ **Performance & Load Tests** (`performance-load.spec.ts`)
- **Concurrent Processing**: Multiple users creating POs simultaneously
- **Database Load**: Mass data operations and query performance
- **API Performance**: Response time testing for critical endpoints
- **Stress Testing**: System behavior under maximum load

### 🚨 **Edge Cases & Error Scenarios** (`edge-cases.spec.ts`)
- **Partial Deliveries**: Backorder management and multiple GRNs
- **Three-way Matching Discrepancies**: Price and quantity variances
- **Payment Failure Cascade**: Multiple retry scenarios with different errors
- **Tally Integration Failures**: Sync failure and recovery
- **Incentive Edge Cases**: Zero commissions, duplicate prevention
- **Payout Failures**: Invalid bank details and recovery

## Test Architecture

```
tests/
├── e2e/
│   ├── procurement-flow.spec.ts     # Main flow tests
│   ├── performance-load.spec.ts     # Performance testing
│   └── edge-cases.spec.ts           # Error scenarios
├── helpers/
│   ├── procurement-flow.helper.ts   # Page object patterns
│   ├── database.helper.ts           # Database operations
│   └── api.helper.ts                # API integrations (BoB, Tally)
└── setup/
    ├── global.setup.ts              # Test environment setup
    └── global.teardown.ts           # Cleanup operations
```

## Key Features

### 🎯 **Comprehensive Flow Testing**
- **End-to-End Business Process**: Complete procurement lifecycle
- **Real Integration Testing**: Bank of Baroda API simulation
- **Accounting Integration**: Tally ERP synchronization
- **Financial Reconciliation**: Complete audit trail validation

### 🔧 **Robust Test Infrastructure**
- **Database Transaction Management**: Proper setup and cleanup
- **Cross-browser Testing**: Chrome, Firefox, Safari, Mobile
- **Parallel Execution**: Optimized for CI/CD environments
- **Detailed Reporting**: HTML, JSON, JUnit formats

### 🛡️ **Error Handling & Recovery**
- **Payment Retry Logic**: Automatic retry with exponential backoff
- **System Recovery**: Transaction state management after failures
- **Data Consistency**: Validation of data integrity across systems
- **Business Rule Validation**: Comprehensive rule engine testing

## Running Tests

### **Prerequisites**
```bash
# Install dependencies
npm install
npm install -D @playwright/test

# Install browser binaries
npx playwright install

# Set up test database
cp .env.example .env.test
# Edit .env.test with test database URL
```

### **Environment Variables**
```bash
# Test Configuration
TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/apent_test
BASE_URL=http://localhost:3000
API_BASE_URL=http://localhost:3000

# Integration APIs (use test/sandbox endpoints)
BOB_API_ENDPOINT=https://api.bankofbaroda.in/test
BOB_API_KEY=test-api-key
TALLY_ENDPOINT=http://localhost:9000
WEBHOOK_SECRET=test-webhook-secret

# Test User Credentials
TEST_API_TOKEN=test-jwt-token
```

### **Test Execution Commands**

```bash
# Run all E2E tests
npm run test:e2e

# Run specific test suites
npm run test:e2e:flow          # Main procurement flow
npm run test:e2e:performance   # Performance and load tests
npm run test:e2e:edge          # Edge cases and error scenarios

# Run tests in different modes
npm run test:e2e:headed        # With browser UI
npm run test:e2e:debug         # Debug mode with traces
npm run test:e2e:ci            # CI optimized (headless, parallel)

# Cross-browser testing
npm run test:e2e:chrome        # Chrome only
npm run test:e2e:firefox       # Firefox only
npm run test:e2e:safari        # Safari only
npm run test:e2e:mobile        # Mobile devices
```

### **Performance Testing**
```bash
# Load testing with concurrent users
npm run test:e2e:load

# Stress testing with maximum load
npm run test:e2e:stress

# Database performance testing
npm run test:e2e:db-performance
```

### **Continuous Integration**
```bash
# GitHub Actions / GitLab CI
npm run test:e2e:ci

# Generate test reports
npm run test:e2e:report

# Upload test results
npm run test:e2e:upload-results
```

## Test Data Management

### **Automatic Test Data Setup**
- **Users**: Admin, Manager, Executive roles with permissions
- **Vendors**: Multiple test vendors with different payment terms
- **Products**: Various product categories with different tax rates
- **Incentive Rules**: Commission and bonus calculation rules
- **Initial Inventory**: Stock levels for test products

### **Data Isolation**
- **Unique Test IDs**: Time-based identifiers prevent conflicts
- **Database Transactions**: Atomic test operations
- **Cleanup Operations**: Automatic cleanup after each test
- **Data Seeding**: Fresh data for each test run

## Integration Testing

### **Bank of Baroda API Simulation**
```typescript
// Payment processing simulation
const bobHelper = new BankOfBarodaHelper();
const paymentResponse = await bobHelper.processPayment({
  amount: 168150,
  beneficiaryAccount: '1234567890',
  ifscCode: 'BARB0MUMBAI',
  reference: 'PAY-12345'
});
```

### **Tally ERP Integration**
```typescript
// Accounting synchronization
const tallyHelper = new TallyHelper();
const syncResult = await tallyHelper.syncTransaction({
  type: 'PURCHASE',
  invoiceNumber: 'INV-12345',
  amount: 168150,
  vendorName: 'Test Vendor Ltd'
});
```

### **Three-Way Matching Validation**
```typescript
// Document matching verification
const matchingResult = await apiHelper.verifyThreeWayMatching(
  'PO-12345',    // Purchase Order
  'GRN-12345',   // Goods Receipt Note
  'INV-12345'    // Vendor Invoice
);
```

## Performance Benchmarks

### **Target Performance Metrics**
- **PO Creation**: < 2 seconds per order
- **Three-way Matching**: < 200ms per verification
- **Payment Processing**: < 5 seconds including bank API
- **Incentive Calculation**: < 100ms per calculation
- **Database Queries**: < 50ms for complex joins
- **Concurrent Users**: Support 50+ simultaneous users

### **Load Testing Scenarios**
- **High Volume**: 1000+ POs processed simultaneously
- **Concurrent Payments**: 50+ payment transactions in parallel
- **Database Stress**: 10,000+ records created in batch
- **API Load**: 100+ requests per second to critical endpoints

## Error Scenarios Covered

### **Payment Failures**
- ❌ Insufficient funds → Automatic retry after balance restoration
- ❌ Technical errors → Exponential backoff retry logic
- ❌ Invalid account details → Manual correction workflow
- ❌ Bank API downtime → Queue for later processing

### **Data Integrity Issues**
- ❌ Partial deliveries → Backorder management
- ❌ Price discrepancies → Approval workflow escalation
- ❌ Quantity variances → Three-way matching alerts
- ❌ Duplicate transactions → Prevention and detection

### **System Integration Failures**
- ❌ Tally sync failures → Retry mechanism with alerts
- ❌ Incentive calculation errors → Manual review queue
- ❌ Webhook delivery failures → Retry with exponential backoff
- ❌ Database connection issues → Circuit breaker pattern

## Reporting and Monitoring

### **Test Reports**
- **HTML Report**: Visual test results with screenshots
- **JSON Report**: Machine-readable results for CI/CD
- **JUnit XML**: Integration with test management tools
- **Performance Metrics**: Response times and throughput data

### **Test Artifacts**
- **Screenshots**: Captured on test failures
- **Videos**: Full test execution recordings
- **Traces**: Detailed execution traces for debugging
- **Network Logs**: API request/response data

### **CI/CD Integration**
- **Automated Execution**: Triggered on code commits
- **Quality Gates**: Prevent deployment on test failures
- **Performance Regression**: Alert on performance degradation
- **Test Coverage**: Track feature coverage across releases

## Best Practices

### **Test Design**
- ✅ **Page Object Pattern**: Reusable component interactions
- ✅ **Data-driven Testing**: Parameterized test scenarios
- ✅ **Test Independence**: Each test can run in isolation
- ✅ **Error Handling**: Graceful failure management

### **Performance Optimization**
- ✅ **Parallel Execution**: Multiple tests run simultaneously
- ✅ **Resource Management**: Efficient browser and database usage
- ✅ **Test Data Caching**: Reuse setup data where possible
- ✅ **Smart Waiting**: Optimal wait strategies for async operations

### **Maintenance**
- ✅ **Version Control**: All test code in Git repository
- ✅ **Code Reviews**: Peer review of test implementations
- ✅ **Documentation**: Comprehensive test documentation
- ✅ **Regular Updates**: Keep tests aligned with feature changes

## Troubleshooting

### **Common Issues**
1. **Test Timeouts**: Increase timeout values in config
2. **Database Locks**: Ensure proper transaction cleanup
3. **Browser Issues**: Update Playwright browser binaries
4. **Network Failures**: Configure retry policies

### **Debug Commands**
```bash
# Run with debug output
DEBUG=pw:api npm run test:e2e

# Generate detailed traces
npm run test:e2e -- --trace on

# Run single test with debugging
npx playwright test procurement-flow.spec.ts --debug

# View test report
npx playwright show-report
```

### **Monitoring Test Health**
- **Flaky Test Detection**: Identify inconsistent tests
- **Performance Trends**: Track execution time over time
- **Success Rate Monitoring**: Alert on test failure increases
- **Resource Usage**: Monitor CPU, memory, and database load

This comprehensive E2E test suite provides complete coverage of the APEnt procurement flow, ensuring system reliability, performance, and business process integrity across all scenarios.
