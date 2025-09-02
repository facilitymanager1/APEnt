/**
 * Bank of Baroda CMS/API Adapter Module
 * 
 * This module provides comprehensive integration with Bank of Baroda's Corporate Management System (CMS)
 * and APIs for:
 * 
 * - Payment Initiation (RTGS/NEFT/IMPS)
 * - Virtual Account Management and Collection
 * - Account Statement Fetching
 * - Tax Challan Creation (GST/TDS/Advance Tax/Customs)
 * - Webhook Listener for Status Updates
 * - Automated Retry Logic
 * - Comprehensive Error Handling
 * 
 * @example
 * ```typescript
 * import { BankOfBarodaService, BankOfBarodaConfig } from './adapters/bankOfBaroda';
 * 
 * const config: BankOfBarodaConfig = {
 *   apiUrl: 'https://api.bankofbaroda.co.in/cms/v1',
 *   clientId: 'your-client-id',
 *   clientSecret: 'your-client-secret',
 *   timeout: 30000,
 *   retryAttempts: 3,
 *   webhookSecret: 'your-webhook-secret'
 * };
 * 
 * const bobService = new BankOfBarodaService(config);
 * 
 * // Initiate payment
 * const paymentResponse = await bobService.getAdapter().initiatePayment({
 *   txnId: 'TXN123',
 *   amount: 100000,
 *   currency: 'INR',
 *   paymentMethod: 'NEFT',
 *   beneficiary: {
 *     accountNumber: '1234567890',
 *     accountName: 'John Doe',
 *     ifscCode: 'ICIC0000123',
 *     bankName: 'ICICI Bank'
 *   },
 *   remitter: {
 *     accountNumber: '0987654321',
 *     accountName: 'Company Ltd',
 *     ifscCode: 'BARB0CORPOR',
 *     bankName: 'Bank of Baroda'
 *   },
 *   purpose: 'Vendor Payment',
 *   narration: 'Invoice payment for services'
 * });
 * 
 * // Create virtual account
 * const virtualAccount = await bobService.getAdapter().createVirtualAccount({
 *   customerName: 'John Doe',
 *   customerEmail: 'john@example.com',
 *   purpose: 'Invoice Collection',
 *   expiryDate: '2024-12-31T23:59:59Z'
 * });
 * 
 * // Create tax challan
 * const challan = await bobService.getAdapter().createChallan({
 *   challanType: 'GST',
 *   amount: 50000,
 *   taxpayerDetails: {
 *     pan: 'ABCDE1234F',
 *     gstin: '27ABCDE1234F1Z5',
 *     name: 'Company Ltd',
 *     email: 'finance@company.com',
 *     mobile: '9876543210',
 *     address: {
 *       addressLine1: '123 Business Street',
 *       city: 'Mumbai',
 *       state: 'Maharashtra',
 *       pincode: '400001',
 *       country: 'India'
 *     }
 *   },
 *   taxDetails: {
 *     taxType: 'CGST',
 *     majorHeadCode: '0020',
 *     taxPeriod: '202403'
 *   }
 * });
 * ```
 */

// Type definitions - import first
import {
  // Configuration
  BankOfBarodaConfig,
  RetryConfig,
  
  // Payment types
  PaymentMethod,
  PaymentStatus,
  PaymentRequest,
  PaymentResponse,
  PaymentCharges,
  BeneficiaryDetails,
  RemitterDetails,
  Address,
  
  // Virtual account types
  VirtualAccountRequest,
  VirtualAccountResponse,
  VirtualAccountCollection,
  
  // Statement types
  StatementRequest,
  StatementTransaction,
  AccountStatement,
  
  // Challan types
  ChallanType,
  ChallanRequest,
  ChallanResponse,
  TaxpayerDetails,
  TaxDetails,
  
  // Webhook types
  WebhookPayload,
  WebhookData,
  
  // API response types
  BankApiResponse,
  
  // Error codes
  BANK_ERROR_CODES,
  BankErrorCode
} from './types';

// Core adapter and service exports
export { BankOfBarodaAdapter } from './BankOfBarodaAdapter';
export { BankOfBarodaService } from './BankOfBarodaService';
export { BankOfBarodaWebhookService } from './WebhookService';

// Re-export types
export {
  // Configuration
  BankOfBarodaConfig,
  RetryConfig,
  
  // Payment types
  PaymentMethod,
  PaymentStatus,
  PaymentRequest,
  PaymentResponse,
  PaymentCharges,
  BeneficiaryDetails,
  RemitterDetails,
  Address,
  
  // Virtual account types
  VirtualAccountRequest,
  VirtualAccountResponse,
  VirtualAccountCollection,
  
  // Statement types
  StatementRequest,
  StatementTransaction,
  AccountStatement,
  
  // Challan types
  ChallanType,
  ChallanRequest,
  ChallanResponse,
  TaxpayerDetails,
  TaxDetails,
  
  // Webhook types
  WebhookPayload,
  WebhookData,
  
  // API response types
  BankApiResponse,
  
  // Error codes
  BANK_ERROR_CODES,
  BankErrorCode
};

/**
 * Default configuration factory
 */
export function createBankOfBarodaConfig(overrides: Partial<BankOfBarodaConfig> = {}): BankOfBarodaConfig {
  return {
    apiUrl: process.env.BOB_API_URL || 'https://api.bankofbaroda.co.in/cms/v1',
    clientId: process.env.BOB_CLIENT_ID || '',
    clientSecret: process.env.BOB_CLIENT_SECRET || '',
    timeout: parseInt(process.env.BOB_TIMEOUT || '30000'),
    retryAttempts: parseInt(process.env.BOB_RETRY_ATTEMPTS || '3'),
    webhookSecret: process.env.BOB_WEBHOOK_SECRET || '',
    ...overrides
  };
}

/**
 * Utility functions for common operations
 */
export const BankOfBarodaUtils = {
  /**
   * Validate IFSC code format
   */
  validateIFSC(ifscCode: string): boolean {
    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
    return ifscRegex.test(ifscCode);
  },

  /**
   * Validate account number format
   */
  validateAccountNumber(accountNumber: string): boolean {
    return /^\d{9,18}$/.test(accountNumber);
  },

  /**
   * Validate PAN format
   */
  validatePAN(pan: string): boolean {
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    return panRegex.test(pan);
  },

  /**
   * Validate GSTIN format
   */
  validateGSTIN(gstin: string): boolean {
    const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    return gstinRegex.test(gstin);
  },

  /**
   * Generate transaction reference number
   */
  generateTxnId(prefix: string = 'APE'): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `${prefix}_${timestamp}_${random}`;
  },

  /**
   * Format amount for API (convert to paisa for some APIs)
   */
  formatAmount(amount: number, toPaisa: boolean = false): number {
    return toPaisa ? Math.round(amount * 100) : amount;
  },

  /**
   * Parse amount from API response
   */
  parseAmount(amount: number, fromPaisa: boolean = false): number {
    return fromPaisa ? amount / 100 : amount;
  },

  /**
   * Get payment method limits
   */
  getPaymentMethodLimits(method: PaymentMethod): { min: number; max: number } {
    switch (method) {
      case 'RTGS':
        return { min: 200000, max: 50000000 }; // 2 lakhs to 5 crores
      case 'NEFT':
        return { min: 1, max: 1000000000 }; // Re 1 to 1000 crores
      case 'IMPS':
        return { min: 1, max: 500000 }; // Re 1 to 5 lakhs
      default:
        return { min: 1, max: 1000000000 };
    }
  },

  /**
   * Get business hours for payment methods
   */
  getBusinessHours(method: PaymentMethod): { start: string; end: string; days: string[] } {
    switch (method) {
      case 'RTGS':
        return {
          start: '09:00',
          end: '16:30',
          days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
        };
      case 'NEFT':
        return {
          start: '00:30',
          end: '23:30',
          days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
        };
      case 'IMPS':
        return {
          start: '00:00',
          end: '23:59',
          days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
        };
      default:
        return {
          start: '09:00',
          end: '17:00',
          days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
        };
    }
  }
};

/**
 * Error handling utilities
 */
export const BankOfBarodaErrorHandler = {
  /**
   * Check if error is retryable
   */
  isRetryableError(error: any): boolean {
    const retryableCodes = [
      'NETWORK_ERROR',
      'TIMEOUT',
      'RATE_LIMIT_EXCEEDED',
      'SYSTEM_MAINTENANCE',
      'TEMPORARY_UNAVAILABLE'
    ];

    return retryableCodes.includes(error.code) || 
           error.status >= 500 ||
           error.code === 'ECONNRESET' ||
           error.code === 'ETIMEDOUT';
  },

  /**
   * Get user-friendly error message
   */
  getUserFriendlyMessage(error: any): string {
    const errorMessages: Record<string, string> = {
      'INVALID_ACCOUNT': 'The provided account number is invalid or does not exist',
      'INSUFFICIENT_FUNDS': 'Insufficient funds in the account',
      'INVALID_IFSC': 'Invalid IFSC code provided',
      'TRANSACTION_LIMIT_EXCEEDED': 'Transaction amount exceeds the allowed limit',
      'BENEFICIARY_NOT_FOUND': 'Beneficiary account not found',
      'SYSTEM_MAINTENANCE': 'Bank system is under maintenance. Please try later',
      'NETWORK_ERROR': 'Network connectivity issue. Please try again',
      'AUTHENTICATION_FAILED': 'Authentication failed. Please check credentials',
      'RATE_LIMIT_EXCEEDED': 'Too many requests. Please wait before trying again',
      'INVALID_SIGNATURE': 'Invalid request signature'
    };

    return errorMessages[error.code] || error.message || 'An unexpected error occurred';
  }
};
