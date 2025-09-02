# Bank of Baroda CMS/API Adapter

A comprehensive TypeScript adapter for integrating with Bank of Baroda's Corporate Management System (CMS) and APIs. This module provides enterprise-grade functionality for payment processing, virtual account management, account statements, tax challans, and webhook handling.

## Features

### 🏦 Payment Operations
- **RTGS/NEFT/IMPS Payments**: Initiate and track payments across all methods
- **Bulk Payment Processing**: Handle multiple payments with validation and error handling
- **Payment Status Monitoring**: Real-time status tracking with automatic retries
- **Payment Cancellation**: Cancel eligible payments with proper authorization

### 💳 Virtual Account Management
- **Dynamic Virtual Account Creation**: Generate virtual accounts for collections
- **Collection Tracking**: Monitor and reconcile incoming payments
- **Auto-deactivation**: Schedule automatic account deactivation
- **QR Code Generation**: Support for UPI QR codes

### 📊 Account Operations
- **Statement Fetching**: Retrieve account statements with analytics
- **Balance Inquiry**: Real-time account balance checking
- **Transaction Analysis**: Comprehensive transaction analytics and insights
- **Multiple Formats**: Support for JSON, CSV, and PDF formats

### 🧾 Tax Challan Management
- **GST/TDS Challans**: Create challans for various tax types
- **Integrated Payment Flow**: Combined challan creation and payment processing
- **Compliance Tracking**: Maintain tax payment records
- **CIN Generation**: Automatic Challan Identification Number generation

### 🔄 Webhook Integration
- **Real-time Updates**: Receive payment and collection status updates
- **Secure Verification**: HMAC signature verification for webhook security
- **Retry Logic**: Automatic retry for failed webhook processing
- **Event Routing**: Configurable event handlers for different webhook types

### 🛡️ Enterprise Features
- **Comprehensive Error Handling**: Detailed error codes and user-friendly messages
- **Automatic Retries**: Configurable retry logic with exponential backoff
- **Request Authentication**: HMAC-based request signing and verification
- **Rate Limiting**: Built-in protection against API rate limits
- **Logging**: Comprehensive logging for monitoring and debugging

## Installation

```bash
npm install axios crypto
```

## Configuration

Set up environment variables:

```env
# Bank of Baroda API Configuration
BOB_API_URL=https://api.bankofbaroda.co.in/cms/v1
BOB_CLIENT_ID=your_client_id
BOB_CLIENT_SECRET=your_client_secret
BOB_WEBHOOK_SECRET=your_webhook_secret
BOB_TIMEOUT=30000
BOB_RETRY_ATTEMPTS=3
```

## Quick Start

```typescript
import { BankOfBarodaService, createBankOfBarodaConfig } from './adapters/bankOfBaroda';

// Initialize the service
const config = createBankOfBarodaConfig();
const bobService = new BankOfBarodaService(config);

// Initiate a payment
const paymentResponse = await bobService.getAdapter().initiatePayment({
  txnId: 'TXN_' + Date.now(),
  amount: 100000,
  currency: 'INR',
  paymentMethod: 'NEFT',
  beneficiary: {
    accountNumber: '1234567890',
    accountName: 'John Doe',
    ifscCode: 'ICIC0000123',
    bankName: 'ICICI Bank'
  },
  remitter: {
    accountNumber: '0987654321',
    accountName: 'Your Company',
    ifscCode: 'BARB0CORPOR',
    bankName: 'Bank of Baroda'
  },
  purpose: 'Vendor Payment',
  narration: 'Invoice payment for services'
});

console.log('Payment initiated:', paymentResponse);
```

## API Reference

### Payment Operations

#### Initiate Payment
```typescript
const payment = await bobService.getAdapter().initiatePayment({
  txnId: string,
  amount: number,
  currency: string,
  paymentMethod: 'RTGS' | 'NEFT' | 'IMPS',
  beneficiary: BeneficiaryDetails,
  remitter: RemitterDetails,
  purpose: string,
  narration: string
});
```

#### Bulk Payment Processing
```typescript
const result = await bobService.processBulkPayments([
  payment1,
  payment2,
  payment3
]);

console.log(`Processed: ${result.summary.successful}/${result.summary.total}`);
```

#### Monitor Payment Status
```typescript
const finalStatus = await bobService.monitorPaymentStatus(
  'TXN123',
  10,    // max retries
  30000  // interval in ms
);
```

### Virtual Account Operations

#### Create Virtual Account
```typescript
const virtualAccount = await bobService.getAdapter().createVirtualAccount({
  customerName: 'John Doe',
  customerEmail: 'john@example.com',
  customerMobile: '+919876543210',
  purpose: 'Invoice Collection',
  expiryDate: '2024-12-31T23:59:59Z',
  maxAmount: 500000,
  singleUse: false
});
```

#### Get Collections
```typescript
const collections = await bobService.getAdapter().getVirtualAccountCollections(
  'VA123456789',
  '2024-01-01',
  '2024-12-31'
);
```

### Statement Operations

#### Generate Statement with Analytics
```typescript
const result = await bobService.generateAccountStatementWithAnalytics({
  accountNumber: '1234567890',
  fromDate: '2024-01-01',
  toDate: '2024-12-31',
  format: 'JSON'
});

console.log('Net flow:', result.analytics.netFlow);
console.log('Total transactions:', result.analytics.totalTransactions);
```

### Challan Operations

#### Create and Pay Tax Challan
```typescript
const result = await bobService.processTaxPayment(
  {
    challanType: 'GST',
    amount: 50000,
    taxpayerDetails: {
      pan: 'ABCDE1234F',
      gstin: '27ABCDE1234F1Z5',
      name: 'Your Company',
      email: 'finance@company.com',
      mobile: '+919876543210',
      address: {
        addressLine1: '123 Business Street',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400001',
        country: 'India'
      }
    },
    taxDetails: {
      taxType: 'CGST',
      majorHeadCode: '0020',
      taxPeriod: '202403'
    }
  },
  {
    accountNumber: '1234567890',
    paymentMethod: 'NEFT'
  }
);

console.log('Challan CIN:', result.challan.cin);
```

## REST API Endpoints

The adapter provides REST API endpoints when integrated with Express:

### Payment Endpoints
- `POST /api/v1/bank-of-baroda/payments/initiate` - Initiate single payment
- `POST /api/v1/bank-of-baroda/payments/bulk` - Process bulk payments
- `GET /api/v1/bank-of-baroda/payments/status/:txnId` - Check payment status
- `POST /api/v1/bank-of-baroda/payments/monitor/:txnId` - Monitor payment with retries
- `POST /api/v1/bank-of-baroda/payments/cancel/:txnId` - Cancel payment

### Virtual Account Endpoints
- `POST /api/v1/bank-of-baroda/virtual-accounts/create` - Create virtual account
- `GET /api/v1/bank-of-baroda/virtual-accounts/:accountNumber` - Get account details
- `GET /api/v1/bank-of-baroda/virtual-accounts/:accountNumber/collections` - Get collections
- `POST /api/v1/bank-of-baroda/virtual-accounts/:accountNumber/deactivate` - Deactivate account

### Statement Endpoints
- `POST /api/v1/bank-of-baroda/statements/fetch` - Fetch account statement

### Challan Endpoints
- `POST /api/v1/bank-of-baroda/challans/create` - Create challan
- `POST /api/v1/bank-of-baroda/challans/pay` - Create and pay challan
- `GET /api/v1/bank-of-baroda/challans/:challanId` - Get challan details

### Utility Endpoints
- `GET /api/v1/bank-of-baroda/accounts/:accountNumber/balance` - Get account balance
- `POST /api/v1/bank-of-baroda/beneficiary/validate` - Validate beneficiary
- `GET /api/v1/bank-of-baroda/limits/:paymentMethod` - Get transaction limits
- `GET /api/v1/bank-of-baroda/health` - Service health check

### Webhook Endpoint
- `POST /api/v1/bank-of-baroda/webhook` - Webhook listener

## Webhook Integration

### Setup Webhook Handler
```typescript
// Register custom event handlers
bobService.getWebhookService().registerEventHandler(
  'PAYMENT_STATUS_UPDATE',
  async (data) => {
    console.log('Payment status updated:', data.status);
    // Update your database
    // Send notifications
    // Trigger downstream processes
  }
);

// In your Express app
app.use('/api/v1/bank-of-baroda', bankOfBarodaRoutes);
```

### Webhook Events
- `PAYMENT_STATUS_UPDATE`: Payment status changes
- `VIRTUAL_ACCOUNT_COLLECTION`: Money received in virtual account
- `CHALLAN_PAYMENT`: Tax challan payment completed

## Error Handling

The adapter provides comprehensive error handling:

```typescript
import { BankOfBarodaErrorHandler } from './adapters/bankOfBaroda';

try {
  const payment = await bobService.getAdapter().initiatePayment(paymentRequest);
} catch (error) {
  if (BankOfBarodaErrorHandler.isRetryableError(error)) {
    // Retry the operation
    console.log('Retryable error:', error.message);
  } else {
    // Handle non-retryable error
    const userMessage = BankOfBarodaErrorHandler.getUserFriendlyMessage(error);
    console.error('Payment failed:', userMessage);
  }
}
```

## Utilities

### Validation Utilities
```typescript
import { BankOfBarodaUtils } from './adapters/bankOfBaroda';

// Validate IFSC code
const isValidIFSC = BankOfBarodaUtils.validateIFSC('ICIC0000123');

// Validate account number
const isValidAccount = BankOfBarodaUtils.validateAccountNumber('1234567890');

// Generate transaction ID
const txnId = BankOfBarodaUtils.generateTxnId('PAY');

// Get payment method limits
const limits = BankOfBarodaUtils.getPaymentMethodLimits('NEFT');
console.log(`NEFT limits: ₹${limits.min} - ₹${limits.max}`);
```

## Security Features

### Request Signing
All API requests are automatically signed using HMAC-SHA256:
- Client ID and timestamp headers
- Signature verification
- Nonce for replay attack prevention

### Webhook Verification
Webhook payloads are verified using HMAC signatures:
```typescript
const isValid = bobService.getAdapter().verifyWebhookSignature(
  JSON.stringify(webhookPayload),
  signature
);
```

## Monitoring and Health Checks

### Service Health
```typescript
const health = await bobService.getServiceHealth();
console.log('Service status:', health.status);
console.log('API connectivity:', health.checks.apiConnectivity);
```

### Logging
The adapter uses structured logging for monitoring:
- Request/response logging
- Error tracking
- Performance metrics
- Webhook event logging

## Production Considerations

### Environment Configuration
- Use environment variables for sensitive configuration
- Set appropriate timeout values for your network conditions
- Configure retry attempts based on your SLA requirements

### Security
- Rotate API credentials regularly
- Monitor webhook signature verification failures
- Implement rate limiting on your webhook endpoints
- Use HTTPS for all communications

### Monitoring
- Set up alerts for failed payments
- Monitor webhook processing failures
- Track API response times and error rates
- Implement dashboard for payment analytics

## Support

For issues and support:
1. Check the logs for detailed error information
2. Verify API credentials and configuration
3. Test connectivity using the health check endpoint
4. Review webhook signature verification

## License

This adapter is part of the APEnt enterprise system and follows the project's licensing terms.
