/**
 * BoB Reconciliation Logging Service
 * 
 * This service handles comprehensive logging and reporting for Bank of Baroda
 * payment reconciliation processes, providing detailed audit trails, discrepancy
 * tracking, and performance metrics.
 */

import DatabaseService from './database';
import { logger } from '@apent/common';
import { BoBPaymentAdapter, BankTransaction, ReconciliationResult } from './bob-payment-adapter';
import { EventEmitter } from 'events';

// ================================
// RECONCILIATION LOGGING TYPES
// ================================

export interface ReconciliationLog {
  id: string;
  jobId: string;
  level: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';
  message: string;
  details: Record<string, any>;
  category: 'MATCHING' | 'DISCREPANCY' | 'PERFORMANCE' | 'ERROR' | 'SYSTEM';
  timestamp: string;
  correlationId?: string;
  userId?: string;
}

export interface MatchingAttempt {
  id: string;
  jobId: string;
  internalTransactionId: string;
  bankTransactionId?: string;
  matchingCriteria: string[];
  matchScore: number;
  matchResult: 'MATCHED' | 'UNMATCHED' | 'PARTIAL';
  discrepancies: string[];
  matchedFields: Record<string, boolean>;
  processingTime: number;
  timestamp: string;
}

export interface DiscrepancyAlert {
  id: string;
  jobId: string;
  type: 'MISSING_INTERNAL' | 'MISSING_BANK' | 'AMOUNT_MISMATCH' | 'DATE_MISMATCH' | 'STATUS_MISMATCH' | 'DUPLICATE';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  affectedAmount: number;
  description: string;
  suggestedAction: string;
  internalTransaction?: any;
  bankTransaction?: BankTransaction;
  isResolved: boolean;
  resolvedBy?: string;
  resolvedAt?: string;
  resolutionNotes?: string;
  alertedUsers: string[];
  timestamp: string;
}

export interface PerformanceMetrics {
  jobId: string;
  startTime: string;
  endTime: string;
  totalDuration: number;
  transactionsProcessed: number;
  transactionsPerSecond: number;
  averageMatchTime: number;
  memoryUsage: {
    peak: number;
    average: number;
  };
  apiCalls: {
    total: number;
    successful: number;
    failed: number;
    averageResponseTime: number;
  };
  databaseOperations: {
    queries: number;
    inserts: number;
    updates: number;
    averageQueryTime: number;
  };
}

export interface ReconciliationReport {
  jobId: string;
  reportId: string;
  generatedAt: string;
  generatedBy: string;
  reportType: 'SUMMARY' | 'DETAILED' | 'DISCREPANCY' | 'PERFORMANCE';
  period: {
    from: string;
    to: string;
  };
  summary: {
    totalTransactions: number;
    matchedTransactions: number;
    unmatchedTransactions: number;
    totalAmount: number;
    matchedAmount: number;
    discrepancyAmount: number;
    matchRate: number;
    discrepancyRate: number;
  };
  discrepancies: DiscrepancyAlert[];
  performance: PerformanceMetrics;
  recommendations: string[];
  riskAssessment: {
    overallRisk: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    riskFactors: string[];
    mitigationActions: string[];
  };
}

// ================================
// BOB RECONCILIATION LOGGING SERVICE
// ================================

export class BoBReconciliationLoggingService extends EventEmitter {
  private db: DatabaseService;
  private currentJobLogs: Map<string, ReconciliationLog[]> = new Map();
  private currentJobMetrics: Map<string, PerformanceMetrics> = new Map();

  constructor(db: DatabaseService) {
    super();
    this.db = db;
  }

  /**
   * Initialize the logging service
   */
  async initialize(): Promise<void> {
    logger.info('Initializing BoB Reconciliation Logging Service');
    
    await this.createLoggingTables();
    
    logger.info('BoB Reconciliation Logging Service initialized');
  }

  /**
   * Create database tables for reconciliation logging
   */
  private async createLoggingTables(): Promise<void> {
    const sql = `
      -- Reconciliation logs table
      CREATE TABLE IF NOT EXISTS bob_reconciliation_logs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        job_id VARCHAR(100) NOT NULL,
        level VARCHAR(20) NOT NULL,
        message TEXT NOT NULL,
        details JSONB DEFAULT '{}',
        category VARCHAR(50) NOT NULL,
        correlation_id VARCHAR(100),
        user_id UUID,
        timestamp TIMESTAMP DEFAULT NOW(),
        created_at TIMESTAMP DEFAULT NOW()
      );

      -- Matching attempts table
      CREATE TABLE IF NOT EXISTS bob_matching_attempts (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        job_id VARCHAR(100) NOT NULL,
        internal_transaction_id VARCHAR(100) NOT NULL,
        bank_transaction_id VARCHAR(100),
        matching_criteria JSONB DEFAULT '[]',
        match_score DECIMAL(5,2) NOT NULL,
        match_result VARCHAR(20) NOT NULL,
        discrepancies JSONB DEFAULT '[]',
        matched_fields JSONB DEFAULT '{}',
        processing_time INTEGER NOT NULL,
        timestamp TIMESTAMP DEFAULT NOW(),
        created_at TIMESTAMP DEFAULT NOW()
      );

      -- Discrepancy alerts table
      CREATE TABLE IF NOT EXISTS bob_discrepancy_alerts (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        job_id VARCHAR(100) NOT NULL,
        alert_type VARCHAR(50) NOT NULL,
        severity VARCHAR(20) NOT NULL,
        affected_amount DECIMAL(15,2) NOT NULL,
        description TEXT NOT NULL,
        suggested_action TEXT NOT NULL,
        internal_transaction JSONB,
        bank_transaction JSONB,
        is_resolved BOOLEAN DEFAULT FALSE,
        resolved_by UUID,
        resolved_at TIMESTAMP,
        resolution_notes TEXT,
        alerted_users JSONB DEFAULT '[]',
        timestamp TIMESTAMP DEFAULT NOW(),
        created_at TIMESTAMP DEFAULT NOW()
      );

      -- Performance metrics table
      CREATE TABLE IF NOT EXISTS bob_performance_metrics (
        job_id VARCHAR(100) PRIMARY KEY,
        start_time TIMESTAMP NOT NULL,
        end_time TIMESTAMP,
        total_duration INTEGER,
        transactions_processed INTEGER DEFAULT 0,
        transactions_per_second DECIMAL(10,2) DEFAULT 0,
        average_match_time DECIMAL(10,2) DEFAULT 0,
        memory_usage JSONB DEFAULT '{}',
        api_calls JSONB DEFAULT '{}',
        database_operations JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      -- Reconciliation reports table
      CREATE TABLE IF NOT EXISTS bob_reconciliation_reports (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        job_id VARCHAR(100) NOT NULL,
        report_id VARCHAR(100) UNIQUE NOT NULL,
        report_type VARCHAR(50) NOT NULL,
        period_from DATE NOT NULL,
        period_to DATE NOT NULL,
        summary JSONB DEFAULT '{}',
        discrepancies JSONB DEFAULT '[]',
        performance JSONB DEFAULT '{}',
        recommendations JSONB DEFAULT '[]',
        risk_assessment JSONB DEFAULT '{}',
        generated_by UUID,
        generated_at TIMESTAMP DEFAULT NOW(),
        created_at TIMESTAMP DEFAULT NOW()
      );

      -- Create indexes for performance
      CREATE INDEX IF NOT EXISTS idx_bob_reconciliation_logs_job_id ON bob_reconciliation_logs(job_id);
      CREATE INDEX IF NOT EXISTS idx_bob_reconciliation_logs_timestamp ON bob_reconciliation_logs(timestamp);
      CREATE INDEX IF NOT EXISTS idx_bob_reconciliation_logs_level ON bob_reconciliation_logs(level);
      CREATE INDEX IF NOT EXISTS idx_bob_matching_attempts_job_id ON bob_matching_attempts(job_id);
      CREATE INDEX IF NOT EXISTS idx_bob_discrepancy_alerts_job_id ON bob_discrepancy_alerts(job_id);
      CREATE INDEX IF NOT EXISTS idx_bob_discrepancy_alerts_severity ON bob_discrepancy_alerts(severity);
      CREATE INDEX IF NOT EXISTS idx_bob_discrepancy_alerts_resolved ON bob_discrepancy_alerts(is_resolved);
      CREATE INDEX IF NOT EXISTS idx_bob_reconciliation_reports_job_id ON bob_reconciliation_reports(job_id);
    `;
    
    await this.db.query(sql);
  }

  /**
   * Start reconciliation job logging
   */
  async startReconciliationJob(jobId: string, options: {
    userId?: string;
    accountNumbers: string[];
    dateRange: { from: string; to: string };
    description?: string;
  }): Promise<void> {
    const startTime = new Date().toISOString();
    
    // Initialize job tracking
    this.currentJobLogs.set(jobId, []);
    this.currentJobMetrics.set(jobId, {
      jobId,
      startTime,
      endTime: '',
      totalDuration: 0,
      transactionsProcessed: 0,
      transactionsPerSecond: 0,
      averageMatchTime: 0,
      memoryUsage: { peak: 0, average: 0 },
      apiCalls: { total: 0, successful: 0, failed: 0, averageResponseTime: 0 },
      databaseOperations: { queries: 0, inserts: 0, updates: 0, averageQueryTime: 0 }
    });

    // Save initial performance metrics
    await this.savePerformanceMetrics(jobId);

    // Log job start
    await this.logReconciliation(jobId, 'INFO', 'Reconciliation job started', {
      accountNumbers: options.accountNumbers,
      dateRange: options.dateRange,
      description: options.description,
      startTime
    }, 'SYSTEM', options.userId);

    this.emit('reconciliationJobStarted', { jobId, options });
  }

  /**
   * Complete reconciliation job logging
   */
  async completeReconciliationJob(
    jobId: string,
    result: ReconciliationResult,
    userId?: string
  ): Promise<void> {
    const metrics = this.currentJobMetrics.get(jobId);
    if (!metrics) {
      throw new Error(`No metrics found for job: ${jobId}`);
    }

    const endTime = new Date().toISOString();
    metrics.endTime = endTime;
    metrics.totalDuration = new Date(endTime).getTime() - new Date(metrics.startTime).getTime();
    
    if (metrics.totalDuration > 0) {
      metrics.transactionsPerSecond = (metrics.transactionsProcessed / metrics.totalDuration) * 1000;
    }

    // Save final metrics
    await this.savePerformanceMetrics(jobId);

    // Log job completion
    await this.logReconciliation(jobId, 'INFO', 'Reconciliation job completed', {
      ...result,
      duration: metrics.totalDuration,
      transactionsPerSecond: metrics.transactionsPerSecond
    }, 'SYSTEM', userId);

    // Generate comprehensive report
    const report = await this.generateReconciliationReport(jobId, 'SUMMARY', userId);
    
    this.emit('reconciliationJobCompleted', { jobId, result, metrics, report });
  }

  /**
   * Log reconciliation event
   */
  async logReconciliation(
    jobId: string,
    level: ReconciliationLog['level'],
    message: string,
    details: Record<string, any>,
    category: ReconciliationLog['category'],
    userId?: string,
    correlationId?: string
  ): Promise<string> {
    const logId = `LOG_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const timestamp = new Date().toISOString();
    
    const logEntry: ReconciliationLog = {
      id: logId,
      jobId,
      level,
      message,
      details,
      category,
      timestamp,
      correlationId,
      userId
    };

    // Add to in-memory cache
    const jobLogs = this.currentJobLogs.get(jobId) || [];
    jobLogs.push(logEntry);
    this.currentJobLogs.set(jobId, jobLogs);

    // Save to database
    await this.saveLogEntry(logEntry);

    // Emit event for real-time monitoring
    this.emit('reconciliationLogAdded', logEntry);

    // Log to application logger as well
    logger[level.toLowerCase() as keyof typeof logger](`[${jobId}] ${message}`, details);

    return logId;
  }

  /**
   * Log matching attempt
   */
  async logMatchingAttempt(attempt: Omit<MatchingAttempt, 'id' | 'timestamp'>): Promise<string> {
    const attemptId = `MATCH_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const timestamp = new Date().toISOString();
    
    const matchingAttempt: MatchingAttempt = {
      ...attempt,
      id: attemptId,
      timestamp
    };

    await this.saveMatchingAttempt(matchingAttempt);

    // Update performance metrics
    const metrics = this.currentJobMetrics.get(attempt.jobId);
    if (metrics) {
      metrics.transactionsProcessed++;
      if (attempt.processingTime > 0) {
        const currentTotal = metrics.averageMatchTime * (metrics.transactionsProcessed - 1);
        metrics.averageMatchTime = (currentTotal + attempt.processingTime) / metrics.transactionsProcessed;
      }
      await this.savePerformanceMetrics(attempt.jobId);
    }

    this.emit('matchingAttemptLogged', matchingAttempt);
    return attemptId;
  }

  /**
   * Create discrepancy alert
   */
  async createDiscrepancyAlert(alert: Omit<DiscrepancyAlert, 'id' | 'timestamp'>): Promise<string> {
    const alertId = `ALERT_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const timestamp = new Date().toISOString();
    
    const discrepancyAlert: DiscrepancyAlert = {
      ...alert,
      id: alertId,
      timestamp
    };

    await this.saveDiscrepancyAlert(discrepancyAlert);

    // Log the discrepancy
    await this.logReconciliation(
      alert.jobId,
      alert.severity === 'CRITICAL' ? 'CRITICAL' : alert.severity === 'HIGH' ? 'ERROR' : 'WARN',
      `Discrepancy detected: ${alert.type}`,
      {
        alertId,
        type: alert.type,
        severity: alert.severity,
        affectedAmount: alert.affectedAmount,
        description: alert.description,
        suggestedAction: alert.suggestedAction
      },
      'DISCREPANCY'
    );

    // Send notifications if required
    if (alert.severity === 'CRITICAL' || alert.severity === 'HIGH') {
      await this.sendDiscrepancyNotifications(discrepancyAlert);
    }

    this.emit('discrepancyAlertCreated', discrepancyAlert);
    return alertId;
  }

  /**
   * Resolve discrepancy alert
   */
  async resolveDiscrepancyAlert(
    alertId: string,
    resolvedBy: string,
    resolutionNotes: string
  ): Promise<void> {
    const resolvedAt = new Date().toISOString();
    
    const sql = `
      UPDATE bob_discrepancy_alerts 
      SET is_resolved = TRUE, resolved_by = $1, resolved_at = $2, resolution_notes = $3
      WHERE id = $4
    `;
    
    await this.db.query(sql, [resolvedBy, resolvedAt, resolutionNotes, alertId]);

    // Log resolution
    const alertResult = await this.db.query('SELECT * FROM bob_discrepancy_alerts WHERE id = $1', [alertId]);
    if (alertResult.length > 0) {
      const alert = alertResult[0];
      await this.logReconciliation(
        alert.job_id,
        'INFO',
        `Discrepancy alert resolved: ${alertId}`,
        {
          alertId,
          resolvedBy,
          resolutionNotes,
          originalType: alert.alert_type,
          originalSeverity: alert.severity
        },
        'DISCREPANCY',
        resolvedBy
      );
    }

    this.emit('discrepancyAlertResolved', { alertId, resolvedBy, resolutionNotes });
  }

  /**
   * Generate reconciliation report
   */
  async generateReconciliationReport(
    jobId: string,
    reportType: ReconciliationReport['reportType'],
    generatedBy?: string
  ): Promise<ReconciliationReport> {
    const reportId = `RPT_${jobId}_${Date.now()}`;
    const generatedAt = new Date().toISOString();

    // Get job metrics
    const metricsResult = await this.db.query(
      'SELECT * FROM bob_performance_metrics WHERE job_id = $1',
      [jobId]
    );
  const performance = metricsResult[0] || {};

    // Get discrepancies
    const discrepanciesResult = await this.db.query(
      'SELECT * FROM bob_discrepancy_alerts WHERE job_id = $1 ORDER BY severity DESC, timestamp DESC',
      [jobId]
    );
  const discrepancies = discrepanciesResult.map((row: Record<string, any>) => this.mapDiscrepancyFromDb(row));

    // Get matching attempts summary
    const matchingSummaryResult = await this.db.query(`
      SELECT 
        COUNT(*) as total_attempts,
        COUNT(CASE WHEN match_result = 'MATCHED' THEN 1 END) as matched,
        COUNT(CASE WHEN match_result = 'UNMATCHED' THEN 1 END) as unmatched,
        AVG(match_score) as average_match_score
      FROM bob_matching_attempts 
      WHERE job_id = $1
    `, [jobId]);

  const matchingSummary = matchingSummaryResult[0];

    // Calculate summary statistics
    const totalTransactions = parseInt(matchingSummary.total_attempts) || 0;
    const matchedTransactions = parseInt(matchingSummary.matched) || 0;
    const unmatchedTransactions = parseInt(matchingSummary.unmatched) || 0;
    
    const totalAmount = discrepancies.reduce((sum: number, d: DiscrepancyAlert) => sum + d.affectedAmount, 0);
    const discrepancyAmount = discrepancies
      .filter((d: DiscrepancyAlert) => !d.isResolved)
      .reduce((sum: number, d: DiscrepancyAlert) => sum + d.affectedAmount, 0);
    const matchedAmount = totalAmount - discrepancyAmount;

    const matchRate = totalTransactions > 0 ? (matchedTransactions / totalTransactions) * 100 : 0;
    const discrepancyRate = totalAmount > 0 ? (discrepancyAmount / totalAmount) * 100 : 0;

    // Generate recommendations
    const recommendations = this.generateRecommendations(discrepancies, performance, matchRate);

    // Assess risk
    const riskAssessment = this.assessRisk(discrepancies, discrepancyRate, matchRate);

    const report: ReconciliationReport = {
      jobId,
      reportId,
      generatedAt,
      generatedBy: generatedBy || 'system',
      reportType,
      period: {
        from: performance.start_time || '',
        to: performance.end_time || ''
      },
      summary: {
        totalTransactions,
        matchedTransactions,
        unmatchedTransactions,
        totalAmount,
        matchedAmount,
        discrepancyAmount,
        matchRate,
        discrepancyRate
      },
      discrepancies,
      performance: this.mapPerformanceFromDb(performance),
      recommendations,
      riskAssessment
    };

    // Save report
    await this.saveReconciliationReport(report);

    this.emit('reconciliationReportGenerated', report);
    return report;
  }

  /**
   * Get reconciliation logs for a job
   */
  async getReconciliationLogs(
    jobId: string,
    options: {
      level?: ReconciliationLog['level'];
      category?: ReconciliationLog['category'];
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<ReconciliationLog[]> {
    let sql = 'SELECT * FROM bob_reconciliation_logs WHERE job_id = $1';
    const params: any[] = [jobId];
    let paramIndex = 2;

    if (options.level) {
      sql += ` AND level = $${paramIndex}`;
      params.push(options.level);
      paramIndex++;
    }

    if (options.category) {
      sql += ` AND category = $${paramIndex}`;
      params.push(options.category);
      paramIndex++;
    }

    sql += ' ORDER BY timestamp DESC';

    if (options.limit) {
      sql += ` LIMIT $${paramIndex}`;
      params.push(options.limit);
      paramIndex++;

      if (options.offset) {
        sql += ` OFFSET $${paramIndex}`;
        params.push(options.offset);
      }
    }

    const result = await this.db.query(sql, params);
  return result.map((row: Record<string, any>) => this.mapLogFromDb(row));
  }

  /**
   * Get unresolved discrepancy alerts
   */
  async getUnresolvedDiscrepancies(severity?: DiscrepancyAlert['severity']): Promise<DiscrepancyAlert[]> {
    let sql = 'SELECT * FROM bob_discrepancy_alerts WHERE is_resolved = FALSE';
    const params: any[] = [];

    if (severity) {
      sql += ' AND severity = $1';
      params.push(severity);
    }

    sql += ' ORDER BY severity DESC, timestamp DESC';

    const result = await this.db.query(sql, params);
  return result.map((row: Record<string, any>) => this.mapDiscrepancyFromDb(row));
  }

  /**
   * Get performance metrics for jobs
   */
  async getPerformanceMetrics(jobIds: string[]): Promise<PerformanceMetrics[]> {
    if (jobIds.length === 0) return [];

    const placeholders = jobIds.map((_, i) => `$${i + 1}`).join(', ');
    const sql = `SELECT * FROM bob_performance_metrics WHERE job_id IN (${placeholders})`;
    
    const result = await this.db.query(sql, jobIds);
  return result.map((row: Record<string, any>) => this.mapPerformanceFromDb(row));
  }

  /**
   * Private helper methods
   */

  private async saveLogEntry(logEntry: ReconciliationLog): Promise<void> {
    const sql = `
      INSERT INTO bob_reconciliation_logs (
        id, job_id, level, message, details, category, correlation_id, user_id, timestamp
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `;

    await this.db.query(sql, [
      logEntry.id,
      logEntry.jobId,
      logEntry.level,
      logEntry.message,
      JSON.stringify(logEntry.details),
      logEntry.category,
      logEntry.correlationId,
      logEntry.userId,
      logEntry.timestamp
    ]);
  }

  private async saveMatchingAttempt(attempt: MatchingAttempt): Promise<void> {
    const sql = `
      INSERT INTO bob_matching_attempts (
        id, job_id, internal_transaction_id, bank_transaction_id, matching_criteria,
        match_score, match_result, discrepancies, matched_fields, processing_time, timestamp
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `;

    await this.db.query(sql, [
      attempt.id,
      attempt.jobId,
      attempt.internalTransactionId,
      attempt.bankTransactionId,
      JSON.stringify(attempt.matchingCriteria),
      attempt.matchScore,
      attempt.matchResult,
      JSON.stringify(attempt.discrepancies),
      JSON.stringify(attempt.matchedFields),
      attempt.processingTime,
      attempt.timestamp
    ]);
  }

  private async saveDiscrepancyAlert(alert: DiscrepancyAlert): Promise<void> {
    const sql = `
      INSERT INTO bob_discrepancy_alerts (
        id, job_id, alert_type, severity, affected_amount, description, suggested_action,
        internal_transaction, bank_transaction, alerted_users, timestamp
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `;

    await this.db.query(sql, [
      alert.id,
      alert.jobId,
      alert.type,
      alert.severity,
      alert.affectedAmount,
      alert.description,
      alert.suggestedAction,
      JSON.stringify(alert.internalTransaction),
      JSON.stringify(alert.bankTransaction),
      JSON.stringify(alert.alertedUsers),
      alert.timestamp
    ]);
  }

  private async savePerformanceMetrics(jobId: string): Promise<void> {
    const metrics = this.currentJobMetrics.get(jobId);
    if (!metrics) return;

    const sql = `
      INSERT INTO bob_performance_metrics (
        job_id, start_time, end_time, total_duration, transactions_processed,
        transactions_per_second, average_match_time, memory_usage, api_calls, database_operations
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (job_id) DO UPDATE SET
        end_time = EXCLUDED.end_time,
        total_duration = EXCLUDED.total_duration,
        transactions_processed = EXCLUDED.transactions_processed,
        transactions_per_second = EXCLUDED.transactions_per_second,
        average_match_time = EXCLUDED.average_match_time,
        memory_usage = EXCLUDED.memory_usage,
        api_calls = EXCLUDED.api_calls,
        database_operations = EXCLUDED.database_operations,
        updated_at = NOW()
    `;

    await this.db.query(sql, [
      metrics.jobId,
      metrics.startTime,
      metrics.endTime || null,
      metrics.totalDuration,
      metrics.transactionsProcessed,
      metrics.transactionsPerSecond,
      metrics.averageMatchTime,
      JSON.stringify(metrics.memoryUsage),
      JSON.stringify(metrics.apiCalls),
      JSON.stringify(metrics.databaseOperations)
    ]);
  }

  private async saveReconciliationReport(report: ReconciliationReport): Promise<void> {
    const sql = `
      INSERT INTO bob_reconciliation_reports (
        job_id, report_id, report_type, period_from, period_to, summary,
        discrepancies, performance, recommendations, risk_assessment, generated_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `;

    await this.db.query(sql, [
      report.jobId,
      report.reportId,
      report.reportType,
      report.period.from,
      report.period.to,
      JSON.stringify(report.summary),
      JSON.stringify(report.discrepancies),
      JSON.stringify(report.performance),
      JSON.stringify(report.recommendations),
      JSON.stringify(report.riskAssessment),
      report.generatedBy
    ]);
  }

  private async sendDiscrepancyNotifications(alert: DiscrepancyAlert): Promise<void> {
    // Implementation would depend on your notification system
    logger.warn('High severity discrepancy detected', {
      alertId: alert.id,
      type: alert.type,
      severity: alert.severity,
      amount: alert.affectedAmount
    });
  }

  private generateRecommendations(
    discrepancies: DiscrepancyAlert[],
    performance: any,
    matchRate: number
  ): string[] {
    const recommendations: string[] = [];

    if (matchRate < 95) {
      recommendations.push('Match rate is below 95% - review matching criteria and improve data quality');
    }

    const criticalDiscrepancies = discrepancies.filter(d => d.severity === 'CRITICAL');
    if (criticalDiscrepancies.length > 0) {
      recommendations.push(`${criticalDiscrepancies.length} critical discrepancies require immediate attention`);
    }

    const unresolvedDiscrepancies = discrepancies.filter(d => !d.isResolved);
    if (unresolvedDiscrepancies.length > 5) {
      recommendations.push('High number of unresolved discrepancies - consider additional resources for resolution');
    }

    if (performance.total_duration && performance.total_duration > 300000) { // 5 minutes
      recommendations.push('Reconciliation job took longer than expected - consider optimizing queries or adding parallel processing');
    }

    return recommendations;
  }

  private assessRisk(
    discrepancies: DiscrepancyAlert[],
    discrepancyRate: number,
    matchRate: number
  ): ReconciliationReport['riskAssessment'] {
    let overallRisk: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'LOW';
    const riskFactors: string[] = [];
    const mitigationActions: string[] = [];

    // Assess based on discrepancy rate
    if (discrepancyRate > 10) {
      overallRisk = 'CRITICAL';
      riskFactors.push(`High discrepancy rate: ${discrepancyRate.toFixed(2)}%`);
    } else if (discrepancyRate > 5) {
      overallRisk = 'HIGH';
      riskFactors.push(`Elevated discrepancy rate: ${discrepancyRate.toFixed(2)}%`);
    } else if (discrepancyRate > 2) {
      overallRisk = 'MEDIUM';
      riskFactors.push(`Moderate discrepancy rate: ${discrepancyRate.toFixed(2)}%`);
    }

    // Assess based on match rate
    if (matchRate < 90) {
      if (overallRisk === 'LOW') overallRisk = 'HIGH';
      riskFactors.push(`Low match rate: ${matchRate.toFixed(2)}%`);
    }

    // Assess based on critical discrepancies
    const criticalCount = discrepancies.filter(d => d.severity === 'CRITICAL').length;
    if (criticalCount > 0) {
      if (overallRisk === 'LOW') overallRisk = 'HIGH';
      riskFactors.push(`${criticalCount} critical discrepancies detected`);
    }

    // Generate mitigation actions
    if (overallRisk !== 'LOW') {
      mitigationActions.push('Immediate review of all high and critical severity discrepancies');
      mitigationActions.push('Enhance data validation processes');
      mitigationActions.push('Consider implementing additional matching criteria');
    }

    return {
      overallRisk,
      riskFactors,
      mitigationActions
    };
  }

  private mapLogFromDb(row: Record<string, any>): ReconciliationLog {
    return {
      id: row.id,
      jobId: row.job_id,
      level: row.level,
      message: row.message,
      details: JSON.parse(row.details || '{}'),
      category: row.category,
      timestamp: row.timestamp,
      correlationId: row.correlation_id,
      userId: row.user_id
    };
  }

  private mapDiscrepancyFromDb(row: Record<string, any>): DiscrepancyAlert {
    return {
      id: row.id,
      jobId: row.job_id,
      type: row.alert_type,
      severity: row.severity,
      affectedAmount: parseFloat(row.affected_amount),
      description: row.description,
      suggestedAction: row.suggested_action,
      internalTransaction: JSON.parse(row.internal_transaction || 'null'),
      bankTransaction: JSON.parse(row.bank_transaction || 'null'),
      isResolved: row.is_resolved,
      resolvedBy: row.resolved_by,
      resolvedAt: row.resolved_at,
      resolutionNotes: row.resolution_notes,
      alertedUsers: JSON.parse(row.alerted_users || '[]'),
      timestamp: row.timestamp
    };
  }

  private mapPerformanceFromDb(row: Record<string, any>): PerformanceMetrics {
    return {
      jobId: row.job_id,
      startTime: row.start_time,
      endTime: row.end_time,
      totalDuration: row.total_duration || 0,
      transactionsProcessed: row.transactions_processed || 0,
      transactionsPerSecond: parseFloat(row.transactions_per_second) || 0,
      averageMatchTime: parseFloat(row.average_match_time) || 0,
      memoryUsage: JSON.parse(row.memory_usage || '{"peak":0,"average":0}'),
      apiCalls: JSON.parse(row.api_calls || '{"total":0,"successful":0,"failed":0,"averageResponseTime":0}'),
      databaseOperations: JSON.parse(row.database_operations || '{"queries":0,"inserts":0,"updates":0,"averageQueryTime":0}')
    };
  }
}

export default BoBReconciliationLoggingService;
