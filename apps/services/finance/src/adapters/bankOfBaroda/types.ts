/**
 * Bank of Baroda CMS/API Types and Interfaces
 * Supporting RTGS/NEFT/IMPS payments, virtual accounts, statements, and challans
 */

export interface BankOfBarodaConfig {
  apiUrl: string;
  clientId: string;
  clientSecret: string;
  certificatePath?: string;
  privateKeyPath?: string;
  timeout: number;
  retryAttempts: number;
  webhookSecret: string;
}

// Payment Types
export type PaymentMethod = 'RTGS' | 'NEFT' | 'IMPS';
export type PaymentStatus = 'PENDING' | 'PROCESSING' | 'SUCCESS' | 'FAILED' | 'CANCELLED';
export type ChallanType = 'GST' | 'TDS' | 'ADVANCE_TAX' | 'CUSTOMS';

export interface PaymentRequest {
  txnId: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  beneficiary: BeneficiaryDetails;
  remitter: RemitterDetails;
  purpose: string;
  narration: string;
  priority?: 'HIGH' | 'NORMAL';
  scheduledDate?: string;
  additionalInfo?: Record<string, any>;
}

// Default to INR for all Bank of Baroda transactions
export const DEFAULT_PAYMENT_CURRENCY = 'INR';

export interface BeneficiaryDetails {
  accountNumber: string;
  accountName: string;
  ifscCode: string;
  bankName: string;
  accountType?: 'SAVINGS' | 'CURRENT' | 'OVERDRAFT';
  email?: string;
  mobile?: string;
  address?: Address;
}

export interface RemitterDetails {
  accountNumber: string;
  accountName: string;
  ifscCode: string;
  bankName: string;
  email?: string;
  mobile?: string;
}

export interface Address {
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export interface PaymentResponse {
  txnId: string;
  bankTxnId: string;
  utrNumber?: string;
  status: PaymentStatus;
  message: string;
  timestamp: string;
  fees?: number;
  charges?: PaymentCharges;
}

export interface PaymentCharges {
  serviceTax: number;
  gst: number;
  processingFee: number;
  totalCharges: number;
}

// Virtual Account Types
export interface VirtualAccountRequest {
  customerName: string;
  customerMobile?: string;
  customerEmail?: string;
  purpose: string;
  expiryDate?: string;
  minAmount?: number;
  maxAmount?: number;
  singleUse?: boolean;
  notificationUrl?: string;
}

export interface VirtualAccountResponse {
  virtualAccountNumber: string;
  ifscCode: string;
  qrCode?: string;
  upiId?: string;
  expiryDate?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'EXPIRED';
  createdAt: string;
}

export interface VirtualAccountCollection {
  virtualAccountNumber: string;
  amount: number;
  remitterName: string;
  remitterAccount: string;
  remitterIFSC: string;
  utrNumber: string;
  collectionDate: string;
  status: 'COLLECTED' | 'PENDING' | 'REVERSED';
}

// Account Statement Types
export interface StatementRequest {
  accountNumber: string;
  fromDate: string;
  toDate: string;
  format?: 'JSON' | 'CSV' | 'PDF';
  includeNarration?: boolean;
}

export interface StatementTransaction {
  txnDate: string;
  valueDate: string;
  description: string;
  chequeNumber?: string;
  debitAmount?: number;
  creditAmount?: number;
  balance: number;
  txnCode: string;
  narration?: string;
  utrNumber?: string;
}

export interface AccountStatement {
  accountNumber: string;
  accountName: string;
  fromDate: string;
  toDate: string;
  openingBalance: number;
  closingBalance: number;
  totalCredits: number;
  totalDebits: number;
  transactions: StatementTransaction[];
}

// Challan Types
export interface ChallanRequest {
  challanType: ChallanType;
  amount: number;
  taxpayerDetails: TaxpayerDetails;
  taxDetails: TaxDetails;
  paymentDate?: string;
  remarks?: string;
}

export interface TaxpayerDetails {
  pan: string;
  gstin?: string;
  name: string;
  address: Address;
  email: string;
  mobile: string;
}

export interface TaxDetails {
  assessmentYear?: string;
  taxPeriod?: string;
  taxType: string;
  majorHeadCode: string;
  minorHeadCode?: string;
  ddoCode?: string;
  challanSerialNumber?: string;
}

export interface ChallanResponse {
  challanId: string;
  cin: string; // Challan Identification Number
  bsrCode: string;
  challanDate: string;
  amount: number;
  status: 'GENERATED' | 'PAID' | 'CANCELLED';
  paymentDeadline: string;
  downloadUrl?: string;
}

// Webhook Types
export interface WebhookPayload {
  eventType: 'PAYMENT_STATUS_UPDATE' | 'VIRTUAL_ACCOUNT_COLLECTION' | 'CHALLAN_PAYMENT';
  timestamp: string;
  signature: string;
  data: WebhookData;
}

export interface WebhookData {
  txnId?: string;
  bankTxnId?: string;
  virtualAccountNumber?: string;
  challanId?: string;
  status: string;
  amount?: number;
  utrNumber?: string;
  collectionDetails?: VirtualAccountCollection;
  additionalInfo?: Record<string, any>;
}

// API Response Types
export interface BankApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: string;
  requestId: string;
}

// Retry Configuration
export interface RetryConfig {
  maxAttempts: number;
  backoffStrategy: 'LINEAR' | 'EXPONENTIAL';
  baseDelay: number;
  maxDelay: number;
  retryableErrors: string[];
}

// Bank Error Codes
export const BANK_ERROR_CODES = {
  INVALID_ACCOUNT: 'BOB_001',
  INSUFFICIENT_FUNDS: 'BOB_002',
  INVALID_IFSC: 'BOB_003',
  TRANSACTION_LIMIT_EXCEEDED: 'BOB_004',
  BENEFICIARY_NOT_FOUND: 'BOB_005',
  SYSTEM_MAINTENANCE: 'BOB_006',
  NETWORK_ERROR: 'BOB_007',
  AUTHENTICATION_FAILED: 'BOB_008',
  RATE_LIMIT_EXCEEDED: 'BOB_009',
  INVALID_SIGNATURE: 'BOB_010'
} as const;

export type BankErrorCode = typeof BANK_ERROR_CODES[keyof typeof BANK_ERROR_CODES];
