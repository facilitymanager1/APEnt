import express, { Request, Response, NextFunction } from 'express';
import { TallySyncDaemon } from './services/TallySyncDaemon';
import { TallyConfig, BaseVoucher } from './types';

// Temporary logger implementation until @apent/common is available
const logger = {
  info: (message: string, meta?: any) => console.log(`[INFO] ${message}`, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[DEBUG] ${message}`, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[WARN] ${message}`, meta || ''),
  error: (message: string, meta?: any) => console.error(`[ERROR] ${message}`, meta || '')
};

/**
 * Express application for Tally Sync Daemon REST API
 */
export class TallySyncAPI {
  private app: express.Application;
  private daemon: TallySyncDaemon;

  constructor(daemon: TallySyncDaemon) {
    this.app = express();
    this.daemon = daemon;
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupMiddleware(): void {
    // Parse JSON bodies
    this.app.use(express.json({ limit: '10mb' }));
    
    // Parse URL-encoded bodies
    this.app.use(express.urlencoded({ extended: true }));

    // Request logging
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      logger.info(`${req.method} ${req.url}`, {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        body: req.method === 'POST' ? req.body : undefined
      });
      next();
    });

    // CORS headers
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
      
      if (req.method === 'OPTIONS') {
        res.sendStatus(200);
      } else {
        next();
      }
    });
  }

  private setupRoutes(): void {
    // ========================================================================
    // DAEMON CONTROL ROUTES
    // ========================================================================

    // Get daemon status
    this.app.get('/api/daemon/status', (req: Request, res: Response) => {
      try {
        const status = this.daemon.getDaemonStatus();
        res.json({
          success: true,
          data: status
        });
      } catch (error) {
        logger.error('Failed to get daemon status', { error });
        res.status(500).json({
          success: false,
          error: 'Failed to get daemon status'
        });
      }
    });

    // Restart daemon
    this.app.post('/api/daemon/restart', async (req: Request, res: Response) => {
      try {
        await this.daemon.restart();
        res.json({
          success: true,
          message: 'Daemon restarted successfully'
        });
      } catch (error) {
        logger.error('Failed to restart daemon', { error });
        res.status(500).json({
          success: false,
          error: 'Failed to restart daemon'
        });
      }
    });

    // Health check
    this.app.get('/api/daemon/health', async (req: Request, res: Response) => {
      try {
        const health = await this.daemon.performHealthCheck();
        const statusCode = health.status === 'HEALTHY' ? 200 : 
                          health.status === 'DEGRADED' ? 207 : 503;
        
        res.status(statusCode).json({
          success: true,
          data: health
        });
      } catch (error) {
        logger.error('Health check failed', { error });
        res.status(503).json({
          success: false,
          error: 'Health check failed'
        });
      }
    });

    // ========================================================================
    // SYNC OPERATION ROUTES
    // ========================================================================

    // Push vouchers to Tally
    this.app.post('/api/sync/push-vouchers', async (req: Request, res: Response) => {
      try {
        const { vouchers } = req.body;
        
        if (!Array.isArray(vouchers)) {
          return res.status(400).json({
            success: false,
            error: 'vouchers must be an array'
          });
        }

        const job = await this.daemon.pushVouchersToTally(vouchers as BaseVoucher[]);
        
        res.json({
          success: true,
          data: job
        });
      } catch (error) {
        logger.error('Failed to push vouchers', { error });
        res.status(500).json({
          success: false,
          error: 'Failed to push vouchers'
        });
      }
    });

    // Pull ledger data from Tally
    this.app.post('/api/sync/pull-ledgers', async (req: Request, res: Response) => {
      try {
        const job = await this.daemon.pullLedgerFromTally();
        
        res.json({
          success: true,
          data: job
        });
      } catch (error) {
        logger.error('Failed to pull ledgers', { error });
        res.status(500).json({
          success: false,
          error: 'Failed to pull ledgers'
        });
      }
    });

    // Perform reconciliation
    this.app.post('/api/sync/reconcile', async (req: Request, res: Response) => {
      try {
        const { vouchers, snapshot } = req.body;
        
        if (!Array.isArray(vouchers)) {
          return res.status(400).json({
            success: false,
            error: 'vouchers must be an array'
          });
        }

        const job = await this.daemon.performReconciliation(
          vouchers as BaseVoucher[], 
          snapshot
        );
        
        res.json({
          success: true,
          data: job
        });
      } catch (error) {
        logger.error('Failed to perform reconciliation', { error });
        res.status(500).json({
          success: false,
          error: 'Failed to perform reconciliation'
        });
      }
    });

    // Retry failed operations
    this.app.post('/api/sync/retry-failed', async (req: Request, res: Response) => {
      try {
        const job = await this.daemon.retryFailedOperations();
        
        res.json({
          success: true,
          data: job
        });
      } catch (error) {
        logger.error('Failed to retry failed operations', { error });
        res.status(500).json({
          success: false,
          error: 'Failed to retry failed operations'
        });
      }
    });

    // ========================================================================
    // JOB MANAGEMENT ROUTES
    // ========================================================================

    // Get all sync jobs
    this.app.get('/api/jobs', (req: Request, res: Response) => {
      try {
        const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
        
        const jobs = limit ? 
          this.daemon.getRecentSyncJobs(limit) : 
          this.daemon.getAllSyncJobs();
        
        res.json({
          success: true,
          data: jobs
        });
      } catch (error) {
        logger.error('Failed to get sync jobs', { error });
        res.status(500).json({
          success: false,
          error: 'Failed to get sync jobs'
        });
      }
    });

    // Get specific sync job
    this.app.get('/api/jobs/:jobId', (req: Request, res: Response) => {
      try {
        const { jobId } = req.params;
        const job = this.daemon.getSyncJob(jobId);
        
        if (!job) {
          return res.status(404).json({
            success: false,
            error: 'Job not found'
          });
        }
        
        res.json({
          success: true,
          data: job
        });
      } catch (error) {
        logger.error('Failed to get sync job', { error });
        res.status(500).json({
          success: false,
          error: 'Failed to get sync job'
        });
      }
    });

    // Get recent sync jobs
    this.app.get('/api/jobs/recent/:limit?', (req: Request, res: Response) => {
      try {
        const limit = req.params.limit ? parseInt(req.params.limit) : 10;
        const jobs = this.daemon.getRecentSyncJobs(limit);
        
        res.json({
          success: true,
          data: jobs
        });
      } catch (error) {
        logger.error('Failed to get recent sync jobs', { error });
        res.status(500).json({
          success: false,
          error: 'Failed to get recent sync jobs'
        });
      }
    });

    // ========================================================================
    // UTILITY ROUTES
    // ========================================================================

    // Root endpoint
    this.app.get('/', (req: Request, res: Response) => {
      res.json({
        success: true,
        message: 'Tally Sync Daemon API',
        version: '1.0.0',
        endpoints: {
          status: '/api/daemon/status',
          health: '/api/daemon/health',
          restart: '/api/daemon/restart',
          pushVouchers: '/api/sync/push-vouchers',
          pullLedgers: '/api/sync/pull-ledgers',
          reconcile: '/api/sync/reconcile',
          retryFailed: '/api/sync/retry-failed',
          jobs: '/api/jobs',
          recentJobs: '/api/jobs/recent'
        }
      });
    });

    // API info endpoint
    this.app.get('/api', (req: Request, res: Response) => {
      const status = this.daemon.getDaemonStatus();
      
      res.json({
        success: true,
        message: 'Tally Sync Daemon API v1.0.0',
        daemon: {
          status: status.status,
          uptime: status.uptime,
          version: status.version
        },
        endpoints: {
          daemon: {
            status: 'GET /api/daemon/status',
            health: 'GET /api/daemon/health',
            restart: 'POST /api/daemon/restart'
          },
          sync: {
            pushVouchers: 'POST /api/sync/push-vouchers',
            pullLedgers: 'POST /api/sync/pull-ledgers',
            reconcile: 'POST /api/sync/reconcile',
            retryFailed: 'POST /api/sync/retry-failed'
          },
          jobs: {
            all: 'GET /api/jobs',
            recent: 'GET /api/jobs/recent/:limit?',
            single: 'GET /api/jobs/:jobId'
          }
        }
      });
    });
  }

  private setupErrorHandling(): void {
    // 404 handler
    this.app.use((req: Request, res: Response) => {
      res.status(404).json({
        success: false,
        error: 'Endpoint not found',
        message: `${req.method} ${req.url} is not a valid endpoint`
      });
    });

    // Global error handler
    this.app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
      logger.error('Unhandled error in API', {
        error: err.message,
        stack: err.stack,
        url: req.url,
        method: req.method
      });

      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: 'An unexpected error occurred'
      });
    });
  }

  /**
   * Start the Express server
   */
  async start(port: number = 3000): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const server = this.app.listen(port, () => {
          logger.info(`Tally Sync API server started on port ${port}`, {
            endpoints: {
              status: `http://localhost:${port}/api/daemon/status`,
              health: `http://localhost:${port}/api/daemon/health`,
              api: `http://localhost:${port}/api`
            }
          });
          resolve();
        });

        server.on('error', (error) => {
          logger.error('Failed to start API server', { error });
          reject(error);
        });

      } catch (error) {
        logger.error('Error starting API server', { error });
        reject(error);
      }
    });
  }

  /**
   * Get the Express application instance
   */
  getApp(): express.Application {
    return this.app;
  }
}
