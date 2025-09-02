import { Router, Request, Response } from 'express';
import { PayoutSchedulingService } from '../services/PayoutSchedulingService';
import { logger } from '@apent/common';

const router = Router();
const payoutService = new PayoutSchedulingService();
const routeLogger = logger.child({ service: 'incentive-payout-routes' });

// POST /api/incentive/payouts/schedule - Schedule a payout
router.post('/schedule', async (req: Request, res: Response) => {
  try {
    const payoutRequest = req.body;

    if (!payoutRequest.incentiveId || !payoutRequest.employeeId || !payoutRequest.amount) {
      return res.status(400).json({
        success: false,
        error: 'Incentive ID, employee ID, and amount are required'
      });
    }

    const payout = await payoutService.schedulePayout(payoutRequest);

    res.status(201).json({
      success: true,
      data: payout,
      message: 'Payout scheduled successfully'
    });

  } catch (error) {
    routeLogger.error('Error scheduling payout', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to schedule payout',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/incentive/payouts/process-due - Process due payouts
router.post('/process-due', async (req: Request, res: Response) => {
  try {
    const { limit } = req.body;

    const result = await payoutService.processDuePayouts(limit);

    res.json({
      success: true,
      data: result,
      message: `Processed ${result.processedCount} payouts, ${result.failedCount} failed`
    });

  } catch (error) {
    routeLogger.error('Error processing due payouts', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to process due payouts',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/incentive/payouts/batch-process - Process batch payouts
router.post('/batch-process', async (req: Request, res: Response) => {
  try {
    const batchRequest = req.body;

    if (!batchRequest.triggerIds || !Array.isArray(batchRequest.triggerIds) || batchRequest.triggerIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Trigger IDs array is required and cannot be empty'
      });
    }

    const result = await payoutService.processBatchPayouts(batchRequest);

    res.json({
      success: true,
      data: result,
      message: `Batch processed ${batchRequest.triggerIds.length} triggers`
    });

  } catch (error) {
    routeLogger.error('Error batch processing payouts', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to batch process payouts',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/incentive/payouts/retry-failed - Retry failed payouts
router.post('/retry-failed', async (req: Request, res: Response) => {
  try {
    const { maxRetries } = req.body;

    const result = await payoutService.retryFailedPayouts(maxRetries);

    res.json({
      success: true,
      data: result,
      message: `Retry process completed for failed payouts`
    });

  } catch (error) {
    routeLogger.error('Error retrying failed payouts', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to retry failed payouts',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/incentive/payouts/health - Health check for payout service
router.get('/health', async (req: Request, res: Response) => {
  try {
    res.json({
      success: true,
      data: {
        service: 'payout-scheduling',
        status: 'healthy',
        timestamp: new Date().toISOString()
      },
      message: 'Payout scheduling service is healthy'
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

export { router as payoutRoutes };
