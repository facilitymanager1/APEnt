import express from 'express';
import dotenv from 'dotenv';
import { createServiceLogger } from '@apent/common';

// Import route handlers
import purchaseOrderRoutes from './routes/purchaseOrders';
import purchaseOrderAdvancedRoutes from './routes/purchaseOrdersAdvanced';
import purchaseOrderIntegrationRoutes from './routes/purchaseOrderIntegration';
import dualApprovalRoutes from './routes/dualApproval';
import vendorRoutes from './routes/vendors';
import productRoutes from './routes/products';
import approvalRoutes from './routes/approvals';
import reorderRoutes from './routes/reorders';
import procurementRequestRoutes from './routes/procurementRequests';

// Import middleware
import { errorHandler } from './middleware/errorHandler';

// Import services
import { ReorderService } from './services/reorderService';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const serviceLogger = createServiceLogger('procurement');

// Middleware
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
    version: process.env.npm_package_version || '1.0.0',
    features: [
      'Purchase Order Management',
      'Advanced Purchase Order Creation with Validation',
      'Dual Approval Workflow with Digital Signatures', 
      'Comprehensive Validation and Business Rules',
      'Vendor Comparison',
      'Auto-reorder Suggestions',
      'Approval Workflows with Digital Signatures',
      'Procurement Request Processing'
    ]
  });
});

// API Routes
app.use('/api/purchase-orders', purchaseOrderRoutes);
app.use('/api/purchase-orders-advanced', purchaseOrderAdvancedRoutes);
app.use('/api/purchase-orders-integration', purchaseOrderIntegrationRoutes);
app.use('/api/dual-approval', dualApprovalRoutes);
app.use('/api/vendors', vendorRoutes);
app.use('/api/products', productRoutes);
app.use('/api/approvals', approvalRoutes);
app.use('/api/reorders', reorderRoutes);
app.use('/api/procurement-requests', procurementRequestRoutes);

// API status endpoint
app.get('/api/status', (req, res) => {
  res.json({
    success: true,
    message: 'Procurement service is running',
    endpoints: {
      'POST /api/purchase-orders': 'Create purchase order',
      'POST /api/purchase-orders-advanced/create': 'Create purchase order with advanced validation',
      'POST /api/purchase-orders-integration/create-advanced': 'Create purchase order with dual approval flow',
      'GET /api/purchase-orders-integration/:id/status': 'Get detailed purchase order status',
      'POST /api/purchase-orders-integration/:id/approve': 'Process purchase order approval',
      'GET /api/purchase-orders-integration/pending-approvals': 'Get pending approvals for user',
      'POST /api/dual-approval/process': 'Process dual approval workflow',
      'POST /api/dual-approval/delegate': 'Delegate approval to another user',
      'GET /api/purchase-orders': 'List purchase orders',
      'GET /api/purchase-orders/:id': 'Get purchase order details',
      'POST /api/purchase-orders/:id/submit': 'Submit for approval',
      'POST /api/vendors/compare': 'Compare vendors for product',
      'POST /api/vendors/compare-multiple': 'Compare vendors for multiple products',
      'GET /api/products': 'List products',
      'POST /api/reorders/generate': 'Generate reorder suggestions',
      'GET /api/reorders/pending': 'Get pending reorder suggestions',
      'POST /api/approvals/:purchaseOrderId/approve': 'Process approval',
      'POST /api/procurement-requests': 'Create procurement request',
      'POST /api/procurement-requests/:id/convert-to-po': 'Convert to purchase order'
    }
  });
});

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
try {
  reorderService.startAutomatedReorderCheck();
  serviceLogger.info('Automated reorder service started');
} catch (error) {
  serviceLogger.error('Failed to start automated reorder service', { error });
}

app.listen(PORT, () => {
  serviceLogger.info(`Procurement service running on port ${PORT}`);
  serviceLogger.info('Available features:', {
    purchaseOrders: 'Create, manage, and approve purchase orders',
    advancedValidation: 'Comprehensive purchase order validation with business rules',
    dualApprovalWorkflow: 'Multi-stage approval process with digital signatures',
    vendorComparison: 'Compare vendors and get recommendations',
    autoReorder: 'Automated reorder suggestions based on thresholds',
    digitalSignatures: 'Digital signature support for approvals',
    auditTrail: 'Complete audit trail and compliance tracking',
    rollbackSupport: 'Transaction rollback on validation or approval failures'
  });
});

export default app;
