import { Router } from 'express';
import Joi from 'joi';
import { VendorComparisonService } from '../services/vendorComparison';
import { validateRequest, schemas } from '../middleware/validation';
import { ServiceResponse } from '@apent/shared';
import { createServiceLogger } from '@apent/common';

const router = Router();
const vendorComparisonService = new VendorComparisonService();
const logger = createServiceLogger('procurement:vendorRoutes');

// Compare vendors for a product
router.post(
  '/compare',
  validateRequest({
    body: Joi.object({
      productId: schemas.uuid,
      quantity: Joi.number().positive().default(1),
      requiredDate: Joi.date().optional()
    })
  }),
  async (req, res, next) => {
    try {
      const { productId, quantity, requiredDate } = req.body;
      
      const comparison = await vendorComparisonService.compareVendorsForProduct(
        productId,
        quantity,
        requiredDate ? new Date(requiredDate) : undefined
      );

      const response: ServiceResponse = {
        success: true,
        data: comparison,
        metadata: {
          vendorCount: comparison.vendors.length,
          recommendedVendor: comparison.recommendedVendorId
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

// Compare vendors for multiple products
router.post(
  '/compare-multiple',
  validateRequest({
    body: Joi.object({
      products: Joi.array().items(
        Joi.object({
          productId: schemas.uuid,
          quantity: Joi.number().positive().required(),
          requiredDate: Joi.date().optional()
        })
      ).min(1).required()
    })
  }),
  async (req, res, next) => {
    try {
      const { products } = req.body;
      
      const comparisons = await vendorComparisonService.compareVendorsForProducts(products);

      const response: ServiceResponse = {
        success: true,
        data: comparisons,
        metadata: {
          productCount: products.length,
          comparisonsCreated: comparisons.length
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

// Get vendor details (mock endpoint)
router.get(
  '/:id',
  validateRequest({ params: schemas.uuidParam }),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      
      // Mock vendor data
      const vendor = {
        id,
        vendorCode: 'VEN001',
        name: 'Sample Vendor',
        vendorType: 'supplier',
        status: 'active',
        rating: 4.2,
        paymentTerms: 30,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const response: ServiceResponse = {
        success: true,
        data: vendor
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

// Create vendor (mock endpoint)
router.post(
  '/',
  validateRequest({ body: schemas.vendor }),
  async (req, res, next) => {
    try {
      const vendorData = req.body;
      const userId = (req as any).user?.id || 'system';

      // Mock vendor creation
      const vendor = {
        id: crypto.randomUUID(),
        vendorCode: `VEN${Date.now().toString().slice(-6)}`,
        ...vendorData,
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: userId,
        updatedBy: userId
      };

      logger.info('Vendor created', {
        vendorId: vendor.id,
        name: vendor.name,
        vendorType: vendor.vendorType
      });

      const response: ServiceResponse = {
        success: true,
        data: vendor,
        metadata: {
          message: 'Vendor created successfully'
        }
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
