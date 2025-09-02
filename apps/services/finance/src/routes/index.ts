import express from 'express';
import invoicesRouter from './invoices';
import paymentsRouter from './payments';
import { bankOfBarodaRoutes } from './bankOfBaroda';

const router = express.Router();

// Mount route modules
router.use('/invoices', invoicesRouter);
router.use('/payments', paymentsRouter);
router.use('/bank-of-baroda', bankOfBarodaRoutes);

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Finance service is healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    modules: {
      invoices: 'enabled',
      payments: 'enabled',
      bankOfBaroda: 'enabled'
    }
  });
});

// API info endpoint
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Finance Service API',
    version: '1.0.0',
    endpoints: {
      invoices: '/api/v1/invoices',
      payments: '/api/v1/payments',
      health: '/api/v1/health'
    },
    features: [
      'Invoice creation and management',
      'Payment processing',
      'Tax calculations (GST/TDS)',
      'Payment scheduling',
      'Bank of Baroda integration',
      'Journal entry automation'
    ]
  });
});

export default router;
