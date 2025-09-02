/**
 * Procurement Flow Helper - E2E Test Support
 * Provides high-level actions for procurement workflow testing
 */

import { Page, expect } from '@playwright/test';

export class ProcurementFlowHelper {
  constructor(private page: Page) {}

  async login(email: string, password: string) {
    await this.page.goto('/login');
    await this.page.fill('[data-testid="email"]', email);
    await this.page.fill('[data-testid="password"]', password);
    await this.page.click('[data-testid="login-button"]');
    await expect(this.page).toHaveURL('/dashboard');
  }

  async createPurchaseOrder(data: {
    vendorId: string;
    items: Array<{
      productId: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
    }>;
    deliveryDate?: Date;
    terms?: string;
    priority?: string;
  }) {
    await this.page.goto('/procurement/purchase-orders/create');
    
    // Fill vendor information
    await this.page.selectOption('[data-testid="vendor-select"]', data.vendorId);
    
    // Add items
    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      
      if (i > 0) {
        await this.page.click('[data-testid="add-item-button"]');
      }
      
      await this.page.selectOption(`[data-testid="item-${i}-product"]`, item.productId);
      await this.page.fill(`[data-testid="item-${i}-quantity"]`, item.quantity.toString());
      await this.page.fill(`[data-testid="item-${i}-price"]`, item.unitPrice.toString());
    }
    
    // Set delivery date
    if (data.deliveryDate) {
      await this.page.fill('[data-testid="delivery-date"]', 
        data.deliveryDate.toISOString().split('T')[0]);
    }
    
    // Set terms and priority
    if (data.terms) {
      await this.page.selectOption('[data-testid="payment-terms"]', data.terms);
    }
    if (data.priority) {
      await this.page.selectOption('[data-testid="priority"]', data.priority);
    }
    
    // Submit
    await this.page.click('[data-testid="create-po-button"]');
    await expect(this.page.locator('[data-testid="success-message"]')).toBeVisible();
    
    // Extract PO number from success message
    const successText = await this.page.locator('[data-testid="success-message"]').textContent();
    const poNumber = successText?.match(/PO-\d+/)?.[0];
    
    return poNumber;
  }

  async approvePurchaseOrder(poNumber: string) {
    await this.page.goto(`/procurement/purchase-orders/${poNumber}`);
    await this.page.click('[data-testid="approve-po-button"]');
    
    // Fill approval details
    await this.page.fill('[data-testid="approval-comments"]', 
      'Approved for procurement - all details verified');
    await this.page.click('[data-testid="confirm-approval-button"]');
    
    await expect(this.page.locator('[data-testid="po-status"]')).toHaveText('APPROVED');
  }

  async createGRN(data: {
    poNumber: string;
    receivedItems: Array<{
      productId: string;
      quantityReceived: number;
      qualityStatus?: string;
      batchNumber?: string;
      expiryDate?: Date;
    }>;
    receivedDate?: Date;
    receivedBy?: string;
    notes?: string;
  }) {
    await this.page.goto('/procurement/grn/create');
    
    // Select PO
    await this.page.selectOption('[data-testid="po-select"]', data.poNumber);
    await this.page.click('[data-testid="load-po-button"]');
    
    // Wait for PO details to load
    await this.page.waitForSelector('[data-testid="po-items-table"]');
    
    // Update received quantities
    for (let i = 0; i < data.receivedItems.length; i++) {
      const item = data.receivedItems[i];
      
      await this.page.fill(`[data-testid="received-qty-${i}"]`, 
        item.quantityReceived.toString());
      
      if (item.qualityStatus) {
        await this.page.selectOption(`[data-testid="quality-status-${i}"]`, 
          item.qualityStatus);
      }
      
      if (item.batchNumber) {
        await this.page.fill(`[data-testid="batch-number-${i}"]`, item.batchNumber);
      }
      
      if (item.expiryDate) {
        await this.page.fill(`[data-testid="expiry-date-${i}"]`, 
          item.expiryDate.toISOString().split('T')[0]);
      }
    }
    
    // Set received date and by
    if (data.receivedDate) {
      await this.page.fill('[data-testid="received-date"]', 
        data.receivedDate.toISOString().split('T')[0]);
    }
    
    if (data.notes) {
      await this.page.fill('[data-testid="grn-notes"]', data.notes);
    }
    
    // Submit GRN
    await this.page.click('[data-testid="create-grn-button"]');
    await expect(this.page.locator('[data-testid="success-message"]')).toBeVisible();
    
    const successText = await this.page.locator('[data-testid="success-message"]').textContent();
    const grnNumber = successText?.match(/GRN-\d+/)?.[0];
    
    return grnNumber;
  }

  async createInvoice(data: {
    vendorId: string;
    poNumber: string;
    grnNumber?: string;
    invoiceNumber: string;
    invoiceDate?: Date;
    amount: number;
    taxAmount: number;
    totalAmount: number;
    dueDate?: Date;
    items: Array<{
      description: string;
      quantity: number;
      rate: number;
      amount: number;
    }>;
  }) {
    await this.page.goto('/finance/invoices/create');
    
    // Basic details
    await this.page.selectOption('[data-testid="vendor-select"]', data.vendorId);
    await this.page.fill('[data-testid="invoice-number"]', data.invoiceNumber);
    
    if (data.poNumber) {
      await this.page.selectOption('[data-testid="po-select"]', data.poNumber);
    }
    
    if (data.grnNumber) {
      await this.page.selectOption('[data-testid="grn-select"]', data.grnNumber);
    }
    
    // Invoice details
    if (data.invoiceDate) {
      await this.page.fill('[data-testid="invoice-date"]', 
        data.invoiceDate.toISOString().split('T')[0]);
    }
    
    if (data.dueDate) {
      await this.page.fill('[data-testid="due-date"]', 
        data.dueDate.toISOString().split('T')[0]);
    }
    
    // Line items
    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      
      if (i > 0) {
        await this.page.click('[data-testid="add-line-item"]');
      }
      
      await this.page.fill(`[data-testid="item-${i}-description"]`, item.description);
      await this.page.fill(`[data-testid="item-${i}-quantity"]`, item.quantity.toString());
      await this.page.fill(`[data-testid="item-${i}-rate"]`, item.rate.toString());
    }
    
    // Tax and totals
    await this.page.fill('[data-testid="tax-amount"]', data.taxAmount.toString());
    
    // Submit
    await this.page.click('[data-testid="create-invoice-button"]');
    await expect(this.page.locator('[data-testid="success-message"]')).toBeVisible();
  }

  async approveInvoice(invoiceNumber: string, options?: { approvalReason?: string }) {
    await this.page.goto(`/finance/invoices/${invoiceNumber}`);
    await this.page.click('[data-testid="approve-invoice-button"]');
    
    if (options?.approvalReason) {
      await this.page.fill('[data-testid="approval-reason"]', options.approvalReason);
    }
    
    await this.page.click('[data-testid="confirm-approval-button"]');
    await expect(this.page.locator('[data-testid="invoice-status"]')).toHaveText('APPROVED');
  }

  async initiatePayment(data: {
    invoiceId: string;
    amount: number;
    paymentMethod: string;
    bankDetails?: {
      bank: string;
      accountNumber: string;
      ifscCode: string;
      beneficiaryName: string;
    };
    paymentDate?: Date;
    reference: string;
  }) {
    await this.page.goto('/finance/payments/create');
    
    // Select invoice
    await this.page.selectOption('[data-testid="invoice-select"]', data.invoiceId);
    
    // Payment details
    await this.page.fill('[data-testid="payment-amount"]', data.amount.toString());
    await this.page.selectOption('[data-testid="payment-method"]', data.paymentMethod);
    
    if (data.bankDetails) {
      await this.page.selectOption('[data-testid="bank-select"]', data.bankDetails.bank);
      await this.page.fill('[data-testid="account-number"]', data.bankDetails.accountNumber);
      await this.page.fill('[data-testid="ifsc-code"]', data.bankDetails.ifscCode);
      await this.page.fill('[data-testid="beneficiary-name"]', data.bankDetails.beneficiaryName);
    }
    
    if (data.paymentDate) {
      await this.page.fill('[data-testid="payment-date"]', 
        data.paymentDate.toISOString().split('T')[0]);
    }
    
    await this.page.fill('[data-testid="payment-reference"]', data.reference);
    
    // Submit
    await this.page.click('[data-testid="initiate-payment-button"]');
    await expect(this.page.locator('[data-testid="success-message"]')).toBeVisible();
  }

  async retryFailedPayment(paymentId: string) {
    await this.page.goto(`/finance/payments/${paymentId}`);
    await this.page.click('[data-testid="retry-payment-button"]');
    await this.page.click('[data-testid="confirm-retry-button"]');
    await expect(this.page.locator('[data-testid="retry-message"]')).toBeVisible();
  }

  async calculateIncentive(data: {
    userId: string;
    transactionType: string;
    referenceId: string;
    baseAmount: number;
    incentiveRate: number;
    calculatedAmount: number;
    triggerEvent: string;
  }) {
    await this.page.goto('/incentives/calculate');
    
    await this.page.selectOption('[data-testid="user-select"]', data.userId);
    await this.page.selectOption('[data-testid="transaction-type"]', data.transactionType);
    await this.page.fill('[data-testid="reference-id"]', data.referenceId);
    await this.page.fill('[data-testid="base-amount"]', data.baseAmount.toString());
    await this.page.fill('[data-testid="incentive-rate"]', data.incentiveRate.toString());
    
    await this.page.click('[data-testid="calculate-incentive-button"]');
    await expect(this.page.locator('[data-testid="calculated-amount"]')).toHaveText(
      data.calculatedAmount.toString()
    );
    
    await this.page.click('[data-testid="save-incentive-button"]');
  }

  async approveIncentive(incentiveId: string) {
    await this.page.goto(`/incentives/${incentiveId}`);
    await this.page.click('[data-testid="approve-incentive-button"]');
    await this.page.click('[data-testid="confirm-approval-button"]');
    await expect(this.page.locator('[data-testid="incentive-status"]')).toHaveText('APPROVED');
  }

  async processPayout(data: {
    incentiveId: string;
    userId: string;
    amount: number;
    paymentMethod: string;
    bankAccount?: {
      accountNumber: string;
      ifscCode: string;
      accountHolderName: string;
    };
  }) {
    await this.page.goto('/incentives/payouts/create');
    
    await this.page.selectOption('[data-testid="incentive-select"]', data.incentiveId);
    await this.page.selectOption('[data-testid="user-select"]', data.userId);
    await this.page.fill('[data-testid="payout-amount"]', data.amount.toString());
    await this.page.selectOption('[data-testid="payment-method"]', data.paymentMethod);
    
    if (data.bankAccount) {
      await this.page.fill('[data-testid="account-number"]', data.bankAccount.accountNumber);
      await this.page.fill('[data-testid="ifsc-code"]', data.bankAccount.ifscCode);
      await this.page.fill('[data-testid="account-holder"]', data.bankAccount.accountHolderName);
    }
    
    await this.page.click('[data-testid="process-payout-button"]');
    await expect(this.page.locator('[data-testid="success-message"]')).toBeVisible();
  }

  async cancelOrder(data: {
    poNumber: string;
    reason: string;
    description: string;
    cancellationDate: Date;
    cancelledBy: string;
    refundAmount: number;
    restockQuantity: number;
  }) {
    await this.page.goto(`/procurement/purchase-orders/${data.poNumber}`);
    await this.page.click('[data-testid="cancel-order-button"]');
    
    await this.page.selectOption('[data-testid="cancellation-reason"]', data.reason);
    await this.page.fill('[data-testid="cancellation-description"]', data.description);
    await this.page.fill('[data-testid="refund-amount"]', data.refundAmount.toString());
    await this.page.fill('[data-testid="restock-quantity"]', data.restockQuantity.toString());
    
    await this.page.click('[data-testid="confirm-cancellation-button"]');
    await expect(this.page.locator('[data-testid="po-status"]')).toHaveText('CANCELLED');
  }

  async processIncentiveClawback(data: {
    originalIncentiveId: string;
    clawbackReason: string;
    clawbackAmount: number;
    adjustmentDate: Date;
  }) {
    await this.page.goto('/incentives/clawbacks/create');
    
    await this.page.selectOption('[data-testid="incentive-select"]', data.originalIncentiveId);
    await this.page.selectOption('[data-testid="clawback-reason"]', data.clawbackReason);
    await this.page.fill('[data-testid="clawback-amount"]', data.clawbackAmount.toString());
    await this.page.fill('[data-testid="adjustment-date"]', 
      data.adjustmentDate.toISOString().split('T')[0]);
    
    await this.page.click('[data-testid="process-clawback-button"]');
    await expect(this.page.locator('[data-testid="success-message"]')).toBeVisible();
  }

  async processRefund(data: {
    originalPaymentId: string;
    refundAmount: number;
    refundReason: string;
    refundMethod: string;
  }) {
    await this.page.goto('/finance/refunds/create');
    
    await this.page.selectOption('[data-testid="payment-select"]', data.originalPaymentId);
    await this.page.fill('[data-testid="refund-amount"]', data.refundAmount.toString());
    await this.page.selectOption('[data-testid="refund-reason"]', data.refundReason);
    await this.page.selectOption('[data-testid="refund-method"]', data.refundMethod);
    
    await this.page.click('[data-testid="process-refund-button"]');
    await expect(this.page.locator('[data-testid="success-message"]')).toBeVisible();
  }
}
