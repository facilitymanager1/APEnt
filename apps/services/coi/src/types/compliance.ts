import { BaseEntity } from '@apent/shared';

// Compliance Enforcement Types
export interface ComplianceRule extends BaseEntity {
  id: string;
  ruleName: string;
  ruleType: ComplianceRuleType;
  description: string;
  active: boolean;
  
  // Rule Configuration
  conditions: ComplianceCondition[];
  actions: ComplianceAction[];
  exceptions: ComplianceException[];
  
  // Thresholds and Limits
  thresholds: ComplianceThreshold[];
  caps: ComplianceCap[];
  
  // Approval Requirements
  approvalRequirements: ApprovalRequirement[];
  dualApprovalRequired: boolean;
  dualApprovalThreshold: number;
  
  // Alerting
  alerting: ComplianceAlerting;
  
  // Scope
  applicableTransactionTypes: string[];
  applicableUserRoles: string[];
  applicableDepartments: string[];
  
  // Compliance Metadata
  regulatoryBasis: string[];
  complianceFramework: ComplianceFramework;
  lastReviewDate: Date;
  nextReviewDate: Date;
  
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export enum ComplianceRuleType {
  PRE_DISBURSEMENT_CHECK = 'PRE_DISBURSEMENT_CHECK',
  AMOUNT_CAP = 'AMOUNT_CAP',
  DUAL_APPROVAL = 'DUAL_APPROVAL',
  FREQUENCY_LIMIT = 'FREQUENCY_LIMIT',
  COMBINATION_LIMIT = 'COMBINATION_LIMIT',
  CONFLICT_CHECK = 'CONFLICT_CHECK',
  REGULATORY_COMPLIANCE = 'REGULATORY_COMPLIANCE',
  POLICY_ENFORCEMENT = 'POLICY_ENFORCEMENT'
}

export interface ComplianceCondition {
  id: string;
  conditionType: ConditionType;
  field: string;
  operator: ComplianceOperator;
  value: any;
  valueType: 'string' | 'number' | 'boolean' | 'date' | 'array';
  description: string;
}

export enum ConditionType {
  AMOUNT_CONDITION = 'AMOUNT_CONDITION',
  FREQUENCY_CONDITION = 'FREQUENCY_CONDITION',
  ROLE_CONDITION = 'ROLE_CONDITION',
  DEPARTMENT_CONDITION = 'DEPARTMENT_CONDITION',
  TIME_CONDITION = 'TIME_CONDITION',
  RELATIONSHIP_CONDITION = 'RELATIONSHIP_CONDITION',
  CUMULATIVE_CONDITION = 'CUMULATIVE_CONDITION',
  CUSTOM_CONDITION = 'CUSTOM_CONDITION'
}

export enum ComplianceOperator {
  EQUALS = 'EQUALS',
  NOT_EQUALS = 'NOT_EQUALS',
  GREATER_THAN = 'GREATER_THAN',
  GREATER_THAN_OR_EQUAL = 'GREATER_THAN_OR_EQUAL',
  LESS_THAN = 'LESS_THAN',
  LESS_THAN_OR_EQUAL = 'LESS_THAN_OR_EQUAL',
  CONTAINS = 'CONTAINS',
  NOT_CONTAINS = 'NOT_CONTAINS',
  IN = 'IN',
  NOT_IN = 'NOT_IN',
  BETWEEN = 'BETWEEN',
  EXISTS = 'EXISTS',
  NOT_EXISTS = 'NOT_EXISTS'
}

export interface ComplianceAction {
  id: string;
  actionType: ComplianceActionType;
  description: string;
  parameters: Record<string, any>;
  priority: ActionPriority;
  automatic: boolean;
}

export enum ComplianceActionType {
  BLOCK_TRANSACTION = 'BLOCK_TRANSACTION',
  REQUIRE_APPROVAL = 'REQUIRE_APPROVAL',
  REQUIRE_DUAL_APPROVAL = 'REQUIRE_DUAL_APPROVAL',
  SEND_ALERT = 'SEND_ALERT',
  LOG_VIOLATION = 'LOG_VIOLATION',
  ESCALATE = 'ESCALATE',
  REQUIRE_DOCUMENTATION = 'REQUIRE_DOCUMENTATION',
  IMPOSE_CAP = 'IMPOSE_CAP',
  DELAY_DISBURSEMENT = 'DELAY_DISBURSEMENT',
  NOTIFY_COMPLIANCE = 'NOTIFY_COMPLIANCE'
}

export enum ActionPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export interface ComplianceThreshold {
  id: string;
  thresholdName: string;
  thresholdType: ThresholdType;
  amount: number;
  currency: string;
  period: TimePeriod;
  scope: ThresholdScope;
  actions: ComplianceAction[];
}

export enum ThresholdType {
  SINGLE_TRANSACTION = 'SINGLE_TRANSACTION',
  CUMULATIVE_DAILY = 'CUMULATIVE_DAILY',
  CUMULATIVE_WEEKLY = 'CUMULATIVE_WEEKLY',
  CUMULATIVE_MONTHLY = 'CUMULATIVE_MONTHLY',
  CUMULATIVE_QUARTERLY = 'CUMULATIVE_QUARTERLY',
  CUMULATIVE_YEARLY = 'CUMULATIVE_YEARLY',
  LIFETIME_TOTAL = 'LIFETIME_TOTAL'
}

export enum TimePeriod {
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
  QUARTERLY = 'QUARTERLY',
  YEARLY = 'YEARLY',
  LIFETIME = 'LIFETIME'
}

export enum ThresholdScope {
  USER = 'USER',
  DEPARTMENT = 'DEPARTMENT',
  ENTITY = 'ENTITY',
  TRANSACTION_TYPE = 'TRANSACTION_TYPE',
  GLOBAL = 'GLOBAL'
}

export interface ComplianceCap {
  id: string;
  capName: string;
  capType: CapType;
  amount: number;
  currency: string;
  period: TimePeriod;
  scope: ThresholdScope;
  hardCap: boolean;
  warningThreshold: number; // Percentage of cap
  exceptions: ComplianceException[];
}

export enum CapType {
  INDIVIDUAL_INCENTIVE = 'INDIVIDUAL_INCENTIVE',
  TOTAL_INCENTIVES = 'TOTAL_INCENTIVES',
  DEPARTMENT_BUDGET = 'DEPARTMENT_BUDGET',
  ENTITY_LIMIT = 'ENTITY_LIMIT',
  TRANSACTION_TYPE_LIMIT = 'TRANSACTION_TYPE_LIMIT'
}

export interface ApprovalRequirement {
  id: string;
  requirementName: string;
  requiredRoles: string[];
  minimumApprovers: number;
  dualApprovalRequired: boolean;
  sequentialApproval: boolean;
  timeLimit: number; // Hours
  escalationRules: EscalationRule[];
}

export interface EscalationRule {
  id: string;
  triggerCondition: EscalationTrigger;
  escalationDelay: number; // Hours
  escalateTo: string[];
  escalationActions: ComplianceAction[];
}

export enum EscalationTrigger {
  TIME_EXCEEDED = 'TIME_EXCEEDED',
  APPROVAL_DENIED = 'APPROVAL_DENIED',
  EXCEPTION_REQUESTED = 'EXCEPTION_REQUESTED',
  THRESHOLD_EXCEEDED = 'THRESHOLD_EXCEEDED',
  MANUAL_ESCALATION = 'MANUAL_ESCALATION'
}

export interface ComplianceAlerting {
  enabled: boolean;
  alertChannels: AlertChannel[];
  alertRecipients: AlertRecipient[];
  alertThresholds: AlertThreshold[];
  escalationAlerts: boolean;
  realTimeAlerts: boolean;
}

export enum AlertChannel {
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  SLACK = 'SLACK',
  TEAMS = 'TEAMS',
  DASHBOARD = 'DASHBOARD',
  WEBHOOK = 'WEBHOOK',
  SYSTEM_LOG = 'SYSTEM_LOG'
}

export interface AlertRecipient {
  id: string;
  recipientType: RecipientType;
  recipientId: string;
  channels: AlertChannel[];
  alertTypes: AlertType[];
}

export enum RecipientType {
  USER = 'USER',
  ROLE = 'ROLE',
  DEPARTMENT = 'DEPARTMENT',
  DISTRIBUTION_LIST = 'DISTRIBUTION_LIST',
  EXTERNAL_SYSTEM = 'EXTERNAL_SYSTEM'
}

export enum AlertType {
  VIOLATION_DETECTED = 'VIOLATION_DETECTED',
  THRESHOLD_EXCEEDED = 'THRESHOLD_EXCEEDED',
  EXCEPTION_REQUESTED = 'EXCEPTION_REQUESTED',
  APPROVAL_REQUIRED = 'APPROVAL_REQUIRED',
  DUAL_APPROVAL_REQUIRED = 'DUAL_APPROVAL_REQUIRED',
  CAP_EXCEEDED = 'CAP_EXCEEDED',
  COMPLIANCE_BREACH = 'COMPLIANCE_BREACH',
  SYSTEM_ERROR = 'SYSTEM_ERROR'
}

export interface AlertThreshold {
  alertType: AlertType;
  threshold: number;
  period: TimePeriod;
  severity: AlertSeverity;
}

export enum AlertSeverity {
  INFO = 'INFO',
  WARNING = 'WARNING',
  ERROR = 'ERROR',
  CRITICAL = 'CRITICAL'
}

export interface ComplianceException {
  id: string;
  exceptionType: ExceptionType;
  description: string;
  conditions: ComplianceCondition[];
  approvalRequired: boolean;
  approvers: string[];
  validFrom: Date;
  validTo: Date;
  usageLimit: number;
  usageCount: number;
  active: boolean;
}

export enum ExceptionType {
  EMERGENCY_OVERRIDE = 'EMERGENCY_OVERRIDE',
  BUSINESS_JUSTIFICATION = 'BUSINESS_JUSTIFICATION',
  REGULATORY_EXEMPTION = 'REGULATORY_EXEMPTION',
  SENIOR_MANAGEMENT_OVERRIDE = 'SENIOR_MANAGEMENT_OVERRIDE',
  SYSTEM_MAINTENANCE = 'SYSTEM_MAINTENANCE',
  TEMPORARY_POLICY_ADJUSTMENT = 'TEMPORARY_POLICY_ADJUSTMENT'
}

export enum ComplianceFramework {
  SOX = 'SOX',
  GDPR = 'GDPR',
  HIPAA = 'HIPAA',
  PCI_DSS = 'PCI_DSS',
  ISO_27001 = 'ISO_27001',
  COSO = 'COSO',
  COBIT = 'COBIT',
  CUSTOM = 'CUSTOM'
}

// Pre-Disbursement Checklist
export interface PreDisbursementChecklist {
  id: string;
  checklistName: string;
  transactionType: string;
  version: string;
  items: ChecklistItem[];
  completionRequired: boolean;
  approvalRequired: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChecklistItem {
  id: string;
  itemNumber: number;
  description: string;
  category: ChecklistCategory;
  required: boolean;
  automatedCheck: boolean;
  checkFunction?: string;
  validationRules: ValidationRule[];
  documentation: DocumentationRequirement[];
}

export enum ChecklistCategory {
  COMPLIANCE_VERIFICATION = 'COMPLIANCE_VERIFICATION',
  CONFLICT_OF_INTEREST = 'CONFLICT_OF_INTEREST',
  FINANCIAL_LIMITS = 'FINANCIAL_LIMITS',
  APPROVAL_VERIFICATION = 'APPROVAL_VERIFICATION',
  DOCUMENTATION = 'DOCUMENTATION',
  REGULATORY_CHECK = 'REGULATORY_CHECK',
  POLICY_COMPLIANCE = 'POLICY_COMPLIANCE',
  SYSTEM_VERIFICATION = 'SYSTEM_VERIFICATION'
}

export interface ValidationRule {
  id: string;
  ruleName: string;
  ruleType: ValidationRuleType;
  expression: string;
  errorMessage: string;
  severity: ValidationSeverity;
}

export enum ValidationRuleType {
  RANGE_CHECK = 'RANGE_CHECK',
  FORMAT_CHECK = 'FORMAT_CHECK',
  EXISTENCE_CHECK = 'EXISTENCE_CHECK',
  RELATIONSHIP_CHECK = 'RELATIONSHIP_CHECK',
  BUSINESS_RULE_CHECK = 'BUSINESS_RULE_CHECK',
  CUSTOM_FUNCTION = 'CUSTOM_FUNCTION'
}

export enum ValidationSeverity {
  WARNING = 'WARNING',
  ERROR = 'ERROR',
  BLOCKING = 'BLOCKING'
}

export interface DocumentationRequirement {
  id: string;
  documentType: string;
  required: boolean;
  validityPeriod: number; // Days
  verificationRequired: boolean;
  verifier?: string;
}

// Compliance Execution Results
export interface ComplianceEvaluationResult {
  evaluationId: string;
  transactionId: string;
  userId: string;
  evaluationTimestamp: Date;
  
  // Rule Results
  ruleResults: RuleEvaluationResult[];
  overallResult: ComplianceResult;
  
  // Actions Taken
  actionsTaken: ComplianceAction[];
  blockedTransaction: boolean;
  approvalsRequired: ApprovalRequirement[];
  alertsSent: ComplianceAlert[];
  
  // Checklist Results
  checklistResults: ChecklistEvaluationResult[];
  
  // Exceptions Applied
  exceptionsApplied: ComplianceException[];
  
  // Summary
  violationsDetected: number;
  warningsGenerated: number;
  capViolations: CapViolation[];
  thresholdViolations: ThresholdViolation[];
}

export interface RuleEvaluationResult {
  ruleId: string;
  ruleName: string;
  result: ComplianceResult;
  conditions: ConditionEvaluationResult[];
  actionsTriggered: ComplianceAction[];
  executionTime: number; // Milliseconds
  errorMessage?: string;
}

export interface ConditionEvaluationResult {
  conditionId: string;
  result: boolean;
  actualValue: any;
  expectedValue: any;
  operator: ComplianceOperator;
}

export enum ComplianceResult {
  PASS = 'PASS',
  FAIL = 'FAIL',
  WARNING = 'WARNING',
  EXCEPTION_APPLIED = 'EXCEPTION_APPLIED',
  ERROR = 'ERROR'
}

export interface ChecklistEvaluationResult {
  checklistId: string;
  checklistName: string;
  itemResults: ChecklistItemResult[];
  overallResult: ComplianceResult;
  completionPercentage: number;
  requiredItemsCompleted: number;
  totalRequiredItems: number;
}

export interface ChecklistItemResult {
  itemId: string;
  description: string;
  result: ComplianceResult;
  completed: boolean;
  verifiedBy?: string;
  verificationTimestamp?: Date;
  notes?: string;
  attachments?: string[];
}

export interface ComplianceAlert {
  id: string;
  alertType: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  transactionId: string;
  userId: string;
  ruleId?: string;
  recipients: AlertRecipient[];
  channels: AlertChannel[];
  sentTimestamp: Date;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedTimestamp?: Date;
}

export interface CapViolation {
  capId: string;
  capName: string;
  currentAmount: number;
  capAmount: number;
  violationAmount: number;
  period: TimePeriod;
  scope: ThresholdScope;
}

export interface ThresholdViolation {
  thresholdId: string;
  thresholdName: string;
  currentAmount: number;
  thresholdAmount: number;
  violationAmount: number;
  period: TimePeriod;
  scope: ThresholdScope;
}

// Incentive-Specific Types
export interface IncentiveTransaction {
  id: string;
  transactionType: IncentiveTransactionType;
  recipientId: string;
  recipientName: string;
  recipientRole: string;
  recipientDepartment: string;
  
  // Incentive Details
  incentiveType: IncentiveType;
  incentiveCategory: IncentiveCategory;
  amount: number;
  currency: string;
  description: string;
  reason: string;
  performancePeriod: string;
  
  // Approval Chain
  requestedBy: string;
  approvedBy: string[];
  approvalDate: Date;
  
  // Compliance
  complianceStatus: ComplianceStatus;
  complianceEvaluation?: ComplianceEvaluationResult;
  
  // Disbursement
  disbursementStatus: DisbursementStatus;
  scheduledDisbursementDate: Date;
  actualDisbursementDate?: Date;
  disbursementMethod: string;
  
  createdAt: Date;
  updatedAt: Date;
}

export enum IncentiveTransactionType {
  BONUS_PAYMENT = 'BONUS_PAYMENT',
  COMMISSION = 'COMMISSION',
  INCENTIVE_AWARD = 'INCENTIVE_AWARD',
  PERFORMANCE_BONUS = 'PERFORMANCE_BONUS',
  RETENTION_BONUS = 'RETENTION_BONUS',
  SIGNING_BONUS = 'SIGNING_BONUS',
  REFERRAL_BONUS = 'REFERRAL_BONUS',
  ACHIEVEMENT_AWARD = 'ACHIEVEMENT_AWARD'
}

export enum IncentiveType {
  CASH = 'CASH',
  STOCK_OPTIONS = 'STOCK_OPTIONS',
  EQUITY_GRANT = 'EQUITY_GRANT',
  NON_CASH_AWARD = 'NON_CASH_AWARD',
  GIFT_CARD = 'GIFT_CARD',
  TRAVEL_AWARD = 'TRAVEL_AWARD',
  RECOGNITION_AWARD = 'RECOGNITION_AWARD'
}

export enum IncentiveCategory {
  SALES_PERFORMANCE = 'SALES_PERFORMANCE',
  PROJECT_COMPLETION = 'PROJECT_COMPLETION',
  CUSTOMER_SATISFACTION = 'CUSTOMER_SATISFACTION',
  INNOVATION = 'INNOVATION',
  LEADERSHIP = 'LEADERSHIP',
  TEAMWORK = 'TEAMWORK',
  RETENTION = 'RETENTION',
  RECRUITMENT = 'RECRUITMENT'
}

export enum ComplianceStatus {
  PENDING = 'PENDING',
  IN_REVIEW = 'IN_REVIEW',
  COMPLIANT = 'COMPLIANT',
  NON_COMPLIANT = 'NON_COMPLIANT',
  EXCEPTION_APPROVED = 'EXCEPTION_APPROVED',
  BLOCKED = 'BLOCKED'
}

export enum DisbursementStatus {
  PENDING_COMPLIANCE = 'PENDING_COMPLIANCE',
  APPROVED_FOR_DISBURSEMENT = 'APPROVED_FOR_DISBURSEMENT',
  SCHEDULED = 'SCHEDULED',
  PROCESSING = 'PROCESSING',
  DISBURSED = 'DISBURSED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  ON_HOLD = 'ON_HOLD'
}
