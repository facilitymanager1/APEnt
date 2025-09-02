# Testing Sample Integrations

This guide shows how to test the integration samples in a development environment.

## Prerequisites

1. Install dependencies:
```bash
npm install
```

2. Build the project:
```bash
npm run build
```

3. Set up environment variables in `.env`:
```bash
# Bank of Baroda Configuration
BOB_CLIENT_ID=your_client_id
BOB_CLIENT_SECRET=your_client_secret
BOB_WEBHOOK_SECRET=your_webhook_secret
BOB_API_BASE_URL=https://api-sandbox.bankofbaroda.com

# Tally Configuration
TALLY_SERVER_URL=http://localhost:9000
TALLY_COMPANY_NAME=APEnt Technologies Pvt Ltd

# Database Configuration (if testing persistence)
DATABASE_URL=postgresql://username:password@localhost:5432/apent_dev
```

## Running the Examples

### 1. Payment Initiation Test

```typescript
import { initiatePaymentExample } from './samples/usage-examples';

// Test successful payment
await initiatePaymentExample();

// Test with validation errors
const invalidPayment = {
  amount: -1000,  // Should trigger validation error
  // ... other fields
};
```

### 2. Webhook Verification Test

```typescript
import { BoBWebhookHandler } from './samples/usage-examples';

const handler = new BoBWebhookHandler(process.env.BOB_WEBHOOK_SECRET);

// Test valid webhook
const payload = JSON.stringify({
  eventType: 'PAYMENT_STATUS_UPDATE',
  timestamp: Math.floor(Date.now() / 1000).toString(),
  data: { txnId: 'TEST_123', status: 'SUCCESS' }
});

await handler.handleWebhook(payload, validSignature, timestamp);
```

### 3. Tally Integration Test

```typescript
import { TallyVoucherProcessor } from './samples/usage-examples';

const processor = new TallyVoucherProcessor();

const testInvoice = {
  id: 'TEST_INV_001',
  invoiceNumber: 'TEST-2025-001',
  date: '2025-02-04',
  customer: { name: 'Test Customer Pvt Ltd' },
  totalAmount: 10000.00,
  items: [
    {
      description: 'Test Product',
      quantity: 1,
      rate: 8474.58,
      amount: 8474.58
    }
  ]
};

await processor.processSalesInvoice(testInvoice);
```

## Test Scenarios

### Payment Integration Tests

1. **Valid Payment Request**
   - Amount: ₹50,000
   - Method: NEFT
   - Valid IFSC codes
   - Expected: Success response

2. **Validation Errors**
   - Negative amounts
   - Invalid IFSC codes
   - Exceeding payment limits
   - Expected: Proper error responses

3. **Bank API Errors**
   - Network timeouts
   - Insufficient balance
   - Invalid beneficiary
   - Expected: Retryable/non-retryable error classification

### Webhook Tests

1. **Signature Verification**
   - Valid signatures
   - Invalid signatures
   - Replay attacks (old timestamps)
   - Expected: Proper verification results

2. **Event Processing**
   - Payment status updates
   - Virtual account collections
   - Unknown event types
   - Expected: Appropriate handling for each type

### Tally Integration Tests

1. **XML Generation**
   - Sales invoices with GST
   - Multiple line items
   - Different customer types
   - Expected: Valid Tally XML format

2. **Sync Operations**
   - Successful sync
   - Tally server errors
   - Network failures
   - Expected: Proper error handling and retry logic

## Mock Data for Testing

### Bank of Baroda Mock Responses

```typescript
// Success Response
{
  "success": true,
  "txnId": "PAY_20250204_001234",
  "bankTxnId": "BOB1738656000123",
  "status": "INITIATED",
  "message": "Payment initiated successfully",
  "rrn": "250204001234567"
}

// Error Response
{
  "success": false,
  "errorCode": "INSUFFICIENT_BALANCE",
  "errorMessage": "Account balance insufficient",
  "txnId": "PAY_20250204_001234"
}
```

### Tally Mock Responses

```typescript
// Success Response
{
  "success": true,
  "tallyVoucherNumber": "TV1738656000456",
  "message": "Voucher created successfully"
}

// Error Response
{
  "success": false,
  "error": "Ledger 'Test Customer' not found",
  "errorCode": "LEDGER_NOT_FOUND"
}
```

## Error Scenarios to Test

### 1. Network Errors
- Connection timeouts
- DNS resolution failures
- SSL certificate errors

### 2. Authentication Errors
- Invalid credentials
- Expired tokens
- Insufficient permissions

### 3. Validation Errors
- Missing required fields
- Invalid data formats
- Business rule violations

### 4. Rate Limiting
- Too many requests
- Burst limit exceeded
- Daily quota exhausted

### 5. System Errors
- Database connection failures
- File system errors
- Memory exhaustion

## Integration Test Scripts

Create test scripts in `tests/integration/`:

```typescript
// tests/integration/bank-integration.test.ts
describe('Bank of Baroda Integration', () => {
  test('should initiate payment successfully', async () => {
    // Test implementation
  });

  test('should handle validation errors', async () => {
    // Test implementation
  });

  test('should verify webhook signatures', async () => {
    // Test implementation
  });
});
```

## Monitoring and Logging

When testing, monitor:

1. **API Response Times**
   - Payment initiation: < 5 seconds
   - Webhook processing: < 1 second
   - Tally sync: < 3 seconds

2. **Error Rates**
   - < 1% for validation errors
   - < 0.1% for system errors
   - Proper retry for transient errors

3. **Data Integrity**
   - Payment amounts match
   - Tally vouchers are balanced
   - Audit trail is complete

## Troubleshooting

### Common Issues

1. **Certificate Errors**
   ```bash
   # For development, you might need to disable SSL verification
   NODE_TLS_REJECT_UNAUTHORIZED=0
   ```

2. **Tally Connection Issues**
   ```bash
   # Ensure Tally is running with ODBC server enabled
   # Check port 9000 is accessible
   telnet localhost 9000
   ```

3. **Database Connection**
   ```bash
   # Test database connectivity
   psql $DATABASE_URL -c "SELECT 1"
   ```

### Debug Logging

Enable debug logging in your `.env`:
```bash
LOG_LEVEL=debug
DEBUG_WEBHOOKS=true
DEBUG_TALLY_XML=true
```

This will provide detailed logs for troubleshooting integration issues.
