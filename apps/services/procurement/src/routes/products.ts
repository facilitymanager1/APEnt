import { Router } from 'express';
import { validateRequest, schemas } from '../middleware/validation';
import { ServiceResponse } from '@apent/shared';
import { createServiceLogger } from '@apent/common';

const router = Router();
const logger = createServiceLogger('procurement:productRoutes');

// Get all products
router.get('/', async (req, res, next) => {
  try {
    // Mock products data
    const products = [
      {
        id: crypto.randomUUID(),
        sku: 'PROD-001',
        name: 'Office Chair',
        description: 'Ergonomic office chair',
        productType: 'physical',
        status: 'active',
        basePrice: 299.99,
        unitOfMeasure: 'each',
        isTrackable: true,
        currentStockLevel: 25,
        reorderThreshold: 10,
        reorderQuantity: 50,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: crypto.randomUUID(),
        sku: 'PROD-002',
        name: 'Laptop Computer',
        description: 'Business laptop computer',
        productType: 'physical',
        status: 'active',
        basePrice: 1299.99,
        unitOfMeasure: 'each',
        isTrackable: true,
        currentStockLevel: 8,
        reorderThreshold: 15,
        reorderQuantity: 25,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    const response: ServiceResponse = {
      success: true,
      data: products
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

// Get product by ID
router.get('/:id', validateRequest({ params: schemas.uuidParam }), async (req, res, next) => {
  try {
    const { id } = req.params;
    
    // Mock product
    const product = {
      id,
      sku: 'PROD-001',
      name: 'Sample Product',
      description: 'Sample product description',
      productType: 'physical',
      status: 'active',
      basePrice: 99.99,
      unitOfMeasure: 'each',
      isTrackable: true,
      currentStockLevel: 50,
      reorderThreshold: 20,
      reorderQuantity: 100,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const response: ServiceResponse = {
      success: true,
      data: product
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

// Create product
router.post('/', validateRequest({ body: schemas.product }), async (req, res, next) => {
  try {
    const productData = req.body;
    const userId = (req as any).user?.id || 'system';

    const product = {
      id: crypto.randomUUID(),
      ...productData,
      status: 'active',
      isTrackable: true,
      currentStockLevel: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: userId,
      updatedBy: userId
    };

    logger.info('Product created', {
      productId: product.id,
      sku: product.sku,
      name: product.name
    });

    const response: ServiceResponse = {
      success: true,
      data: product,
      metadata: {
        message: 'Product created successfully'
      }
    };

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
});

export default router;
