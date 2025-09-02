import { logger } from '@apent/common';
import { BankOfBarodaAdapter } from './BankOfBarodaAdapter';
import { BankOfBarodaWebhookService } from './WebhookService';
import {
  BankOfBarodaConfig,
  PaymentRequest,
  PaymentResponse,
  VirtualAccountRequest,
  VirtualAccountResponse,
  StatementRequest,
  AccountStatement,
  ChallanRequest,
  ChallanResponse,
  PaymentMethod,
  PaymentStatus,
  DEFAULT_PAYMENT_CURRENCY
} from './types';

/**
 * Bank of Baroda Service Manager
 * Orchestrates all banking operations and provides high-level business methods
 */
export class BankOfBarodaService {
  private readonly adapter: BankOfBarodaAdapter;
  private readonly webhookService: BankOfBarodaWebhookService;
  private readonly serviceLogger;

  constructor(config: BankOfBarodaConfig) {
    this.serviceLogger = logger.child({ service: 'bank-of-baroda-service' });
    
    this.adapter = new BankOfBarodaAdapter(config);
    this.webhookService = new BankOfBarodaWebhookService(this.adapter);
    
    this.serviceLogger.info('Bank of Baroda service initialized');
  }

  /**
   * Get adapter instance for direct access
   */
  getAdapter(): BankOfBarodaAdapter {
    return this.adapter;
  }

  /**
   * Get webhook service instance
   */
  getWebhookService(): BankOfBarodaWebhookService {
    return this.webhookService;
  }

  /**
   * Process bulk payments with validation and error handling
   */
  async processBulkPayments(payments: PaymentRequest[]): Promise<{
    successful: PaymentResponse[];
    failed: { payment: PaymentRequest; error: string }[];
    summary: {
      total: number;
      successful: number;
      failed: number;
      totalAmount: number;
    };
  }> {
    this.serviceLogger.info('Processing bulk payments', { count: payments.length });

    const successful: PaymentResponse[] = [];
    const failed: { payment: PaymentRequest; error: string }[] = [];
    let totalAmount = 0;

    for (const payment of payments) {
      try {
        // Validate payment before processing
        const validationResult = await this.validatePaymentRequest(payment);
        if (!validationResult.isValid) {
          failed.push({
            payment,
            error: `Validation failed: ${validationResult.errors.join(', ')}`
          });
          continue;
        }

        const response = await this.adapter.initiatePayment(payment);
        successful.push(response);
        totalAmount += payment.amount;

        this.serviceLogger.info('Payment processed successfully', {
          txnId: payment.txnId,
          amount: payment.amount
        });

      } catch (error: any) {
        failed.push({
          payment,
          error: error.message
        });

        this.serviceLogger.error('Payment processing failed', {
          txnId: payment.txnId,
          error: error.message
        });
      }
    }

    const summary = {
      total: payments.length,
      successful: successful.length,
      failed: failed.length,
      totalAmount
    };

    this.serviceLogger.info('Bulk payment processing completed', summary);

    return { successful, failed, summary };
  }

  /**
   * Validate payment request
   */
  async validatePaymentRequest(payment: PaymentRequest): Promise<{
    isValid: boolean;
    errors: string[];
  }> {
    const errors: string[] = [];

    // Basic validation
    if (!payment.txnId || payment.txnId.trim() === '') {
      errors.push('Transaction ID is required');
    }

    if (!payment.amount || payment.amount <= 0) {
      errors.push('Valid amount is required');
    }

    if (!payment.beneficiary?.accountNumber) {
      errors.push('Beneficiary account number is required');
    }

    if (!payment.beneficiary?.ifscCode) {
      errors.push('Beneficiary IFSC code is required');
    }

    // Method-specific validation
    if (payment.paymentMethod === 'RTGS' && payment.amount < 200000) {
      errors.push('RTGS requires minimum amount of 2 lakhs');
    }

    if (payment.paymentMethod === 'IMPS' && payment.amount > 500000) {
      errors.push('IMPS has maximum limit of 5 lakhs');
    }

    // Beneficiary validation (if not already cached)
    if (errors.length === 0) {
      try {
        const beneficiaryValidation = await this.adapter.validateBeneficiary(
          payment.beneficiary.accountNumber,
          payment.beneficiary.ifscCode
        );

        if (!beneficiaryValidation.isValid) {
          errors.push('Invalid beneficiary account details');
        }
      } catch (error: any) {
        this.serviceLogger.warn('Beneficiary validation failed', {
          error: error.message
        });
        // Don't fail the entire transaction for validation API errors
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Monitor payment status with automatic updates
   */
  async monitorPaymentStatus(
    txnId: string,
    maxRetries: number = 10,
    intervalMs: number = 30000
  ): Promise<PaymentResponse> {
    this.serviceLogger.info('Starting payment monitoring', {
      txnId,
      maxRetries,
      intervalMs
    });

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const status = await this.adapter.getPaymentStatus(txnId);

        if (status.status === 'SUCCESS' || status.status === 'FAILED' || status.status === 'CANCELLED') {
          this.serviceLogger.info('Payment reached final status', {
            txnId,
            status: status.status,
            attempt
          });
          return status;
        }

        this.serviceLogger.info('Payment still processing', {
          txnId,
          status: status.status,
          attempt
        });

        if (attempt < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, intervalMs));
        }

      } catch (error: any) {
        this.serviceLogger.error('Error checking payment status', {
          txnId,
          attempt,
          error: error.message
        });

        if (attempt === maxRetries) {
          throw error;
        }

        await new Promise(resolve => setTimeout(resolve, intervalMs));
      }
    }

    throw new Error(`Payment status monitoring timeout after ${maxRetries} attempts`);
  }

  /**
   * Create and manage virtual account lifecycle
   */
  async createManagedVirtualAccount(
    request: VirtualAccountRequest,
    autoDeactivateAfterDays?: number
  ): Promise<VirtualAccountResponse> {
    this.serviceLogger.info('Creating managed virtual account', {
      customerName: request.customerName,
      autoDeactivateAfterDays
    });

    const virtualAccount = await this.adapter.createVirtualAccount(request);

    // Schedule auto-deactivation if requested
    if (autoDeactivateAfterDays && autoDeactivateAfterDays > 0) {
      this.scheduleVirtualAccountDeactivation(
        virtualAccount.virtualAccountNumber,
        autoDeactivateAfterDays
      );
    }

    return virtualAccount;
  }

  /**
   * Schedule virtual account deactivation
   */
  private scheduleVirtualAccountDeactivation(
    virtualAccountNumber: string,
    days: number
  ): void {
    const deactivationDate = new Date();
    deactivationDate.setDate(deactivationDate.getDate() + days);

    this.serviceLogger.info('Scheduled virtual account deactivation', {
      virtualAccountNumber,
      deactivationDate: deactivationDate.toISOString()
    });

    // In a production environment, this would be scheduled using a job queue
    // For now, we just log the scheduling
    setTimeout(async () => {
      try {
        await this.adapter.deactivateVirtualAccount(virtualAccountNumber);
        this.serviceLogger.info('Auto-deactivated virtual account', {
          virtualAccountNumber
        });
      } catch (error: any) {
        this.serviceLogger.error('Failed to auto-deactivate virtual account', {
          virtualAccountNumber,
          error: error.message
        });
      }
    }, days * 24 * 60 * 60 * 1000);
  }

  /**
   * Generate comprehensive account statement with analytics
   */
  async generateAccountStatementWithAnalytics(
    request: StatementRequest
  ): Promise<{
    statement: AccountStatement;
    analytics: {
      totalTransactions: number;
      creditCount: number;
      debitCount: number;
      averageCredit: number;
      averageDebit: number;
      largestCredit: number;
      largestDebit: number;
      netFlow: number;
    };
  }> {
    this.serviceLogger.info('Generating account statement with analytics', {
      accountNumber: request.accountNumber,
      fromDate: request.fromDate,
      toDate: request.toDate
    });

    const statement = await this.adapter.getAccountStatement(request);

    // Calculate analytics
    let creditCount = 0;
    let debitCount = 0;
    let totalCredits = 0;
    let totalDebits = 0;
    let largestCredit = 0;
    let largestDebit = 0;

    for (const transaction of statement.transactions) {
      if (transaction.creditAmount && transaction.creditAmount > 0) {
        creditCount++;
        totalCredits += transaction.creditAmount;
        largestCredit = Math.max(largestCredit, transaction.creditAmount);
      }

      if (transaction.debitAmount && transaction.debitAmount > 0) {
        debitCount++;
        totalDebits += transaction.debitAmount;
        largestDebit = Math.max(largestDebit, transaction.debitAmount);
      }
    }

    const analytics = {
      totalTransactions: statement.transactions.length,
      creditCount,
      debitCount,
      averageCredit: creditCount > 0 ? totalCredits / creditCount : 0,
      averageDebit: debitCount > 0 ? totalDebits / debitCount : 0,
      largestCredit,
      largestDebit,
      netFlow: totalCredits - totalDebits
    };

    this.serviceLogger.info('Statement analytics calculated', {
      accountNumber: request.accountNumber,
      ...analytics
    });

    return { statement, analytics };
  }

  /**
   * Process tax payment with challan creation and tracking
   */
  async processTaxPayment(
    challanRequest: ChallanRequest,
    paymentDetails: {
      accountNumber: string;
      paymentMethod: PaymentMethod;
    }
  ): Promise<{
    challan: ChallanResponse;
    payment?: PaymentResponse;
    status: 'CHALLAN_CREATED' | 'PAYMENT_INITIATED' | 'PAYMENT_COMPLETED' | 'FAILED';
  }> {
    this.serviceLogger.info('Processing tax payment', {
      challanType: challanRequest.challanType,
      amount: challanRequest.amount,
      pan: challanRequest.taxpayerDetails.pan
    });

    try {
      // Step 1: Create challan
      const challan = await this.adapter.createChallan(challanRequest);
      
      this.serviceLogger.info('Challan created successfully', {
        challanId: challan.challanId,
        cin: challan.cin
      });

      // Step 2: Initiate payment (if auto-payment is enabled)
      const paymentRequest: PaymentRequest = {
        txnId: `TAX_${challan.challanId}_${Date.now()}`,
        amount: challanRequest.amount,
        currency: 'INR',
        paymentMethod: paymentDetails.paymentMethod,
        beneficiary: {
          accountNumber: 'GOVT_TAX_COLLECTION_ACCOUNT', // Government tax collection account
          accountName: 'Government Tax Collection',
          ifscCode: 'RBIS0000001', // RBI IFSC for government collections
          bankName: 'Reserve Bank of India'
        },
        remitter: {
          accountNumber: paymentDetails.accountNumber,
          accountName: challanRequest.taxpayerDetails.name,
          ifscCode: 'BARB0CORPOR', // Bank of Baroda corporate IFSC
          bankName: 'Bank of Baroda'
        },
        purpose: `Tax Payment - ${challanRequest.challanType}`,
        narration: `Challan ID: ${challan.challanId}, CIN: ${challan.cin}`
      };

      try {
        const payment = await this.adapter.initiatePayment(paymentRequest);
        
        this.serviceLogger.info('Tax payment initiated', {
          challanId: challan.challanId,
          txnId: payment.txnId
        });

        return {
          challan,
          payment,
          status: payment.status === 'SUCCESS' ? 'PAYMENT_COMPLETED' : 'PAYMENT_INITIATED'
        };

      } catch (paymentError: any) {
        this.serviceLogger.error('Tax payment initiation failed', {
          challanId: challan.challanId,
          error: paymentError.message
        });

        return {
          challan,
          status: 'CHALLAN_CREATED'
        };
      }

    } catch (error: any) {
      this.serviceLogger.error('Tax payment processing failed', {
        error: error.message
      });

      return {
        challan: {} as ChallanResponse,
        status: 'FAILED'
      };
    }
  }

  /**
   * Get service health and statistics
   */
  async getServiceHealth(): Promise<{
    status: 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY';
    checks: {
      apiConnectivity: boolean;
      webhookConfiguration: boolean;
      certificateValidity: boolean;
    };
    statistics: {
      totalPayments: number;
      successfulPayments: number;
      failedPayments: number;
      totalVirtualAccounts: number;
      webhookEvents: number;
    };
  }> {
    const checks = {
      apiConnectivity: false,
      webhookConfiguration: false,
      certificateValidity: true // Assume valid for now
    };

    try {
      // Test API connectivity
      await this.adapter.getTransactionLimits('NEFT');
      checks.apiConnectivity = true;
    } catch (error: any) {
      this.serviceLogger.error('API connectivity check failed', {
        error: error.message
      });
    }

    // Check webhook configuration
    const webhookValidation = this.webhookService.validateConfiguration();
    checks.webhookConfiguration = webhookValidation.isValid;

    const status = Object.values(checks).every(check => check) 
      ? 'HEALTHY' 
      : Object.values(checks).some(check => check) 
        ? 'DEGRADED' 
        : 'UNHEALTHY';

    // Get statistics (in production, these would come from database)
    const statistics = {
      totalPayments: 0,
      successfulPayments: 0,
      failedPayments: 0,
      totalVirtualAccounts: 0,
      webhookEvents: 0
    };

    return {
      status,
      checks,
      statistics
    };
  }
}
