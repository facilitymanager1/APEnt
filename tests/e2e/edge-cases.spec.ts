/**
 * Edge Cases and Error Scenarios Test Suite
 * Comprehensive testing of failure modes and recovery scenarios
 */

import { test, expect } from '@playwright/test';
import { ProcurementFlowHelper } from '../helpers/procurement-flow.helper';
import { DatabaseHelper } from '../helpers/database.helper';
import { ApiHelper, TallyHelper, BankOfBarodaHelper } from '../helpers/api.helper';

test.describe('Edge Cases and Error Scenarios', () => {
  let procurementHelper: ProcurementFlowHelper;
  let dbHelper: DatabaseHelper;
  let apiHelper: ApiHelper;
  let tallyHelper: TallyHelper;
  let bobHelper: BankOfBarodaHelper;
  let testData: any;

  test.beforeEach(async ({ page }) => {
    procurementHelper = new ProcurementFlowHelper(page);
    dbHelper = new DatabaseHelper();
    apiHelper = new ApiHelper();
    tallyHelper = new TallyHelper();
    bobHelper = new BankOfBarodaHelper();
    
    testData = {
      userId: `edge_user_${Date.now()}`,
      vendorId: `edge_vendor_${Date.now()}`,
      productId: `edge_product_${Date.now()}`,
      poNumber: `PO-EDGE-${Date.now()}`,
      grnNumber: `GRN-EDGE-${Date.now()}`,
      invoiceNumber: `INV-EDGE-${Date.now()}`,
      paymentId: `PAY-EDGE-${Date.now()}`
    };

    await dbHelper.setupTestData(testData);
    await page.goto('/dashboard');
    await procurementHelper.login('test@apent.com', 'password123');
  });

  test.afterEach(async () => {
    await dbHelper.cleanupTestData(testData);
  });

  test('Partial Delivery and Backorder Management', async () => {
    test.step('Create PO with Multiple Items', async () => {
      const poData = {
        vendorId: testData.vendorId,
        items: [
          {
            productId: `${testData.productId}_1`,
            quantity: 100,
            unitPrice: 1500,
            totalPrice: 150000
          },
          {
            productId: `${testData.productId}_2`,
            quantity: 50,
            unitPrice: 2000,
            totalPrice: 100000
          },
          {
            productId: `${testData.productId}_3`,
            quantity: 25,
            unitPrice: 3000,
            totalPrice: 75000
          }
        ]
      };

      await procurementHelper.createPurchaseOrder(poData);
      await procurementHelper.approvePurchaseOrder(testData.poNumber);
      
      const po = await dbHelper.getPurchaseOrder(testData.poNumber);
      expect(po.status).toBe('APPROVED');
      expect(po.items.length).toBe(3);
    });

    test.step('Process Partial Delivery (First GRN)', async () => {
      const partialGrnData = {
        poNumber: testData.poNumber,
        receivedItems: [
          {
            productId: `${testData.productId}_1`,
            quantityReceived: 100, // Full delivery
            qualityStatus: 'ACCEPTED'
          },
          {
            productId: `${testData.productId}_2`,
            quantityReceived: 30, // Partial delivery
            qualityStatus: 'ACCEPTED'
          },
          {
            productId: `${testData.productId}_3`,
            quantityReceived: 0, // No delivery yet
            qualityStatus: 'PENDING'
          }
        ],
        notes: 'Partial delivery - Item 3 backordered'
      };

      await procurementHelper.createGRN(partialGrnData);
      
      const grn = await dbHelper.getGRN(testData.grnNumber);
      expect(grn.status).toBe('PARTIAL');
      
      // Verify PO status updated to partial
      const updatedPO = await dbHelper.getPurchaseOrder(testData.poNumber);
      expect(updatedPO.status).toBe('PARTIALLY_RECEIVED');
    });

    test.step('Handle Backorder - Second GRN', async () => {
      const backorderGrnData = {
        poNumber: testData.poNumber,
        receivedItems: [
          {
            productId: `${testData.productId}_2`,
            quantityReceived: 20, // Remaining quantity
            qualityStatus: 'ACCEPTED'
          },
          {
            productId: `${testData.productId}_3`,
            quantityReceived: 25, // Full backorder delivery
            qualityStatus: 'ACCEPTED'
          }
        ],
        notes: 'Backorder fulfillment complete'
      };

      const secondGrnNumber = `GRN-EDGE-${Date.now()}-2`;
      await procurementHelper.createGRN({
        ...backorderGrnData,
        grnNumber: secondGrnNumber
      });

      // Verify PO completion
      const finalPO = await dbHelper.getPurchaseOrder(testData.poNumber);
      expect(finalPO.status).toBe('COMPLETED');
      
      // Verify inventory levels
      const inventory1 = await dbHelper.getInventoryLevel(`${testData.productId}_1`);
      const inventory2 = await dbHelper.getInventoryLevel(`${testData.productId}_2`);
      const inventory3 = await dbHelper.getInventoryLevel(`${testData.productId}_3`);
      
      expect(inventory1.quantity).toBe(100);
      expect(inventory2.quantity).toBe(50); // 30 + 20
      expect(inventory3.quantity).toBe(25);
    });
  });

  test('Three-Way Matching Discrepancies', async () => {
    // Setup basic PO and GRN
    await procurementHelper.createPurchaseOrder({
      vendorId: testData.vendorId,
      items: [{ productId: testData.productId, quantity: 100, unitPrice: 1500, totalPrice: 150000 }]
    });
    await procurementHelper.approvePurchaseOrder(testData.poNumber);
    
    await procurementHelper.createGRN({
      poNumber: testData.poNumber,
      receivedItems: [{ productId: testData.productId, quantityReceived: 95 }] // 5 short
    });

    test.step('Invoice with Price Discrepancy', async () => {
      const invoiceData = {
        vendorId: testData.vendorId,
        poNumber: testData.poNumber,
        grnNumber: testData.grnNumber,
        invoiceNumber: testData.invoiceNumber,
        amount: 152000, // Higher than expected (95 * 1500 = 142500)
        taxAmount: 27360, // 18% on 152000
        totalAmount: 179360,
        items: [
          {
            description: 'Product items with price adjustment',
            quantity: 95,
            rate: 1600, // Higher rate
            amount: 152000
          }
        ]
      };

      await procurementHelper.createInvoice(invoiceData);
      
      // Three-way matching should flag discrepancy
      const matchingResult = await apiHelper.verifyThreeWayMatching(
        testData.poNumber,
        testData.grnNumber,
        testData.invoiceNumber
      );
      
      expect(matchingResult.status).toBe('MATCHED_WITH_DISCREPANCIES');
      expect(matchingResult.discrepancies).toContainEqual(
        expect.objectContaining({
          type: 'PRICE_VARIANCE',
          variance: expect.any(Number)
        })
      );
    });

    test.step('Approval Workflow for Discrepancies', async () => {
      // First approver rejects due to discrepancy
      await procurementHelper.rejectInvoice(testData.invoiceNumber, {
        rejectionReason: 'Price discrepancy exceeds acceptable variance'
      });
      
      let invoice = await dbHelper.getInvoice(testData.invoiceNumber);
      expect(invoice.status).toBe('REJECTED');
      
      // Vendor provides justification and resubmits
      await procurementHelper.updateInvoice(testData.invoiceNumber, {
        notes: 'Price increase due to raw material cost escalation - approved by procurement',
        supportingDocuments: ['price_justification.pdf']
      });
      
      // Second level approval with justification
      await procurementHelper.approveInvoice(testData.invoiceNumber, {
        approvalLevel: 'MANAGER',
        approvalReason: 'Price variance justified - raw material cost increase documented'
      });
      
      invoice = await dbHelper.getInvoice(testData.invoiceNumber);
      expect(invoice.status).toBe('APPROVED');
      expect(invoice.approvalLevel).toBe('MANAGER');
    });
  });

  test('Payment Failure Cascade - Multiple Retry Scenarios', async () => {
    // Setup complete flow to payment
    await setupFlowToPayment();

    test.step('Insufficient Funds Scenario', async () => {
      const paymentData = {
        invoiceId: testData.invoiceNumber,
        amount: 179360,
        paymentMethod: 'BANK_TRANSFER',
        reference: testData.paymentId
      };

      await procurementHelper.initiatePayment(paymentData);
      
      // First failure - Insufficient funds
      let bobResponse = await bobHelper.simulatePaymentFailure({
        reference: testData.paymentId,
        errorCode: 'INSUFFICIENT_FUNDS',
        errorMessage: 'Available balance: ₹100,000. Required: ₹179,360'
      });
      
      await apiHelper.updatePaymentStatus(testData.paymentId, {
        status: 'FAILED',
        errorCode: bobResponse.errorCode,
        errorMessage: bobResponse.errorMessage,
        retryCount: 0
      });

      // Wait for automatic retry (simulate 1 hour delay)
      await procurementHelper.retryFailedPayment(testData.paymentId);
      
      // Second failure - Technical error
      bobResponse = await bobHelper.simulatePaymentFailure({
        reference: `${testData.paymentId}_RETRY_1`,
        errorCode: 'TECHNICAL_ERROR',
        errorMessage: 'Temporary system unavailable'
      });
      
      await apiHelper.updatePaymentStatus(testData.paymentId, {
        status: 'FAILED',
        errorCode: bobResponse.errorCode,
        errorMessage: bobResponse.errorMessage,
        retryCount: 1
      });

      // Third retry - Success
      await procurementHelper.retryFailedPayment(testData.paymentId);
      
      bobResponse = await bobHelper.processPayment({
        reference: `${testData.paymentId}_RETRY_2`,
        amount: 179360,
        beneficiaryAccount: '1234567890',
        ifscCode: 'BARB0MUMBAI',
        purpose: 'VENDOR_PAYMENT_RETRY'
      });
      
      await apiHelper.updatePaymentStatus(testData.paymentId, {
        status: 'COMPLETED',
        transactionId: bobResponse.transactionId,
        bankReference: bobResponse.bankReference,
        retryCount: 2
      });

      const finalPayment = await dbHelper.getPayment(testData.paymentId);
      expect(finalPayment.status).toBe('COMPLETED');
      expect(finalPayment.retryCount).toBe(2);
    });

    test.step('Verify Downstream Process Resumption', async () => {
      // Verify that after payment success, all downstream processes trigger
      await page.waitForTimeout(3000); // Allow for async processing
      
      const tallySync = await dbHelper.getTallySync(testData.invoiceNumber);
      expect(tallySync.status).toBe('SYNCED');
      
      const incentive = await dbHelper.getIncentive(testData.incentiveId);
      expect(incentive?.status).toBe('CALCULATED');
    });
  });

  test('Tally Integration Failure and Recovery', async () => {
    await setupCompleteFlow();

    test.step('Tally Sync Failure', async () => {
      // Simulate Tally sync failure
      const failedSync = await tallyHelper.syncTransaction({
        type: 'PURCHASE',
        invoiceNumber: testData.invoiceNumber,
        vendorName: 'Test Vendor Ltd',
        amount: 179360,
        taxAmount: 27360
      });

      // Force failure simulation
      await dbHelper.updateTallySyncStatus(testData.invoiceNumber, {
        status: 'FAILED',
        error: 'Tally server unreachable',
        retryCount: 0
      });

      let syncRecord = await dbHelper.getTallySync(testData.invoiceNumber);
      expect(syncRecord.status).toBe('FAILED');
    });

    test.step('Manual Tally Sync Retry', async () => {
      // Admin manually retries sync
      await procurementHelper.retryTallySync(testData.invoiceNumber);
      
      const successSync = await tallyHelper.syncTransaction({
        type: 'PURCHASE',
        invoiceNumber: testData.invoiceNumber,
        vendorName: 'Test Vendor Ltd',
        amount: 179360,
        taxAmount: 27360,
        accountingDate: new Date()
      });
      
      expect(successSync.status).toBe('SUCCESS');
      expect(successSync.voucherNumber).toBeTruthy();
      
      const updatedSync = await dbHelper.getTallySync(testData.invoiceNumber);
      expect(updatedSync.status).toBe('SYNCED');
      expect(updatedSync.voucherNumber).toBe(successSync.voucherNumber);
    });
  });

  test('Incentive Calculation Edge Cases', async () => {
    test.step('Zero Commission Scenario', async () => {
      const incentiveData = {
        userId: testData.userId,
        transactionType: 'PROCUREMENT_COMMISSION',
        referenceId: testData.poNumber,
        baseAmount: 1000, // Very low amount
        incentiveRate: 0.001, // 0.1%
        calculatedAmount: 1, // Results in ₹1
        triggerEvent: 'PAYMENT_COMPLETED'
      };

      await procurementHelper.calculateIncentive(incentiveData);
      
      const incentive = await dbHelper.getIncentive(testData.incentiveId);
      expect(incentive.amount).toBe(1);
      expect(incentive.status).toBe('CALCULATED');
      
      // System should flag low-value incentives for review
      expect(incentive.flaggedForReview).toBe(true);
      expect(incentive.reviewReason).toBe('LOW_VALUE_INCENTIVE');
    });

    test.step('Duplicate Incentive Prevention', async () => {
      // Try to calculate incentive again for same transaction
      const duplicateIncentiveData = {
        userId: testData.userId,
        transactionType: 'PROCUREMENT_COMMISSION',
        referenceId: testData.poNumber, // Same PO
        baseAmount: 179360,
        incentiveRate: 0.02,
        calculatedAmount: 3587,
        triggerEvent: 'PAYMENT_COMPLETED'
      };

      try {
        await procurementHelper.calculateIncentive(duplicateIncentiveData);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error.message).toContain('duplicate incentive');
      }
      
      // Verify only one incentive exists
      const incentives = await dbHelper.getIncentivesByReference(testData.poNumber);
      expect(incentives.length).toBe(1);
    });
  });

  test('Payout Failure and Recovery', async () => {
    await setupCompleteFlow();
    
    test.step('Invalid Bank Details', async () => {
      const payoutData = {
        incentiveId: testData.incentiveId,
        userId: testData.userId,
        amount: 3587,
        paymentMethod: 'BANK_TRANSFER',
        bankAccount: {
          accountNumber: '0000000000', // Invalid account
          ifscCode: 'INVALID123',
          accountHolderName: 'Test User'
        }
      };
      
      await procurementHelper.processPayout(payoutData);
      
      const failedPayoutResponse = await bobHelper.simulatePaymentFailure({
        reference: testData.payoutId,
        errorCode: 'INVALID_ACCOUNT',
        errorMessage: 'Beneficiary account not found'
      });
      
      await apiHelper.updatePaymentStatus(testData.payoutId, {
        status: 'FAILED',
        errorCode: failedPayoutResponse.errorCode,
        errorMessage: failedPayoutResponse.errorMessage
      });
      
      const payout = await dbHelper.getPayout(testData.payoutId);
      expect(payout.status).toBe('FAILED');
    });

    test.step('Update Bank Details and Retry', async () => {
      // User updates bank details
      await procurementHelper.updateUserBankDetails(testData.userId, {
        accountNumber: '9876543210',
        ifscCode: 'HDFC0001234',
        accountHolderName: 'Test User'
      });
      
      // Admin retries payout
      await procurementHelper.retryFailedPayout(testData.payoutId);
      
      const successfulPayoutResponse = await bobHelper.processPayment({
        reference: `${testData.payoutId}_RETRY`,
        amount: 3587,
        beneficiaryAccount: '9876543210',
        ifscCode: 'HDFC0001234',
        purpose: 'INCENTIVE_PAYOUT_RETRY'
      });
      
      expect(successfulPayoutResponse.status).toBe('SUCCESS');
      
      const completedPayout = await dbHelper.getPayout(testData.payoutId);
      expect(completedPayout.status).toBe('COMPLETED');
    });
  });

  // Helper functions
  async function setupFlowToPayment() {
    await procurementHelper.createPurchaseOrder({
      vendorId: testData.vendorId,
      items: [{ productId: testData.productId, quantity: 100, unitPrice: 1500, totalPrice: 150000 }]
    });
    await procurementHelper.approvePurchaseOrder(testData.poNumber);
    
    await procurementHelper.createGRN({
      poNumber: testData.poNumber,
      receivedItems: [{ productId: testData.productId, quantityReceived: 95 }]
    });
    
    await procurementHelper.createInvoice({
      vendorId: testData.vendorId,
      poNumber: testData.poNumber,
      amount: 152000,
      taxAmount: 27360,
      totalAmount: 179360
    });
    await procurementHelper.approveInvoice(testData.invoiceNumber);
  }

  async function setupCompleteFlow() {
    await setupFlowToPayment();
    
    // Complete payment
    await procurementHelper.initiatePayment({
      invoiceId: testData.invoiceNumber,
      amount: 179360,
      reference: testData.paymentId
    });
    
    const bobResponse = await bobHelper.processPayment({
      reference: testData.paymentId,
      amount: 179360,
      beneficiaryAccount: '1234567890',
      ifscCode: 'BARB0MUMBAI',
      purpose: 'VENDOR_PAYMENT'
    });
    
    await apiHelper.updatePaymentStatus(testData.paymentId, {
      status: 'COMPLETED',
      transactionId: bobResponse.transactionId
    });
    
    // Calculate incentive
    await procurementHelper.calculateIncentive({
      userId: testData.userId,
      transactionType: 'PROCUREMENT_COMMISSION',
      referenceId: testData.poNumber,
      baseAmount: 179360,
      incentiveRate: 0.02,
      calculatedAmount: 3587
    });
  }
});
