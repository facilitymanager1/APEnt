import express from 'express';
import Joi from 'joi';
import { createServiceLogger } from '@apent/common';
import { validateRequest } from '../middleware/validation';
import { StockMovement } from '@apent/shared';

const router = express.Router();
const logger = createServiceLogger('inventory-movement');

// Define movement types based on the interface
const MOVEMENT_TYPES = ['receipt', 'issue', 'transfer', 'adjustment', 'return', 'sale', 'damage', 'expiry'];

// Validation schemas
const movementQuerySchema = Joi.object({
  movementType: Joi.string().valid(...MOVEMENT_TYPES).optional(),
  transactionType: Joi.string().valid('in', 'out').optional(),
  productId: Joi.string().optional(),
  locationCode: Joi.string().optional(),
  batchId: Joi.string().optional(),
  dateFrom: Joi.date().optional(),
  dateTo: Joi.date().optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20)
});

const movementCreateSchema = Joi.object({
  productId: Joi.string().required(),
  batchId: Joi.string().optional(),
  movementType: Joi.string().valid(...MOVEMENT_TYPES).required(),
  transactionType: Joi.string().valid('in', 'out').required(),
  quantity: Joi.number().positive().required(),
  fromLocationCode: Joi.string().optional(),
  toLocationCode: Joi.string().optional(),
  unitCost: Joi.number().optional(),
  referenceType: Joi.string().valid('grn', 'sales_order', 'transfer_order', 'adjustment', 'return').optional(),
  referenceId: Joi.string().optional(),
  referenceNumber: Joi.string().optional(),
  reason: Joi.string().optional(),
  notes: Joi.string().optional()
});

/**
 * GET /api/movement
 * List stock movements with filtering and pagination
 */
router.get('/', validateRequest(movementQuerySchema), async (req, res) => {
  try {
    const {
      movementType,
      transactionType,
      productId,
      locationCode,
      batchId,
      dateFrom,
      dateTo,
      page,
      limit
    } = req.query as any;

    // Mock data - replace with actual database queries
    const mockMovements: StockMovement[] = [
      {
        id: 'MOV-001',
        movementNumber: 'SM-240101001',
        productId: 'PROD-001',
        batchId: 'BATCH-001',
        movementType: 'receipt',
        transactionType: 'in',
        quantity: 100,
        unitCost: 25.50,
        totalCost: 2550.00,
        currency: 'INR',
        fromLocationCode: undefined,
        toLocationCode: 'LOC-001',
        referenceType: 'grn',
        referenceId: 'GRN-001',
        referenceNumber: 'GRN-001',
        reason: 'Initial receipt from vendor',
        processedBy: 'user123',
        processedDate: new Date('2024-01-16'),
        notes: 'Initial receipt from vendor',
        createdAt: new Date('2024-01-16'),
        updatedAt: new Date('2024-01-16')
      },
      {
        id: 'MOV-002',
        movementNumber: 'SM-240101002',
        productId: 'PROD-001',
        batchId: 'BATCH-001',
        movementType: 'issue',
        transactionType: 'out',
        quantity: 10,
        unitCost: 25.50,
        totalCost: 255.00,
        currency: 'INR',
        fromLocationCode: 'LOC-001',
        toLocationCode: undefined,
        referenceType: 'sales_order',
        referenceId: 'SO-001',
        referenceNumber: 'SO-001',
        reason: 'Sales order fulfillment',
        processedBy: 'user456',
        processedDate: new Date('2024-01-20'),
        notes: 'Issued for sales order',
        createdAt: new Date('2024-01-20'),
        updatedAt: new Date('2024-01-20')
      }
    ];

    // Apply filters
    let filteredMovements = mockMovements;

    if (movementType) {
      filteredMovements = filteredMovements.filter(mov => mov.movementType === movementType);
    }

    if (transactionType) {
      filteredMovements = filteredMovements.filter(mov => mov.transactionType === transactionType);
    }

    if (productId) {
      filteredMovements = filteredMovements.filter(mov => mov.productId === productId);
    }

    if (locationCode) {
      filteredMovements = filteredMovements.filter(mov => 
        mov.fromLocationCode === locationCode || mov.toLocationCode === locationCode
      );
    }

    if (batchId) {
      filteredMovements = filteredMovements.filter(mov => mov.batchId === batchId);
    }

    if (dateFrom) {
      const fromDate = new Date(dateFrom);
      filteredMovements = filteredMovements.filter(mov => mov.processedDate >= fromDate);
    }

    if (dateTo) {
      const toDate = new Date(dateTo);
      filteredMovements = filteredMovements.filter(mov => mov.processedDate <= toDate);
    }

    // Pagination
    const offset = (page - 1) * limit;
    const paginatedMovements = filteredMovements.slice(offset, offset + limit);

    const response = {
      movements: paginatedMovements,
      pagination: {
        page,
        limit,
        total: filteredMovements.length,
        totalPages: Math.ceil(filteredMovements.length / limit)
      },
      summary: {
        totalMovements: filteredMovements.length,
        inboundMovements: filteredMovements.filter(mov => mov.transactionType === 'in').length,
        outboundMovements: filteredMovements.filter(mov => mov.transactionType === 'out').length,
        totalValue: filteredMovements.reduce((sum, mov) => sum + (mov.totalCost || 0), 0)
      }
    };

    logger.info('Movement list retrieved', { 
      filters: { movementType, transactionType, productId, locationCode, batchId },
      resultCount: paginatedMovements.length 
    });

    res.json(response);

  } catch (error) {
    logger.error('Failed to retrieve movement list', { error });
    res.status(500).json({ 
      error: 'Failed to retrieve movement list',
      message: 'An internal error occurred while fetching movements'
    });
  }
});

/**
 * POST /api/movement
 * Create a new stock movement
 */
router.post('/', validateRequest(movementCreateSchema), async (req, res) => {
  try {
    const {
      productId,
      batchId,
      movementType,
      transactionType,
      quantity,
      fromLocationCode,
      toLocationCode,
      unitCost,
      referenceType,
      referenceId,
      referenceNumber,
      reason,
      notes
    } = req.body;

    // Generate movement ID
    const movementId = `MOV-${Date.now()}`;
    const totalCost = quantity * (unitCost || 0);

    const movement: StockMovement = {
      id: movementId,
      movementNumber: `SM-${Date.now()}`,
      productId,
      batchId,
      movementType,
      transactionType,
      quantity,
      unitCost,
      totalCost,
      currency: 'INR',
      fromLocationCode,
      toLocationCode,
      referenceType,
      referenceId,
      referenceNumber,
      reason,
      processedBy: 'system', // From auth context
      processedDate: new Date(),
      notes,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    logger.info('Stock movement created', { 
      movementId, 
      productId, 
      movementType, 
      transactionType,
      quantity 
    });

    res.status(201).json({
      message: 'Stock movement created successfully',
      movement
    });

  } catch (error) {
    logger.error('Failed to create stock movement', { error, body: req.body });
    res.status(500).json({ 
      error: 'Failed to create stock movement',
      message: 'An internal error occurred while creating the movement'
    });
  }
});

/**
 * GET /api/movement/:movementId
 * Get specific movement details
 */
router.get('/:movementId', async (req, res) => {
  try {
    const { movementId } = req.params;

    // Mock movement data
    const mockMovement = {
      id: 'MOV-001',
      movementNumber: 'SM-240101001',
      productId: 'PROD-001',
      product: {
        sku: 'SKU-001',
        name: 'Sample Product',
        category: 'Electronics'
      },
      batchId: 'BATCH-001',
      batch: {
        batchNumber: 'B240101001',
        expiryDate: new Date('2024-12-31')
      },
      movementType: 'receipt',
      transactionType: 'in',
      quantity: 100,
      unitCost: 25.50,
      totalCost: 2550.00,
      currency: 'INR',
      fromLocationCode: undefined,
      toLocationCode: 'LOC-001',
      reasonCode: 'GRN_RECEIPT',
      referenceNumber: 'GRN-001',
      movementDate: new Date('2024-01-16'),
      processedBy: 'user123',
      processedDate: new Date('2024-01-16'),
      notes: 'Initial receipt from vendor',
      createdAt: new Date('2024-01-16'),
      updatedAt: new Date('2024-01-16')
    };

    if (movementId !== 'MOV-001') {
      return res.status(404).json({
        error: 'Movement not found',
        message: `Movement with ID ${movementId} does not exist`
      });
    }

    logger.info('Movement details retrieved', { movementId });

    res.json({
      movement: mockMovement
    });

  } catch (error) {
    logger.error('Failed to retrieve movement details', { error, movementId: req.params.movementId });
    res.status(500).json({ 
      error: 'Failed to retrieve movement details',
      message: 'An internal error occurred while fetching movement details'
    });
  }
});

/**
 * GET /api/movement/summary
 * Get movement summary statistics
 */
router.get('/summary', async (req, res) => {
  try {
    const period = req.query.period as string || 'today';

    // Calculate date range based on period
    let startDate = new Date();
    let endDate = new Date();

    switch (period) {
      case 'today':
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      case 'week':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(startDate.getMonth() - 1);
        break;
      default:
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
    }

    const summary = {
      period,
      dateRange: {
        startDate,
        endDate
      },
      totals: {
        totalMovements: 25,
        inboundMovements: 15,
        outboundMovements: 10,
        totalValue: 125000.00,
        inboundValue: 85000.00,
        outboundValue: 40000.00
      },
      byType: {
        receipt: 8,
        issue: 6,
        transfer: 4,
        adjustment: 3,
        return: 2,
        damage: 1,
        expiry: 1
      },
      topProducts: [
        {
          productId: 'PROD-001',
          productName: 'Sample Product',
          movementCount: 8,
          totalQuantity: 150,
          totalValue: 35000.00
        },
        {
          productId: 'PROD-002',
          productName: 'Another Product',
          movementCount: 6,
          totalQuantity: 120,
          totalValue: 28000.00
        }
      ],
      hourlyDistribution: [
        { hour: 9, count: 3 },
        { hour: 10, count: 5 },
        { hour: 11, count: 4 },
        { hour: 14, count: 7 },
        { hour: 15, count: 4 },
        { hour: 16, count: 2 }
      ]
    };

    logger.info('Movement summary retrieved', { period });

    res.json(summary);

  } catch (error) {
    logger.error('Failed to retrieve movement summary', { error });
    res.status(500).json({ 
      error: 'Failed to retrieve movement summary',
      message: 'An internal error occurred while generating movement summary'
    });
  }
});

/**
 * GET /api/movement/trace/:productId
 * Trace product movements for audit trail
 */
router.get('/trace/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    const { batchId } = req.query;

    // Mock trace data
    const traceData = {
      productId,
      batchId: batchId || 'All batches',
      traceDate: new Date(),
      movements: [
        {
          id: 'MOV-001',
          date: new Date('2024-01-16'),
          type: 'receipt',
          quantity: 100,
          fromLocation: null,
          toLocation: 'LOC-001',
          reference: 'GRN-001',
          notes: 'Initial receipt'
        },
        {
          id: 'MOV-002',
          date: new Date('2024-01-18'),
          type: 'transfer',
          quantity: 30,
          fromLocation: 'LOC-001',
          toLocation: 'LOC-002',
          reference: 'TRF-001',
          notes: 'Transfer to warehouse 2'
        },
        {
          id: 'MOV-003',
          date: new Date('2024-01-20'),
          type: 'issue',
          quantity: 10,
          fromLocation: 'LOC-001',
          toLocation: null,
          reference: 'SO-001',
          notes: 'Sales order fulfillment'
        }
      ],
      summary: {
        totalReceived: 100,
        totalIssued: 10,
        totalTransferred: 30,
        currentBalance: 90,
        locationsInvolved: ['LOC-001', 'LOC-002']
      }
    };

    logger.info('Product movement trace retrieved', { productId, batchId });

    res.json(traceData);

  } catch (error) {
    logger.error('Failed to retrieve movement trace', { error, productId: req.params.productId });
    res.status(500).json({ 
      error: 'Failed to retrieve movement trace',
      message: 'An internal error occurred while tracing product movements'
    });
  }
});

export default router;
