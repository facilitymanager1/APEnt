/**
 * Usage Examples for Bank of Baroda Integration Samples
 * 
 * This file demonstrates how to use the sample payloads and implement
 * proper error handling, webhook verification, and integration patterns.
 */

import { WebhookSignatureVerifier, BoBWebhookVerifier } from './webhook-verification/signature-verification';
import { APEntError, ERROR_TEMPLATES } from './error-templates/comprehensive-error-handling';

// ============================================================================
// PAYMENT INITIATION EXAMPLES
// ============================================================================

/**
 * Example: Initiating a payment with proper error handling
 */
async function initiatePaymentExample() {
  try {
    const paymentRequest = {
      request_id: "PAY_20250204_001234",
      client_id: "APENT_CORP_001",
      timestamp: new Date().toISOString(),
      amount: 125000.00,
      currency: "INR",
      payment_method: "NEFT",
      beneficiary: {
        account_number: "1234567890123456",
        account_name: "Acme Suppliers Pvt Ltd",
        ifsc_code: "ICIC0000123",
        bank_name: "ICICI Bank Ltd"
      },
      remitter: {
        account_number: "9876543210987654",
        account_name: "APEnt Technologies Pvt Ltd",
        ifsc_code: "BARB0CORPOR"
      },
      purpose: "Vendor Payment for PO#456 - Software Development Services"
    };

    // Validate payment request
    validatePaymentRequest(paymentRequest);

    // Call Bank of Baroda API (mock)
    const response = await callBoBPaymentAPI(paymentRequest);
    
    console.log('Payment initiated successfully:', response);
    return response;

  } catch (error) {
    if (error instanceof APEntError) {
      console.error('Payment initiation failed:', error.toResponse());
      // Handle specific error types
      if (error.retryable) {
        console.log('Error is retryable, implementing backoff strategy');
        // Implement retry logic
      }
    } else {
      console.error('Unexpected error:', error);
    }
    throw error;
  }
}

/**
 * Validate payment request against business rules
 */
function validatePaymentRequest(request: any): void {
  // Amount validation
  if (!request.amount || request.amount <= 0) {
    throw new APEntError('INVALID_FIELD_VALUE', {
      field: 'amount',
      value: request.amount,
      constraint: 'Must be greater than 0'
    });
  }

  // Payment method limits
  const limits = {
    'IMPS': 200000,
    'NEFT': 10000000,
    'RTGS': 50000000
  };

  if (request.amount > limits[request.payment_method]) {
    throw new APEntError('PAYMENT_LIMIT_EXCEEDED', {
      amount: request.amount,
      limit: limits[request.payment_method],
      paymentMethod: request.payment_method
    });
  }

  // IFSC code validation
  const ifscPattern = /^[A-Z]{4}0[A-Z0-9]{6}$/;
  if (!ifscPattern.test(request.beneficiary.ifsc_code)) {
    throw new APEntError('INVALID_FIELD_VALUE', {
      field: 'beneficiary.ifsc_code',
      value: request.beneficiary.ifsc_code,
      constraint: 'Must be valid IFSC format'
    });
  }
}

/**
 * Mock BoB API call with error scenarios
 */
async function callBoBPaymentAPI(request: any): Promise<any> {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 1000));

  // Simulate different error scenarios based on request data
  if (request.beneficiary.ifsc_code === 'INVALID0123') {
    throw new APEntError('INVALID_BENEFICIARY', {
      ifscCode: request.beneficiary.ifsc_code
    });
  }

  if (request.amount > 1000000) {
    throw new APEntError('INSUFFICIENT_BALANCE', {
      requestedAmount: request.amount,
      availableBalance: 800000
    });
  }

  // Random network error simulation
  if (Math.random() < 0.1) {
    throw new APEntError('BANK_API_ERROR', {
      bankErrorCode: 'NETWORK_TIMEOUT',
      bankMessage: 'Connection timeout'
    });
  }

  // Success response
  return {
    success: true,
    txnId: request.request_id,
    bankTxnId: `BOB${Date.now()}`,
    status: 'INITIATED',
    message: 'Payment initiated successfully'
  };
}

// ============================================================================
// WEBHOOK HANDLING EXAMPLES
// ============================================================================

/**
 * Example: Setting up webhook verification and handling
 */
class BoBWebhookHandler {
  private verifier: BoBWebhookVerifier;

  constructor(webhookSecret: string) {
    this.verifier = new BoBWebhookVerifier(webhookSecret);
  }

  /**
   * Handle incoming webhook with signature verification
   */
  async handleWebhook(payload: string, signature: string, timestamp: string): Promise<void> {
    try {
      // Verify webhook signature
      const verificationResult = this.verifier.verifyBoBWebhook(
        payload,
        signature,
        timestamp,
        'APENT_CORP_001'
      );

      if (!verificationResult.isValid) {
        throw new APEntError('WEBHOOK_VERIFICATION_FAILED', {
          errorCode: verificationResult.errorCode,
          errorMessage: verificationResult.errorMessage
        });
      }

      // Parse webhook payload
      const webhookData = JSON.parse(payload);

      // Route to appropriate handler based on event type
      switch (webhookData.eventType) {
        case 'PAYMENT_STATUS_UPDATE':
          await this.handlePaymentStatusUpdate(webhookData.data);
          break;
        case 'VIRTUAL_ACCOUNT_COLLECTION':
          await this.handleVirtualAccountCollection(webhookData.data);
          break;
        default:
          console.warn('Unknown webhook event type:', webhookData.eventType);
      }

    } catch (error) {
      console.error('Webhook handling failed:', error);
      // Log for monitoring and alerting
      throw error;
    }
  }

  /**
   * Handle payment status update
   */
  private async handlePaymentStatusUpdate(data: any): Promise<void> {
    console.log('Processing payment status update:', {
      txnId: data.txnId,
      status: data.status,
      bankTxnId: data.bankTxnId
    });

    // Update payment status in database
    await this.updatePaymentStatus(data.txnId, data.status, data);

    // Send notifications based on status
    if (data.status === 'SUCCESS') {
      await this.sendSuccessNotification(data);
    } else if (data.status === 'FAILED') {
      await this.sendFailureNotification(data);
    }

    // Trigger downstream processes
    await this.triggerPostPaymentProcesses(data);
  }

  /**
   * Handle virtual account collection
   */
  private async handleVirtualAccountCollection(data: any): Promise<void> {
    console.log('Processing virtual account collection:', {
      virtualAccountNumber: data.virtualAccountNumber,
      amount: data.amount,
      remitterName: data.remitterDetails.accountName
    });

    // Auto-reconcile with invoices
    if (data.reconciliation.invoiceMatched) {
      await this.reconcileInvoicePayment(
        data.reconciliation.matchedInvoice,
        data.amount
      );
    }

    // Send collection confirmation
    await this.sendCollectionConfirmation(data);
  }

  // Mock implementation methods
  private async updatePaymentStatus(txnId: string, status: string, data: any): Promise<void> {
    console.log(`Updated payment ${txnId} status to ${status}`);
  }

  private async sendSuccessNotification(data: any): Promise<void> {
    console.log('Sending success notification for:', data.txnId);
  }

  private async sendFailureNotification(data: any): Promise<void> {
    console.log('Sending failure notification for:', data.txnId);
  }

  private async triggerPostPaymentProcesses(data: any): Promise<void> {
    console.log('Triggering post-payment processes for:', data.txnId);
  }

  private async reconcileInvoicePayment(invoiceId: string, amount: number): Promise<void> {
    console.log(`Reconciled invoice ${invoiceId} with payment of ${amount}`);
  }

  private async sendCollectionConfirmation(data: any): Promise<void> {
    console.log('Sending collection confirmation for:', data.virtualAccountNumber);
  }
}

// ============================================================================
// TALLY XML INTEGRATION EXAMPLES
// ============================================================================

/**
 * Example: Processing Tally voucher synchronization
 */
class TallyVoucherProcessor {
  /**
   * Process sales invoice and sync to Tally
   */
  async processSalesInvoice(invoiceData: any): Promise<void> {
    try {
      // Generate Tally XML voucher
      const tallyXML = this.generateSalesVoucherXML(invoiceData);

      // Send to Tally
      const result = await this.sendToTally(tallyXML);

      if (result.success) {
        console.log('Sales invoice synced to Tally successfully');
        await this.updateSyncStatus(invoiceData.id, 'SYNCED', result.tallyVoucherNumber);
      } else {
        throw new APEntError('TALLY_SYNC_FAILED', {
          invoiceId: invoiceData.id,
          tallyError: result.error
        });
      }

    } catch (error) {
      console.error('Tally sync failed:', error);
      await this.updateSyncStatus(invoiceData.id, 'FAILED', undefined, error.message);
      throw error;
    }
  }

  /**
   * Generate Tally XML for sales voucher
   */
  private generateSalesVoucherXML(invoiceData: any): string {
    // Use the sample XML structure from sales-invoice-voucher.xml
    // This is a simplified version - refer to the actual XML file for complete structure
    return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>APEnt Technologies Pvt Ltd</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER REMOTEID="${invoiceData.id}" VCHTYPE="Sales" ACTION="Create">
            <DATE>${this.formatTallyDate(invoiceData.date)}</DATE>
            <VOUCHERNUMBER>${invoiceData.invoiceNumber}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>${invoiceData.customer.name}</PARTYLEDGERNAME>
            <AMOUNT>${invoiceData.totalAmount}</AMOUNT>
            <!-- Complete structure available in samples/tally-xml/sales-invoice-voucher.xml -->
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
  }

  /**
   * Send XML to Tally ERP
   */
  private async sendToTally(xml: string): Promise<any> {
    // Mock Tally API call
    await new Promise(resolve => setTimeout(resolve, 500));

    // Simulate occasional Tally errors
    if (Math.random() < 0.05) {
      return {
        success: false,
        error: 'Tally server not responding'
      };
    }

    return {
      success: true,
      tallyVoucherNumber: `TV${Date.now()}`
    };
  }

  /**
   * Update sync status in database
   */
  private async updateSyncStatus(
    invoiceId: string, 
    status: string, 
    tallyVoucherNumber?: string,
    errorMessage?: string
  ): Promise<void> {
    console.log(`Updated sync status for invoice ${invoiceId}: ${status}`);
  }

  /**
   * Format date for Tally (YYYYMMDD)
   */
  private formatTallyDate(date: string): string {
    return new Date(date).toISOString().slice(0, 10).replace(/-/g, '');
  }
}

// ============================================================================
// USAGE EXAMPLES
// ============================================================================

/**
 * Example usage of all components
 */
async function runExamples(): Promise<void> {
  console.log('=== APEnt Integration Examples ===\n');

  // 1. Payment Initiation Example
  console.log('1. Payment Initiation Example:');
  try {
    await initiatePaymentExample();
  } catch (error) {
    console.log('Payment initiation completed with error handling\n');
  }

  // 2. Webhook Handling Example
  console.log('2. Webhook Handling Example:');
  const webhookHandler = new BoBWebhookHandler('test_webhook_secret');
  
  const sampleWebhookPayload = JSON.stringify({
    eventType: 'PAYMENT_STATUS_UPDATE',
    timestamp: Math.floor(Date.now() / 1000).toString(),
    data: {
      txnId: 'PAY_20250204_001234',
      status: 'SUCCESS',
      amount: 125000.00
    }
  });

  try {
    await webhookHandler.handleWebhook(
      sampleWebhookPayload,
      'sample_signature',
      Math.floor(Date.now() / 1000).toString()
    );
  } catch (error) {
    console.log('Webhook handling completed with error handling\n');
  }

  // 3. Tally Integration Example
  console.log('3. Tally Integration Example:');
  const tallyProcessor = new TallyVoucherProcessor();
  
  const sampleInvoice = {
    id: 'INV_001',
    invoiceNumber: 'INV-2025-001',
    date: '2025-02-04',
    customer: { name: 'Acme Retail Solutions Pvt Ltd' },
    totalAmount: 118000.00
  };

  try {
    await tallyProcessor.processSalesInvoice(sampleInvoice);
  } catch (error) {
    console.log('Tally integration completed with error handling\n');
  }

  console.log('All examples completed!');
}

// Export for use in other files
export {
  initiatePaymentExample,
  BoBWebhookHandler,
  TallyVoucherProcessor,
  runExamples
};

// Run examples if this file is executed directly
if (require.main === module) {
  runExamples().catch(console.error);
}
