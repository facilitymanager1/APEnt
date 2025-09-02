import {
  createIncentiveSchemeValidator,
  validateIncentiveScheme,
  generateSampleIncentiveScheme,
  calculateRiskScore,
  IncentiveSchemeDefinition,
  TransactionData
} from './incentive-scheme-validator';

/**
 * Incentive Scheme Management System Demo
 * 
 * This file demonstrates the key features of the incentive scheme system:
 * 1. Schema validation
 * 2. Risk score calculation  
 * 3. Custom scheme creation
 * 4. Error handling and warnings
 */

// =====================================================
// DEMO 1: Basic Validation
// =====================================================

console.log('='.repeat(60));
console.log('DEMO 1: Basic Scheme Validation');
console.log('='.repeat(60));

// Generate a sample valid scheme
const sampleScheme = generateSampleIncentiveScheme();
console.log('Generated sample scheme:', sampleScheme.name);
console.log('Scheme Number:', sampleScheme.schemeNumber);
console.log('Type:', sampleScheme.type);
console.log('Currency:', sampleScheme.currency);

// Validate the sample scheme
const validationResult = validateIncentiveScheme(sampleScheme);
console.log('\nValidation Result:');
console.log('- Is Valid:', validationResult.isValid);
console.log('- Errors:', validationResult.errors.length);
console.log('- Warnings:', validationResult.warnings.length);

if (validationResult.warnings.length > 0) {
  console.log('\nWarnings:');
  validationResult.warnings.forEach((warning, index) => {
    console.log(`  ${index + 1}. ${warning.field}: ${warning.message}`);
  });
}

// =====================================================
// DEMO 2: Invalid Scheme Validation
// =====================================================

console.log('\n' + '='.repeat(60));
console.log('DEMO 2: Invalid Scheme Validation');
console.log('='.repeat(60));

// Create an invalid scheme (missing required fields)
const invalidScheme = {
  name: 'Incomplete Scheme',
  type: 'referral_bonus'
  // Missing many required fields
};

const invalidResult = validateIncentiveScheme(invalidScheme);
console.log('Invalid scheme validation:');
console.log('- Is Valid:', invalidResult.isValid);
console.log('- Error Count:', invalidResult.errors.length);

console.log('\nFirst 5 Errors:');
invalidResult.errors.slice(0, 5).forEach((error, index) => {
  console.log(`  ${index + 1}. ${error.instancePath || 'root'}: ${error.message}`);
});

// =====================================================
// DEMO 3: Risk Score Calculation
// =====================================================

console.log('\n' + '='.repeat(60));
console.log('DEMO 3: Risk Score Calculation');
console.log('='.repeat(60));

// Low risk transaction
const lowRiskTransaction: TransactionData = {
  amount: 100,
  timestamp: '2024-01-15T14:30:00Z', // Normal business hours
  recentTransactionCount: 1,
  location: 'US'
};

const lowRiskScore = calculateRiskScore(sampleScheme, lowRiskTransaction);
console.log('Low Risk Transaction:');
console.log('- Overall Score:', lowRiskScore.overallScore);
console.log('- Risk Level:', lowRiskScore.riskLevel);
console.log('- Risk Factors:', lowRiskScore.factors.length);

// High risk transaction
const highRiskTransaction: TransactionData = {
  amount: 5000,
  timestamp: '2024-01-15T02:30:00Z', // Late night
  recentTransactionCount: 10,
  location: 'US'
};

const highRiskScore = calculateRiskScore(sampleScheme, highRiskTransaction);
console.log('\nHigh Risk Transaction:');
console.log('- Overall Score:', highRiskScore.overallScore);
console.log('- Risk Level:', highRiskScore.riskLevel);
console.log('- Risk Factors:');
highRiskScore.factors.forEach((factor, index) => {
  console.log(`  ${index + 1}. ${factor.name}: ${factor.score} (weight: ${factor.weight})`);
});

// =====================================================
// DEMO 4: Custom Referral Scheme
// =====================================================

console.log('\n' + '='.repeat(60));
console.log('DEMO 4: Custom Referral Scheme');
console.log('='.repeat(60));

const customReferralScheme: IncentiveSchemeDefinition = {
  schemeNumber: 'REF2024001',
  name: 'Premium Customer Referral Program',
  description: 'High-value referral program with advanced fraud detection',
  type: 'referral_bonus',
  status: 'active',
  validFrom: '2024-01-01',
  validTo: '2024-12-31',
  currency: 'USD',
  target: {
    targetType: 'role',
    targetIds: ['premium_customer', 'vip_customer'],
    eligibilityCriteria: {
      minimumTenure: 12,
      performanceRating: 4.5,
      customCriteria: {
        lifetimeValue: { min: 10000 },
        loyaltyTier: 'gold'
      }
    }
  },
  criteria: [
    {
      id: 'new_premium_customer',
      type: 'customer_type',
      operator: 'equals',
      value: 'new',
      weight: 0.6,
      description: 'Customer must be new to the platform'
    },
    {
      id: 'minimum_order_value',
      type: 'order_value',
      operator: 'greater_than',
      value: 500,
      weight: 0.4,
      description: 'First order must exceed $500'
    }
  ],
  calculations: [
    {
      id: 'referral_cascade',
      calculationType: 'referral_cascade',
      referralLevels: [
        { level: 1, percentage: 15 },
        { level: 2, percentage: 8 },
        { level: 3, percentage: 4 }
      ],
      maxAmount: 2000,
      minAmount: 50,
      roundingRule: 'nearest'
    }
  ],
  limits: {
    maxPerEmployee: 5000,
    maxPerPeriod: 20000,
    periodType: 'monthly',
    velocityLimits: {
      maxTransactionsPerDay: 3,
      maxTransactionsPerHour: 1,
      cooldownPeriodMinutes: 120
    },
    overridableByManager: true
  },
  approvalRules: [
    {
      id: 'high_value_approval',
      triggerCondition: 'amount_threshold',
      threshold: 1000,
      approverLevel: 2,
      approverRole: 'senior_manager',
      isRequired: true,
      escalationDays: 3
    },
    {
      id: 'risk_approval',
      triggerCondition: 'risk_score_high',
      threshold: 75,
      approverLevel: 3,
      approverRole: 'risk_manager',
      isRequired: true,
      escalationDays: 1
    }
  ],
  riskParameters: {
    selfReferralDetection: {
      enabled: true,
      checkAddressMatch: true,
      checkPhoneMatch: true,
      checkBankMatch: true,
      checkDeviceMatch: true,
      familyNameMatching: true,
      suspiciousPatternDetection: true,
      threshold: 90,
      gracePeriod: 7
    },
    anomalyThresholds: {
      unusualVolumeMultiplier: 2.5,
      frequencyThreshold: 5,
      valueThreshold: 1000,
      patternDeviationThreshold: 0.8
    },
    fraudPatterns: [
      {
        id: 'rapid_succession',
        name: 'Rapid Succession Referrals',
        description: 'Multiple referrals within short time window',
        pattern: 'referrals_per_hour > 2',
        patternType: 'sql',
        weight: 80,
        isActive: true,
        severity: 'high'
      },
      {
        id: 'circular_referrals',
        name: 'Circular Referral Pattern',
        description: 'Users referring each other in cycles',
        pattern: 'circular_pattern_detected = true',
        patternType: 'ml_model',
        weight: 95,
        isActive: true,
        severity: 'critical'
      }
    ],
    monitoringPeriod: 14,
    riskScoringWeights: {
      transactionAmount: 0.25,
      frequency: 0.30,
      timePattern: 0.15,
      geolocation: 0.10,
      relationshipScore: 0.20
    },
    riskThresholds: {
      lowRisk: 30,
      mediumRisk: 60,
      highRisk: 80
    }
  },
  payoutSchedule: {
    frequency: 'monthly',
    dayOfMonth: 1,
    cutoffDays: 3,
    minimumAmount: 100,
    batchProcessing: true,
    approvalRequired: true,
    processingDelay: 5
  },
  clawbackRules: [
    {
      id: 'fraud_clawback',
      triggerEvent: 'fraud_detected',
      clawbackPercentage: 100,
      maximumAge: 365,
      autoClawback: true,
      approvalRequired: false,
      notificationRequired: true
    },
    {
      id: 'refund_clawback',
      triggerEvent: 'refund_issued',
      clawbackPercentage: 100,
      maximumAge: 90,
      autoClawback: false,
      approvalRequired: true,
      gracePeriod: 14,
      appealPeriod: 30,
      proRatedClawback: true
    },
    {
      id: 'chargeback_clawback',
      triggerEvent: 'chargeback_received',
      clawbackPercentage: 100,
      maximumAge: 180,
      autoClawback: true,
      approvalRequired: false,
      notificationRequired: true
    }
  ],
  referralConfiguration: {
    enabled: true,
    maxReferralDepth: 3,
    referralCodeRequired: true,
    referralCodeFormat: 'PREM-{userId}-{timestamp}',
    selfReferralPrevention: {
      blockSameEmail: true,
      blockSamePhone: true,
      blockSameAddress: true,
      blockSameDevice: true,
      blockSamePaymentMethod: true
    },
    referralTracking: {
      trackingCookieDays: 30,
      attributionWindow: 7,
      requireFirstPurchase: true
    }
  },
  complianceSettings: {
    taxReporting: {
      enabled: true,
      taxCategory: 'referral_income',
      withholdingRate: 24
    },
    auditTrail: {
      detailedLogging: true,
      retentionPeriod: 2555 // 7 years
    },
    dataPrivacy: {
      anonymizeAfterDays: 2555,
      consentRequired: true
    }
  },
  notificationSettings: {
    recipientEmails: ['risk@company.com', 'compliance@company.com'],
    notificationEvents: [
      'high_risk_detected',
      'fraud_suspected',
      'budget_threshold_reached',
      'anomaly_detected',
      'clawback_triggered'
    ],
    webhookEndpoints: [
      {
        url: 'https://api.company.com/webhooks/incentive-events',
        events: ['fraud_suspected', 'clawback_triggered'],
        secret: 'webhook_secret_key'
      }
    ]
  },
  tags: ['premium', 'referral', 'high-value', 'fraud-protected'],
  isActive: true,
  version: '2.0.0',
  metadata: {
    createdBy: 'risk_team',
    businessJustification: 'High-value customer acquisition with advanced fraud prevention',
    reviewDate: '2024-06-01',
    stakeholders: ['marketing', 'risk', 'compliance', 'finance']
  }
};

// Validate the custom scheme
const customValidation = validateIncentiveScheme(customReferralScheme);
console.log('Custom Referral Scheme Validation:');
console.log('- Is Valid:', customValidation.isValid);
console.log('- Errors:', customValidation.errors.length);
console.log('- Warnings:', customValidation.warnings.length);

if (customValidation.warnings.length > 0) {
  console.log('\nWarnings for Custom Scheme:');
  customValidation.warnings.forEach((warning, index) => {
    console.log(`  ${index + 1}. ${warning.field}: ${warning.message} (${warning.severity})`);
  });
}

// Test risk calculation with the custom scheme
const testTransaction: TransactionData = {
  amount: 800,
  timestamp: '2024-01-15T16:45:00Z',
  recentTransactionCount: 2,
  location: 'US',
  referrerId: 'premium_user_123'
};

const customRiskScore = calculateRiskScore(customReferralScheme, testTransaction);
console.log('\nRisk Score for Custom Scheme:');
console.log('- Overall Score:', customRiskScore.overallScore);
console.log('- Risk Level:', customRiskScore.riskLevel);
console.log('- Detailed Factors:');
customRiskScore.factors.forEach(factor => {
  console.log(`  • ${factor.name}: ${factor.score}/100 (weight: ${factor.weight})`);
  console.log(`    Evidence:`, JSON.stringify(factor.evidence, null, 2));
});

// =====================================================
// DEMO 5: Error Scenarios and Edge Cases
// =====================================================

console.log('\n' + '='.repeat(60));
console.log('DEMO 5: Error Scenarios and Edge Cases');
console.log('='.repeat(60));

// Test scheme with inconsistent data
const problematicScheme = {
  ...sampleScheme,
  validFrom: '2024-01-01',
  validTo: '2023-12-31', // End date before start date
  limits: {
    maxPerTransaction: 1000,
    maxPerPeriod: 500, // Inconsistent limits
    periodType: 'monthly'
  },
  riskParameters: {
    ...sampleScheme.riskParameters,
    riskScoringWeights: {
      transactionAmount: 0.6,
      frequency: 0.6, // Total > 1.0
      timePattern: 0.2
    }
  }
};

const problematicResult = validateIncentiveScheme(problematicScheme);
console.log('Problematic Scheme Validation:');
console.log('- Is Valid:', problematicResult.isValid);
console.log('- Warnings Count:', problematicResult.warnings.length);

console.log('\nDetected Issues:');
problematicResult.warnings.forEach((warning, index) => {
  console.log(`  ${index + 1}. ${warning.field}: ${warning.message} (${warning.severity})`);
});

// =====================================================
// SUMMARY
// =====================================================

console.log('\n' + '='.repeat(60));
console.log('DEMO SUMMARY');
console.log('='.repeat(60));

console.log('✅ Successfully demonstrated:');
console.log('  • Basic scheme validation with samples');
console.log('  • Error detection for invalid schemes');
console.log('  • Risk score calculation for different scenarios');
console.log('  • Complex referral scheme with advanced features');
console.log('  • Business rule validation and warnings');
console.log('  • Edge case handling and error scenarios');

console.log('\n📊 Key Features Validated:');
console.log('  • Multi-level referral cascades');
console.log('  • Advanced fraud detection parameters');  
console.log('  • Flexible clawback rules');
console.log('  • Comprehensive approval workflows');
console.log('  • Risk-based scoring with configurable weights');
console.log('  • Compliance and tax reporting settings');

console.log('\n🔒 Security Features:');
console.log('  • Self-referral prevention with multiple checks');
console.log('  • Anomaly detection thresholds');
console.log('  • Fraud pattern recognition');
console.log('  • Velocity limits and cooldown periods');
console.log('  • Multi-level approval requirements');

console.log('\n🎯 Business Benefits:');
console.log('  • Flexible incentive program configuration');
console.log('  • Automated fraud prevention');
console.log('  • Compliance-ready audit trails');
console.log('  • Scalable risk management');
console.log('  • Integration-ready design');

export {
  sampleScheme,
  customReferralScheme,
  validationResult,
  customValidation
};
