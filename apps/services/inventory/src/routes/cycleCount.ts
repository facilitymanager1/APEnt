import express from 'express';
import Joi from 'joi';
import { createServiceLogger } from '@apent/common';
import { validateRequest } from '../middleware/validation';
import { CycleCountSchedule } from '@apent/shared';

const router = express.Router();
const logger = createServiceLogger('inventory-cycle-count');

// Validation schemas
const cycleCountCreateSchema = Joi.object({
  locationCodes: Joi.array().items(Joi.string()).min(1).required(),
  countType: Joi.string().valid('full', 'partial', 'abc', 'random', 'expiry_focused').required(),
  scheduledDate: Joi.date().required(),
  priority: Joi.string().valid('low', 'medium', 'high').default('medium'),
  countingMethod: Joi.string().valid('manual', 'barcode', 'rfid').default('manual'),
  productIds: Joi.array().items(Joi.string()).optional(),
  categoryIds: Joi.array().items(Joi.string()).optional(),
  assignedTo: Joi.array().items(Joi.string()).min(1).required(),
  instructions: Joi.string().optional(),
  tolerance: Joi.number().min(0).max(100).optional()
});

const cycleCountQuerySchema = Joi.object({
  locationCode: Joi.string().optional(),
  countType: Joi.string().valid('full', 'partial', 'abc', 'random', 'expiry_focused').optional(),
  status: Joi.string().valid('scheduled', 'in_progress', 'completed', 'cancelled').optional(),
  priority: Joi.string().valid('low', 'medium', 'high').optional(),
  dateFrom: Joi.date().optional(),
  dateTo: Joi.date().optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20)
});

const countExecutionSchema = Joi.object({
  scheduleId: Joi.string().required(),
  counts: Joi.array().items(
    Joi.object({
      productId: Joi.string().required(),
      batchId: Joi.string().optional(),
      systemQuantity: Joi.number().required(),
      countedQuantity: Joi.number().required(),
      countedBy: Joi.string().required(),
      notes: Joi.string().optional()
    })
  ).min(1).required(),
  countedBy: Joi.string().required(),
  notes: Joi.string().optional()
});

/**
 * POST /api/cycle-count
 * Create a new cycle count schedule
 */
router.post('/', validateRequest(cycleCountCreateSchema), async (req, res) => {
  try {
    const {
      locationCodes,
      countType,
      scheduledDate,
      priority,
      countingMethod,
      productIds,
      categoryIds,
      assignedTo,
      instructions,
      tolerance
    } = req.body;

    // Generate schedule ID
    const scheduleId = `CC-${Date.now()}`;

    const cycleCount: CycleCountSchedule = {
      id: scheduleId,
      scheduleNumber: `CCS-${Date.now()}`,
      countType,
      status: 'scheduled',
      scheduledDate: new Date(scheduledDate),
      countingMethod: countingMethod || 'manual',
      locationCodes,
      productIds: productIds || [],
      categoryIds: categoryIds || [],
      assignedTo,
      priority,
      instructions,
      tolerance,
      items: [], // Will be populated when count starts
      createdAt: new Date(),
      updatedAt: new Date()
    };

    logger.info('Cycle count scheduled', { 
      scheduleId, 
      locationCodes, 
      countType, 
      scheduledDate,
      priority 
    });

    res.status(201).json({
      message: 'Cycle count scheduled successfully',
      cycleCount
    });

  } catch (error) {
    logger.error('Failed to create cycle count schedule', { error, body: req.body });
    res.status(500).json({ 
      error: 'Failed to create cycle count schedule',
      message: 'An internal error occurred while scheduling the cycle count'
    });
  }
});

/**
 * GET /api/cycle-count
 * List cycle count schedules with filtering and pagination
 */
router.get('/', validateRequest(cycleCountQuerySchema), async (req, res) => {
  try {
    const {
      locationCode,
      countType,
      status,
      priority,
      dateFrom,
      dateTo,
      page,
      limit
    } = req.query as any;

    // Mock data - replace with actual database queries
    const mockCycleCounts: CycleCountSchedule[] = [
      {
        id: 'CC-001',
        scheduleNumber: 'CCS-240101001',
        countType: 'abc',
        status: 'scheduled',
        scheduledDate: new Date('2024-02-01'),
        countingMethod: 'barcode',
        locationCodes: ['LOC-001'],
        productIds: ['PROD-001', 'PROD-002'],
        categoryIds: [],
        assignedTo: ['user123'],
        priority: 'high',
        instructions: 'Monthly ABC analysis count',
        items: [],
        createdAt: new Date('2024-01-15'),
        updatedAt: new Date('2024-01-15')
      },
      {
        id: 'CC-002',
        scheduleNumber: 'CCS-240101002',
        countType: 'full',
        status: 'completed',
        scheduledDate: new Date('2024-01-20'),
        completedDate: new Date('2024-01-20'),
        countingMethod: 'manual',
        locationCodes: ['LOC-002'],
        productIds: [],
        categoryIds: [],
        assignedTo: ['user456'],
        priority: 'medium',
        instructions: 'Quarterly full count',
        items: [],
        createdAt: new Date('2024-01-10'),
        updatedAt: new Date('2024-01-20')
      }
    ];

    // Apply filters
    let filteredCounts = mockCycleCounts;

    if (locationCode) {
      filteredCounts = filteredCounts.filter(count => 
        count.locationCodes && count.locationCodes.includes(locationCode)
      );
    }

    if (countType) {
      filteredCounts = filteredCounts.filter(count => count.countType === countType);
    }

    if (status) {
      filteredCounts = filteredCounts.filter(count => count.status === status);
    }

    if (priority) {
      filteredCounts = filteredCounts.filter(count => count.priority === priority);
    }

    if (dateFrom) {
      const fromDate = new Date(dateFrom);
      filteredCounts = filteredCounts.filter(count => count.scheduledDate >= fromDate);
    }

    if (dateTo) {
      const toDate = new Date(dateTo);
      filteredCounts = filteredCounts.filter(count => count.scheduledDate <= toDate);
    }

    // Pagination
    const offset = (page - 1) * limit;
    const paginatedCounts = filteredCounts.slice(offset, offset + limit);

    const response = {
      cycleCounts: paginatedCounts,
      pagination: {
        page,
        limit,
        total: filteredCounts.length,
        totalPages: Math.ceil(filteredCounts.length / limit)
      },
      summary: {
        totalScheduled: filteredCounts.length,
        scheduled: filteredCounts.filter(count => count.status === 'scheduled').length,
        inProgress: filteredCounts.filter(count => count.status === 'in_progress').length,
        completed: filteredCounts.filter(count => count.status === 'completed').length,
        cancelled: filteredCounts.filter(count => count.status === 'cancelled').length
      }
    };

    logger.info('Cycle count list retrieved', { 
      filters: { locationCode, countType, status, priority },
      resultCount: paginatedCounts.length 
    });

    res.json(response);

  } catch (error) {
    logger.error('Failed to retrieve cycle count list', { error });
    res.status(500).json({ 
      error: 'Failed to retrieve cycle count list',
      message: 'An internal error occurred while fetching cycle counts'
    });
  }
});

/**
 * GET /api/cycle-count/:scheduleId
 * Get specific cycle count details
 */
router.get('/:scheduleId', async (req, res) => {
  try {
    const { scheduleId } = req.params;

    // Mock cycle count data
    const mockCycleCount = {
      id: 'CC-001',
      scheduleNumber: 'CCS-240101001',
      locationCode: 'LOC-001',
      countType: 'abc_analysis',
      status: 'scheduled',
      priority: 'high',
      scheduledDate: new Date('2024-02-01'),
      productIds: ['PROD-001', 'PROD-002'],
      assignedTo: 'user123',
      notes: 'Monthly ABC analysis count',
      createdAt: new Date('2024-01-15'),
      updatedAt: new Date('2024-01-15'),
      items: [
        {
          productId: 'PROD-001',
          productName: 'Sample Product',
          expectedQuantity: 100,
          countedQuantity: null,
          variance: null,
          status: 'pending'
        },
        {
          productId: 'PROD-002',
          productName: 'Another Product',
          expectedQuantity: 50,
          countedQuantity: null,
          variance: null,
          status: 'pending'
        }
      ]
    };

    if (scheduleId !== 'CC-001') {
      return res.status(404).json({
        error: 'Cycle count not found',
        message: `Cycle count with ID ${scheduleId} does not exist`
      });
    }

    logger.info('Cycle count details retrieved', { scheduleId });

    res.json({
      cycleCount: mockCycleCount
    });

  } catch (error) {
    logger.error('Failed to retrieve cycle count details', { error, scheduleId: req.params.scheduleId });
    res.status(500).json({ 
      error: 'Failed to retrieve cycle count details',
      message: 'An internal error occurred while fetching cycle count details'
    });
  }
});

/**
 * POST /api/cycle-count/execute
 * Execute cycle count with actual counts
 */
router.post('/execute', validateRequest(countExecutionSchema), async (req, res) => {
  try {
    const { scheduleId, counts, countedBy, notes } = req.body;

    // Process the counts and calculate variances
    const processedCounts = counts.map((count: any) => {
      const variance = count.countedQuantity - count.systemQuantity;
      const variancePercent = count.systemQuantity > 0 
        ? (variance / count.systemQuantity) * 100 
        : 0;

      return {
        ...count,
        variance,
        variancePercent,
        status: Math.abs(variancePercent) > 5 ? 'variance_detected' : 'normal',
        countDate: new Date()
      };
    });

    const execution = {
      scheduleId,
      executionId: `EXE-${Date.now()}`,
      counts: processedCounts,
      countedBy,
      completedDate: new Date(),
      notes,
      summary: {
        totalItems: counts.length,
        itemsWithVariance: processedCounts.filter((c: any) => Math.abs(c.variancePercent) > 5).length,
        totalVariance: processedCounts.reduce((sum: number, c: any) => sum + c.variance, 0),
        avgVariancePercent: processedCounts.reduce((sum: number, c: any) => sum + Math.abs(c.variancePercent), 0) / counts.length
      }
    };

    logger.info('Cycle count executed', { 
      scheduleId, 
      countedBy,
      itemCount: counts.length,
      varianceItems: execution.summary.itemsWithVariance
    });

    res.json({
      message: 'Cycle count executed successfully',
      execution
    });

  } catch (error) {
    logger.error('Failed to execute cycle count', { error, body: req.body });
    res.status(500).json({ 
      error: 'Failed to execute cycle count',
      message: 'An internal error occurred while executing the cycle count'
    });
  }
});

/**
 * PUT /api/cycle-count/:scheduleId/status
 * Update cycle count status
 */
router.put('/:scheduleId/status', async (req, res) => {
  try {
    const { scheduleId } = req.params;
    const { status, notes } = req.body;

    const validStatuses = ['scheduled', 'in_progress', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        error: 'Invalid status',
        message: `Status must be one of: ${validStatuses.join(', ')}`
      });
    }

    const statusUpdate = {
      scheduleId,
      previousStatus: 'scheduled', // From database
      newStatus: status,
      updatedBy: 'system', // From auth context
      updatedAt: new Date(),
      notes
    };

    logger.info('Cycle count status updated', { 
      scheduleId, 
      previousStatus: 'scheduled',
      newStatus: status 
    });

    res.json({
      message: 'Cycle count status updated successfully',
      statusUpdate
    });

  } catch (error) {
    logger.error('Failed to update cycle count status', { error, scheduleId: req.params.scheduleId });
    res.status(500).json({ 
      error: 'Failed to update cycle count status',
      message: 'An internal error occurred while updating status'
    });
  }
});

/**
 * GET /api/cycle-count/reports/variance
 * Get cycle count variance report
 */
router.get('/reports/variance', async (req, res) => {
  try {
    const period = req.query.period as string || '30';
    const days = parseInt(period);

    const varianceReport = {
      reportPeriod: `${days} days`,
      generatedAt: new Date(),
      summary: {
        totalCycleCounts: 12,
        totalItemsCounted: 450,
        itemsWithVariance: 45,
        varianceRate: 10.0, // percentage
        totalVarianceValue: 2500.00,
        currency: 'INR'
      },
      topVariances: [
        {
          productId: 'PROD-001',
          productName: 'Sample Product',
          locationCode: 'LOC-001',
          systemQuantity: 100,
          countedQuantity: 95,
          variance: -5,
          variancePercent: -5.0,
          varianceValue: -127.50,
          countDate: new Date('2024-01-20')
        },
        {
          productId: 'PROD-003',
          productName: 'Third Product',
          locationCode: 'LOC-002',
          systemQuantity: 50,
          countedQuantity: 58,
          variance: 8,
          variancePercent: 16.0,
          varianceValue: 400.00,
          countDate: new Date('2024-01-18')
        }
      ],
      byLocation: [
        {
          locationCode: 'LOC-001',
          countCount: 5,
          varianceRate: 8.5,
          totalVarianceValue: 1200.00
        },
        {
          locationCode: 'LOC-002',
          countCount: 4,
          varianceRate: 12.0,
          totalVarianceValue: 800.00
        }
      ],
      recommendations: [
        'Investigate high variance items in LOC-002',
        'Review counting procedures for electronics category',
        'Consider more frequent counts for high-value items'
      ]
    };

    logger.info('Cycle count variance report generated', { period: days });

    res.json(varianceReport);

  } catch (error) {
    logger.error('Failed to generate variance report', { error });
    res.status(500).json({ 
      error: 'Failed to generate variance report',
      message: 'An internal error occurred while generating the report'
    });
  }
});

export default router;
