import express from 'express';
import { logger } from '@apent/common';
import { authenticateToken } from '@apent/auth';
import { CommunicationsService } from '@apent/communications';
import { ReportService } from './services/ReportService';
import { DataSourceService } from './services/DataSourceService';
import { ReportGeneratorService } from './services/ReportGeneratorService';
import { DeliveryService } from './services/DeliveryService';
import { ArchiveService } from './services/ArchiveService';
import { ReportSchedulerService } from './services/ReportSchedulerService';

// Repository imports (placeholders)
import { ReportTemplateRepository } from './repositories/ReportTemplateRepository';
import { ReportScheduleRepository } from './repositories/ReportScheduleRepository';
import { ReportExecutionRepository } from './repositories/ReportExecutionRepository';
import { ReportArchiveRepository } from './repositories/ReportArchiveRepository';

// Route imports
import { setupRoutes } from './routes';
import { setupMiddleware } from './middleware';

class ReportsServiceApp {
  private app: express.Application;
  private port: number;
  private schedulerService?: ReportSchedulerService;

  constructor() {
    this.app = express();
    this.port = parseInt(process.env.REPORTS_SERVICE_PORT || '3006');
    this.initialize();
  }

  private async initialize(): Promise<void> {
    try {
      // Setup middleware
      await setupMiddleware(this.app);
      
      // Initialize repositories
      const templateRepository = new ReportTemplateRepository();
      const scheduleRepository = new ReportScheduleRepository();
      const executionRepository = new ReportExecutionRepository();
      const archiveRepository = new ReportArchiveRepository();
      
      // Initialize communications service
      const communicationsService = new CommunicationsService({
        email: {
          provider: process.env.EMAIL_PROVIDER || 'smtp',
          config: {
            host: process.env.SMTP_HOST || 'localhost',
            port: parseInt(process.env.SMTP_PORT || '587'),
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
              user: process.env.SMTP_USER || '',
              pass: process.env.SMTP_PASS || ''
            }
          }
        }
      });
      
      // Initialize services
      const dataSourceService = new DataSourceService();
      const generatorService = new ReportGeneratorService();
      const deliveryService = new DeliveryService();
      const archiveService = new ArchiveService();
      
      // Initialize report scheduler service
      this.schedulerService = new ReportSchedulerService(
        generatorService,
        communicationsService
      );
      
      // Initialize main report service
      ReportService.initialize(
        templateRepository,
        scheduleRepository,
        executionRepository,
        archiveRepository,
        dataSourceService,
        generatorService,
        deliveryService,
        archiveService
      );
      
      // Setup routes
      setupRoutes(this.app);
      
      // Global error handler
      this.app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
        logger.error('Unhandled error', { error: err.message, stack: err.stack });
        res.status(500).json({
          success: false,
          error: 'Internal server error',
          timestamp: new Date(),
          requestId: req.headers['x-request-id']
        });
      });
      
      logger.info('Reports service initialized successfully');
      logger.info(`Report Scheduler Service initialized with ${this.schedulerService?.getScheduledReports().length || 0} scheduled reports`);
      
    } catch (error) {
      logger.error('Failed to initialize reports service', { error: error.message });
      throw error;
    }
  }

  public start(): void {
    this.app.listen(this.port, () => {
      logger.info(`Reports service is running on port ${this.port}`, {
        port: this.port,
        environment: process.env.NODE_ENV || 'development',
        scheduledReports: this.schedulerService?.getScheduledReports().length || 0
      });
    });

    // Setup graceful shutdown
    process.on('SIGTERM', () => this.shutdown());
    process.on('SIGINT', () => this.shutdown());
  }

  private shutdown(): void {
    logger.info('Shutting down Reports service...');
    
    // Stop the scheduler
    if (this.schedulerService) {
      this.schedulerService.shutdown();
      logger.info('Report Scheduler stopped');
    }
    
    logger.info('Reports service shutdown complete');
    process.exit(0);
  }

  public getApp(): express.Application {
    return this.app;
  }
}

// Start the service if this file is run directly
if (require.main === module) {
  const app = new ReportsServiceApp();
  app.start();
}

export default ReportsServiceApp;
