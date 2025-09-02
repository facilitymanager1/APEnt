import express from 'express';
import Joi from 'joi';
import { createServiceLogger } from '@apent/common';
import { validateRequest } from '../middleware/validation';
import { StockAdjustment, StockAdjustmentItem } from '@apent/shared';

const router = express.Router();
const logger = createServiceLogger('inventory-adjustment');

// Validation schemas
const adjustmentCreateSchema = Joi.object({
  adjustmentType: Joi.string().valid('count', 'correction', 'write_off', 'write_on', 'damage', 'expiry', 'theft').required(),
  reason: Joi.string().required(),
  approvalRequired: Joi.boolean().default(false),
  notes: Joi.string().optional(),
  items: Joi.array().items(
    Joi.object({
      productId: Joi.string().required(),
      batchId: Joi.string().optional(),
      locationCode: Joi.string().required(),
      systemQuantity: Joi.number().required(),
      physicalQuantity: Joi.number().required(),
      unitCost: Joi.number().required(),
      reason: Joi.string().optional()
    })
  ).min(1).required()
});

const adjustmentQuerySchema = Joi.object({
  adjustmentType: Joi.string().valid('count', 'correction', 'write_off', 'write_on', 'damage', 'expiry', 'theft').optional(),
  status: Joi.string().valid('draft', 'pending_approval', 'approved', 'posted', 'cancelled').optional(),
  dateFrom: Joi.date().optional(),
  dateTo: Joi.date().optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20)
});

const adjustmentApprovalSchema = Joi.object({
  adjustmentId: Joi.string().required(),
  action: Joi.string().valid('approve', 'reject').required(),
  approverNotes: Joi.string().optional()
});

/**
 * POST /api/adjustment
 * Create a new stock adjustment
 */
router.post('/', validateRequest(adjustmentCreateSchema), async (req, res) => {
  try {
    const {
      adjustmentType,
      reason,
      approvalRequired,
      notes,
      items
    } = req.body;

    // Generate adjustment ID
    const adjustmentId = `ADJ-${Date.now()}`;
    
    // Calculate total cost impact
    const totalCostImpact = items.reduce((sum: number, item: any) => {
      const adjustmentQuantity = item.physicalQuantity - item.systemQuantity;
      return sum + (adjustmentQuantity * item.unitCost);
    }, 0);

    // Determine if approval is required
    const needsApproval = approvalRequired || Math.abs(totalCostImpact) > 1000; // $1000 threshold

    // Create adjustment items
    const adjustmentItems: StockAdjustmentItem[] = items.map((item: any, index: number) => ({
      id: `ITEM-${adjustmentId}-${index}`,
      adjustmentId,
      productId: item.productId,
      batchId: item.batchId,
      locationCode: item.locationCode,
      systemQuantity: item.systemQuantity,
      physicalQuantity: item.physicalQuantity,
      adjustmentQuantity: item.physicalQuantity - item.systemQuantity,
      unitCost: item.unitCost,
      costImpact: (item.physicalQuantity - item.systemQuantity) * item.unitCost,
      reason: item.reason,
      variantPercent: ((item.physicalQuantity - item.systemQuantity) / item.systemQuantity) * 100,
      createdAt: new Date(),
      updatedAt: new Date()
    }));

    const adjustment: StockAdjustment = {
      id: adjustmentId,
      adjustmentNumber: `SA-${Date.now()}`,
      adjustmentType,
      status: needsApproval ? 'pending_approval' : 'approved',
      adjustmentDate: new Date(),
      reason,
      approvalRequired: needsApproval,
      approvedBy: needsApproval ? undefined : 'auto_approved',
      approvedDate: needsApproval ? undefined : new Date(),
      totalCostImpact,
      currency: 'INR',
      items: adjustmentItems,
      notes,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    logger.info('Stock adjustment created', { 
      adjustmentId, 
      adjustmentType, 
      itemCount: items.length,
      totalCostImpact,
      needsApproval 
    });

    res.status(201).json({
      message: needsApproval 
        ? 'Stock adjustment created and pending approval'
        : 'Stock adjustment created and approved',
      adjustment,
      requiresApproval: needsApproval
    });

  } catch (error) {
    logger.error('Failed to create stock adjustment', { error, body: req.body });
    res.status(500).json({ 
      error: 'Failed to create stock adjustment',
      message: 'An internal error occurred while creating the adjustment'
    });
  }
});

/**
 * GET /api/adjustment
 * List stock adjustments with filtering and pagination
 */
router.get('/', validateRequest(adjustmentQuerySchema), async (req, res) => {
  try {
    const {
      adjustmentType,
      status,
      dateFrom,
      dateTo,
      page,
      limit
    } = req.query as any;

    // Mock data - replace with actual database queries
    const mockAdjustments: StockAdjustment[] = [
      {
        id: 'ADJ-001',
        adjustmentNumber: 'SA-240101001',
        adjustmentType: 'damage',
        status: 'posted',
        adjustmentDate: new Date('2024-01-20'),
        reason: 'Product damaged during handling',
        approvalRequired: false,
        approvedBy: 'manager456',
        approvedDate: new Date('2024-01-20'),
        totalCostImpact: -127.50,
        currency: 'INR',
        items: [
          {
            id: 'ITEM-ADJ-001-0',
            adjustmentId: 'ADJ-001',
            productId: 'PROD-001',
            batchId: 'BATCH-001',
            locationCode: 'LOC-001',
            systemQuantity: 100,
            physicalQuantity: 95,
            adjustmentQuantity: -5,
            unitCost: 25.50,
            costImpact: -127.50,
            reason: 'Damaged units found',
            variantPercent: -5.0,
            createdAt: new Date('2024-01-20'),
            updatedAt: new Date('2024-01-20')
          }
        ],
        createdAt: new Date('2024-01-20'),
        updatedAt: new Date('2024-01-20')
      }
    ];

    // Apply filters
    let filteredAdjustments = mockAdjustments;

    if (adjustmentType) {
      filteredAdjustments = filteredAdjustments.filter(adj => adj.adjustmentType === adjustmentType);
    }

    if (status) {
      filteredAdjustments = filteredAdjustments.filter(adj => adj.status === status);
    }

    if (dateFrom) {
      const fromDate = new Date(dateFrom);
      filteredAdjustments = filteredAdjustments.filter(adj => adj.adjustmentDate >= fromDate);
    }

    if (dateTo) {
      const toDate = new Date(dateTo);
      filteredAdjustments = filteredAdjustments.filter(adj => adj.adjustmentDate <= toDate);
    }

    // Pagination
    const offset = (page - 1) * limit;
    const paginatedAdjustments = filteredAdjustments.slice(offset, offset + limit);

    const response = {
      adjustments: paginatedAdjustments,
      pagination: {
        page,
        limit,
        total: filteredAdjustments.length,
        totalPages: Math.ceil(filteredAdjustments.length / limit)
      },
      summary: {
        totalAdjustments: filteredAdjustments.length,
        pendingApproval: filteredAdjustments.filter(adj => adj.status === 'pending_approval').length,
        totalCostImpact: filteredAdjustments.reduce((sum, adj) => sum + adj.totalCostImpact, 0)
      }
    };

    logger.info('Adjustment list retrieved', { 
      filters: { adjustmentType, status },
      resultCount: paginatedAdjustments.length 
    });

    res.json(response);

  } catch (error) {
    logger.error('Failed to retrieve adjustment list', { error });
    res.status(500).json({ 
      error: 'Failed to retrieve adjustment list',
      message: 'An internal error occurred while fetching adjustments'
    });
  }
});

/**
 * GET /api/adjustment/:adjustmentId
 * Get specific adjustment details
 */
router.get('/:adjustmentId', async (req, res) => {
  try {
    const { adjustmentId } = req.params;

    // Mock adjustment data
    const mockAdjustment = {
      id: 'ADJ-001',
      adjustmentNumber: 'SA-240101001',
      adjustmentType: 'damage',
      status: 'posted',
      adjustmentDate: new Date('2024-01-20'),
      reason: 'Product damaged during handling',
      approvalRequired: false,
      approvedBy: 'manager456',
      approvedDate: new Date('2024-01-20'),
      totalCostImpact: -127.50,
      currency: 'INR',
      items: [
        {
          id: 'ITEM-ADJ-001-0',
          adjustmentId: 'ADJ-001',
          productId: 'PROD-001',
          batchId: 'BATCH-001',
          locationCode: 'LOC-001',
          systemQuantity: 100,
          physicalQuantity: 95,
          adjustmentQuantity: -5,
          unitCost: 25.50,
          costImpact: -127.50,
          reason: 'Damaged units found',
          variantPercent: -5.0,
          createdAt: new Date('2024-01-20'),
          updatedAt: new Date('2024-01-20')
        }
      ],
      createdAt: new Date('2024-01-20'),
      updatedAt: new Date('2024-01-20')
    };

    if (adjustmentId !== 'ADJ-001') {
      return res.status(404).json({
        error: 'Adjustment not found',
        message: `Adjustment with ID ${adjustmentId} does not exist`
      });
    }

    logger.info('Adjustment details retrieved', { adjustmentId });

    res.json({
      adjustment: mockAdjustment
    });

  } catch (error) {
    logger.error('Failed to retrieve adjustment details', { error, adjustmentId: req.params.adjustmentId });
    res.status(500).json({ 
      error: 'Failed to retrieve adjustment details',
      message: 'An internal error occurred while fetching adjustment details'
    });
  }
});

/**
 * POST /api/adjustment/approve
 * Approve or reject a pending adjustment
 */
router.post('/approve', validateRequest(adjustmentApprovalSchema), async (req, res) => {
  try {
    const { adjustmentId, action, approverNotes } = req.body;

    // Validate adjustment exists and is pending
    const approvalResult = {
      adjustmentId,
      action,
      approverNotes,
      approvedBy: 'manager456', // From auth context
      approvedDate: new Date(),
      status: action === 'approve' ? 'approved' : 'cancelled'
    };

    logger.info('Adjustment approval processed', { 
      adjustmentId, 
      action,
      approvedBy: 'manager456'
    });

    res.json({
      message: `Adjustment ${action}d successfully`,
      approval: approvalResult
    });

  } catch (error) {
    logger.error('Failed to process adjustment approval', { error, body: req.body });
    res.status(500).json({ 
      error: 'Failed to process adjustment approval',
      message: 'An internal error occurred during approval process'
    });
  }
});

/**
 * GET /api/adjustment/pending
 * Get all adjustments pending approval
 */
router.get('/pending', async (req, res) => {
  try {
    // Mock pending adjustments
    const pendingAdjustments = [
      {
        id: 'ADJ-PEND-001',
        adjustmentNumber: 'SA-240102001',
        adjustmentType: 'write_on',
        status: 'pending_approval',
        adjustmentDate: new Date(),
        reason: 'Cycle count discrepancy',
        totalCostImpact: 2500.00,
        currency: 'INR',
        createdAt: new Date()
      }
    ];

    logger.info('Pending adjustments retrieved', { 
      count: pendingAdjustments.length 
    });

    res.json({
      pendingAdjustments,
      summary: {
        totalPending: pendingAdjustments.length,
        totalCostImpact: pendingAdjustments.reduce((sum: number, adj: any) => sum + adj.totalCostImpact, 0)
      }
    });

  } catch (error) {
    logger.error('Failed to retrieve pending adjustments', { error });
    res.status(500).json({ 
      error: 'Failed to retrieve pending adjustments',
      message: 'An internal error occurred while fetching pending adjustments'
    });
  }
});

export default router;
