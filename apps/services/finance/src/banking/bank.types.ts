/**
 * Unified Banking Types and Interfaces
 * Shared types for all banking operations across providers
 */

export type BankProvider = "HDFC" | "BOB";

export type BankOperation =
  | "PAYMENT_NEFT"
  | "PAYMENT_RTGS" 
  | "PAYMENT_IMPS"
  | "COLLECTION_CREATE_VIRTUAL_ACCOUNT"
  | "COLLECTION_UPDATE_VIRTUAL_ACCOUNT"
  | "COLLECTION_DELETE_VIRTUAL_ACCOUNT"
  | "STATEMENT_FETCH"
  | "STATEMENT_DOWNLOAD"
  | "TAX_CHALLAN_CREATE"
  | "TAX_CHALLAN_STATUS"
  | "ACCOUNT_BALANCE"
  | "TRANSACTION_STATUS";

export type PaymentMode = "NEFT" | "RTGS" | "IMPS";

export type TransactionStatus = 
  | "PENDING" 
  | "SUCCESS" 
  | "FAILED" 
  | "CANCELLED"
  | "UNKNOWN"
  | "PROCESSING";

export type ProviderDecision = "PRIMARY" | "FALLBACK" | "FORCED";

// Base request metadata for all banking operations
export interface BankRequestMeta {
  idempotencyKey: string;      // same across fallback attempts
  forceProvider?: BankProvider;
  timeoutMs?: number;
  correlationId?: string;
  userId?: string;
  clientRef?: string;
}

// Beneficiary information
export interface Beneficiary {
  name: string;
  account: string;
  ifsc?: string;
  bankName?: string;
  branchName?: string;
  email?: string;
  mobile?: string;
  virtual?: boolean;
  upiId?: string;
}

// Payment initiation request
export interface PaymentInitiationReq {
  amount: number;
  currency: "INR";
  mode: PaymentMode;
  beneficiary: Beneficiary;
  purpose?: string;
  narration?: string;
  customerRef?: string;
  valueDate?: Date;
  urgency?: "HIGH" | "NORMAL" | "LOW";
  metadata?: Record<string, any>;
  meta: BankRequestMeta;
}

// Virtual account creation request
export interface VirtualAccountReq {
  customerName: string;
  customerRef: string;
  amount?: number; // optional for fixed amount collection
  description?: string;
  validUntil?: Date;
  notificationUrls?: string[];
  allowPartialPayments?: boolean;
  maxPayments?: number;
  metadata?: Record<string, any>;
  meta: BankRequestMeta;
}

// Statement fetch request
export interface StatementReq {
  accountNumber: string;
  fromDate: Date;
  toDate: Date;
  format?: "JSON" | "PDF" | "CSV" | "XLS";
  includeNarration?: boolean;
  transactionType?: "CREDIT" | "DEBIT" | "ALL";
  meta: BankRequestMeta;
}

// Tax challan request
export interface TaxChallanReq {
  challanType: "ADVANCE_TAX" | "SELF_ASSESSMENT" | "TDS" | "TCS";
  taxType: "INCOME_TAX" | "CORPORATE_TAX" | "GST";
  amount: number;
  assessmentYear: string;
  panNumber: string;
  tanNumber?: string;
  address: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  bankBranch?: string;
  meta: BankRequestMeta;
}

// Unified transaction result
export interface BankTxnResult {
  provider: BankProvider;
  providerRef: string;
  status: TransactionStatus;
  amount?: number;
  charges?: number;
  netAmount?: number;
  currency?: string;
  processingTime?: number;
  valueDate?: Date;
  customerRef?: string;
  bankRef?: string;
  utr?: string;
  message?: string;
  raw?: any;
  createdAt: Date;
  updatedAt: Date;
}

// Virtual account result
export interface VirtualAccountResult {
  provider: BankProvider;
  accountNumber: string;
  virtualAccountId: string;
  ifsc?: string;
  qrCode?: string;
  upiId?: string;
  status: "ACTIVE" | "INACTIVE" | "EXPIRED";
  validUntil?: Date;
  collectionsEnabled: boolean;
  totalCollected?: number;
  collectionCount?: number;
  raw?: any;
  createdAt: Date;
}

// Statement result
export interface StatementResult {
  provider: BankProvider;
  accountNumber: string;
  fromDate: Date;
  toDate: Date;
  openingBalance: number;
  closingBalance: number;
  totalCredits: number;
  totalDebits: number;
  transactionCount: number;
  transactions: StatementTransaction[];
  downloadUrl?: string;
  raw?: any;
  generatedAt: Date;
}

export interface StatementTransaction {
  date: Date;
  description: string;
  reference: string;
  debitAmount?: number;
  creditAmount?: number;
  balance: number;
  transactionType: "CREDIT" | "DEBIT";
  mode?: string;
  chequeNumber?: string;
}

// Tax challan result  
export interface TaxChallanResult {
  provider: BankProvider;
  challanId: string;
  bsrCode: string;
  status: "PENDING" | "PAID" | "FAILED";
  amount: number;
  paymentDate?: Date;
  receiptNumber?: string;
  downloadUrl?: string;
  raw?: any;
  createdAt: Date;
}

// Error classes
export class BankingError extends Error {
  constructor(
    public code: string,
    message: string,
    public provider?: BankProvider,
    public httpStatus?: number,
    public raw?: any
  ) {
    super(message);
    this.name = 'BankingError';
  }
}

export class NotSupportedError extends BankingError {
  constructor(operation: BankOperation, provider: BankProvider) {
    super(
      'NOT_SUPPORTED',
      `${provider} does not support ${operation}`,
      provider
    );
    this.name = 'NotSupportedError';
  }
}

export class IdempotencyConflictError extends BankingError {
  constructor(idempotencyKey: string, existingStatus: TransactionStatus) {
    super(
      'IDEMPOTENCY_CONFLICT',
      `Transaction with idempotency key ${idempotencyKey} already exists with status ${existingStatus}`
    );
    this.name = 'IdempotencyConflictError';
  }
}

export class ProviderError extends BankingError {
  constructor(
    provider: BankProvider,
    code: string,
    message: string,
    httpStatus?: number,
    raw?: any
  ) {
    super(code, message, provider, httpStatus, raw);
    this.name = 'ProviderError';
  }
}

export class ValidationError extends BankingError {
  constructor(field: string, value: any, reason: string) {
    super(
      'VALIDATION_ERROR',
      `Invalid ${field}: ${value} - ${reason}`
    );
    this.name = 'ValidationError';
  }
}

// Bank account balance
export interface AccountBalance {
  accountNumber: string;
  availableBalance: number;
  ledgerBalance: number;
  currency: string;
  lastUpdated: Date;
}

// Generic response wrapper
export interface BankResponse<T> {
  success: boolean;
  data?: T;
  error?: BankingError;
  provider: BankProvider;
  processingTime: number;
  correlationId?: string;
}

// Webhook event types
export type WebhookEventType =
  | "PAYMENT_SUCCESS"
  | "PAYMENT_FAILED"
  | "COLLECTION_RECEIVED"
  | "VIRTUAL_ACCOUNT_CREDITED"
  | "STATEMENT_READY"
  | "CHALLAN_PAID"
  | "ACCOUNT_DEBITED"
  | "ACCOUNT_CREDITED";

export interface WebhookEvent {
  eventType: WebhookEventType;
  provider: BankProvider;
  providerRef: string;
  customerRef?: string;
  amount?: number;
  currency?: string;
  timestamp: Date;
  data: any;
  signature?: string;
}
