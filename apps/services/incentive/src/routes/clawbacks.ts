import { Router, Request, Response } from 'express';
import { ClawbackService } from '../services/ClawbackService';
import { logger } from '@apent/common';

const router = Router();
const clawbackService = new ClawbackService();
const routeLogger = logger.child({ service: 'incentive-clawback-routes' });

// POST /api/incentive/clawbacks/initiate - Initiate a clawback
router.post('/initiate', async (req: Request, res: Response) => {
  try {
    const clawbackRequest = req.body;

    if (!clawbackRequest.incentiveId || !clawbackRequest.reason || !clawbackRequest.amount) {
      return res.status(400).json({
        success: false,
        error: 'Incentive ID, reason, and amount are required'
      });
    }

    const clawback = await clawbackService.initiateClawback(clawbackRequest);

    res.status(201).json({
      success: true,
      data: clawback,
      message: 'Clawback initiated successfully'
    });

  } catch (error) {
    routeLogger.error('Error initiating clawback', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to initiate clawback',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/incentive/clawbacks/process-due - Process due installments
router.post('/process-due', async (req: Request, res: Response) => {
  try {
    const { batchSize = 100 } = req.body;

    const result = await clawbackService.processDueInstallments(batchSize);

    res.json({
      success: true,
      data: result,
      message: `Processed ${result.processedCount} installments`
    });

  } catch (error) {
    routeLogger.error('Error processing due installments', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to process due installments',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/incentive/clawbacks/process-recovery - Process recovery
router.post('/process-recovery', async (req: Request, res: Response) => {
  try {
    const recoveryRequest = req.body;

    if (!recoveryRequest.clawbackId || !recoveryRequest.amount) {
      return res.status(400).json({
        success: false,
        error: 'Clawback ID and amount are required'
      });
    }

    const result = await clawbackService.processRecovery(recoveryRequest);

    res.json({
      success: true,
      data: result,
      message: 'Recovery processed successfully'
    });

  } catch (error) {
    routeLogger.error('Error processing recovery', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to process recovery',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/incentive/clawbacks/health - Health check for clawback service
router.get('/health', async (req: Request, res: Response) => {
  try {
    res.json({
      success: true,
      data: {
        service: 'clawback-management',
        status: 'healthy',
        timestamp: new Date().toISOString()
      },
      message: 'Clawback management service is healthy'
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

export { router as clawbackRoutes };
