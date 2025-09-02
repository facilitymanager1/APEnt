import { Router } from 'express';
import { ApprovalService } from '../services/approvalService';
import { validateRequest, schemas } from '../middleware/validation';
import { ServiceResponse } from '@apent/shared';
import { createServiceLogger } from '@apent/common';

const router = Router();
const approvalService = new ApprovalService();
const logger = createServiceLogger('procurement:approvalRoutes');

// Process approval action
router.post(
  '/:purchaseOrderId/approve',
  validateRequest({ 
    params: schemas.uuidParam,
    body: schemas.approval 
  }),
  async (req, res, next) => {
    try {
      const { purchaseOrderId } = req.params;
      const { action, comments, delegateToId } = req.body;
      const approverId = (req as any).user?.id || 'default-approver';

      const result = await approvalService.processApproval(
        purchaseOrderId,
        approverId,
        action,
        comments,
        delegateToId
      );

      const response: ServiceResponse = {
        success: true,
        data: result,
        metadata: {
          message: `Purchase order ${action}d successfully`,
          isComplete: result.isComplete,
          hasNextStep: !!result.nextStep
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

// Get approval status
router.get(
  '/:purchaseOrderId/status',
  validateRequest({ params: schemas.uuidParam }),
  async (req, res, next) => {
    try {
      const { purchaseOrderId } = req.params;
      
      // Mock approval status
      const status = {
        purchaseOrderId,
        status: 'pending_approval',
        currentStep: 1,
        totalSteps: 2,
        approvalWorkflow: [
          {
            level: 1,
            approverName: 'John Manager',
            status: 'pending',
            isRequired: true
          },
          {
            level: 2,
            approverName: 'Jane Director',
            status: 'pending',
            isRequired: true
          }
        ]
      };

      const response: ServiceResponse = {
        success: true,
        data: status
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
