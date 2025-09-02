// Built-in JSON schema validation utilities
import * as incentiveSchemaJson from './incentive-scheme-schema.json';

// =====================================================
// INCENTIVE SCHEME TYPES
// =====================================================

export interface IncentiveSchemeDefinition {
  schemeNumber: string;
  name: string;
  description?: string;
  type: IncentiveSchemeType;
  status: IncentiveSchemeStatus;
  validFrom: string; // ISO date string
  validTo?: string | null; // ISO date string
  currency: string; // ISO 4217 currency code
  target: IncentiveTarget;
  criteria: IncentiveCriteria[];
  calculations: IncentiveCalculation[];
  limits: IncentiveLimits;
  approvalRules?: IncentiveApprovalRule[];
  riskParameters: RiskParameters;
  payoutSchedule: PayoutSchedule;
  clawbackRules?: ClawbackRule[];
  referralConfiguration?: ReferralConfiguration;
  complianceSettings?: ComplianceSettings;
  notificationSettings?: NotificationSettings;
  tags?: string[];
  isActive: boolean;
  metadata?: Record<string, any>;
  version?: string;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export type IncentiveSchemeType = 
  | 'sales_commission'
  | 'referral_bonus'
  | 'target_bonus'
  | 'profit_sharing'
  | 'performance_bonus'
  | 'retention_bonus'
  | 'acquisition_bonus';

export type IncentiveSchemeStatus = 
  | 'draft'
  | 'active'
  | 'paused'
  | 'expired'
  | 'terminated';

export interface IncentiveTarget {
  targetType: 'individual' | 'team' | 'department' | 'role' | 'geography' | 'all';
  targetIds?: string[];
  eligibilityCriteria?: EligibilityCriteria;
  exclusions?: string[];
}

export interface EligibilityCriteria {
  minimumTenure?: number; // months
  performanceRating?: number; // 0-5 scale
  roleGrades?: string[];
  departments?: string[];
  geographies?: string[];
  customCriteria?: Record<string, any>;
}

export interface IncentiveCriteria {
  id: string;
  type: IncentiveCriteriaType;
  operator: CriteriaOperator;
  value: any;
  weight?: number; // 0-1
  logicalOperator?: 'AND' | 'OR';
  description?: string;
}

export type IncentiveCriteriaType = 
  | 'order_value'
  | 'order_count'
  | 'product_category'
  | 'customer_type'
  | 'time_period'
  | 'referral_source'
  | 'customer_lifetime_value'
  | 'conversion_rate'
  | 'custom';

export type CriteriaOperator = 
  | 'equals'
  | 'greater_than'
  | 'less_than'
  | 'between'
  | 'in'
  | 'not_in'
  | 'contains';

export interface IncentiveCalculation {
  id: string;
  calculationType: CalculationType;
  value?: number;
  formula?: string;
  tiers?: IncentiveTier[];
  pointsMultiplier?: number;
  maxAmount?: number;
  minAmount?: number;
  roundingRule?: 'up' | 'down' | 'nearest';
  currency?: string;
  referralLevels?: ReferralLevel[];
}

export type CalculationType = 
  | 'percentage'
  | 'fixed_amount'
  | 'tiered'
  | 'formula'
  | 'points'
  | 'referral_cascade';

export interface IncentiveTier {
  from: number;
  to?: number | null;
  rate: number;
  type: 'percentage' | 'fixed_amount';
  description?: string;
}

export interface ReferralLevel {
  level: number; // 1-10
  percentage: number; // 0-100
  maxDepth?: number;
}

export interface IncentiveLimits {
  maxPerTransaction?: number;
  maxPerPeriod?: number;
  periodType?: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  maxPerEmployee?: number;
  budgetLimit?: number;
  overridableByManager?: boolean;
  velocityLimits?: VelocityLimits;
}

export interface VelocityLimits {
  maxTransactionsPerHour?: number;
  maxTransactionsPerDay?: number;
  cooldownPeriodMinutes?: number;
}

export interface IncentiveApprovalRule {
  id: string;
  triggerCondition: ApprovalTriggerCondition;
  threshold?: number;
  approverLevel: number; // 1-5
  approverRole?: string;
  approverId?: string;
  autoApprove?: boolean;
  escalationDays?: number;
  isRequired: boolean;
  concurrentApprovers?: number;
}

export type ApprovalTriggerCondition = 
  | 'amount_threshold'
  | 'anomaly_detected'
  | 'risk_score_high'
  | 'risk_score_critical'
  | 'fraud_pattern_detected'
  | 'velocity_exceeded'
  | 'always';

export interface RiskParameters {
  selfReferralDetection: SelfReferralDetection;
  anomalyThresholds: AnomalyThresholds;
  fraudPatterns?: FraudPattern[];
  monitoringPeriod: number; // days
  riskScoringWeights: RiskScoringWeights;
  riskThresholds?: RiskThresholds;
}

export interface SelfReferralDetection {
  enabled: boolean;
  checkAddressMatch?: boolean;
  checkPhoneMatch?: boolean;
  checkBankMatch?: boolean;
  checkDeviceMatch?: boolean;
  familyNameMatching?: boolean;
  suspiciousPatternDetection?: boolean;
  threshold: number; // 0-100
  gracePeriod?: number;
}

export interface AnomalyThresholds {
  unusualVolumeMultiplier: number;
  frequencyThreshold: number;
  valueThreshold?: number;
  patternDeviationThreshold?: number;
  timingAnomalyWindow?: number;
}

export interface FraudPattern {
  id: string;
  name: string;
  description?: string;
  pattern: string;
  patternType?: 'regex' | 'sql' | 'javascript' | 'ml_model';
  weight: number; // 0-100
  isActive: boolean;
  severity?: 'low' | 'medium' | 'high' | 'critical';
}

export interface RiskScoringWeights {
  transactionAmount: number; // 0-1
  frequency: number; // 0-1
  timePattern: number; // 0-1
  geolocation?: number; // 0-1
  deviceFingerprint?: number; // 0-1
  relationshipScore?: number; // 0-1
  historicalBehavior?: number; // 0-1
}

export interface RiskThresholds {
  lowRisk?: number; // 0-100
  mediumRisk?: number; // 0-100
  highRisk?: number; // 0-100
}

export interface PayoutSchedule {
  frequency: PayoutFrequency;
  dayOfWeek?: number; // 0-6
  dayOfMonth?: number; // 1-31
  cutoffDays?: number;
  minimumAmount?: number;
  batchProcessing: boolean;
  approvalRequired: boolean;
  processingDelay?: number;
}

export type PayoutFrequency = 
  | 'immediate'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'on_achievement';

export interface ClawbackRule {
  id: string;
  triggerEvent: ClawbackTriggerEvent;
  clawbackPercentage: number; // 0-100
  maximumAge: number; // days
  autoClawback?: boolean;
  approvalRequired?: boolean;
  gracePeriod?: number; // days
  notificationRequired?: boolean;
  appealPeriod?: number; // days
  proRatedClawback?: boolean;
}

export type ClawbackTriggerEvent = 
  | 'order_cancellation'
  | 'refund_issued'
  | 'chargeback_received'
  | 'fraud_detected'
  | 'error_correction'
  | 'customer_termination'
  | 'policy_violation'
  | 'quality_issue';

export interface ReferralConfiguration {
  enabled?: boolean;
  maxReferralDepth?: number; // 1-10
  referralCodeRequired?: boolean;
  referralCodeFormat?: string;
  selfReferralPrevention?: SelfReferralPrevention;
  referralTracking?: ReferralTracking;
}

export interface SelfReferralPrevention {
  blockSameEmail?: boolean;
  blockSamePhone?: boolean;
  blockSameAddress?: boolean;
  blockSameDevice?: boolean;
  blockSamePaymentMethod?: boolean;
}

export interface ReferralTracking {
  trackingCookieDays?: number;
  attributionWindow?: number;
  requireFirstPurchase?: boolean;
}

export interface ComplianceSettings {
  taxReporting?: TaxReporting;
  auditTrail?: AuditTrail;
  dataPrivacy?: DataPrivacy;
}

export interface TaxReporting {
  enabled?: boolean;
  taxCategory?: string;
  withholdingRate?: number; // 0-100
}

export interface AuditTrail {
  detailedLogging?: boolean;
  retentionPeriod?: number; // days
}

export interface DataPrivacy {
  anonymizeAfterDays?: number;
  consentRequired?: boolean;
}

export interface NotificationSettings {
  recipientEmails?: string[];
  notificationEvents?: NotificationEvent[];
  webhookEndpoints?: WebhookEndpoint[];
}

export type NotificationEvent = 
  | 'scheme_activated'
  | 'scheme_deactivated'
  | 'high_risk_detected'
  | 'fraud_suspected'
  | 'budget_threshold_reached'
  | 'anomaly_detected'
  | 'clawback_triggered';

export interface WebhookEndpoint {
  url?: string;
  events?: string[];
  secret?: string;
}

// =====================================================
// VALIDATION UTILITIES
// =====================================================

class IncentiveSchemeValidator {
  private schema: any;

  constructor() {
    this.schema = incentiveSchemaJson;
  }

  /**
   * Validate an incentive scheme definition using custom validation logic
   */
  validate(scheme: any): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    try {
      // Basic required field validation
      this.validateRequiredFields(scheme, errors);
      
      // Type validation
      this.validateTypes(scheme, errors);
      
      // Business logic validation
      this.validateBusinessLogic(scheme, warnings);
      
      // Format validation
      this.validateFormats(scheme, errors);
      
      return {
        isValid: errors.length === 0,
        errors,
        warnings
      };
    } catch (error) {
      return {
        isValid: false,
        errors: [{
          instancePath: '',
          message: `Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`
        }],
        warnings: []
      };
    }
  }

  private validateRequiredFields(scheme: any, errors: ValidationError[]): void {
    const required = [
      'schemeNumber', 'name', 'type', 'status', 'validFrom', 'currency',
      'target', 'criteria', 'calculations', 'limits', 'riskParameters', 
      'payoutSchedule', 'isActive'
    ];

    for (const field of required) {
      if (scheme[field] === undefined || scheme[field] === null) {
        errors.push({
          instancePath: `/${field}`,
          message: `Missing required property: ${field}`
        });
      }
    }
  }

  private validateTypes(scheme: any, errors: ValidationError[]): void {
    // Validate string fields
    const stringFields = ['schemeNumber', 'name', 'type', 'status', 'currency'];
    for (const field of stringFields) {
      if (scheme[field] && typeof scheme[field] !== 'string') {
        errors.push({
          instancePath: `/${field}`,
          message: `Property ${field} must be a string`
        });
      }
    }

    // Validate boolean fields
    if (scheme.isActive !== undefined && typeof scheme.isActive !== 'boolean') {
      errors.push({
        instancePath: '/isActive',
        message: 'Property isActive must be a boolean'
      });
    }

    // Validate array fields
    if (scheme.criteria && !Array.isArray(scheme.criteria)) {
      errors.push({
        instancePath: '/criteria',
        message: 'Property criteria must be an array'
      });
    }

    if (scheme.calculations && !Array.isArray(scheme.calculations)) {
      errors.push({
        instancePath: '/calculations',
        message: 'Property calculations must be an array'
      });
    }
  }

  private validateBusinessLogic(scheme: IncentiveSchemeDefinition, warnings: ValidationWarning[]): void {
    // Date validation
    if (scheme.validTo) {
      const validFrom = new Date(scheme.validFrom);
      const validTo = new Date(scheme.validTo);
      
      if (validTo <= validFrom) {
        warnings.push({
          field: 'validTo',
          message: 'End date should be after start date',
          severity: 'warning'
        });
      }
    }

    // Risk scoring weights validation
    if (scheme.riskParameters?.riskScoringWeights) {
      const weights = scheme.riskParameters.riskScoringWeights;
      const totalWeight = Object.values(weights).reduce((sum, weight) => sum + (weight || 0), 0);
      
      if (Math.abs(totalWeight - 1.0) > 0.01) {
        warnings.push({
          field: 'riskParameters.riskScoringWeights',
          message: `Risk scoring weights should sum to 1.0 (current: ${totalWeight.toFixed(3)})`,
          severity: 'warning'
        });
      }
    }

    // Criteria weights validation
    if (scheme.criteria) {
      const totalCriteriaWeight = scheme.criteria
        .filter(c => c.weight !== undefined)
        .reduce((sum, c) => sum + (c.weight || 0), 0);
      
      if (totalCriteriaWeight > 1.0) {
        warnings.push({
          field: 'criteria',
          message: `Total criteria weights exceed 1.0 (current: ${totalCriteriaWeight.toFixed(3)})`,
          severity: 'warning'
        });
      }
    }

    // Referral configuration validation
    if (scheme.referralConfiguration?.enabled && scheme.calculations) {
      const hasReferralCalc = scheme.calculations.some(c => c.calculationType === 'referral_cascade');
      if (!hasReferralCalc) {
        warnings.push({
          field: 'referralConfiguration',
          message: 'Referral configuration enabled but no referral cascade calculations defined',
          severity: 'warning'
        });
      }
    }

    // Clawback rules validation
    if (scheme.clawbackRules && scheme.clawbackRules.length > 1) {
      const triggerEvents = scheme.clawbackRules.map(rule => rule.triggerEvent);
      const duplicates = triggerEvents.filter((event, index) => triggerEvents.indexOf(event) !== index);
      
      if (duplicates.length > 0) {
        warnings.push({
          field: 'clawbackRules',
          message: `Duplicate clawback trigger events: ${duplicates.join(', ')}`,
          severity: 'error'
        });
      }
    }

    // Limits consistency validation
    if (scheme.limits?.maxPerTransaction && scheme.limits?.maxPerPeriod) {
      if (scheme.limits.maxPerTransaction > scheme.limits.maxPerPeriod) {
        warnings.push({
          field: 'limits',
          message: 'Maximum per transaction exceeds maximum per period',
          severity: 'warning'
        });
      }
    }
  }

  private validateFormats(scheme: any, errors: ValidationError[]): void {
    // Date format validation
    if (scheme.validFrom && !this.isValidISODate(scheme.validFrom)) {
      errors.push({
        instancePath: '/validFrom',
        message: 'validFrom must be a valid ISO date string'
      });
    }

    if (scheme.validTo && !this.isValidISODate(scheme.validTo)) {
      errors.push({
        instancePath: '/validTo',
        message: 'validTo must be a valid ISO date string'
      });
    }

    // Currency code validation
    if (scheme.currency && !this.isValidCurrencyCode(scheme.currency)) {
      errors.push({
        instancePath: '/currency',
        message: 'currency must be a valid ISO 4217 currency code'
      });
    }
  }

  private isValidISODate(dateString: string): boolean {
    const date = new Date(dateString);
    return !isNaN(date.getTime()) && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d{3})?Z?)?$/.test(dateString);
  }

  private isValidCurrencyCode(code: string): boolean {
    const validCurrencies = [
      'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'CNY', 'SEK', 'NZD',
      'INR', 'SGD', 'HKD', 'NOK', 'MXN', 'ZAR', 'BRL', 'RUB', 'KRW', 'TRY'
    ];
    return validCurrencies.includes(code);
  }

  /**
   * Generate a sample valid scheme definition
   */
  generateSample(): IncentiveSchemeDefinition {
    return {
      schemeNumber: `SCH${new Date().getFullYear()}${Date.now().toString().slice(-6)}`,
      name: 'Sample Referral Incentive Scheme',
      description: 'A sample incentive scheme with referral and risk management features',
      type: 'referral_bonus',
      status: 'draft',
      validFrom: new Date().toISOString().split('T')[0],
      validTo: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      currency: 'USD',
      target: {
        targetType: 'all',
        eligibilityCriteria: {
          minimumTenure: 3,
          performanceRating: 3.0
        }
      },
      criteria: [
        {
          id: 'new_customer',
          type: 'customer_type',
          operator: 'equals',
          value: 'new',
          weight: 1.0,
          description: 'Customer must be new to the platform'
        }
      ],
      calculations: [
        {
          id: 'referral_bonus',
          calculationType: 'fixed_amount',
          value: 50,
          maxAmount: 500,
          minAmount: 10,
          roundingRule: 'nearest'
        }
      ],
      limits: {
        maxPerEmployee: 1000,
        periodType: 'monthly',
        velocityLimits: {
          maxTransactionsPerDay: 5,
          cooldownPeriodMinutes: 60
        }
      },
      riskParameters: {
        selfReferralDetection: {
          enabled: true,
          checkAddressMatch: true,
          checkPhoneMatch: true,
          threshold: 75
        },
        anomalyThresholds: {
          unusualVolumeMultiplier: 3,
          frequencyThreshold: 10
        },
        monitoringPeriod: 30,
        riskScoringWeights: {
          transactionAmount: 0.4,
          frequency: 0.4,
          timePattern: 0.2
        }
      },
      payoutSchedule: {
        frequency: 'monthly',
        dayOfMonth: 15,
        batchProcessing: true,
        approvalRequired: true,
        minimumAmount: 25
      },
      clawbackRules: [
        {
          id: 'refund_clawback',
          triggerEvent: 'refund_issued',
          clawbackPercentage: 100,
          maximumAge: 90,
          autoClawback: false,
          approvalRequired: true
        }
      ],
      isActive: false,
      version: '1.0.0'
    };
  }
}

// =====================================================
// RESULT TYPES
// =====================================================

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  instancePath?: string;
  schemaPath?: string;
  keyword?: string;
  params?: any;
  message?: string;
}

export interface ValidationWarning {
  field: string;
  message: string;
  severity: 'warning' | 'error';
}

// =====================================================
// UTILITY FUNCTIONS
// =====================================================

export function createIncentiveSchemeValidator(): IncentiveSchemeValidator {
  return new IncentiveSchemeValidator();
}

export function validateIncentiveScheme(scheme: any): ValidationResult {
  const validator = createIncentiveSchemeValidator();
  return validator.validate(scheme);
}

export function generateSampleIncentiveScheme(): IncentiveSchemeDefinition {
  const validator = createIncentiveSchemeValidator();
  return validator.generateSample();
}

/**
 * Calculate risk score based on scheme parameters and transaction data
 */
export function calculateRiskScore(
  scheme: IncentiveSchemeDefinition,
  transactionData: TransactionData
): RiskScore {
  const weights = scheme.riskParameters.riskScoringWeights;
  let totalScore = 0;
  const factors: RiskFactor[] = [];

  // Transaction amount risk
  const amountRisk = Math.min(100, (transactionData.amount / 1000) * 20); // Scale based on amount
  totalScore += amountRisk * weights.transactionAmount;
  factors.push({
    name: 'transactionAmount',
    score: amountRisk,
    weight: weights.transactionAmount,
    evidence: { amount: transactionData.amount }
  });

  // Frequency risk
  const frequencyRisk = Math.min(100, (transactionData.recentTransactionCount / 10) * 100);
  totalScore += frequencyRisk * weights.frequency;
  factors.push({
    name: 'frequency',
    score: frequencyRisk,
    weight: weights.frequency,
    evidence: { recentTransactionCount: transactionData.recentTransactionCount }
  });

  // Time pattern risk
  const timeRisk = calculateTimePatternRisk(transactionData.timestamp);
  totalScore += timeRisk * weights.timePattern;
  factors.push({
    name: 'timePattern',
    score: timeRisk,
    weight: weights.timePattern,
    evidence: { timestamp: transactionData.timestamp }
  });

  // Additional factors if weights are defined
  if (weights.geolocation && transactionData.location) {
    const geoRisk = calculateGeolocationRisk(transactionData.location);
    totalScore += geoRisk * weights.geolocation;
    factors.push({
      name: 'geolocation',
      score: geoRisk,
      weight: weights.geolocation,
      evidence: { location: transactionData.location }
    });
  }

  const riskLevel = getRiskLevel(totalScore, scheme.riskParameters.riskThresholds);

  return {
    overallScore: Math.round(totalScore),
    riskLevel,
    factors,
    calculatedAt: new Date().toISOString()
  };
}

function calculateTimePatternRisk(timestamp: string): number {
  const date = new Date(timestamp);
  const hour = date.getHours();
  
  // Higher risk for unusual hours (late night/early morning)
  if (hour >= 0 && hour <= 5) return 80;
  if (hour >= 22) return 60;
  return 20; // Normal business hours
}

function calculateGeolocationRisk(location: string): number {
  // Simplified geolocation risk - would integrate with actual geo-risk services
  const highRiskCountries = ['XX', 'YY']; // Placeholder
  return highRiskCountries.includes(location) ? 90 : 10;
}

function getRiskLevel(score: number, thresholds?: RiskThresholds): RiskLevel {
  if (!thresholds) {
    // Default thresholds
    if (score >= 80) return 'critical';
    if (score >= 60) return 'high';
    if (score >= 40) return 'medium';
    return 'low';
  }

  if (score >= (thresholds.highRisk || 80)) return 'critical';
  if (score >= (thresholds.mediumRisk || 60)) return 'high';
  if (score >= (thresholds.lowRisk || 40)) return 'medium';
  return 'low';
}

// =====================================================
// HELPER TYPES
// =====================================================

export interface TransactionData {
  amount: number;
  timestamp: string;
  recentTransactionCount: number;
  location?: string;
  deviceFingerprint?: string;
  referrerId?: string;
  customData?: Record<string, any>;
}

export interface RiskScore {
  overallScore: number;
  riskLevel: RiskLevel;
  factors: RiskFactor[];
  calculatedAt: string;
}

export interface RiskFactor {
  name: string;
  score: number;
  weight: number;
  evidence: any;
}

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export default IncentiveSchemeValidator;
