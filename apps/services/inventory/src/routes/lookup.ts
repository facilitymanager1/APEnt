import express from 'express';
import { Request, Response } from 'express';
import { 
  ServiceResponse,
  InventoryLookup,
  InventoryLocationDetail,
  InventoryBatchDetail,
  RecentMovement,
  InventoryAlert
} from '@apent/shared';
import { validateParams, validateQuery, schemas } from '../middleware/validation';
import { simulateAuth, validateInventoryPermission } from '../middleware/requestLogger';
import { createServiceLogger } from '@apent/common';
import Joi from 'joi';

const router = express.Router();
const logger = createServiceLogger('inventory-lookup');

// Apply authentication to all routes
router.use(simulateAuth);

/**
 * @route   GET /api/lookup/product/:productId
 * @desc    Real-time product inventory lookup with comprehensive details
 * @access  Private (requires inventory:read permission)
 */
router.get('/product/:productId',
  validateInventoryPermission('inventory:read'),
  validateParams(Joi.object({ productId: schemas.uuid })),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { productId } = req.params;
      const { includeMovements, movementDays = 30, includeBatches = true } = req.query;

      logger.info('Real-time product lookup', { 
        productId, 
        includeMovements: includeMovements === 'true',
        movementDays: Number(movementDays),
        includeBatches: includeBatches === 'true'
      });

      // Mock product lookup - replace with actual real-time database query
      const productLookup: InventoryLookup = {
        productId,
        product: {
          id: productId,
          sku: 'SKU-001',
          name: 'Sample Product A',
          description: 'High-quality sample product',
          productType: 'physical',
          status: 'active',
          isTrackable: true,
          minimumStockLevel: 50,
          currentStockLevel: 245,
          reorderThreshold: 40,
          reorderQuantity: 200,
          leadTimeDays: 7,
          createdAt: new Date(),
          updatedAt: new Date()
        },
        totalQuantity: 245,
        availableQuantity: 210,
        reservedQuantity: 25,
        allocatedQuantity: 10,
        averageCost: 12.50,
        totalValue: 3062.50,
        currency: 'INR',
        reorderPoint: 40,
        reorderQuantity: 200,
        leadTimeDays: 7,
        lastMovementDate: new Date('2025-08-02T14:30:00Z'),
        daysSinceLastMovement: 1,
        locations: [
          {
            locationCode: 'A-01-01',
            locationName: 'Zone A - Rack 1 - Shelf 1',
            warehouseId: 'wh-001',
            warehouseName: 'Main Warehouse',
            quantity: 150,
            reservedQuantity: 15,
            availableQuantity: 135,
            lastMovementDate: new Date('2025-08-02T14:30:00Z')
          },
          {
            locationCode: 'A-02-03',
            locationName: 'Zone A - Rack 2 - Shelf 3',
            warehouseId: 'wh-001',
            warehouseName: 'Main Warehouse',
            quantity: 95,
            reservedQuantity: 10,
            availableQuantity: 85,
            lastMovementDate: new Date('2025-08-01T10:15:00Z')
          }
        ],
        batches: includeBatches === 'true' ? [
          {
            batchId: 'batch-001',
            batchNumber: 'B2025-001',
            quantity: 100,
            availableQuantity: 85,
            unitCost: 12.00,
            receivedDate: new Date('2025-07-15'),
            expiryDate: new Date('2025-12-31'),
            daysToExpiry: 150,
            status: 'active',
            qualityGrade: 'A',
            locationCode: 'A-01-01'
          },
          {
            batchId: 'batch-002',
            batchNumber: 'B2025-002',
            quantity: 75,
            availableQuantity: 65,
            unitCost: 12.25,
            receivedDate: new Date('2025-07-20'),
            expiryDate: new Date('2025-11-30'),
            daysToExpiry: 119,
            status: 'active',
            qualityGrade: 'A',
            locationCode: 'A-01-01'
          },
          {
            batchId: 'batch-003',
            batchNumber: 'B2025-003',
            quantity: 70,
            availableQuantity: 60,
            unitCost: 13.00,
            receivedDate: new Date('2025-07-25'),
            expiryDate: new Date('2026-01-31'),
            daysToExpiry: 181,
            status: 'active',
            qualityGrade: 'B',
            locationCode: 'A-02-03'
          }
        ] : [],
        movements: includeMovements === 'true' ? [
          {
            movementDate: new Date('2025-08-02T14:30:00Z'),
            movementType: 'sale',
            transactionType: 'out',
            quantity: 25,
            referenceNumber: 'SO-2025-001',
            reason: 'Sales order fulfillment'
          },
          {
            movementDate: new Date('2025-08-01T10:15:00Z'),
            movementType: 'receipt',
            transactionType: 'in',
            quantity: 70,
            referenceNumber: 'GRN-2025-003',
            reason: 'Purchase order receipt'
          },
          {
            movementDate: new Date('2025-07-30T16:45:00Z'),
            movementType: 'adjustment',
            transactionType: 'out',
            quantity: 5,
            referenceNumber: 'ADJ-2025-005',
            reason: 'Cycle count adjustment'
          }
        ] : [],
        alerts: [
          {
            alertType: 'low_stock',
            severity: 'warning',
            message: 'Stock approaching reorder point',
            actionRequired: 'Monitor closely and prepare for reorder',
            currentQuantity: 245,
            reorderPoint: 40
          }
        ]
      };

      const response: ServiceResponse<InventoryLookup> = {
        success: true,
        data: productLookup,
        metadata: {
          realTime: true,
          lookupTime: new Date(),
          dataFreshness: 'live',
          includeMovements: includeMovements === 'true',
          includeBatches: includeBatches === 'true',
          movementPeriodDays: Number(movementDays)
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to perform product lookup', { productId: req.params.productId, error });
      throw error;
    }
  }
);

/**
 * @route   GET /api/lookup/location/:locationCode
 * @desc    Lookup inventory by location
 * @access  Private (requires inventory:read permission)
 */
router.get('/location/:locationCode',
  validateInventoryPermission('inventory:read'),
  validateParams(Joi.object({ 
    locationCode: Joi.string().max(50).required() 
  })),
  validateQuery(schemas.pagination),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { locationCode } = req.params;
      const { page = 1, limit = 20, includeZeroStock = false } = req.query;

      logger.info('Location inventory lookup', { 
        locationCode, 
        page, 
        limit, 
        includeZeroStock: includeZeroStock === 'true' 
      });

      // Mock location inventory - replace with actual database query
      const locationInventory = {
        locationCode,
        locationName: 'Zone A - Rack 1 - Shelf 1',
        warehouseId: 'wh-001',
        warehouseName: 'Main Warehouse',
        capacity: 1000,
        utilizationPercent: 65.5,
        items: [
          {
            productId: 'product-001',
            productSku: 'SKU-001',
            productName: 'Sample Product A',
            quantity: 150,
            availableQuantity: 135,
            reservedQuantity: 15,
            batchCount: 2,
            batches: [
              {
                batchId: 'batch-001',
                batchNumber: 'B2025-001',
                quantity: 100,
                expiryDate: new Date('2025-12-31'),
                qualityGrade: 'A'
              },
              {
                batchId: 'batch-002',
                batchNumber: 'B2025-002',
                quantity: 50,
                expiryDate: new Date('2025-11-30'),
                qualityGrade: 'A'
              }
            ],
            lastMovementDate: new Date('2025-08-02T14:30:00Z'),
            averageCost: 12.50,
            totalValue: 1875.00
          },
          {
            productId: 'product-002',
            productSku: 'SKU-002',
            productName: 'Sample Product B',
            quantity: 85,
            availableQuantity: 75,
            reservedQuantity: 10,
            batchCount: 1,
            batches: [
              {
                batchId: 'batch-004',
                batchNumber: 'B2025-004',
                quantity: 85,
                expiryDate: new Date('2026-02-28'),
                qualityGrade: 'A'
              }
            ],
            lastMovementDate: new Date('2025-08-01T11:20:00Z'),
            averageCost: 8.75,
            totalValue: 743.75
          }
        ],
        summary: {
          totalProducts: 2,
          totalQuantity: 235,
          totalValue: 2618.75,
          utilizationPercent: 65.5,
          lastActivityDate: new Date('2025-08-02T14:30:00Z')
        }
      };

      // Apply zero stock filter
      if (includeZeroStock !== 'true') {
        locationInventory.items = locationInventory.items.filter(item => item.quantity > 0);
      }

      // Pagination
      const total = locationInventory.items.length;
      const totalPages = Math.ceil(total / Number(limit));
      const startIndex = (Number(page) - 1) * Number(limit);
      const paginatedItems = locationInventory.items.slice(startIndex, startIndex + Number(limit));

      const response: ServiceResponse<{
        location: typeof locationInventory;
        items: typeof paginatedItems;
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }> = {
        success: true,
        data: {
          location: {
            ...locationInventory,
            items: paginatedItems
          },
          items: paginatedItems,
          pagination: {
            page: Number(page),
            limit: Number(limit),
            total,
            totalPages
          }
        },
        metadata: {
          realTime: true,
          lookupTime: new Date(),
          includeZeroStock: includeZeroStock === 'true'
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to perform location lookup', { locationCode: req.params.locationCode, error });
      throw error;
    }
  }
);

/**
 * @route   GET /api/lookup/batch/:batchNumber
 * @desc    Lookup inventory by batch number
 * @access  Private (requires inventory:read permission)
 */
router.get('/batch/:batchNumber',
  validateInventoryPermission('inventory:read'),
  validateParams(Joi.object({ 
    batchNumber: Joi.string().max(50).required() 
  })),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { batchNumber } = req.params;
      const { includeMovements = true } = req.query;

      logger.info('Batch inventory lookup', { 
        batchNumber, 
        includeMovements: includeMovements === 'true' 
      });

      // Mock batch lookup - replace with actual database query
      const batchDetails = {
        batchId: 'batch-001',
        batchNumber,
        productId: 'product-001',
        product: {
          id: 'product-001',
          sku: 'SKU-001',
          name: 'Sample Product A',
          description: 'High-quality sample product'
        },
        quantityReceived: 100,
        quantityAvailable: 85,
        quantityReserved: 10,
        quantityAllocated: 5,
        quantityConsumed: 0,
        unitCost: 12.00,
        totalCost: 1200.00,
        totalValue: 1020.00, // Available quantity * unit cost
        currency: 'INR',
        receivedDate: new Date('2025-07-15'),
        expiryDate: new Date('2025-12-31'),
        daysToExpiry: 150,
        manufacturingDate: new Date('2025-07-01'),
        vendorId: 'vendor-001',
        vendor: {
          id: 'vendor-001',
          name: 'Sample Vendor',
          vendorCode: 'VEN-001'
        },
        grnId: 'grn-001',
        grn: {
          id: 'grn-001',
          grnNumber: 'GRN-2025-001'
        },
        locationCode: 'A-01-01',
        locationName: 'Zone A - Rack 1 - Shelf 1',
        warehouseId: 'wh-001',
        warehouseName: 'Main Warehouse',
        status: 'active',
        qualityGrade: 'A',
        storageConditions: 'Room temperature, dry storage',
        attributes: {
          color: 'Blue',
          size: 'Medium',
          certification: 'ISO-9001'
        },
        movements: includeMovements === 'true' ? [
          {
            movementDate: new Date('2025-07-15T09:00:00Z'),
            movementType: 'receipt',
            transactionType: 'in',
            quantity: 100,
            referenceNumber: 'GRN-2025-001',
            reason: 'Initial receipt from vendor'
          },
          {
            movementDate: new Date('2025-07-20T14:30:00Z'),
            movementType: 'sale',
            transactionType: 'out',
            quantity: 15,
            referenceNumber: 'SO-2025-001',
            reason: 'Sales order fulfillment'
          }
        ] : [],
        alerts: [
          {
            alertType: 'expiry_warning',
            severity: 'info',
            message: 'Batch expires in 150 days',
            daysToExpiry: 150
          }
        ],
        createdAt: new Date('2025-07-15'),
        updatedAt: new Date('2025-08-02')
      };

      const response: ServiceResponse<typeof batchDetails> = {
        success: true,
        data: batchDetails,
        metadata: {
          realTime: true,
          lookupTime: new Date(),
          includeMovements: includeMovements === 'true',
          fifoRank: 1, // Position in FIFO queue
          consumptionPriority: 'medium'
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to perform batch lookup', { batchNumber: req.params.batchNumber, error });
      throw error;
    }
  }
);

/**
 * @route   POST /api/lookup/availability
 * @desc    Check availability for multiple products with detailed breakdown
 * @access  Private (requires inventory:read permission)
 */
router.post('/availability',
  validateInventoryPermission('inventory:read'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { productIds, locationCodes, includeReserved = true, includeBatches = false } = req.body;

      if (!productIds || !Array.isArray(productIds) || productIds.length === 0) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'productIds must be a non-empty array'
          }
        });
        return;
      }

      logger.info('Bulk availability check', { 
        productCount: productIds.length, 
        locationCodes, 
        includeReserved,
        includeBatches 
      });

      // Mock availability check - replace with actual database query
      const availability = productIds.map((productId: string) => ({
        productId,
        productSku: `SKU-${productId.slice(-3)}`,
        productName: `Product ${productId.slice(-3)}`,
        totalQuantity: Math.floor(Math.random() * 1000) + 100,
        availableQuantity: Math.floor(Math.random() * 800) + 50,
        reservedQuantity: includeReserved ? Math.floor(Math.random() * 200) : 0,
        allocatedQuantity: Math.floor(Math.random() * 150),
        onOrderQuantity: Math.floor(Math.random() * 300),
        reorderPoint: Math.floor(Math.random() * 100) + 20,
        leadTimeDays: Math.floor(Math.random() * 14) + 3,
        averageCost: parseFloat((Math.random() * 50 + 5).toFixed(2)),
        locations: locationCodes ? locationCodes.map((locCode: string) => ({
          locationCode: locCode,
          quantity: Math.floor(Math.random() * 200),
          available: Math.floor(Math.random() * 150)
        })) : [
          {
            locationCode: 'A-01-01',
            quantity: Math.floor(Math.random() * 300) + 50,
            available: Math.floor(Math.random() * 250) + 25
          }
        ],
        batches: includeBatches ? [
          {
            batchId: `batch-${productId}-001`,
            batchNumber: `B2025-${productId.slice(-3)}`,
            quantity: Math.floor(Math.random() * 200) + 50,
            available: Math.floor(Math.random() * 150) + 25,
            expiryDate: new Date(Date.now() + Math.random() * 365 * 24 * 60 * 60 * 1000),
            qualityGrade: ['A', 'B'][Math.floor(Math.random() * 2)]
          }
        ] : [],
        stockStatus: 'in_stock', // in_stock, low_stock, out_of_stock
        lastMovementDate: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
        lastUpdated: new Date()
      }));

      const summary = {
        totalProducts: availability.length,
        inStock: availability.filter(item => item.stockStatus === 'in_stock').length,
        lowStock: availability.filter(item => item.stockStatus === 'low_stock').length,
        outOfStock: availability.filter(item => item.stockStatus === 'out_of_stock').length,
        totalValue: availability.reduce((sum, item) => sum + (item.totalQuantity * item.averageCost), 0),
        totalAvailableValue: availability.reduce((sum, item) => sum + (item.availableQuantity * item.averageCost), 0)
      };

      const response: ServiceResponse<{
        availability: typeof availability;
        summary: typeof summary;
      }> = {
        success: true,
        data: {
          availability,
          summary
        },
        metadata: {
          realTime: true,
          checkedAt: new Date(),
          includeReserved,
          includeBatches,
          locationCodes: locationCodes || 'all'
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to check bulk availability', { error });
      throw error;
    }
  }
);

/**
 * @route   GET /api/lookup/fast/:productId
 * @desc    Ultra-fast lookup for basic product availability (cached/optimized)
 * @access  Private (requires inventory:read permission)
 */
router.get('/fast/:productId',
  validateInventoryPermission('inventory:read'),
  validateParams(Joi.object({ productId: schemas.uuid })),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { productId } = req.params;

      logger.info('Fast product lookup', { productId });

      // Mock fast lookup - replace with cached/optimized query
      const fastLookup = {
        productId,
        available: Math.floor(Math.random() * 500) + 50,
        reserved: Math.floor(Math.random() * 100),
        onOrder: Math.floor(Math.random() * 200),
        reorderPoint: 40,
        status: 'in_stock', // in_stock, low_stock, out_of_stock
        lastUpdated: new Date(),
        cacheAge: '2 minutes'
      };

      const response: ServiceResponse<typeof fastLookup> = {
        success: true,
        data: fastLookup,
        metadata: {
          fast: true,
          cached: true,
          lookupTime: new Date(),
          responseTimeMs: Math.floor(Math.random() * 50) + 10
        }
      };

      res.json(response);

    } catch (error) {
      logger.error('Failed to perform fast lookup', { productId: req.params.productId, error });
      throw error;
    }
  }
);

export default router;
