# Advanced Purchase Order System with Dual Approval Flow

## Overview

This system provides a comprehensive purchase order creation and approval workflow with advanced validation, dual approval processes, digital signatures, and complete audit trails. The system includes validation and rollback mechanisms to ensure data integrity and compliance.

## Key Features

### ✅ Advanced Purchase Order Creation
- **Comprehensive Validation**: Multi-tier validation including schema, business rules, vendor status, product availability, and financial checks
- **Business Rule Enforcement**: Configurable rules for maximum order amounts, approval thresholds, and compliance requirements
- **Real-time Calculations**: Automatic calculation of line totals, taxes, and order totals with validation
- **Rollback on Failure**: Complete transaction rollback if any validation or creation step fails

### ✅ Dual Approval Workflow
- **Multi-stage Approval**: Configurable approval stages based on order amount and business rules
- **Digital Signatures**: PKI-based digital signature support with multiple authentication methods
- **Approval Authority Validation**: Ensures approvers have proper authority and no conflicts of interest
- **Delegation Support**: Ability to delegate approvals to other authorized users
- **Escalation Management**: Automatic escalation for overdue approvals

### ✅ Comprehensive Audit Trail
- **Complete History**: Detailed audit trail of all actions, changes, and approvals
- **Compliance Tracking**: Compliance score calculation and regulatory adherence tracking
- **Digital Evidence**: Secure storage of digital signatures and approval evidence
- **Real-time Monitoring**: Live status tracking and notification system

### ✅ Validation and Business Rules
- **Schema Validation**: Data type and format validation using Joi schemas
- **Vendor Validation**: Status checks, credit limits, risk assessment, and compliance verification
- **Product Validation**: Availability, pricing, minimum/maximum quantities, and stock levels
- **Financial Validation**: Budget allocation, currency consistency, exchange rates, and tax calculations
- **Cross-field Validation**: Consistency checks across related data fields

## Architecture

### Core Components

1. **Purchase Order Creation Endpoint** (`purchaseOrdersAdvanced.ts`)
   - Handles comprehensive PO creation with validation
   - Implements business rule enforcement
   - Manages transaction rollback on failures

2. **Dual Approval Processing** (`dualApproval.ts`)
   - Processes approval workflows with digital signatures
   - Handles delegation and escalation
   - Manages approval authority validation

3. **Validation Service** (`purchaseOrderValidation.ts`)
   - Comprehensive validation engine
   - Configurable business rules
   - Real-time validation feedback

4. **Integration Service** (`purchaseOrderIntegration.ts`)
   - Main API endpoints for PO management
   - Status tracking and reporting
   - Pending approval management

### Database Schema

The system uses a comprehensive PostgreSQL schema with 15+ tables:

- `purchase_orders` - Main purchase order data
- `purchase_order_items` - Individual line items
- `approval_workflows` - Approval process management
- `approvals` - Individual approval records
- `digital_signatures` - Cryptographic signatures
- `audit_trail` - Complete action history
- `notifications` - System notifications
- `budget_allocations` - Budget tracking
- `vendor_compliance` - Compliance monitoring
- And more...

## API Endpoints

### Purchase Order Creation

```http
POST /api/purchase-orders-integration/create-advanced
```

**Request Body:**
```json
{
  "vendorId": "uuid",
  "department": "string",
  "currency": "USD",
  "priority": "medium",
  "requiredDate": "ISO date",
  "items": [
    {
      "productId": "uuid",
      "quantityOrdered": 100,
      "unitPrice": 25.50,
      "discountPercent": 5
    }
  ],
  "shippingAddress": { /* address object */ },
  "billingAddress": { /* address object */ },
  "specialInstructions": "string"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "purchaseOrderId": "uuid",
    "status": "PENDING_APPROVAL",
    "validationSummary": {
      "errors": [],
      "warnings": [],
      "metadata": { /* validation details */ }
    },
    "approvalWorkflow": {
      "workflowId": "uuid",
      "currentStage": 1,
      "approvers": [
        {
          "stage": 1,
          "approverName": "Department Manager",
          "role": "department_manager"
        }
      ]
    },
    "nextSteps": [
      "Purchase order created and pending approval",
      "Primary approver will be notified"
    ]
  }
}
```

### Approval Processing

```http
POST /api/purchase-orders-integration/:id/approve
```

**Request Body:**
```json
{
  "action": "approve", // or "reject"
  "comments": "Approved with standard terms",
  "digitalSignature": {
    "method": "password",
    "credentials": {
      "password": "secure_password"
    }
  },
  "delegateTo": "optional-user-id" // for delegation
}
```

### Status Tracking

```http
GET /api/purchase-orders-integration/:id/status
```

Returns comprehensive status including approval progress, audit trail, and notification history.

### Pending Approvals

```http
GET /api/purchase-orders-integration/pending-approvals?page=1&limit=10
```

Returns paginated list of purchase orders pending the current user's approval.

## Validation Rules

### Business Rules (Configurable)

- **Maximum Order Amount**: Default $1,000,000
- **Maximum Items Per Order**: Default 50 items
- **Secondary Approval Threshold**: Orders ≥ $10,000 require finance approval
- **Vendor Blacklist Check**: Automatic validation against suspended/blacklisted vendors
- **Duplicate Order Detection**: Prevents duplicate orders within time window
- **Budget Validation**: Real-time budget availability checking

### Validation Layers

1. **Schema Validation**
   - Required field validation
   - Data type checking
   - Format validation (UUIDs, dates, currencies)

2. **Business Rule Validation**
   - Order amount limits
   - Item count limits
   - User authorization levels
   - Approval thresholds

3. **Vendor Validation**
   - Vendor status (active/suspended/blacklisted)
   - Credit limit checking
   - Risk score assessment
   - Compliance status verification

4. **Product Validation**
   - Product availability
   - Minimum/maximum order quantities
   - Stock level validation
   - Price variance checking

5. **Financial Validation**
   - Budget allocation verification
   - Currency consistency
   - Exchange rate validation
   - Tax calculation verification

6. **Compliance Validation**
   - Regulatory requirement checks
   - Segregation of duties
   - Approval authority validation

## Digital Signature Support

### Supported Methods

1. **Password Authentication**
   - User password verification
   - Secure password hashing

2. **PIN Authentication**
   - Numeric PIN verification
   - Time-limited validity

3. **Biometric Authentication**
   - Fingerprint verification
   - Facial recognition support

4. **Token Authentication**
   - Hardware token verification
   - SMS/Email OTP support

### Signature Process

1. **Signature Request**: User initiates approval with chosen method
2. **Authentication**: System verifies credentials using selected method
3. **Key Generation**: Cryptographic key pair generated for signature
4. **Document Signing**: Purchase order data signed with private key
5. **Verification Storage**: Signature hash and metadata stored for audit
6. **Certificate Creation**: Digital certificate generated for legal compliance

## Error Handling and Rollback

### Transaction Management

- **Database Transactions**: All operations wrapped in PostgreSQL transactions
- **Rollback on Failure**: Complete rollback if any step fails
- **Atomic Operations**: Either complete success or complete failure
- **Consistent State**: Database always maintained in consistent state

### Error Categories

1. **Validation Errors**: Data validation failures
2. **Business Rule Violations**: Policy enforcement failures  
3. **System Errors**: Infrastructure or service failures
4. **Authentication Errors**: Invalid credentials or permissions
5. **Integration Errors**: External service communication failures

### Rollback Scenarios

- Purchase order validation failure
- Vendor status check failure
- Budget allocation failure
- Approval workflow creation failure
- Digital signature generation failure
- Notification delivery failure

## Audit and Compliance

### Audit Trail Features

- **Complete History**: Every action logged with timestamp and user
- **Change Tracking**: Before/after values for all modifications
- **Digital Evidence**: Cryptographic proof of approvals and signatures
- **Compliance Scoring**: Automatic compliance score calculation
- **Regulatory Reporting**: Export capabilities for audit requirements

### Compliance Features

- **SOX Compliance**: Segregation of duties and approval controls
- **GDPR Compliance**: Data privacy and retention controls  
- **Industry Standards**: Support for industry-specific requirements
- **Regulatory Reporting**: Automated compliance reporting
- **Audit Preparation**: Easy export of audit trails and evidence

## Configuration

### Environment Variables

```bash
# Database
DATABASE_URL=postgresql://user:pass@host:port/db

# Business Rules  
MAX_PO_AMOUNT=1000000
MAX_PO_ITEMS=50
REQUIRE_BUDGET_VALIDATION=true
SECONDARY_APPROVAL_THRESHOLD=10000
ALLOW_EMERGENCY_OVERRIDE=false
VENDOR_BLACKLIST_CHECK=true
DUPLICATE_ORDER_CHECK=true
INVENTORY_VALIDATION=true

# Services
NOTIFICATION_SERVICE_URL=http://notifications:3000
BUDGET_SERVICE_URL=http://budget:3000
INVENTORY_SERVICE_URL=http://inventory:3000
DIGITAL_SIGNATURE_SERVICE_URL=http://signatures:3000

# Security
JWT_SECRET=your-jwt-secret
ENCRYPTION_KEY=your-encryption-key
SIGNATURE_ALGORITHM=RS256
```

### Business Rule Configuration

Business rules can be configured through environment variables or database settings:

- Order amount limits
- Approval thresholds  
- Validation requirements
- Timeout settings
- Escalation rules

## Deployment

### Prerequisites

- Node.js 18+
- PostgreSQL 13+
- Redis 6+
- Docker (optional)

### Installation

```bash
# Clone repository
git clone <repository-url>
cd APEnt

# Install dependencies
npm install

# Setup database
psql -f infra/database/purchase-order-schema.sql

# Configure environment
cp .env.example .env
# Edit .env with your settings

# Build and start
npm run build
npm start
```

### Docker Deployment

```bash
# Build and run with Docker Compose
docker-compose up -d procurement

# Check health
curl http://localhost:3001/health
```

## Testing

### Validation Testing

```bash
# Run validation tests
npm run test:validation

# Test business rules
npm run test:business-rules

# Test approval workflow
npm run test:approval-workflow
```

### Integration Testing

```bash
# Run full integration tests
npm run test:integration

# Test rollback scenarios
npm run test:rollback

# Load testing
npm run test:load
```

### Example Test Cases

1. **Valid Purchase Order Creation**
2. **Validation Failure Handling**
3. **Dual Approval Workflow**
4. **Digital Signature Process**
5. **Transaction Rollback**
6. **Audit Trail Generation**

## Monitoring

### Health Checks

- **Service Health**: `/health` endpoint for service status
- **Database Health**: Connection and query validation
- **External Services**: Dependency health checking
- **Performance Metrics**: Response time and throughput monitoring

### Metrics and Alerting

- **Order Processing Volume**: Number of orders processed
- **Approval Latency**: Time from submission to approval
- **Error Rates**: Validation and system error frequencies
- **User Activity**: Authentication and authorization metrics

## Security

### Authentication and Authorization

- **JWT-based Authentication**: Secure token-based authentication
- **Role-based Access Control**: Granular permission system
- **Permission Validation**: Endpoint-level permission checking
- **Session Management**: Secure session handling

### Data Protection

- **Encryption at Rest**: Database field encryption for sensitive data
- **Encryption in Transit**: HTTPS/TLS for all communications
- **PII Protection**: Personal information anonymization and protection
- **Audit Logging**: Comprehensive security event logging

## Support and Maintenance

### Troubleshooting

Common issues and solutions:

1. **Validation Failures**: Check business rule configuration
2. **Approval Delays**: Verify approver permissions and notifications
3. **Database Errors**: Check connection settings and schema
4. **Performance Issues**: Review query performance and indexing

### Maintenance Tasks

- **Database Optimization**: Regular index maintenance and query optimization
- **Audit Log Archival**: Periodic archival of old audit records
- **Certificate Renewal**: Digital signature certificate management
- **Configuration Updates**: Business rule and threshold adjustments

## License

This software is proprietary to APEnt organization. All rights reserved.

## Contact

For technical support or questions:
- Email: tech-support@apent.com
- Internal Wiki: [APEnt Technical Documentation]
- Slack: #apent-procurement-support
