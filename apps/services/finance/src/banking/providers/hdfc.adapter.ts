/**
 * HDFC Banking Provider Adapter
 * Implements HDFC Bank API integration
 */

import axios, { AxiosInstance } from 'axios';
import crypto from 'crypto';
import { logger } from '@apent/common';
import {
  BankOperation,
  BankTxnResult,
  VirtualAccountResult,
  StatementResult,
  TaxChallanResult,
  AccountBalance,
  PaymentInitiationReq,
  VirtualAccountReq,
  StatementReq,
  TaxChallanReq,
  NotSupportedError,
  ProviderError,
  ValidationError,
  TransactionStatus
} from '../bank.types';
import { BaseBankingProvider } from '../banking.provider';
import { isOperationSupported } from '../bank.capabilities';

export interface HDFCConfig {
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  apiKey?: string;
  timeout?: number;
  retryAttempts?: number;
  environment: 'SANDBOX' | 'PRODUCTION';
  webhookSecret?: string;
  accountNumber: string;
  corporateId?: string;
  userId?: string;
}

export class HDFCAdapter extends BaseBankingProvider {
  readonly name = 'HDFC' as const;
  private readonly httpClient: AxiosInstance;
  private readonly config: HDFCConfig;
  private readonly adapterLogger;
  private accessToken: string | null = null;
  private tokenExpiry: Date | null = null;

  constructor(config: HDFCConfig) {
    super(config);
    this.config = config;
    this.adapterLogger = logger.child({ service: 'hdfc-adapter' });

    this.httpClient = axios.create({
      baseURL: config.baseUrl,
      timeout: config.timeout || 30000,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-API-Key': config.apiKey
      }
    });

    // Add request/response interceptors
    this.setupInterceptors();
  }

  supports(operation: BankOperation): boolean {
    return isOperationSupported('HDFC', operation);
  }

  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.httpClient.get('/health');
      return response.status === 200;
    } catch (error: any) {
      this.adapterLogger.warn('HDFC health check failed', { error: error.message });
      return false;
    }
  }

  async initiatePayment(req: PaymentInitiationReq): Promise<BankTxnResult> {
    this.adapterLogger.info('Initiating HDFC payment', {
      idempotencyKey: req.meta.idempotencyKey,
      amount: req.amount,
      mode: req.mode
    });

    if (!this.supports(`PAYMENT_${req.mode}`)) {
      throw new NotSupportedError(`PAYMENT_${req.mode}`, 'HDFC');
    }

    this.validateAmount(req.amount);
    this.validateAccountNumber(req.beneficiary.account);
    
    if (req.beneficiary.ifsc) {
      this.validateIFSC(req.beneficiary.ifsc);
    }

    try {
      await this.ensureValidToken();

      const payload = {
        corporateId: this.config.corporateId,
        debitAccount: this.config.accountNumber,
        beneficiaryAccount: req.beneficiary.account,
        beneficiaryName: req.beneficiary.name,
        beneficiaryIFSC: req.beneficiary.ifsc,
        amount: req.amount,
        currency: req.currency,
        paymentMode: req.mode,
        purpose: req.purpose || 'Payment',
        narration: req.narration || req.purpose || 'Payment',
        customerReference: req.meta.idempotencyKey,
        valueDate: req.valueDate?.toISOString().split('T')[0],
        urgency: req.urgency || 'NORMAL'
      };

      const response = await this.httpClient.post('/payments/initiate', payload, {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'X-Idempotency-Key': req.meta.idempotencyKey
        }
      });

      return this.mapPaymentResponse(response.data);
    } catch (error: any) {
      this.adapterLogger.error('HDFC payment initiation failed', {
        error: error.message,
        idempotencyKey: req.meta.idempotencyKey
      });

      if (error.response?.status === 400 && error.response?.data?.code === 'OPERATION_NOT_SUPPORTED') {
        throw new NotSupportedError(`PAYMENT_${req.mode}`, 'HDFC');
      }

      throw new ProviderError(
        'HDFC',
        error.response?.data?.code || 'PAYMENT_FAILED',
        error.response?.data?.message || error.message,
        error.response?.status,
        error.response?.data
      );
    }
  }

  async getPaymentStatus(providerRef: string, customerRef?: string): Promise<BankTxnResult> {
    try {
      await this.ensureValidToken();

      const queryParam = providerRef ? `providerRef=${providerRef}` : `customerRef=${customerRef}`;
      const response = await this.httpClient.get(`/payments/status?${queryParam}`, {
        headers: { 'Authorization': `Bearer ${this.accessToken}` }
      });

      return this.mapPaymentResponse(response.data);
    } catch (error: any) {
      throw new ProviderError(
        'HDFC',
        'STATUS_CHECK_FAILED',
        error.response?.data?.message || error.message,
        error.response?.status,
        error.response?.data
      );
    }
  }

  async createVirtualAccount(req: VirtualAccountReq): Promise<VirtualAccountResult> {
    this.adapterLogger.info('Creating HDFC virtual account', {
      customerRef: req.customerRef,
      idempotencyKey: req.meta.idempotencyKey
    });

    if (!this.supports('COLLECTION_CREATE_VIRTUAL_ACCOUNT')) {
      throw new NotSupportedError('COLLECTION_CREATE_VIRTUAL_ACCOUNT', 'HDFC');
    }

    try {
      await this.ensureValidToken();

      const payload = {
        corporateId: this.config.corporateId,
        customerName: req.customerName,
        customerReference: req.customerRef,
        amount: req.amount,
        description: req.description,
        validUntil: req.validUntil?.toISOString(),
        allowPartialPayments: req.allowPartialPayments !== false,
        maxPayments: req.maxPayments,
        notificationUrls: req.notificationUrls
      };

      const response = await this.httpClient.post('/collections/virtual-accounts', payload, {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'X-Idempotency-Key': req.meta.idempotencyKey
        }
      });

      return this.mapVirtualAccountResponse(response.data);
    } catch (error: any) {
      this.adapterLogger.error('HDFC virtual account creation failed', {
        error: error.message,
        customerRef: req.customerRef
      });

      if (error.response?.status === 400 && error.response?.data?.code === 'OPERATION_NOT_SUPPORTED') {
        throw new NotSupportedError('COLLECTION_CREATE_VIRTUAL_ACCOUNT', 'HDFC');
      }

      throw new ProviderError(
        'HDFC',
        error.response?.data?.code || 'VIRTUAL_ACCOUNT_CREATION_FAILED',
        error.response?.data?.message || error.message,
        error.response?.status,
        error.response?.data
      );
    }
  }

  async updateVirtualAccount(accountId: string, updates: Partial<VirtualAccountReq>): Promise<VirtualAccountResult> {
    if (!this.supports('COLLECTION_UPDATE_VIRTUAL_ACCOUNT')) {
      throw new NotSupportedError('COLLECTION_UPDATE_VIRTUAL_ACCOUNT', 'HDFC');
    }

    try {
      await this.ensureValidToken();

      const response = await this.httpClient.patch(`/collections/virtual-accounts/${accountId}`, updates, {
        headers: { 'Authorization': `Bearer ${this.accessToken}` }
      });

      return this.mapVirtualAccountResponse(response.data);
    } catch (error: any) {
      throw new ProviderError(
        'HDFC',
        'VIRTUAL_ACCOUNT_UPDATE_FAILED',
        error.response?.data?.message || error.message,
        error.response?.status,
        error.response?.data
      );
    }
  }

  async deleteVirtualAccount(accountId: string): Promise<boolean> {
    if (!this.supports('COLLECTION_DELETE_VIRTUAL_ACCOUNT')) {
      throw new NotSupportedError('COLLECTION_DELETE_VIRTUAL_ACCOUNT', 'HDFC');
    }

    try {
      await this.ensureValidToken();
      await this.httpClient.delete(`/collections/virtual-accounts/${accountId}`, {
        headers: { 'Authorization': `Bearer ${this.accessToken}` }
      });
      return true;
    } catch (error: any) {
      throw new ProviderError(
        'HDFC',
        'VIRTUAL_ACCOUNT_DELETION_FAILED',
        error.response?.data?.message || error.message,
        error.response?.status,
        error.response?.data
      );
    }
  }

  async getVirtualAccountStatus(accountId: string): Promise<VirtualAccountResult> {
    try {
      await this.ensureValidToken();

      const response = await this.httpClient.get(`/collections/virtual-accounts/${accountId}`, {
        headers: { 'Authorization': `Bearer ${this.accessToken}` }
      });

      return this.mapVirtualAccountResponse(response.data);
    } catch (error: any) {
      throw new ProviderError(
        'HDFC',
        'VIRTUAL_ACCOUNT_STATUS_FAILED',
        error.response?.data?.message || error.message,
        error.response?.status,
        error.response?.data
      );
    }
  }

  async fetchStatement(req: StatementReq): Promise<StatementResult> {
    if (!this.supports('STATEMENT_FETCH')) {
      throw new NotSupportedError('STATEMENT_FETCH', 'HDFC');
    }

    try {
      await this.ensureValidToken();

      const params = {
        accountNumber: req.accountNumber,
        fromDate: req.fromDate.toISOString().split('T')[0],
        toDate: req.toDate.toISOString().split('T')[0],
        format: req.format || 'JSON',
        includeNarration: req.includeNarration !== false,
        transactionType: req.transactionType || 'ALL'
      };

      const response = await this.httpClient.get('/statements', {
        params,
        headers: { 'Authorization': `Bearer ${this.accessToken}` }
      });

      return this.mapStatementResponse(response.data, req);
    } catch (error: any) {
      throw new ProviderError(
        'HDFC',
        'STATEMENT_FETCH_FAILED',
        error.response?.data?.message || error.message,
        error.response?.status,
        error.response?.data
      );
    }
  }

  async downloadStatement(req: StatementReq & { format: "PDF" | "CSV" | "XLS" }): Promise<{ downloadUrl: string }> {
    if (!this.supports('STATEMENT_DOWNLOAD')) {
      throw new NotSupportedError('STATEMENT_DOWNLOAD', 'HDFC');
    }

    // HDFC may not support direct download URLs, throwing not supported for now
    throw new NotSupportedError('STATEMENT_DOWNLOAD', 'HDFC');
  }

  async getAccountBalance(accountNumber: string): Promise<AccountBalance> {
    if (!this.supports('ACCOUNT_BALANCE')) {
      throw new NotSupportedError('ACCOUNT_BALANCE', 'HDFC');
    }

    try {
      await this.ensureValidToken();

      const response = await this.httpClient.get(`/accounts/${accountNumber}/balance`, {
        headers: { 'Authorization': `Bearer ${this.accessToken}` }
      });

      return {
        accountNumber,
        availableBalance: response.data.availableBalance,
        ledgerBalance: response.data.ledgerBalance,
        currency: 'INR',
        lastUpdated: new Date(response.data.lastUpdated)
      };
    } catch (error: any) {
      throw new ProviderError(
        'HDFC',
        'BALANCE_FETCH_FAILED',
        error.response?.data?.message || error.message,
        error.response?.status,
        error.response?.data
      );
    }
  }

  async createTaxChallan(req: TaxChallanReq): Promise<TaxChallanResult> {
    // HDFC typically doesn't support tax challan creation
    throw new NotSupportedError('TAX_CHALLAN_CREATE', 'HDFC');
  }

  async getTaxChallanStatus(challanId: string): Promise<TaxChallanResult> {
    throw new NotSupportedError('TAX_CHALLAN_STATUS', 'HDFC');
  }

  async getTransactionStatus(reference: string, type: 'CUSTOMER_REF' | 'PROVIDER_REF' | 'UTR'): Promise<BankTxnResult> {
    if (!this.supports('TRANSACTION_STATUS')) {
      throw new NotSupportedError('TRANSACTION_STATUS', 'HDFC');
    }

    try {
      await this.ensureValidToken();

      const response = await this.httpClient.get(`/transactions/status`, {
        params: { reference, type },
        headers: { 'Authorization': `Bearer ${this.accessToken}` }
      });

      return this.mapPaymentResponse(response.data);
    } catch (error: any) {
      throw new ProviderError(
        'HDFC',
        'TRANSACTION_STATUS_FAILED',
        error.response?.data?.message || error.message,
        error.response?.status,
        error.response?.data
      );
    }
  }

  validateWebhook(payload: any, signature: string, headers: Record<string, string>): boolean {
    if (!this.config.webhookSecret) {
      this.adapterLogger.warn('Webhook secret not configured for HDFC');
      return false;
    }

    try {
      const expectedSignature = crypto
        .createHmac('sha256', this.config.webhookSecret)
        .update(JSON.stringify(payload))
        .digest('hex');

      return crypto.timingSafeEqual(
        Buffer.from(signature, 'hex'),
        Buffer.from(expectedSignature, 'hex')
      );
    } catch (error: any) {
      this.adapterLogger.error('HDFC webhook validation failed', { error: error.message });
      return false;
    }
  }

  // Private methods
  private async ensureValidToken(): Promise<void> {
    if (this.accessToken && this.tokenExpiry && this.tokenExpiry > new Date()) {
      return;
    }

    await this.refreshAccessToken();
  }

  private async refreshAccessToken(): Promise<void> {
    try {
      const response = await this.httpClient.post('/oauth/token', {
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        grant_type: 'client_credentials'
      });

      this.accessToken = response.data.access_token;
      this.tokenExpiry = new Date(Date.now() + response.data.expires_in * 1000);

      this.adapterLogger.info('HDFC access token refreshed');
    } catch (error: any) {
      this.adapterLogger.error('HDFC token refresh failed', { error: error.message });
      throw new ProviderError(
        'HDFC',
        'AUTH_FAILED',
        'Failed to authenticate with HDFC API',
        error.response?.status,
        error.response?.data
      );
    }
  }

  private setupInterceptors(): void {
    this.httpClient.interceptors.response.use(
      response => response,
      error => {
        if (error.response?.status === 401) {
          this.accessToken = null;
          this.tokenExpiry = null;
        }
        return Promise.reject(error);
      }
    );
  }

  private mapPaymentResponse(data: any): BankTxnResult {
    return {
      provider: 'HDFC',
      providerRef: data.transactionId || data.referenceId,
      status: this.mapStatus(data.status),
      amount: data.amount,
      charges: data.charges,
      netAmount: data.netAmount,
      currency: data.currency || 'INR',
      processingTime: data.processingTime,
      valueDate: data.valueDate ? new Date(data.valueDate) : undefined,
      customerRef: data.customerReference,
      bankRef: data.bankReference,
      utr: data.utr,
      message: data.message,
      raw: data,
      createdAt: new Date(data.createdAt || Date.now()),
      updatedAt: new Date(data.updatedAt || Date.now())
    };
  }

  private mapVirtualAccountResponse(data: any): VirtualAccountResult {
    return {
      provider: 'HDFC',
      accountNumber: data.accountNumber,
      virtualAccountId: data.virtualAccountId,
      ifsc: data.ifsc,
      qrCode: data.qrCode,
      upiId: data.upiId,
      status: data.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
      validUntil: data.validUntil ? new Date(data.validUntil) : undefined,
      collectionsEnabled: data.collectionsEnabled !== false,
      totalCollected: data.totalCollected || 0,
      collectionCount: data.collectionCount || 0,
      raw: data,
      createdAt: new Date(data.createdAt || Date.now())
    };
  }

  private mapStatementResponse(data: any, req: StatementReq): StatementResult {
    return {
      provider: 'HDFC',
      accountNumber: req.accountNumber,
      fromDate: req.fromDate,
      toDate: req.toDate,
      openingBalance: data.openingBalance,
      closingBalance: data.closingBalance,
      totalCredits: data.totalCredits,
      totalDebits: data.totalDebits,
      transactionCount: data.transactions?.length || 0,
      transactions: (data.transactions || []).map((txn: any) => ({
        date: new Date(txn.date),
        description: txn.description,
        reference: txn.reference,
        debitAmount: txn.debitAmount,
        creditAmount: txn.creditAmount,
        balance: txn.balance,
        transactionType: txn.creditAmount ? 'CREDIT' : 'DEBIT',
        mode: txn.mode,
        chequeNumber: txn.chequeNumber
      })),
      raw: data,
      generatedAt: new Date()
    };
  }

  private mapStatus(status: string): TransactionStatus {
    const statusMap: Record<string, TransactionStatus> = {
      'PENDING': 'PENDING',
      'SUCCESS': 'SUCCESS', 
      'COMPLETED': 'SUCCESS',
      'FAILED': 'FAILED',
      'CANCELLED': 'CANCELLED',
      'PROCESSING': 'PROCESSING',
      'UNKNOWN': 'UNKNOWN'
    };

    return statusMap[status?.toUpperCase()] || 'UNKNOWN';
  }
}
