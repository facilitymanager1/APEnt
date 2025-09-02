# Incentive Scheme Management System

This directory contains the complete incentive scheme management system for APEnt, including JSON schema definition, TypeScript interfaces, and validation utilities.

## Overview

The incentive scheme system provides a comprehensive framework for defining, validating, and managing complex incentive programs including:

- **Referral Programs**: Multi-level cascade referrals with fraud detection
- **Sales Commissions**: Tiered and performance-based calculations  
- **Risk Management**: Self-referral detection, anomaly monitoring, and fraud prevention
- **Clawback Rules**: Automated and manual clawback mechanisms
- **Approval Workflows**: Multi-level approval processes with escalation

## Files Structure

```
├── incentive-scheme-schema.json      # JSON Schema v7 definition
├── incentive-scheme-validator.ts     # TypeScript interfaces and validation
└── README.md                        # This documentation
```

## JSON Schema (`incentive-scheme-schema.json`)

A comprehensive JSON Schema v7 document that defines the structure and validation rules for incentive schemes. Key features:

- **Comprehensive Coverage**: Covers all aspects of incentive program configuration
- **Validation Rules**: Built-in validation for data types, formats, and business logic
- **Examples**: Real-world examples for different incentive types
- **Extensible**: Easy to extend for new incentive types and features

### Key Schema Sections

1. **Basic Information**: Scheme identification, name, type, validity period
2. **Target Configuration**: Who is eligible for the incentive
3. **Criteria Definition**: Conditions that trigger incentive calculations
4. **Calculation Methods**: How incentive amounts are calculated
5. **Risk Parameters**: Fraud detection and prevention settings
6. **Clawback Rules**: Conditions and processes for incentive recovery
7. **Approval Workflows**: Multi-level approval requirements
8. **Compliance Settings**: Tax reporting and audit trail configuration

## TypeScript Interfaces (`incentive-scheme-validator.ts`)

Complete TypeScript type definitions that mirror the JSON schema, providing:

- **Type Safety**: Full type checking for incentive scheme definitions
- **IntelliSense**: IDE support with autocomplete and documentation
- **Runtime Validation**: Custom validation logic for business rules
- **Risk Scoring**: Built-in risk calculation utilities
- **Sample Generation**: Ability to generate valid sample schemes

### Core Interfaces

```typescript
// Main scheme definition
interface IncentiveSchemeDefinition {
  schemeNumber: string;
  name: string;
  type: IncentiveSchemeType;
  // ... full definition available in file
}

// Risk management
interface RiskParameters {
  selfReferralDetection: SelfReferralDetection;
  anomalyThresholds: AnomalyThresholds;
  riskScoringWeights: RiskScoringWeights;
}

// Referral configuration  
interface ReferralConfiguration {
  enabled?: boolean;
  maxReferralDepth?: number;
  selfReferralPrevention?: SelfReferralPrevention;
}
```

## Usage Examples

### 1. Basic Referral Incentive Scheme

```typescript
import { 
  IncentiveSchemeValidator,
  validateIncentiveScheme,
  generateSampleIncentiveScheme 
} from './incentive-scheme-validator';

// Create a validator instance
const validator = new IncentiveSchemeValidator();

// Generate a sample scheme
const sampleScheme = generateSampleIncentiveScheme();

// Validate a scheme
const result = validateIncentiveScheme(sampleScheme);
if (result.isValid) {
  console.log('Scheme is valid!');
} else {
  console.log('Validation errors:', result.errors);
}
```

### 2. Custom Referral Program

```json
{
  "schemeNumber": "REF2024001",
  "name": "Premium Referral Program",
  "type": "referral_bonus",
  "status": "active",
  "validFrom": "2024-01-01",
  "validTo": "2024-12-31",
  "currency": "USD",
  "target": {
    "targetType": "role",
    "targetIds": ["sales_rep", "account_manager"],
    "eligibilityCriteria": {
      "minimumTenure": 6,
      "performanceRating": 4.0
    }
  },
  "calculations": [{
    "id": "referral_cascade",
    "calculationType": "referral_cascade",
    "referralLevels": [
      { "level": 1, "percentage": 10 },
      { "level": 2, "percentage": 5 },
      { "level": 3, "percentage": 2 }
    ],
    "maxAmount": 1000
  }],
  "riskParameters": {
    "selfReferralDetection": {
      "enabled": true,
      "checkAddressMatch": true,
      "checkPhoneMatch": true,
      "checkBankMatch": true,
      "threshold": 85
    },
    "riskScoringWeights": {
      "transactionAmount": 0.3,
      "frequency": 0.3,
      "timePattern": 0.2,
      "relationshipScore": 0.2
    }
  },
  "clawbackRules": [{
    "id": "fraud_clawback",
    "triggerEvent": "fraud_detected",
    "clawbackPercentage": 100,
    "maximumAge": 180,
    "autoClawback": true
  }]
}
```

### 3. Risk Score Calculation

```typescript
import { calculateRiskScore, TransactionData } from './incentive-scheme-validator';

const transactionData: TransactionData = {
  amount: 500,
  timestamp: '2024-01-15T14:30:00Z',
  recentTransactionCount: 3,
  location: 'US',
  referrerId: 'user123'
};

const riskScore = calculateRiskScore(scheme, transactionData);
console.log(`Risk Level: ${riskScore.riskLevel}, Score: ${riskScore.overallScore}`);
```

## Incentive Types Supported

### 1. Referral Bonus
- Multi-level cascade referrals
- Self-referral prevention
- Relationship scoring
- Fraud pattern detection

### 2. Sales Commission  
- Tiered commission structures
- Performance-based calculations
- Territory and product-specific rules
- Volume-based incentives

### 3. Target Bonus
- Achievement-based rewards
- Progressive bonus structures
- Time-bound objectives
- Team and individual targets

### 4. Performance Bonus
- KPI-based calculations
- Weighted performance metrics
- Peer comparison benchmarks
- Continuous monitoring

## Risk Management Features

### Self-Referral Detection
- Address matching across multiple fields
- Phone number pattern analysis
- Bank account cross-referencing
- Device fingerprinting
- Family name similarity checking

### Anomaly Detection
- Volume spike monitoring
- Frequency pattern analysis
- Time-based anomaly detection
- Geographic risk assessment
- Behavioral pattern recognition

### Fraud Prevention
- Pattern-based rule engine
- Machine learning integration points
- Real-time risk scoring
- Velocity limits enforcement
- Suspicious activity flagging

## Clawback Management

### Automatic Triggers
- Order cancellations
- Refund processing
- Chargeback notifications
- Fraud confirmations
- Policy violations

### Manual Processes
- Quality review failures
- Compliance violations  
- Error corrections
- Audit findings
- Management decisions

### Clawback Features
- Percentage-based recovery
- Age-based limitations
- Grace period handling
- Appeal process support
- Pro-rated calculations

## Compliance & Reporting

### Tax Reporting
- Automatic tax categorization
- Withholding rate calculations
- Jurisdiction-specific rules
- 1099 form preparation
- International compliance

### Audit Trail
- Complete transaction logging
- Decision point recording
- User action tracking
- System change monitoring
- Retention policy enforcement

### Data Privacy
- PII anonymization
- Consent management
- Right to deletion
- Access request handling
- Cross-border data transfer

## Approval Workflows

### Multi-Level Approval
- Amount-based thresholds
- Risk score triggers
- Anomaly detection flags
- Management escalation
- Consensus requirements

### Approval Features
- Parallel approver support
- Time-based escalation
- Automatic approval conditions
- Override capabilities
- Notification systems

## Integration Points

### Database Integration
- Aligns with existing `incentive_schemes` table
- JSONB configuration storage
- Relational data consistency
- Migration path support

### API Integration
- RESTful endpoint compatibility
- Webhook notification support
- Real-time validation
- Batch processing capabilities

### Service Integration
- Authentication service integration
- Notification service compatibility  
- Payment processing alignment
- Audit service connectivity

## Performance Considerations

### Validation Performance
- Optimized validation logic
- Minimal external dependencies
- Caching support
- Batch validation capabilities

### Risk Scoring Performance
- Lightweight calculation engine
- Configurable complexity levels
- Caching of intermediate results
- Parallel processing support

## Testing

### Schema Validation Testing
```typescript
// Test valid schemes
const validScheme = generateSampleIncentiveScheme();
const result = validateIncentiveScheme(validScheme);
expect(result.isValid).toBe(true);

// Test invalid schemes
const invalidScheme = { name: 'Test' }; // Missing required fields
const invalidResult = validateIncentiveScheme(invalidScheme);
expect(invalidResult.isValid).toBe(false);
expect(invalidResult.errors.length).toBeGreaterThan(0);
```

### Risk Scoring Testing
```typescript
// Test risk calculation
const highRiskTransaction: TransactionData = {
  amount: 10000,
  timestamp: '2024-01-15T02:30:00Z', // Late night
  recentTransactionCount: 15
};

const risk = calculateRiskScore(scheme, highRiskTransaction);
expect(risk.riskLevel).toBe('high');
expect(risk.overallScore).toBeGreaterThan(70);
```

## Migration Guide

### From Existing Systems
1. Export current incentive configurations
2. Map to new schema structure
3. Validate all configurations
4. Test in staging environment
5. Perform phased migration

### Database Migration
```sql
-- Update existing schemes to use new JSON structure
UPDATE incentive_schemes 
SET configuration = jsonb_build_object(
  'schemeNumber', scheme_number,
  'name', name,
  'type', scheme_type,
  -- ... map other fields
)
WHERE configuration IS NULL;
```

## Best Practices

### Schema Design
- Always validate schemes before activation
- Use meaningful scheme numbers and names
- Set appropriate risk thresholds for your business
- Regular review and update of fraud patterns

### Risk Management
- Monitor risk score distributions
- Adjust weights based on historical data
- Regular review of false positives
- Keep fraud patterns updated

### Performance Optimization
- Cache validation results for repeated schemes
- Use appropriate database indexes
- Monitor risk calculation performance
- Implement result caching for complex calculations

## Support and Maintenance

### Regular Updates
- Fraud pattern database updates
- Risk weight calibration
- Compliance rule adjustments
- Performance optimization

### Monitoring
- Validation error tracking
- Risk score distribution analysis
- Performance metrics monitoring
- Fraud detection effectiveness

### Documentation
- Keep examples up to date
- Document business logic changes
- Maintain integration guides
- Update migration procedures

This comprehensive system provides enterprise-grade incentive management with advanced fraud detection, flexible configuration, and robust compliance features.
