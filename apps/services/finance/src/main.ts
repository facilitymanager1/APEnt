import express from 'express';
import { createServiceLogger } from '@apent/common';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { notFoundHandler } from './middleware/notFoundHandler';
import apiRoutes from './routes';
import bankingRoutes from './routes/banking.routes';

const app = express();
const logger = createServiceLogger('finance-service');

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

// Health check endpoint (no auth required for monitoring)
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'finance',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

// API Routes
app.use('/api/v1', apiRoutes);
app.use('/api/v1/banking', bankingRoutes);

// Webhook routes (no auth required for external webhooks)
app.use('/webhooks/banking', bankingRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 3002;

app.listen(PORT, () => {
  logger.info(`Finance service started successfully`, {
    port: PORT,
    environment: process.env.NODE_ENV || 'development',
    endpoints: {
      health: '/health',
      api: '/api/v1',
      invoices: '/api/v1/invoices',
      payments: '/api/v1/payments',
      banking: '/api/v1/banking',
      webhooks: '/webhooks/banking'
    },
    features: [
      'Invoice creation and management',
      'Payment processing',
      'Tax calculations (GST/TDS)',
      'Payment scheduling',
      'Multi-provider banking (HDFC/BoB)',
      'Unified banking interface',
      'Virtual accounts',
      'Tax challan generation',
      'Statement downloads',
      'Banking webhooks',
      'Journal entry automation'
    ]
  });
});

export default app;
