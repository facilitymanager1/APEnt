/**
 * Bank of Baroda Payment Adapter
 * 
 * This service handles integration with Bank of Baroda's digital banking APIs
 * for payment processing, account management, and transaction reconciliation.
 * 
 * Features:
 * - Payment initiation and status tracking
 * - Account balance inquiries
 * - Transaction history retrieval
 * - Payment reconciliation
 * - Webhook handling for real-time updates
 * - Sandbox and production environment support
 */

import axios, { AxiosInstance, AxiosResponse } from 'axios';
import crypto from 'crypto';
import { logger } from '@apent/common';
import { EventEmitter } from 'events';

// ================================
// TYPES AND INTERFACES
// ================================

export interface BoBCredentials {
  clientId: string;
  clientSecret: string;
  apiKey: string;
  environment: 'sandbox' | 'production';
  baseUrl: string;
  webhookSecret?: string;
}

export interface BoBAccount {
  accountNumber: string;
  accountType: 'CURRENT' | 'SAVINGS' | 'CORPORATE';
  branchCode: string;
  ifscCode: string;
  accountHolderName: string;
  balance?: number;
  currency: string;
}

export interface PaymentRequest {
  id: string;
  fromAccount: string;
  toAccount: string;
  toIFSC: string;
  amount: number;
  currency: string;
  purpose: string;
  beneficiaryName: string;
  remarks?: string;
  priority: 'HIGH' | 'NORMAL' | 'LOW';
  scheduledDate?: string;
  metadata?: Record<string, any>;
}

export interface PaymentResponse {
  transactionId: string;
  referenceNumber: string;
  status: PaymentStatus;
  utrNumber?: string;
  charges?: number;
  processedAt?: string;
  errorCode?: string;
  errorMessage?: string;
}

export type PaymentStatus = 
  | 'INITIATED' 
  | 'PROCESSING' 
  | 'COMPLETED' 
  | 'FAILED' 
  | 'CANCELLED' 
  | 'REVERSED'
  | 'PENDING_APPROVAL';

export interface TransactionInquiry {
  transactionId?: string;
  referenceNumber?: string;
  fromDate?: string;
  toDate?: string;
  accountNumber?: string;
  status?: PaymentStatus;
  limit?: number;
  offset?: number;
}

export interface BankTransaction {
  transactionId: string;
  referenceNumber: string;
  utrNumber?: string;
  accountNumber: string;
  transactionType: 'DEBIT' | 'CREDIT';
  amount: number;
  currency: string;
  balance: number;
  valueDate: string;
  transactionDate: string;
  description: string;
  beneficiaryName?: string;
  remitterName?: string;
  status: PaymentStatus;
  charges?: number;
  metadata?: Record<string, any>;
}

export interface ReconciliationResult {
  jobId: string;
  startTime: string;
  endTime: string;
  totalTransactions: number;
  matchedTransactions: number;
  unmatchedTransactions: number;
  discrepancies: ReconciliationDiscrepancy[];
  summary: ReconciliationSummary;
}

export interface ReconciliationDiscrepancy {
  id: string;
  type: 'MISSING_INTERNAL' | 'MISSING_BANK' | 'AMOUNT_MISMATCH' | 'DATE_MISMATCH' | 'STATUS_MISMATCH';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  internalTransaction?: any;
  bankTransaction?: BankTransaction;
  description: string;
  suggestedAction: string;
  detectedAt: string;
}

export interface ReconciliationSummary {
  totalAmount: number;
  matchedAmount: number;
  discrepancyAmount: number;
  discrepancyPercentage: number;
  riskScore: number;
  recommendations: string[];
}

// ================================
// BANK OF BARODA PAYMENT ADAPTER
// ================================

export class BoBPaymentAdapter extends EventEmitter {
  private credentials: BoBCredentials;
  private apiClient: AxiosInstance;
  private accessToken?: string;
  private tokenExpiresAt?: Date;
  private isInitialized = false;

  constructor(credentials: BoBCredentials) {
    super();
    this.credentials = credentials;
    this.apiClient = this.createApiClient();
  }

  /**
   * Initialize the payment adapter
   */
  async initialize(): Promise<void> {
    try {
      logger.info('Initializing BoB Payment Adapter', {
        environment: this.credentials.environment,
        clientId: this.credentials.clientId.substring(0, 8) + '...'
      });

      await this.authenticate();
      await this.validateCredentials();
      
      this.isInitialized = true;
      this.emit('initialized');
      
      logger.info('BoB Payment Adapter initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize BoB Payment Adapter', { error });
      throw error;
    }
  }

  /**
   * Create axios client with proper configuration
   */
  private createApiClient(): AxiosInstance {
    const client = axios.create({
      baseURL: this.credentials.baseUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-API-Key': this.credentials.apiKey,
        'User-Agent': 'APEnt-BoB-Adapter/1.0.0'
      }
    });

    // Request interceptor for authentication
    client.interceptors.request.use(async (config) => {
      await this.ensureAuthenticated();
      if (this.accessToken) {
        config.headers.Authorization = `Bearer ${this.accessToken}`;
      }
      
      // Add request signature for security
      if (config.data) {
        const signature = this.generateSignature(JSON.stringify(config.data));
        config.headers['X-Signature'] = signature;
      }
      
      logger.debug('BoB API Request', {
        method: config.method?.toUpperCase(),
        url: config.url,
        hasAuth: !!this.accessToken
      });
      
      return config;
    });

    // Response interceptor for error handling
    client.interceptors.response.use(
      (response) => {
        logger.debug('BoB API Response', {
          status: response.status,
          url: response.config.url
        });
        return response;
      },
      async (error) => {
        logger.error('BoB API Error', {
          status: error.response?.status,
          message: error.response?.data?.message || error.message,
          url: error.config?.url
        });

        // Handle token expiration
        if (error.response?.status === 401) {
          this.accessToken = undefined;
          this.tokenExpiresAt = undefined;
          
          // Retry once with new token
          if (!error.config._retry) {
            error.config._retry = true;
            await this.authenticate();
            return client.request(error.config);
          }
        }

        throw error;
      }
    );

    return client;
  }

  /**
   * Authenticate with BoB API
   */
  private async authenticate(): Promise<void> {
    try {
      const response = await axios.post(`${this.credentials.baseUrl}/oauth/token`, {
        grant_type: 'client_credentials',
        client_id: this.credentials.clientId,
        client_secret: this.credentials.clientSecret,
        scope: 'payments accounts transactions'
      }, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      });

      this.accessToken = response.data.access_token;
      this.tokenExpiresAt = new Date(Date.now() + (response.data.expires_in * 1000));
      
      logger.info('BoB authentication successful', {
        expiresAt: this.tokenExpiresAt?.toISOString()
      });
    } catch (error) {
      logger.error('BoB authentication failed', { error });
      throw new Error('Authentication failed with Bank of Baroda');
    }
  }

  /**
   * Ensure we have a valid access token
   */
  private async ensureAuthenticated(): Promise<void> {
    if (!this.accessToken || !this.tokenExpiresAt || this.tokenExpiresAt <= new Date()) {
      await this.authenticate();
    }
  }

  /**
   * Validate credentials and connectivity
   */
  private async validateCredentials(): Promise<void> {
    try {
      const response = await this.apiClient.get('/health');
      if (response.status !== 200) {
        throw new Error('Health check failed');
      }
    } catch (error) {
      throw new Error('Failed to validate credentials with Bank of Baroda');
    }
  }

  /**
   * Generate HMAC signature for request security
   */
  private generateSignature(data: string): string {
    const secret = this.credentials.webhookSecret || this.credentials.clientSecret;
    return crypto.createHmac('sha256', secret)
      .update(data)
      .digest('hex');
  }

  /**
   * Initiate a payment
   */
  async initiatePayment(paymentRequest: PaymentRequest): Promise<PaymentResponse> {
    try {
      logger.info('Initiating payment', {
        paymentId: paymentRequest.id,
        amount: paymentRequest.amount,
        toAccount: paymentRequest.toAccount.substring(-4)
      });

      const response = await this.apiClient.post('/payments/initiate', {
        transaction_id: paymentRequest.id,
        debit_account: paymentRequest.fromAccount,
        credit_account: paymentRequest.toAccount,
        ifsc_code: paymentRequest.toIFSC,
        amount: paymentRequest.amount,
        currency: paymentRequest.currency,
        purpose_code: paymentRequest.purpose,
        beneficiary_name: paymentRequest.beneficiaryName,
        remitter_remarks: paymentRequest.remarks,
        priority: paymentRequest.priority,
        value_date: paymentRequest.scheduledDate,
        additional_info: paymentRequest.metadata
      });

      const result: PaymentResponse = {
        transactionId: response.data.transaction_id,
        referenceNumber: response.data.reference_number,
        status: this.mapStatus(response.data.status),
        utrNumber: response.data.utr_number,
        charges: response.data.charges,
        processedAt: response.data.processed_at
      };

      this.emit('paymentInitiated', { paymentRequest, response: result });
      
      logger.info('Payment initiated successfully', {
        paymentId: paymentRequest.id,
        transactionId: result.transactionId,
        status: result.status
      });

      return result;
    } catch (error) {
      logger.error('Payment initiation failed', {
        paymentId: paymentRequest.id,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      const axiosError = error as any;
      return {
        transactionId: paymentRequest.id,
        referenceNumber: '',
        status: 'FAILED',
        errorCode: axiosError.response?.data?.error_code,
        errorMessage: axiosError.response?.data?.message || (error instanceof Error ? error.message : 'Unknown error')
      };
    }
  }

  /**
   * Get payment status
   */
  async getPaymentStatus(transactionId: string): Promise<PaymentResponse | null> {
    try {
      const response = await this.apiClient.get(`/payments/status/${transactionId}`);
      
      return {
        transactionId: response.data.transaction_id,
        referenceNumber: response.data.reference_number,
        status: this.mapStatus(response.data.status),
        utrNumber: response.data.utr_number,
        charges: response.data.charges,
        processedAt: response.data.processed_at
      };
    } catch (error) {
      const axiosError = error as any;
      if (axiosError.response?.status === 404) {
        return null;
      }
      throw error;
    }
  }

  /**
   * Get account balance
   */
  async getAccountBalance(accountNumber: string): Promise<number> {
    try {
      const response = await this.apiClient.get(`/accounts/${accountNumber}/balance`);
      return response.data.available_balance;
    } catch (error) {
      const axiosError = error as any;
      logger.error('Failed to get account balance', {
        accountNumber: accountNumber.substring(-4),
        error: axiosError.response?.data || (error instanceof Error ? error.message : 'Unknown error')
      });
      throw error;
    }
  }

  /**
   * Get account details
   */
  async getAccountDetails(accountNumber: string): Promise<BoBAccount> {
    try {
      const response = await this.apiClient.get(`/accounts/${accountNumber}`);
      
      return {
        accountNumber: response.data.account_number,
        accountType: response.data.account_type,
        branchCode: response.data.branch_code,
        ifscCode: response.data.ifsc_code,
        accountHolderName: response.data.account_holder_name,
        balance: response.data.available_balance,
        currency: response.data.currency || 'INR'
      };
    } catch (error) {
      const axiosError = error as any;
      logger.error('Failed to get account details', {
        accountNumber: accountNumber.substring(-4),
        error: axiosError.response?.data || (error instanceof Error ? error.message : 'Unknown error')
      });
      throw error;
    }
  }

  /**
   * Get transaction history
   */
  async getTransactionHistory(inquiry: TransactionInquiry): Promise<BankTransaction[]> {
    try {
      const params: any = {
        limit: inquiry.limit || 50,
        offset: inquiry.offset || 0
      };

      if (inquiry.accountNumber) params.account_number = inquiry.accountNumber;
      if (inquiry.fromDate) params.from_date = inquiry.fromDate;
      if (inquiry.toDate) params.to_date = inquiry.toDate;
      if (inquiry.status) params.status = inquiry.status;
      if (inquiry.referenceNumber) params.reference_number = inquiry.referenceNumber;

      const response = await this.apiClient.get('/transactions', { params });

      return response.data.transactions.map((txn: any) => ({
        transactionId: txn.transaction_id,
        referenceNumber: txn.reference_number,
        utrNumber: txn.utr_number,
        accountNumber: txn.account_number,
        transactionType: txn.transaction_type,
        amount: txn.amount,
        currency: txn.currency,
        balance: txn.balance_after_transaction,
        valueDate: txn.value_date,
        transactionDate: txn.transaction_date,
        description: txn.description,
        beneficiaryName: txn.beneficiary_name,
        remitterName: txn.remitter_name,
        status: this.mapStatus(txn.status),
        charges: txn.charges,
        metadata: txn.additional_info
      }));
    } catch (error) {
      const axiosError = error as any;
      logger.error('Failed to get transaction history', {
        error: axiosError.response?.data || (error instanceof Error ? error.message : 'Unknown error')
      });
      throw error;
    }
  }

  /**
   * Handle webhook notification
   */
  async handleWebhook(payload: any, signature: string): Promise<void> {
    try {
      // Verify signature
      const expectedSignature = this.generateSignature(JSON.stringify(payload));
      if (signature !== expectedSignature) {
        throw new Error('Invalid webhook signature');
      }

      const eventType = payload.event_type;
      const transactionData = payload.data;

      logger.info('BoB webhook received', {
        eventType,
        transactionId: transactionData.transaction_id
      });

      switch (eventType) {
        case 'PAYMENT_COMPLETED':
          this.emit('paymentCompleted', transactionData);
          break;
        case 'PAYMENT_FAILED':
          this.emit('paymentFailed', transactionData);
          break;
        case 'PAYMENT_REVERSED':
          this.emit('paymentReversed', transactionData);
          break;
        case 'ACCOUNT_CREDITED':
          this.emit('accountCredited', transactionData);
          break;
        case 'ACCOUNT_DEBITED':
          this.emit('accountDebited', transactionData);
          break;
        default:
          logger.warn('Unknown webhook event type', { eventType });
      }
    } catch (error) {
      logger.error('Webhook handling failed', { error });
      throw error;
    }
  }

  /**
   * Perform payment reconciliation
   */
  async performReconciliation(
    fromDate: string,
    toDate: string,
    accountNumbers: string[]
  ): Promise<ReconciliationResult> {
    const jobId = `RECON_${Date.now()}`;
    const startTime = new Date().toISOString();
    
    try {
      logger.info('Starting payment reconciliation', {
        jobId,
        fromDate,
        toDate,
        accountCount: accountNumbers.length
      });

      let totalTransactions = 0;
      let matchedTransactions = 0;
      let totalAmount = 0;
      let matchedAmount = 0;
      const discrepancies: ReconciliationDiscrepancy[] = [];

      for (const accountNumber of accountNumbers) {
        // Get bank transactions
        const bankTransactions = await this.getTransactionHistory({
          accountNumber,
          fromDate,
          toDate,
          limit: 1000
        });

        // Get internal transactions (this would be from your database)
        const internalTransactions = await this.getInternalTransactions(
          accountNumber,
          fromDate,
          toDate
        );

        totalTransactions += bankTransactions.length;
        
        // Perform matching
        const matchResult = this.matchTransactions(bankTransactions, internalTransactions);
        matchedTransactions += matchResult.matched;
        
        // Calculate amounts
        bankTransactions.forEach(txn => totalAmount += Math.abs(txn.amount));
        matchResult.matchedBankTransactions.forEach(txn => matchedAmount += Math.abs(txn.amount));
        
        // Add discrepancies
        discrepancies.push(...matchResult.discrepancies);
      }

      const endTime = new Date().toISOString();
      const discrepancyAmount = totalAmount - matchedAmount;
      const discrepancyPercentage = totalAmount > 0 ? (discrepancyAmount / totalAmount) * 100 : 0;

      const result: ReconciliationResult = {
        jobId,
        startTime,
        endTime,
        totalTransactions,
        matchedTransactions,
        unmatchedTransactions: totalTransactions - matchedTransactions,
        discrepancies,
        summary: {
          totalAmount,
          matchedAmount,
          discrepancyAmount,
          discrepancyPercentage,
          riskScore: this.calculateRiskScore(discrepancies),
          recommendations: this.generateRecommendations(discrepancies)
        }
      };

      this.emit('reconciliationCompleted', result);
      
      logger.info('Payment reconciliation completed', {
        jobId,
        matchRate: `${((matchedTransactions / totalTransactions) * 100).toFixed(2)}%`,
        discrepancyAmount,
        riskScore: result.summary.riskScore
      });

      return result;
    } catch (error) {
      logger.error('Payment reconciliation failed', { jobId, error });
      throw error;
    }
  }

  /**
   * Map BoB status to internal status
   */
  private mapStatus(bobStatus: string): PaymentStatus {
    const statusMap: Record<string, PaymentStatus> = {
      'INITIATED': 'INITIATED',
      'IN_PROGRESS': 'PROCESSING',
      'SUCCESS': 'COMPLETED',
      'FAILED': 'FAILED',
      'CANCELLED': 'CANCELLED',
      'REVERSED': 'REVERSED',
      'PENDING_AUTHORIZATION': 'PENDING_APPROVAL'
    };
    
    return statusMap[bobStatus] || 'PROCESSING';
  }

  /**
   * Get internal transactions from database
   */
  private async getInternalTransactions(
    accountNumber: string,
    fromDate: string,
    toDate: string
  ): Promise<any[]> {
    // This would integrate with your database service
    // For now, returning empty array
    return [];
  }

  /**
   * Match bank transactions with internal transactions
   */
  private matchTransactions(bankTransactions: BankTransaction[], internalTransactions: any[]): {
    matched: number;
    matchedBankTransactions: BankTransaction[];
    discrepancies: ReconciliationDiscrepancy[];
  } {
    const matched = 0;
    const matchedBankTransactions: BankTransaction[] = [];
    const discrepancies: ReconciliationDiscrepancy[] = [];

    // Implement matching logic here
    // This is a simplified version - real implementation would be more complex

    return { matched, matchedBankTransactions, discrepancies };
  }

  /**
   * Calculate risk score based on discrepancies
   */
  private calculateRiskScore(discrepancies: ReconciliationDiscrepancy[]): number {
    let score = 0;
    discrepancies.forEach(disc => {
      switch (disc.severity) {
        case 'LOW': score += 1; break;
        case 'MEDIUM': score += 3; break;
        case 'HIGH': score += 7; break;
        case 'CRITICAL': score += 15; break;
      }
    });
    return Math.min(score, 100);
  }

  /**
   * Generate recommendations based on discrepancies
   */
  private generateRecommendations(discrepancies: ReconciliationDiscrepancy[]): string[] {
    const recommendations: string[] = [];
    
    if (discrepancies.length === 0) {
      recommendations.push('All transactions matched successfully');
    } else {
      recommendations.push(`Review ${discrepancies.length} discrepancies`);
      
      const criticalCount = discrepancies.filter(d => d.severity === 'CRITICAL').length;
      if (criticalCount > 0) {
        recommendations.push(`Immediate attention required for ${criticalCount} critical discrepancies`);
      }
    }
    
    return recommendations;
  }

  /**
   * Get connection status
   */
  getStatus(): {
    isInitialized: boolean;
    hasValidToken: boolean;
    environment: string;
    lastError?: string;
  } {
    return {
      isInitialized: this.isInitialized,
      hasValidToken: !!this.accessToken && !!this.tokenExpiresAt && this.tokenExpiresAt > new Date(),
      environment: this.credentials.environment,
    };
  }
}

// Export singleton instance with sandbox credentials
export const createBoBPaymentAdapter = (environment: 'sandbox' | 'production' = 'sandbox'): BoBPaymentAdapter => {
  const credentials: BoBCredentials = {
    clientId: process.env.BOB_CLIENT_ID || 'sandbox_client_12345',
    clientSecret: process.env.BOB_CLIENT_SECRET || 'sandbox_secret_abcde',
    apiKey: process.env.BOB_API_KEY || 'sandbox_api_key_xyz',
    environment,
    baseUrl: environment === 'production' 
      ? 'https://api.bankofbaroda.in/v1' 
      : 'https://sandbox-api.bankofbaroda.in/v1',
    webhookSecret: process.env.BOB_WEBHOOK_SECRET || 'sandbox_webhook_secret'
  };

  return new BoBPaymentAdapter(credentials);
};

export default BoBPaymentAdapter;
