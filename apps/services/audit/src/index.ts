import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { logger } from './lib/common';
import rcaRoutes from './routes/rca';
import auditLogRoutes from './routes/auditLog';
import { errorHandler } from './middleware/errorHandler';

const app = express();
const port = process.env.PORT || 3006;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req: Request, res: Response, next: NextFunction) => {
  logger.info(`${req.method} ${req.path}`, {
    userAgent: req.get('user-agent'),
    ip: req.ip,
    userId: req.header('X-User-Id')
  });
  next();
});

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'audit-service',
    version: '1.0.0',
    features: [
      'immutable-audit-log',
      'hash-chained-integrity',
      'root-cause-analysis',
      'compliance-tracking'
    ]
  });
});

// Routes
app.use('/api/rca', rcaRoutes);
app.use('/api/audit', auditLogRoutes);

// 404 handler
app.use('*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    path: req.originalUrl
  });
});

// Error handler
app.use(errorHandler);

// Start server (only if not in test environment)
if (process.env.NODE_ENV !== 'test') {
  const server = app.listen(port, () => {
    logger.info(`🔍 Audit RCA Service listening on port ${port}`);
    logger.info(`📊 RCA Engine initialized and monitoring for failures`);
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down gracefully');
    server.close(() => {
      logger.info('Server closed');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    logger.info('SIGINT received, shutting down gracefully');
    server.close(() => {
      logger.info('Server closed');
      process.exit(0);
    });
  });
}

export default app;
