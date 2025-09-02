/**
 * Unified Banking Service
 * Main service that provides unified banking operations across providers
 */

import crypto from 'crypto';
import { logger } from '@apent/common';
import {
  BankTxnResult,
  VirtualAccountResult,
  StatementResult,
  TaxChallanResult,
  AccountBalance,
  PaymentInitiationReq,
  VirtualAccountReq,
  StatementReq,
  TaxChallanReq,
  BankRequestMeta,
  PaymentMode
} from './bank.types';
import { BankRouter, createBankRouter } from './bank.router';
import { unifiedWebhookHandler, WebhookPayload, ProcessedWebhook } from './webhooks/unified.webhook';
import { bankTxnRepo } from './models/bank-txn.model';

export class BankingService {
  private readonly router: BankRouter;
  private readonly serviceLogger;

  constructor(router?: BankRouter) {
    this.router = router || createBankRouter();
    this.serviceLogger = logger.child({ service: 'unified-banking' });
    this.serviceLogger.info('Banking service initialized');
  }

  /**
   * Initiate a payment with automatic provider routing
   */
  async initiatePayment(params: {
    amount: number;
    mode: PaymentMode;
    beneficiary: {
      name: string;
      account: string;
      ifsc?: string;
      bankName?: string;
      email?: string;
      mobile?: string;
    };
    purpose?: string;
    narration?: string;
    customerRef?: string;
    valueDate?: Date;
    urgency?: "HIGH" | "NORMAL" | "LOW";
    forceProvider?: "HDFC" | "BOB";
    userId?: string;
    metadata?: Record<string, any>;
  }): Promise<BankTxnResult> {
    
    const idempotencyKey = params.customerRef || this.generateIdempotencyKey();
    
    const request: PaymentInitiationReq = {
      amount: params.amount,
      currency: "INR",
      mode: params.mode,
      beneficiary: params.beneficiary,
      purpose: params.purpose,
      narration: params.narration,
      customerRef: params.customerRef,
      valueDate: params.valueDate,
      urgency: params.urgency,
      metadata: params.metadata,
      meta: {
        idempotencyKey,
        forceProvider: params.forceProvider,
        userId: params.userId,
        clientRef: params.customerRef,
        correlationId: this.generateCorrelationId()
      }
    };

    this.serviceLogger.info('Initiating payment', {
      amount: params.amount,
      mode: params.mode,
      beneficiary: params.beneficiary.name,
      idempotencyKey,
      forceProvider: params.forceProvider
    });

    return this.router.initiatePayment(request);
  }

  /**
   * Create a virtual account for collections
   */
  async createVirtualAccount(params: {
    customerName: string;
    customerRef: string;
    amount?: number;
    description?: string;
    validUntil?: Date;
    allowPartialPayments?: boolean;
    maxPayments?: number;
    notificationUrls?: string[];
    forceProvider?: "HDFC" | "BOB";
    userId?: string;
    metadata?: Record<string, any>;
  }): Promise<VirtualAccountResult> {
    
    const idempotencyKey = this.generateIdempotencyKey(`va_${params.customerRef}`);
    
    const request: VirtualAccountReq = {
      customerName: params.customerName,
      customerRef: params.customerRef,
      amount: params.amount,
      description: params.description,
      validUntil: params.validUntil,
      allowPartialPayments: params.allowPartialPayments,
      maxPayments: params.maxPayments,
      notificationUrls: params.notificationUrls,
      metadata: params.metadata,
      meta: {
        idempotencyKey,
        forceProvider: params.forceProvider,
        userId: params.userId,
        correlationId: this.generateCorrelationId()
      }
    };

    this.serviceLogger.info('Creating virtual account', {
      customerName: params.customerName,
      customerRef: params.customerRef,
      amount: params.amount,
      idempotencyKey,
      forceProvider: params.forceProvider
    });

    return this.router.createVirtualAccount(request);
  }

  /**
   * Fetch account statement
   */
  async fetchStatement(params: {
    accountNumber: string;
    fromDate: Date;
    toDate: Date;
    format?: "JSON" | "PDF" | "CSV" | "XLS";
    includeNarration?: boolean;
    transactionType?: "CREDIT" | "DEBIT" | "ALL";
    forceProvider?: "HDFC" | "BOB";
    userId?: string;
  }): Promise<StatementResult> {
    
    const idempotencyKey = this.generateIdempotencyKey(
      `stmt_${params.accountNumber}_${params.fromDate.toISOString().split('T')[0]}_${params.toDate.toISOString().split('T')[0]}`
    );
    
    const request: StatementReq = {
      accountNumber: params.accountNumber,
      fromDate: params.fromDate,
      toDate: params.toDate,
      format: params.format,
      includeNarration: params.includeNarration,
      transactionType: params.transactionType,
      meta: {
        idempotencyKey,
        forceProvider: params.forceProvider,
        userId: params.userId,
        correlationId: this.generateCorrelationId()
      }
    };

    this.serviceLogger.info('Fetching statement', {
      accountNumber: params.accountNumber,
      fromDate: params.fromDate,
      toDate: params.toDate,
      format: params.format,
      forceProvider: params.forceProvider
    });

    return this.router.fetchStatement(request);
  }

  /**
   * Create tax challan
   */
  async createTaxChallan(params: {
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
    forceProvider?: "HDFC" | "BOB";
    userId?: string;
  }): Promise<TaxChallanResult> {
    
    const idempotencyKey = this.generateIdempotencyKey(
      `challan_${params.panNumber}_${params.assessmentYear}_${Date.now()}`
    );
    
    const request: TaxChallanReq = {
      challanType: params.challanType,
      taxType: params.taxType,
      amount: params.amount,
      assessmentYear: params.assessmentYear,
      panNumber: params.panNumber,
      tanNumber: params.tanNumber,
      address: params.address,
      bankBranch: params.bankBranch,
      meta: {
        idempotencyKey,
        forceProvider: params.forceProvider,
        userId: params.userId,
        correlationId: this.generateCorrelationId()
      }
    };

    this.serviceLogger.info('Creating tax challan', {
      challanType: params.challanType,
      amount: params.amount,
      panNumber: params.panNumber,
      assessmentYear: params.assessmentYear,
      forceProvider: params.forceProvider
    });

    return this.router.createTaxChallan(request);
  }

  /**
   * Get account balance
   */
  async getAccountBalance(params: {
    accountNumber: string;
    forceProvider?: "HDFC" | "BOB";
    userId?: string;
  }): Promise<AccountBalance> {
    
    const idempotencyKey = this.generateIdempotencyKey(`balance_${params.accountNumber}_${Date.now()}`);
    
    const meta: BankRequestMeta = {
      idempotencyKey,
      forceProvider: params.forceProvider,
      userId: params.userId,
      correlationId: this.generateCorrelationId()
    };

    this.serviceLogger.info('Getting account balance', {
      accountNumber: params.accountNumber,
      forceProvider: params.forceProvider
    });

    return this.router.getAccountBalance(params.accountNumber, meta);
  }

  /**
   * Get payment status
   */
  async getPaymentStatus(params: {
    providerRef?: string;
    customerRef?: string;
    provider?: "HDFC" | "BOB";
  }): Promise<BankTxnResult> {
    
    if (!params.providerRef && !params.customerRef) {
      throw new Error('Either providerRef or customerRef must be provided');
    }

    this.serviceLogger.info('Getting payment status', {
      providerRef: params.providerRef,
      customerRef: params.customerRef,
      provider: params.provider
    });

    return this.router.getPaymentStatus(
      params.providerRef!,
      params.provider,
      params.customerRef
    );
  }

  /**
   * Process incoming webhook
   */
  async processWebhook(params: {
    provider: "HDFC" | "BOB";
    signature: string;
    headers: Record<string, string>;
    body: any;
  }): Promise<ProcessedWebhook> {
    
    const webhookPayload: WebhookPayload = {
      provider: params.provider,
      signature: params.signature,
      headers: params.headers,
      body: params.body,
      timestamp: new Date()
    };

    this.serviceLogger.info('Processing webhook', {
      provider: params.provider,
      signature: params.signature ? 'present' : 'missing'
    });

    // Validate webhook signature
    const isValid = unifiedWebhookHandler.validateWebhookSignature(webhookPayload);
    if (!isValid) {
      this.serviceLogger.warn('Invalid webhook signature', { provider: params.provider });
      throw new Error('Invalid webhook signature');
    }

    return unifiedWebhookHandler.processWebhook(webhookPayload);
  }

  /**
   * Get routing and transaction statistics
   */
  async getStats(): Promise<{
    routing: any;
    transactions: any;
    providers: Record<"HDFC" | "BOB", { healthy: boolean; supported_ops: string[] }>;
  }> {
    const routingStats = await this.router.getRoutingStats();
    
    return {
      routing: routingStats,
      transactions: routingStats.transactions,
      providers: routingStats.providers
    };
  }

  /**
   * Health check all providers
   */
  async healthCheck(): Promise<{
    overall: boolean;
    providers: Record<"HDFC" | "BOB", boolean>;
  }> {
    const providers = await this.router.healthCheck();
    const overall = Object.values(providers).some(healthy => healthy);

    return { overall, providers };
  }

  /**
   * Get transaction history for audit and monitoring
   */
  async getTransactionHistory(params: {
    provider?: "HDFC" | "BOB";
    status?: "PENDING" | "SUCCESS" | "FAILED" | "CANCELLED" | "UNKNOWN" | "PROCESSING";
    decision?: "PRIMARY" | "FALLBACK" | "FORCED";
    limit?: number;
  } = {}): Promise<any[]> {
    
    if (params.provider) {
      return bankTxnRepo.findByProvider(params.provider, params.limit);
    }
    
    if (params.status) {
      return bankTxnRepo.findByStatus(params.status, params.limit);
    }
    
    if (params.decision) {
      return bankTxnRepo.findByDecision(params.decision, params.limit);
    }

    // Return general stats
    return [await bankTxnRepo.getStats()];
  }

  // Utility methods
  private generateIdempotencyKey(suffix?: string): string {
    const timestamp = Date.now();
    const random = crypto.randomBytes(8).toString('hex');
    return suffix ? `${suffix}_${timestamp}_${random}` : `txn_${timestamp}_${random}`;
  }

  private generateCorrelationId(): string {
    return `cor_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
  }

  /**
   * Update provider configuration
   */
  updateProviderConfig(provider: "HDFC" | "BOB", config: any): void {
    this.router.updateProviderConfig(provider, config);
    this.serviceLogger.info(`Updated ${provider} configuration`);
  }

  /**
   * Get provider instance for advanced operations
   */
  getProviderInstance(provider: "HDFC" | "BOB") {
    return this.router.getProvider(provider);
  }
}

// Export singleton instance
export const bankingService = new BankingService();

// Also export class for custom instances
export default BankingService;
