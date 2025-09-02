import express from 'express';
import { Request, Response } from 'express';
import { 
  ServiceResponse,
  InventoryLookup,
  InventoryAlert,
  FIFOConsumption
} from '@apent/shared';
import { validateRequest, validateParams, validateQuery, schemas } from '../middleware/validation';
import { simulateAuth, validateInventoryPermission, AuthenticatedRequest } from '../middleware/requestLogger';
import { FIFOAllocationService } from '../services/fifoAllocationService';
import { createServiceLogger } from '@apent/common';

const router = express.Router();
const logger = createServiceLogger('inventory-stock');
const fifoService = new FIFOAllocationService();

// Apply authentication to all routes
router.use(simulateAuth);

/**
 * @route   GET /api/stock/summary
 * @desc    Get inventory summary with alerts
 * @access  Private (requires inventory:read permission)
 */
router.get('/summary',
  validateInventoryPermission('inventory:read'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      logger.info('Fetching inventory summary');

      // Mock inventory summary - replace with actual database aggregation
      const summary = {
        totalProducts: 1250,
        totalValue: 2450000.00,
        currency: 'INR',
        lowStockItems: 45,
        expiringSoonItems: 23,
        expiredItems: 7,
        negativeStockItems: 2,
        locations: {
          total: 25,
          active: 24,
          inactive: 1
        },
        batches: {
          total: 3450,
          active: 3398,
          quarantine: 45,
          expired: 7
        },
        movements: {
          today: 156,
          thisWeek: 892,
          thisMonth: 3456
        },
        qualityGrades: {
          gradeA: 2890,
          gradeB: 485,
          gradeC: 75
        },
        topCategories: [
          { category: 'Electronics', value: 950000.00, percentage: 38.8 },
          { category: 'Pharmaceuticals', value: 485000.00, percentage: 19.8 },
          { category: 'Food & Beverages', value: 385000.00, percentage: 15.7 },
          { category: 'Textiles', value: 295000.00, percentage: 12.0 },
          { category: 'Others', value: 334000.00, percentage: 13.6 }
        ],
        lastUpdated: new Date()
      };

      const response: ServiceResponse<typeof summary> = {
        success: true,
        data: summary,
        metadata: {
          generatedAt: new Date(),
          cacheAge: '5 minutes'
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to fetch inventory summary', { error });
      throw error;
    }
  }
);

/**
 * @route   GET /api/stock/alerts
 * @desc    Get stock alerts and notifications
 * @access  Private (requires inventory:read permission)
 */
router.get('/alerts',
  validateInventoryPermission('inventory:read'),
  validateQuery(schemas.pagination),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { page = 1, limit = 20, severity, alertType } = req.query;

      logger.info('Fetching stock alerts', { page, limit, filters: { severity, alertType } });

      // Mock alerts - replace with actual database query
      const mockAlerts: Array<InventoryAlert & { id: string; productId: string; productName: string; createdAt: Date }> = [
        {
          id: 'alert-001',
          productId: 'product-001',
          productName: 'Product A',
          alertType: 'low_stock',
          severity: 'critical',
          message: 'Stock level below critical threshold',
          actionRequired: 'Immediate reorder required',
          currentQuantity: 5,
          reorderPoint: 50,
          createdAt: new Date('2025-08-03T08:00:00Z')
        },
        {
          id: 'alert-002',
          productId: 'product-002',
          productName: 'Product B',
          alertType: 'expiry_warning',
          severity: 'warning',
          message: 'Batch expires in 15 days',
          actionRequired: 'Plan consumption or disposal',
          daysToExpiry: 15,
          createdAt: new Date('2025-08-03T09:30:00Z')
        },
        {
          id: 'alert-003',
          productId: 'product-003',
          productName: 'Product C',
          alertType: 'expired',
          severity: 'critical',
          message: 'Batch has expired',
          actionRequired: 'Remove from active inventory immediately',
          daysToExpiry: -5,
          createdAt: new Date('2025-08-03T10:15:00Z')
        },
        {
          id: 'alert-004',
          productId: 'product-004',
          productName: 'Product D',
          alertType: 'no_movement',
          severity: 'info',
          message: 'No stock movement for 90 days',
          actionRequired: 'Review demand patterns',
          createdAt: new Date('2025-08-03T11:00:00Z')
        }
      ];

      // Apply filters
      let filteredAlerts = mockAlerts;
      if (severity) {
        filteredAlerts = filteredAlerts.filter(alert => alert.severity === severity);
      }
      if (alertType) {
        filteredAlerts = filteredAlerts.filter(alert => alert.alertType === alertType);
      }

      // Sort by severity and creation date
      const severityOrder = { 'critical': 1, 'warning': 2, 'info': 3 };
      filteredAlerts.sort((a, b) => {
        const severityCompare = severityOrder[a.severity] - severityOrder[b.severity];
        if (severityCompare !== 0) return severityCompare;
        return b.createdAt.getTime() - a.createdAt.getTime();
      });

      const total = filteredAlerts.length;
      const totalPages = Math.ceil(total / Number(limit));
      const startIndex = (Number(page) - 1) * Number(limit);
      const paginatedAlerts = filteredAlerts.slice(startIndex, startIndex + Number(limit));

      const response: ServiceResponse<{
        alerts: typeof paginatedAlerts;
        summary: {
          critical: number;
          warning: number;
          info: number;
          total: number;
        };
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }> = {
        success: true,
        data: {
          alerts: paginatedAlerts,
          summary: {
            critical: filteredAlerts.filter(a => a.severity === 'critical').length,
            warning: filteredAlerts.filter(a => a.severity === 'warning').length,
            info: filteredAlerts.filter(a => a.severity === 'info').length,
            total: filteredAlerts.length
          },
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
      logger.error('Failed to fetch stock alerts', { error });
      throw error;
    }
  }
);

/**
 * @route   POST /api/stock/reserve
 * @desc    Reserve stock for future allocation
 * @access  Private (requires inventory:write permission)
 */
router.post('/reserve',
  validateInventoryPermission('inventory:write'),
  validateRequest(schemas.stockReservation.reserve),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const reservationData = req.body;
      const userId = req.user!.id;

      logger.info('Creating stock reservation', {
        productId: reservationData.productId,
        quantity: reservationData.quantity,
        reference: reservationData.reservationReference,
        userId
      });

      const reservationId = await fifoService.reserveStock({
        ...reservationData,
        reservationReference: reservationData.reservationReference
      });

      const reservation = {
        id: reservationId,
        productId: reservationData.productId,
        quantity: reservationData.quantity,
        reservationReference: reservationData.reservationReference,
        status: 'active',
        expiryHours: reservationData.expiryHours || 24,
        expiresAt: new Date(Date.now() + (reservationData.expiryHours || 24) * 60 * 60 * 1000),
        notes: reservationData.notes,
        createdBy: userId,
        createdAt: new Date()
      };

      const response: ServiceResponse<typeof reservation> = {
        success: true,
        data: reservation,
        metadata: {
          autoExpiry: true,
          remainingHours: reservationData.expiryHours || 24
        }
      };

      res.status(201).json(response);

    } catch (error) {
      logger.error('Failed to create stock reservation', { error });
      throw error;
    }
  }
);

/**
 * @route   POST /api/stock/release
 * @desc    Release reserved stock
 * @access  Private (requires inventory:write permission)
 */
router.post('/release',
  validateInventoryPermission('inventory:write'),
  validateRequest(schemas.stockReservation.release),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { reservationId, quantity, reason } = req.body;
      const userId = req.user!.id;

      logger.info('Releasing stock reservation', {
        reservationId,
        quantity,
        reason,
        userId
      });

      await fifoService.releaseReservation(reservationId, quantity, reason);

      const result = {
        reservationId,
        quantityReleased: quantity || 'all',
        reason,
        releasedBy: userId,
        releasedAt: new Date(),
        status: quantity ? 'partially_released' : 'released'
      };

      const response: ServiceResponse<typeof result> = {
        success: true,
        data: result
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to release stock reservation', { reservationId: req.body.reservationId, error });
      throw error;
    }
  }
);

/**
 * @route   POST /api/stock/allocate
 * @desc    Allocate stock using FIFO logic
 * @access  Private (requires inventory:write permission)
 */
router.post('/allocate',
  validateInventoryPermission('inventory:write'),
  validateRequest(schemas.stockAllocation.allocate),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const allocationRequest = req.body;
      const userId = req.user!.id;

      logger.info('Allocating stock using FIFO', {
        productId: allocationRequest.productId,
        requestedQuantity: allocationRequest.requestedQuantity,
        locationCode: allocationRequest.locationCode,
        userId
      });

      const fifoConsumption = await fifoService.allocateStock(allocationRequest);

      const response: ServiceResponse<FIFOConsumption> = {
        success: true,
        data: fifoConsumption,
        metadata: {
          allocatedBy: userId,
          allocatedAt: new Date(),
          fifoEnabled: true,
          batchOptimization: 'enabled'
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to allocate stock', { 
        productId: req.body.productId, 
        requestedQuantity: req.body.requestedQuantity, 
        error 
      });
      throw error;
    }
  }
);

/**
 * @route   GET /api/stock/availability
 * @desc    Check real-time stock availability
 * @access  Private (requires inventory:read permission)
 */
router.get('/availability',
  validateInventoryPermission('inventory:read'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { productIds, locationCode, includeReserved } = req.query;

      if (!productIds) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_PARAMETER',
            message: 'productIds parameter is required'
          }
        });
        return;
      }

      const productIdList = Array.isArray(productIds) ? productIds : [productIds];

      logger.info('Checking stock availability', {
        productIds: productIdList,
        locationCode,
        includeReserved
      });

      // Mock availability check - replace with actual database query
      const availability = productIdList.map(productId => ({
        productId,
        totalQuantity: Math.floor(Math.random() * 1000) + 100,
        availableQuantity: Math.floor(Math.random() * 800) + 50,
        reservedQuantity: Math.floor(Math.random() * 200),
        allocatedQuantity: Math.floor(Math.random() * 150),
        locations: [
          {
            locationCode: locationCode || 'A-01-01',
            quantity: Math.floor(Math.random() * 300) + 50,
            available: Math.floor(Math.random() * 250) + 25
          }
        ],
        lastUpdated: new Date()
      }));

      const response: ServiceResponse<typeof availability> = {
        success: true,
        data: availability,
        metadata: {
          realTime: true,
          includeReserved: includeReserved === 'true',
          checkedAt: new Date()
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to check stock availability', { error });
      throw error;
    }
  }
);

/**
 * @route   GET /api/stock/consumption-recommendations/:productId
 * @desc    Get batch consumption recommendations for efficient stock usage
 * @access  Private (requires inventory:read permission)
 */
router.get('/consumption-recommendations/:productId',
  validateInventoryPermission('inventory:read'),
  validateParams(Joi.object({ productId: schemas.uuid })),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { productId } = req.params;

      logger.info('Fetching consumption recommendations', { productId });

      const recommendations = await fifoService.getBatchConsumptionRecommendations(productId);

      const response: ServiceResponse<typeof recommendations> = {
        success: true,
        data: recommendations,
        metadata: {
          optimizationStrategy: 'FIFO with expiry priority',
          generatedAt: new Date()
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to fetch consumption recommendations', { productId: req.params.productId, error });
      throw error;
    }
  }
);

/**
 * @route   GET /api/stock/low-stock-report
 * @desc    Get detailed low stock report
 * @access  Private (requires inventory:read permission)
 */
router.get('/low-stock-report',
  validateInventoryPermission('inventory:read'),
  validateQuery(schemas.pagination),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { page = 1, limit = 20, urgency } = req.query;

      logger.info('Generating low stock report', { page, limit, urgency });

      // Mock low stock items - replace with actual database query
      const lowStockItems = [
        {
          productId: 'product-001',
          productName: 'Product A',
          currentStock: 15,
          reorderPoint: 50,
          reorderQuantity: 200,
          leadTimeDays: 7,
          averageDailyUsage: 8.5,
          daysUntilStockout: 1.8,
          urgency: 'critical' as const,
          lastOrderDate: new Date('2025-07-15'),
          preferredVendor: 'Vendor A',
          estimatedCost: 2100.00,
          category: 'Electronics'
        },
        {
          productId: 'product-002',
          productName: 'Product B',
          currentStock: 35,
          reorderPoint: 40,
          reorderQuantity: 150,
          leadTimeDays: 5,
          averageDailyUsage: 4.2,
          daysUntilStockout: 8.3,
          urgency: 'high' as const,
          lastOrderDate: new Date('2025-07-20'),
          preferredVendor: 'Vendor B',
          estimatedCost: 1575.00,
          category: 'Pharmaceuticals'
        }
      ];

      // Apply urgency filter
      let filteredItems = lowStockItems;
      if (urgency) {
        filteredItems = filteredItems.filter(item => item.urgency === urgency);
      }

      // Sort by urgency and days until stockout
      const urgencyOrder: Record<string, number> = { 'critical': 1, 'high': 2, 'medium': 3, 'low': 4 };
      filteredItems.sort((a, b) => {
        const urgencyCompare = (urgencyOrder[a.urgency] || 5) - (urgencyOrder[b.urgency] || 5);
        if (urgencyCompare !== 0) return urgencyCompare;
        return a.daysUntilStockout - b.daysUntilStockout;
      });

      const total = filteredItems.length;
      const totalPages = Math.ceil(total / Number(limit));
      const startIndex = (Number(page) - 1) * Number(limit);
      const paginatedItems = filteredItems.slice(startIndex, startIndex + Number(limit));

      const response: ServiceResponse<{
        items: typeof paginatedItems;
        summary: {
          total: number;
          critical: number;
          high: number;
          totalEstimatedCost: number;
          averageLeadTime: number;
        };
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }> = {
        success: true,
        data: {
          items: paginatedItems,
          summary: {
            total: filteredItems.length,
            critical: filteredItems.filter(item => item.urgency === 'critical').length,
            high: filteredItems.filter(item => item.urgency === 'high').length,
            totalEstimatedCost: filteredItems.reduce((sum, item) => sum + item.estimatedCost, 0),
            averageLeadTime: filteredItems.reduce((sum, item) => sum + item.leadTimeDays, 0) / filteredItems.length
          },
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
      logger.error('Failed to generate low stock report', { error });
      throw error;
    }
  }
);

import Joi from 'joi';

export default router;
