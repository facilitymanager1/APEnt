import { Request, Response, NextFunction } from 'express';
import axios from 'axios';
import { AuditLogger } from '../services/auditLogger';
import {
  CriticalOperation,
  EntityType,
  AuditAction
} from '../types/auditLog';
import { logger } from '../lib/common';

/**
 * Middleware for automatic audit logging of critical operations
 */
export interface AuditMiddlewareConfig {
  operation: CriticalOperation;
  entityType: EntityType;
  action: AuditAction;
  getEntityId: (req: Request) => string;
  getPreviousState?: (req: Request) => Promise<any>;
  getNewState?: (req: Request, res: Response) => any;
  requireBusinessJustification?: boolean;
  auditServiceUrl?: string;
}

/**
 * Create audit middleware for a specific operation
 */
export function createAuditMiddleware(config: AuditMiddlewareConfig) {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Store original res.json to intercept response
    const originalJson = res.json.bind(res);
    let responseData: any;

    // Override res.json to capture response data
    res.json = function(data: any) {
      responseData = data;
      return originalJson(data);
    };

    // Store original send to handle different response types
    const originalSend = res.send.bind(res);
    res.send = function(data: any) {
      if (!responseData) {
        responseData = data;
      }
      return originalSend(data);
    };

    // Continue with original request processing
    res.on('finish', async () => {
      try {
        // Only audit successful operations (2xx status codes)
        if (res.statusCode >= 200 && res.statusCode < 300) {
          await performAudit(req, res, responseData, config);
        }
      } catch (error: any) {
        logger.error('Failed to create audit entry', {
          error: error.message,
          operation: config.operation,
          entityId: config.getEntityId(req)
        });
      }
    });

    next();
  };
}

/**
 * Perform the actual audit logging
 */
async function performAudit(
  req: Request, 
  res: Response, 
  responseData: any, 
  config: AuditMiddlewareConfig
): Promise<void> {
  const userId = req.header('X-User-Id') || 'system';
  const userRole = req.header('X-User-Role') || 'user';
  const entityId = config.getEntityId(req);

  // Get previous state if function provided
  let previousState = null;
  if (config.getPreviousState) {
    try {
      previousState = await config.getPreviousState(req);
    } catch (error: any) {
      logger.warn('Failed to get previous state for audit', { 
        error: error.message, 
        entityId 
      });
    }
  }

  // Get new state if function provided
  let newState = responseData;
  if (config.getNewState) {
    try {
      newState = config.getNewState(req, res);
    } catch (error: any) {
      logger.warn('Failed to get new state for audit', { 
        error: error.message, 
        entityId 
      });
    }
  }

  // Check for business justification if required
  if (config.requireBusinessJustification && !req.body.businessJustification) {
    logger.warn('Critical operation performed without business justification', {
      operation: config.operation,
      entityId,
      userId
    });
  }

  const baseMetadata = AuditLogger.createMetadataFromRequest(req);
  const metadata = {
    ipAddress: baseMetadata.ipAddress || 'unknown',
    userAgent: baseMetadata.userAgent || 'unknown',
    sessionId: baseMetadata.sessionId || 'unknown',
    requestId: baseMetadata.requestId || 'unknown',
    source: baseMetadata.source || 'unknown',
    businessJustification: req.body.businessJustification || 'Not provided',
    riskScore: AuditLogger.calculateRiskScore(
      config.operation,
      userRole,
      req.body.amount,
      isOffHours(),
      !!req.body.approvedBy
    )
  };

  // Create audit entry
  if (config.auditServiceUrl) {
    // Send to external audit service
    await createRemoteAuditEntry(config.auditServiceUrl, {
      userId,
      userRole,
      operation: config.operation,
      entityType: config.entityType,
      entityId,
      action: config.action,
      previousState,
      newState,
      metadata
    });
  } else {
    // Use local audit logger
    await AuditLogger.logSystemOverride(
      userId,
      userRole,
      config.entityType,
      entityId,
      `${config.operation} operation`,
      previousState,
      newState,
      metadata
    );
  }
}

/**
 * Send audit entry to remote audit service
 */
async function createRemoteAuditEntry(auditServiceUrl: string, auditData: any): Promise<void> {
  try {
    await axios.post(`${auditServiceUrl}/api/audit/entries`, auditData, {
      timeout: 5000,
      headers: {
        'Content-Type': 'application/json'
      }
    });
  } catch (error: any) {
    logger.error('Failed to send audit entry to remote service', {
      error: error.message,
      auditServiceUrl,
      operation: auditData.operation
    });
    
    // Fallback to local logging if remote service fails
    await AuditLogger.logSystemOverride(
      auditData.userId,
      auditData.userRole,
      auditData.entityType,
      auditData.entityId,
      `${auditData.operation} operation (remote audit failed)`,
      auditData.previousState,
      auditData.newState,
      auditData.metadata
    );
  }
}

/**
 * Check if current time is considered off-hours
 */
function isOffHours(): boolean {
  const hour = new Date().getHours();
  return hour < 6 || hour > 22;
}

/**
 * Pre-configured middleware for common operations
 */
export const auditMiddleware = {
  /**
   * Audit incentive operations
   */
  incentive: {
    create: createAuditMiddleware({
      operation: CriticalOperation.INCENTIVE_CREATE,
      entityType: EntityType.INCENTIVE,
      action: AuditAction.CREATE,
      getEntityId: (req) => req.body.incentiveId || `new_${Date.now()}`,
      requireBusinessJustification: true
    }),

    update: createAuditMiddleware({
      operation: CriticalOperation.INCENTIVE_UPDATE,
      entityType: EntityType.INCENTIVE,
      action: AuditAction.UPDATE,
      getEntityId: (req) => req.params.incentiveId || req.body.incentiveId,
      requireBusinessJustification: true
    }),

    approve: createAuditMiddleware({
      operation: CriticalOperation.INCENTIVE_APPROVE,
      entityType: EntityType.INCENTIVE,
      action: AuditAction.APPROVE,
      getEntityId: (req) => req.params.incentiveId || req.body.incentiveId,
      requireBusinessJustification: true
    }),

    delete: createAuditMiddleware({
      operation: CriticalOperation.INCENTIVE_DELETE,
      entityType: EntityType.INCENTIVE,
      action: AuditAction.DELETE,
      getEntityId: (req) => req.params.incentiveId || req.body.incentiveId,
      requireBusinessJustification: true
    })
  },

  /**
   * Audit payment operations
   */
  payment: {
    approve: createAuditMiddleware({
      operation: CriticalOperation.PAYMENT_APPROVE,
      entityType: EntityType.PAYMENT,
      action: AuditAction.APPROVE,
      getEntityId: (req) => req.params.paymentId || req.body.paymentId,
      requireBusinessJustification: true
    }),

    override: createAuditMiddleware({
      operation: CriticalOperation.PAYMENT_OVERRIDE,
      entityType: EntityType.PAYMENT,
      action: AuditAction.OVERRIDE,
      getEntityId: (req) => req.params.paymentId || req.body.paymentId,
      requireBusinessJustification: true
    })
  },

  /**
   * Audit write-off operations
   */
  writeOff: {
    create: createAuditMiddleware({
      operation: CriticalOperation.WRITE_OFF_CREATE,
      entityType: EntityType.WRITE_OFF,
      action: AuditAction.CREATE,
      getEntityId: (req) => req.body.writeOffId || `new_${Date.now()}`,
      requireBusinessJustification: true
    }),

    approve: createAuditMiddleware({
      operation: CriticalOperation.WRITE_OFF_APPROVE,
      entityType: EntityType.WRITE_OFF,
      action: AuditAction.APPROVE,
      getEntityId: (req) => req.params.writeOffId || req.body.writeOffId,
      requireBusinessJustification: true
    })
  },

  /**
   * Audit configuration changes
   */
  config: {
    update: createAuditMiddleware({
      operation: CriticalOperation.CONFIG_CHANGE,
      entityType: EntityType.CONFIGURATION,
      action: AuditAction.UPDATE,
      getEntityId: (req) => req.params.configKey || req.body.key,
      requireBusinessJustification: true
    })
  },

  /**
   * Audit bulk operations
   */
  bulk: {
    operation: createAuditMiddleware({
      operation: CriticalOperation.BULK_OPERATION,
      entityType: EntityType.SYSTEM,
      action: AuditAction.BULK_UPDATE,
      getEntityId: (req) => `bulk_${req.body.operationType}_${Date.now()}`,
      requireBusinessJustification: true
    })
  }
};
