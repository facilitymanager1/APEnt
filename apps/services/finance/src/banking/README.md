# Multi-Provider Banking System

A robust, production-ready banking integration system with **HDFC as primary** and **Bank of Baroda (BoB) as fallback** provider, featuring automatic routing, idempotency, comprehensive audit trails, and unified webhook handling.

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Banking Service Layer                    │
├─────────────────────────────────────────────────────────────┤
│                     Bank Router                             │
│  ┌─────────────┐    ┌──────────────┐    ┌─────────────────┐ │
│  │ HDFC        │    │ Routing      │    │ BoB             │ │
│  │ (Primary)   │◄──►│ Logic        │◄──►│ (Fallback)      │ │
│  │ Adapter     │    │              │    │ Adapter         │ │
│  └─────────────┘    └──────────────┘    └─────────────────┘ │
├─────────────────────────────────────────────────────────────┤
│              Transaction Repository & Audit                 │
├─────────────────────────────────────────────────────────────┤
│                 Webhook Normalizer                          │
└─────────────────────────────────────────────────────────────┘
```

## ✨ Key Features

### 🔀 **Intelligent Routing**
- **HDFC Primary**: All operations attempt HDFC first
- **Automatic Fallback**: Falls back to BoB only on `NOT_SUPPORTED` errors
- **Forced Routing**: Override routing with `forceProvider` parameter
- **No Double-Spend**: Transient errors don't trigger fallback

### 🔒 **Bulletproof Idempotency**
- Unique `idempotencyKey` prevents duplicate operations
- Database-level constraints ensure consistency  
- Automatic retry with same key returns original result
- Conflict detection for pending operations

### 📊 **Comprehensive Auditing**
- Every operation logged with full context
- Provider decision tracking (PRIMARY/FALLBACK/FORCED)
- Performance metrics and processing times
- Correlation IDs for distributed tracing

### 🎯 **Unified Operations**
- **Payments**: NEFT/RTGS/IMPS with intelligent routing
- **Collections**: Virtual accounts with real-time notifications
- **Statements**: Account statements with caching
- **Tax Challans**: Government payment integration
- **Balance Inquiry**: Real-time account balances

### 🔔 **Webhook Normalization**
- Unified event format across providers
- Signature validation and security
- Automatic transaction status updates
- Configurable notification channels

## 🚀 Quick Start

### Installation

```bash
# Install dependencies
npm install

# Set up environment
cp .env.template .env
# Configure your HDFC and BoB credentials

# Run database migrations
npm run db:migrate
```

### Basic Usage

```typescript
import { bankingService } from './src/banking';

// Simple payment with automatic routing
const payment = await bankingService.initiatePayment({
  amount: 10000,
  mode: 'NEFT',
  beneficiary: {
    name: 'John Doe',
    account: '1234567890',
    ifsc: 'HDFC0001234'
  },
  purpose: 'Vendor Payment'
});

console.log(`Payment initiated: ${payment.providerRef} via ${payment.provider}`);
```

### Force Provider Routing

```typescript
// Force BoB for specific transaction
const payment = await bankingService.initiatePayment({
  amount: 5000,
  mode: 'RTGS',
  beneficiary: { name: 'Jane Doe', account: '9876543210' },
  forceProvider: 'BOB' // Skip HDFC, use BoB directly
});
```

### Virtual Account Creation

```typescript
// Create virtual account for collections
const virtualAccount = await bankingService.createVirtualAccount({
  customerName: 'ABC Corporation',
  customerRef: 'CUST-001',
  amount: 25000,
  validUntil: new Date('2024-12-31'),
  description: 'Invoice #INV-2024-001'
});

console.log(`Virtual Account: ${virtualAccount.accountNumber}`);
console.log(`QR Code: ${virtualAccount.qrCode}`);
```

## 📋 Supported Operations

| Operation | HDFC | BoB | Fallback Behavior |
|-----------|------|-----|-------------------|
| NEFT Payments | ✅ | ✅ | Auto fallback |
| RTGS Payments | ✅ | ✅ | Auto fallback |
| IMPS Payments | ✅ | ✅ | Auto fallback |
| Virtual Accounts | ✅ | ✅ | Auto fallback |
| Account Statements | ✅ | ✅ | Auto fallback |
| Account Balance | ✅ | ✅ | Auto fallback |
| Tax Challans | ❌ | ✅ | **BoB Only** |
| Statement Downloads | ❌ | ✅ | **BoB Only** |

## 🔧 Configuration

### Environment Variables

```bash
# Primary Provider (HDFC)
HDFC_BASE_URL=https://api.hdfcbank.com
HDFC_CLIENT_ID=your_client_id
HDFC_CLIENT_SECRET=your_client_secret
HDFC_ACCOUNT_NUMBER=your_account

# Fallback Provider (BoB)
BOB_API_URL=https://api.bankofbaroda.in
BOB_CLIENT_ID=your_client_id
BOB_CLIENT_SECRET=your_client_secret
BOB_ACCOUNT_NUMBER=your_account

# System Configuration
BANK_ENABLE_FALLBACK=true
BANK_MAX_RETRY_ATTEMPTS=3
DB_HOST=localhost
DB_PORT=5432
```

### Capability Matrix Configuration

```typescript
import { updateCapabilities } from './bank.capabilities';

// Dynamically update provider capabilities
updateCapabilities('HDFC', [
  'PAYMENT_NEFT', 
  'PAYMENT_RTGS', 
  'COLLECTION_CREATE_VIRTUAL_ACCOUNT'
]);
```

## 🎯 API Reference

### Payment Initiation

```typescript
interface PaymentRequest {
  amount: number;
  mode: 'NEFT' | 'RTGS' | 'IMPS';
  beneficiary: {
    name: string;
    account: string;
    ifsc?: string;
  };
  purpose?: string;
  customerRef?: string;
  forceProvider?: 'HDFC' | 'BOB';
  userId?: string;
}

const result: BankTxnResult = await bankingService.initiatePayment(request);
```

### Virtual Account Creation

```typescript
interface VirtualAccountRequest {
  customerName: string;
  customerRef: string;
  amount?: number;
  validUntil?: Date;
  allowPartialPayments?: boolean;
  forceProvider?: 'HDFC' | 'BOB';
}

const account: VirtualAccountResult = await bankingService.createVirtualAccount(request);
```

### Statement Fetching

```typescript
interface StatementRequest {
  accountNumber: string;
  fromDate: Date;
  toDate: Date;
  format?: 'JSON' | 'PDF' | 'CSV' | 'XLS';
  forceProvider?: 'HDFC' | 'BOB';
}

const statement: StatementResult = await bankingService.fetchStatement(request);
```

### Tax Challan Creation

```typescript
interface TaxChallanRequest {
  challanType: 'ADVANCE_TAX' | 'SELF_ASSESSMENT' | 'TDS' | 'TCS';
  amount: number;
  panNumber: string;
  assessmentYear: string;
  // BoB only - HDFC will automatically fallback
}

const challan: TaxChallanResult = await bankingService.createTaxChallan(request);
```

## 🔔 Webhook Handling

### Unified Webhook Endpoint

```typescript
app.post('/webhooks/banking', async (req, res) => {
  const result = await bankingService.processWebhook({
    provider: req.headers['x-provider'] as 'HDFC' | 'BOB',
    signature: req.headers['x-signature'],
    headers: req.headers,
    body: req.body
  });

  if (result.shouldNotify) {
    // Send notifications via configured channels
    await sendNotifications(result.event, result.notificationChannels);
  }

  res.json({ processed: true });
});
```

### Webhook Event Types

```typescript
type WebhookEventType =
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_FAILED' 
  | 'COLLECTION_RECEIVED'
  | 'VIRTUAL_ACCOUNT_CREDITED'
  | 'STATEMENT_READY'
  | 'CHALLAN_PAID';
```

## 📊 Monitoring & Analytics

### Health Check

```typescript
const health = await bankingService.healthCheck();
console.log(health);
// { overall: true, providers: { HDFC: true, BOB: false } }
```

### Transaction Statistics

```typescript
const stats = await bankingService.getStats();
console.log(stats.transactions);
// {
//   total: 1250,
//   byProvider: { HDFC: 1100, BOB: 150 },
//   byDecision: { PRIMARY: 1100, FALLBACK: 150 }
// }
```

### Transaction History

```typescript
// Get recent failed transactions
const failed = await bankingService.getTransactionHistory({
  status: 'FAILED',
  limit: 10
});

// Get BoB fallback usage
const fallbacks = await bankingService.getTransactionHistory({
  decision: 'FALLBACK',
  limit: 50
});
```

## 🧪 Testing

### Unit Tests

```bash
npm test
```

### Integration Tests

```bash
# With sandbox credentials
npm run test:integration
```

### Mock Provider Testing

```bash
# Enable mock providers for testing
ENABLE_MOCK_PROVIDERS=true npm test
```

### Test Scenarios Covered

- ✅ HDFC primary routing
- ✅ BoB fallback on not-supported errors
- ✅ Forced provider routing
- ✅ Idempotency enforcement
- ✅ Error handling (auth, validation, network)
- ✅ Webhook normalization
- ✅ Transaction audit trails
- ✅ Provider health checks

## 🔐 Security Features

### Request Authentication
- OAuth 2.0 client credentials flow
- API key authentication
- Request signing with HMAC
- Certificate-based authentication (BoB)

### Webhook Security
- HMAC signature validation
- Timestamp tolerance checking
- Replay attack prevention
- Source IP validation

### Data Protection
- Sensitive data masking in logs
- Encrypted configuration storage
- PII anonymization in audit trails
- Secure credential management

## 🚨 Error Handling

### Error Classification

```typescript
// Automatic fallback triggers
throw new NotSupportedError('TAX_CHALLAN_CREATE', 'HDFC');

// No fallback triggers  
throw new ProviderError('HDFC', 'AUTH_ERROR', 'Invalid credentials');
throw new ValidationError('amount', -100, 'must be positive');
```

### Fallback Decision Matrix

| Error Type | Fallback | Reason |
|------------|----------|--------|
| `NOT_SUPPORTED` | ✅ Yes | Operation unavailable |
| `AUTH_ERROR` | ❌ No | Provider misconfiguration |
| `VALIDATION_ERROR` | ❌ No | Bad request data |
| `INSUFFICIENT_FUNDS` | ❌ No | Business rule violation |
| `NETWORK_ERROR` | ❌ No | Retry with same provider |
| `RATE_LIMITED` | ❌ No | Temporary throttling |

## 📈 Performance Optimization

### Caching Strategy
- Account balance caching (5 minutes)
- Statement caching (1 hour)  
- Provider health status (30 seconds)
- Configuration caching

### Connection Pooling
- HTTP connection reuse
- Keep-alive optimization
- Configurable pool sizes
- Automatic connection cleanup

### Async Processing
- Non-blocking webhook processing
- Background status polling
- Batch operations support
- Queue-based retry mechanisms

## 🔄 Database Schema

### Core Tables
- `bank_txn` - Transaction log with idempotency
- `virtual_accounts` - VA lifecycle management
- `va_collections` - Individual collection tracking
- `tax_challans` - Tax payment records
- `webhook_events` - All webhook events
- `banking_audit_logs` - Complete audit trail

### Key Indexes
- Idempotency constraints
- Provider + status lookups
- Time-based queries
- Reference number searches

## 🎯 Production Deployment

### Prerequisites
- Node.js 18+
- PostgreSQL 13+
- Redis (for caching)
- Valid HDFC/BoB API credentials

### Environment Setup

```bash
# Production environment
NODE_ENV=production
HDFC_ENVIRONMENT=PRODUCTION
HDFC_BASE_URL=https://api.hdfcbank.com

# Database with SSL
DB_SSL=true
DB_POOL_MAX=20

# Monitoring
ENABLE_METRICS=true
LOG_LEVEL=info
```

### Deployment Checklist

- [ ] Environment variables configured
- [ ] Database migrations applied
- [ ] SSL certificates installed (BoB)
- [ ] Webhook endpoints secured
- [ ] Health check endpoints exposed
- [ ] Monitoring dashboards configured
- [ ] Alert rules activated
- [ ] Backup procedures validated

## 📞 Support & Troubleshooting

### Common Issues

**Q: Payments are only using BoB, not HDFC**
```bash
# Check HDFC provider health
curl http://localhost:3000/health
# Verify HDFC configuration
grep HDFC .env
```

**Q: Fallback not working for tax challans**
```typescript
// This is expected - tax challans are BoB-only
// HDFC doesn't support tax challan operations
const challan = await bankingService.createTaxChallan({
  // Will automatically route to BoB
});
```

**Q: Duplicate transaction errors**
```typescript
// Use unique idempotency keys
const payment = await bankingService.initiatePayment({
  // ...other params
  customerRef: `PAY-${Date.now()}-${Math.random()}`
});
```

### Debug Mode

```bash
# Enable debug logging
DEBUG=banking:* npm start

# Provider-specific debug
DEBUG=banking:hdfc,banking:bob npm start
```

### Log Analysis

```sql
-- Find failed transactions
SELECT * FROM bank_txn 
WHERE status = 'FAILED' 
AND created_at > now() - INTERVAL '1 hour';

-- Fallback usage analysis
SELECT provider, decision, COUNT(*) 
FROM bank_txn 
GROUP BY provider, decision;
```

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Add comprehensive tests
4. Ensure all tests pass (`npm test`)
5. Update documentation
6. Submit pull request

### Development Setup

```bash
git clone <repository>
cd banking-system
npm install
cp .env.template .env.local
npm run test:watch
```

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- HDFC Bank for primary banking services
- Bank of Baroda for fallback and tax services
- Open source community for inspiration and tools

---

**Built with ❤️ for reliable, scalable banking operations**
