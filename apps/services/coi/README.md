# COI Management Service

A comprehensive Conflict of Interest (COI) management system for enterprise compliance. This service provides declaration submission, multi-step approval workflows, automated conflict detection, and access control based on disclosed relationships.

## 🎯 Features

### Core Functionality
- **Declaration Management**: Submit and manage conflict of interest declarations
- **Approval Workflows**: Multi-step approval process with committee review
- **Conflict Detection**: Real-time monitoring and pattern analysis
- **Automated Blocking**: Block operations based on undisclosed conflicts
- **Compliance Dashboard**: Analytics and reporting for compliance oversight
- **Audit Integration**: Full audit trail for all COI activities

### Advanced Capabilities
- **Risk Assessment**: Automated risk scoring for declarations
- **Watchlist Management**: Monitor specific entities and relationships  
- **Rule Engine**: Configurable blocking rules with condition evaluation
- **Override Management**: Controlled override process for exceptional cases
- **Pattern Analysis**: ML-based detection of conflict patterns
- **Compliance Reporting**: Comprehensive analytics and trending

## 🚀 Quick Start

### Installation

```bash
# Install dependencies
npm install

# Build the service
npm run build

# Start the service
npm start
```

### Development

```bash
# Start in development mode with hot reload
npm run dev

# Run tests
npm test

# Run demo
npm run demo

# Quick demo
npm run demo:quick
```

### Docker

```bash
# Build Docker image
docker build -t coi-service .

# Run container
docker run -p 3002:3002 coi-service
```

## 📚 API Documentation

### Base URL
```
http://localhost:3002/api/coi
```

### Key Endpoints

#### Declaration Management
```http
POST /api/coi/declarations                    # Create declaration
GET /api/coi/declarations/:id                 # Get declaration
PUT /api/coi/declarations/:id                 # Update declaration
POST /api/coi/declarations/:id/submit         # Submit for approval
GET /api/coi/users/:userId/declarations       # Get user declarations
POST /api/coi/declarations/query              # Query declarations
```

#### Approval Workflows
```http
POST /api/coi/approvals/:workflowId/process   # Process approval
GET /api/coi/users/:userId/pending-approvals  # Get pending approvals
GET /api/coi/declarations/:id/workflow        # Get workflow status
```

#### Conflict Detection
```http
POST /api/coi/monitoring/:userId/initialize   # Initialize monitoring
POST /api/coi/users/:userId/scan-conflicts    # Scan for conflicts
POST /api/coi/analyze-transaction             # Analyze transaction
GET /api/coi/users/:userId/potential-conflicts # Get conflicts
POST /api/coi/conflicts/:id/investigate       # Investigate conflict
POST /api/coi/conflicts/:id/resolve           # Resolve conflict
```

#### Access Control
```http
POST /api/coi/evaluate-operation              # Evaluate operation
POST /api/coi/check-undisclosed-conflicts     # Check conflicts
POST /api/coi/blocking-rules                  # Create blocking rule
GET /api/coi/users/:userId/active-blocks      # Get active blocks
POST /api/coi/blocks/:id/override             # Override block
```

#### Analytics
```http
GET /api/coi/statistics                       # System statistics
GET /api/coi/users/:userId/dashboard          # User dashboard
```

## 🔧 Configuration

### Environment Variables

```bash
# Server Configuration
PORT=3002
NODE_ENV=production
LOG_LEVEL=info

# Security
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001

# Database (if using external database)
DATABASE_URL=postgresql://user:pass@localhost:5432/coi_db

# External Services
AUDIT_SERVICE_URL=http://localhost:3001/api/audit
USER_SERVICE_URL=http://localhost:3000/api/users
```

### Service Configuration

```typescript
// config/coi.config.ts
export const coiConfig = {
  declarations: {
    requireApprovalForHighRisk: true,
    autoApprovalThreshold: 10000,
    reminderIntervalDays: 90
  },
  detection: {
    scanIntervalHours: 24,
    confidenceThreshold: 0.75,
    watchlistEnabled: true
  },
  blocking: {
    enforceBlocking: true,
    allowOverrides: true,
    notifyCompliance: true
  }
};
```

## 💾 Data Models

### COI Declaration
```typescript
interface COIDeclaration {
  id: string;
  userId: string;
  declarationType: DeclarationType;
  entityName: string;
  entityType: EntityType;
  description: string;
  riskLevel: RiskLevel;
  status: DeclarationStatus;
  financialInterest?: FinancialInterest;
  relationship?: Relationship;
  boardPosition?: BoardPosition;
  estimatedValue?: number;
  potentialImpact: string;
  mitigationMeasures: string;
  // ... additional fields
}
```

### Approval Workflow
```typescript
interface COIApprovalWorkflow {
  id: string;
  declarationId: string;
  type: WorkflowType;
  status: WorkflowStatus;
  steps: ApprovalStep[];
  requester: string;
  createdDate: Date;
  // ... additional fields
}
```

### Potential Conflict
```typescript
interface PotentialConflict {
  id: string;
  userId: string;
  entityName: string;
  conflictType: ConflictType;
  description: string;
  riskLevel: RiskLevel;
  confidence: number;
  status: ConflictStatus;
  evidence: ConflictEvidence[];
  // ... additional fields
}
```

## 🎭 Demo Usage

### Complete System Demo

```bash
# Run comprehensive demonstration
npm run demo
```

This will demonstrate:
- Declaration submission with risk assessment
- Multi-step approval workflows
- Real-time conflict detection
- Transaction analysis with blocking
- Dashboard analytics and reporting

### Quick Demo

```bash
# Run basic functionality test
npm run demo:quick
```

### Programmatic Usage

```typescript
import { COIService, DeclarationType, EntityType } from '@apent/coi-service';

const coiService = new COIService();

// Create a declaration
const declaration = await coiService.createDeclaration(
  'user-123', 
  'manager',
  {
    declarationType: DeclarationType.FINANCIAL_INTEREST,
    entityName: 'Vendor Corp',
    entityType: EntityType.VENDOR,
    description: 'I own shares in this vendor company',
    estimatedValue: 50000
  }
);

// Submit for approval
const result = await coiService.submitDeclaration(declaration.id, 'user-123');

// Analyze transaction
const analysis = await coiService.analyzeTransaction('user-123', {
  entityName: 'Vendor Corp',
  amount: 25000,
  type: 'PURCHASE_ORDER',
  date: new Date()
});
```

## 🛡️ Security Features

- **Input Validation**: Joi schema validation for all endpoints
- **Rate Limiting**: Protection against abuse and DoS attacks  
- **CORS Protection**: Configurable cross-origin resource sharing
- **Request Logging**: Comprehensive audit trail of all requests
- **Error Handling**: Secure error responses without sensitive data exposure
- **Authentication Ready**: Headers for user ID and role integration

## 📊 Monitoring & Analytics

### Key Metrics Tracked
- Declaration submission rates
- Approval workflow performance
- Conflict detection accuracy
- Blocking rule effectiveness
- Compliance rates by department
- Risk level distributions
- Monthly trends and patterns

### Dashboard Components
- System-wide statistics
- User compliance status
- Pending approval queues
- Conflict investigation status
- Risk level breakdowns
- Monthly trend analysis

## 🧪 Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run test:coverage

# Run integration tests
npm run test:integration
```

## 📁 Project Structure

```
src/
├── app.ts                    # Express application setup
├── index.ts                  # Main entry point
├── types/                    # TypeScript type definitions
│   └── coi.ts               # COI domain types
├── services/                 # Business logic services
│   ├── coiService.ts        # Main orchestration service
│   ├── coiDeclarationService.ts
│   ├── coiApprovalService.ts
│   ├── coiDetectionService.ts
│   └── coiBlockingService.ts
├── routes/                   # Express route handlers
│   └── coiRoutes.ts
├── demo/                     # Demonstration scripts
│   └── coiSystemDemo.ts
├── middleware/               # Custom middleware
├── utils/                    # Utility functions
└── tests/                    # Test suites
```

## 🤝 Integration

### With Other Services

```typescript
// Integrate with audit service
import { AuditService } from '@apent/audit-service';

const auditService = new AuditService();
await auditService.logCOIEvent({
  action: 'DECLARATION_SUBMITTED',
  userId: 'user-123',
  details: { declarationId: declaration.id }
});
```

### Event Handling

```typescript
// Subscribe to COI events
coiService.on('declarationSubmitted', (declaration) => {
  // Handle submission event
});

coiService.on('conflictDetected', (conflict) => {
  // Handle conflict detection
});
```

## 📝 License

This project is part of the APEnt Enterprise System.

## 👥 Support

For support and questions:
- Create an issue in the repository
- Contact the development team
- Review the API documentation at `/docs`

---

**COI Management Service** - Ensuring transparency and compliance in enterprise operations.
