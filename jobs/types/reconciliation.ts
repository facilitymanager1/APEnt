/**
 * TypeScript type definitions for Bank of Baroda Reconciliation System
 * 
 * Comprehensive type system for reconciliation processes, matching algorithms,
 * discrepancy analysis, and reporting capabilities.
 */

export interface ReconciliationConfig {
  bobAccountNumber: string;
  defaultTolerance: number;
  significantAmountThreshold: number;
  processingTimeoutMs: number;
  maxRetryAttempts: number;
  notificationSettings: {
    criticalAlerts: string[];
    highRiskNotifications: string[];
    summaryRecipients: string[];
  };
  matchingCriteria: {
    exactMatchWeight: number;
    fuzzyMatchWeight: number;
    patternMatchWeight: number;
    minimumConfidenceThreshold: number;
  };
}

export interface BankStatement {
  id: string;
  transactionId: string;
  statementDate: string;
  transactionDate: string;
  valueDate?: string;
  description: string;
  transactionType: 'CREDIT' | 'DEBIT';
  debitAmount: number;
  creditAmount: number;
  balance: number;
  referenceNumber?: string;
  utrNumber?: string;
  chequeNumber?: string;
  branchCode?: string;
  currency: string;
  metadata: Record<string, any>;
  isReconciled: boolean;
  reconciliationStatus: ReconciliationStatus;
}

export interface InternalTransaction {
  id: string;
  paymentNumber: string;
  paymentType: string;
  paymentMethod: string;
  amount: number;
  currency: string;
  paymentDate: string;
  clearedDate?: string;
  status: PaymentStatus;
  referenceNumber?: string;
  internalReference?: string;
  bankDetails: Record<string, any>;
  payerType?: 'customer' | 'vendor';
  payerId?: string;
  payeeType?: 'customer' | 'vendor';
  payeeId?: string;
  customerName?: string;
  vendorName?: string;
  orderNumber?: string;
  invoiceNumber?: string;
  allocatedAmount?: number;
  notes?: string;
  metadata: Record<string, any>;
  isReconciled: boolean;
  reconciliationStatus: ReconciliationStatus;
}

export type ReconciliationStatus = 
  | 'PENDING' 
  | 'MATCHED' 
  | 'FUZZY_MATCHED' 
  | 'PATTERN_MATCHED' 
  | 'UNMATCHED' 
  | 'DISPUTED' 
  | 'MANUAL_REVIEW';

export type PaymentStatus = 
  | 'pending' 
  | 'processing' 
  | 'completed' 
  | 'failed' 
  | 'cancelled' 
  | 'refunded';

export interface MatchingCriteria {
  amountMatch: boolean;
  dateMatch: boolean;
  referenceMatch: boolean;
  utrMatch: boolean;
}

export interface ReconciliationMatch {
  id: string;
  bankStatement: BankStatement;
  internalTransactions: InternalTransaction[];
  matchType: MatchType;
  matchCriteria: MatchingCriteria;
  confidence: number;
  amountDifference: number;
  dateDifference: number;
  notes: string;
  createdAt: string;
  status: 'MATCHED' | 'DISPUTED' | 'APPROVED';
  additionalBankStatements?: BankStatement[]; // For one-to-many matches
  reviewedBy?: string;
  reviewedAt?: string;
  reviewComments?: string;
}

export type MatchType = 
  | 'EXACT' 
  | 'FUZZY' 
  | 'MANY_TO_ONE' 
  | 'ONE_TO_MANY' 
  | 'PATTERN' 
  | 'MANUAL';

export interface ReconciliationDiscrepancy {
  id: string;
  discrepancyType: DiscrepancyType;
  riskLevel: RiskLevel;
  amount: number;
  description: string;
  bankStatement?: BankStatement;
  internalTransaction?: InternalTransaction;
  potentialMatches: (BankStatement | InternalTransaction)[];
  suggestedActions: string[];
  detectedAt: string;
  status: DiscrepancyStatus;
  assignedTo: string;
  resolvedAt?: string;
  resolvedBy?: string;
  resolution?: string;
  resolutionType?: ResolutionType;
  metadata: Record<string, any>;
}

export type DiscrepancyType = 
  | 'UNRECORDED_RECEIPT'      // Money received but not recorded internally
  | 'UNRECORDED_PAYMENT'      // Money paid but not recorded internally
  | 'UNPROCESSED_PAYMENT'     // Payment recorded internally but not processed by bank
  | 'AMOUNT_MISMATCH'         // Different amounts between bank and internal records
  | 'TIMING_DIFFERENCE'       // Transaction dates don't align
  | 'DUPLICATE_TRANSACTION'   // Same transaction recorded multiple times
  | 'CLASSIFICATION_ERROR'    // Wrong account or category classification
  | 'PROCESSING_DELAY'        // Expected transaction not yet processed
  | 'BANK_ERROR'              // Error on bank's side
  | 'SYSTEM_ERROR'            // Error in internal systems
  | 'FRAUDULENT_ACTIVITY'     // Suspicious or unauthorized transactions
  | 'CURRENCY_CONVERSION'     // Issues with multi-currency transactions
  | 'FEE_DISCREPANCY'         // Bank charges not properly recorded
  | 'REVERSAL_MISMATCH'       // Transaction reversals not matched
  | 'UNKNOWN';                // Unclassified discrepancy

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type DiscrepancyStatus = 
  | 'OPEN' 
  | 'IN_PROGRESS' 
  | 'RESOLVED' 
  | 'CLOSED' 
  | 'ESCALATED' 
  | 'CANCELLED';

export type ResolutionType = 
  | 'MANUAL_MATCH'           // Manually matched transactions
  | 'JOURNAL_ENTRY'          // Created accounting entry to resolve
  | 'BANK_ADJUSTMENT'        // Bank corrected the error
  | 'SYSTEM_CORRECTION'      // Fixed internal system error
  | 'WRITE_OFF'              // Written off as irrecoverable
  | 'DUPLICATE_REMOVAL'      // Removed duplicate entries
  | 'RECLASSIFICATION'       // Changed account classification
  | 'TIMING_ADJUSTMENT'      // Adjusted transaction dates
  | 'REVERSAL_PROCESSED'     // Processed transaction reversal
  | 'NO_ACTION_REQUIRED';    // Determined no action needed

export interface ReconciliationReport {
  id: string;
  reportDate: string;
  statementDate: string;
  summary: ReconciliationSummary;
  matches: ReconciliationMatch[];
  discrepancies: ReconciliationDiscrepancy[];
  riskAnalysis: RiskAnalysis;
  recommendations: string[];
  auditTrail: AuditTrail;
  attachments?: ReportAttachment[];
}

export interface ReconciliationSummary {
  totalMatches: number;
  totalDiscrepancies: number;
  reconciliationRate: number;
  totalBankAmount: number;
  totalInternalAmount: number;
  netDifference: number;
  processingTime: number;
  matchTypeBreakdown?: {
    exact: number;
    fuzzy: number;
    pattern: number;
    manual: number;
  };
  amountByType?: {
    matchedAmount: number;
    discrepancyAmount: number;
    pendingAmount: number;
  };
}

export interface RiskAnalysis {
  highRiskDiscrepancies: ReconciliationDiscrepancy[];
  totalRiskExposure: number;
  discrepancyRiskSummary: {
    CRITICAL: number;
    HIGH: number;
    MEDIUM: number;
    LOW: number;
  };
  trendAnalysis?: {
    comparedToPrevious: {
      discrepancyCountChange: number;
      riskExposureChange: number;
      reconciliationRateChange: number;
    };
    averageResolutionTime?: number;
    recurringIssues?: string[];
  };
  predictiveIndicators?: {
    fraudRiskScore: number;
    systemHealthScore: number;
    processEfficiencyScore: number;
  };
}

export interface AuditTrail {
  jobId: string;
  startTime: string;
  endTime: string;
  configUsed: ReconciliationConfig;
  dataQuality: DataQualityMetrics;
  processingSteps?: ProcessingStep[];
  systemMetrics?: {
    memoryUsage: number;
    cpuUsage: number;
    databaseQueries: number;
    apiCalls: number;
  };
}

export interface DataQualityMetrics {
  bankStatementCompleteness: number;
  internalTransactionCompleteness: number;
  dataConsistencyScore?: number;
  duplicateRecordsFound?: number;
  missingRequiredFields?: string[];
  dataValidationErrors?: string[];
}

export interface ProcessingStep {
  stepName: string;
  startTime: string;
  endTime: string;
  duration: number;
  recordsProcessed: number;
  errors: string[];
  warnings: string[];
}

export interface ReportAttachment {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  description: string;
  content?: Buffer;
  downloadUrl?: string;
}

// Advanced Reconciliation Features

export interface ReconciliationRule {
  id: string;
  name: string;
  description: string;
  ruleType: RuleType;
  priority: number;
  isActive: boolean;
  conditions: RuleCondition[];
  actions: RuleAction[];
  createdBy: string;
  createdAt: string;
  lastModified: string;
  executionCount: number;
  successRate: number;
}

export type RuleType = 
  | 'AUTO_MATCH'           // Automatic matching rule
  | 'VALIDATION'           // Data validation rule
  | 'ALERT'                // Alert generation rule
  | 'CLASSIFICATION'       // Transaction classification rule
  | 'APPROVAL'             // Auto-approval rule
  | 'ESCALATION';          // Escalation rule

export interface RuleCondition {
  field: string;
  operator: ConditionOperator;
  value: any;
  dataType: 'string' | 'number' | 'date' | 'boolean' | 'object';
}

export type ConditionOperator = 
  | 'equals' 
  | 'not_equals' 
  | 'greater_than' 
  | 'less_than' 
  | 'contains' 
  | 'starts_with' 
  | 'ends_with' 
  | 'regex_match' 
  | 'in_range' 
  | 'is_null' 
  | 'is_not_null';

export interface RuleAction {
  actionType: ActionType;
  parameters: Record<string, any>;
  sequence: number;
}

export type ActionType = 
  | 'AUTO_MATCH'           // Automatically match transactions
  | 'SET_CONFIDENCE'       // Set match confidence level
  | 'ASSIGN_REVIEWER'      // Assign to specific person
  | 'SEND_ALERT'           // Send notification/alert
  | 'CREATE_TASK'          // Create follow-up task
  | 'UPDATE_STATUS'        // Change status
  | 'ADD_COMMENT'          // Add comment/note
  | 'ESCALATE'             // Escalate to higher authority
  | 'LOG_EVENT';           // Log specific event

export interface ReconciliationWorkflow {
  id: string;
  name: string;
  description: string;
  triggerConditions: WorkflowTrigger[];
  steps: WorkflowStep[];
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  executionHistory: WorkflowExecution[];
}

export interface WorkflowTrigger {
  triggerType: TriggerType;
  conditions: RuleCondition[];
}

export type TriggerType = 
  | 'DISCREPANCY_DETECTED'
  | 'MATCH_CONFIDENCE_LOW'
  | 'AMOUNT_THRESHOLD'
  | 'TIME_ELAPSED'
  | 'MANUAL_TRIGGER'
  | 'SCHEDULED';

export interface WorkflowStep {
  id: string;
  name: string;
  stepType: WorkflowStepType;
  assignedTo?: string;
  dueDate?: string;
  dependencies: string[];
  actions: RuleAction[];
  approvalRequired: boolean;
  timeoutMinutes?: number;
}

export type WorkflowStepType = 
  | 'INVESTIGATION'
  | 'APPROVAL'
  | 'CORRECTION'
  | 'NOTIFICATION'
  | 'DOCUMENTATION'
  | 'ESCALATION';

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  startTime: string;
  endTime?: string;
  status: WorkflowStatus;
  currentStep?: string;
  stepHistory: WorkflowStepExecution[];
  triggeredBy: string;
  context: Record<string, any>;
}

export type WorkflowStatus = 
  | 'INITIATED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'SUSPENDED';

export interface WorkflowStepExecution {
  stepId: string;
  startTime: string;
  endTime?: string;
  status: WorkflowStepStatus;
  assignedTo?: string;
  completedBy?: string;
  comments?: string;
  artifacts?: string[];
}

export type WorkflowStepStatus = 
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'SKIPPED'
  | 'FAILED'
  | 'EXPIRED';

// Machine Learning and AI Features

export interface MLReconciliationModel {
  id: string;
  name: string;
  description: string;
  modelType: MLModelType;
  version: string;
  trainingData: {
    startDate: string;
    endDate: string;
    recordCount: number;
    features: string[];
  };
  performance: {
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
    confusionMatrix: number[][];
  };
  isActive: boolean;
  lastTrained: string;
  nextTrainingDue: string;
}

export type MLModelType = 
  | 'CLASSIFICATION'       // Classify transaction types
  | 'MATCHING'            // Predict transaction matches
  | 'FRAUD_DETECTION'     // Detect fraudulent transactions
  | 'RISK_SCORING'        // Calculate risk scores
  | 'ANOMALY_DETECTION'   // Detect unusual patterns
  | 'TIME_SERIES';        // Predict future reconciliation issues

export interface PredictiveInsight {
  id: string;
  insightType: InsightType;
  description: string;
  confidence: number;
  impact: ImpactLevel;
  recommendation: string;
  dataPoints: DataPoint[];
  generatedAt: string;
  validUntil?: string;
}

export type InsightType = 
  | 'FRAUD_RISK'
  | 'PROCESSING_DELAY'
  | 'PATTERN_ANOMALY'
  | 'VOLUME_PREDICTION'
  | 'QUALITY_DEGRADATION'
  | 'SYSTEM_PERFORMANCE';

export type ImpactLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface DataPoint {
  label: string;
  value: number;
  timestamp?: string;
  metadata?: Record<string, any>;
}

// Integration and API Types

export interface ExternalSystemIntegration {
  systemId: string;
  systemName: string;
  systemType: ExternalSystemType;
  connectionConfig: {
    endpoint?: string;
    apiKey?: string;
    credentials?: Record<string, string>;
    timeout: number;
    retryAttempts: number;
  };
  dataMapping: FieldMapping[];
  syncSchedule?: string;
  lastSync?: string;
  isActive: boolean;
}

export type ExternalSystemType = 
  | 'BANK_API'
  | 'ERP_SYSTEM'
  | 'PAYMENT_GATEWAY'
  | 'ACCOUNTING_SOFTWARE'
  | 'TREASURY_SYSTEM'
  | 'COMPLIANCE_SYSTEM';

export interface FieldMapping {
  sourceField: string;
  targetField: string;
  transformation?: string;
  validationRules?: string[];
  isRequired: boolean;
}

export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
  metadata?: {
    requestId: string;
    timestamp: string;
    processingTime: number;
  };
}

export interface ReconciliationJobRequest {
  statementDate: string;
  accountNumber?: string;
  forceRerun?: boolean;
  includeManualEntries?: boolean;
  toleranceAmount?: number;
  notificationSettings?: {
    sendAlerts: boolean;
    recipients?: string[];
  };
  customRules?: string[];
  reportFormat?: 'JSON' | 'PDF' | 'EXCEL' | 'CSV';
}

export interface ReconciliationJobStatus {
  jobId: string;
  status: JobStatus;
  progress: number;
  startTime: string;
  endTime?: string;
  estimatedCompletion?: string;
  currentStep: string;
  recordsProcessed: number;
  totalRecords: number;
  errors: string[];
  warnings: string[];
}

export type JobStatus = 
  | 'QUEUED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'SUSPENDED';

// Reporting and Analytics Types

export interface ReconciliationMetrics {
  period: string;
  totalJobs: number;
  successfulJobs: number;
  failedJobs: number;
  averageProcessingTime: number;
  totalTransactionsProcessed: number;
  totalMatches: number;
  totalDiscrepancies: number;
  averageReconciliationRate: number;
  topDiscrepancyTypes: Array<{
    type: DiscrepancyType;
    count: number;
    percentage: number;
  }>;
  riskTrends: Array<{
    date: string;
    riskScore: number;
    discrepancyCount: number;
  }>;
}

export interface ComplianceReport {
  reportId: string;
  reportType: ComplianceReportType;
  period: string;
  generatedAt: string;
  regulatoryFramework: string;
  findings: ComplianceFinding[];
  overallCompliance: ComplianceStatus;
  recommendations: string[];
  attachments: ReportAttachment[];
}

export type ComplianceReportType = 
  | 'DAILY_RECONCILIATION'
  | 'MONTHLY_SUMMARY'
  | 'QUARTERLY_REVIEW'
  | 'ANNUAL_AUDIT'
  | 'REGULATORY_FILING'
  | 'EXCEPTION_REPORT';

export interface ComplianceFinding {
  findingId: string;
  severity: ComplianceSeverity;
  category: string;
  description: string;
  regulatoryReference: string;
  evidence: string[];
  correctiveActions: string[];
  dueDate?: string;
  status: ComplianceFindingStatus;
}

export type ComplianceSeverity = 'MINOR' | 'MODERATE' | 'MAJOR' | 'CRITICAL';

export type ComplianceFindingStatus = 
  | 'OPEN'
  | 'IN_REMEDIATION'
  | 'RESOLVED'
  | 'ACCEPTED_RISK'
  | 'FALSE_POSITIVE';

export type ComplianceStatus = 
  | 'COMPLIANT'
  | 'NON_COMPLIANT'
  | 'PARTIAL_COMPLIANCE'
  | 'UNDER_REVIEW';
