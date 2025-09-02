import { Request, Response, NextFunction } from 'express';
import { PurchaseOrder, PurchaseOrderItem, ServiceResponse } from '@apent/shared';
import { createServiceLogger } from '@apent/common';
import { ApprovalService } from '../services/approvalService';
import { DigitalSignatureService } from '../utils/digitalSignature';
import { createError } from '../middleware/errorHandler';

const logger = createServiceLogger('procurement:purchaseOrderController');

export class PurchaseOrderController {
  private approvalService: ApprovalService;
  private digitalSignatureService: DigitalSignatureService;

  constructor() {
    this.approvalService = new ApprovalService();
    this.digitalSignatureService = new DigitalSignatureService();
  }

  /**
   * Create a new purchase order
   */
  async createPurchaseOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.id || 'system';
      const poData = req.body;

      // Validate required fields
      if (!poData.vendorId || !poData.items || poData.items.length === 0) {
        throw createError('Vendor ID and items are required', 400, 'VALIDATION_ERROR');
      }

      // Generate PO number
      const poNumber = await this.generatePONumber();

      // Calculate totals
      const { subtotal, totalAmount } = this.calculateTotals(poData.items);

      // Create purchase order
      const purchaseOrder: PurchaseOrder = {
        id: crypto.randomUUID(),
        poNumber,
        vendorId: poData.vendorId,
        status: 'draft',
        orderDate: new Date(),
        requiredDate: poData.requiredDate ? new Date(poData.requiredDate) : undefined,
        subtotal,
        taxAmount: subtotal * 0.08, // 8% tax
        shippingAmount: poData.shippingAmount || 0,
        discountAmount: poData.discountAmount || 0,
        totalAmount: totalAmount + (subtotal * 0.08) + (poData.shippingAmount || 0) - (poData.discountAmount || 0),
        currency: 'INR',
        shippingAddress: poData.shippingAddress,
        billingAddress: poData.billingAddress,
        deliveryTerms: poData.deliveryTerms,
        approvalStatus: 'pending',
        approvalWorkflow: [],
        notes: poData.notes,
        termsAndConditions: poData.termsAndConditions,
        metadata: {},
        items: this.createPOItems(poData.items),
        digitalSignatures: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: userId,
        updatedBy: userId
      };

      // Determine approval workflow
      purchaseOrder.approvalWorkflow = await this.approvalService.determineApprovalWorkflow(
        purchaseOrder,
        userId
      );

      // Check if digital signature is required
      const signatureRequirements = this.digitalSignatureService.getSignatureRequirements(
        'purchase_order',
        purchaseOrder.totalAmount
      );

      if (signatureRequirements.requiresDigitalSignature) {
        purchaseOrder.metadata.requiresDigitalSignature = true;
        purchaseOrder.metadata.signatureRequirements = signatureRequirements;
      }

      // Save purchase order
      const savedPO = await this.savePurchaseOrder(purchaseOrder);

      // If no approval required, mark as approved
      if (purchaseOrder.approvalWorkflow.length === 0 || purchaseOrder.totalAmount < 1000) {
        savedPO.status = 'approved';
        savedPO.approvalStatus = 'approved';
        await this.savePurchaseOrder(savedPO);
      }

      logger.info('Purchase order created', {
        poId: savedPO.id,
        poNumber: savedPO.poNumber,
        totalAmount: savedPO.totalAmount,
        vendorId: savedPO.vendorId,
        itemCount: savedPO.items.length
      });

      const response: ServiceResponse<PurchaseOrder> = {
        success: true,
        data: savedPO,
        metadata: {
          requiresApproval: purchaseOrder.approvalWorkflow.length > 0,
          approvalSteps: purchaseOrder.approvalWorkflow.length,
          requiresDigitalSignature: signatureRequirements.requiresDigitalSignature
        }
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get purchase order by ID
   */
  async getPurchaseOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      
      const purchaseOrder = await this.findPurchaseOrderById(id);
      if (!purchaseOrder) {
        throw createError('Purchase order not found', 404, 'NOT_FOUND');
      }

      const response: ServiceResponse<PurchaseOrder> = {
        success: true,
        data: purchaseOrder
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update purchase order
   */
  async updatePurchaseOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = (req as any).user?.id || 'system';
      const updates = req.body;

      const purchaseOrder = await this.findPurchaseOrderById(id);
      if (!purchaseOrder) {
        throw createError('Purchase order not found', 404, 'NOT_FOUND');
      }

      // Check if PO can be updated
      if (['approved', 'sent', 'received', 'completed'].includes(purchaseOrder.status)) {
        throw createError('Cannot update purchase order in current status', 400, 'INVALID_STATUS');
      }

      // Update fields
      if (updates.items) {
        const { subtotal, totalAmount } = this.calculateTotals(updates.items);
        purchaseOrder.subtotal = subtotal;
        purchaseOrder.totalAmount = totalAmount + (subtotal * 0.08);
        purchaseOrder.items = this.createPOItems(updates.items);
      }

      if (updates.vendorId) purchaseOrder.vendorId = updates.vendorId;
      if (updates.requiredDate) purchaseOrder.requiredDate = new Date(updates.requiredDate);
      if (updates.deliveryTerms) purchaseOrder.deliveryTerms = updates.deliveryTerms;
      if (updates.notes) purchaseOrder.notes = updates.notes;

      purchaseOrder.updatedAt = new Date();
      purchaseOrder.updatedBy = userId;

      const savedPO = await this.savePurchaseOrder(purchaseOrder);

      logger.info('Purchase order updated', {
        poId: savedPO.id,
        poNumber: savedPO.poNumber,
        updatedBy: userId
      });

      const response: ServiceResponse<PurchaseOrder> = {
        success: true,
        data: savedPO
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Submit purchase order for approval
   */
  async submitForApproval(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = (req as any).user?.id || 'system';

      const purchaseOrder = await this.findPurchaseOrderById(id);
      if (!purchaseOrder) {
        throw createError('Purchase order not found', 404, 'NOT_FOUND');
      }

      if (purchaseOrder.status !== 'draft') {
        throw createError('Purchase order must be in draft status', 400, 'INVALID_STATUS');
      }

      // Update status
      purchaseOrder.status = 'pending_approval';
      purchaseOrder.updatedAt = new Date();
      purchaseOrder.updatedBy = userId;

      // Set current approver
      if (purchaseOrder.approvalWorkflow.length > 0) {
        const firstApprover = purchaseOrder.approvalWorkflow[0];
        purchaseOrder.currentApproverId = firstApprover.approverId;
      }

      const savedPO = await this.savePurchaseOrder(purchaseOrder);

      // Send notification to approver (mock)
      await this.notifyApprover(purchaseOrder.currentApproverId!, purchaseOrder);

      logger.info('Purchase order submitted for approval', {
        poId: savedPO.id,
        poNumber: savedPO.poNumber,
        currentApprover: purchaseOrder.currentApproverId
      });

      const response: ServiceResponse<PurchaseOrder> = {
        success: true,
        data: savedPO,
        metadata: {
          message: 'Purchase order submitted for approval',
          currentApprover: purchaseOrder.currentApproverId
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all purchase orders with filtering
   */
  async getPurchaseOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        status,
        vendorId,
        dateFrom,
        dateTo,
        sortBy = 'createdAt',
        sortOrder = 'desc'
      } = req.query;

      const filters = {
        status: status as string,
        vendorId: vendorId as string,
        dateFrom: dateFrom ? new Date(dateFrom as string) : undefined,
        dateTo: dateTo ? new Date(dateTo as string) : undefined
      };

      const result = await this.findPurchaseOrders(
        {
          page: Number(page),
          limit: Number(limit),
          sortBy: sortBy as string,
          sortOrder: sortOrder as 'asc' | 'desc'
        },
        filters
      );

      const response: ServiceResponse = {
        success: true,
        data: result.data,
        metadata: {
          pagination: result.pagination
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Cancel purchase order
   */
  async cancelPurchaseOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const userId = (req as any).user?.id || 'system';

      const purchaseOrder = await this.findPurchaseOrderById(id);
      if (!purchaseOrder) {
        throw createError('Purchase order not found', 404, 'NOT_FOUND');
      }

      if (['completed', 'cancelled'].includes(purchaseOrder.status)) {
        throw createError('Cannot cancel purchase order in current status', 400, 'INVALID_STATUS');
      }

      purchaseOrder.status = 'cancelled';
      purchaseOrder.metadata.cancellationReason = reason;
      purchaseOrder.metadata.cancelledBy = userId;
      purchaseOrder.metadata.cancelledAt = new Date();
      purchaseOrder.updatedAt = new Date();
      purchaseOrder.updatedBy = userId;

      const savedPO = await this.savePurchaseOrder(purchaseOrder);

      logger.info('Purchase order cancelled', {
        poId: savedPO.id,
        poNumber: savedPO.poNumber,
        reason,
        cancelledBy: userId
      });

      const response: ServiceResponse<PurchaseOrder> = {
        success: true,
        data: savedPO,
        metadata: {
          message: 'Purchase order cancelled successfully'
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  // Private helper methods

  private generatePONumber(): Promise<string> {
    const year = new Date().getFullYear();
    const timestamp = Date.now().toString().slice(-6);
    return Promise.resolve(`PO-${year}-${timestamp}`);
  }

  private calculateTotals(items: any[]): { subtotal: number; totalAmount: number } {
    const subtotal = items.reduce((sum, item) => {
      const lineTotal = item.quantity * item.unitPrice;
      return sum + lineTotal - (item.discountAmount || 0);
    }, 0);

    return { subtotal, totalAmount: subtotal };
  }

  private createPOItems(items: any[]): PurchaseOrderItem[] {
    return items.map((item, index) => ({
      id: crypto.randomUUID(),
      purchaseOrderId: '', // Will be set when saving
      productId: item.productId,
      lineNumber: index + 1,
      quantityOrdered: item.quantity,
      quantityReceived: 0,
      quantityCancelled: 0,
      unitPrice: item.unitPrice,
      discountPercent: item.discountPercent || 0,
      discountAmount: item.discountAmount || 0,
      lineTotal: item.quantity * item.unitPrice - (item.discountAmount || 0),
      requiredDate: item.requiredDate ? new Date(item.requiredDate) : undefined,
      status: 'open',
      notes: item.notes,
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date()
    }));
  }

  // Mock database operations
  private async savePurchaseOrder(po: PurchaseOrder): Promise<PurchaseOrder> {
    // Mock implementation
    logger.info('Purchase order saved', { id: po.id });
    return po;
  }

  private async findPurchaseOrderById(id: string): Promise<PurchaseOrder | null> {
    // Mock implementation
    return null;
  }

  private async findPurchaseOrders(pagination: any, filters: any): Promise<any> {
    // Mock implementation
    return {
      data: [],
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: 0,
        totalPages: 0
      }
    };
  }

  private async notifyApprover(approverId: string, po: PurchaseOrder): Promise<void> {
    // Mock notification
    logger.info('Approver notified', { approverId, poId: po.id });
  }
}
