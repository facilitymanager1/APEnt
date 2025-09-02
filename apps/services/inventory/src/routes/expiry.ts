import express from 'express';
import Joi from 'joi';
import { createServiceLogger } from '@apent/common';
import { validateRequest } from '../middleware/validation';

const router = express.Router();
const logger = createServiceLogger('inventory-expiry');

// Validation schemas
const expiryQuerySchema = Joi.object({
  daysAhead: Joi.number().integer().min(1).max(365).default(30),
  priorityOnly: Joi.boolean().default(false),
  locationCode: Joi.string().optional(),
  productId: Joi.string().optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20)
});

const expiryActionSchema = Joi.object({
  batchIds: Joi.array().items(Joi.string()).min(1).required(),
  action: Joi.string().valid('discount', 'donate', 'dispose', 'return_vendor', 'clearance_sale').required(),
  notes: Joi.string().optional(),
  discountPercent: Joi.number().min(0).max(100).when('action', {
    is: 'discount',
    then: Joi.required(),
    otherwise: Joi.optional()
  })
});

/**
 * GET /api/expiry
 * Get items expiring within specified timeframe
 */
router.get('/', validateRequest(expiryQuerySchema), async (req, res) => {
  try {
    const {
      daysAhead,
      priorityOnly,
      locationCode,
      productId,
      page,
      limit
    } = req.query as any;

    const expiryThreshold = new Date();
    expiryThreshold.setDate(expiryThreshold.getDate() + daysAhead);

    // Mock expiring items
    const expiringItems = [
      {
        batchId: 'BATCH-EXP-001',
        productId: 'PROD-001',
        productName: 'Sample Product',
        batchNumber: 'B240101001',
        locationCode: 'LOC-001',
        quantityAvailable: 50,
        expiryDate: new Date('2024-02-15'),
        daysUntilExpiry: 10,
        priority: 'HIGH',
        estimatedValue: 1275.00,
        currency: 'INR',
        vendorId: 'VEN-001',
        qualityGrade: 'A',
        suggestedAction: 'discount'
      },
      {
        batchId: 'BATCH-EXP-002',
        productId: 'PROD-002',
        productName: 'Another Product',
        batchNumber: 'B240102001',
        locationCode: 'LOC-002',
        quantityAvailable: 25,
        expiryDate: new Date('2024-02-20'),
        daysUntilExpiry: 15,
        priority: 'MEDIUM',
        estimatedValue: 625.00,
        currency: 'INR',
        vendorId: 'VEN-002',
        qualityGrade: 'B',
        suggestedAction: 'clearance_sale'
      }
    ];

    // Apply filters
    let filteredItems = expiringItems;

    if (priorityOnly) {
      filteredItems = filteredItems.filter(item => item.priority === 'HIGH');
    }

    if (locationCode) {
      filteredItems = filteredItems.filter(item => item.locationCode === locationCode);
    }

    if (productId) {
      filteredItems = filteredItems.filter(item => item.productId === productId);
    }

    // Pagination
    const offset = (page - 1) * limit;
    const paginatedItems = filteredItems.slice(offset, offset + limit);

    const response = {
      expiringItems: paginatedItems,
      pagination: {
        page,
        limit,
        total: filteredItems.length,
        totalPages: Math.ceil(filteredItems.length / limit)
      },
      summary: {
        totalBatches: filteredItems.length,
        totalValue: filteredItems.reduce((sum, item) => sum + item.estimatedValue, 0),
        priorityBreakdown: {
          high: filteredItems.filter(item => item.priority === 'HIGH').length,
          medium: filteredItems.filter(item => item.priority === 'MEDIUM').length,
          low: filteredItems.filter(item => item.priority === 'LOW').length
        },
        daysAhead
      }
    };

    logger.info('Expiring items retrieved', { 
      daysAhead, 
      priorityOnly, 
      resultCount: paginatedItems.length 
    });

    res.json(response);

  } catch (error) {
    logger.error('Failed to retrieve expiring items', { error });
    res.status(500).json({ 
      error: 'Failed to retrieve expiring items',
      message: 'An internal error occurred while fetching expiring items'
    });
  }
});

/**
 * POST /api/expiry/action
 * Take action on expiring batches
 */
router.post('/action', validateRequest(expiryActionSchema), async (req, res) => {
  try {
    const { batchIds, action, notes, discountPercent } = req.body;

    const results = [];

    for (const batchId of batchIds) {
      // Simulate action processing
      const actionResult = {
        batchId,
        action,
        status: 'completed',
        processedAt: new Date(),
        notes,
        discountPercent: action === 'discount' ? discountPercent : undefined
      };

      results.push(actionResult);
    }

    logger.info('Expiry action processed', { 
      batchIds, 
      action,
      batchCount: batchIds.length 
    });

    res.json({
      message: `Expiry action '${action}' processed successfully`,
      results,
      summary: {
        totalBatches: batchIds.length,
        action,
        processedAt: new Date()
      }
    });

  } catch (error) {
    logger.error('Failed to process expiry action', { error, body: req.body });
    res.status(500).json({ 
      error: 'Failed to process expiry action',
      message: 'An internal error occurred while processing expiry action'
    });
  }
});

/**
 * GET /api/expiry/alerts
 * Get expiry alerts configuration and status
 */
router.get('/alerts', async (req, res) => {
  try {
    const alertsConfig = {
      enabled: true,
      thresholds: {
        critical: 7,  // days
        warning: 14,  // days
        notice: 30    // days
      },
      notificationChannels: ['email', 'dashboard'],
      lastRun: new Date(),
      nextRun: new Date(Date.now() + 6 * 60 * 60 * 1000), // 6 hours
      activeAlerts: {
        critical: 2,
        warning: 5,
        notice: 12
      }
    };

    logger.info('Expiry alerts configuration retrieved');

    res.json({
      alertsConfig,
      status: 'active'
    });

  } catch (error) {
    logger.error('Failed to retrieve expiry alerts config', { error });
    res.status(500).json({ 
      error: 'Failed to retrieve expiry alerts configuration',
      message: 'An internal error occurred while fetching alerts configuration'
    });
  }
});

/**
 * GET /api/expiry/report
 * Generate expiry tracking report
 */
router.get('/report', async (req, res) => {
  try {
    const reportPeriod = req.query.period as string || '30';
    const days = parseInt(reportPeriod);

    const report = {
      reportPeriod: `${days} days`,
      generatedAt: new Date(),
      summary: {
        totalBatchesExpiring: 15,
        totalValueAtRisk: 25000.00,
        currency: 'INR',
        actionsTaken: 8,
        actionsRemaining: 7
      },
      byCategory: [
        {
          category: 'Perishables',
          batchCount: 8,
          valueAtRisk: 15000.00,
          avgDaysToExpiry: 12
        },
        {
          category: 'Electronics',
          batchCount: 4,
          valueAtRisk: 8000.00,
          avgDaysToExpiry: 25
        },
        {
          category: 'Consumables',
          batchCount: 3,
          valueAtRisk: 2000.00,
          avgDaysToExpiry: 8
        }
      ],
      actionsSummary: {
        discount: 3,
        clearance_sale: 2,
        donate: 1,
        dispose: 1,
        return_vendor: 1
      },
      recommendations: [
        'Implement early warning system for critical categories',
        'Review vendor return policies for electronics',
        'Consider dynamic pricing for perishables'
      ]
    };

    logger.info('Expiry report generated', { reportPeriod: days });

    res.json(report);

  } catch (error) {
    logger.error('Failed to generate expiry report', { error });
    res.status(500).json({ 
      error: 'Failed to generate expiry report',
      message: 'An internal error occurred while generating the report'
    });
  }
});

export default router;
