import express from 'express';
import { Request, Response } from 'express';
import { 
  GoodsReceiptNote, 
  GRNItem, 
  GRNDiscrepancy,
  ServiceResponse,
  PaginatedResponse 
} from '@apent/shared';
import { validateRequest, validateParams, validateQuery, schemas } from '../middleware/validation';
import { simulateAuth, validateInventoryPermission, AuthenticatedRequest } from '../middleware/requestLogger';
import { createServiceLogger } from '@apent/common';

const router = express.Router();
const logger = createServiceLogger('inventory-grn');

// Apply authentication to all routes
router.use(simulateAuth);

/**
 * @route   POST /api/grn
 * @desc    Create new Goods Receipt Note
 * @access  Private (requires inventory:grn_create permission)
 */
router.post('/',
  validateInventoryPermission('inventory:grn_create'),
  validateRequest(schemas.grn.create),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const grnData = req.body;
      const userId = req.user!.id;

      logger.info('Creating new GRN', {
        vendorId: grnData.vendorId,
        purchaseOrderId: grnData.purchaseOrderId,
        itemCount: grnData.items.length,
        userId
      });

      // Mock GRN creation - replace with actual database logic
      const grn: GoodsReceiptNote = {
        id: `grn-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        grnNumber: `GRN-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
        purchaseOrderId: grnData.purchaseOrderId,
        vendorId: grnData.vendorId,
        receiptDate: new Date(grnData.receiptDate),
        receivedBy: userId,
        receivedByName: req.user!.username,
        status: 'draft',
        totalQuantityReceived: grnData.items.reduce((sum: number, item: any) => sum + item.quantityReceived, 0),
        totalValue: grnData.items.reduce((sum: number, item: any) => sum + (item.quantityReceived * item.unitPrice), 0),
        currency: 'INR',
        deliveryNote: grnData.deliveryNote,
        vehicleNumber: grnData.vehicleNumber,
        driverName: grnData.driverName,
        qualityCheck: 'pending',
        items: grnData.items.map((item: any, index: number) => ({
          id: `grn-item-${Date.now()}-${index}`,
          grnId: `grn-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          ...item,
          lineValue: item.quantityReceived * item.unitPrice,
          createdAt: new Date(),
          updatedAt: new Date()
        })),
        discrepancies: [],
        notes: grnData.notes,
        attachments: [],
        metadata: {
          createdBy: userId,
          createdVia: 'api'
        },
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: userId,
        updatedBy: userId
      };

      // Auto-detect discrepancies
      const discrepancies = await detectDiscrepancies(grn);
      grn.discrepancies = discrepancies;

      if (discrepancies.length > 0) {
        logger.warn('Discrepancies detected during GRN creation', {
          grnId: grn.id,
          discrepancyCount: discrepancies.length
        });
      }

      const response: ServiceResponse<GoodsReceiptNote> = {
        success: true,
        data: grn,
        metadata: {
          discrepancyCount: discrepancies.length,
          qualityCheckRequired: grn.qualityCheck === 'pending'
        }
      };

      res.status(201).json(response);

    } catch (error) {
      logger.error('Failed to create GRN', { error });
      throw error;
    }
  }
);

/**
 * @route   GET /api/grn
 * @desc    List GRNs with filtering and pagination
 * @access  Private (requires inventory:read permission)
 */
router.get('/',
  validateInventoryPermission('inventory:read'),
  validateQuery(schemas.pagination.concat(schemas.dateRange)),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { page = 1, limit = 20, sortBy = 'receiptDate', sortOrder = 'desc' } = req.query;
      const { startDate, endDate, status, vendorId, purchaseOrderId } = req.query;

      logger.info('Fetching GRNs list', {
        page,
        limit,
        filters: { status, vendorId, purchaseOrderId, startDate, endDate }
      });

      // Mock data - replace with actual database query
      const mockGRNs: GoodsReceiptNote[] = [
        {
          id: 'grn-001',
          grnNumber: 'GRN-2025-001',
          vendorId: 'vendor-001',
          receiptDate: new Date('2025-08-01'),
          receivedBy: 'user-123',
          receivedByName: 'John Doe',
          status: 'completed',
          totalQuantityReceived: 100,
          totalValue: 1050.00,
          currency: 'INR',
          qualityCheck: 'passed',
          items: [],
          discrepancies: [],
          createdAt: new Date('2025-08-01'),
          updatedAt: new Date('2025-08-01')
        },
        {
          id: 'grn-002',
          grnNumber: 'GRN-2025-002',
          vendorId: 'vendor-002',
          receiptDate: new Date('2025-08-02'),
          receivedBy: 'user-456',
          receivedByName: 'Jane Smith',
          status: 'draft',
          totalQuantityReceived: 75,
          totalValue: 750.00,
          currency: 'INR',
          qualityCheck: 'pending',
          items: [],
          discrepancies: [],
          createdAt: new Date('2025-08-02'),
          updatedAt: new Date('2025-08-02')
        }
      ];

      // Apply filters (mock implementation)
      let filteredGRNs = mockGRNs;
      if (status) {
        filteredGRNs = filteredGRNs.filter(grn => grn.status === status);
      }
      if (vendorId) {
        filteredGRNs = filteredGRNs.filter(grn => grn.vendorId === vendorId);
      }

      const total = filteredGRNs.length;
      const totalPages = Math.ceil(total / Number(limit));
      const startIndex = (Number(page) - 1) * Number(limit);
      const paginatedGRNs = filteredGRNs.slice(startIndex, startIndex + Number(limit));

      const response: ServiceResponse<PaginatedResponse<GoodsReceiptNote>> = {
        success: true,
        data: {
          data: paginatedGRNs,
          pagination: {
            page: Number(page),
            limit: Number(limit),
            total,
            totalPages
          }
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to fetch GRNs', { error });
      throw error;
    }
  }
);

/**
 * @route   GET /api/grn/:id
 * @desc    Get GRN details
 * @access  Private (requires inventory:read permission)
 */
router.get('/:id',
  validateInventoryPermission('inventory:read'),
  validateParams(Joi.object({ id: schemas.uuid })),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      logger.info('Fetching GRN details', { grnId: id });

      // Mock GRN details - replace with actual database query
      const grn: GoodsReceiptNote = {
        id,
        grnNumber: 'GRN-2025-001',
        purchaseOrderId: 'po-001',
        vendorId: 'vendor-001',
        receiptDate: new Date('2025-08-01'),
        receivedBy: 'user-123',
        receivedByName: 'John Doe',
        status: 'completed',
        totalQuantityReceived: 100,
        totalValue: 1050.00,
        currency: 'INR',
        deliveryNote: 'DN-001',
        vehicleNumber: 'TRK-001',
        driverName: 'Driver Name',
        qualityCheck: 'passed',
        qualityCheckBy: 'qc-user-001',
        qualityCheckDate: new Date('2025-08-01'),
        qualityCheckNotes: 'All items passed quality check',
        items: [
          {
            id: 'grn-item-001',
            grnId: id,
            productId: 'product-001',
            batchNumber: 'B2025-001',
            quantityReceived: 100,
            quantityAccepted: 95,
            quantityRejected: 5,
            unitPrice: 10.50,
            lineValue: 1050.00,
            expiryDate: new Date('2025-12-31'),
            locationCode: 'A-01-01',
            qualityGrade: 'A',
            damageType: 'none',
            createdAt: new Date(),
            updatedAt: new Date()
          }
        ],
        discrepancies: [
          {
            id: 'disc-001',
            grnId: id,
            grnItemId: 'grn-item-001',
            discrepancyType: 'quantity',
            description: '5 units rejected due to packaging damage',
            quantityExpected: 100,
            quantityReceived: 100,
            variance: -5,
            impact: 'low',
            status: 'resolved',
            reportedBy: 'user-123',
            reportedDate: new Date('2025-08-01'),
            resolvedBy: 'supervisor-001',
            resolvedDate: new Date('2025-08-01'),
            resolution: 'Accepted variance, vendor credited',
            actionRequired: 'Contact vendor for improved packaging',
            costImpact: 52.50,
            vendorNotified: true,
            vendorResponse: 'Will improve packaging for future deliveries'
          }
        ],
        notes: 'Standard delivery, minor packaging issues',
        attachments: ['photo1.jpg', 'delivery_note.pdf'],
        metadata: {
          processedTime: '00:45:30',
          qualityCheckDuration: '00:15:20'
        },
        createdAt: new Date('2025-08-01'),
        updatedAt: new Date('2025-08-01'),
        createdBy: 'user-123',
        updatedBy: 'user-123'
      };

      const response: ServiceResponse<GoodsReceiptNote> = {
        success: true,
        data: grn
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to fetch GRN details', { grnId: req.params.id, error });
      throw error;
    }
  }
);

/**
 * @route   PUT /api/grn/:id
 * @desc    Update GRN
 * @access  Private (requires inventory:grn_create permission)
 */
router.put('/:id',
  validateInventoryPermission('inventory:grn_create'),
  validateParams(Joi.object({ id: schemas.uuid })),
  validateRequest(schemas.grn.update),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const updateData = req.body;
      const userId = req.user!.id;

      logger.info('Updating GRN', { grnId: id, updateFields: Object.keys(updateData), userId });

      // Mock update - replace with actual database logic
      const updatedGRN: Partial<GoodsReceiptNote> = {
        id,
        ...updateData,
        updatedAt: new Date(),
        updatedBy: userId
      };

      const response: ServiceResponse<Partial<GoodsReceiptNote>> = {
        success: true,
        data: updatedGRN,
        metadata: {
          updatedFields: Object.keys(updateData)
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to update GRN', { grnId: req.params.id, error });
      throw error;
    }
  }
);

/**
 * @route   POST /api/grn/:id/complete
 * @desc    Complete GRN and post to inventory
 * @access  Private (requires inventory:grn_complete permission)
 */
router.post('/:id/complete',
  validateInventoryPermission('inventory:grn_complete'),
  validateParams(Joi.object({ id: schemas.uuid })),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const userId = req.user!.id;

      logger.info('Completing GRN and posting to inventory', { grnId: id, userId });

      // Mock completion process - replace with actual business logic
      const result = {
        grnId: id,
        status: 'completed',
        postedToInventory: true,
        batchesCreated: 2,
        stockMovementsCreated: 2,
        discrepanciesResolved: 1,
        completedAt: new Date(),
        completedBy: userId,
        inventoryImpact: {
          totalQuantityAdded: 95,
          totalValueAdded: 997.50,
          locationsUpdated: ['A-01-01', 'A-01-02'],
          batchesCreated: ['B2025-001', 'B2025-002']
        }
      };

      const response: ServiceResponse<typeof result> = {
        success: true,
        data: result,
        metadata: {
          processTime: '00:02:15',
          autoPostingEnabled: true
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to complete GRN', { grnId: req.params.id, error });
      throw error;
    }
  }
);

/**
 * @route   GET /api/grn/:id/discrepancies
 * @desc    Get GRN discrepancies
 * @access  Private (requires inventory:read permission)
 */
router.get('/:id/discrepancies',
  validateInventoryPermission('inventory:read'),
  validateParams(Joi.object({ id: schemas.uuid })),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      logger.info('Fetching GRN discrepancies', { grnId: id });

      // Mock discrepancies - replace with actual database query
      const discrepancies: GRNDiscrepancy[] = [
        {
          id: 'disc-001',
          grnId: id,
          grnItemId: 'grn-item-001',
          discrepancyType: 'quantity',
          description: '5 units rejected due to packaging damage',
          quantityExpected: 100,
          quantityReceived: 100,
          variance: -5,
          impact: 'low',
          status: 'resolved',
          reportedBy: 'user-123',
          reportedDate: new Date('2025-08-01'),
          resolvedBy: 'supervisor-001',
          resolvedDate: new Date('2025-08-01'),
          resolution: 'Accepted variance, vendor credited',
          actionRequired: 'Contact vendor for improved packaging',
          costImpact: 52.50,
          vendorNotified: true,
          vendorResponse: 'Will improve packaging for future deliveries'
        }
      ];

      const response: ServiceResponse<GRNDiscrepancy[]> = {
        success: true,
        data: discrepancies,
        metadata: {
          totalDiscrepancies: discrepancies.length,
          openDiscrepancies: discrepancies.filter(d => d.status === 'open').length,
          resolvedDiscrepancies: discrepancies.filter(d => d.status === 'resolved').length
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to fetch GRN discrepancies', { grnId: req.params.id, error });
      throw error;
    }
  }
);

// Helper function to detect discrepancies
async function detectDiscrepancies(grn: GoodsReceiptNote): Promise<GRNDiscrepancy[]> {
  const discrepancies: GRNDiscrepancy[] = [];

  for (const item of grn.items) {
    // Check for quantity discrepancies
    if (item.quantityRejected > 0) {
      discrepancies.push({
        id: `disc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        grnId: grn.id,
        grnItemId: item.id,
        discrepancyType: 'quantity',
        description: `${item.quantityRejected} units rejected`,
        quantityExpected: item.quantityReceived,
        quantityReceived: item.quantityReceived,
        variance: -item.quantityRejected,
        impact: item.quantityRejected > (item.quantityReceived * 0.1) ? 'high' : 'low',
        status: 'open',
        reportedBy: grn.receivedBy,
        reportedDate: grn.receiptDate,
        actionRequired: 'Review rejection reason and contact vendor if necessary',
        costImpact: (item.quantityRejected || 0) * item.unitPrice,
        vendorNotified: false
      });
    }

    // Check for quality issues
    if (item.qualityGrade === 'C' || item.qualityGrade === 'rejected') {
      discrepancies.push({
        id: `disc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        grnId: grn.id,
        grnItemId: item.id,
        discrepancyType: 'quality',
        description: `Quality grade: ${item.qualityGrade}`,
        impact: item.qualityGrade === 'rejected' ? 'critical' : 'medium',
        status: 'open',
        reportedBy: grn.receivedBy,
        reportedDate: grn.receiptDate,
        actionRequired: 'Quality review required',
        vendorNotified: false
      });
    }

    // Check for damage
    if (item.damageType && item.damageType !== 'none') {
      discrepancies.push({
        id: `disc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        grnId: grn.id,
        grnItemId: item.id,
        discrepancyType: 'damage',
        description: `Damage type: ${item.damageType}`,
        impact: 'medium',
        status: 'open',
        reportedBy: grn.receivedBy,
        reportedDate: grn.receiptDate,
        actionRequired: 'Assess damage impact and vendor liability',
        vendorNotified: false
      });
    }
  }

  return discrepancies;
}

import Joi from 'joi';

export default router;
