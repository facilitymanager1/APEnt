/**
 * Database Helper - E2E Test Support
 * Provides database operations for testing
 */

import { PrismaClient } from '@prisma/client';

export class DatabaseHelper {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient({
      datasources: {
        db: {
          url: process.env.TEST_DATABASE_URL || process.env.DATABASE_URL
        }
      }
    });
  }

  async setupTestData(testData: any) {
    // Create test user
    await this.prisma.user.upsert({
      where: { id: testData.userId },
      update: {},
      create: {
        id: testData.userId,
        email: `test-${testData.userId}@apent.com`,
        name: 'Test User',
        role: 'PROCUREMENT_MANAGER',
        status: 'ACTIVE'
      }
    });

    // Create test vendor
    await this.prisma.vendor.upsert({
      where: { id: testData.vendorId },
      update: {},
      create: {
        id: testData.vendorId,
        name: 'Test Vendor Ltd',
        email: `vendor-${testData.vendorId}@vendor.com`,
        phone: '+91-9876543210',
        address: 'Test Vendor Address',
        gstin: '27AAAAA0000A1Z5',
        panNumber: 'AAAAA0000A',
        status: 'ACTIVE',
        paymentTerms: 'NET_30',
        bankDetails: {
          accountNumber: '1234567890',
          ifscCode: 'BARB0MUMBAI',
          bankName: 'Bank of Baroda',
          accountHolderName: 'Test Vendor Ltd'
        }
      }
    });

    // Create test product
    await this.prisma.product.upsert({
      where: { id: testData.productId },
      update: {},
      create: {
        id: testData.productId,
        name: 'Test Product',
        description: 'Test product for E2E testing',
        category: 'TEST_CATEGORY',
        unitPrice: 1500,
        unit: 'PCS',
        hsn: '1234',
        taxRate: 18,
        status: 'ACTIVE'
      }
    });
  }

  async cleanupTestData(testData: any) {
    const deleteOperations = [
      this.prisma.tallySync.deleteMany({ where: { referenceId: { contains: testData.poNumber } } }),
      this.prisma.incentiveClawback.deleteMany({ where: { incentiveId: testData.incentiveId } }),
      this.prisma.payout.deleteMany({ where: { id: testData.payoutId } }),
      this.prisma.incentive.deleteMany({ where: { id: testData.incentiveId } }),
      this.prisma.paymentTransaction.deleteMany({ where: { id: testData.paymentId } }),
      this.prisma.invoice.deleteMany({ where: { invoiceNumber: testData.invoiceNumber } }),
      this.prisma.goodsReceipt.deleteMany({ where: { grnNumber: testData.grnNumber } }),
      this.prisma.purchaseOrder.deleteMany({ where: { poNumber: testData.poNumber } }),
      this.prisma.product.deleteMany({ where: { id: testData.productId } }),
      this.prisma.vendor.deleteMany({ where: { id: testData.vendorId } }),
      this.prisma.user.deleteMany({ where: { id: testData.userId } })
    ];

    await this.prisma.$transaction(deleteOperations);
  }

  async getPurchaseOrder(poNumber: string) {
    return await this.prisma.purchaseOrder.findFirst({
      where: { poNumber },
      include: {
        items: true,
        vendor: true,
        createdBy: true
      }
    });
  }

  async getGRN(grnNumber: string) {
    return await this.prisma.goodsReceipt.findFirst({
      where: { grnNumber },
      include: {
        items: true,
        purchaseOrder: true
      }
    });
  }

  async getInvoice(invoiceNumber: string) {
    return await this.prisma.invoice.findFirst({
      where: { invoiceNumber },
      include: {
        items: true,
        vendor: true,
        purchaseOrder: true
      }
    });
  }

  async getPayment(paymentId: string) {
    return await this.prisma.paymentTransaction.findFirst({
      where: { id: paymentId },
      include: {
        invoice: true
      }
    });
  }

  async getIncentive(incentiveId: string) {
    return await this.prisma.incentive.findFirst({
      where: { id: incentiveId },
      include: {
        user: true,
        payouts: true
      }
    });
  }

  async getPayout(payoutId: string) {
    return await this.prisma.payout.findFirst({
      where: { id: payoutId },
      include: {
        incentive: true,
        user: true
      }
    });
  }

  async getTallySync(referenceId: string) {
    return await this.prisma.tallySync.findFirst({
      where: { referenceId },
      orderBy: { createdAt: 'desc' }
    });
  }

  async getTallyCancellationSync(poNumber: string) {
    return await this.prisma.tallySync.findFirst({
      where: { 
        referenceId: poNumber,
        transactionType: 'CANCELLATION'
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async getInventoryLevel(productId: string) {
    return await this.prisma.inventory.findFirst({
      where: { productId }
    });
  }

  async getIncentiveClawback(incentiveId: string) {
    return await this.prisma.incentiveClawback.findFirst({
      where: { incentiveId },
      include: {
        originalIncentive: true
      }
    });
  }

  async getUserIncentiveBalance(userId: string) {
    const result = await this.prisma.incentive.aggregate({
      where: { 
        userId,
        status: { in: ['APPROVED', 'PAID'] }
      },
      _sum: {
        amount: true
      }
    });

    const clawbacks = await this.prisma.incentiveClawback.aggregate({
      where: {
        originalIncentive: {
          userId
        },
        status: 'PROCESSED'
      },
      _sum: {
        amount: true
      }
    });

    return {
      totalEarned: (result._sum.amount || 0) + (clawbacks._sum.amount || 0),
      totalClawback: Math.abs(clawbacks._sum.amount || 0)
    };
  }

  async getRefund(originalPaymentId: string) {
    return await this.prisma.refundTransaction.findFirst({
      where: { originalPaymentId },
      include: {
        originalPayment: true
      }
    });
  }

  async getCompleteFlowSummary(poNumber: string) {
    const po = await this.getPurchaseOrder(poNumber);
    if (!po) throw new Error(`PO ${poNumber} not found`);

    const grn = await this.prisma.goodsReceipt.findFirst({
      where: { purchaseOrderId: po.id }
    });

    const invoice = await this.prisma.invoice.findFirst({
      where: { purchaseOrderId: po.id }
    });

    const payment = invoice ? await this.prisma.paymentTransaction.findFirst({
      where: { invoiceId: invoice.id }
    }) : null;

    const tallySync = invoice ? await this.getTallySync(invoice.invoiceNumber) : null;

    const incentive = await this.prisma.incentive.findFirst({
      where: { referenceId: poNumber }
    });

    const payout = incentive ? await this.prisma.payout.findFirst({
      where: { incentiveId: incentive.id }
    }) : null;

    return {
      po,
      grn,
      invoice,
      payment,
      tallySync,
      incentive,
      payout,
      totalProcurement: invoice?.totalAmount || 0,
      totalPaid: payment?.amount || 0,
      totalIncentive: incentive?.amount || 0
    };
  }

  async getThreeWayMatchingResult(poNumber: string, grnNumber: string, invoiceNumber: string) {
    // Simulate three-way matching logic
    const po = await this.getPurchaseOrder(poNumber);
    const grn = await this.getGRN(grnNumber);
    const invoice = await this.getInvoice(invoiceNumber);

    if (!po || !grn || !invoice) {
      return { status: 'FAILED', discrepancies: ['Missing documents'] };
    }

    const discrepancies = [];

    // Check quantity matching
    const poQuantity = po.items.reduce((sum, item) => sum + item.quantity, 0);
    const grnQuantity = grn.items.reduce((sum, item) => sum + item.quantityReceived, 0);
    const invoiceQuantity = invoice.items.reduce((sum, item) => sum + item.quantity, 0);

    if (grnQuantity !== invoiceQuantity) {
      discrepancies.push({
        type: 'QUANTITY_VARIANCE',
        expected: grnQuantity,
        actual: invoiceQuantity,
        variance: Math.abs(grnQuantity - invoiceQuantity)
      });
    }

    // Check price matching (within 5% tolerance)
    const poAmount = po.totalAmount;
    const invoiceAmount = invoice.totalAmount;
    const priceDifference = Math.abs(poAmount - invoiceAmount);
    const priceVariancePercentage = (priceDifference / poAmount) * 100;

    if (priceVariancePercentage > 5) {
      discrepancies.push({
        type: 'PRICE_VARIANCE',
        expected: poAmount,
        actual: invoiceAmount,
        variance: priceDifference,
        percentage: priceVariancePercentage
      });
    }

    return {
      status: discrepancies.length === 0 ? 'MATCHED' : 'MATCHED_WITH_DISCREPANCIES',
      discrepancies
    };
  }

  async disconnect() {
    await this.prisma.$disconnect();
  }
}
