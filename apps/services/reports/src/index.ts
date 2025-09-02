import express from 'express';
import { logger } from '@apent/common';
import { setupMiddleware } from './middleware';
import { setupRoutes } from './routes';

// Service configuration
const PORT = process.env.PORT || 3006;
const SERVICE_NAME = 'reports-service';

class ReportsService {
  private app: express.Application;
  private server: any;

  constructor() {
    this.app = express();
    this.setupApp();
  }

  private setupApp(): void {
    // Setup middleware
    setupMiddleware(this.app);

    // Setup routes
    setupRoutes(this.app);

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        service: SERVICE_NAME,
        version: '1.0.0',
        status: 'running',
        timestamp: new Date(),
        endpoints: {
          health: '/health',
          api: '/api/reports',
          metrics: '/api/reports/metrics'
        }
      });
    });

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({
        success: false,
        error: `Endpoint not found: ${req.method} ${req.originalUrl}`,
        service: SERVICE_NAME,
        timestamp: new Date()
      });
    });
  }

  public async start(): Promise<void> {
    try {
      // Start server
      this.server = this.app.listen(PORT, () => {
        logger.info(`${SERVICE_NAME} started successfully`, {
          port: PORT,
          environment: process.env.NODE_ENV || 'development',
          timestamp: new Date(),
          pid: process.pid
        });
      });

      // Graceful shutdown handlers
      this.setupGracefulShutdown();

    } catch (error) {
      logger.error('Failed to start reports service', error);
      process.exit(1);
    }
  }

  private setupGracefulShutdown(): void {
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}, starting graceful shutdown...`);
      
      if (this.server) {
        this.server.close(() => {
          logger.info('HTTP server closed');
          process.exit(0);
        });
      }
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGQUIT', () => shutdown('SIGQUIT'));
  }
}

// Start the service
const service = new ReportsService();

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Promise Rejection', { reason, promise });
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', error);
  process.exit(1);
});

// Start the service
service.start().catch((error) => {
  logger.error('Failed to start service', error);
  process.exit(1);
});

export default service;
