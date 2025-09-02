import * as Joi from 'joi';

// ============================================================================
// CORE TALLY TYPES AND INTERFACES
// ============================================================================

export interface TallyConfig {
  // Tally Server Configuration
  tallyHost: string;
  tallyPort: number;
  tallyCompany: string;
  
  // HTTP/XML Configuration
  xmlGatewayUrl: string;
  xmlTimeout: number;
  xmlRetryAttempts: number;
  
  // ODBC Configuration
  odbcConnectionString: string;
  odbcTimeout: number;
  odbcPoolSize: number;
  
  // Sync Configuration
  syncInterval: string; // cron expression
  batchSize: number;
  maxRetries: number;
  retryDelay: number;
  
  // Reconciliation Configuration
  reconciliationEnabled: boolean;
  reconciliationSchedule: string;
  reconciliationThreshold: number; // Threshold for reconciliation accuracy (0-1)
  toleranceAmount: number;
  
  // Logging Configuration
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  enableDetailedLogging: boolean;
}

// ============================================================================
// ENHANCED TYPES FOR SALES INVOICE AND RECONCILIATION
// ============================================================================

export interface TallyCompanyInfo {
  name: string;
  gstNumber: string;
  financialYearFrom: string;
  financialYearTo: string;
  currency: string;
  decimalPlaces: number;
}

export interface ImportResult {
  success: boolean;
  id: string;
  message: string;
  tallyGuid?: string;
  errors?: string[];
}

// ============================================================================
// VOUCHER TYPES
// ============================================================================

export interface BaseVoucher {
  id: string;
  voucherType: VoucherType;
  type: VoucherType; // Alias for compatibility
  voucherNumber: string;
  date: string;
  reference?: string;
  narration?: string;
  amount: number;
  currency: string;
  exchangeRate?: number;
  enteredBy?: string;
  
  // Sync metadata
  syncStatus: SyncStatus;
  tallyGuid?: string;
  lastSyncAttempt?: Date;
  syncErrors?: string[];
  checksum: string;
}

export interface SalesVoucher extends BaseVoucher {
  voucherType: 'SALES';
  customer: {
    name: string;
    code?: string;
    gstNumber?: string;
    address?: Address;
  };
  items: SalesItem[];
  taxDetails: TaxDetail[];
  discounts?: Discount[];
  terms?: PaymentTerms;
}

export interface PurchaseVoucher extends BaseVoucher {
  voucherType: 'PURCHASE';
  vendor: {
    name: string;
    code?: string;
    gstNumber?: string;
    address?: Address;
  };
  supplier: string; // Alias for compatibility
  items: PurchaseItem[];
  taxDetails: TaxDetail[];
  discounts?: Discount[];
  billNumber?: string;
  billDate?: string;
}

export interface PaymentVoucher extends BaseVoucher {
  voucherType: 'PAYMENT' | 'RECEIPT';
  party: {
    name: string;
    code?: string;
  };
  payee: string; // Alias for compatibility
  paymentMode: PaymentMode;
  paymentMethod: string; // Alias for compatibility
  bankDetails?: BankDetails;
  chequeDetails?: ChequeDetails;
  allocations: PaymentAllocation[];
}

export interface WriteOffVoucher extends BaseVoucher {
  voucherType: 'JOURNAL';
  reason: WriteOffReason;
  approvedBy: string;
  documentReference?: string;
  allocations: WriteOffAllocation[];
}

// ============================================================================
// SUPPORTING TYPES
// ============================================================================

export type VoucherType = 'SALES' | 'PURCHASE' | 'PAYMENT' | 'RECEIPT' | 'JOURNAL' | 'CONTRA';

export type SyncStatus = 
  | 'PENDING' 
  | 'IN_PROGRESS' 
  | 'SYNCED' 
  | 'FAILED' 
  | 'RETRY' 
  | 'CANCELLED';

export type PaymentMode = 
  | 'CASH' 
  | 'CHEQUE' 
  | 'BANK_TRANSFER' 
  | 'CREDIT_CARD' 
  | 'UPI' 
  | 'NEFT' 
  | 'RTGS' 
  | 'IMPS';

export type WriteOffReason = 
  | 'BAD_DEBT' 
  | 'DISCOUNT' 
  | 'ADJUSTMENT' 
  | 'LOSS' 
  | 'OTHER';

export interface Address {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export interface SalesItem {
  name: string;
  itemName: string; // Alias for compatibility
  code?: string;
  description?: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
  taxableAmount: number;
  hsnCode?: string;
  batchDetails?: BatchDetail[];
}

export interface PurchaseItem {
  name: string;
  itemName: string; // Alias for compatibility
  code?: string;
  description?: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
  taxableAmount: number;
  hsnCode?: string;
  batchDetails?: BatchDetail[];
}

export interface BatchDetail {
  batchName: string;
  quantity: number;
  rate: number;
  manufacturingDate?: string;
  expiryDate?: string;
}

export interface TaxDetail {
  taxType: string;
  taxName: string;
  taxRate: number;
  taxAmount: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  cessAmount?: number;
}

export interface Discount {
  type: 'PERCENTAGE' | 'AMOUNT';
  value: number;
  amount: number;
  description?: string;
}

export interface PaymentTerms {
  creditDays: number;
  creditLimit?: number;
  discountDays?: number;
  discountPercentage?: number;
}

export interface BankDetails {
  accountNumber: string;
  bankName: string;
  ifscCode: string;
  branchName?: string;
}

export interface ChequeDetails {
  chequeNumber: string;
  chequeDate: string;
  bankName: string;
  drawerName?: string;
}

export interface PaymentAllocation {
  voucherType: string;
  voucherNumber: string;
  amount: number;
  adjustmentType: 'BILL' | 'ADVANCE' | 'ON_ACCOUNT';
}

export interface WriteOffAllocation {
  ledgerName: string;
  amount: number;
  narration?: string;
}

// ============================================================================
// LEDGER SNAPSHOT TYPES
// ============================================================================

export interface LedgerSnapshot {
  id: string;
  snapshotDate: Date;
  ledgers: LedgerEntry[];
  totals: LedgerTotals;
  checksum: string;
  generatedAt: Date;
}

export interface LedgerEntry {
  ledgerName: string;
  ledgerCode?: string;
  group: string;
  openingBalance: number;
  debitTotal: number;
  creditTotal: number;
  closingBalance: number;
  lastModified: Date;
}

export interface LedgerTotals {
  totalLedgers: number;
  totalDebits: number;
  totalCredits: number;
  balanceDifference: number;
}

// ============================================================================
// SYNC AND RECONCILIATION TYPES
// ============================================================================

export interface SyncJob {
  id: string;
  type: SyncJobType;
  status: SyncJobStatus;
  startTime: Date;
  endTime?: Date;
  recordsProcessed: number;
  recordsSucceeded: number;
  recordsFailed: number;
  errors: SyncError[];
  metadata?: Record<string, any>;
}

export type SyncJobType = 
  | 'PUSH_VOUCHERS' 
  | 'PULL_LEDGERS' 
  | 'RECONCILIATION' 
  | 'RETRY_FAILED';

export type SyncJobStatus = 
  | 'QUEUED' 
  | 'RUNNING' 
  | 'COMPLETED' 
  | 'FAILED' 
  | 'CANCELLED';

// Voucher response from Tally
export interface VoucherResponse {
  success: boolean;
  voucherId: string;
  tallyVoucherNumber?: string;
  message: string;
}

export interface SyncError {
  recordId: string;
  errorCode: string;
  errorMessage: string;
  timestamp: Date;
  retryCount: number;
  context?: Record<string, any>;
}

export interface ReconciliationResult {
  id: string;
  reconciliationDate: Date;
  mismatches: ReconciliationMismatch[];
  summary: ReconciliationSummary;
  autoResolvedCount: number;
  manualReviewCount: number;
}

export interface ReconciliationMismatch {
  id: string;
  type: MismatchType;
  severity: MismatchSeverity;
  description: string;
  apentValue: any;
  tallyValue: any;
  difference: number;
  suggestedAction: string;
  status: MismatchStatus;
  resolvedBy?: string;
  resolvedAt?: Date;
  resolution?: string;
}

export type MismatchType = 
  | 'AMOUNT_DIFFERENCE' 
  | 'MISSING_VOUCHER' 
  | 'EXTRA_VOUCHER' 
  | 'DATE_MISMATCH' 
  | 'LEDGER_BALANCE' 
  | 'TAX_CALCULATION';

export type MismatchSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type MismatchStatus = 
  | 'IDENTIFIED' 
  | 'UNDER_REVIEW' 
  | 'RESOLVED' 
  | 'IGNORED' 
  | 'ESCALATED';

export interface ReconciliationSummary {
  totalRecordsChecked: number;
  totalMismatches: number;
  amountDifference: number;
  percentageAccuracy: number;
  lastReconciliation: Date;
}

// ============================================================================
// XML TEMPLATES AND TALLY STRUCTURES
// ============================================================================

export interface TallyXMLRequest {
  envelope: {
    header: {
      tallyrequest: string;
      type: string;
      id?: string;
    };
    body: {
      importdata?: {
        requestdesc: {
          reportname: string;
          staticvariables: Record<string, string>;
        };
        requestdata: any;
      };
      exportdata?: {
        requestdesc: {
          reportname: string;
          staticvariables: Record<string, string>;
        };
      };
    };
  };
}

export interface TallyXMLResponse {
  envelope: {
    header: {
      status: string;
      id?: string;
    };
    body: {
      importresult?: {
        created: number;
        altered: number;
        deleted: number;
        combined: number;
        errors?: TallyError[];
      };
      data?: any;
    };
  };
}

export interface TallyError {
  line: number;
  description: string;
  type: string;
}

// ============================================================================
// CONFIGURATION VALIDATION SCHEMAS
// ============================================================================

export const TallyConfigSchema = Joi.object({
  tallyHost: Joi.string().min(1).required(),
  tallyPort: Joi.number().min(1).max(65535).required(),
  tallyCompany: Joi.string().min(1).required(),
  xmlGatewayUrl: Joi.string().uri().required(),
  xmlTimeout: Joi.number().min(1000).required(),
  xmlRetryAttempts: Joi.number().min(1).max(10).required(),
  odbcConnectionString: Joi.string().min(1).required(),
  odbcTimeout: Joi.number().min(1000).required(),
  odbcPoolSize: Joi.number().min(1).max(100).required(),
  syncInterval: Joi.string().min(1).required(),
  batchSize: Joi.number().min(1).max(1000).required(),
  maxRetries: Joi.number().min(1).max(10).required(),
  retryDelay: Joi.number().min(100).required(),
  reconciliationEnabled: Joi.boolean().required(),
  reconciliationSchedule: Joi.string().min(1).required(),
  toleranceAmount: Joi.number().min(0).required()
});

export const BaseVoucherSchema = Joi.object({
  id: Joi.string().uuid().required(),
  voucherType: Joi.string().valid('SALES', 'PURCHASE', 'PAYMENT', 'RECEIPT', 'JOURNAL', 'CONTRA').required(),
  voucherNumber: Joi.string().min(1).required(),
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
  reference: Joi.string().optional(),
  narration: Joi.string().optional(),
  amount: Joi.number().positive().required(),
  currency: Joi.string().length(3).required(),
  exchangeRate: Joi.number().positive().optional(),
  syncStatus: Joi.string().valid('PENDING', 'IN_PROGRESS', 'SYNCED', 'FAILED', 'RETRY', 'CANCELLED').required(),
  tallyGuid: Joi.string().optional(),
  checksum: Joi.string().min(1).required()
});

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  metadata?: {
    timestamp: string;
    version: string;
    requestId: string;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// ============================================================================
// DAEMON OPERATION TYPES
// ============================================================================

export interface DaemonStatus {
  status: 'RUNNING' | 'STOPPED' | 'ERROR' | 'MAINTENANCE';
  uptime: number;
  lastSyncTime?: Date;
  nextSyncTime?: Date;
  activeSyncJobs: number;
  totalSyncsToday: number;
  errorRate: number;
  version: string;
}

export interface HealthCheck {
  status: 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY';
  checks: {
    tally: boolean;
    database: boolean;
    odbc: boolean;
    xmlGateway: boolean;
  };
  timestamp: Date;
  responseTime: number;
}
