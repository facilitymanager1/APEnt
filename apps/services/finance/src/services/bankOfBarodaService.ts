import { createServiceLogger } from '@apent/common';
import { 
  BankOfBarodaIntegration, 
  BankTransaction,
  Payment,
  PaymentStatus 
} from '@apent/shared';
import { BankIntegrationError } from '../middleware/errorHandler';
import axios, { AxiosInstance } from 'axios';
import crypto from 'crypto';

const logger = createServiceLogger('bank-of-baroda-service');

export interface BOBPaymentRequest {
  amount: number;
  currency: string;
  payeeAccountNumber: string;
  payeeName: string;
  payeeIFSC: string;
  purpose: string;
  referenceNumber: string;
  paymentMode: 'NEFT' | 'RTGS' | 'IMPS';
  remarks?: string;
}

export interface BOBPaymentResponse {
  transactionId: string;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  referenceNumber: string;
  message: string;
  bankReferenceNumber?: string;
}

export interface BOBTransactionQuery {
  accountNumber: string;
  fromDate: string;
  toDate: string;
  transactionType?: 'DEBIT' | 'CREDIT' | 'ALL';
}

export class BankOfBarodaService {
  private static instance: BankOfBarodaService;
  private config: BankOfBarodaIntegration | null = null;
  private httpClient: AxiosInstance | null = null;
  private isInitialized: boolean = false;

  private constructor() {}

  public static getInstance(): BankOfBarodaService {
    if (!BankOfBarodaService.instance) {
      BankOfBarodaService.instance = new BankOfBarodaService();
    }
    return BankOfBarodaService.instance;
  }

  /**
   * Initialize Bank of Baroda integration
   */
  public async initialize(): Promise<void> {
    try {
      logger.info('Initializing Bank of Baroda integration...');
      
      // Load configuration from environment or database
      this.config = {
        apiKey: process.env.BOB_API_KEY || 'sandbox_key',
        clientId: process.env.BOB_CLIENT_ID || 'sandbox_client',
        secretKey: process.env.BOB_SECRET_KEY || 'sandbox_secret',
        environment: (process.env.BOB_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
        baseUrl: process.env.BOB_BASE_URL || 'https://sandbox.bankofbaroda.in/api/v1'
      };

      // Initialize HTTP client
      this.httpClient = axios.create({
        baseURL: this.config.baseUrl,
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'APEnt-Finance-Service/1.0'
        }
      });

      // Set up request/response interceptors
      this.setupInterceptors();

      // Authenticate with BOB API
      await this.authenticate();

      this.isInitialized = true;
      logger.info('Bank of Baroda integration initialized successfully');

    } catch (error) {
      logger.error('Failed to initialize Bank of Baroda integration', { error });
      throw new BankIntegrationError('Failed to initialize Bank of Baroda service');
    }
  }

  /**
   * Authenticate with BOB API
   */
  private async authenticate(): Promise<void> {
    try {
      if (!this.config || !this.httpClient) {
        throw new BankIntegrationError('Service not initialized');
      }

      const timestamp = Date.now().toString();
      const signature = this.generateSignature(this.config.clientId + timestamp, this.config.secretKey);

      const authRequest = {
        clientId: this.config.clientId,
        timestamp: timestamp,
        signature: signature
      };

      const response = await this.httpClient.post('/auth/token', authRequest);
      
      if (response.data.status === 'SUCCESS') {
        this.config.authToken = response.data.token;
        this.config.tokenExpiry = new Date(Date.now() + (response.data.expiresIn * 1000));
        
        // Update default headers with auth token
        this.httpClient.defaults.headers.common['Authorization'] = `Bearer ${this.config.authToken}`;
        
        logger.info('BOB authentication successful');
      } else {
        throw new BankIntegrationError(`Authentication failed: ${response.data.message}`);
      }

    } catch (error) {
      logger.error('BOB authentication failed', { error });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new BankIntegrationError(`BOB authentication failed: ${errorMessage}`);
    }
  }

  /**
   * Initiate payment through BOB
   */
  public async initiatePayment(paymentRequest: BOBPaymentRequest): Promise<BOBPaymentResponse> {
    try {
      await this.ensureAuthenticated();
      
      logger.info('Initiating BOB payment', { 
        amount: paymentRequest.amount,
        payeeAccountNumber: paymentRequest.payeeAccountNumber.slice(-4),
        referenceNumber: paymentRequest.referenceNumber
      });

      // Validate payment request
      this.validatePaymentRequest(paymentRequest);

      // Prepare request with signature
      const timestamp = Date.now().toString();
      const requestBody = {
        ...paymentRequest,
        timestamp: timestamp,
        signature: this.generateSignature(
          paymentRequest.referenceNumber + paymentRequest.amount + timestamp,
          this.config!.secretKey
        )
      };

      const response = await this.httpClient!.post('/payments/initiate', requestBody);

      if (response.data.status === 'SUCCESS' || response.data.status === 'PENDING') {
        logger.info('BOB payment initiated successfully', {
          transactionId: response.data.transactionId,
          status: response.data.status,
          referenceNumber: paymentRequest.referenceNumber
        });

        return {
          transactionId: response.data.transactionId,
          status: response.data.status,
          referenceNumber: paymentRequest.referenceNumber,
          message: response.data.message,
          bankReferenceNumber: response.data.bankReferenceNumber
        };
      } else {
        throw new BankIntegrationError(`Payment initiation failed: ${response.data.message}`);
      }

    } catch (error) {
      logger.error('BOB payment initiation failed', { error, paymentRequest });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new BankIntegrationError(`Payment initiation failed: ${errorMessage}`);
    }
  }

  /**
   * Check payment status
   */
  public async checkPaymentStatus(transactionId: string): Promise<BOBPaymentResponse> {
    try {
      await this.ensureAuthenticated();
      
      logger.info('Checking BOB payment status', { transactionId });

      const response = await this.httpClient!.get(`/payments/status/${transactionId}`);

      if (response.data.status) {
        return {
          transactionId: response.data.transactionId,
          status: response.data.status,
          referenceNumber: response.data.referenceNumber,
          message: response.data.message,
          bankReferenceNumber: response.data.bankReferenceNumber
        };
      } else {
        throw new BankIntegrationError('Invalid response from BOB API');
      }

    } catch (error) {
      logger.error('BOB payment status check failed', { error, transactionId });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new BankIntegrationError(`Payment status check failed: ${errorMessage}`);
    }
  }

  /**
   * Get account transactions
   */
  public async getTransactions(query: BOBTransactionQuery): Promise<BankTransaction[]> {
    try {
      await this.ensureAuthenticated();
      
      logger.info('Fetching BOB transactions', { 
        accountNumber: query.accountNumber.slice(-4),
        fromDate: query.fromDate,
        toDate: query.toDate
      });

      const response = await this.httpClient!.get('/accounts/transactions', {
        params: query
      });

      if (response.data.status === 'SUCCESS') {
        const transactions: BankTransaction[] = response.data.transactions.map((txn: any) => ({
          transactionId: txn.transactionId,
          accountNumber: txn.accountNumber,
          transactionDate: new Date(txn.transactionDate),
          valueDate: new Date(txn.valueDate),
          amount: parseFloat(txn.amount),
          transactionType: txn.type.toLowerCase() as 'debit' | 'credit',
          description: txn.description,
          referenceNumber: txn.referenceNumber,
          balance: parseFloat(txn.balance),
          isReconciled: false,
          metadata: {
            bankCode: txn.bankCode,
            branchCode: txn.branchCode,
            instrumentNumber: txn.instrumentNumber
          }
        }));

        logger.info('BOB transactions fetched successfully', { 
          count: transactions.length,
          accountNumber: query.accountNumber.slice(-4)
        });

        return transactions;
      } else {
        throw new BankIntegrationError(`Transaction fetch failed: ${response.data.message}`);
      }

    } catch (error) {
      logger.error('BOB transaction fetch failed', { error, query });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new BankIntegrationError(`Transaction fetch failed: ${errorMessage}`);
    }
  }

  /**
   * Get account balance
   */
  public async getAccountBalance(accountNumber: string): Promise<{ balance: number; currency: string }> {
    try {
      await this.ensureAuthenticated();
      
      logger.info('Fetching BOB account balance', { 
        accountNumber: accountNumber.slice(-4)
      });

      const response = await this.httpClient!.get(`/accounts/${accountNumber}/balance`);

      if (response.data.status === 'SUCCESS') {
        return {
          balance: parseFloat(response.data.balance),
          currency: response.data.currency || 'INR'
        };
      } else {
        throw new BankIntegrationError(`Balance fetch failed: ${response.data.message}`);
      }

    } catch (error) {
      logger.error('BOB balance fetch failed', { error, accountNumber });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new BankIntegrationError(`Balance fetch failed: ${errorMessage}`);
    }
  }

  /**
   * Validate payment request
   */
  private validatePaymentRequest(request: BOBPaymentRequest): void {
    if (!request.amount || request.amount <= 0) {
      throw new BankIntegrationError('Invalid payment amount');
    }

    if (!request.payeeAccountNumber || request.payeeAccountNumber.length < 8) {
      throw new BankIntegrationError('Invalid payee account number');
    }

    if (!request.payeeIFSC || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(request.payeeIFSC)) {
      throw new BankIntegrationError('Invalid IFSC code');
    }

    if (!request.payeeName || request.payeeName.length < 2) {
      throw new BankIntegrationError('Invalid payee name');
    }

    if (!request.purpose || request.purpose.length < 3) {
      throw new BankIntegrationError('Payment purpose is required');
    }

    // Validate payment limits
    const maxAmount = request.paymentMode === 'RTGS' ? 50000000 : 
                     request.paymentMode === 'NEFT' ? 10000000 : 200000;
    
    if (request.amount > maxAmount) {
      throw new BankIntegrationError(`Amount exceeds ${request.paymentMode} limit`);
    }
  }

  /**
   * Ensure authentication is valid
   */
  private async ensureAuthenticated(): Promise<void> {
    if (!this.isInitialized) {
      throw new BankIntegrationError('Service not initialized');
    }

    if (!this.config?.authToken || !this.config?.tokenExpiry) {
      await this.authenticate();
      return;
    }

    // Check if token is expired (with 5 minute buffer)
    const bufferTime = 5 * 60 * 1000; // 5 minutes
    if (new Date().getTime() > (this.config.tokenExpiry.getTime() - bufferTime)) {
      await this.authenticate();
    }
  }

  /**
   * Generate HMAC signature
   */
  private generateSignature(data: string, secretKey: string): string {
    return crypto
      .createHmac('sha256', secretKey)
      .update(data)
      .digest('hex');
  }

  /**
   * Setup HTTP interceptors
   */
  private setupInterceptors(): void {
    if (!this.httpClient) return;

    // Request interceptor
    this.httpClient.interceptors.request.use(
      (config) => {
        logger.debug('BOB API Request', {
          method: config.method,
          url: config.url,
          headers: config.headers
        });
        return config;
      },
      (error) => {
        logger.error('BOB API Request Error', { error });
        return Promise.reject(error);
      }
    );

    // Response interceptor
    this.httpClient.interceptors.response.use(
      (response) => {
        logger.debug('BOB API Response', {
          status: response.status,
          data: response.data
        });
        return response;
      },
      (error) => {
        logger.error('BOB API Response Error', {
          status: error.response?.status,
          data: error.response?.data,
          message: error.message
        });
        return Promise.reject(error);
      }
    );
  }

  /**
   * Disconnect from BOB service
   */
  public async disconnect(): Promise<void> {
    try {
      logger.info('Disconnecting from Bank of Baroda service...');
      
      this.config = null;
      this.httpClient = null;
      this.isInitialized = false;
      
      logger.info('Bank of Baroda service disconnected');
    } catch (error) {
      logger.error('Error during BOB service disconnect', { error });
    }
  }

  /**
   * Health check for BOB service
   */
  public async healthCheck(): Promise<{ status: string; message: string }> {
    try {
      if (!this.isInitialized) {
        return { status: 'DOWN', message: 'Service not initialized' };
      }

      await this.ensureAuthenticated();
      
      // Make a simple API call to check connectivity
      const response = await this.httpClient!.get('/health');
      
      return { 
        status: 'UP', 
        message: 'Bank of Baroda service is healthy' 
      };

    } catch (error) {
      logger.error('BOB health check failed', { error });
      return { 
        status: 'DOWN', 
        message: `Bank of Baroda service is unhealthy: ${error instanceof Error ? error.message : 'Unknown error'}` 
      };
    }
  }
}
