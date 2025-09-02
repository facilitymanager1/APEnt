import { BaseEntity } from '@apent/shared';

// Core COI Declaration Types
export interface COIDeclaration extends BaseEntity {
  id: string;
  userId: string;
  userRole: string;
  declarationType: DeclarationType;
  status: DeclarationStatus;
  
  // Declaration Details
  relationshipType: RelationshipType;
  entityName: string;
  entityType: EntityType;
  relationship: string;
  description: string;
  
  // Financial Information
  financialInterest?: FinancialInterest;
  estimatedValue?: number;
  currency: string;
  
  // Dates
  relationshipStartDate: Date;
  relationshipEndDate?: Date;
  declarationDate: Date;
  lastUpdatedDate: Date;
  
  // Approval Workflow
  approvalRequired: boolean;
  approvedBy?: string;
  approvedDate?: Date;
  rejectedBy?: string;
  rejectedDate?: Date;
  rejectionReason?: string;
  
  // Risk Assessment
  riskLevel: RiskLevel;
  riskScore: number;
  riskFactors: string[];
  
  // Compliance
  complianceFlags: string[];
  reviewRequired: boolean;
  reviewDate?: Date;
  reviewedBy?: string;
  
  // Supporting Documentation
  attachments: DocumentAttachment[];
  evidenceProvided: boolean;
  
  // Automated Detection
  detectedAutomatically: boolean;
  detectionMethod?: string;
  detectionScore?: number;
  
  createdAt: Date;
  updatedAt: Date;
}

export enum DeclarationType {
  FINANCIAL_INTEREST = 'FINANCIAL_INTEREST',
  BUSINESS_RELATIONSHIP = 'BUSINESS_RELATIONSHIP',
  FAMILY_RELATIONSHIP = 'FAMILY_RELATIONSHIP',
  PROFESSIONAL_RELATIONSHIP = 'PROFESSIONAL_RELATIONSHIP',
  VENDOR_RELATIONSHIP = 'VENDOR_RELATIONSHIP',
  CUSTOMER_RELATIONSHIP = 'CUSTOMER_RELATIONSHIP',
  BOARD_MEMBERSHIP = 'BOARD_MEMBERSHIP',
  EMPLOYMENT = 'EMPLOYMENT',
  CONSULTING = 'CONSULTING',
  INVESTMENT = 'INVESTMENT',
  OTHER = 'OTHER'
}

export enum RelationshipType {
  DIRECT = 'DIRECT',
  INDIRECT = 'INDIRECT',
  FAMILY_MEMBER = 'FAMILY_MEMBER',
  BUSINESS_PARTNER = 'BUSINESS_PARTNER',
  VENDOR = 'VENDOR',
  CUSTOMER = 'CUSTOMER',
  COMPETITOR = 'COMPETITOR',
  REGULATORY_BODY = 'REGULATORY_BODY'
}

export enum EntityType {
  COMPANY = 'COMPANY',
  INDIVIDUAL = 'INDIVIDUAL',
  GOVERNMENT_AGENCY = 'GOVERNMENT_AGENCY',
  NON_PROFIT = 'NON_PROFIT',
  FINANCIAL_INSTITUTION = 'FINANCIAL_INSTITUTION',
  VENDOR = 'VENDOR',
  CUSTOMER = 'CUSTOMER',
  COMPETITOR = 'COMPETITOR'
}

export enum DeclarationStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  REQUIRES_UPDATE = 'REQUIRES_UPDATE',
  EXPIRED = 'EXPIRED',
  ARCHIVED = 'ARCHIVED'
}

export enum RiskLevel {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export interface FinancialInterest {
  type: FinancialInterestType;
  value: number;
  currency: string;
  ownership?: number; // percentage
  votingRights?: boolean;
  boardPosition?: boolean;
  executiveRole?: boolean;
  description: string;
}

export enum FinancialInterestType {
  EQUITY = 'EQUITY',
  DEBT = 'DEBT',
  OPTION = 'OPTION',
  WARRANT = 'WARRANT',
  DERIVATIVE = 'DERIVATIVE',
  TRUST = 'TRUST',
  PARTNERSHIP = 'PARTNERSHIP',
  OTHER = 'OTHER'
}

export interface DocumentAttachment {
  id: string;
  filename: string;
  fileType: string;
  fileSize: number;
  uploadDate: Date;
  uploadedBy: string;
  documentType: DocumentType;
  verified: boolean;
  verifiedBy?: string;
  verificationDate?: Date;
}

export enum DocumentType {
  FINANCIAL_STATEMENT = 'FINANCIAL_STATEMENT',
  EMPLOYMENT_CONTRACT = 'EMPLOYMENT_CONTRACT',
  BOARD_RESOLUTION = 'BOARD_RESOLUTION',
  DISCLOSURE_FORM = 'DISCLOSURE_FORM',
  SUPPORTING_EVIDENCE = 'SUPPORTING_EVIDENCE',
  OTHER = 'OTHER'
}

// COI Approval Workflow
export interface COIApprovalWorkflow {
  id: string;
  declarationId: string;
  workflowType: WorkflowType;
  status: WorkflowStatus;
  
  // Workflow Steps
  steps: ApprovalStep[];
  currentStep: number;
  
  // Participants
  requester: string;
  approvers: string[];
  reviewers: string[];
  
  // Timing
  submittedDate: Date;
  dueDate: Date;
  completedDate?: Date;
  
  // Comments and History
  comments: WorkflowComment[];
  history: WorkflowHistoryEntry[];
  
  createdAt: Date;
  updatedAt: Date;
}

export enum WorkflowType {
  STANDARD_APPROVAL = 'STANDARD_APPROVAL',
  EXPEDITED_APPROVAL = 'EXPEDITED_APPROVAL',
  COMMITTEE_REVIEW = 'COMMITTEE_REVIEW',
  LEGAL_REVIEW = 'LEGAL_REVIEW',
  COMPLIANCE_REVIEW = 'COMPLIANCE_REVIEW'
}

export enum WorkflowStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  ESCALATED = 'ESCALATED',
  CANCELLED = 'CANCELLED'
}

export interface ApprovalStep {
  stepNumber: number;
  stepName: string;
  assignee: string;
  status: StepStatus;
  dueDate: Date;
  completedDate?: Date;
  action?: ApprovalAction;
  comments?: string;
  required: boolean;
}

export enum StepStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  SKIPPED = 'SKIPPED',
  ESCALATED = 'ESCALATED'
}

export enum ApprovalAction {
  APPROVE = 'APPROVE',
  REJECT = 'REJECT',
  REQUEST_INFORMATION = 'REQUEST_INFORMATION',
  ESCALATE = 'ESCALATE',
  DELEGATE = 'DELEGATE'
}

export interface WorkflowComment {
  id: string;
  userId: string;
  userRole: string;
  comment: string;
  isPrivate: boolean;
  createdAt: Date;
}

export interface WorkflowHistoryEntry {
  id: string;
  action: string;
  performedBy: string;
  performedAt: Date;
  details: Record<string, any>;
  previousState?: any;
  newState?: any;
}

// COI Monitoring and Detection
export interface COIMonitoring {
  id: string;
  userId: string;
  monitoringType: MonitoringType;
  status: MonitoringStatus;
  
  // Monitoring Configuration
  entityWatchlist: string[];
  keywordWatchlist: string[];
  transactionThreshold: number;
  
  // Detection Results
  potentialConflicts: PotentialConflict[];
  lastScanDate: Date;
  nextScanDate: Date;
  
  // Alerts
  alertsEnabled: boolean;
  alertRecipients: string[];
  
  createdAt: Date;
  updatedAt: Date;
}

export enum MonitoringType {
  TRANSACTION_MONITORING = 'TRANSACTION_MONITORING',
  ENTITY_MONITORING = 'ENTITY_MONITORING',
  RELATIONSHIP_MONITORING = 'RELATIONSHIP_MONITORING',
  FINANCIAL_MONITORING = 'FINANCIAL_MONITORING',
  COMPREHENSIVE = 'COMPREHENSIVE'
}

export enum MonitoringStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  SUSPENDED = 'SUSPENDED',
  ERROR = 'ERROR'
}

export interface PotentialConflict {
  id: string;
  userId: string;
  conflictType: ConflictType;
  severity: ConflictSeverity;
  
  // Detection Details
  detectedEntity: string;
  detectedRelationship: string;
  detectionMethod: string;
  confidence: number;
  
  // Evidence
  evidence: ConflictEvidence[];
  
  // Status
  status: ConflictStatus;
  investigatedBy?: string;
  investigationDate?: Date;
  resolution?: ConflictResolution;
  
  // Dates
  detectedDate: Date;
  firstOccurrenceDate: Date;
  lastOccurrenceDate: Date;
  
  createdAt: Date;
  updatedAt: Date;
}

export enum ConflictType {
  UNDISCLOSED_FINANCIAL_INTEREST = 'UNDISCLOSED_FINANCIAL_INTEREST',
  UNDISCLOSED_RELATIONSHIP = 'UNDISCLOSED_RELATIONSHIP',
  POLICY_VIOLATION = 'POLICY_VIOLATION',
  TRANSACTION_ANOMALY = 'TRANSACTION_ANOMALY',
  VENDOR_CONFLICT = 'VENDOR_CONFLICT',
  CUSTOMER_CONFLICT = 'CUSTOMER_CONFLICT'
}

export enum ConflictSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export enum ConflictStatus {
  DETECTED = 'DETECTED',
  UNDER_INVESTIGATION = 'UNDER_INVESTIGATION',
  CONFIRMED = 'CONFIRMED',
  FALSE_POSITIVE = 'FALSE_POSITIVE',
  RESOLVED = 'RESOLVED',
  ESCALATED = 'ESCALATED'
}

export interface ConflictEvidence {
  id: string;
  type: EvidenceType;
  description: string;
  source: string;
  data: Record<string, any>;
  confidence: number;
  createdAt: Date;
}

export enum EvidenceType {
  TRANSACTION_DATA = 'TRANSACTION_DATA',
  RELATIONSHIP_DATA = 'RELATIONSHIP_DATA',
  FINANCIAL_DATA = 'FINANCIAL_DATA',
  COMMUNICATION_DATA = 'COMMUNICATION_DATA',
  EXTERNAL_DATA = 'EXTERNAL_DATA',
  USER_BEHAVIOR = 'USER_BEHAVIOR'
}

export interface ConflictResolution {
  type: ResolutionType;
  description: string;
  actionTaken: string;
  resolvedBy: string;
  resolvedDate: Date;
  followUpRequired: boolean;
  followUpDate?: Date;
}

export enum ResolutionType {
  DECLARATION_REQUIRED = 'DECLARATION_REQUIRED',
  POLICY_UPDATE = 'POLICY_UPDATE',
  TRAINING_REQUIRED = 'TRAINING_REQUIRED',
  DISCIPLINARY_ACTION = 'DISCIPLINARY_ACTION',
  NO_ACTION_REQUIRED = 'NO_ACTION_REQUIRED',
  ESCALATED_TO_LEGAL = 'ESCALATED_TO_LEGAL'
}

// COI Blocking and Restriction
export interface COIBlockingRule {
  id: string;
  ruleName: string;
  description: string;
  active: boolean;
  
  // Rule Conditions
  conditions: BlockingCondition[];
  
  // Actions
  actions: BlockingAction[];
  
  // Scope
  applicableUsers: string[];
  applicableRoles: string[];
  applicableOperations: string[];
  
  // Timing
  effectiveDate: Date;
  expirationDate?: Date;
  
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface BlockingCondition {
  type: ConditionType;
  field: string;
  operator: ConditionOperator;
  value: any;
  logicalOperator?: LogicalOperator;
}

export enum ConditionType {
  ENTITY_MATCH = 'ENTITY_MATCH',
  RELATIONSHIP_TYPE = 'RELATIONSHIP_TYPE',
  FINANCIAL_THRESHOLD = 'FINANCIAL_THRESHOLD',
  RISK_LEVEL = 'RISK_LEVEL',
  DECLARATION_STATUS = 'DECLARATION_STATUS',
  TIME_BASED = 'TIME_BASED'
}

export enum ConditionOperator {
  EQUALS = 'EQUALS',
  NOT_EQUALS = 'NOT_EQUALS',
  GREATER_THAN = 'GREATER_THAN',
  LESS_THAN = 'LESS_THAN',
  CONTAINS = 'CONTAINS',
  IN_LIST = 'IN_LIST',
  REGEX_MATCH = 'REGEX_MATCH'
}

export enum LogicalOperator {
  AND = 'AND',
  OR = 'OR',
  NOT = 'NOT'
}

export interface BlockingAction {
  type: ActionType;
  severity: ActionSeverity;
  message: string;
  blockDuration?: number; // in minutes
  requiresApproval: boolean;
  approvers?: string[];
  notifyUsers: string[];
  logLevel: LogLevel;
}

export enum ActionType {
  BLOCK_TRANSACTION = 'BLOCK_TRANSACTION',
  REQUIRE_APPROVAL = 'REQUIRE_APPROVAL',
  GENERATE_ALERT = 'GENERATE_ALERT',
  LOG_WARNING = 'LOG_WARNING',
  ESCALATE = 'ESCALATE',
  SUSPEND_ACCESS = 'SUSPEND_ACCESS'
}

export enum ActionSeverity {
  INFO = 'INFO',
  WARNING = 'WARNING',
  ERROR = 'ERROR',
  CRITICAL = 'CRITICAL'
}

export enum LogLevel {
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
  CRITICAL = 'CRITICAL'
}

// Query and Filter Types
export interface COIQuery {
  userId?: string;
  status?: DeclarationStatus[];
  declarationType?: DeclarationType[];
  riskLevel?: RiskLevel[];
  entityName?: string;
  relationshipType?: RelationshipType[];
  
  // Date Filters
  dateRange?: {
    start: string;
    end: string;
  };
  
  // Financial Filters
  valueRange?: {
    min: number;
    max: number;
    currency?: string;
  };
  
  // Workflow Filters
  approvalRequired?: boolean;
  reviewRequired?: boolean;
  
  // Search
  searchTerm?: string;
  
  // Pagination
  page?: number;
  limit?: number;
  
  // Sorting
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface COIQueryResult {
  declarations: COIDeclaration[];
  totalCount: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

// API Response Types
export interface COIApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  timestamp: Date;
  requestId?: string;
}

export interface COIStatistics {
  totalDeclarations: number;
  activeDeclarations: number;
  pendingApprovals: number;
  highRiskDeclarations: number;
  declaredConflicts: number;
  potentialConflicts: number;
  
  // By Status
  statusBreakdown: Record<DeclarationStatus, number>;
  
  // By Risk Level
  riskLevelBreakdown: Record<RiskLevel, number>;
  
  // By Type
  typeBreakdown: Record<DeclarationType, number>;
  
  // Trends
  monthlyTrends: {
    month: string;
    declarations: number;
    conflicts: number;
  }[];
  
  // Compliance Metrics
  complianceRate: number;
  averageApprovalTime: number; // in hours
  overdueDeclarations: number;
}

// Audit Integration
export interface COIAuditEntry {
  declarationId: string;
  userId: string;
  action: COIAuditAction;
  previousState?: any;
  newState?: any;
  metadata: COIAuditMetadata;
}

export enum COIAuditAction {
  DECLARATION_CREATED = 'DECLARATION_CREATED',
  DECLARATION_UPDATED = 'DECLARATION_UPDATED',
  DECLARATION_SUBMITTED = 'DECLARATION_SUBMITTED',
  DECLARATION_APPROVED = 'DECLARATION_APPROVED',
  DECLARATION_REJECTED = 'DECLARATION_REJECTED',
  CONFLICT_DETECTED = 'CONFLICT_DETECTED',
  CONFLICT_RESOLVED = 'CONFLICT_RESOLVED',
  BLOCKING_RULE_TRIGGERED = 'BLOCKING_RULE_TRIGGERED',
  ACCESS_BLOCKED = 'ACCESS_BLOCKED',
  OVERRIDE_APPLIED = 'OVERRIDE_APPLIED'
}

export interface COIAuditMetadata {
  source: string;
  ipAddress: string;
  userAgent: string;
  sessionId: string;
  requestId: string;
  riskScore: number;
  complianceFlags: string[];
  businessJustification?: string;
  approver?: string;
  workflowId?: string;
  conflictId?: string;
  blockingRuleId?: string;
}
