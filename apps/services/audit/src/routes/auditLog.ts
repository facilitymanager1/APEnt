import express, { Request, Response } from 'express';
import { auditLog } from '../services/auditLog';
import { AuditLogger } from '../services/auditLogger';
import {
  AuditQuery,
  CriticalOperation,
  EntityType,
  AuditAction,
  AuditMetadata
} from '../types/auditLog';
import { logger } from '../lib/common';

const router = express.Router();

// Helper function to create properly typed metadata
function createAuditMetadata(req: Request, additionalMetadata: Partial<AuditMetadata> = {}): AuditMetadata {
  const baseMetadata = AuditLogger.createMetadataFromRequest(req);
  return {
    source: baseMetadata.source || 'api',
    ipAddress: baseMetadata.ipAddress || 'unknown',
    userAgent: baseMetadata.userAgent || 'unknown',
    sessionId: baseMetadata.sessionId || 'unknown',
    requestId: baseMetadata.requestId || 'unknown',
    reason: baseMetadata.reason,
    approver: baseMetadata.approver,
    complianceFlags: baseMetadata.complianceFlags,
    businessJustification: additionalMetadata.businessJustification || baseMetadata.businessJustification,
    riskScore: additionalMetadata.riskScore ?? baseMetadata.riskScore,
    relatedEntities: additionalMetadata.relatedEntities || baseMetadata.relatedEntities,
    ...additionalMetadata
  };
}

/**
 * Query audit entries
 * GET /api/audit/entries?[query parameters]
 */
router.get('/entries', async (req: Request, res: Response) => {
  try {
    const query: AuditQuery = {
      userId: req.query.userId as string,
      operation: req.query.operation as CriticalOperation | undefined,
      entityType: req.query.entityType as EntityType | undefined,
      entityId: req.query.entityId as string,
      dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined,
      dateTo: req.query.dateTo ? new Date(req.query.dateTo as string) : undefined,
      action: req.query.action as AuditAction | undefined,
      riskScoreMin: req.query.riskScoreMin ? parseInt(req.query.riskScoreMin as string) : undefined,
      riskScoreMax: req.query.riskScoreMax ? parseInt(req.query.riskScoreMax as string) : undefined,
      complianceFlag: req.query.complianceFlag as string,
      page: req.query.page ? parseInt(req.query.page as string) : 1,
      limit: req.query.limit ? parseInt(req.query.limit as string) : 50,
      sortBy: (req.query.sortBy as 'timestamp' | 'riskScore' | 'blockIndex') || 'timestamp',
      sortOrder: (req.query.sortOrder as 'asc' | 'desc') || 'desc'
    };

    const result = await auditLog.queryAuditEntries(query);

    // Log the audit query (meta-audit)
    await AuditLogger.logDataExport(
      req.header('X-User-Id') || 'system',
      req.header('X-User-Role') || 'user',
      'audit_query',
      result.totalCount,
      query,
      createAuditMetadata(req, {
        riskScore: AuditLogger.calculateRiskScore(
          CriticalOperation.DATA_EXPORT,
          req.header('X-User-Role') || 'user'
        )
      })
    );

    res.json({
      success: true,
      data: result,
      metadata: {
        queryParameters: query,
        executionTime: result.queryExecutionTime
      }
    });

  } catch (error: any) {
    logger.error('Error querying audit entries', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to query audit entries',
      message: error.message
    });
  }
});

/**
 * Get audit chain information
 * GET /api/audit/chain-info
 */
router.get('/chain-info', async (req: Request, res: Response) => {
  try {
    const chainInfo = auditLog.getChainInfo();

    res.json({
      success: true,
      data: chainInfo
    });

  } catch (error: any) {
    logger.error('Error getting chain info', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to get chain information',
      message: error.message
    });
  }
});

/**
 * Verify audit chain integrity
 * POST /api/audit/verify-integrity
 */
router.post('/verify-integrity', async (req: Request, res: Response) => {
  try {
    const { entryIds } = req.body;
    
    const integrityResult = await auditLog.verifyChainIntegrity(entryIds);

    // Log the integrity check
    await AuditLogger.logSystemOverride(
      req.header('X-User-Id') || 'system',
      req.header('X-User-Role') || 'admin',
      EntityType.SYSTEM,
      'audit_chain',
      'Chain integrity verification',
      null,
      {
        checkResult: integrityResult.isValid,
        validBlocks: integrityResult.validBlocks,
        corruptedBlocks: integrityResult.corruptedBlocks.length
      },
      {
        ...AuditLogger.createMetadataFromRequest(req),
        businessJustification: 'Audit chain integrity verification',
        riskScore: 30,
        ipAddress: req.header('X-Forwarded-For') || req.ip || 'unknown',
        userAgent: req.header('User-Agent') || 'unknown',
        sessionId: req.header('X-Session-Id') || 'unknown',
        requestId: req.header('X-Request-Id') || 'unknown'
      }
    );

    res.json({
      success: true,
      data: integrityResult
    });

  } catch (error: any) {
    logger.error('Error verifying chain integrity', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to verify chain integrity',
      message: error.message
    });
  }
});

/**
 * Export audit entries
 * POST /api/audit/export
 */
router.post('/export', async (req: Request, res: Response) => {
  try {
    const { query, format } = req.body;
    
    if (!['json', 'csv', 'xml'].includes(format)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid format. Supported formats: json, csv, xml'
      });
    }

    const exportData = await auditLog.exportAuditEntries(query, format);
    
    // Set appropriate headers for download
    const timestamp = new Date().toISOString().replace(/:/g, '-');
    const filename = `audit_export_${timestamp}.${format}`;
    
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
    res.setHeader('Content-Type', format === 'json' ? 'application/json' : 
                                  format === 'csv' ? 'text/csv' : 'application/xml');

    // Log the export
    const queryResult = await auditLog.queryAuditEntries(query);
    await AuditLogger.logDataExport(
      req.header('X-User-Id') || 'system',
      req.header('X-User-Role') || 'user',
      `audit_export_${format}`,
      queryResult.totalCount,
      query,
      createAuditMetadata(req, {
        riskScore: AuditLogger.calculateRiskScore(
          CriticalOperation.DATA_EXPORT,
          req.header('X-User-Role') || 'user'
        )
      })
    );

    res.send(exportData);

  } catch (error: any) {
    logger.error('Error exporting audit entries', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to export audit entries',
      message: error.message
    });
  }
});

/**
 * Get audit statistics
 * GET /api/audit/statistics
 */
router.get('/statistics', async (req: Request, res: Response) => {
  try {
    const dateFrom = req.query.dateFrom ? new Date(req.query.dateFrom as string) : 
                     new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Last 30 days
    const dateTo = req.query.dateTo ? new Date(req.query.dateTo as string) : new Date();

    const query: AuditQuery = { dateFrom, dateTo, limit: 10000 };
    const result = await auditLog.queryAuditEntries(query);

    const statistics = {
      totalEntries: result.totalCount,
      dateRange: { from: dateFrom, to: dateTo },
      operationBreakdown: {} as Record<string, number>,
      entityBreakdown: {} as Record<string, number>,
      userActivityBreakdown: {} as Record<string, number>,
      riskScoreDistribution: {
        low: 0,    // 0-30
        medium: 0, // 31-60
        high: 0,   // 61-80
        critical: 0 // 81-100
      },
      hourlyActivity: Array(24).fill(0)
    };

    // Analyze entries
    result.entries.forEach(entry => {
      // Operation breakdown
      statistics.operationBreakdown[entry.operation] = 
        (statistics.operationBreakdown[entry.operation] || 0) + 1;

      // Entity breakdown
      statistics.entityBreakdown[entry.entityType] = 
        (statistics.entityBreakdown[entry.entityType] || 0) + 1;

      // User activity breakdown
      statistics.userActivityBreakdown[entry.userId] = 
        (statistics.userActivityBreakdown[entry.userId] || 0) + 1;

      // Risk score distribution
      const riskScore = entry.metadata.riskScore || 0;
      if (riskScore <= 30) statistics.riskScoreDistribution.low++;
      else if (riskScore <= 60) statistics.riskScoreDistribution.medium++;
      else if (riskScore <= 80) statistics.riskScoreDistribution.high++;
      else statistics.riskScoreDistribution.critical++;

      // Hourly activity
      const hour = entry.timestamp.getHours();
      statistics.hourlyActivity[hour]++;
    });

    res.json({
      success: true,
      data: statistics
    });

  } catch (error: any) {
    logger.error('Error generating audit statistics', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to generate audit statistics',
      message: error.message
    });
  }
});

/**
 * Create manual audit entry (for testing/admin purposes)
 * POST /api/audit/entries
 */
router.post('/entries', async (req: Request, res: Response) => {
  try {
    const {
      userId,
      userRole,
      operation,
      entityType,
      entityId,
      action,
      previousState,
      newState,
      reason,
      businessJustification
    } = req.body;

    // Validate required fields
    if (!userId || !userRole || !operation || !entityType || !entityId || !action) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: userId, userRole, operation, entityType, entityId, action'
      });
    }

    const metadata = createAuditMetadata(req, {
      reason,
      businessJustification,
      riskScore: AuditLogger.calculateRiskScore(
        operation,
        userRole,
        undefined,
        new Date().getHours() < 6 || new Date().getHours() > 22
      )
    });

    const entry = await auditLog.createAuditEntry(
      userId,
      userRole,
      operation,
      entityType,
      entityId,
      action,
      previousState,
      newState,
      metadata
    );

    res.status(201).json({
      success: true,
      data: entry,
      message: 'Audit entry created successfully'
    });

  } catch (error: any) {
    logger.error('Error creating audit entry', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to create audit entry',
      message: error.message
    });
  }
});

/**
 * Get specific audit entry by ID
 * GET /api/audit/entries/:id
 */
router.get('/entries/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const query: AuditQuery = { limit: 1000 }; // Get all entries for searching
    const result = await auditLog.queryAuditEntries(query);
    
    const entry = result.entries.find(e => e.id === id);
    
    if (!entry) {
      return res.status(404).json({
        success: false,
        error: 'Audit entry not found'
      });
    }

    // Verify this specific entry's integrity
    const integrityResult = await auditLog.verifyChainIntegrity([id]);

    res.json({
      success: true,
      data: {
        entry,
        integrity: integrityResult
      }
    });

  } catch (error: any) {
    logger.error('Error getting audit entry', { error: error.message, entryId: req.params.id });
    res.status(500).json({
      success: false,
      error: 'Failed to get audit entry',
      message: error.message
    });
  }
});

export default router;
