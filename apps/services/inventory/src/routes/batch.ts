import express from 'express';
import Joi from 'joi';
import { createServiceLogger } from '@apent/common';
import { validateRequest } from '../middleware/validation';
import { InventoryBatch, BatchQualityGrade, StockMovementType } from '@apent/shared';

const router = express.Router();
const logger = createServiceLogger('inventory-batch');

// Validation schemas
const batchQuerySchema = Joi.object({
  productId: Joi.string().optional(),
  locationCode: Joi.string().optional(),
  qualityGrade: Joi.string().valid(...Object.values(BatchQualityGrade)).optional(),
  expiringBefore: Joi.date().optional(),
  availableOnly: Joi.boolean().default(false),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20)
});

const batchDetailSchema = Joi.object({
  includeMovements: Joi.boolean().default(false),
  includeAllocations: Joi.boolean().default(false)
});

const batchTransferSchema = Joi.object({
  batchId: Joi.string().required(),
  fromLocationCode: Joi.string().required(),
  toLocationCode: Joi.string().required(),
  quantity: Joi.number().positive().required(),
  reasonCode: Joi.string().required(),
  notes: Joi.string().optional()
});

const batchMergeSchema = Joi.object({
  sourceBatchIds: Joi.array().items(Joi.string()).min(2).required(),
  targetLocationCode: Joi.string().required(),
  newBatchNumber: Joi.string().optional(),
  reasonCode: Joi.string().required(),
  notes: Joi.string().optional()
});

const batchSplitSchema = Joi.object({
  batchId: Joi.string().required(),
  splits: Joi.array().items(
    Joi.object({
      quantity: Joi.number().positive().required(),
      newBatchNumber: Joi.string().optional(),
      targetLocationCode: Joi.string().optional()
    })
  ).min(2).required(),
  reasonCode: Joi.string().required(),
  notes: Joi.string().optional()
});

const batchQualityUpdateSchema = Joi.object({
  batchId: Joi.string().required(),
  newQualityGrade: Joi.string().valid(...Object.values(BatchQualityGrade)).optional(),
  reasonCode: Joi.string().required(),
  notes: Joi.string().optional(),
  quarantineLocation: Joi.string().when('newQualityGrade', {
    is: BatchQualityGrade.QUARANTINE,
    then: Joi.required(),
    otherwise: Joi.optional()
  })
});

/**
 * GET /api/batch
 * List batches with filtering and pagination
 */
router.get('/', validateRequest(batchQuerySchema), async (req, res) => {
  try {
    const {
      productId,
      locationCode,
      qualityGrade,
      expiringBefore,
      availableOnly,
      page,
      limit
    } = req.query as any;

    // Mock data - replace with actual database queries
    const mockBatches: InventoryBatch[] = [
      {
        id: 'BATCH-001',
        batchNumber: 'B240101001',
        productId: 'PROD-001',
        quantityReceived: 100,
        quantityAvailable: 90,
        quantityReserved: 10,
        quantityAllocated: 0,
        unitCost: 25.50,
        totalCost: 2550.00,
        currency: 'INR',
        receivedDate: new Date('2024-01-16'),
        expiryDate: new Date('2024-12-31'),
        manufacturingDate: new Date('2024-01-15'),
        vendorId: 'VEN-001',
        locationCode: 'LOC-001',
        status: 'active',
        qualityGrade: 'A',
        createdAt: new Date('2024-01-16'),
        updatedAt: new Date('2024-01-20')
      }
    ];

    // Apply filters
    let filteredBatches = mockBatches;

    if (productId) {
      filteredBatches = filteredBatches.filter(batch => batch.productId === productId);
    }

    if (locationCode) {
      filteredBatches = filteredBatches.filter(batch => batch.locationCode === locationCode);
    }

    if (qualityGrade) {
      filteredBatches = filteredBatches.filter(batch => batch.qualityGrade === qualityGrade);
    }

    if (expiringBefore) {
      const expiryDate = new Date(expiringBefore);
      filteredBatches = filteredBatches.filter(batch => 
        batch.expiryDate && batch.expiryDate <= expiryDate
      );
    }

    if (availableOnly) {
      filteredBatches = filteredBatches.filter(batch => batch.quantityAvailable > 0);
    }

    // Pagination
    const offset = (page - 1) * limit;
    const paginatedBatches = filteredBatches.slice(offset, offset + limit);

    const response = {
      batches: paginatedBatches,
      pagination: {
        page,
        limit,
        total: filteredBatches.length,
        totalPages: Math.ceil(filteredBatches.length / limit)
      }
    };

    logger.info('Batch list retrieved', { 
      filters: { productId, locationCode, qualityGrade, expiringBefore, availableOnly },
      resultCount: paginatedBatches.length 
    });

    res.json(response);

  } catch (error) {
    logger.error('Failed to retrieve batch list', { error });
    res.status(500).json({ 
      error: 'Failed to retrieve batch list',
      message: 'An internal error occurred while fetching batches'
    });
  }
});

/**
 * GET /api/batch/:batchId
 * Get detailed batch information
 */
router.get('/:batchId', validateRequest(batchDetailSchema), async (req, res) => {
  try {
    const { batchId } = req.params;
    const { includeMovements, includeAllocations } = req.query as any;

    // Mock batch data
    const mockBatch = {
      id: 'BATCH-001',
      batchNumber: 'B240101001',
      productId: 'PROD-001',
      quantityReceived: 100,
      quantityAvailable: 90,
      quantityReserved: 10,
      quantityAllocated: 0,
      unitCost: 25.50,
      totalCost: 2550.00,
      currency: 'INR',
      receivedDate: new Date('2024-01-16'),
      expiryDate: new Date('2024-12-31'),
      manufacturingDate: new Date('2024-01-15'),
      vendorId: 'VEN-001',
      locationCode: 'LOC-001',
      status: 'active',
      qualityGrade: 'A',
      createdAt: new Date('2024-01-16'),
      updatedAt: new Date('2024-01-20')
    };

    if (batchId !== 'BATCH-001') {
      return res.status(404).json({
        error: 'Batch not found',
        message: `Batch with ID ${batchId} does not exist`
      });
    }

    const response: any = { batch: mockBatch };

    // Include movements if requested
    if (includeMovements) {
      response.movements = [
        {
          movementId: 'MOV-001',
          batchId,
          movementType: StockMovementType.INBOUND,
          quantity: 100,
          fromLocationCode: null,
          toLocationCode: 'LOC-001',
          reasonCode: 'GRN_RECEIPT',
          referenceNumber: 'GRN-001',
          movementDate: new Date('2024-01-16'),
          notes: 'Initial receipt from GRN'
        }
      ];
    }

    // Include allocations if requested
    if (includeAllocations) {
      response.allocations = [
        {
          allocationId: 'ALLOC-001',
          batchId,
          quantity: 10,
          reservationType: 'SALES_ORDER',
          referenceNumber: 'SO-001',
          expiryTime: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
          createdAt: new Date()
        }
      ];
    }

    logger.info('Batch details retrieved', { 
      batchId, 
      includeMovements, 
      includeAllocations 
    });

    res.json(response);

  } catch (error) {
    logger.error('Failed to retrieve batch details', { error, batchId: req.params.batchId });
    res.status(500).json({ 
      error: 'Failed to retrieve batch details',
      message: 'An internal error occurred while fetching batch details'
    });
  }
});

/**
 * POST /api/batch/transfer
 * Transfer batch between locations
 */
router.post('/transfer', validateRequest(batchTransferSchema), async (req, res) => {
  try {
    const {
      batchId,
      fromLocationCode,
      toLocationCode,
      quantity,
      reasonCode,
      notes
    } = req.body;

    // Validate batch exists and has sufficient quantity
    // In real implementation, check database constraints

    const transferResult = {
      movementId: `MOV-${Date.now()}`,
      batchId,
      fromLocationCode,
      toLocationCode,
      quantity,
      reasonCode,
      notes,
      status: 'completed',
      processedAt: new Date()
    };

    logger.info('Batch transfer completed', { 
      batchId, 
      fromLocationCode, 
      toLocationCode, 
      quantity 
    });

    res.status(201).json({
      message: 'Batch transfer completed successfully',
      transfer: transferResult
    });

  } catch (error) {
    logger.error('Failed to transfer batch', { error, body: req.body });
    res.status(500).json({ 
      error: 'Failed to transfer batch',
      message: 'An internal error occurred during batch transfer'
    });
  }
});

/**
 * POST /api/batch/merge
 * Merge multiple batches into one
 */
router.post('/merge', validateRequest(batchMergeSchema), async (req, res) => {
  try {
    const {
      sourceBatchIds,
      targetLocationCode,
      newBatchNumber,
      reasonCode,
      notes
    } = req.body;

    // Validate all source batches exist and are compatible
    // Check same product, compatible quality grades, etc.

    const newBatchId = `BATCH-${Date.now()}`;
    const mergeResult = {
      newBatchId,
      newBatchNumber: newBatchNumber || `MB-${Date.now()}`,
      sourceBatchIds,
      targetLocationCode,
      totalQuantity: 250, // Sum of source batches
      reasonCode,
      notes,
      status: 'completed',
      processedAt: new Date()
    };

    logger.info('Batch merge completed', { 
      sourceBatchIds, 
      newBatchId, 
      targetLocationCode 
    });

    res.status(201).json({
      message: 'Batch merge completed successfully',
      merge: mergeResult
    });

  } catch (error) {
    logger.error('Failed to merge batches', { error, body: req.body });
    res.status(500).json({ 
      error: 'Failed to merge batches',
      message: 'An internal error occurred during batch merge'
    });
  }
});

/**
 * POST /api/batch/split
 * Split a batch into multiple batches
 */
router.post('/split', validateRequest(batchSplitSchema), async (req, res) => {
  try {
    const {
      batchId,
      splits,
      reasonCode,
      notes
    } = req.body;

    // Validate source batch exists and has sufficient quantity
    const totalSplitQuantity = splits.reduce((sum: number, split: any) => sum + split.quantity, 0);

    const newBatchIds = splits.map(() => `BATCH-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
    
    const splitResult = {
      sourceBatchId: batchId,
      newBatches: splits.map((split: any, index: number) => ({
        batchId: newBatchIds[index],
        batchNumber: split.newBatchNumber || `SB-${Date.now()}-${index + 1}`,
        quantity: split.quantity,
        locationCode: split.targetLocationCode || 'LOC-001' // Use original location if not specified
      })),
      totalSplitQuantity,
      reasonCode,
      notes,
      status: 'completed',
      processedAt: new Date()
    };

    logger.info('Batch split completed', { 
      sourceBatchId: batchId, 
      newBatchCount: splits.length,
      totalQuantity: totalSplitQuantity
    });

    res.status(201).json({
      message: 'Batch split completed successfully',
      split: splitResult
    });

  } catch (error) {
    logger.error('Failed to split batch', { error, body: req.body });
    res.status(500).json({ 
      error: 'Failed to split batch',
      message: 'An internal error occurred during batch split'
    });
  }
});

/**
 * PUT /api/batch/quality
 * Update batch quality grade
 */
router.put('/quality', validateRequest(batchQualityUpdateSchema), async (req, res) => {
  try {
    const {
      batchId,
      newQualityGrade,
      reasonCode,
      notes,
      quarantineLocation
    } = req.body;

    // Validate batch exists
    // Handle quarantine location for quarantine grade

    const qualityUpdate = {
      batchId,
      previousGrade: 'A', // From database
      newQualityGrade,
      reasonCode,
      notes,
      quarantineLocation,
      updatedBy: 'system', // From auth context
      updatedAt: new Date()
    };

    logger.info('Batch quality updated', { 
      batchId, 
      previousGrade: 'A',
      newQualityGrade 
    });

    res.json({
      message: 'Batch quality grade updated successfully',
      qualityUpdate
    });

  } catch (error) {
    logger.error('Failed to update batch quality', { error, body: req.body });
    res.status(500).json({ 
      error: 'Failed to update batch quality',
      message: 'An internal error occurred during quality update'
    });
  }
});

/**
 * GET /api/batch/expiring
 * Get batches expiring within specified timeframe
 */
router.get('/expiring', async (req, res) => {
  try {
    const daysAhead = parseInt(req.query.days as string) || 30;
    const priorityOnly = req.query.priorityOnly === 'true';

    const expiryThreshold = new Date();
    expiryThreshold.setDate(expiryThreshold.getDate() + daysAhead);

    // Mock expiring batches
    const expiringBatches = [
      {
        batchId: 'BATCH-EXP-001',
        productId: 'PROD-001',
        batchNumber: 'B240101001',
        locationId: 'LOC-001',
        quantityAvailable: 50,
        expiryDate: new Date('2024-02-15'),
        daysUntilExpiry: 10,
        priority: 'HIGH',
        estimatedValue: 1275.00
      }
    ];

    const filtered = priorityOnly 
      ? expiringBatches.filter(batch => batch.priority === 'HIGH')
      : expiringBatches;

    logger.info('Expiring batches retrieved', { 
      daysAhead, 
      priorityOnly, 
      count: filtered.length 
    });

    res.json({
      expiringBatches: filtered,
      summary: {
        totalBatches: filtered.length,
        totalValue: filtered.reduce((sum, batch) => sum + batch.estimatedValue, 0),
        daysAhead
      }
    });

  } catch (error) {
    logger.error('Failed to retrieve expiring batches', { error });
    res.status(500).json({ 
      error: 'Failed to retrieve expiring batches',
      message: 'An internal error occurred while fetching expiring batches'
    });
  }
});

export default router;
