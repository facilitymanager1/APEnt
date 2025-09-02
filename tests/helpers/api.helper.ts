/**
 * API Helper - E2E Test Support
 * Provides API calls for testing external integrations
 */

import axios, { AxiosInstance } from 'axios';

export class ApiHelper {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: process.env.API_BASE_URL || 'http://localhost:3000',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.TEST_API_TOKEN}`
      }
    });
  }

  async verifyThreeWayMatching(poNumber: string, grnNumber: string, invoiceNumber: string) {
    try {
      const response = await this.api.post('/api/procurement/three-way-matching', {
        poNumber,
        grnNumber,
        invoiceNumber
      });

      return response.data;
    } catch (error) {
      console.error('Three-way matching verification failed:', error);
      throw error;
    }
  }

  async updatePaymentStatus(paymentId: string, statusUpdate: {
    status: string;
    transactionId?: string;
    bankReference?: string;
    errorCode?: string;
    errorMessage?: string;
    retryCount?: number;
  }) {
    try {
      const response = await this.api.patch(`/api/finance/payments/${paymentId}/status`, statusUpdate);
      return response.data;
    } catch (error) {
      console.error('Payment status update failed:', error);
      throw error;
    }
  }

  async triggerTallySync(data: {
    transactionType: string;
    referenceId: string;
    amount: number;
    accountingData: any;
  }) {
    try {
      const response = await this.api.post('/api/integrations/tally/sync', data);
      return response.data;
    } catch (error) {
      console.error('Tally sync trigger failed:', error);
      throw error;
    }
  }

  async calculateIncentiveRules(data: {
    userId: string;
    transactionType: string;
    baseAmount: number;
    referenceData: any;
  }) {
    try {
      const response = await this.api.post('/api/incentives/calculate', data);
      return response.data;
    } catch (error) {
      console.error('Incentive calculation failed:', error);
      throw error;
    }
  }

  async processWebhookNotification(webhookType: string, payload: any) {
    try {
      const response = await this.api.post(`/api/webhooks/${webhookType}`, payload, {
        headers: {
          'X-Webhook-Source': 'test-suite',
          'X-Webhook-Signature': this.generateWebhookSignature(payload)
        }
      });
      return response.data;
    } catch (error) {
      console.error('Webhook processing failed:', error);
      throw error;
    }
  }

  async getTransactionStatus(transactionId: string, transactionType: 'payment' | 'payout') {
    try {
      const endpoint = transactionType === 'payment' 
        ? `/api/finance/payments/${transactionId}`
        : `/api/incentives/payouts/${transactionId}`;
      
      const response = await this.api.get(endpoint);
      return response.data;
    } catch (error) {
      console.error('Transaction status check failed:', error);
      throw error;
    }
  }

  async simulateDelayedProcessing(transactionId: string, delayMinutes: number) {
    try {
      const response = await this.api.post('/api/test/simulate-delay', {
        transactionId,
        delayMinutes
      });
      return response.data;
    } catch (error) {
      console.error('Delay simulation failed:', error);
      throw error;
    }
  }

  async retriggerFailedTransaction(transactionId: string, transactionType: string) {
    try {
      const response = await this.api.post(`/api/${transactionType}/retry/${transactionId}`);
      return response.data;
    } catch (error) {
      console.error('Transaction retry failed:', error);
      throw error;
    }
  }

  async getAuditTrail(referenceId: string, entityType: string) {
    try {
      const response = await this.api.get(`/api/audit/trail`, {
        params: { referenceId, entityType }
      });
      return response.data;
    } catch (error) {
      console.error('Audit trail retrieval failed:', error);
      throw error;
    }
  }

  async validateBusinessRules(data: {
    ruleType: string;
    entityData: any;
    context: any;
  }) {
    try {
      const response = await this.api.post('/api/rules/validate', data);
      return response.data;
    } catch (error) {
      console.error('Business rule validation failed:', error);
      throw error;
    }
  }

  private generateWebhookSignature(payload: any): string {
    // Simulate webhook signature generation
    const crypto = require('crypto');
    const secret = process.env.WEBHOOK_SECRET || 'test-secret';
    return crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(payload))
      .digest('hex');
  }
}

/**
 * Tally Integration Helper
 * Simulates Tally ERP integration for testing
 */
export class TallyHelper {
  private tallyEndpoint: string;

  constructor() {
    this.tallyEndpoint = process.env.TALLY_ENDPOINT || 'http://localhost:9000';
  }

  async syncTransaction(data: {
    type: 'PURCHASE' | 'SALE' | 'PAYMENT' | 'RECEIPT' | 'CANCELLATION';
    invoiceNumber?: string;
    vendorName?: string;
    customerName?: string;
    amount: number;
    taxAmount?: number;
    paymentReference?: string;
    accountingDate: Date;
    items?: Array<{
      itemName: string;
      quantity: number;
      rate: number;
      amount: number;
    }>;
  }) {
    // Simulate Tally XML generation and sync
    const tallyXml = this.generateTallyXML(data);
    
    try {
      // In a real scenario, this would send XML to Tally
      console.log('Tally XML Generated:', tallyXml);
      
      // Simulate successful sync
      const voucherNumber = `${data.type}-${Date.now()}`;
      
      return {
        status: 'SUCCESS',
        voucherNumber,
        tallyResponse: `Voucher created successfully: ${voucherNumber}`,
        syncedAt: new Date()
      };
    } catch (error) {
      console.error('Tally sync failed:', error);
      return {
        status: 'FAILED',
        error: error.message,
        syncedAt: new Date()
      };
    }
  }

  async syncCancellation(data: {
    originalVoucherNumber: string;
    cancellationReason: string;
    cancellationDate: Date;
    refundAmount?: number;
  }) {
    try {
      // Generate credit note voucher in Tally
      const creditNoteNumber = `CN-${Date.now()}`;
      
      return {
        status: 'SUCCESS',
        creditNoteNumber,
        originalVoucherNumber: data.originalVoucherNumber,
        syncedAt: new Date()
      };
    } catch (error) {
      console.error('Tally cancellation sync failed:', error);
      return {
        status: 'FAILED',
        error: error.message,
        syncedAt: new Date()
      };
    }
  }

  private generateTallyXML(data: any): string {
    // Simplified Tally XML structure
    return `
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Import</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>All Masters and Vouchers</ID>
  </HEADER>
  <BODY>
    <DESC>
      <TDL>
        <COLLECTION NAME="Vouchers">
          <TYPE>Vouchers : Voucher : ${data.type}</TYPE>
        </COLLECTION>
      </TDL>
    </DESC>
    <DATA>
      <VOUCHER>
        <DATE>${data.accountingDate.toISOString().split('T')[0]}</DATE>
        <VOUCHERTYPENAME>${data.type}</VOUCHERTYPENAME>
        <VOUCHERNUMBER>${data.invoiceNumber || 'AUTO'}</VOUCHERNUMBER>
        <PARTYLEDGERNAME>${data.vendorName || data.customerName}</PARTYLEDGERNAME>
        <AMOUNT>${data.amount}</AMOUNT>
        ${data.taxAmount ? `<TAXAMOUNT>${data.taxAmount}</TAXAMOUNT>` : ''}
        <NARRATION>APEnt System Integration - ${data.type}</NARRATION>
      </VOUCHER>
    </DATA>
  </BODY>
</ENVELOPE>
    `.trim();
  }
}

/**
 * Bank of Baroda Integration Helper
 * Simulates BoB API integration for testing
 */
export class BankOfBarodaHelper {
  private bobApiEndpoint: string;
  private apiKey: string;

  constructor() {
    this.bobApiEndpoint = process.env.BOB_API_ENDPOINT || 'https://api.bankofbaroda.in/test';
    this.apiKey = process.env.BOB_API_KEY || 'test-api-key';
  }

  async processPayment(data: {
    amount: number;
    beneficiaryAccount: string;
    ifscCode: string;
    reference: string;
    purpose: string;
    beneficiaryName?: string;
  }) {
    try {
      // Simulate BoB API call
      const transactionId = `TXN${Date.now()}`;
      const bankReference = `BOB${Date.now()}`;
      
      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      console.log(`BoB Payment Processing:`, {
        amount: data.amount,
        beneficiary: data.beneficiaryAccount,
        reference: data.reference
      });
      
      return {
        status: 'SUCCESS',
        transactionId,
        bankReference,
        processedAt: new Date(),
        debitAccount: '1234567890', // Simulated company account
        creditAccount: data.beneficiaryAccount,
        amount: data.amount,
        charges: Math.round(data.amount * 0.001) // 0.1% processing fee
      };
    } catch (error) {
      console.error('BoB payment processing failed:', error);
      return {
        status: 'FAILED',
        errorCode: 'PROCESSING_ERROR',
        errorMessage: error.message,
        processedAt: new Date()
      };
    }
  }

  async simulatePaymentFailure(data: {
    reference: string;
    errorCode: string;
    errorMessage: string;
  }) {
    console.log(`BoB Payment Failure Simulation:`, data);
    
    return {
      status: 'FAILED',
      errorCode: data.errorCode,
      errorMessage: data.errorMessage,
      reference: data.reference,
      failedAt: new Date()
    };
  }

  async checkPaymentStatus(transactionId: string) {
    try {
      // Simulate status check
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      return {
        transactionId,
        status: 'COMPLETED',
        amount: 168150, // Simulated amount
        processedAt: new Date(Date.now() - 300000), // 5 minutes ago
        bankReference: `BOB${transactionId}`
      };
    } catch (error) {
      return {
        transactionId,
        status: 'FAILED',
        error: error.message
      };
    }
  }

  async getTransactionHistory(accountNumber: string, fromDate: Date, toDate: Date) {
    // Simulate transaction history retrieval
    return {
      accountNumber,
      fromDate,
      toDate,
      transactions: [
        {
          transactionId: 'TXN123456789',
          date: new Date(),
          type: 'DEBIT',
          amount: 168150,
          balance: 1500000,
          description: 'Vendor Payment - APEnt System',
          reference: 'PAY-123456'
        }
      ]
    };
  }
}
