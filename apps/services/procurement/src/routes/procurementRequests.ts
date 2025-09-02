import { Router } from 'express';
import { validateRequest, schemas } from '../middleware/validation';
import { ServiceResponse } from '@apent/shared';
import { createServiceLogger } from '@apent/common';

const router = Router();
const logger = createServiceLogger('procurement:procurementRequestRoutes');

// Create procurement request
router.post(
  '/',
  validateRequest({ body: schemas.procurementRequest }),
  async (req, res, next) => {
    try {
      const requestData = req.body;
      const userId = (req as any).user?.id || 'system';
      const userName = (req as any).user?.name || 'System User';

      // Calculate estimated total cost
      const estimatedCost = requestData.items.reduce(
        (total: number, item: any) => total + (item.quantity * item.estimatedUnitPrice),
        0
      );

      // Generate request number
      const requestNumber = `PR-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;

      // Determine approval workflow based on cost
      const approvalWorkflow = [];
      if (estimatedCost > 1000) {
        approvalWorkflow.push({
          id: crypto.randomUUID(),
          approverId: 'manager-001',
          approverName: 'John Manager',
          approverRole: 'Manager',
          level: 1,
          status: 'pending',
          isRequired: true,
          canDelegate: true
        });
      }
      if (estimatedCost > 10000) {
        approvalWorkflow.push({
          id: crypto.randomUUID(),
          approverId: 'director-001',
          approverName: 'Jane Director',
          approverRole: 'Director',
          level: 2,
          status: 'pending',
          isRequired: true,
          canDelegate: false
        });
      }

      const procurementRequest = {
        id: crypto.randomUUID(),
        requestNumber,
        requestorId: userId,
        requestorName: userName,
        ...requestData,
        estimatedCost,
        status: approvalWorkflow.length > 0 ? 'submitted' : 'approved',
        approvalWorkflow,
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: userId,
        updatedBy: userId
      };

      logger.info('Procurement request created', {
        requestId: procurementRequest.id,
        requestNumber,
        estimatedCost,
        itemCount: requestData.items.length,
        requiresApproval: approvalWorkflow.length > 0
      });

      const response: ServiceResponse = {
        success: true,
        data: procurementRequest,
        metadata: {
          message: 'Procurement request created successfully',
          requiresApproval: approvalWorkflow.length > 0,
          approvalSteps: approvalWorkflow.length
        }
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  }
);

// Get procurement request by ID
router.get(
  '/:id',
  validateRequest({ params: schemas.uuidParam }),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      
      // Mock procurement request
      const procurementRequest = {
        id,
        requestNumber: 'PR-2025-123456',
        requestorId: 'user-001',
        requestorName: 'John Doe',
        department: 'Engineering',
        priority: 'medium',
        businessJustification: 'Need new equipment for Q1 project',
        estimatedCost: 5000.00,
        requiredDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        status: 'submitted',
        items: [
          {
            id: crypto.randomUUID(),
            description: 'Development Laptop',
            quantity: 2,
            unitOfMeasure: 'each',
            estimatedUnitPrice: 2000.00,
            estimatedTotal: 4000.00
          },
          {
            id: crypto.randomUUID(),
            description: 'External Monitor',
            quantity: 2,
            unitOfMeasure: 'each',
            estimatedUnitPrice: 500.00,
            estimatedTotal: 1000.00
          }
        ],
        approvalWorkflow: [
          {
            id: crypto.randomUUID(),
            approverId: 'manager-001',
            approverName: 'John Manager',
            level: 1,
            status: 'pending',
            isRequired: true
          }
        ],
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const response: ServiceResponse = {
        success: true,
        data: procurementRequest
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

// Get all procurement requests
router.get('/', async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      department,
      priority
    } = req.query;

    // Mock procurement requests
    const requests = [
      {
        id: crypto.randomUUID(),
        requestNumber: 'PR-2025-123456',
        requestorName: 'John Doe',
        department: 'Engineering',
        priority: 'medium',
        estimatedCost: 5000.00,
        status: 'submitted',
        createdAt: new Date(),
        itemCount: 2
      },
      {
        id: crypto.randomUUID(),
        requestNumber: 'PR-2025-123457',
        requestorName: 'Jane Smith',
        department: 'Marketing',
        priority: 'high',
        estimatedCost: 15000.00,
        status: 'approved',
        createdAt: new Date(),
        itemCount: 5
      }
    ];

    // Apply filters (mock)
    let filteredRequests = requests;
    if (status) {
      filteredRequests = filteredRequests.filter(r => r.status === status);
    }
    if (department) {
      filteredRequests = filteredRequests.filter(r => r.department === department);
    }
    if (priority) {
      filteredRequests = filteredRequests.filter(r => r.priority === priority);
    }

    const response: ServiceResponse = {
      success: true,
      data: filteredRequests,
      metadata: {
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: filteredRequests.length,
          totalPages: Math.ceil(filteredRequests.length / Number(limit))
        }
      }
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

// Convert procurement request to purchase order
router.post(
  '/:id/convert-to-po',
  validateRequest({ params: schemas.uuidParam }),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { vendorSelections } = req.body; // Array of { itemId, vendorId, finalPrice }
      const userId = (req as any).user?.id || 'system';

      // Mock conversion process
      const purchaseOrderId = crypto.randomUUID();
      const poNumber = `PO-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;

      logger.info('Procurement request converted to purchase order', {
        procurementRequestId: id,
        purchaseOrderId,
        poNumber,
        convertedBy: userId
      });

      const response: ServiceResponse = {
        success: true,
        data: {
          purchaseOrderId,
          poNumber,
          originalRequestId: id
        },
        metadata: {
          message: 'Procurement request successfully converted to purchase order'
        }
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
