import express, { Request, Response } from 'express';
import { AuditLogger } from '../services/auditLogger';
import { auditLog } from '../services/auditLog';
import { AuditLogClient, AuditLogHelper } from '../clients/auditLogClient';
import {
  CriticalOperation,
  EntityType,
  AuditAction
} from '../types/auditLog';
import { logger } from '../lib/common';

const router = express.Router();

/**
 * Helper function to create properly typed metadata
 */
function createAuditMetadata(req: Request, overrides: any = {}): any {
  const baseMetadata = AuditLogger.createMetadataFromRequest(req);
  return {
    source: baseMetadata.source || 'demo-service',
    ipAddress: baseMetadata.ipAddress || 'unknown',
    userAgent: baseMetadata.userAgent || 'unknown',
    sessionId: baseMetadata.sessionId || 'unknown',
    requestId: baseMetadata.requestId || 'unknown',
    ...overrides
  };
}

/**
 * Demonstration of audit logging for different scenarios
 */

/**
 * Demo: Incentive approval workflow
 * POST /api/demo/incentive-approval
 */
router.post('/incentive-approval', async (req: Request, res: Response) => {
  try {
    const { incentiveId, amount, approver, businessJustification } = req.body;
    
    // Simulate the approval process with audit logging
    const metadata = createAuditMetadata(req, {
      businessJustification,
      approver,
      riskScore: AuditLogger.calculateRiskScore(
        CriticalOperation.INCENTIVE_APPROVE,
        req.header('X-User-Role') || 'manager',
        amount
      ),
      complianceFlags: amount > 50000 ? ['high-value'] : []
    });

    // Previous state (simulate fetching from database)
    const previousState = {
      status: 'pending',
      amount,
      submittedAt: new Date(Date.now() - 86400000), // Yesterday
      submittedBy: 'user123'
    };

    // New state after approval
    const newState = {
      status: 'approved',
      amount,
      approvedAt: new Date(),
      approvedBy: approver,
      submittedAt: previousState.submittedAt,
      submittedBy: previousState.submittedBy
    };

    // Create audit entry
    const auditEntry = await auditLog.createAuditEntry(
      req.header('X-User-Id') || 'demo-user',
      req.header('X-User-Role') || 'manager',
      CriticalOperation.INCENTIVE_APPROVE,
      EntityType.INCENTIVE,
      incentiveId,
      AuditAction.APPROVE,
      previousState,
      newState,
      metadata
    );

    res.json({
      success: true,
      message: 'Incentive approved and audit entry created',
      data: {
        incentiveId,
        status: 'approved',
        auditEntryId: auditEntry.id,
        chainIntegrity: true
      }
    });

  } catch (error: any) {
    logger.error('Error in incentive approval demo', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Demo failed',
      message: error.message
    });
  }
});

/**
 * Demo: Payment override with high risk
 * POST /api/demo/payment-override
 */
router.post('/payment-override', async (req: Request, res: Response) => {
  try {
    const { paymentId, originalAmount, newAmount, overrideReason, businessJustification } = req.body;
    
    // This is a high-risk operation
    const metadata = createAuditMetadata(req, {
      businessJustification,
      reason: overrideReason,
      riskScore: 85, // High risk score for payment overrides
      complianceFlags: ['override', 'payment-modification']
    });

    const previousState = {
      amount: originalAmount,
      status: 'pending',
      createdAt: new Date(Date.now() - 3600000)
    };

    const newState = {
      amount: newAmount,
      status: 'overridden',
      overriddenAt: new Date(),
      originalAmount
    };

    const auditEntry = await auditLog.createAuditEntry(
      req.header('X-User-Id') || 'demo-admin',
      req.header('X-User-Role') || 'admin',
      CriticalOperation.PAYMENT_OVERRIDE,
      EntityType.PAYMENT,
      paymentId,
      AuditAction.OVERRIDE,
      previousState,
      newState,
      metadata
    );

    res.json({
      success: true,
      message: 'Payment override completed with audit trail',
      data: {
        paymentId,
        originalAmount,
        newAmount,
        overrideReason,
        auditEntryId: auditEntry.id,
        riskScore: metadata.riskScore,
        warningFlags: ['HIGH_RISK_OPERATION', 'REQUIRES_REVIEW']
      }
    });

  } catch (error: any) {
    logger.error('Error in payment override demo', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Demo failed',
      message: error.message
    });
  }
});

/**
 * Demo: Write-off creation and approval
 * POST /api/demo/write-off-workflow
 */
router.post('/write-off-workflow', async (req: Request, res: Response) => {
  try {
    const { writeOffId, amount, reason, businessJustification } = req.body;
    
    // Step 1: Create write-off request
    const createMetadata = createAuditMetadata(req, {
      businessJustification,
      reason,
      riskScore: AuditLogger.calculateRiskScore(
        CriticalOperation.WRITE_OFF_CREATE,
        req.header('X-User-Role') || 'user',
        amount
      )
    });

    const writeOffData = {
      amount,
      reason,
      status: 'pending',
      createdAt: new Date(),
      requestedBy: req.header('X-User-Id') || 'demo-user'
    };

    const createAuditEntry = await auditLog.createAuditEntry(
      req.header('X-User-Id') || 'demo-user',
      req.header('X-User-Role') || 'user',
      CriticalOperation.WRITE_OFF_CREATE,
      EntityType.WRITE_OFF,
      writeOffId,
      AuditAction.CREATE,
      null,
      writeOffData,
      createMetadata
    );

    // Step 2: Simulate approval process
    const approveMetadata = createAuditMetadata(req, {
      businessJustification: businessJustification + ' - Approved by finance team',
      riskScore: AuditLogger.calculateRiskScore(
        CriticalOperation.WRITE_OFF_APPROVE,
        'finance-manager',
        amount
      ),
      approver: 'finance-manager-001'
    });

    const approvedData = {
      ...writeOffData,
      status: 'approved',
      approvedAt: new Date(),
      approvedBy: 'finance-manager-001'
    };

    const approveAuditEntry = await auditLog.createAuditEntry(
      'finance-manager-001',
      'finance-manager',
      CriticalOperation.WRITE_OFF_APPROVE,
      EntityType.WRITE_OFF,
      writeOffId,
      AuditAction.APPROVE,
      writeOffData,
      approvedData,
      approveMetadata
    );

    res.json({
      success: true,
      message: 'Write-off workflow completed with full audit trail',
      data: {
        writeOffId,
        amount,
        status: 'approved',
        auditTrail: [
          { step: 'created', auditEntryId: createAuditEntry.id, blockIndex: createAuditEntry.blockIndex },
          { step: 'approved', auditEntryId: approveAuditEntry.id, blockIndex: approveAuditEntry.blockIndex }
        ],
        chainIntegrity: true
      }
    });

  } catch (error: any) {
    logger.error('Error in write-off workflow demo', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Demo failed',
      message: error.message
    });
  }
});

/**
 * Demo: Bulk operation with audit logging
 * POST /api/demo/bulk-incentive-update
 */
router.post('/bulk-incentive-update', async (req: Request, res: Response) => {
  try {
    const { incentiveIds, updateType, newValues, businessJustification } = req.body;
    
    const metadata = createAuditMetadata(req, {
      businessJustification,
      riskScore: AuditLogger.calculateRiskScore(
        CriticalOperation.BULK_OPERATION,
        req.header('X-User-Role') || 'admin',
        undefined,
        false,
        true
      ),
      complianceFlags: incentiveIds.length > 100 ? ['large-bulk-operation'] : ['bulk-operation']
    });

    const bulkOperationData = {
      operationType: updateType,
      affectedCount: incentiveIds.length,
      entityIds: incentiveIds,
      updates: newValues,
      executedAt: new Date(),
      executedBy: req.header('X-User-Id') || 'demo-admin'
    };

    const auditEntry = await auditLog.createAuditEntry(
      req.header('X-User-Id') || 'demo-admin',
      req.header('X-User-Role') || 'admin',
      CriticalOperation.BULK_OPERATION,
      EntityType.INCENTIVE,
      `bulk_${updateType}_${Date.now()}`,
      AuditAction.BULK_UPDATE,
      null,
      bulkOperationData,
      metadata
    );

    res.json({
      success: true,
      message: `Bulk operation completed on ${incentiveIds.length} incentives`,
      data: {
        operationType: updateType,
        affectedCount: incentiveIds.length,
        auditEntryId: auditEntry.id,
        blockIndex: auditEntry.blockIndex,
        riskScore: metadata.riskScore
      }
    });

  } catch (error: any) {
    logger.error('Error in bulk operation demo', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Demo failed',
      message: error.message
    });
  }
});

/**
 * Demo: Data export with audit logging
 * POST /api/demo/sensitive-data-export
 */
router.post('/sensitive-data-export', async (req: Request, res: Response) => {
  try {
    const { exportType, dateRange, filters, requestReason } = req.body;
    
    // Simulate counting records
    const recordCount = Math.floor(Math.random() * 10000) + 100;
    
    const metadata = createAuditMetadata(req, {
      businessJustification: requestReason,
      riskScore: AuditLogger.calculateRiskScore(
        CriticalOperation.DATA_EXPORT,
        req.header('X-User-Role') || 'user',
        undefined,
        false,
        false
      ),
      complianceFlags: recordCount > 1000 ? ['large-export', 'sensitive-data'] : ['sensitive-data']
    });

    const exportData = {
      exportType,
      recordCount,
      dateRange,
      filters,
      exportedAt: new Date(),
      exportedBy: req.header('X-User-Id') || 'demo-user',
      format: 'csv'
    };

    const auditEntry = await auditLog.createAuditEntry(
      req.header('X-User-Id') || 'demo-user',
      req.header('X-User-Role') || 'user',
      CriticalOperation.DATA_EXPORT,
      EntityType.SYSTEM,
      `export_${exportType}_${Date.now()}`,
      AuditAction.EXPORT,
      null,
      exportData,
      metadata
    );

    res.json({
      success: true,
      message: 'Data export completed with audit trail',
      data: {
        exportId: `export_${exportType}_${Date.now()}`,
        recordCount,
        exportType,
        auditEntryId: auditEntry.id,
        downloadUrl: `/api/downloads/${auditEntry.id}`,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
        complianceNote: 'Export logged for compliance tracking'
      }
    });

  } catch (error: any) {
    logger.error('Error in data export demo', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Demo failed',
      message: error.message
    });
  }
});

/**
 * Demo: Chain integrity verification
 * GET /api/demo/verify-audit-chain
 */
router.get('/verify-audit-chain', async (req: Request, res: Response) => {
  try {
    // Verify the entire audit chain
    const integrityResult = await auditLog.verifyChainIntegrity();
    
    // Get chain info
    const chainInfo = auditLog.getChainInfo();
    
    // Log the integrity check itself
    const auditEntry = await auditLog.createAuditEntry(
      req.header('X-User-Id') || 'system',
      req.header('X-User-Role') || 'admin',
      CriticalOperation.SYSTEM_OVERRIDE,
      EntityType.SYSTEM,
      'audit_chain_verification',
      AuditAction.CREATE,
      null,
      {
        verificationType: 'full_chain_integrity_check',
        result: integrityResult.isValid,
        totalBlocks: integrityResult.totalBlocks,
        validBlocks: integrityResult.validBlocks,
        checkTimestamp: integrityResult.checkTimestamp
      },
      createAuditMetadata(req, {
        businessJustification: 'Scheduled integrity verification',
        riskScore: 20
      })
    );

    res.json({
      success: true,
      message: 'Audit chain integrity verification completed',
      data: {
        chainIntegrity: integrityResult.isValid,
        chainInfo,
        integrityResult,
        verificationAuditId: auditEntry.id
      }
    });

  } catch (error: any) {
    logger.error('Error in chain verification demo', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Demo failed',
      message: error.message
    });
  }
});

/**
 * Demo: Generate sample audit report
 * GET /api/demo/audit-report
 */
router.get('/audit-report', async (req: Request, res: Response) => {
  try {
    const dateFrom = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // Last 7 days
    const dateTo = new Date();
    
    // Query recent audit entries
    const result = await auditLog.queryAuditEntries({
      dateFrom,
      dateTo,
      limit: 100,
      sortBy: 'timestamp',
      sortOrder: 'desc'
    });

    // Generate report statistics
    const report = {
      reportGenerated: new Date(),
      dateRange: { from: dateFrom, to: dateTo },
      summary: {
        totalEntries: result.totalCount,
        highRiskOperations: result.entries.filter(e => e.metadata.riskScore && e.metadata.riskScore > 70).length,
        criticalOperations: result.entries.filter(e => 
          [CriticalOperation.PAYMENT_OVERRIDE, CriticalOperation.SYSTEM_OVERRIDE, CriticalOperation.WRITE_OFF_APPROVE]
          .includes(e.operation)
        ).length,
        uniqueUsers: [...new Set(result.entries.map(e => e.userId))].length,
        chainIntegrity: result.chainIntegrity
      },
      operationBreakdown: {} as Record<string, number>,
      topUsers: {} as Record<string, number>,
      riskDistribution: {
        low: result.entries.filter(e => (e.metadata.riskScore || 0) <= 30).length,
        medium: result.entries.filter(e => (e.metadata.riskScore || 0) > 30 && (e.metadata.riskScore || 0) <= 60).length,
        high: result.entries.filter(e => (e.metadata.riskScore || 0) > 60 && (e.metadata.riskScore || 0) <= 80).length,
        critical: result.entries.filter(e => (e.metadata.riskScore || 0) > 80).length
      },
      recentHighRiskEntries: result.entries
        .filter(e => e.metadata.riskScore && e.metadata.riskScore > 70)
        .slice(0, 10)
        .map(e => ({
          id: e.id,
          timestamp: e.timestamp,
          operation: e.operation,
          entityId: e.entityId,
          userId: e.userId,
          riskScore: e.metadata.riskScore
        }))
    };

    // Calculate operation breakdown
    result.entries.forEach(entry => {
      report.operationBreakdown[entry.operation] = (report.operationBreakdown[entry.operation] || 0) + 1;
      report.topUsers[entry.userId] = (report.topUsers[entry.userId] || 0) + 1;
    });

    // Log report generation
    await auditLog.createAuditEntry(
      req.header('X-User-Id') || 'system',
      req.header('X-User-Role') || 'user',
      CriticalOperation.DATA_EXPORT,
      EntityType.SYSTEM,
      `audit_report_${Date.now()}`,
      AuditAction.EXPORT,
      null,
      {
        reportType: 'audit_summary_report',
        dateRange: report.dateRange,
        totalEntries: report.summary.totalEntries,
        generatedAt: report.reportGenerated
      },
      createAuditMetadata(req, {
        businessJustification: 'Audit report generation',
        riskScore: 25
      })
    );

    res.json({
      success: true,
      message: 'Audit report generated successfully',
      data: report
    });

  } catch (error: any) {
    logger.error('Error generating audit report', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Demo failed',
      message: error.message
    });
  }
});

export default router;
