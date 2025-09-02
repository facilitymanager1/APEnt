import Joi from 'joi';
import { Request, Response, NextFunction } from 'express';
import { InventoryValidationError } from './errorHandler';

export const validateRequest = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error } = schema.validate(req.body, { abortEarly: false });
    
    if (error) {
      const validationDetails = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context?.value
      }));
      
      throw new InventoryValidationError('Request validation failed', validationDetails);
    }
    
    next();
  };
};

export const validateParams = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error } = schema.validate(req.params, { abortEarly: false });
    
    if (error) {
      const validationDetails = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context?.value
      }));
      
      throw new InventoryValidationError('Parameter validation failed', validationDetails);
    }
    
    next();
  };
};

export const validateQuery = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error } = schema.validate(req.query, { abortEarly: false });
    
    if (error) {
      const validationDetails = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context?.value
      }));
      
      throw new InventoryValidationError('Query validation failed', validationDetails);
    }
    
    next();
  };
};

// Common validation schemas
export const schemas = {
  uuid: Joi.string().uuid().required(),
  
  pagination: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    sortBy: Joi.string().optional(),
    sortOrder: Joi.string().valid('asc', 'desc').default('desc')
  }),
  
  dateRange: Joi.object({
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().min(Joi.ref('startDate')).optional()
  }),
  
  grn: {
    create: Joi.object({
      purchaseOrderId: Joi.string().uuid().optional(),
      vendorId: Joi.string().uuid().required(),
      receiptDate: Joi.date().iso().required(),
      deliveryNote: Joi.string().max(100).optional(),
      vehicleNumber: Joi.string().max(50).optional(),
      driverName: Joi.string().max(100).optional(),
      items: Joi.array().items(
        Joi.object({
          purchaseOrderItemId: Joi.string().uuid().optional(),
          productId: Joi.string().uuid().required(),
          batchNumber: Joi.string().max(50).optional(),
          serialNumbers: Joi.array().items(Joi.string()).optional(),
          quantityReceived: Joi.number().positive().required(),
          quantityAccepted: Joi.number().min(0).max(Joi.ref('quantityReceived')).required(),
          quantityRejected: Joi.number().min(0).max(Joi.ref('quantityReceived')).required(),
          unitPrice: Joi.number().positive().required(),
          expiryDate: Joi.date().iso().optional(),
          manufacturingDate: Joi.date().iso().optional(),
          locationCode: Joi.string().max(50).required(),
          warehouseId: Joi.string().uuid().optional(),
          qualityGrade: Joi.string().valid('A', 'B', 'C', 'rejected').optional(),
          damageType: Joi.string().valid('none', 'packaging', 'product', 'both').default('none'),
          notes: Joi.string().max(500).optional(),
          reasonForRejection: Joi.string().max(500).optional()
        })
      ).min(1).required(),
      notes: Joi.string().max(1000).optional()
    }),
    
    update: Joi.object({
      receiptDate: Joi.date().iso().optional(),
      deliveryNote: Joi.string().max(100).optional(),
      vehicleNumber: Joi.string().max(50).optional(),
      driverName: Joi.string().max(100).optional(),
      qualityCheckNotes: Joi.string().max(1000).optional(),
      notes: Joi.string().max(1000).optional()
    })
  },
  
  stockAdjustment: {
    create: Joi.object({
      adjustmentType: Joi.string().valid('count', 'correction', 'write_off', 'write_on', 'damage', 'expiry', 'theft').required(),
      reason: Joi.string().max(500).required(),
      adjustmentDate: Joi.date().iso().optional(),
      items: Joi.array().items(
        Joi.object({
          productId: Joi.string().uuid().required(),
          batchId: Joi.string().uuid().optional(),
          locationCode: Joi.string().max(50).required(),
          warehouseId: Joi.string().uuid().optional(),
          systemQuantity: Joi.number().required(),
          physicalQuantity: Joi.number().required(),
          unitCost: Joi.number().positive().required(),
          reason: Joi.string().max(500).optional(),
          cycleCountDate: Joi.date().iso().optional(),
          notes: Joi.string().max(500).optional()
        })
      ).min(1).required(),
      notes: Joi.string().max(1000).optional()
    })
  },
  
  stockMovement: {
    transfer: Joi.object({
      productId: Joi.string().uuid().required(),
      batchId: Joi.string().uuid().optional(),
      quantity: Joi.number().positive().required(),
      fromLocationCode: Joi.string().max(50).required(),
      toLocationCode: Joi.string().max(50).required(),
      fromWarehouseId: Joi.string().uuid().optional(),
      toWarehouseId: Joi.string().uuid().optional(),
      reason: Joi.string().max(500).required(),
      notes: Joi.string().max(500).optional()
    })
  },
  
  stockReservation: {
    reserve: Joi.object({
      productId: Joi.string().uuid().required(),
      quantity: Joi.number().positive().required(),
      reservationReference: Joi.string().max(100).required(),
      expiryHours: Joi.number().integer().min(1).max(168).default(24), // 1 hour to 1 week
      notes: Joi.string().max(500).optional()
    }),
    
    release: Joi.object({
      reservationId: Joi.string().uuid().required(),
      quantity: Joi.number().positive().optional(), // If not provided, releases entire reservation
      reason: Joi.string().max(500).required()
    })
  },
  
  stockAllocation: {
    allocate: Joi.object({
      productId: Joi.string().uuid().required(),
      requestedQuantity: Joi.number().positive().required(),
      locationCode: Joi.string().max(50).optional(),
      preferredBatches: Joi.array().items(Joi.string().uuid()).optional(),
      maxBatches: Joi.number().integer().min(1).max(50).optional(),
      excludeExpiredBatches: Joi.boolean().default(true),
      minShelfLifeDays: Joi.number().integer().min(0).optional()
    })
  },
  
  cycleCount: {
    create: Joi.object({
      countType: Joi.string().valid('full', 'partial', 'abc', 'random', 'expiry_focused').required(),
      scheduledDate: Joi.date().iso().required(),
      countingMethod: Joi.string().valid('manual', 'barcode', 'rfid').default('manual'),
      warehouseId: Joi.string().uuid().optional(),
      locationCodes: Joi.array().items(Joi.string().max(50)).optional(),
      productIds: Joi.array().items(Joi.string().uuid()).optional(),
      categoryIds: Joi.array().items(Joi.string().uuid()).optional(),
      assignedTo: Joi.array().items(Joi.string().uuid()).min(1).required(),
      priority: Joi.string().valid('low', 'medium', 'high').default('medium'),
      instructions: Joi.string().max(1000).optional(),
      tolerance: Joi.number().min(0).max(100).default(5) // Percentage
    }),
    
    recordCount: Joi.object({
      itemId: Joi.string().uuid().required(),
      countedQuantity: Joi.number().min(0).required(),
      notes: Joi.string().max(500).optional()
    })
  },
  
  expiryAction: {
    takeAction: Joi.object({
      batchIds: Joi.array().items(Joi.string().uuid()).min(1).required(),
      action: Joi.string().valid('extend', 'quarantine', 'dispose', 'return_vendor', 'discount_sale').required(),
      reason: Joi.string().max(500).required(),
      newExpiryDate: Joi.date().iso().optional(), // For extend action
      discountPercent: Joi.number().min(0).max(100).optional(), // For discount_sale action
      notes: Joi.string().max(1000).optional()
    })
  }
};
