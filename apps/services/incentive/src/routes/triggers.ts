import { Router, Request, Response } from 'express';
import { TriggerEvaluationService } from '../services/TriggerEvaluationService';
import { logger } from '@apent/common';

const router = Router();
const triggerService = new TriggerEvaluationService();
const routeLogger = logger.child({ service: 'incentive-triggers-routes' });

// POST /api/incentive/triggers/evaluate - Evaluate triggers for an order
router.post('/evaluate', async (req: Request, res: Response) => {
  try {
    const orderDetails = req.body;

    if (!orderDetails || !orderDetails.orderId) {
      return res.status(400).json({
        success: false,
        error: 'Order details with orderId are required'
      });
    }

    const evaluations = await triggerService.evaluateOrderForIncentives(orderDetails);

    res.json({
      success: true,
      data: evaluations,
      message: `Evaluated ${evaluations.length} incentive schemes for order ${orderDetails.orderId}`
    });

  } catch (error) {
    routeLogger.error('Error evaluating triggers', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to evaluate triggers',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/incentive/triggers/health - Health check for trigger service
router.get('/health', async (req: Request, res: Response) => {
  try {
    res.json({
      success: true,
      data: {
        service: 'trigger-evaluation',
        status: 'healthy',
        timestamp: new Date().toISOString()
      },
      message: 'Trigger evaluation service is healthy'
    });

  } catch (error) {
    routeLogger.error('Error in health check', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Health check failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export { router as triggerRoutes };
