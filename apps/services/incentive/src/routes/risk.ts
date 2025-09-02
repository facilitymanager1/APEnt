import { Router, Request, Response } from 'express';
import { RiskScoringService } from '../services/RiskScoringService';
import { logger } from '@apent/common';

const router = Router();
const riskService = new RiskScoringService();
const routeLogger = logger.child({ service: 'incentive-risk-routes' });

// POST /api/incentive/risk/evaluate - Evaluate risk for an incentive calculation
router.post('/evaluate', async (req: Request, res: Response) => {
  try {
    const { trigger, orderDetails } = req.body;

    if (!trigger || !orderDetails) {
      return res.status(400).json({
        success: false,
        error: 'Trigger and order details are required'
      });
    }

    const riskAssessment = await riskService.assessTriggerRisk(trigger, orderDetails);

    res.json({
      success: true,
      data: riskAssessment,
      message: `Risk assessment completed with score: ${riskAssessment.overallRiskScore}`
    });

  } catch (error) {
    routeLogger.error('Error evaluating risk', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to evaluate risk',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/incentive/risk/health - Health check for risk service
router.get('/health', async (req: Request, res: Response) => {
  try {
    res.json({
      success: true,
      data: {
        service: 'risk-scoring',
        status: 'healthy',
        timestamp: new Date().toISOString()
      },
      message: 'Risk scoring service is healthy'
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

export { router as riskRoutes };
