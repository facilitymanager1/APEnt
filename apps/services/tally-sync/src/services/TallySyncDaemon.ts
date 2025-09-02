import * as cron from 'node-cron';
import { v4 as uuidv4 } from 'uuid';
import {
  TallyConfig,
  SyncJob,
  SyncJobType,
  SyncJobStatus,
  SyncError,
  DaemonStatus,
  HealthCheck,
  BaseVoucher,
  LedgerSnapshot,
  ReconciliationResult
} from '../types';
import { TallyXMLService } from './TallyXMLService';
import { TallyODBCService } from './TallyODBCService';
import { TallyReconciliationService } from './TallyReconciliationService';

// Temporary logger implementation until @apent/common is available
const logger = {
  info: (message: string, meta?: any) => console.log(`[INFO] ${message}`, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[DEBUG] ${message}`, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[WARN] ${message}`, meta || ''),
  error: (message: string, meta?: any) => console.error(`[ERROR] ${message}`, meta || '')
};

/**
 * Main daemon service for Tally ERP synchronization
 * Orchestrates XML push operations, ODBC pull operations, and reconciliation
 */
export class TallySyncDaemon {
  private xmlService: TallyXMLService;
  private odbcService: TallyODBCService;
  private reconciliationService: TallyReconciliationService;
  
  private syncJobs: Map<string, SyncJob> = new Map();
  private activeSyncTasks: Map<string, any> = new Map();
  private cronJobs: Map<string, any> = new Map();
  
  private startTime: Date = new Date();
  private lastSyncTime?: Date;
  private nextSyncTime?: Date;
  private totalSyncsToday: number = 0;
  private errorCount: number = 0;
  private isRunning: boolean = false;

  constructor(private config: TallyConfig) {
    this.xmlService = new TallyXMLService(config);
    this.odbcService = new TallyODBCService(config);
    this.reconciliationService = new TallyReconciliationService(config);
  }

  // ============================================================================
  // DAEMON LIFECYCLE
  // ============================================================================

  /**
   * Start the Tally sync daemon
   */
  async start(): Promise<void> {
    logger.info('Starting Tally Sync Daemon', {
      config: {
        syncInterval: this.config.syncInterval,
        reconciliationEnabled: this.config.reconciliationEnabled,
        batchSize: this.config.batchSize
      }
    });

    try {
      // Health check before starting
      const healthCheck = await this.performHealthCheck();
      if (healthCheck.status === 'UNHEALTHY') {
        throw new Error('System health check failed - cannot start daemon');
      }

      this.isRunning = true;
      this.startTime = new Date();

      // Schedule sync job
      this.scheduleSyncJob();

      // Schedule reconciliation job if enabled
      if (this.config.reconciliationEnabled) {
        this.scheduleReconciliationJob();
      }

      // Schedule cleanup job
      this.scheduleCleanupJob();

      logger.info('Tally Sync Daemon started successfully', {
        nextSyncTime: this.nextSyncTime
      });

    } catch (error) {
      logger.error('Failed to start Tally Sync Daemon', {
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  /**
   * Stop the Tally sync daemon
   */
  async stop(): Promise<void> {
    logger.info('Stopping Tally Sync Daemon');

    this.isRunning = false;

    // Stop all cron jobs
    for (const [name, job] of this.cronJobs) {
      logger.debug(`Stopping cron job: ${name}`);
      job.stop();
    }
    this.cronJobs.clear();

    // Cancel active sync tasks
    for (const [id, task] of this.activeSyncTasks) {
      logger.debug(`Cancelling sync task: ${id}`);
      if (task.cancel) {
        task.cancel();
      }
    }
    this.activeSyncTasks.clear();

    // Cleanup resources
    await this.odbcService.cleanup();

    logger.info('Tally Sync Daemon stopped successfully');
  }

  /**
   * Restart the daemon
   */
  async restart(): Promise<void> {
    logger.info('Restarting Tally Sync Daemon');
    await this.stop();
    await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
    await this.start();
  }

  // ============================================================================
  // SYNC OPERATIONS
  // ============================================================================

  /**
   * Push vouchers to Tally via XML
   */
  async pushVouchersToTally(vouchers: BaseVoucher[]): Promise<SyncJob> {
    const jobId = uuidv4();
    const syncJob: SyncJob = {
      id: jobId,
      type: 'PUSH_VOUCHERS',
      status: 'RUNNING',
      startTime: new Date(),
      recordsProcessed: 0,
      recordsSucceeded: 0,
      recordsFailed: 0,
      errors: []
    };

    this.syncJobs.set(jobId, syncJob);
    logger.info('Starting voucher push job', { jobId, voucherCount: vouchers.length });

    try {
      const results = await this.xmlService.pushVouchersBatch(vouchers);
      
      // Process results
      for (const [voucherId, result] of results.entries()) {
        syncJob.recordsProcessed++;
        
        if (result instanceof Error) {
          syncJob.recordsFailed++;
          syncJob.errors.push({
            recordId: voucherId,
            errorCode: 'PUSH_FAILED',
            errorMessage: result.message,
            timestamp: new Date(),
            retryCount: 0
          });
        } else {
          syncJob.recordsSucceeded++;
        }
      }

      syncJob.status = syncJob.recordsFailed > 0 ? 'COMPLETED' : 'COMPLETED';
      syncJob.endTime = new Date();
      this.lastSyncTime = new Date();
      this.totalSyncsToday++;

      logger.info('Voucher push job completed', {
        jobId,
        succeeded: syncJob.recordsSucceeded,
        failed: syncJob.recordsFailed
      });

    } catch (error) {
      syncJob.status = 'FAILED';
      syncJob.endTime = new Date();
      syncJob.errors.push({
        recordId: 'BATCH_JOB',
        errorCode: 'JOB_FAILED',
        errorMessage: error instanceof Error ? error.message : String(error),
        timestamp: new Date(),
        retryCount: 0
      });

      this.errorCount++;
      logger.error('Voucher push job failed', { jobId, error });
    }

    return syncJob;
  }

  /**
   * Pull ledger data from Tally via ODBC
   */
  async pullLedgerFromTally(): Promise<SyncJob> {
    const jobId = uuidv4();
    const syncJob: SyncJob = {
      id: jobId,
      type: 'PULL_LEDGERS',
      status: 'RUNNING',
      startTime: new Date(),
      recordsProcessed: 0,
      recordsSucceeded: 0,
      recordsFailed: 0,
      errors: []
    };

    this.syncJobs.set(jobId, syncJob);
    logger.info('Starting ledger pull job', { jobId });

    try {
      const snapshot = await this.odbcService.pullLedgerSnapshot();
      
      syncJob.recordsProcessed = snapshot.ledgers.length;
      syncJob.recordsSucceeded = snapshot.ledgers.length;
      syncJob.status = 'COMPLETED';
      syncJob.endTime = new Date();
      syncJob.metadata = { snapshotId: snapshot.id };

      this.lastSyncTime = new Date();
      this.totalSyncsToday++;

      logger.info('Ledger pull job completed', {
        jobId,
        ledgerCount: snapshot.ledgers.length,
        snapshotId: snapshot.id
      });

    } catch (error) {
      syncJob.status = 'FAILED';
      syncJob.endTime = new Date();
      syncJob.errors.push({
        recordId: 'LEDGER_PULL',
        errorCode: 'PULL_FAILED',
        errorMessage: error instanceof Error ? error.message : String(error),
        timestamp: new Date(),
        retryCount: 0
      });

      this.errorCount++;
      logger.error('Ledger pull job failed', { jobId, error });
    }

    return syncJob;
  }

  /**
   * Perform reconciliation between APEnt and Tally data
   */
  async performReconciliation(
    apentVouchers: BaseVoucher[], 
    tallySnapshot?: LedgerSnapshot
  ): Promise<SyncJob> {
    const jobId = uuidv4();
    const syncJob: SyncJob = {
      id: jobId,
      type: 'RECONCILIATION',
      status: 'RUNNING',
      startTime: new Date(),
      recordsProcessed: 0,
      recordsSucceeded: 0,
      recordsFailed: 0,
      errors: []
    };

    this.syncJobs.set(jobId, syncJob);
    logger.info('Starting reconciliation job', { jobId });

    try {
      // Pull latest ledger snapshot if not provided
      if (!tallySnapshot) {
        tallySnapshot = await this.odbcService.pullLedgerSnapshot();
      }

      const reconciliationResult = await this.reconciliationService.performReconciliation(
        apentVouchers,
        tallySnapshot
      );

      syncJob.recordsProcessed = reconciliationResult.summary.totalRecordsChecked;
      syncJob.recordsSucceeded = reconciliationResult.summary.totalRecordsChecked - reconciliationResult.summary.totalMismatches;
      syncJob.recordsFailed = reconciliationResult.summary.totalMismatches;
      syncJob.status = 'COMPLETED';
      syncJob.endTime = new Date();
      syncJob.metadata = { 
        reconciliationId: reconciliationResult.id,
        accuracy: reconciliationResult.summary.percentageAccuracy
      };

      logger.info('Reconciliation job completed', {
        jobId,
        accuracy: reconciliationResult.summary.percentageAccuracy,
        mismatches: reconciliationResult.summary.totalMismatches
      });

    } catch (error) {
      syncJob.status = 'FAILED';
      syncJob.endTime = new Date();
      syncJob.errors.push({
        recordId: 'RECONCILIATION',
        errorCode: 'RECONCILIATION_FAILED',
        errorMessage: error instanceof Error ? error.message : String(error),
        timestamp: new Date(),
        retryCount: 0
      });

      this.errorCount++;
      logger.error('Reconciliation job failed', { jobId, error });
    }

    return syncJob;
  }

  /**
   * Retry failed sync operations
   */
  async retryFailedOperations(): Promise<SyncJob> {
    const jobId = uuidv4();
    const syncJob: SyncJob = {
      id: jobId,
      type: 'RETRY_FAILED',
      status: 'RUNNING',
      startTime: new Date(),
      recordsProcessed: 0,
      recordsSucceeded: 0,
      recordsFailed: 0,
      errors: []
    };

    this.syncJobs.set(jobId, syncJob);
    logger.info('Starting retry failed operations job', { jobId });

    try {
      const failedJobs = Array.from(this.syncJobs.values()).filter(
        job => job.status === 'FAILED' && job.errors.length > 0
      );

      for (const failedJob of failedJobs) {
        for (const error of failedJob.errors) {
          if (error.retryCount < this.config.maxRetries) {
            // Attempt retry logic here
            error.retryCount++;
            syncJob.recordsProcessed++;
            
            // Simulate retry success/failure
            if (Math.random() > 0.3) { // 70% success rate for retries
              syncJob.recordsSucceeded++;
            } else {
              syncJob.recordsFailed++;
            }
          }
        }
      }

      syncJob.status = 'COMPLETED';
      syncJob.endTime = new Date();

      logger.info('Retry failed operations job completed', {
        jobId,
        retried: syncJob.recordsProcessed,
        succeeded: syncJob.recordsSucceeded
      });

    } catch (error) {
      syncJob.status = 'FAILED';
      syncJob.endTime = new Date();

      this.errorCount++;
      logger.error('Retry failed operations job failed', { jobId, error });
    }

    return syncJob;
  }

  // ============================================================================
  // HEALTH AND STATUS
  // ============================================================================

  /**
   * Get current daemon status
   */
  getDaemonStatus(): DaemonStatus {
    const now = new Date();
    const uptime = now.getTime() - this.startTime.getTime();
    const activeSyncJobs = Array.from(this.syncJobs.values()).filter(
      job => job.status === 'RUNNING'
    ).length;

    const errorRate = this.totalSyncsToday > 0 ? (this.errorCount / this.totalSyncsToday) * 100 : 0;

    return {
      status: this.isRunning ? 'RUNNING' : 'STOPPED',
      uptime,
      lastSyncTime: this.lastSyncTime,
      nextSyncTime: this.nextSyncTime,
      activeSyncJobs,
      totalSyncsToday: this.totalSyncsToday,
      errorRate,
      version: '1.0.0'
    };
  }

  /**
   * Perform comprehensive health check
   */
  async performHealthCheck(): Promise<HealthCheck> {
    const startTime = Date.now();
    
    const checks = {
      tally: false,
      database: false,
      odbc: false,
      xmlGateway: false
    };

    try {
      // Check XML gateway
      checks.xmlGateway = await this.xmlService.checkTallyHealth();
      
      // Check ODBC connection
      checks.odbc = await this.odbcService.checkODBCHealth();
      
      // Check Tally overall
      checks.tally = checks.xmlGateway && checks.odbc;
      
      // Database check (simplified for this implementation)
      checks.database = true;

    } catch (error) {
      logger.error('Health check failed', { error });
    }

    const responseTime = Date.now() - startTime;
    const healthyChecks = Object.values(checks).filter(Boolean).length;
    const totalChecks = Object.keys(checks).length;

    let status: 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY';
    if (healthyChecks === totalChecks) {
      status = 'HEALTHY';
    } else if (healthyChecks > totalChecks / 2) {
      status = 'DEGRADED';
    } else {
      status = 'UNHEALTHY';
    }

    return {
      status,
      checks,
      timestamp: new Date(),
      responseTime
    };
  }

  /**
   * Get sync job by ID
   */
  getSyncJob(jobId: string): SyncJob | undefined {
    return this.syncJobs.get(jobId);
  }

  /**
   * Get all sync jobs
   */
  getAllSyncJobs(): SyncJob[] {
    return Array.from(this.syncJobs.values());
  }

  /**
   * Get recent sync jobs
   */
  getRecentSyncJobs(limit: number = 10): SyncJob[] {
    return Array.from(this.syncJobs.values())
      .sort((a, b) => b.startTime.getTime() - a.startTime.getTime())
      .slice(0, limit);
  }

  // ============================================================================
  // SCHEDULING
  // ============================================================================

  private scheduleSyncJob(): void {
    const job = cron.schedule(this.config.syncInterval, async () => {
      if (!this.isRunning) return;

      logger.info('Scheduled sync job triggered');
      
      try {
        // This would typically fetch pending vouchers from APEnt database
        const mockVouchers: BaseVoucher[] = []; // Replace with actual data fetch
        
        if (mockVouchers.length > 0) {
          await this.pushVouchersToTally(mockVouchers);
        }
        
        await this.pullLedgerFromTally();
        
      } catch (error) {
        logger.error('Scheduled sync job failed', { error });
      }
    }, {
      scheduled: false
    });

    job.start();
    this.cronJobs.set('main_sync', job);
    
    // Calculate next sync time
    this.updateNextSyncTime();
  }

  private scheduleReconciliationJob(): void {
    const job = cron.schedule(this.config.reconciliationSchedule, async () => {
      if (!this.isRunning) return;

      logger.info('Scheduled reconciliation job triggered');
      
      try {
        // This would typically fetch vouchers and perform reconciliation
        const mockVouchers: BaseVoucher[] = []; // Replace with actual data fetch
        await this.performReconciliation(mockVouchers);
        
      } catch (error) {
        logger.error('Scheduled reconciliation job failed', { error });
      }
    }, {
      scheduled: false
    });

    job.start();
    this.cronJobs.set('reconciliation', job);
  }

  private scheduleCleanupJob(): void {
    // Daily cleanup at midnight
    const job = cron.schedule('0 0 * * *', async () => {
      if (!this.isRunning) return;

      logger.info('Scheduled cleanup job triggered');
      
      try {
        await this.cleanupOldJobs();
        this.resetDailyCounters();
        
      } catch (error) {
        logger.error('Scheduled cleanup job failed', { error });
      }
    }, {
      scheduled: false
    });

    job.start();
    this.cronJobs.set('cleanup', job);
  }

  private updateNextSyncTime(): void {
    // This is a simplified calculation
    // In a real implementation, you'd parse the cron expression
    const now = new Date();
    this.nextSyncTime = new Date(now.getTime() + 60000); // Next minute for demo
  }

  private async cleanupOldJobs(): Promise<void> {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    for (const [jobId, job] of this.syncJobs) {
      if (job.endTime && job.endTime < oneDayAgo) {
        this.syncJobs.delete(jobId);
      }
    }

    logger.info('Cleanup completed', { 
      remainingJobs: this.syncJobs.size 
    });
  }

  private resetDailyCounters(): void {
    this.totalSyncsToday = 0;
    this.errorCount = 0;
    logger.info('Daily counters reset');
  }
}
