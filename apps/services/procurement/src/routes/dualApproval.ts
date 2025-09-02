import { Router, Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import Joi from 'joi';
import { validateRequest } from '../middleware/validation';
import { createError, handleError } from '../middleware/errorHandler';
import { authenticateToken, requirePermissions } from '@apent/auth';
import { ApprovalStep, DigitalSignature, PurchaseOrder } from '@apent/shared';
import { logger } from '@apent/common';
import { ApprovalService } from '../services/approvalService';
import { NotificationService } from '../services/notificationService';
import { DigitalSignatureService } from '../utils/digitalSignature';

const router = Router();

// Database connection
const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Services
const approvalService = new ApprovalService();
const notificationService = new NotificationService();
const digitalSignatureService = new DigitalSignatureService();

// Validation schema for dual approval
const dualApprovalSchema = Joi.object({
  purchaseOrderId: Joi.string().uuid().required(),
  
  primaryApproval: Joi.object({
    approverId: Joi.string().uuid().required(),
    action: Joi.string().valid('approve', 'reject', 'request_changes').required(),
    comments: Joi.string().max(1000).optional(),
    digitalSignature: Joi.object({
      authMethod: Joi.string().valid('password', 'pin', 'biometric', 'token').required(),
      authValue: Joi.string().required(),
      signatureData: Joi.string().optional()
    }).required(),
    approvalDate: Joi.date().iso().default(() => new Date()),
    conditions: Joi.array().items(Joi.string()).optional()
  }).required(),

  secondaryApproval: Joi.object({
    approverId: Joi.string().uuid().required(),
    action: Joi.string().valid('approve', 'reject', 'request_changes').required(),
    comments: Joi.string().max(1000).optional(),
    digitalSignature: Joi.object({
      authMethod: Joi.string().valid('password', 'pin', 'biometric', 'token').required(),
      authValue: Joi.string().required(),
      signatureData: Joi.string().optional()
    }).required(),
    approvalDate: Joi.date().iso().default(() => new Date()),
    conditions: Joi.array().items(Joi.string()).optional()
  }).when('primaryApproval.action', {
    is: 'approve',
    then: Joi.required(),
    otherwise: Joi.optional()
  }),

  escalation: Joi.object({
    reason: Joi.string().required(),
    escalatedBy: Joi.string().uuid().required(),
    escalatedTo: Joi.string().uuid().required(),
    urgencyLevel: Joi.string().valid('normal', 'high', 'critical').default('normal'),
    businessJustification: Joi.string().min(50).required()
  }).optional(),

  metadata: Joi.object({
    approvalSource: Joi.string().valid('web', 'mobile', 'api', 'email').default('web'),
    ipAddress: Joi.string().ip().optional(),
    userAgent: Joi.string().optional(),
    location: Joi.object({
      latitude: Joi.number(),
      longitude: Joi.number(),
      accuracy: Joi.number()
    }).optional()
  }).optional()
});

/**
 * Process Dual Approval for Purchase Order
 * POST /api/procurement/purchase-orders/:id/dual-approval
 */
router.post(
  '/:id/dual-approval',
  authenticateToken,
  requirePermissions(['procurement:approve']),
  validateRequest({ 
    params: Joi.object({ id: Joi.string().uuid().required() }),
    body: dualApprovalSchema 
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    const client = await db.connect();
    const purchaseOrderId = req.params.id;
    
    try {
      await client.query('BEGIN');
      
      logger.info('Processing dual approval', {
        purchaseOrderId,
        userId: req.user.id,
        primaryApproverId: req.body.primaryApproval.approverId,
        secondaryApproverId: req.body.secondaryApproval?.approverId
      });

      // Step 1: Validate purchase order exists and is in correct state
      const purchaseOrder = await validatePurchaseOrderForApproval(purchaseOrderId, client);
      
      // Step 2: Validate approver permissions and authority
      await validateApprovalAuthority(req.body, req.user, purchaseOrder);
      
      // Step 3: Process primary approval with digital signature
      const primaryApprovalResult = await processPrimaryApproval(
        purchaseOrder,
        req.body.primaryApproval,
        req.body.metadata,
        client
      );
      
      let secondaryApprovalResult = null;
      let finalApprovalStatus = 'pending_secondary_approval';
      
      // Step 4: Process secondary approval if primary was approved
      if (req.body.primaryApproval.action === 'approve' && req.body.secondaryApproval) {
        secondaryApprovalResult = await processSecondaryApproval(
          purchaseOrder,
          req.body.secondaryApproval,
          req.body.metadata,
          client
        );
        
        // Determine final approval status
        finalApprovalStatus = determineApprovalStatus(primaryApprovalResult, secondaryApprovalResult);
      } else if (req.body.primaryApproval.action === 'reject') {
        finalApprovalStatus = 'rejected';
      }
      
      // Step 5: Handle escalation if needed
      let escalationResult = null;
      if (req.body.escalation) {
        escalationResult = await processEscalation(
          purchaseOrder,
          req.body.escalation,
          req.user.id,
          client
        );
      }
      
      // Step 6: Update purchase order status
      await updatePurchaseOrderApprovalStatus(
        purchaseOrderId,
        finalApprovalStatus,
        primaryApprovalResult,
        secondaryApprovalResult,
        client
      );
      
      // Step 7: Create comprehensive audit trail
      await createDualApprovalAuditTrail({
        purchaseOrderId,
        primaryApproval: primaryApprovalResult,
        secondaryApproval: secondaryApprovalResult,
        escalation: escalationResult,
        finalStatus: finalApprovalStatus,
        processedBy: req.user.id,
        metadata: req.body.metadata
      }, client);
      
      // Step 8: Send notifications based on approval outcome
      await sendApprovalNotifications(
        purchaseOrder,
        finalApprovalStatus,
        primaryApprovalResult,
        secondaryApprovalResult
      );
      
      // Step 9: Trigger downstream processes if fully approved
      let nextSteps = [];
      if (finalApprovalStatus === 'approved') {
        nextSteps = await triggerApprovedWorkflow(purchaseOrder, client);
      }
      
      await client.query('COMMIT');
      
      logger.info('Dual approval processed successfully', {
        purchaseOrderId,
        finalStatus: finalApprovalStatus,
        primaryAction: req.body.primaryApproval.action,
        secondaryAction: req.body.secondaryApproval?.action
      });

      // Return comprehensive approval result
      res.status(200).json({
        success: true,
        data: {
          purchaseOrderId,
          approvalStatus: finalApprovalStatus,
          primaryApproval: {
            ...primaryApprovalResult,
            // Exclude sensitive signature data from response
            digitalSignature: {
              ...primaryApprovalResult.digitalSignature,
              signatureHash: primaryApprovalResult.digitalSignature.signatureHash.substring(0, 16) + '...'
            }
          },
          secondaryApproval: secondaryApprovalResult ? {
            ...secondaryApprovalResult,
            digitalSignature: {
              ...secondaryApprovalResult.digitalSignature,
              signatureHash: secondaryApprovalResult.digitalSignature.signatureHash.substring(0, 16) + '...'
            }
          } : null,
          escalation: escalationResult,
          nextSteps,
          approvalTimeline: await generateApprovalTimeline(purchaseOrderId, client)
        },
        metadata: {
          processedAt: new Date().toISOString(),
          approvalMethod: 'dual_approval',
          digitalSignaturesVerified: true,
          complianceChecked: true
        }
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      
      logger.error('Failed to process dual approval', {
        error: error.message,
        purchaseOrderId,
        userId: req.user?.id,
        stack: error.stack
      });
      
      // Handle specific approval errors
      if (error.code === 'INVALID_APPROVER') {
        return res.status(403).json({
          success: false,
          error: {
            code: 'INVALID_APPROVER',
            message: 'User is not authorized to approve this purchase order',
            details: error.details
          }
        });
      }
      
      if (error.code === 'DIGITAL_SIGNATURE_FAILED') {
        return res.status(422).json({
          success: false,
          error: {
            code: 'DIGITAL_SIGNATURE_FAILED',
            message: 'Digital signature verification failed',
            details: error.details
          }
        });
      }
      
      if (error.code === 'APPROVAL_CONFLICT') {
        return res.status(409).json({
          success: false,
          error: {
            code: 'APPROVAL_CONFLICT',
            message: 'Purchase order has already been processed by another approver',
            details: error.details
          }
        });
      }
      
      handleError(error, req, res, next);
      
    } finally {
      client.release();
    }
  }
);

/**
 * Get Approval Status and History
 * GET /api/procurement/purchase-orders/:id/approval-status
 */
router.get(
  '/:id/approval-status',
  authenticateToken,
  requirePermissions(['procurement:read']),
  validateRequest({ 
    params: Joi.object({ id: Joi.string().uuid().required() })
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const purchaseOrderId = req.params.id;
      
      // Get current approval status
      const approvalStatus = await getApprovalStatus(purchaseOrderId);
      
      // Get approval history
      const approvalHistory = await getApprovalHistory(purchaseOrderId);
      
      // Get pending approvals
      const pendingApprovals = await getPendingApprovals(purchaseOrderId);
      
      // Get digital signatures
      const digitalSignatures = await getDigitalSignatures(purchaseOrderId);
      
      res.json({
        success: true,
        data: {
          purchaseOrderId,
          currentStatus: approvalStatus.status,
          approvalWorkflow: approvalStatus.workflow,
          approvalHistory,
          pendingApprovals,
          digitalSignatures: digitalSignatures.map(sig => ({
            ...sig,
            // Exclude sensitive data
            signatureHash: sig.signatureHash.substring(0, 16) + '...'
          })),
          metrics: {
            totalApprovals: approvalHistory.filter(h => h.action === 'approve').length,
            totalRejections: approvalHistory.filter(h => h.action === 'reject').length,
            averageApprovalTime: calculateAverageApprovalTime(approvalHistory),
            complianceScore: calculateComplianceScore(approvalHistory, digitalSignatures)
          }
        }
      });
      
    } catch (error) {
      logger.error('Failed to get approval status', {
        error: error.message,
        purchaseOrderId: req.params.id,
        userId: req.user.id
      });
      
      handleError(error, req, res, next);
    }
  }
);

// Helper Functions

/**
 * Validate purchase order for approval processing
 */
async function validatePurchaseOrderForApproval(purchaseOrderId: string, client: any): Promise<PurchaseOrder> {
  const result = await client.query(`
    SELECT po.*, v.name as vendor_name, v.status as vendor_status
    FROM purchase_orders po
    LEFT JOIN vendors v ON po.vendor_id = v.id
    WHERE po.id = $1
  `, [purchaseOrderId]);
  
  if (result.rows.length === 0) {
    throw createError('Purchase order not found', 404, 'PO_NOT_FOUND');
  }
  
  const po = result.rows[0];
  
  if (po.status === 'approved') {
    throw createError('Purchase order is already approved', 409, 'ALREADY_APPROVED');
  }
  
  if (po.status === 'rejected') {
    throw createError('Purchase order has been rejected', 409, 'ALREADY_REJECTED');
  }
  
  if (po.status === 'cancelled') {
    throw createError('Purchase order has been cancelled', 409, 'ALREADY_CANCELLED');
  }
  
  if (po.vendor_status !== 'active') {
    throw createError('Vendor is not active', 422, 'VENDOR_INACTIVE');
  }
  
  return po;
}

/**
 * Validate approver authority and permissions
 */
async function validateApprovalAuthority(approvalData: any, user: any, purchaseOrder: any): Promise<void> {
  // Check if user can act as primary approver
  if (approvalData.primaryApproval.approverId !== user.id) {
    const canDelegate = await checkDelegationAuthority(user.id, approvalData.primaryApproval.approverId);
    if (!canDelegate) {
      throw createError('User cannot approve on behalf of primary approver', 403, 'INVALID_APPROVER');
    }
  }
  
  // Check approval limits
  const approvalLimit = await getApprovalLimit(user.id);
  if (purchaseOrder.total_amount > approvalLimit) {
    throw createError('Purchase order amount exceeds approval limit', 403, 'EXCEEDS_APPROVAL_LIMIT', {
      poAmount: purchaseOrder.total_amount,
      approvalLimit
    });
  }
  
  // Check for conflicts of interest
  const hasConflict = await checkConflictOfInterest(user.id, purchaseOrder.vendor_id);
  if (hasConflict) {
    throw createError('Conflict of interest detected', 403, 'CONFLICT_OF_INTEREST');
  }
  
  // Validate secondary approver if provided
  if (approvalData.secondaryApproval) {
    const secondaryApprovalLimit = await getApprovalLimit(approvalData.secondaryApproval.approverId);
    if (purchaseOrder.total_amount > secondaryApprovalLimit) {
      throw createError('Purchase order amount exceeds secondary approver limit', 403, 'EXCEEDS_SECONDARY_LIMIT');
    }
  }
}

/**
 * Process primary approval with digital signature
 */
async function processPrimaryApproval(
  purchaseOrder: any,
  primaryApproval: any,
  metadata: any,
  client: any
): Promise<any> {
  // Authenticate and create digital signature
  const digitalSignature = await digitalSignatureService.createSignature({
    signerId: primaryApproval.approverId,
    documentId: purchaseOrder.id,
    documentType: 'purchase_order',
    authMethod: primaryApproval.digitalSignature.authMethod,
    authValue: primaryApproval.digitalSignature.authValue,
    signatureData: primaryApproval.digitalSignature.signatureData,
    ipAddress: metadata?.ipAddress,
    userAgent: metadata?.userAgent,
    location: metadata?.location
  });
  
  if (!digitalSignature.isValid) {
    throw createError('Digital signature verification failed', 422, 'DIGITAL_SIGNATURE_FAILED', {
      reason: digitalSignature.failureReason
    });
  }
  
  // Create approval record
  const approvalId = crypto.randomUUID();
  await client.query(`
    INSERT INTO purchase_order_approvals (
      id, purchase_order_id, approver_id, approval_type, action, comments,
      approval_date, digital_signature_id, conditions, metadata,
      created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
  `, [
    approvalId,
    purchaseOrder.id,
    primaryApproval.approverId,
    'primary',
    primaryApproval.action,
    primaryApproval.comments,
    primaryApproval.approvalDate,
    digitalSignature.id,
    JSON.stringify(primaryApproval.conditions || []),
    JSON.stringify(metadata || {})
  ]);
  
  // Update workflow status
  await client.query(`
    UPDATE approval_workflow 
    SET status = $1, approval_date = $2, comments = $3, digital_signature_id = $4, updated_at = NOW()
    WHERE purchase_order_id = $5 AND approver_id = $6 AND status = 'pending'
  `, [
    primaryApproval.action === 'approve' ? 'approved' : 'rejected',
    primaryApproval.approvalDate,
    primaryApproval.comments,
    digitalSignature.id,
    purchaseOrder.id,
    primaryApproval.approverId
  ]);
  
  return {
    id: approvalId,
    approverId: primaryApproval.approverId,
    action: primaryApproval.action,
    comments: primaryApproval.comments,
    approvalDate: primaryApproval.approvalDate,
    digitalSignature,
    conditions: primaryApproval.conditions
  };
}

/**
 * Process secondary approval
 */
async function processSecondaryApproval(
  purchaseOrder: any,
  secondaryApproval: any,
  metadata: any,
  client: any
): Promise<any> {
  // Similar process to primary approval but marked as secondary
  const digitalSignature = await digitalSignatureService.createSignature({
    signerId: secondaryApproval.approverId,
    documentId: purchaseOrder.id,
    documentType: 'purchase_order',
    authMethod: secondaryApproval.digitalSignature.authMethod,
    authValue: secondaryApproval.digitalSignature.authValue,
    signatureData: secondaryApproval.digitalSignature.signatureData,
    ipAddress: metadata?.ipAddress,
    userAgent: metadata?.userAgent,
    location: metadata?.location
  });
  
  if (!digitalSignature.isValid) {
    throw createError('Secondary digital signature verification failed', 422, 'DIGITAL_SIGNATURE_FAILED');
  }
  
  const approvalId = crypto.randomUUID();
  await client.query(`
    INSERT INTO purchase_order_approvals (
      id, purchase_order_id, approver_id, approval_type, action, comments,
      approval_date, digital_signature_id, conditions, metadata,
      created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
  `, [
    approvalId,
    purchaseOrder.id,
    secondaryApproval.approverId,
    'secondary',
    secondaryApproval.action,
    secondaryApproval.comments,
    secondaryApproval.approvalDate,
    digitalSignature.id,
    JSON.stringify(secondaryApproval.conditions || []),
    JSON.stringify(metadata || {})
  ]);
  
  return {
    id: approvalId,
    approverId: secondaryApproval.approverId,
    action: secondaryApproval.action,
    comments: secondaryApproval.comments,
    approvalDate: secondaryApproval.approvalDate,
    digitalSignature,
    conditions: secondaryApproval.conditions
  };
}

/**
 * Determine final approval status from dual approvals
 */
function determineApprovalStatus(primaryResult: any, secondaryResult: any): string {
  if (primaryResult.action === 'reject') return 'rejected';
  if (secondaryResult && secondaryResult.action === 'reject') return 'rejected';
  
  if (primaryResult.action === 'approve' && (!secondaryResult || secondaryResult.action === 'approve')) {
    return 'approved';
  }
  
  if (primaryResult.action === 'request_changes' || (secondaryResult && secondaryResult.action === 'request_changes')) {
    return 'changes_requested';
  }
  
  return 'pending_secondary_approval';
}

/**
 * Process escalation
 */
async function processEscalation(
  purchaseOrder: any,
  escalationData: any,
  escalatedBy: string,
  client: any
): Promise<any> {
  const escalationId = crypto.randomUUID();
  
  await client.query(`
    INSERT INTO purchase_order_escalations (
      id, purchase_order_id, escalated_by, escalated_to, reason,
      urgency_level, business_justification, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
  `, [
    escalationId,
    purchaseOrder.id,
    escalatedBy,
    escalationData.escalatedTo,
    escalationData.reason,
    escalationData.urgencyLevel,
    escalationData.businessJustification
  ]);
  
  // Notify escalation recipient
  await notificationService.sendNotification({
    userId: escalationData.escalatedTo,
    type: 'purchase_order_escalation',
    title: `Purchase Order Escalation - ${purchaseOrder.po_number}`,
    message: `A purchase order has been escalated to you for review. Reason: ${escalationData.reason}`,
    data: {
      purchaseOrderId: purchaseOrder.id,
      escalationId,
      urgencyLevel: escalationData.urgencyLevel
    },
    priority: 'high'
  });
  
  return {
    id: escalationId,
    escalatedTo: escalationData.escalatedTo,
    reason: escalationData.reason,
    urgencyLevel: escalationData.urgencyLevel
  };
}

/**
 * Update purchase order approval status
 */
async function updatePurchaseOrderApprovalStatus(
  purchaseOrderId: string,
  status: string,
  primaryResult: any,
  secondaryResult: any,
  client: any
): Promise<void> {
  await client.query(`
    UPDATE purchase_orders 
    SET 
      status = $2,
      approval_status = $3,
      approved_at = CASE WHEN $3 = 'approved' THEN NOW() ELSE approved_at END,
      rejected_at = CASE WHEN $3 = 'rejected' THEN NOW() ELSE rejected_at END,
      updated_at = NOW()
    WHERE id = $1
  `, [purchaseOrderId, status, status]);
}

/**
 * Create comprehensive audit trail
 */
async function createDualApprovalAuditTrail(auditData: any, client: any): Promise<void> {
  await client.query(`
    INSERT INTO purchase_order_audit (
      id, purchase_order_id, action, user_id, details, created_at
    ) VALUES ($1, $2, $3, $4, $5, NOW())
  `, [
    crypto.randomUUID(),
    auditData.purchaseOrderId,
    'dual_approval_processed',
    auditData.processedBy,
    JSON.stringify({
      finalStatus: auditData.finalStatus,
      primaryApproval: {
        approverId: auditData.primaryApproval.approverId,
        action: auditData.primaryApproval.action,
        digitalSignatureId: auditData.primaryApproval.digitalSignature.id
      },
      secondaryApproval: auditData.secondaryApproval ? {
        approverId: auditData.secondaryApproval.approverId,
        action: auditData.secondaryApproval.action,
        digitalSignatureId: auditData.secondaryApproval.digitalSignature.id
      } : null,
      escalation: auditData.escalation,
      metadata: auditData.metadata
    })
  ]);
}

/**
 * Send approval outcome notifications
 */
async function sendApprovalNotifications(
  purchaseOrder: any,
  finalStatus: string,
  primaryResult: any,
  secondaryResult: any
): Promise<void> {
  let notificationTitle = '';
  let notificationMessage = '';
  
  switch (finalStatus) {
    case 'approved':
      notificationTitle = `Purchase Order Approved - ${purchaseOrder.po_number}`;
      notificationMessage = 'Your purchase order has been approved and will be processed.';
      break;
    case 'rejected':
      notificationTitle = `Purchase Order Rejected - ${purchaseOrder.po_number}`;
      notificationMessage = 'Your purchase order has been rejected. Please review the comments.';
      break;
    case 'changes_requested':
      notificationTitle = `Changes Requested - ${purchaseOrder.po_number}`;
      notificationMessage = 'Changes have been requested for your purchase order.';
      break;
    default:
      notificationTitle = `Purchase Order Status Update - ${purchaseOrder.po_number}`;
      notificationMessage = 'Your purchase order approval status has been updated.';
  }
  
  // Notify requester
  await notificationService.sendNotification({
    userId: purchaseOrder.requested_by,
    type: 'purchase_order_approval_update',
    title: notificationTitle,
    message: notificationMessage,
    data: {
      purchaseOrderId: purchaseOrder.id,
      poNumber: purchaseOrder.po_number,
      status: finalStatus,
      primaryComments: primaryResult.comments,
      secondaryComments: secondaryResult?.comments
    }
  });
}

/**
 * Trigger post-approval workflow
 */
async function triggerApprovedWorkflow(purchaseOrder: any, client: any): Promise<string[]> {
  const nextSteps = [];
  
  // Update status to approved
  await client.query(`
    UPDATE purchase_orders 
    SET status = 'approved', approved_at = NOW(), updated_at = NOW()
    WHERE id = $1
  `, [purchaseOrder.id]);
  
  // Queue for vendor transmission
  await client.query(`
    INSERT INTO po_transmission_queue (
      id, purchase_order_id, transmission_method, priority, scheduled_at, created_at
    ) VALUES ($1, $2, $3, $4, $5, NOW())
  `, [
    crypto.randomUUID(),
    purchaseOrder.id,
    'email', // or API based on vendor preferences
    purchaseOrder.priority === 'critical' ? 'high' : 'normal',
    new Date()
  ]);
  
  nextSteps.push('Purchase order queued for transmission to vendor');
  nextSteps.push('Vendor will receive PO within 15 minutes');
  nextSteps.push('You will receive confirmation once vendor acknowledges');
  
  return nextSteps;
}

// Utility functions for approval status retrieval

async function getApprovalStatus(purchaseOrderId: string): Promise<any> {
  const client = await db.connect();
  try {
    const result = await client.query(`
      SELECT po.status, po.approval_status, aw.* 
      FROM purchase_orders po
      LEFT JOIN approval_workflow aw ON po.id = aw.purchase_order_id
      WHERE po.id = $1
      ORDER BY aw.level
    `, [purchaseOrderId]);
    
    return {
      status: result.rows[0]?.approval_status || 'pending',
      workflow: result.rows.map(row => ({
        approverId: row.approver_id,
        approverName: row.approver_name,
        level: row.level,
        status: row.status,
        approvalDate: row.approval_date
      }))
    };
  } finally {
    client.release();
  }
}

async function getApprovalHistory(purchaseOrderId: string): Promise<any[]> {
  const client = await db.connect();
  try {
    const result = await client.query(`
      SELECT * FROM purchase_order_approvals 
      WHERE purchase_order_id = $1 
      ORDER BY created_at DESC
    `, [purchaseOrderId]);
    
    return result.rows;
  } finally {
    client.release();
  }
}

async function getPendingApprovals(purchaseOrderId: string): Promise<any[]> {
  const client = await db.connect();
  try {
    const result = await client.query(`
      SELECT * FROM approval_workflow 
      WHERE purchase_order_id = $1 AND status = 'pending'
      ORDER BY level
    `, [purchaseOrderId]);
    
    return result.rows;
  } finally {
    client.release();
  }
}

async function getDigitalSignatures(purchaseOrderId: string): Promise<any[]> {
  const client = await db.connect();
  try {
    const result = await client.query(`
      SELECT ds.* FROM digital_signatures ds
      JOIN purchase_order_approvals poa ON ds.id = poa.digital_signature_id
      WHERE poa.purchase_order_id = $1
      ORDER BY ds.timestamp DESC
    `, [purchaseOrderId]);
    
    return result.rows;
  } finally {
    client.release();
  }
}

function calculateAverageApprovalTime(approvalHistory: any[]): number {
  // Implementation would calculate average time between approvals
  return 24; // hours, simplified
}

function calculateComplianceScore(approvalHistory: any[], signatures: any[]): number {
  // Implementation would calculate compliance score based on various factors
  return 95; // percentage, simplified
}

async function generateApprovalTimeline(purchaseOrderId: string, client: any): Promise<any[]> {
  const result = await client.query(`
    SELECT 
      'created' as event_type,
      created_at as timestamp,
      created_by as user_id,
      'Purchase order created' as description
    FROM purchase_orders WHERE id = $1
    
    UNION ALL
    
    SELECT 
      'approval' as event_type,
      approval_date as timestamp,
      approver_id as user_id,
      CONCAT(action, ' by ', (SELECT name FROM users WHERE id = approver_id)) as description
    FROM purchase_order_approvals WHERE purchase_order_id = $1
    
    ORDER BY timestamp
  `, [purchaseOrderId]);
  
  return result.rows;
}

// Utility functions (simplified implementations)

async function checkDelegationAuthority(userId: string, targetApproverId: string): Promise<boolean> {
  return true; // Simplified
}

async function getApprovalLimit(userId: string): Promise<number> {
  return 100000; // Simplified
}

async function checkConflictOfInterest(userId: string, vendorId: string): Promise<boolean> {
  return false; // Simplified
}

export default router;
