/**
 * Banking Router
 * Implements HDFC primary, BoB fallback routing with idempotency and auditing
 */

import crypto from 'crypto';
import { logger } from '@apent/common';
import {
  BankOperation,
  BankProvider,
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
  NotSupportedError,
  ProviderError,
  IdempotencyConflictError,
  ValidationError,
  ProviderDecision,
  TransactionStatus
} from './bank.types';
import { BankingProvider } from './banking.provider';
import { HDFCAdapter } from './providers/hdfc.adapter';
import { BOBAdapter } from './providers/bob.adapter';
import { isOperationSupported, getPrimaryProvider, getNextProvider } from './bank.capabilities';
import { bankTxnRepo, recordToResult, BankTxnRecord } from './models/bank-txn.model';

export interface BankRouterConfig {
  hdfc: {
    baseUrl: string;
    clientId: string;
    clientSecret: string;
    apiKey?: string;
    timeout?: number;
    environment: 'SANDBOX' | 'PRODUCTION';
    webhookSecret?: string;
    accountNumber: string;
    corporateId?: string;
  };
  bob: {
    apiUrl: string;
    clientId: string;
    clientSecret: string;
    timeout?: number;
    retryAttempts?: number;
    webhookSecret: string;
    accountNumber: string;
    corporateId?: string;
  };
  defaultTimeout?: number;
  enableFallback?: boolean;
  maxRetryAttempts?: number;
}

export class BankRouter {
  private readonly providers: Map<BankProvider, BankingProvider> = new Map();
  private readonly routerLogger;
  private readonly config: BankRouterConfig;

  constructor(config: BankRouterConfig) {
    this.config = config;
    this.routerLogger = logger.child({ service: 'bank-router' });

    // Initialize providers
    this.initializeProviders();
  }

  private initializeProviders(): void {
    try {
      // Initialize HDFC adapter
      const hdfcAdapter = new HDFCAdapter(this.config.hdfc);
      this.providers.set('HDFC', hdfcAdapter);
      this.routerLogger.info('HDFC provider initialized');

      // Initialize BOB adapter  
      const bobAdapter = new BOBAdapter(this.config.bob);
      this.providers.set('BOB', bobAdapter);
      this.routerLogger.info('BOB provider initialized');

    } catch (error: any) {
      this.routerLogger.error('Failed to initialize banking providers', { error: error.message });
      throw error;
    }
  }

  /**
   * Route payment initiation with fallback logic
   */
  async initiatePayment(req: PaymentInitiationReq): Promise<BankTxnResult> {
    const operation: BankOperation = `PAYMENT_${req.mode}`;
    return this.routeBankOp(operation, req, req.meta, async (provider) => {
      return provider.initiatePayment(req);
    });
  }

  /**
   * Route virtual account creation
   */
  async createVirtualAccount(req: VirtualAccountReq): Promise<VirtualAccountResult> {
    const operation: BankOperation = 'COLLECTION_CREATE_VIRTUAL_ACCOUNT';
    const result = await this.routeBankOp(operation, req, req.meta, async (provider) => {
      return provider.createVirtualAccount(req);
    });

    // Convert BankTxnResult to VirtualAccountResult
    // This is a simplified conversion - in practice, virtual account operations 
    // might need different handling
    return result as any as VirtualAccountResult;
  }

  /**
   * Route statement fetch
   */
  async fetchStatement(req: StatementReq): Promise<StatementResult> {
    const operation: BankOperation = 'STATEMENT_FETCH';
    const result = await this.routeBankOp(operation, req, req.meta, async (provider) => {
      return provider.fetchStatement(req);
    });

    return result as any as StatementResult;
  }

  /**
   * Route tax challan creation
   */
  async createTaxChallan(req: TaxChallanReq): Promise<TaxChallanResult> {
    const operation: BankOperation = 'TAX_CHALLAN_CREATE';
    const result = await this.routeBankOp(operation, req, req.meta, async (provider) => {
      return provider.createTaxChallan(req);
    });

    return result as any as TaxChallanResult;
  }

  /**
   * Get account balance (tries HDFC first, falls back to BOB)
   */
  async getAccountBalance(accountNumber: string, meta: BankRequestMeta): Promise<AccountBalance> {
    const operation: BankOperation = 'ACCOUNT_BALANCE';
    
    // Create a minimal request-like object for consistency
    const req = { accountNumber, meta };
    
    const result = await this.routeBankOp(operation, req, meta, async (provider) => {
      return provider.getAccountBalance(accountNumber);
    });

    return result as any as AccountBalance;
  }

  /**
   * Get payment status from any provider
   */
  async getPaymentStatus(providerRef: string, provider?: BankProvider, customerRef?: string): Promise<BankTxnResult> {
    if (provider) {
      // Direct provider query
      const providerInstance = this.providers.get(provider);
      if (!providerInstance) {
        throw new Error(`Provider ${provider} not available`);
      }
      return providerInstance.getPaymentStatus(providerRef, customerRef);
    }

    // Try both providers
    for (const [providerName, providerInstance] of this.providers) {
      try {
        return await providerInstance.getPaymentStatus(providerRef, customerRef);
      } catch (error: any) {
        this.routerLogger.warn(`Payment status check failed for ${providerName}`, {
          providerRef,
          error: error.message
        });
      }
    }

    throw new Error(`Payment status not found for reference ${providerRef}`);
  }

  /**
   * Core routing logic with fallback and idempotency
   */
  private async routeBankOp<T, R>(
    operation: BankOperation,
    payload: T,
    meta: BankRequestMeta,
    providerCall: (provider: BankingProvider) => Promise<R>
  ): Promise<R> {
    const startTime = Date.now();
    const correlationId = meta.correlationId || this.generateCorrelationId();

    this.routerLogger.info('Bank operation routing started', {
      operation,
      idempotencyKey: meta.idempotencyKey,
      correlationId,
      forceProvider: meta.forceProvider
    });

    // Validate idempotency key
    this.validateIdempotencyKey(meta.idempotencyKey);

    try {
      // 1. Check for existing transaction (idempotency guard)
      const existingTxn = await bankTxnRepo.findByOpAndIdk(operation, meta.idempotencyKey);
      if (existingTxn) {
        this.routerLogger.info('Idempotent request - returning existing result', {
          operation,
          idempotencyKey: meta.idempotencyKey,
          existingStatus: existingTxn.status,
          existingProvider: existingTxn.provider
        });

        if (existingTxn.status === 'PENDING') {
          throw new IdempotencyConflictError(meta.idempotencyKey, existingTxn.status);
        }

        return recordToResult(existingTxn) as any as R;
      }

      // 2. Determine provider routing
      if (meta.forceProvider) {
        return await this.executeWithProvider(
          meta.forceProvider,
          operation,
          payload,
          meta,
          providerCall,
          'FORCED'
        );
      }

      // 3. Primary provider attempt (HDFC)
      try {
        return await this.executeWithProvider(
          'HDFC',
          operation,
          payload,
          meta,
          providerCall,
          'PRIMARY'
        );
      } catch (error: any) {
        // Only fallback on NOT_SUPPORTED errors from HDFC
        if (error instanceof NotSupportedError && this.config.enableFallback !== false) {
          this.routerLogger.info('HDFC does not support operation, falling back to BOB', {
            operation,
            error: error.message,
            idempotencyKey: meta.idempotencyKey
          });

          // 4. Fallback provider attempt (BOB)
          return await this.executeWithProvider(
            'BOB',
            operation,
            payload,
            meta,
            providerCall,
            'FALLBACK'
          );
        }

        // Don't fallback on other error types (auth, validation, insufficient funds)
        throw error;
      }

    } catch (error: any) {
      const processingTime = Date.now() - startTime;
      
      this.routerLogger.error('Bank operation routing failed', {
        operation,
        idempotencyKey: meta.idempotencyKey,
        correlationId,
        error: error.message,
        processingTime
      });

      // Record the error in transaction log
      try {
        await bankTxnRepo.updateError(
          meta.idempotencyKey,
          operation,
          error.code || 'UNKNOWN_ERROR',
          error.message,
          { correlationId, processingTime, error: error.toString() }
        );
      } catch (recordError: any) {
        this.routerLogger.error('Failed to record error in transaction log', {
          recordError: recordError.message
        });
      }

      throw error;
    }
  }

  /**
   * Execute operation with specific provider
   */
  private async executeWithProvider<T, R>(
    providerName: BankProvider,
    operation: BankOperation,
    payload: T,
    meta: BankRequestMeta,
    providerCall: (provider: BankingProvider) => Promise<R>,
    decision: ProviderDecision
  ): Promise<R> {
    const provider = this.providers.get(providerName);
    if (!provider) {
      throw new Error(`Provider ${providerName} not available`);
    }

    // Check if provider supports the operation
    if (!provider.supports(operation)) {
      throw new NotSupportedError(operation, providerName);
    }

    // Record transaction attempt
    await bankTxnRepo.insert({
      op: operation,
      idempotencyKey: meta.idempotencyKey,
      provider: providerName,
      decision,
      status: 'PENDING',
      customerRef: meta.clientRef,
      payloadJson: payload
    });

    const startTime = Date.now();

    try {
      // Execute the provider call
      const result = await providerCall(provider);
      const processingTime = Date.now() - startTime;

      // Update transaction with successful result
      await bankTxnRepo.updateOutcome(meta.idempotencyKey, operation, {
        status: 'SUCCESS',
        providerRef: (result as any)?.providerRef || 'COMPLETED',
        processingTime,
        raw: result
      });

      this.routerLogger.info('Bank operation completed successfully', {
        operation,
        provider: providerName,
        decision,
        idempotencyKey: meta.idempotencyKey,
        processingTime
      });

      return result;

    } catch (error: any) {
      const processingTime = Date.now() - startTime;

      // Update transaction with error
      await bankTxnRepo.updateOutcome(meta.idempotencyKey, operation, {
        status: 'FAILED',
        processingTime,
        raw: { error: error.message, code: error.code }
      });

      this.routerLogger.error('Bank operation failed', {
        operation,
        provider: providerName,
        decision,
        idempotencyKey: meta.idempotencyKey,
        error: error.message,
        processingTime
      });

      throw error;
    }
  }

  /**
   * Health check all providers
   */
  async healthCheck(): Promise<Record<BankProvider, boolean>> {
    const results: Record<string, boolean> = {};

    for (const [providerName, provider] of this.providers) {
      try {
        results[providerName] = await provider.healthCheck();
      } catch (error: any) {
        this.routerLogger.warn(`Health check failed for ${providerName}`, { error: error.message });
        results[providerName] = false;
      }
    }

    return results as Record<BankProvider, boolean>;
  }

  /**
   * Get routing statistics
   */
  async getRoutingStats(): Promise<{
    transactions: any;
    providers: Record<BankProvider, { healthy: boolean; supported_ops: string[] }>;
  }> {
    const txnStats = await bankTxnRepo.getStats();
    const providerStats: Record<string, any> = {};

    for (const [providerName, provider] of this.providers) {
      providerStats[providerName] = {
        healthy: provider.isHealthy,
        supported_ops: [] // Would need to enumerate all operations
      };
    }

    return {
      transactions: txnStats,
      providers: providerStats as Record<BankProvider, { healthy: boolean; supported_ops: string[] }>
    };
  }

  /**
   * Validate webhook from any provider
   */
  validateWebhook(payload: any, signature: string, headers: Record<string, string>): {
    valid: boolean;
    provider?: BankProvider;
  } {
    for (const [providerName, provider] of this.providers) {
      try {
        if (provider.validateWebhook(payload, signature, headers)) {
          return { valid: true, provider: providerName };
        }
      } catch (error: any) {
        this.routerLogger.debug(`Webhook validation failed for ${providerName}`, {
          error: error.message
        });
      }
    }

    return { valid: false };
  }

  // Utility methods
  private validateIdempotencyKey(key: string): void {
    if (!key || key.length < 10 || key.length > 128) {
      throw new ValidationError('idempotencyKey', key, 'must be between 10-128 characters');
    }
  }

  private generateCorrelationId(): string {
    return `bank_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  }

  /**
   * Get provider instance (for advanced usage)
   */
  getProvider(provider: BankProvider): BankingProvider | undefined {
    return this.providers.get(provider);
  }

  /**
   * Update provider configuration
   */
  updateProviderConfig(provider: BankProvider, config: any): void {
    const providerInstance = this.providers.get(provider);
    if (providerInstance) {
      providerInstance.updateConfig(config);
      this.routerLogger.info(`Updated configuration for ${provider}`);
    } else {
      throw new Error(`Provider ${provider} not found`);
    }
  }
}

// Convenience function to create router with environment configuration
export function createBankRouter(): BankRouter {
  const config: BankRouterConfig = {
    hdfc: {
      baseUrl: process.env.HDFC_BASE_URL || 'https://api-sandbox.hdfcbank.com',
      clientId: process.env.HDFC_CLIENT_ID || '',
      clientSecret: process.env.HDFC_CLIENT_SECRET || '',
      apiKey: process.env.HDFC_API_KEY,
      timeout: parseInt(process.env.HDFC_TIMEOUT || '30000'),
      environment: (process.env.HDFC_ENVIRONMENT as 'SANDBOX' | 'PRODUCTION') || 'SANDBOX',
      webhookSecret: process.env.HDFC_WEBHOOK_SECRET,
      accountNumber: process.env.HDFC_ACCOUNT_NUMBER || '',
      corporateId: process.env.HDFC_CORPORATE_ID
    },
    bob: {
      apiUrl: process.env.BOB_API_URL || 'https://api.bankofbaroda.in',
      clientId: process.env.BOB_CLIENT_ID || '',
      clientSecret: process.env.BOB_CLIENT_SECRET || '',
      timeout: parseInt(process.env.BOB_TIMEOUT || '30000'),
      retryAttempts: parseInt(process.env.BOB_RETRY_ATTEMPTS || '3'),
      webhookSecret: process.env.BOB_WEBHOOK_SECRET || '',
      accountNumber: process.env.BOB_ACCOUNT_NUMBER || '',
      corporateId: process.env.BOB_CORPORATE_ID
    },
    enableFallback: process.env.BANK_ENABLE_FALLBACK !== 'false',
    maxRetryAttempts: parseInt(process.env.BANK_MAX_RETRY_ATTEMPTS || '3')
  };

  return new BankRouter(config);
}
