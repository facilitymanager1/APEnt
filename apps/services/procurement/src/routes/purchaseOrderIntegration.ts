import express from 'express';
import { Pool } from 'pg';
import { logger } from '@apent/common';
import { authenticateToken, requirePermission } from '@apent/auth';
import PurchaseOrderValidationService from '../services/purchaseOrderValidation';

const router = express.Router();

// Initialize services
const validationService = new PurchaseOrderValidationService();
const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

/**
 * @route POST /api/procurement/purchase-orders/create-advanced
 * @description Create a new purchase order with advanced validation and dual approval flow
 * @access Private - requires 'procurement:write' permission
 */
router.post('/create-advanced', 
  authenticateToken, 
  requirePermission('procurement:write'),
  async (req, res) => {
    const client = await db.connect();
    
    try {
      await client.query('BEGIN');
      
      const { body: orderData } = req;
      const userId = req.user.id;
      const userDepartment = req.user.department;
      const userEmail = req.user.email;

      logger.info('Starting advanced purchase order creation', {
        userId,
        vendorId: orderData.vendorId,
        itemCount: orderData.items?.length,
        userDepartment
      });

      // Step 1: Comprehensive validation
      const validationResult = await validationService.validatePurchaseOrder(orderData, userId);
      
      if (!validationResult.isValid) {
        await client.query('ROLLBACK');
        
        logger.warn('Purchase order validation failed', {
          userId,
          errors: validationResult.errors,
          warnings: validationResult.warnings
        });

        return res.status(400).json({
          success: false,
          error: 'Purchase order validation failed',
          details: {
            errors: validationResult.errors,
            warnings: validationResult.warnings,
            metadata: validationResult.metadata
          }
        });
      }

      // Step 2: Create purchase order record
      const purchaseOrderId = await createPurchaseOrderRecord(client, orderData, userId, validationResult);

      // Step 3: Create purchase order items
      await createPurchaseOrderItems(client, purchaseOrderId, orderData.items);

      // Step 4: Determine and create approval workflow
      const approvalWorkflow = await determineApprovalWorkflow(
        client, 
        purchaseOrderId, 
        orderData, 
        userId, 
        validationResult.metadata
      );

      // Step 5: Initialize approval process
      await initializeApprovalProcess(client, purchaseOrderId, approvalWorkflow);

      // Step 6: Send notifications
      await sendInitialNotifications(purchaseOrderId, orderData, userId, approvalWorkflow);

      // Step 7: Create audit trail
      await createAuditTrail(client, purchaseOrderId, 'CREATED', userId, {
        validationResult: validationResult.metadata,
        approvalWorkflow,
        initialData: orderData
      });

      await client.query('COMMIT');

      // Step 8: Trigger post-creation processes
      await triggerPostCreationProcesses(purchaseOrderId, orderData, approvalWorkflow);

      const response = {
        success: true,
        data: {
          purchaseOrderId,
          status: 'PENDING_APPROVAL',
          validationSummary: {
            errors: validationResult.errors,
            warnings: validationResult.warnings,
            metadata: validationResult.metadata
          },
          approvalWorkflow: {
            workflowId: approvalWorkflow.workflowId,
            currentStage: approvalWorkflow.currentStage,
            approvers: approvalWorkflow.approvers.map(a => ({
              stage: a.stage,
              approverName: a.name,
              role: a.role,
              approvalMethod: a.approvalMethod
            })),
            estimatedApprovalTime: approvalWorkflow.estimatedApprovalTime
          },
          nextSteps: generateNextSteps(approvalWorkflow)
        }
      };

      logger.info('Advanced purchase order created successfully', {
        userId,
        purchaseOrderId,
        workflowId: approvalWorkflow.workflowId,
        totalAmount: calculateTotalAmount(orderData.items),
        approvalStages: approvalWorkflow.approvers.length
      });

      res.status(201).json(response);

    } catch (error) {
      await client.query('ROLLBACK');
      
      logger.error('Advanced purchase order creation failed', {
        error: error.message,
        stack: error.stack,
        userId: req.user?.id,
        orderData: JSON.stringify(orderData, null, 2)
      });

      res.status(500).json({
        success: false,
        error: 'Failed to create purchase order',
        details: {
          message: error.message,
          timestamp: new Date().toISOString()
        }
      });
    } finally {
      client.release();
    }
  }
);

/**
 * @route GET /api/procurement/purchase-orders/:id/status
 * @description Get detailed status of a purchase order including approval progress
 * @access Private - requires 'procurement:read' permission
 */
router.get('/:id/status',
  authenticateToken,
  requirePermission('procurement:read'),
  async (req, res) => {
    try {
      const { id: purchaseOrderId } = req.params;
      const userId = req.user.id;

      // Get purchase order details with approval status
      const poResult = await db.query(`
        SELECT 
          po.*,
          v.name as vendor_name,
          v.status as vendor_status,
          aw.id as workflow_id,
          aw.current_stage,
          aw.status as approval_status,
          aw.created_at as workflow_created_at,
          u.name as requester_name,
          u.email as requester_email
        FROM purchase_orders po
        LEFT JOIN vendors v ON po.vendor_id = v.id
        LEFT JOIN approval_workflows aw ON po.id = aw.purchase_order_id
        LEFT JOIN users u ON po.requested_by = u.id
        WHERE po.id = $1
      `, [purchaseOrderId]);

      if (poResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'Purchase order not found'
        });
      }

      const purchaseOrder = poResult.rows[0];

      // Get approval history
      const approvalsResult = await db.query(`
        SELECT 
          a.*,
          u.name as approver_name,
          u.email as approver_email,
          ds.signature_hash,
          ds.signature_algorithm,
          ds.signed_at
        FROM approvals a
        LEFT JOIN users u ON a.approved_by = u.id
        LEFT JOIN digital_signatures ds ON a.signature_id = ds.id
        WHERE a.purchase_order_id = $1
        ORDER BY a.stage_order, a.created_at
      `, [purchaseOrderId]);

      // Get purchase order items
      const itemsResult = await db.query(`
        SELECT 
          poi.*,
          p.name as product_name,
          p.sku as product_sku
        FROM purchase_order_items poi
        LEFT JOIN products p ON poi.product_id = p.id
        WHERE poi.purchase_order_id = $1
        ORDER BY poi.line_number
      `, [purchaseOrderId]);

      // Get audit trail
      const auditResult = await db.query(`
        SELECT 
          at.*,
          u.name as user_name
        FROM audit_trail at
        LEFT JOIN users u ON at.user_id = u.id
        WHERE at.purchase_order_id = $1
        ORDER BY at.created_at DESC
        LIMIT 10
      `, [purchaseOrderId]);

      // Get notifications
      const notificationsResult = await db.query(`
        SELECT *
        FROM notifications
        WHERE reference_id = $1 AND reference_type = 'purchase_order'
        ORDER BY created_at DESC
        LIMIT 5
      `, [purchaseOrderId]);

      const response = {
        success: true,
        data: {
          purchaseOrder: {
            id: purchaseOrder.id,
            poNumber: purchaseOrder.po_number,
            status: purchaseOrder.status,
            totalAmount: parseFloat(purchaseOrder.total_amount),
            currency: purchaseOrder.currency,
            requiredDate: purchaseOrder.required_date,
            createdAt: purchaseOrder.created_at,
            vendor: {
              id: purchaseOrder.vendor_id,
              name: purchaseOrder.vendor_name,
              status: purchaseOrder.vendor_status
            },
            requester: {
              id: purchaseOrder.requested_by,
              name: purchaseOrder.requester_name,
              email: purchaseOrder.requester_email
            }
          },
          approvalWorkflow: {
            id: purchaseOrder.workflow_id,
            currentStage: purchaseOrder.current_stage,
            status: purchaseOrder.approval_status,
            createdAt: purchaseOrder.workflow_created_at
          },
          approvals: approvalsResult.rows.map(approval => ({
            id: approval.id,
            stage: approval.stage_order,
            status: approval.status,
            approver: {
              id: approval.approved_by,
              name: approval.approver_name,
              email: approval.approver_email
            },
            approvedAt: approval.approved_at,
            comments: approval.comments,
            digitalSignature: approval.signature_hash ? {
              hash: approval.signature_hash,
              algorithm: approval.signature_algorithm,
              signedAt: approval.signed_at
            } : null
          })),
          items: itemsResult.rows.map(item => ({
            lineNumber: item.line_number,
            product: {
              id: item.product_id,
              name: item.product_name,
              sku: item.product_sku
            },
            quantityOrdered: item.quantity_ordered,
            unitPrice: parseFloat(item.unit_price),
            discountPercent: item.discount_percent,
            lineTotal: parseFloat(item.line_total)
          })),
          auditTrail: auditResult.rows.map(audit => ({
            id: audit.id,
            action: audit.action,
            user: {
              id: audit.user_id,
              name: audit.user_name
            },
            timestamp: audit.created_at,
            details: audit.details
          })),
          recentNotifications: notificationsResult.rows.map(notification => ({
            id: notification.id,
            type: notification.notification_type,
            message: notification.message,
            status: notification.status,
            createdAt: notification.created_at
          }))
        }
      };

      logger.info('Purchase order status retrieved', {
        userId,
        purchaseOrderId,
        currentStatus: purchaseOrder.status,
        approvalStage: purchaseOrder.current_stage
      });

      res.json(response);

    } catch (error) {
      logger.error('Failed to retrieve purchase order status', {
        error: error.message,
        purchaseOrderId: req.params.id,
        userId: req.user?.id
      });

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve purchase order status',
        details: {
          message: error.message,
          timestamp: new Date().toISOString()
        }
      });
    }
  }
);

/**
 * @route POST /api/procurement/purchase-orders/:id/approve
 * @description Process approval for a purchase order stage
 * @access Private - requires 'procurement:approve' permission
 */
router.post('/:id/approve',
  authenticateToken,
  requirePermission('procurement:approve'),
  async (req, res) => {
    const client = await db.connect();
    
    try {
      await client.query('BEGIN');
      
      const { id: purchaseOrderId } = req.params;
      const { 
        action, // 'approve' or 'reject'
        comments,
        digitalSignature,
        delegateTo // optional: delegate to another user
      } = req.body;
      
      const userId = req.user.id;
      const userEmail = req.user.email;

      logger.info('Processing purchase order approval', {
        userId,
        purchaseOrderId,
        action,
        hasDelegation: !!delegateTo
      });

      // Validate approval action
      if (!['approve', 'reject'].includes(action)) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          error: 'Invalid approval action. Must be "approve" or "reject".'
        });
      }

      // Process the approval using the dual approval service
      const approvalResult = await processPurchaseOrderApproval(
        client,
        purchaseOrderId,
        userId,
        action,
        {
          comments,
          digitalSignature,
          delegateTo
        }
      );

      if (!approvalResult.success) {
        await client.query('ROLLBACK');
        return res.status(400).json(approvalResult);
      }

      await client.query('COMMIT');

      logger.info('Purchase order approval processed successfully', {
        userId,
        purchaseOrderId,
        action,
        newStatus: approvalResult.data.newStatus,
        nextStage: approvalResult.data.nextStage
      });

      res.json(approvalResult);

    } catch (error) {
      await client.query('ROLLBACK');
      
      logger.error('Purchase order approval processing failed', {
        error: error.message,
        stack: error.stack,
        userId: req.user?.id,
        purchaseOrderId: req.params.id
      });

      res.status(500).json({
        success: false,
        error: 'Failed to process approval',
        details: {
          message: error.message,
          timestamp: new Date().toISOString()
        }
      });
    } finally {
      client.release();
    }
  }
);

/**
 * @route GET /api/procurement/purchase-orders/pending-approvals
 * @description Get purchase orders pending approval for the current user
 * @access Private - requires 'procurement:approve' permission
 */
router.get('/pending-approvals',
  authenticateToken,
  requirePermission('procurement:approve'),
  async (req, res) => {
    try {
      const userId = req.user.id;
      const { page = 1, limit = 10, department, priority } = req.query;
      
      const offset = (page - 1) * limit;
      
      let whereClause = 'WHERE a.status = $1 AND a.approved_by = $2';
      let queryParams = ['pending', userId];
      
      if (department) {
        whereClause += ` AND po.department = $${queryParams.length + 1}`;
        queryParams.push(department);
      }
      
      if (priority) {
        whereClause += ` AND aw.priority = $${queryParams.length + 1}`;
        queryParams.push(priority);
      }

      const pendingApprovalsResult = await db.query(`
        SELECT 
          po.id,
          po.po_number,
          po.status,
          po.total_amount,
          po.currency,
          po.required_date,
          po.created_at,
          po.department,
          v.name as vendor_name,
          u.name as requester_name,
          a.stage_order,
          a.approval_method,
          a.due_date as approval_due_date,
          aw.priority,
          aw.estimated_completion_time,
          COUNT(*) OVER() as total_count
        FROM approvals a
        JOIN purchase_orders po ON a.purchase_order_id = po.id
        JOIN approval_workflows aw ON po.id = aw.purchase_order_id
        LEFT JOIN vendors v ON po.vendor_id = v.id
        LEFT JOIN users u ON po.requested_by = u.id
        ${whereClause}
        ORDER BY 
          CASE 
            WHEN aw.priority = 'urgent' THEN 1
            WHEN aw.priority = 'high' THEN 2
            WHEN aw.priority = 'medium' THEN 3
            ELSE 4
          END,
          a.due_date ASC,
          po.created_at ASC
        LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}
      `, [...queryParams, limit, offset]);

      const totalCount = pendingApprovalsResult.rows[0]?.total_count || 0;
      const totalPages = Math.ceil(totalCount / limit);

      const response = {
        success: true,
        data: {
          pendingApprovals: pendingApprovalsResult.rows.map(row => ({
            purchaseOrder: {
              id: row.id,
              poNumber: row.po_number,
              status: row.status,
              totalAmount: parseFloat(row.total_amount),
              currency: row.currency,
              requiredDate: row.required_date,
              createdAt: row.created_at,
              department: row.department,
              vendor: {
                name: row.vendor_name
              },
              requester: {
                name: row.requester_name
              }
            },
            approval: {
              stage: row.stage_order,
              method: row.approval_method,
              dueDate: row.approval_due_date,
              priority: row.priority,
              estimatedTime: row.estimated_completion_time
            }
          })),
          pagination: {
            currentPage: parseInt(page),
            totalPages,
            totalCount: parseInt(totalCount),
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1
          }
        }
      };

      logger.info('Pending approvals retrieved', {
        userId,
        count: pendingApprovalsResult.rows.length,
        page,
        totalCount
      });

      res.json(response);

    } catch (error) {
      logger.error('Failed to retrieve pending approvals', {
        error: error.message,
        userId: req.user?.id
      });

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve pending approvals',
        details: {
          message: error.message,
          timestamp: new Date().toISOString()
        }
      });
    }
  }
);

// Helper functions

async function createPurchaseOrderRecord(client, orderData, userId, validationResult) {
  const poNumber = await generatePONumber(client);
  const totalAmount = calculateTotalAmount(orderData.items);
  
  const result = await client.query(`
    INSERT INTO purchase_orders (
      po_number, vendor_id, requested_by, department, total_amount, 
      currency, required_date, priority, status, shipping_address,
      billing_address, special_instructions, created_at, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW()
    ) RETURNING id
  `, [
    poNumber,
    orderData.vendorId,
    userId,
    orderData.department,
    totalAmount,
    orderData.currency || 'USD',
    orderData.requiredDate,
    orderData.priority || 'medium',
    'PENDING_APPROVAL',
    JSON.stringify(orderData.shippingAddress),
    JSON.stringify(orderData.billingAddress),
    orderData.specialInstructions
  ]);

  return result.rows[0].id;
}

async function createPurchaseOrderItems(client, purchaseOrderId, items) {
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const lineTotal = calculateLineTotal(item.quantityOrdered, item.unitPrice, item.discountPercent || 0);
    
    await client.query(`
      INSERT INTO purchase_order_items (
        purchase_order_id, line_number, product_id, quantity_ordered,
        unit_price, discount_percent, line_total, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
    `, [
      purchaseOrderId,
      i + 1,
      item.productId,
      item.quantityOrdered,
      item.unitPrice,
      item.discountPercent || 0,
      lineTotal
    ]);
  }
}

async function determineApprovalWorkflow(client, purchaseOrderId, orderData, userId, validationMetadata) {
  // Simplified approval workflow determination
  const totalAmount = calculateTotalAmount(orderData.items);
  const approvers = [];
  
  // Primary approver (department manager)
  approvers.push({
    stage: 1,
    userId: await getDepartmentManager(client, orderData.department),
    name: 'Department Manager',
    role: 'department_manager',
    approvalMethod: 'digital_signature'
  });

  // Secondary approver for high-value orders
  if (totalAmount >= 10000) {
    approvers.push({
      stage: 2,
      userId: await getFinanceManager(client),
      name: 'Finance Manager', 
      role: 'finance_manager',
      approvalMethod: 'digital_signature'
    });
  }

  // Create workflow record
  const workflowResult = await client.query(`
    INSERT INTO approval_workflows (
      purchase_order_id, current_stage, status, priority, 
      estimated_completion_time, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW()) RETURNING id
  `, [
    purchaseOrderId,
    1,
    'in_progress',
    orderData.priority || 'medium',
    new Date(Date.now() + (24 * 60 * 60 * 1000)) // 24 hours from now
  ]);

  return {
    workflowId: workflowResult.rows[0].id,
    currentStage: 1,
    approvers,
    estimatedApprovalTime: '24 hours'
  };
}

async function initializeApprovalProcess(client, purchaseOrderId, approvalWorkflow) {
  // Create approval records for each stage
  for (const approver of approvalWorkflow.approvers) {
    await client.query(`
      INSERT INTO approvals (
        purchase_order_id, stage_order, approved_by, status,
        approval_method, due_date, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
    `, [
      purchaseOrderId,
      approver.stage,
      approver.userId,
      approver.stage === 1 ? 'pending' : 'waiting',
      approver.approvalMethod,
      new Date(Date.now() + (24 * 60 * 60 * 1000)) // 24 hours from now
    ]);
  }
}

// Utility functions
function calculateTotalAmount(items) {
  return items.reduce((total, item) => {
    const lineTotal = calculateLineTotal(item.quantityOrdered, item.unitPrice, item.discountPercent || 0);
    return total + lineTotal;
  }, 0);
}

function calculateLineTotal(quantity, unitPrice, discountPercent) {
  const subtotal = quantity * unitPrice;
  const discount = (subtotal * discountPercent) / 100;
  return Math.round((subtotal - discount) * 100) / 100;
}

async function generatePONumber(client) {
  const year = new Date().getFullYear();
  const result = await client.query(
    'SELECT MAX(CAST(SUBSTRING(po_number FROM 6) AS INTEGER)) as max_num FROM purchase_orders WHERE po_number LIKE $1',
    [`PO${year}%`]
  );
  
  const nextNum = (result.rows[0].max_num || 0) + 1;
  return `PO${year}${nextNum.toString().padStart(6, '0')}`;
}

// Mock functions for simplified implementation
async function getDepartmentManager(client, department) {
  // In a real implementation, this would query the org chart
  return 'dept-manager-user-id';
}

async function getFinanceManager(client) {
  // In a real implementation, this would query for the finance manager
  return 'finance-manager-user-id';
}

async function sendInitialNotifications(purchaseOrderId, orderData, userId, approvalWorkflow) {
  // Implementation would send notifications to approvers
  logger.info('Sending initial notifications', { purchaseOrderId, approverCount: approvalWorkflow.approvers.length });
}

async function createAuditTrail(client, purchaseOrderId, action, userId, details) {
  await client.query(`
    INSERT INTO audit_trail (
      purchase_order_id, action, user_id, details, created_at
    ) VALUES ($1, $2, $3, $4, NOW())
  `, [purchaseOrderId, action, userId, JSON.stringify(details)]);
}

async function triggerPostCreationProcesses(purchaseOrderId, orderData, approvalWorkflow) {
  // Implementation would trigger background processes like:
  // - Budget reservation
  // - Inventory allocation  
  // - Vendor notification
  // - Integration with external systems
  logger.info('Triggering post-creation processes', { purchaseOrderId });
}

async function processPurchaseOrderApproval(client, purchaseOrderId, userId, action, options) {
  // This would integrate with the dual approval service
  // Simplified implementation here
  return {
    success: true,
    data: {
      approvalId: 'approval-id',
      newStatus: action === 'approve' ? 'APPROVED' : 'REJECTED',
      nextStage: action === 'approve' ? 2 : null
    }
  };
}

function generateNextSteps(approvalWorkflow) {
  return [
    'Purchase order has been created and is pending approval',
    `Primary approver (${approvalWorkflow.approvers[0]?.name}) will be notified`,
    'Digital signature will be required for approval',
    'Approval process typically takes 24-48 hours'
  ];
}

export default router;
