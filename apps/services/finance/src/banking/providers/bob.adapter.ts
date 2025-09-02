/**
 * Bank of Baroda Provider Adapter
 * Implements unified banking interface for Bank of Baroda
 * Wraps existing BankOfBarodaAdapter with new interface
 */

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

// Import existing BoB implementation
import { BankOfBarodaAdapter } from '../../adapters/bankOfBaroda/BankOfBarodaAdapter';
import { BankOfBarodaConfig } from '../../adapters/bankOfBaroda/types';

export interface BOBAdapterConfig extends BankOfBarodaConfig {
  accountNumber: string;
  corporateId?: string;
}

export class BOBAdapter extends BaseBankingProvider {
  readonly name = 'BOB' as const;
  private readonly bobAdapter: BankOfBarodaAdapter;
  private readonly config: BOBAdapterConfig;
  private readonly adapterLogger;

  constructor(config: BOBAdapterConfig) {
    super(config);
    this.config = config;
    this.adapterLogger = logger.child({ service: 'bob-unified-adapter' });
    
    // Initialize existing BoB adapter
    this.bobAdapter = new BankOfBarodaAdapter(config);
  }

  supports(operation: BankOperation): boolean {
    return isOperationSupported('BOB', operation);
  }

  async healthCheck(): Promise<boolean> {
    try {
      // Use existing adapter's health check or implement a simple ping
      const testResponse = await this.bobAdapter.verifyConnection();
      return testResponse !== null;
    } catch (error: any) {
      this.adapterLogger.warn('BOB health check failed', { error: error.message });
      return false;
    }
  }

  async initiatePayment(req: PaymentInitiationReq): Promise<BankTxnResult> {
    this.adapterLogger.info('Initiating BOB payment', {
      idempotencyKey: req.meta.idempotencyKey,
      amount: req.amount,
      mode: req.mode
    });

    if (!this.supports(`PAYMENT_${req.mode}`)) {
      throw new NotSupportedError(`PAYMENT_${req.mode}`, 'BOB');
    }

    this.validateAmount(req.amount);
    this.validateAccountNumber(req.beneficiary.account);
    
    if (req.beneficiary.ifsc) {
      this.validateIFSC(req.beneficiary.ifsc);
    }

    try {
      // Map to existing BoB adapter format
      const bobPaymentReq = {
        txnId: req.meta.idempotencyKey,
        amount: req.amount,
        currency: req.currency,
        paymentMethod: req.mode,
        beneficiary: {
          accountNumber: req.beneficiary.account,
          accountName: req.beneficiary.name,
          ifscCode: req.beneficiary.ifsc || '',
          bankName: req.beneficiary.bankName || '',
          email: req.beneficiary.email,
          mobile: req.beneficiary.mobile
        },
        remitter: {
          accountNumber: this.config.accountNumber,
          accountName: 'Corporate Account', // This should come from config
          ifscCode: this.getBankIFSC(),
          bankName: 'Bank of Baroda'
        },
        purpose: req.purpose || 'Payment',
        narration: req.narration || req.purpose || 'Payment',
        priority: req.urgency === 'HIGH' ? 'HIGH' : 'NORMAL',
        scheduledDate: req.valueDate?.toISOString().split('T')[0],
        additionalInfo: {
          customerRef: req.meta.customerRef,
          userId: req.meta.userId,
          ...req.metadata
        }
      };

      const response = await this.bobAdapter.initiatePayment(bobPaymentReq);
      return this.mapBOBPaymentResponse(response, req);
    } catch (error: any) {
      this.adapterLogger.error('BOB payment initiation failed', {
        error: error.message,
        idempotencyKey: req.meta.idempotencyKey
      });

      // Check for not supported errors
      if (error.code === 'OPERATION_NOT_SUPPORTED' || error.message?.includes('not supported')) {
        throw new NotSupportedError(`PAYMENT_${req.mode}`, 'BOB');
      }

      throw new ProviderError(
        'BOB',
        error.code || 'PAYMENT_FAILED',
        error.message,
        error.httpStatus,
        error.raw
      );
    }
  }

  async getPaymentStatus(providerRef: string, customerRef?: string): Promise<BankTxnResult> {
    try {
      const response = await this.bobAdapter.getPaymentStatus(providerRef);
      return this.mapBOBPaymentResponse(response);
    } catch (error: any) {
      throw new ProviderError(
        'BOB',
        'STATUS_CHECK_FAILED',
        error.message,
        error.httpStatus,
        error.raw
      );
    }
  }

  async createVirtualAccount(req: VirtualAccountReq): Promise<VirtualAccountResult> {
    this.adapterLogger.info('Creating BOB virtual account', {
      customerRef: req.customerRef,
      idempotencyKey: req.meta.idempotencyKey
    });

    if (!this.supports('COLLECTION_CREATE_VIRTUAL_ACCOUNT')) {
      throw new NotSupportedError('COLLECTION_CREATE_VIRTUAL_ACCOUNT', 'BOB');
    }

    try {
      // Map to existing BoB adapter format
      const bobVAReq = {
        customerRef: req.customerRef,
        customerName: req.customerName,
        amount: req.amount,
        description: req.description,
        expiryDate: req.validUntil?.toISOString(),
        allowPartialCollection: req.allowPartialPayments !== false,
        maxCollections: req.maxPayments,
        webhookUrls: req.notificationUrls || [],
        metadata: req.metadata
      };

      const response = await this.bobAdapter.createVirtualAccount(bobVAReq);
      return this.mapBOBVirtualAccountResponse(response);
    } catch (error: any) {
      this.adapterLogger.error('BOB virtual account creation failed', {
        error: error.message,
        customerRef: req.customerRef
      });

      if (error.code === 'OPERATION_NOT_SUPPORTED') {
        throw new NotSupportedError('COLLECTION_CREATE_VIRTUAL_ACCOUNT', 'BOB');
      }

      throw new ProviderError(
        'BOB',
        error.code || 'VIRTUAL_ACCOUNT_CREATION_FAILED',
        error.message,
        error.httpStatus,
        error.raw
      );
    }
  }

  async updateVirtualAccount(accountId: string, updates: Partial<VirtualAccountReq>): Promise<VirtualAccountResult> {
    if (!this.supports('COLLECTION_UPDATE_VIRTUAL_ACCOUNT')) {
      throw new NotSupportedError('COLLECTION_UPDATE_VIRTUAL_ACCOUNT', 'BOB');
    }

    try {
      const response = await this.bobAdapter.updateVirtualAccount(accountId, {
        amount: updates.amount,
        description: updates.description,
        expiryDate: updates.validUntil?.toISOString(),
        allowPartialCollection: updates.allowPartialPayments,
        maxCollections: updates.maxPayments,
        webhookUrls: updates.notificationUrls
      });

      return this.mapBOBVirtualAccountResponse(response);
    } catch (error: any) {
      throw new ProviderError(
        'BOB',
        'VIRTUAL_ACCOUNT_UPDATE_FAILED',
        error.message,
        error.httpStatus,
        error.raw
      );
    }
  }

  async deleteVirtualAccount(accountId: string): Promise<boolean> {
    if (!this.supports('COLLECTION_DELETE_VIRTUAL_ACCOUNT')) {
      throw new NotSupportedError('COLLECTION_DELETE_VIRTUAL_ACCOUNT', 'BOB');
    }

    try {
      await this.bobAdapter.deleteVirtualAccount(accountId);
      return true;
    } catch (error: any) {
      throw new ProviderError(
        'BOB',
        'VIRTUAL_ACCOUNT_DELETION_FAILED',
        error.message,
        error.httpStatus,
        error.raw
      );
    }
  }

  async getVirtualAccountStatus(accountId: string): Promise<VirtualAccountResult> {
    try {
      const response = await this.bobAdapter.getVirtualAccountDetails(accountId);
      return this.mapBOBVirtualAccountResponse(response);
    } catch (error: any) {
      throw new ProviderError(
        'BOB',
        'VIRTUAL_ACCOUNT_STATUS_FAILED',
        error.message,
        error.httpStatus,
        error.raw
      );
    }
  }

  async fetchStatement(req: StatementReq): Promise<StatementResult> {
    if (!this.supports('STATEMENT_FETCH')) {
      throw new NotSupportedError('STATEMENT_FETCH', 'BOB');
    }

    try {
      const bobStatementReq = {
        accountNumber: req.accountNumber,
        fromDate: req.fromDate.toISOString().split('T')[0],
        toDate: req.toDate.toISOString().split('T')[0],
        format: req.format || 'JSON',
        includeNarration: req.includeNarration !== false,
        transactionType: req.transactionType || 'ALL'
      };

      const response = await this.bobAdapter.fetchAccountStatement(bobStatementReq);
      return this.mapBOBStatementResponse(response, req);
    } catch (error: any) {
      throw new ProviderError(
        'BOB',
        'STATEMENT_FETCH_FAILED',
        error.message,
        error.httpStatus,
        error.raw
      );
    }
  }

  async downloadStatement(req: StatementReq & { format: "PDF" | "CSV" | "XLS" }): Promise<{ downloadUrl: string }> {
    if (!this.supports('STATEMENT_DOWNLOAD')) {
      throw new NotSupportedError('STATEMENT_DOWNLOAD', 'BOB');
    }

    try {
      const response = await this.bobAdapter.downloadStatement({
        accountNumber: req.accountNumber,
        fromDate: req.fromDate.toISOString().split('T')[0],
        toDate: req.toDate.toISOString().split('T')[0],
        format: req.format
      });

      return { downloadUrl: response.downloadUrl };
    } catch (error: any) {
      throw new ProviderError(
        'BOB',
        'STATEMENT_DOWNLOAD_FAILED',
        error.message,
        error.httpStatus,
        error.raw
      );
    }
  }

  async getAccountBalance(accountNumber: string): Promise<AccountBalance> {
    if (!this.supports('ACCOUNT_BALANCE')) {
      throw new NotSupportedError('ACCOUNT_BALANCE', 'BOB');
    }

    try {
      const response = await this.bobAdapter.getAccountBalance(accountNumber);
      
      return {
        accountNumber,
        availableBalance: response.availableBalance,
        ledgerBalance: response.ledgerBalance || response.availableBalance,
        currency: 'INR',
        lastUpdated: new Date(response.lastUpdated || Date.now())
      };
    } catch (error: any) {
      throw new ProviderError(
        'BOB',
        'BALANCE_FETCH_FAILED',
        error.message,
        error.httpStatus,
        error.raw
      );
    }
  }

  async createTaxChallan(req: TaxChallanReq): Promise<TaxChallanResult> {
    if (!this.supports('TAX_CHALLAN_CREATE')) {
      throw new NotSupportedError('TAX_CHALLAN_CREATE', 'BOB');
    }

    try {
      // Map tax challan types
      const bobChallanType = this.mapTaxChallanType(req.challanType);
      
      const bobChallanReq = {
        challanType: bobChallanType,
        amount: req.amount,
        assessmentYear: req.assessmentYear,
        panNumber: req.panNumber,
        tanNumber: req.tanNumber,
        payerDetails: {
          name: 'Corporate Payer', // Should come from config
          address: req.address
        },
        bankBranch: req.bankBranch || this.config.corporateId
      };

      const response = await this.bobAdapter.createTaxChallan(bobChallanReq);
      return this.mapBOBTaxChallanResponse(response);
    } catch (error: any) {
      throw new ProviderError(
        'BOB',
        'TAX_CHALLAN_CREATION_FAILED',
        error.message,
        error.httpStatus,
        error.raw
      );
    }
  }

  async getTaxChallanStatus(challanId: string): Promise<TaxChallanResult> {
    if (!this.supports('TAX_CHALLAN_STATUS')) {
      throw new NotSupportedError('TAX_CHALLAN_STATUS', 'BOB');
    }

    try {
      const response = await this.bobAdapter.getTaxChallanStatus(challanId);
      return this.mapBOBTaxChallanResponse(response);
    } catch (error: any) {
      throw new ProviderError(
        'BOB',
        'TAX_CHALLAN_STATUS_FAILED',
        error.message,
        error.httpStatus,
        error.raw
      );
    }
  }

  async getTransactionStatus(reference: string, type: 'CUSTOMER_REF' | 'PROVIDER_REF' | 'UTR'): Promise<BankTxnResult> {
    if (!this.supports('TRANSACTION_STATUS')) {
      throw new NotSupportedError('TRANSACTION_STATUS', 'BOB');
    }

    try {
      let response;
      if (type === 'UTR') {
        response = await this.bobAdapter.getTransactionStatusByUTR(reference);
      } else {
        response = await this.bobAdapter.getPaymentStatus(reference);
      }

      return this.mapBOBPaymentResponse(response);
    } catch (error: any) {
      throw new ProviderError(
        'BOB',
        'TRANSACTION_STATUS_FAILED',
        error.message,
        error.httpStatus,
        error.raw
      );
    }
  }

  validateWebhook(payload: any, signature: string, headers: Record<string, string>): boolean {
    try {
      return this.bobAdapter.validateWebhook(payload, signature, headers);
    } catch (error: any) {
      this.adapterLogger.error('BOB webhook validation failed', { error: error.message });
      return false;
    }
  }

  // Private mapping methods
  private mapBOBPaymentResponse(response: any, req?: PaymentInitiationReq): BankTxnResult {
    return {
      provider: 'BOB',
      providerRef: response.transactionId || response.referenceId || response.txnId,
      status: this.mapBOBStatus(response.status),
      amount: response.amount || req?.amount,
      charges: response.charges,
      netAmount: response.netAmount,
      currency: response.currency || 'INR',
      processingTime: response.processingTime,
      valueDate: response.valueDate ? new Date(response.valueDate) : undefined,
      customerRef: response.customerReference || response.txnId,
      bankRef: response.bankReference,
      utr: response.utr || response.utrNumber,
      message: response.message || response.statusMessage,
      raw: response,
      createdAt: new Date(response.createdAt || response.txnDate || Date.now()),
      updatedAt: new Date(response.updatedAt || Date.now())
    };
  }

  private mapBOBVirtualAccountResponse(response: any): VirtualAccountResult {
    return {
      provider: 'BOB',
      accountNumber: response.accountNumber || response.virtualAccountNumber,
      virtualAccountId: response.virtualAccountId || response.vaId,
      ifsc: response.ifsc || this.getBankIFSC(),
      qrCode: response.qrCode,
      upiId: response.upiId,
      status: response.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
      validUntil: response.expiryDate ? new Date(response.expiryDate) : undefined,
      collectionsEnabled: response.isActive !== false,
      totalCollected: response.totalCollected || 0,
      collectionCount: response.collectionCount || 0,
      raw: response,
      createdAt: new Date(response.createdAt || Date.now())
    };
  }

  private mapBOBStatementResponse(response: any, req: StatementReq): StatementResult {
    return {
      provider: 'BOB',
      accountNumber: req.accountNumber,
      fromDate: req.fromDate,
      toDate: req.toDate,
      openingBalance: response.openingBalance,
      closingBalance: response.closingBalance,
      totalCredits: response.totalCredits,
      totalDebits: response.totalDebits,
      transactionCount: response.transactions?.length || 0,
      transactions: (response.transactions || []).map((txn: any) => ({
        date: new Date(txn.transactionDate || txn.date),
        description: txn.description || txn.narration,
        reference: txn.reference || txn.txnId,
        debitAmount: txn.debitAmount,
        creditAmount: txn.creditAmount,
        balance: txn.balance,
        transactionType: txn.creditAmount ? 'CREDIT' : 'DEBIT',
        mode: txn.mode || txn.paymentMethod,
        chequeNumber: txn.chequeNumber
      })),
      downloadUrl: response.downloadUrl,
      raw: response,
      generatedAt: new Date()
    };
  }

  private mapBOBTaxChallanResponse(response: any): TaxChallanResult {
    return {
      provider: 'BOB',
      challanId: response.challanId || response.cin,
      bsrCode: response.bsrCode,
      status: this.mapChallanStatus(response.status),
      amount: response.amount,
      paymentDate: response.paymentDate ? new Date(response.paymentDate) : undefined,
      receiptNumber: response.receiptNumber || response.challanSerialNumber,
      downloadUrl: response.receiptUrl,
      raw: response,
      createdAt: new Date(response.createdAt || Date.now())
    };
  }

  private mapBOBStatus(status: string): TransactionStatus {
    const statusMap: Record<string, TransactionStatus> = {
      'PENDING': 'PENDING',
      'PROCESSING': 'PROCESSING',
      'SUCCESS': 'SUCCESS',
      'COMPLETED': 'SUCCESS',
      'FAILED': 'FAILED',
      'CANCELLED': 'CANCELLED',
      'REJECTED': 'FAILED',
      'UNKNOWN': 'UNKNOWN'
    };

    return statusMap[status?.toUpperCase()] || 'UNKNOWN';
  }

  private mapChallanStatus(status: string): 'PENDING' | 'PAID' | 'FAILED' {
    const statusMap: Record<string, 'PENDING' | 'PAID' | 'FAILED'> = {
      'PENDING': 'PENDING',
      'PAID': 'PAID',
      'SUCCESS': 'PAID',
      'COMPLETED': 'PAID',
      'FAILED': 'FAILED',
      'REJECTED': 'FAILED'
    };

    return statusMap[status?.toUpperCase()] || 'PENDING';
  }

  private mapTaxChallanType(type: string): string {
    // Map our unified tax challan types to BOB-specific types
    const typeMap: Record<string, string> = {
      'ADVANCE_TAX': 'ADVANCE_TAX',
      'SELF_ASSESSMENT': 'SELF_ASSESSMENT_TAX',
      'TDS': 'TDS',
      'TCS': 'TCS'
    };

    return typeMap[type] || 'GST';
  }

  private getBankIFSC(): string {
    return 'BARB0CORPOR'; // Default BOB corporate IFSC, should be configurable
  }
}
