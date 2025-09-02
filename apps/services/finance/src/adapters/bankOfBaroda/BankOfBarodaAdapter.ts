import axios, { AxiosInstance, AxiosResponse } from 'axios';
import crypto from 'crypto';
import { logger } from '@apent/common';
import {
  BankOfBarodaConfig,
  PaymentRequest,
  PaymentResponse,
  VirtualAccountRequest,
  VirtualAccountResponse,
  VirtualAccountCollection,
  StatementRequest,
  AccountStatement,
  ChallanRequest,
  ChallanResponse,
  BankApiResponse,
  RetryConfig,
  BANK_ERROR_CODES,
  PaymentStatus
} from './types';

/**
 * Bank of Baroda CMS/API Adapter
 * Handles payment initiation, virtual accounts, statements, and challans
 */
export class BankOfBarodaAdapter {
  private readonly config: BankOfBarodaConfig;
  private readonly httpClient: AxiosInstance;
  private readonly retryConfig: RetryConfig;
  private readonly adapterLogger;

  constructor(config: BankOfBarodaConfig) {
    this.config = config;
    this.adapterLogger = logger.child({ service: 'bank-of-baroda-adapter' });
    
    this.retryConfig = {
      maxAttempts: config.retryAttempts || 3,
      backoffStrategy: 'EXPONENTIAL',
      baseDelay: 1000,
      maxDelay: 30000,
      retryableErrors: [
        BANK_ERROR_CODES.NETWORK_ERROR,
        BANK_ERROR_CODES.SYSTEM_MAINTENANCE,
        BANK_ERROR_CODES.RATE_LIMIT_EXCEEDED
      ]
    };

    this.httpClient = axios.create({
      baseURL: config.apiUrl,
      timeout: config.timeout || 30000,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'APEnt-BOB-Adapter/1.0.0'
      }
    });

    this.setupInterceptors();
  }

  /**
   * Setup HTTP interceptors for authentication and error handling
   */
  private setupInterceptors(): void {
    // Request interceptor for authentication
    this.httpClient.interceptors.request.use(
      async (config) => {
        const timestamp = new Date().toISOString();
        const nonce = crypto.randomBytes(16).toString('hex');
        
        // Add authentication headers
        config.headers['X-Client-Id'] = this.config.clientId;
        config.headers['X-Timestamp'] = timestamp;
        config.headers['X-Nonce'] = nonce;
        
        // Generate signature
        const signature = this.generateSignature(config.method!, config.url!, config.data, timestamp, nonce);
        config.headers['X-Signature'] = signature;
        
        this.adapterLogger.debug('BOB API Request', {
          method: config.method,
          url: config.url,
          timestamp
        });
        
        return config;
      },
      (error) => {
        this.adapterLogger.error('Request interceptor error', { error: error.message });
        return Promise.reject(error);
      }
    );

    // Response interceptor for error handling
    this.httpClient.interceptors.response.use(
      (response) => {
        this.adapterLogger.debug('BOB API Response', {
          status: response.status,
          url: response.config.url
        });
        return response;
      },
      (error) => {
        this.adapterLogger.error('BOB API Error', {
          status: error.response?.status,
          message: error.message,
          url: error.config?.url
        });
        return Promise.reject(error);
      }
    );
  }

  /**
   * Generate signature for API authentication
   */
  private generateSignature(method: string, url: string, body: any, timestamp: string, nonce: string): string {
    const payload = `${method.toUpperCase()}|${url}|${JSON.stringify(body || {})}|${timestamp}|${nonce}`;
    return crypto
      .createHmac('sha256', this.config.clientSecret)
      .update(payload)
      .digest('hex');
  }

  /**
   * Execute API request with retry logic
   */
  private async executeWithRetry<T>(
    operation: () => Promise<AxiosResponse<BankApiResponse<T>>>,
    operationName: string
  ): Promise<T> {
    let lastError: Error | undefined;
    
    for (let attempt = 1; attempt <= this.retryConfig.maxAttempts; attempt++) {
      try {
        this.adapterLogger.info(`Executing ${operationName}`, { attempt });
        
        const response = await operation();
        
        if (response.data.success) {
          this.adapterLogger.info(`${operationName} successful`, { 
            attempt,
            requestId: response.data.requestId 
          });
          return response.data.data!;
        } else {
          throw new Error(`API Error: ${response.data.error?.message || 'Unknown error'}`);
        }
      } catch (error: any) {
        lastError = error;
        
        const shouldRetry = this.shouldRetry(error, attempt);
        
        this.adapterLogger.warn(`${operationName} failed`, {
          attempt,
          error: error.message,
          willRetry: shouldRetry
        });
        
        if (!shouldRetry) {
          break;
        }
        
        const delay = this.calculateDelay(attempt);
        await this.delay(delay);
      }
    }
    
    this.adapterLogger.error(`${operationName} failed after all retries`, {
      error: lastError?.message || 'Unknown error'
    });
    
    throw lastError || new Error(`${operationName} failed after all retries`);
  }

  /**
   * Determine if operation should be retried
   */
  private shouldRetry(error: any, attempt: number): boolean {
    if (attempt >= this.retryConfig.maxAttempts) {
      return false;
    }
    
    const errorCode = error.response?.data?.error?.code;
    if (errorCode && this.retryConfig.retryableErrors.includes(errorCode)) {
      return true;
    }
    
    // Retry on network errors
    if (error.code === 'ECONNRESET' || error.code === 'ETIMEDOUT') {
      return true;
    }
    
    // Retry on 5xx server errors
    if (error.response?.status >= 500) {
      return true;
    }
    
    return false;
  }

  /**
   * Calculate retry delay
   */
  private calculateDelay(attempt: number): number {
    if (this.retryConfig.backoffStrategy === 'EXPONENTIAL') {
      const delay = this.retryConfig.baseDelay * Math.pow(2, attempt - 1);
      return Math.min(delay, this.retryConfig.maxDelay);
    } else {
      return this.retryConfig.baseDelay * attempt;
    }
  }

  /**
   * Utility delay function
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Initiate payment (RTGS/NEFT/IMPS)
   */
  async initiatePayment(paymentRequest: PaymentRequest): Promise<PaymentResponse> {
    this.adapterLogger.info('Initiating payment', {
      txnId: paymentRequest.txnId,
      amount: paymentRequest.amount,
      method: paymentRequest.paymentMethod
    });

    return this.executeWithRetry(
      () => this.httpClient.post('/payments/initiate', paymentRequest),
      'Payment Initiation'
    );
  }

  /**
   * Check payment status
   */
  async getPaymentStatus(txnId: string): Promise<PaymentResponse> {
    this.adapterLogger.info('Checking payment status', { txnId });

    return this.executeWithRetry(
      () => this.httpClient.get(`/payments/status/${txnId}`),
      'Payment Status Check'
    );
  }

  /**
   * Cancel payment (if eligible)
   */
  async cancelPayment(txnId: string, reason: string): Promise<PaymentResponse> {
    this.adapterLogger.info('Cancelling payment', { txnId, reason });

    return this.executeWithRetry(
      () => this.httpClient.post(`/payments/cancel/${txnId}`, { reason }),
      'Payment Cancellation'
    );
  }

  /**
   * Create virtual account
   */
  async createVirtualAccount(request: VirtualAccountRequest): Promise<VirtualAccountResponse> {
    this.adapterLogger.info('Creating virtual account', {
      customerName: request.customerName,
      purpose: request.purpose
    });

    return this.executeWithRetry(
      () => this.httpClient.post('/virtual-accounts/create', request),
      'Virtual Account Creation'
    );
  }

  /**
   * Get virtual account details
   */
  async getVirtualAccount(virtualAccountNumber: string): Promise<VirtualAccountResponse> {
    this.adapterLogger.info('Fetching virtual account', { virtualAccountNumber });

    return this.executeWithRetry(
      () => this.httpClient.get(`/virtual-accounts/${virtualAccountNumber}`),
      'Virtual Account Fetch'
    );
  }

  /**
   * Get virtual account collections
   */
  async getVirtualAccountCollections(
    virtualAccountNumber: string,
    fromDate?: string,
    toDate?: string
  ): Promise<VirtualAccountCollection[]> {
    this.adapterLogger.info('Fetching virtual account collections', {
      virtualAccountNumber,
      fromDate,
      toDate
    });

    const params = new URLSearchParams();
    if (fromDate) params.append('fromDate', fromDate);
    if (toDate) params.append('toDate', toDate);

    return this.executeWithRetry(
      () => this.httpClient.get(`/virtual-accounts/${virtualAccountNumber}/collections?${params}`),
      'Virtual Account Collections Fetch'
    );
  }

  /**
   * Deactivate virtual account
   */
  async deactivateVirtualAccount(virtualAccountNumber: string): Promise<void> {
    this.adapterLogger.info('Deactivating virtual account', { virtualAccountNumber });

    await this.executeWithRetry(
      () => this.httpClient.post(`/virtual-accounts/${virtualAccountNumber}/deactivate`),
      'Virtual Account Deactivation'
    );
  }

  /**
   * Fetch account statement
   */
  async getAccountStatement(request: StatementRequest): Promise<AccountStatement> {
    this.adapterLogger.info('Fetching account statement', {
      accountNumber: request.accountNumber,
      fromDate: request.fromDate,
      toDate: request.toDate
    });

    return this.executeWithRetry(
      () => this.httpClient.post('/statements/fetch', request),
      'Account Statement Fetch'
    );
  }

  /**
   * Create challan for GST/TDS payments
   */
  async createChallan(request: ChallanRequest): Promise<ChallanResponse> {
    this.adapterLogger.info('Creating challan', {
      type: request.challanType,
      amount: request.amount,
      pan: request.taxpayerDetails.pan
    });

    return this.executeWithRetry(
      () => this.httpClient.post('/challans/create', request),
      'Challan Creation'
    );
  }

  /**
   * Get challan details
   */
  async getChallan(challanId: string): Promise<ChallanResponse> {
    this.adapterLogger.info('Fetching challan', { challanId });

    return this.executeWithRetry(
      () => this.httpClient.get(`/challans/${challanId}`),
      'Challan Fetch'
    );
  }

  /**
   * Cancel challan (if eligible)
   */
  async cancelChallan(challanId: string, reason: string): Promise<void> {
    this.adapterLogger.info('Cancelling challan', { challanId, reason });

    await this.executeWithRetry(
      () => this.httpClient.post(`/challans/${challanId}/cancel`, { reason }),
      'Challan Cancellation'
    );
  }

  /**
   * Verify webhook signature
   */
  verifyWebhookSignature(payload: string, signature: string): boolean {
    const expectedSignature = crypto
      .createHmac('sha256', this.config.webhookSecret)
      .update(payload)
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }

  /**
   * Get account balance
   */
  async getAccountBalance(accountNumber: string): Promise<{ balance: number; availableBalance: number }> {
    this.adapterLogger.info('Fetching account balance', { accountNumber });

    return this.executeWithRetry(
      () => this.httpClient.get(`/accounts/${accountNumber}/balance`),
      'Account Balance Fetch'
    );
  }

  /**
   * Validate beneficiary account
   */
  async validateBeneficiary(accountNumber: string, ifscCode: string): Promise<{
    isValid: boolean;
    accountName?: string;
    bankName?: string;
  }> {
    this.adapterLogger.info('Validating beneficiary', { accountNumber, ifscCode });

    return this.executeWithRetry(
      () => this.httpClient.post('/beneficiary/validate', { accountNumber, ifscCode }),
      'Beneficiary Validation'
    );
  }

  /**
   * Get transaction limits
   */
  async getTransactionLimits(paymentMethod: string): Promise<{
    minAmount: number;
    maxAmount: number;
    dailyLimit: number;
    monthlyLimit: number;
  }> {
    this.adapterLogger.info('Fetching transaction limits', { paymentMethod });

    return this.executeWithRetry(
      () => this.httpClient.get(`/limits/${paymentMethod}`),
      'Transaction Limits Fetch'
    );
  }
}
