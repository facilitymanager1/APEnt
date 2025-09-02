/**
 * Banking Provider Interface
 * Standard interface that all banking providers must implement
 */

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
  BankResponse
} from './bank.types';

export interface BankingProvider {
  readonly name: BankProvider;
  readonly isHealthy: boolean;

  // Capability checking
  supports(operation: BankOperation): boolean;
  
  // Health check
  healthCheck(): Promise<boolean>;
  
  // Payment operations
  initiatePayment(req: PaymentInitiationReq): Promise<BankTxnResult>;
  getPaymentStatus(providerRef: string, customerRef?: string): Promise<BankTxnResult>;
  
  // Virtual account operations
  createVirtualAccount(req: VirtualAccountReq): Promise<VirtualAccountResult>;
  updateVirtualAccount(accountId: string, updates: Partial<VirtualAccountReq>): Promise<VirtualAccountResult>;
  deleteVirtualAccount(accountId: string): Promise<boolean>;
  getVirtualAccountStatus(accountId: string): Promise<VirtualAccountResult>;
  
  // Statement operations
  fetchStatement(req: StatementReq): Promise<StatementResult>;
  downloadStatement(req: StatementReq & { format: "PDF" | "CSV" | "XLS" }): Promise<{ downloadUrl: string }>;
  
  // Account operations
  getAccountBalance(accountNumber: string): Promise<AccountBalance>;
  
  // Tax operations
  createTaxChallan(req: TaxChallanReq): Promise<TaxChallanResult>;
  getTaxChallanStatus(challanId: string): Promise<TaxChallanResult>;
  
  // Transaction inquiry
  getTransactionStatus(reference: string, type: 'CUSTOMER_REF' | 'PROVIDER_REF' | 'UTR'): Promise<BankTxnResult>;
  
  // Provider-specific webhook validation
  validateWebhook(payload: any, signature: string, headers: Record<string, string>): boolean;
  
  // Provider configuration
  updateConfig(config: any): void;
  getConfig(): any;
}

// Base provider class with common functionality
export abstract class BaseBankingProvider implements BankingProvider {
  abstract readonly name: BankProvider;
  protected _isHealthy: boolean = false;
  protected _lastHealthCheck: Date | null = null;
  protected _config: any;

  constructor(config: any) {
    this._config = config;
  }

  get isHealthy(): boolean {
    return this._isHealthy;
  }

  // Abstract methods that must be implemented by providers
  abstract supports(operation: BankOperation): boolean;
  abstract healthCheck(): Promise<boolean>;
  abstract initiatePayment(req: PaymentInitiationReq): Promise<BankTxnResult>;
  abstract getPaymentStatus(providerRef: string, customerRef?: string): Promise<BankTxnResult>;
  abstract createVirtualAccount(req: VirtualAccountReq): Promise<VirtualAccountResult>;
  abstract updateVirtualAccount(accountId: string, updates: Partial<VirtualAccountReq>): Promise<VirtualAccountResult>;
  abstract deleteVirtualAccount(accountId: string): Promise<boolean>;
  abstract getVirtualAccountStatus(accountId: string): Promise<VirtualAccountResult>;
  abstract fetchStatement(req: StatementReq): Promise<StatementResult>;
  abstract downloadStatement(req: StatementReq & { format: "PDF" | "CSV" | "XLS" }): Promise<{ downloadUrl: string }>;
  abstract getAccountBalance(accountNumber: string): Promise<AccountBalance>;
  abstract createTaxChallan(req: TaxChallanReq): Promise<TaxChallanResult>;
  abstract getTaxChallanStatus(challanId: string): Promise<TaxChallanResult>;
  abstract getTransactionStatus(reference: string, type: 'CUSTOMER_REF' | 'PROVIDER_REF' | 'UTR'): Promise<BankTxnResult>;
  abstract validateWebhook(payload: any, signature: string, headers: Record<string, string>): boolean;

  // Common methods with default implementations
  updateConfig(config: any): void {
    this._config = { ...this._config, ...config };
  }

  getConfig(): any {
    return { ...this._config };
  }

  protected async performHealthCheck(): Promise<boolean> {
    try {
      this._isHealthy = await this.healthCheck();
      this._lastHealthCheck = new Date();
      return this._isHealthy;
    } catch (error) {
      this._isHealthy = false;
      this._lastHealthCheck = new Date();
      return false;
    }
  }

  protected shouldPerformHealthCheck(): boolean {
    if (!this._lastHealthCheck) return true;
    const timeSinceLastCheck = Date.now() - this._lastHealthCheck.getTime();
    return timeSinceLastCheck > 30000; // 30 seconds
  }

  // Utility method for creating standardized responses
  protected createResponse<T>(success: boolean, data?: T, error?: any): BankResponse<T> {
    const startTime = Date.now();
    return {
      success,
      data,
      error,
      provider: this.name,
      processingTime: Date.now() - startTime
    };
  }

  // Common validation helpers
  protected validateIdempotencyKey(key: string): void {
    if (!key || key.length < 10) {
      throw new Error('Idempotency key must be at least 10 characters long');
    }
  }

  protected validateAmount(amount: number): void {
    if (!amount || amount <= 0) {
      throw new Error('Amount must be positive');
    }
    if (amount > 10000000) { // 1 crore limit
      throw new Error('Amount exceeds maximum limit');
    }
  }

  protected validateAccountNumber(accountNumber: string): void {
    if (!accountNumber || !/^\d{9,18}$/.test(accountNumber)) {
      throw new Error('Invalid account number format');
    }
  }

  protected validateIFSC(ifsc: string): void {
    if (!ifsc || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      throw new Error('Invalid IFSC code format');
    }
  }

  // Retry mechanism for failed operations
  protected async retry<T>(
    operation: () => Promise<T>,
    attempts: number = 3,
    backoffMs: number = 1000
  ): Promise<T> {
    let lastError: any;
    
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await operation();
      } catch (error: any) {
        lastError = error;
        
        if (attempt === attempts) {
          break;
        }
        
        // Don't retry on certain error types
        if (error.code === 'VALIDATION_ERROR' || error.code === 'AUTH_ERROR') {
          break;
        }
        
        await new Promise(resolve => setTimeout(resolve, backoffMs * attempt));
      }
    }
    
    throw lastError;
  }
}
