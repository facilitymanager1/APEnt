import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { createError } from './errorHandler';

export const validateRequest = (schema: {
  body?: Joi.ObjectSchema;
  query?: Joi.ObjectSchema;
  params?: Joi.ObjectSchema;
}) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Validate request body
      if (schema.body) {
        const { error, value } = schema.body.validate(req.body);
        if (error) {
          throw createError(error.details[0].message, 400, 'VALIDATION_ERROR');
        }
        req.body = value;
      }

      // Validate query parameters
      if (schema.query) {
        const { error, value } = schema.query.validate(req.query);
        if (error) {
          throw createError(error.details[0].message, 400, 'VALIDATION_ERROR');
        }
        req.query = value;
      }

      // Validate path parameters
      if (schema.params) {
        const { error, value } = schema.params.validate(req.params);
        if (error) {
          throw createError(error.details[0].message, 400, 'VALIDATION_ERROR');
        }
        req.params = value;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

// Common validation schemas
export const schemas = {
  uuid: Joi.string().uuid().required(),
  uuidParam: Joi.object({
    id: Joi.string().uuid().required()
  }),
  pagination: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
    sortBy: Joi.string().optional(),
    sortOrder: Joi.string().valid('asc', 'desc').default('desc')
  }),
  
  purchaseOrder: Joi.object({
    vendorId: Joi.string().uuid().required(),
    requiredDate: Joi.date().optional(),
    deliveryTerms: Joi.string().optional(),
    notes: Joi.string().optional(),
    items: Joi.array().items(
      Joi.object({
        productId: Joi.string().uuid().required(),
        quantity: Joi.number().positive().required(),
        unitPrice: Joi.number().positive().required(),
        requiredDate: Joi.date().optional(),
        notes: Joi.string().optional()
      })
    ).min(1).required()
  }),

  vendor: Joi.object({
    name: Joi.string().required(),
    vendorType: Joi.string().valid('supplier', 'contractor', 'service_provider', 'manufacturer').required(),
    category: Joi.string().optional(),
    primaryContactEmail: Joi.string().email().optional(),
    primaryContactPhone: Joi.string().optional(),
    paymentTerms: Joi.number().integer().min(0).optional(),
    creditLimit: Joi.number().positive().optional()
  }),

  product: Joi.object({
    sku: Joi.string().required(),
    name: Joi.string().required(),
    description: Joi.string().optional(),
    categoryId: Joi.string().uuid().optional(),
    productType: Joi.string().valid('physical', 'digital', 'service').default('physical'),
    basePrice: Joi.number().positive().optional(),
    unitOfMeasure: Joi.string().default('each'),
    minimumStockLevel: Joi.number().min(0).optional(),
    reorderThreshold: Joi.number().min(0).optional(),
    reorderQuantity: Joi.number().positive().optional()
  }),

  approval: Joi.object({
    action: Joi.string().valid('approve', 'reject', 'delegate').required(),
    comments: Joi.string().optional(),
    delegateToId: Joi.string().uuid().when('action', {
      is: 'delegate',
      then: Joi.required(),
      otherwise: Joi.forbidden()
    })
  }),

  procurementRequest: Joi.object({
    department: Joi.string().required(),
    priority: Joi.string().valid('low', 'medium', 'high', 'urgent').default('medium'),
    businessJustification: Joi.string().required(),
    budgetCode: Joi.string().optional(),
    requiredDate: Joi.date().required(),
    items: Joi.array().items(
      Joi.object({
        description: Joi.string().required(),
        quantity: Joi.number().positive().required(),
        unitOfMeasure: Joi.string().default('each'),
        estimatedUnitPrice: Joi.number().positive().required(),
        preferredVendor: Joi.string().optional(),
        specifications: Joi.object().optional()
      })
    ).min(1).required()
  }),

  cancelReason: Joi.object({
    reason: Joi.string().optional()
  })
};
