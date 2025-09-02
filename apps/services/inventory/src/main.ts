import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { createServiceLogger } from '@apent/common';

// Import route handlers
import grnRoutes from './routes/grn';
import stockRoutes from './routes/stock';
import batchRoutes from './routes/batch';
import adjustmentRoutes from './routes/adjustment';
import lookupRoutes from './routes/lookup';
import expiryRoutes from './routes/expiry';
import movementRoutes from './routes/movement';
import cycleCountRoutes from './routes/cycleCount';

// Import middleware
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';

// Import services for initialization
import { ExpiryTrackingService } from './services/expiryTrackingService';
import { StockLevelMonitoringService } from './services/stockLevelMonitoringService';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3003;
const serviceLogger = createServiceLogger('inventory');

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(compression());

// Logging middleware
app.use(morgan('combined', { stream: { write: (message) => serviceLogger.info(message.trim()) } }));
app.use(requestLogger);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'Inventory Management Service',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    features: [
      'GRN (Goods Receipt Note) Entry',
      'Stock Adjustments',
      'Real-time Inventory Lookup',
      'Expiry Tracking',
      'Batch Handling with FIFO Logic',
      'Discrepancy Management',
      'Cycle Counting',
      'Stock Movement Tracking'
    ],
    configuration: {
      fifoEnabled: process.env.FIFO_ENABLED !== 'false',
      batchTrackingEnabled: process.env.BATCH_TRACKING_ENABLED !== 'false',
      expiryTrackingEnabled: process.env.EXPIRY_TRACKING_ENABLED !== 'false',
      autoAlertsEnabled: process.env.AUTO_ALERTS_ENABLED !== 'false'
    }
  });
});

// API Routes
app.use('/api/grn', grnRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/batches', batchRoutes);
app.use('/api/adjustments', adjustmentRoutes);
app.use('/api/lookup', lookupRoutes);
app.use('/api/expiry', expiryRoutes);
app.use('/api/movements', movementRoutes);
app.use('/api/cycle-counts', cycleCountRoutes);

// API status endpoint
app.get('/api/status', (req, res) => {
  res.json({
    success: true,
    message: 'Inventory service is running',
    endpoints: {
      // GRN Management
      'POST /api/grn': 'Create new GRN',
      'GET /api/grn': 'List GRNs with filtering',
      'GET /api/grn/:id': 'Get GRN details',
      'PUT /api/grn/:id': 'Update GRN',
      'POST /api/grn/:id/complete': 'Complete GRN and post to inventory',
      'GET /api/grn/:id/discrepancies': 'Get GRN discrepancies',
      
      // Stock Management
      'GET /api/stock/summary': 'Get inventory summary',
      'GET /api/stock/alerts': 'Get stock alerts',
      'POST /api/stock/reserve': 'Reserve stock',
      'POST /api/stock/release': 'Release reserved stock',
      'POST /api/stock/allocate': 'Allocate stock (FIFO)',
      
      // Batch Management
      'GET /api/batches': 'List batches with filtering',
      'GET /api/batches/:id': 'Get batch details',
      'PUT /api/batches/:id/status': 'Update batch status',
      'GET /api/batches/expiring': 'Get expiring batches',
      
      // Stock Adjustments
      'POST /api/adjustments': 'Create stock adjustment',
      'GET /api/adjustments': 'List adjustments',
      'GET /api/adjustments/:id': 'Get adjustment details',
      'POST /api/adjustments/:id/approve': 'Approve adjustment',
      'POST /api/adjustments/:id/post': 'Post adjustment to inventory',
      
      // Real-time Lookup
      'GET /api/lookup/product/:productId': 'Real-time product inventory lookup',
      'GET /api/lookup/location/:locationCode': 'Lookup by location',
      'GET /api/lookup/batch/:batchNumber': 'Lookup by batch',
      'POST /api/lookup/availability': 'Check availability for multiple products',
      
      // Expiry Tracking
      'GET /api/expiry/dashboard': 'Expiry tracking dashboard',
      'GET /api/expiry/alerts': 'Get expiry alerts',
      'GET /api/expiry/report': 'Generate expiry report',
      'POST /api/expiry/action': 'Take action on expiring items',
      
      // Movement Tracking
      'GET /api/movements': 'List stock movements',
      'GET /api/movements/product/:productId': 'Get product movement history',
      'POST /api/movements/transfer': 'Create stock transfer',
      
      // Cycle Counting
      'POST /api/cycle-counts': 'Create cycle count schedule',
      'GET /api/cycle-counts': 'List cycle counts',
      'POST /api/cycle-counts/:id/count': 'Record count',
      'POST /api/cycle-counts/:id/complete': 'Complete cycle count'
    }
  });
});

// Error handling middleware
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

// Initialize background services
const initializeServices = async () => {
  try {
    // Initialize expiry tracking service
    const expiryService = new ExpiryTrackingService();
    await expiryService.startMonitoring();
    
    // Initialize stock level monitoring
    const stockMonitoringService = new StockLevelMonitoringService();
    await stockMonitoringService.startMonitoring();
    
    serviceLogger.info('Background services initialized successfully');
  } catch (error) {
    serviceLogger.error('Failed to initialize background services', { error });
  }
};

// Start server
app.listen(PORT, async () => {
  serviceLogger.info(`Inventory service running on port ${PORT}`);
  serviceLogger.info('Available features:', {
    grnEntry: 'Complete GRN entry with quality checks and discrepancy management',
    stockAdjustment: 'Physical and system stock adjustments with approval workflows',
    realTimeLookup: 'Real-time inventory lookup with location and batch details',
    expiryTracking: 'Automated expiry tracking with alerts and actions',
    batchHandling: 'Complete batch lifecycle management with FIFO consumption',
    discrepancyFlags: 'Comprehensive discrepancy detection and resolution',
    stockMovements: 'Complete audit trail of all stock movements',
    cycleCounting: 'Scheduled and ad-hoc cycle counting with variance analysis'
  });
  
  // Initialize background services
  await initializeServices();
});

export default app;
