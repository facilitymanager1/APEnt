/**
 * End-to-End Test Suite: Complete Procurement Flow
 * PO → GRN → Invoice → BoB Payment → Tally Sync → Incentive Trigger → Payout
 * 
 * This test suite covers the complete business flow from purchase order creation
 * to incentive payouts, including all edge cases and error scenarios.
 */

import { test, expect, Page } from '@playwright/test';
import { ProcurementFlowHelper } from '../helpers/procurement-flow.helper';
import { DatabaseHelper } from '../helpers/database.helper';
import { ApiHelper } from '../helpers/api.helper';
import { TallyHelper } from '../helpers/tally.helper';
import { BankOfBarodaHelper } from '../helpers/bank-of-baroda.helper';

interface TestContext {
  page: Page;
  procurementHelper: ProcurementFlowHelper;
  dbHelper: DatabaseHelper;
  apiHelper: ApiHelper;
  tallyHelper: TallyHelper;
  bobHelper: BankOfBarodaHelper;
  testData: {
    userId: string;
    vendorId: string;
    productId: string;
    poNumber: string;
    grnNumber: string;
    invoiceNumber: string;
    paymentId: string;
    incentiveId: string;
    payoutId: string;
  };
}

test.describe('Complete Procurement Flow E2E Tests', () => {
  let context: TestContext;

  test.beforeEach(async ({ page }) => {
    context = {
      page,
      procurementHelper: new ProcurementFlowHelper(page),
      dbHelper: new DatabaseHelper(),
      apiHelper: new ApiHelper(),
      tallyHelper: new TallyHelper(),
      bobHelper: new BankOfBarodaHelper(),
      testData: {
        userId: `user_${Date.now()}`,
        vendorId: `vendor_${Date.now()}`,
        productId: `product_${Date.now()}`,
        poNumber: `PO-${Date.now()}`,
        grnNumber: `GRN-${Date.now()}`,
        invoiceNumber: `INV-${Date.now()}`,
        paymentId: `PAY-${Date.now()}`,
        incentiveId: `INC-${Date.now()}`,
        payoutId: `PAYOUT-${Date.now()}`
      }
    };

    // Setup test data in database
    await context.dbHelper.setupTestData(context.testData);
    await context.page.goto('/dashboard');
    await context.procurementHelper.login('test@apent.com', 'password123');
  });

  test.afterEach(async () => {
    // Cleanup test data
    await context.dbHelper.cleanupTestData(context.testData);
  });

  test('Happy Path: Complete PO to Payout Flow', async () => {
    const { page, procurementHelper, dbHelper, apiHelper, tallyHelper, bobHelper, testData } = context;

    // Step 1: Create Purchase Order
    test.step('Create Purchase Order', async () => {
      const poData = {
        vendorId: testData.vendorId,
        items: [
          {
            productId: testData.productId,
            quantity: 100,
            unitPrice: 1500,
            totalPrice: 150000
          }
        ],
        deliveryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        terms: 'NET_30',
        priority: 'NORMAL'
      };

      await procurementHelper.createPurchaseOrder(poData);
      
      // Verify PO creation
      const po = await dbHelper.getPurchaseOrder(testData.poNumber);
      expect(po.status).toBe('PENDING_APPROVAL');
      expect(po.totalAmount).toBe(150000);
      
      // Approve PO
      await procurementHelper.approvePurchaseOrder(testData.poNumber);
      
      const approvedPO = await dbHelper.getPurchaseOrder(testData.poNumber);
      expect(approvedPO.status).toBe('APPROVED');
      
      console.log(`✅ PO Created: ${testData.poNumber} - Amount: ₹${po.totalAmount}`);
    });

    // Step 2: Create and Verify GRN
    test.step('Create Goods Receipt Note (GRN)', async () => {
      // Simulate vendor delivery
      await page.goto('/procurement/grn/create');
      
      const grnData = {
        poNumber: testData.poNumber,
        receivedItems: [
          {
            productId: testData.productId,
            quantityReceived: 95, // 5 items damaged/missing
            qualityStatus: 'ACCEPTED',
            batchNumber: `BATCH_${Date.now()}`,
            expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) // 1 year
          }
        ],
        receivedDate: new Date(),
        receivedBy: testData.userId,
        notes: 'Goods received in good condition, 5 units damaged'
      };

      await procurementHelper.createGRN(grnData);
      
      // Verify GRN creation
      const grn = await dbHelper.getGRN(testData.grnNumber);
      expect(grn.status).toBe('COMPLETED');
      expect(grn.totalReceived).toBe(95);
      
      // Verify inventory update
      const inventory = await dbHelper.getInventoryLevel(testData.productId);
      expect(inventory.quantity).toBe(95);
      
      console.log(`✅ GRN Created: ${testData.grnNumber} - Received: ${grn.totalReceived} units`);
    });

    // Step 3: Process Invoice
    test.step('Process Vendor Invoice', async () => {
      await page.goto('/finance/invoices/create');
      
      const invoiceData = {
        vendorId: testData.vendorId,
        poNumber: testData.poNumber,
        grnNumber: testData.grnNumber,
        invoiceNumber: testData.invoiceNumber,
        invoiceDate: new Date(),
        amount: 142500, // 95 units * 1500 = 142500
        taxAmount: 25650, // 18% GST
        totalAmount: 168150,
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        items: [
          {
            description: 'Product items as per PO',
            quantity: 95,
            rate: 1500,
            amount: 142500
          }
        ]
      };

      await procurementHelper.createInvoice(invoiceData);
      
      // Three-way matching verification
      const matchingResult = await apiHelper.verifyThreeWayMatching(
        testData.poNumber,
        testData.grnNumber,
        testData.invoiceNumber
      );
      
      expect(matchingResult.status).toBe('MATCHED');
      expect(matchingResult.discrepancies).toHaveLength(1); // Quantity discrepancy
      expect(matchingResult.discrepancies[0].type).toBe('QUANTITY_VARIANCE');
      
      // Approve invoice despite minor discrepancy
      await procurementHelper.approveInvoice(testData.invoiceNumber, {
        approvalReason: 'Minor quantity variance acceptable - damaged goods noted in GRN'
      });
      
      const invoice = await dbHelper.getInvoice(testData.invoiceNumber);
      expect(invoice.status).toBe('APPROVED');
      
      console.log(`✅ Invoice Processed: ${testData.invoiceNumber} - Amount: ₹${invoice.totalAmount}`);
    });

    // Step 4: Bank of Baroda Payment Processing
    test.step('Process BoB Payment', async () => {
      await page.goto('/finance/payments/create');
      
      const paymentData = {
        invoiceId: testData.invoiceNumber,
        amount: 168150,
        paymentMethod: 'BANK_TRANSFER',
        bankDetails: {
          bank: 'BANK_OF_BARODA',
          accountNumber: '1234567890',
          ifscCode: 'BARB0MUMBAI',
          beneficiaryName: 'Test Vendor Ltd'
        },
        paymentDate: new Date(),
        reference: testData.paymentId
      };

      await procurementHelper.initiatePayment(paymentData);
      
      // Simulate BoB API call
      const bobResponse = await bobHelper.processPayment({
        amount: paymentData.amount,
        beneficiaryAccount: paymentData.bankDetails.accountNumber,
        ifscCode: paymentData.bankDetails.ifscCode,
        reference: testData.paymentId,
        purpose: 'VENDOR_PAYMENT'
      });
      
      expect(bobResponse.status).toBe('SUCCESS');
      expect(bobResponse.transactionId).toBeTruthy();
      
      // Update payment status
      await apiHelper.updatePaymentStatus(testData.paymentId, {
        status: 'COMPLETED',
        transactionId: bobResponse.transactionId,
        bankReference: bobResponse.bankReference
      });
      
      const payment = await dbHelper.getPayment(testData.paymentId);
      expect(payment.status).toBe('COMPLETED');
      
      console.log(`✅ Payment Processed: ${testData.paymentId} - BoB Ref: ${bobResponse.bankReference}`);
    });

    // Step 5: Tally Sync
    test.step('Synchronize with Tally', async () => {
      // Trigger Tally sync
      const tallySync = await tallyHelper.syncTransaction({
        type: 'PURCHASE',
        invoiceNumber: testData.invoiceNumber,
        vendorName: 'Test Vendor Ltd',
        amount: 168150,
        taxAmount: 25650,
        paymentReference: testData.paymentId,
        accountingDate: new Date()
      });
      
      expect(tallySync.status).toBe('SUCCESS');
      expect(tallySync.voucherNumber).toBeTruthy();
      
      // Verify sync status in database
      const syncRecord = await dbHelper.getTallySync(testData.invoiceNumber);
      expect(syncRecord.status).toBe('SYNCED');
      expect(syncRecord.voucherNumber).toBe(tallySync.voucherNumber);
      
      console.log(`✅ Tally Sync: Voucher ${tallySync.voucherNumber} created`);
    });

    // Step 6: Incentive Calculation and Trigger
    test.step('Calculate and Trigger Incentives', async () => {
      // Incentive rules: 2% of invoice value for successful procurement
      const incentiveAmount = Math.round(168150 * 0.02); // ₹3,363
      
      const incentiveData = {
        userId: testData.userId,
        transactionType: 'PROCUREMENT_COMMISSION',
        referenceId: testData.poNumber,
        baseAmount: 168150,
        incentiveRate: 0.02,
        calculatedAmount: incentiveAmount,
        triggerEvent: 'PAYMENT_COMPLETED'
      };
      
      await procurementHelper.calculateIncentive(incentiveData);
      
      const incentive = await dbHelper.getIncentive(testData.incentiveId);
      expect(incentive.status).toBe('CALCULATED');
      expect(incentive.amount).toBe(incentiveAmount);
      
      // Approve incentive
      await procurementHelper.approveIncentive(testData.incentiveId);
      
      const approvedIncentive = await dbHelper.getIncentive(testData.incentiveId);
      expect(approvedIncentive.status).toBe('APPROVED');
      
      console.log(`✅ Incentive Calculated: ${testData.incentiveId} - Amount: ₹${incentiveAmount}`);
    });

    // Step 7: Payout Processing
    test.step('Process Incentive Payout', async () => {
      const payoutData = {
        incentiveId: testData.incentiveId,
        userId: testData.userId,
        amount: 3363,
        paymentMethod: 'BANK_TRANSFER',
        bankAccount: {
          accountNumber: '9876543210',
          ifscCode: 'HDFC0001234',
          accountHolderName: 'Test User'
        }
      };
      
      await procurementHelper.processPayout(payoutData);
      
      // Simulate payout processing
      const payoutResponse = await bobHelper.processPayment({
        amount: payoutData.amount,
        beneficiaryAccount: payoutData.bankAccount.accountNumber,
        ifscCode: payoutData.bankAccount.ifscCode,
        reference: testData.payoutId,
        purpose: 'INCENTIVE_PAYOUT'
      });
      
      expect(payoutResponse.status).toBe('SUCCESS');
      
      const payout = await dbHelper.getPayout(testData.payoutId);
      expect(payout.status).toBe('COMPLETED');
      expect(payout.amount).toBe(3363);
      
      console.log(`✅ Payout Completed: ${testData.payoutId} - Amount: ₹${payout.amount}`);
    });

    // Step 8: End-to-End Verification
    test.step('Verify Complete Flow', async () => {
      // Verify all transactions are linked
      const flowSummary = await dbHelper.getCompleteFlowSummary(testData.poNumber);
      
      expect(flowSummary.po.status).toBe('COMPLETED');
      expect(flowSummary.grn.status).toBe('COMPLETED');
      expect(flowSummary.invoice.status).toBe('APPROVED');
      expect(flowSummary.payment.status).toBe('COMPLETED');
      expect(flowSummary.tallySync.status).toBe('SYNCED');
      expect(flowSummary.incentive.status).toBe('APPROVED');
      expect(flowSummary.payout.status).toBe('COMPLETED');
      
      // Verify financial reconciliation
      expect(flowSummary.totalProcurement).toBe(168150);
      expect(flowSummary.totalPaid).toBe(168150);
      expect(flowSummary.totalIncentive).toBe(3363);
      
      console.log(`✅ Complete Flow Verified - PO: ${testData.poNumber}`);
      console.log(`   📦 Procurement: ₹${flowSummary.totalProcurement}`);
      console.log(`   💸 Payment: ₹${flowSummary.totalPaid}`);
      console.log(`   🎁 Incentive: ₹${flowSummary.totalIncentive}`);
    });
  });

  test('Edge Case: Failed Payment with Retry Logic', async () => {
    const { page, procurementHelper, dbHelper, apiHelper, bobHelper, testData } = context;

    // Setup basic flow up to payment
    await setupBasicFlowToPayment(context);

    test.step('Simulate Payment Failure and Retry', async () => {
      const paymentData = {
        invoiceId: testData.invoiceNumber,
        amount: 168150,
        paymentMethod: 'BANK_TRANSFER',
        bankDetails: {
          bank: 'BANK_OF_BARODA',
          accountNumber: '1234567890',
          ifscCode: 'BARB0MUMBAI',
          beneficiaryName: 'Test Vendor Ltd'
        },
        paymentDate: new Date(),
        reference: testData.paymentId
      };

      // First attempt - simulate failure
      await procurementHelper.initiatePayment(paymentData);
      
      const failedResponse = await bobHelper.simulatePaymentFailure({
        reference: testData.paymentId,
        errorCode: 'INSUFFICIENT_FUNDS',
        errorMessage: 'Insufficient balance in account'
      });
      
      expect(failedResponse.status).toBe('FAILED');
      
      // Update payment status to failed
      await apiHelper.updatePaymentStatus(testData.paymentId, {
        status: 'FAILED',
        errorCode: failedResponse.errorCode,
        errorMessage: failedResponse.errorMessage
      });
      
      let payment = await dbHelper.getPayment(testData.paymentId);
      expect(payment.status).toBe('FAILED');
      expect(payment.retryCount).toBe(0);
      
      // Retry payment (automatic retry after 1 hour)
      await procurementHelper.retryFailedPayment(testData.paymentId);
      
      const retryResponse = await bobHelper.processPayment({
        amount: paymentData.amount,
        beneficiaryAccount: paymentData.bankDetails.accountNumber,
        ifscCode: paymentData.bankDetails.ifscCode,
        reference: `${testData.paymentId}_RETRY_1`,
        purpose: 'VENDOR_PAYMENT_RETRY'
      });
      
      expect(retryResponse.status).toBe('SUCCESS');
      
      // Update payment status to completed
      await apiHelper.updatePaymentStatus(testData.paymentId, {
        status: 'COMPLETED',
        transactionId: retryResponse.transactionId,
        bankReference: retryResponse.bankReference,
        retryCount: 1
      });
      
      payment = await dbHelper.getPayment(testData.paymentId);
      expect(payment.status).toBe('COMPLETED');
      expect(payment.retryCount).toBe(1);
      
      console.log(`✅ Payment Retry Successful: Attempt 2/3`);
    });

    test.step('Verify Flow Continues After Retry', async () => {
      // Verify that Tally sync and incentives are triggered after successful retry
      await page.waitForTimeout(5000); // Wait for async processing
      
      const tallySync = await dbHelper.getTallySync(testData.invoiceNumber);
      expect(tallySync?.status).toBe('SYNCED');
      
      const incentive = await dbHelper.getIncentive(testData.incentiveId);
      expect(incentive?.status).toBe('CALCULATED');
      
      console.log(`✅ Flow resumed after payment retry`);
    });
  });

  test('Edge Case: Order Cancellation and Clawback', async () => {
    const { page, procurementHelper, dbHelper, apiHelper, testData } = context;

    // Setup complete flow
    await setupCompleteFlow(context);

    test.step('Cancel Order After Completion', async () => {
      // Simulate order cancellation (e.g., goods returned, vendor issue)
      const cancellationData = {
        poNumber: testData.poNumber,
        reason: 'QUALITY_ISSUE',
        description: 'Goods found defective after quality inspection',
        cancellationDate: new Date(),
        cancelledBy: testData.userId,
        refundAmount: 168150,
        restockQuantity: 95
      };
      
      await procurementHelper.cancelOrder(cancellationData);
      
      const cancelledPO = await dbHelper.getPurchaseOrder(testData.poNumber);
      expect(cancelledPO.status).toBe('CANCELLED');
      
      console.log(`✅ Order Cancelled: ${testData.poNumber}`);
    });

    test.step('Process Clawback of Incentives', async () => {
      // Clawback incentive since order was cancelled
      const clawbackData = {
        originalIncentiveId: testData.incentiveId,
        clawbackReason: 'ORDER_CANCELLED',
        clawbackAmount: 3363, // Full incentive amount
        adjustmentDate: new Date()
      };
      
      await procurementHelper.processIncentiveClawback(clawbackData);
      
      // Verify clawback transaction
      const clawback = await dbHelper.getIncentiveClawback(testData.incentiveId);
      expect(clawback.status).toBe('PROCESSED');
      expect(clawback.amount).toBe(-3363); // Negative amount for clawback
      
      // Verify user's incentive balance
      const userBalance = await dbHelper.getUserIncentiveBalance(testData.userId);
      expect(userBalance.totalEarned).toBe(0); // Should be back to 0 after clawback
      
      console.log(`✅ Incentive Clawback Processed: -₹${Math.abs(clawback.amount)}`);
    });

    test.step('Process Refund to Customer/Company', async () => {
      const refundData = {
        originalPaymentId: testData.paymentId,
        refundAmount: 168150,
        refundReason: 'ORDER_CANCELLATION',
        refundMethod: 'BANK_TRANSFER'
      };
      
      await procurementHelper.processRefund(refundData);
      
      const refund = await dbHelper.getRefund(testData.paymentId);
      expect(refund.status).toBe('COMPLETED');
      expect(refund.amount).toBe(168150);
      
      console.log(`✅ Refund Processed: ₹${refund.amount}`);
    });

    test.step('Update Inventory and Accounting', async () => {
      // Verify inventory is updated (goods returned to stock or written off)
      const inventory = await dbHelper.getInventoryLevel(testData.productId);
      expect(inventory.quantity).toBe(0); // Assuming goods were written off due to defects
      
      // Verify Tally sync for cancellation
      const cancellationSync = await dbHelper.getTallyCancellationSync(testData.poNumber);
      expect(cancellationSync.status).toBe('SYNCED');
      expect(cancellationSync.creditNoteNumber).toBeTruthy();
      
      console.log(`✅ Inventory and Accounting Updated for Cancellation`);
    });
  });
});

// Helper function to setup basic flow up to payment
async function setupBasicFlowToPayment(context: TestContext) {
  const { procurementHelper, dbHelper, testData } = context;
  
  // Create PO
  await procurementHelper.createPurchaseOrder({
    vendorId: testData.vendorId,
    items: [{ productId: testData.productId, quantity: 100, unitPrice: 1500, totalPrice: 150000 }]
  });
  await procurementHelper.approvePurchaseOrder(testData.poNumber);
  
  // Create GRN
  await procurementHelper.createGRN({
    poNumber: testData.poNumber,
    receivedItems: [{ productId: testData.productId, quantityReceived: 95 }]
  });
  
  // Create Invoice
  await procurementHelper.createInvoice({
    vendorId: testData.vendorId,
    poNumber: testData.poNumber,
    amount: 142500,
    taxAmount: 25650,
    totalAmount: 168150
  });
  await procurementHelper.approveInvoice(testData.invoiceNumber);
}

// Helper function to setup complete flow
async function setupCompleteFlow(context: TestContext) {
  await setupBasicFlowToPayment(context);
  
  const { procurementHelper, bobHelper, testData } = context;
  
  // Complete payment
  await procurementHelper.initiatePayment({ invoiceId: testData.invoiceNumber, amount: 168150 });
  const bobResponse = await bobHelper.processPayment({ reference: testData.paymentId, amount: 168150 });
  
  // Process incentive and payout
  await procurementHelper.calculateIncentive({ userId: testData.userId, amount: 3363 });
  await procurementHelper.approveIncentive(testData.incentiveId);
  await procurementHelper.processPayout({ incentiveId: testData.incentiveId, amount: 3363 });
}
