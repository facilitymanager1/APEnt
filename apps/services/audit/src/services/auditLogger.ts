import { auditLog } from './auditLog';
import {
  CriticalOperation,
  EntityType,
  AuditAction,
  AuditMetadata,
  AuditEntry
} from '../types/auditLog';

/**
 * Audit logger utility functions for different critical operations
 */
export class AuditLogger {

  /**
   * Log incentive-related operations
   */
  static async logIncentiveOperation(
    userId: string,
    userRole: string,
    action: 'create' | 'update' | 'delete' | 'approve' | 'reject',
    incentiveId: string,
    previousState: any,
    newState: any,
    metadata: Partial<AuditMetadata> & { ipAddress: string; userAgent: string; sessionId: string; requestId: string }
  ): Promise<AuditEntry> {
    const operationMap = {
      create: CriticalOperation.INCENTIVE_CREATE,
      update: CriticalOperation.INCENTIVE_UPDATE,
      delete: CriticalOperation.INCENTIVE_DELETE,
      approve: CriticalOperation.INCENTIVE_APPROVE,
      reject: CriticalOperation.INCENTIVE_REJECT
    };

    const actionMap = {
      create: AuditAction.CREATE,
      update: AuditAction.UPDATE,
      delete: AuditAction.DELETE,
      approve: AuditAction.APPROVE,
      reject: AuditAction.REJECT
    };

    const fullMetadata: AuditMetadata = {
      source: 'incentive-service',
      ...metadata
    };

    return auditLog.createAuditEntry(
      userId,
      userRole,
      operationMap[action],
      EntityType.INCENTIVE,
      incentiveId,
      actionMap[action],
      previousState,
      newState,
      fullMetadata
    );
  }

  /**
   * Log payment-related operations
   */
  static async logPaymentOperation(
    userId: string,
    userRole: string,
    action: 'approve' | 'reject' | 'override',
    paymentId: string,
    previousState: any,
    newState: any,
    metadata: Partial<AuditMetadata> & { 
      ipAddress: string; 
      userAgent: string; 
      sessionId: string; 
      requestId: string;
      businessJustification?: string;
    }
  ): Promise<AuditEntry> {
    const operationMap = {
      approve: CriticalOperation.PAYMENT_APPROVE,
      reject: CriticalOperation.PAYMENT_REJECT,
      override: CriticalOperation.PAYMENT_OVERRIDE
    };

    const actionMap = {
      approve: AuditAction.APPROVE,
      reject: AuditAction.REJECT,
      override: AuditAction.OVERRIDE
    };

    const fullMetadata: AuditMetadata = {
      source: 'payment-service',
      ...metadata
    };

    return auditLog.createAuditEntry(
      userId,
      userRole,
      operationMap[action],
      EntityType.PAYMENT,
      paymentId,
      actionMap[action],
      previousState,
      newState,
      fullMetadata
    );
  }

  /**
   * Log write-off operations
   */
  static async logWriteOffOperation(
    userId: string,
    userRole: string,
    action: 'create' | 'approve' | 'reject',
    writeOffId: string,
    previousState: any,
    newState: any,
    metadata: Partial<AuditMetadata> & { 
      ipAddress: string; 
      userAgent: string; 
      sessionId: string; 
      requestId: string;
      businessJustification: string;
    }
  ): Promise<AuditEntry> {
    const operationMap = {
      create: CriticalOperation.WRITE_OFF_CREATE,
      approve: CriticalOperation.WRITE_OFF_APPROVE,
      reject: CriticalOperation.WRITE_OFF_REJECT
    };

    const actionMap = {
      create: AuditAction.CREATE,
      approve: AuditAction.APPROVE,
      reject: AuditAction.REJECT
    };

    const fullMetadata: AuditMetadata = {
      source: 'finance-service',
      ...metadata
    };

    return auditLog.createAuditEntry(
      userId,
      userRole,
      operationMap[action],
      EntityType.WRITE_OFF,
      writeOffId,
      actionMap[action],
      previousState,
      newState,
      fullMetadata
    );
  }

  /**
   * Log system overrides
   */
  static async logSystemOverride(
    userId: string,
    userRole: string,
    entityType: EntityType,
    entityId: string,
    overrideReason: string,
    previousState: any,
    newState: any,
    metadata: Partial<AuditMetadata> & { 
      ipAddress: string; 
      userAgent: string; 
      sessionId: string; 
      requestId: string;
      businessJustification: string;
    }
  ): Promise<AuditEntry> {
    const fullMetadata: AuditMetadata = {
      source: 'system',
      reason: overrideReason,
      ...metadata
    };

    return auditLog.createAuditEntry(
      userId,
      userRole,
      CriticalOperation.SYSTEM_OVERRIDE,
      entityType,
      entityId,
      AuditAction.OVERRIDE,
      previousState,
      newState,
      fullMetadata
    );
  }

  /**
   * Log permission changes
   */
  static async logPermissionChange(
    userId: string,
    userRole: string,
    action: 'grant' | 'revoke',
    targetUserId: string,
    permissionDetails: any,
    metadata: Partial<AuditMetadata> & { 
      ipAddress: string; 
      userAgent: string; 
      sessionId: string; 
      requestId: string;
    }
  ): Promise<AuditEntry> {
    const operationMap = {
      grant: CriticalOperation.PERMISSION_GRANT,
      revoke: CriticalOperation.PERMISSION_REVOKE
    };

    const fullMetadata: AuditMetadata = {
      source: 'user-management-service',
      ...metadata
    };

    return auditLog.createAuditEntry(
      userId,
      userRole,
      operationMap[action],
      EntityType.USER,
      targetUserId,
      action === 'grant' ? AuditAction.CREATE : AuditAction.DELETE,
      null,
      permissionDetails,
      fullMetadata
    );
  }

  /**
   * Log configuration changes
   */
  static async logConfigurationChange(
    userId: string,
    userRole: string,
    configKey: string,
    previousValue: any,
    newValue: any,
    metadata: Partial<AuditMetadata> & { 
      ipAddress: string; 
      userAgent: string; 
      sessionId: string; 
      requestId: string;
    }
  ): Promise<AuditEntry> {
    const fullMetadata: AuditMetadata = {
      source: 'configuration-service',
      ...metadata
    };

    return auditLog.createAuditEntry(
      userId,
      userRole,
      CriticalOperation.CONFIG_CHANGE,
      EntityType.CONFIGURATION,
      configKey,
      AuditAction.UPDATE,
      previousValue,
      newValue,
      fullMetadata
    );
  }

  /**
   * Log data export operations
   */
  static async logDataExport(
    userId: string,
    userRole: string,
    exportType: string,
    recordCount: number,
    exportCriteria: any,
    metadata: Partial<AuditMetadata> & { 
      ipAddress: string; 
      userAgent: string; 
      sessionId: string; 
      requestId: string;
    }
  ): Promise<AuditEntry> {
    const fullMetadata: AuditMetadata = {
      source: 'data-export-service',
      ...metadata
    };

    const exportDetails = {
      exportType,
      recordCount,
      criteria: exportCriteria,
      timestamp: new Date().toISOString()
    };

    return auditLog.createAuditEntry(
      userId,
      userRole,
      CriticalOperation.DATA_EXPORT,
      EntityType.SYSTEM,
      `export_${exportType}_${Date.now()}`,
      AuditAction.EXPORT,
      null,
      exportDetails,
      fullMetadata
    );
  }

  /**
   * Log bulk operations
   */
  static async logBulkOperation(
    userId: string,
    userRole: string,
    operationType: string,
    entityType: EntityType,
    affectedEntityIds: string[],
    operationSummary: any,
    metadata: Partial<AuditMetadata> & { 
      ipAddress: string; 
      userAgent: string; 
      sessionId: string; 
      requestId: string;
    }
  ): Promise<AuditEntry> {
    const fullMetadata: AuditMetadata = {
      source: 'bulk-operations-service',
      ...metadata
    };

    const bulkDetails = {
      operationType,
      affectedCount: affectedEntityIds.length,
      entityIds: affectedEntityIds,
      summary: operationSummary,
      timestamp: new Date().toISOString()
    };

    return auditLog.createAuditEntry(
      userId,
      userRole,
      CriticalOperation.BULK_OPERATION,
      entityType,
      `bulk_${operationType}_${Date.now()}`,
      AuditAction.BULK_UPDATE,
      null,
      bulkDetails,
      fullMetadata
    );
  }

  /**
   * Create audit metadata from request
   */
  static createMetadataFromRequest(req: any): Partial<AuditMetadata> {
    return {
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.get('user-agent') || 'unknown',
      sessionId: req.header('X-Session-Id') || 'unknown',
      requestId: req.header('X-Request-Id') || `req_${Date.now()}`,
      source: req.header('X-Source') || 'api'
    };
  }

  /**
   * Calculate risk score based on operation context
   */
  static calculateRiskScore(
    operation: CriticalOperation,
    userRole: string,
    amount?: number,
    isOffHours?: boolean,
    hasApproval?: boolean
  ): number {
    let score = 0;

    // Base risk by operation type
    const operationRisk = {
      [CriticalOperation.INCENTIVE_CREATE]: 20,
      [CriticalOperation.INCENTIVE_UPDATE]: 30,
      [CriticalOperation.INCENTIVE_DELETE]: 50,
      [CriticalOperation.INCENTIVE_APPROVE]: 40,
      [CriticalOperation.INCENTIVE_REJECT]: 30,
      [CriticalOperation.PAYMENT_APPROVE]: 60,
      [CriticalOperation.PAYMENT_REJECT]: 40,
      [CriticalOperation.PAYMENT_OVERRIDE]: 80,
      [CriticalOperation.WRITE_OFF_CREATE]: 70,
      [CriticalOperation.WRITE_OFF_APPROVE]: 80,
      [CriticalOperation.WRITE_OFF_REJECT]: 50,
      [CriticalOperation.SYSTEM_OVERRIDE]: 90,
      [CriticalOperation.PERMISSION_GRANT]: 60,
      [CriticalOperation.PERMISSION_REVOKE]: 70,
      [CriticalOperation.CONFIG_CHANGE]: 50,
      [CriticalOperation.DATA_EXPORT]: 40,
      [CriticalOperation.BULK_OPERATION]: 60
    };

    score += operationRisk[operation] || 30;

    // Role-based risk adjustment
    const roleRisk: Record<string, number> = {
      'admin': -10,
      'manager': 0,
      'user': 10,
      'system': -20
    };

    score += roleRisk[userRole] || 10;

    // Amount-based risk (if applicable)
    if (amount) {
      if (amount > 100000) score += 30;
      else if (amount > 50000) score += 20;
      else if (amount > 10000) score += 10;
    }

    // Time-based risk
    if (isOffHours) score += 20;

    // Approval status
    if (!hasApproval && score > 50) score += 15;

    return Math.min(Math.max(score, 0), 100);
  }
}
