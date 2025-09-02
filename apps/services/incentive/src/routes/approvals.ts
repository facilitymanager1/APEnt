import { Router, Request, Response } from 'express';
import { ApprovalWorkflowService } from '../services/ApprovalWorkflowService';
import { logger } from '@apent/common';

const router = Router();
const approvalService = new ApprovalWorkflowService();
const routeLogger = logger.child({ service: 'incentive-approval-routes' });

// POST /api/incentive/approvals - Submit incentive for approval
router.post('/', async (req: Request, res: Response) => {
  try {
    const approvalRequest = req.body;

    if (!approvalRequest.incentiveId || !approvalRequest.submittedBy) {
      return res.status(400).json({
        success: false,
        error: 'Incentive ID and submitter are required'
      });
    }

    const result = await approvalService.submitForApproval(approvalRequest);

    res.status(201).json({
      success: true,
      data: result,
      message: 'Incentive submitted for approval successfully'
    });

  } catch (error) {
    routeLogger.error('Error submitting for approval', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to submit for approval',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/incentive/approvals/decision - Process approval decision
router.post('/decision', async (req: Request, res: Response) => {
  try {
    const decision = req.body;

    if (!decision.approvalId || !decision.decision || !decision.approverId) {
      return res.status(400).json({
        success: false,
        error: 'Approval ID, decision, and approver ID are required'
      });
    }

    const result = await approvalService.processApprovalDecision(decision);

    res.json({
      success: true,
      data: result,
      message: `Approval decision processed: ${decision.decision}`
    });

  } catch (error) {
    routeLogger.error('Error processing approval decision', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to process approval decision',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/incentive/approvals/pending/:userId - Get pending approvals for a user
router.get('/pending/:userId', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { limit = '10', offset = '0', priority, minAmount } = req.query;

    const options = {
      limit: parseInt(limit as string),
      offset: parseInt(offset as string),
      priority: priority as any,
      minAmount: minAmount ? parseFloat(minAmount as string) : undefined
    };

    const result = await approvalService.getPendingApprovals(userId, options);

    res.json({
      success: true,
      data: result,
      message: `Retrieved ${result.approvals.length} pending approvals`
    });

  } catch (error) {
    routeLogger.error('Error getting pending approvals', { 
      userId: req.params.userId,
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve pending approvals',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/incentive/approvals/bulk-approve - Bulk approve multiple incentives
router.post('/bulk-approve', async (req: Request, res: Response) => {
  try {
    const bulkRequest = req.body;

    if (!bulkRequest.approvalIds || !Array.isArray(bulkRequest.approvalIds) || bulkRequest.approvalIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Approval IDs array is required and cannot be empty'
      });
    }

    if (!bulkRequest.approverId) {
      return res.status(400).json({
        success: false,
        error: 'Approver ID is required'
      });
    }

    const results = await approvalService.bulkApprove(bulkRequest);

    res.json({
      success: true,
      data: results,
      message: `Bulk approved ${results.successful.length} incentives`
    });

  } catch (error) {
    routeLogger.error('Error bulk approving', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to bulk approve incentives',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/incentive/approvals/health - Health check for approval service
router.get('/health', async (req: Request, res: Response) => {
  try {
    res.json({
      success: true,
      data: {
        service: 'approval-workflow',
        status: 'healthy',
        timestamp: new Date().toISOString()
      },
      message: 'Approval workflow service is healthy'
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

export { router as approvalRoutes };
