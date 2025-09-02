import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import { logger, createServiceLogger } from '@apent/common';
import { authenticateToken, requirePermission } from '@apent/auth';

// Import route handlers
import purchaseOrderRoutes from './routes/purchaseOrders';
import vendorRoutes from './routes/vendors';
import productRoutes from './routes/products';
import approvalRoutes from './routes/approvals';
import reorderRoutes from './routes/reorders';
import procurementRequestRoutes from './routes/procurementRequests';

// Import middleware
import { errorHandler } from './middleware/errorHandler';
import { validateRequest } from './middleware/validation';

// Import services
import { ReorderService } from './services/reorderService';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const serviceLogger = createServiceLogger('procurement');

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  serviceLogger.info('Request received', {
    method: req.method,
    path: req.path,
    userAgent: req.get('User-Agent'),
    ip: req.ip
  });
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'Procurement Service',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

// API Routes with authentication and authorization
app.use('/api/purchase-orders', authenticateToken, purchaseOrderRoutes);
app.use('/api/vendors', authenticateToken, vendorRoutes);
app.use('/api/products', authenticateToken, productRoutes);
app.use('/api/approvals', authenticateToken, approvalRoutes);
app.use('/api/reorders', authenticateToken, reorderRoutes);
app.use('/api/procurement-requests', authenticateToken, procurementRequestRoutes);

// Error handling
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`
    }
  });
});

// Initialize services
const reorderService = new ReorderService();

// Start automated processes
reorderService.startAutomatedReorderCheck();

app.listen(PORT, () => {
  serviceLogger.info(`Procurement service running on port ${PORT}`);
});

export default app;
