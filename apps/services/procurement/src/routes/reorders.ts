import { Router } from 'express';
import { ReorderService } from '../services/reorderService';
import { validateRequest, schemas } from '../middleware/validation';
import { ServiceResponse } from '@apent/shared';
import { createServiceLogger } from '@apent/common';

const router = Router();
const reorderService = new ReorderService();
const logger = createServiceLogger('procurement:reorderRoutes');

// Generate reorder suggestions
router.post('/generate', async (req, res, next) => {
  try {
    const suggestions = await reorderService.generateReorderSuggestions();

    const response: ServiceResponse = {
      success: true,
      data: suggestions,
      metadata: {
        suggestionsCount: suggestions.length,
        message: 'Reorder suggestions generated successfully'
      }
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

// Get reorder suggestions for a product
router.get(
  '/product/:productId',
  validateRequest({ params: schemas.uuidParam }),
  async (req, res, next) => {
    try {
      const { productId } = req.params;
      
      const suggestions = await reorderService.getReorderSuggestionsForProduct(productId);

      const response: ServiceResponse = {
        success: true,
        data: suggestions
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

// Approve reorder suggestion
router.post(
  '/:suggestionId/approve',
  validateRequest({ params: schemas.uuidParam }),
  async (req, res, next) => {
    try {
      const { suggestionId } = req.params;
      const { adjustedQuantity } = req.body;
      const approverId = (req as any).user?.id || 'system';

      const result = await reorderService.approveReorderSuggestion(
        suggestionId,
        approverId,
        adjustedQuantity
      );

      const response: ServiceResponse = {
        success: true,
        data: result,
        metadata: {
          message: 'Reorder suggestion approved and purchase order created'
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

// Dismiss reorder suggestion
router.post(
  '/:suggestionId/dismiss',
  validateRequest({ params: schemas.uuidParam }),
  async (req, res, next) => {
    try {
      const { suggestionId } = req.params;
      const { reason } = req.body;
      const userId = (req as any).user?.id || 'system';

      await reorderService.dismissReorderSuggestion(suggestionId, userId, reason);

      const response: ServiceResponse = {
        success: true,
        metadata: {
          message: 'Reorder suggestion dismissed'
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

// Get all pending reorder suggestions (mock)
router.get('/pending', async (req, res, next) => {
  try {
    // Mock pending suggestions
    const suggestions = [
      {
        id: crypto.randomUUID(),
        productId: crypto.randomUUID(),
        product: {
          sku: 'PROD-001',
          name: 'Office Chair',
          currentStockLevel: 5
        },
        currentStock: 5,
        reorderThreshold: 15,
        suggestedQuantity: 50,
        urgency: 'high',
        estimatedCost: 2499.50,
        reason: 'Stock level (5) is below reorder threshold (15). HIGH priority: Order soon to avoid stockout',
        daysUntilStockout: 12,
        createdAt: new Date(),
        status: 'pending'
      },
      {
        id: crypto.randomUUID(),
        productId: crypto.randomUUID(),
        product: {
          sku: 'PROD-002',
          name: 'Laptop Computer',
          currentStockLevel: 2
        },
        currentStock: 2,
        reorderThreshold: 10,
        suggestedQuantity: 25,
        urgency: 'critical',
        estimatedCost: 32499.75,
        reason: 'Stock level (2) is below reorder threshold (10). CRITICAL: Immediate action required',
        daysUntilStockout: 3,
        createdAt: new Date(),
        status: 'pending'
      }
    ];

    const response: ServiceResponse = {
      success: true,
      data: suggestions,
      metadata: {
        totalSuggestions: suggestions.length,
        criticalCount: suggestions.filter(s => s.urgency === 'critical').length,
        highCount: suggestions.filter(s => s.urgency === 'high').length
      }
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

export default router;
