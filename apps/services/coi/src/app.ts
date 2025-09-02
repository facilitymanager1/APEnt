import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import winston from 'winston';
import coiRoutes from './routes/coiRoutes';
import complianceRoutes from './routes/complianceRoutes';

// Configure logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'coi-service' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

const app = express();
const port = process.env.PORT || 3002;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"]
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// CORS configuration
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || [
    'http://localhost:3000',
    'http://localhost:3001'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-User-ID', 'X-User-Role']
}));

// Request logging
app.use(morgan('combined', {
  stream: {
    write: (message: string) => logger.info(message.trim())
  }
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request timeout middleware
app.use((req, res, next) => {
  req.setTimeout(30000); // 30 seconds timeout
  res.setTimeout(30000);
  next();
});

// Request ID middleware for tracing
app.use((req, res, next) => {
  const requestId = req.headers['x-request-id'] as string || 
    require('crypto').randomUUID();
  req.headers['x-request-id'] = requestId;
  res.setHeader('x-request-id', requestId);
  next();
});

// Health check route
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'COI Management System',
    version: process.env.npm_package_version || '1.0.0',
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// API documentation route
app.get('/docs', (req, res) => {
  res.json({
    name: 'COI Management System API',
    version: '1.0.0',
    description: 'Comprehensive conflict of interest management system with declaration submission, approval workflows, and automated blocking',
    endpoints: {
      declarations: {
        'POST /api/coi/declarations': 'Create new COI declaration',
        'GET /api/coi/declarations/:id': 'Get declaration by ID',
        'PUT /api/coi/declarations/:id': 'Update declaration',
        'POST /api/coi/declarations/:id/submit': 'Submit declaration for approval',
        'GET /api/coi/users/:userId/declarations': 'Get user declarations',
        'POST /api/coi/declarations/query': 'Query declarations'
      },
      approvals: {
        'POST /api/coi/approvals/:workflowId/process': 'Process approval action',
        'GET /api/coi/users/:userId/pending-approvals': 'Get pending approvals',
        'GET /api/coi/declarations/:declarationId/workflow': 'Get workflow for declaration'
      },
      monitoring: {
        'POST /api/coi/monitoring/:userId/initialize': 'Initialize monitoring',
        'POST /api/coi/users/:userId/scan-conflicts': 'Scan for conflicts',
        'POST /api/coi/scan-all-conflicts': 'Scan all users',
        'POST /api/coi/analyze-transaction': 'Analyze transaction for conflicts',
        'GET /api/coi/users/:userId/potential-conflicts': 'Get potential conflicts',
        'POST /api/coi/conflicts/:conflictId/investigate': 'Investigate conflict',
        'POST /api/coi/conflicts/:conflictId/resolve': 'Resolve conflict'
      },
      blocking: {
        'POST /api/coi/evaluate-operation': 'Evaluate operation for blocking',
        'POST /api/coi/check-undisclosed-conflicts': 'Check for undisclosed conflicts',
        'POST /api/coi/blocking-rules': 'Create blocking rule',
        'GET /api/coi/users/:userId/active-blocks': 'Get active blocks',
        'POST /api/coi/blocks/:blockId/override': 'Override block'
      },
      compliance: {
        'GET /api/compliance/rules': 'Get all compliance rules',
        'POST /api/compliance/rules': 'Create compliance rule',
        'POST /api/compliance/evaluate': 'Evaluate transaction compliance',
        'GET /api/compliance/checklists': 'Get pre-disbursement checklists',
        'POST /api/compliance/checklists/execute': 'Execute checklist',
        'POST /api/compliance/incentives/process': 'Process incentive with compliance',
        'GET /api/compliance/incentives/transactions': 'Get incentive transactions',
        'POST /api/compliance/demo/full-process': 'Full compliance demo'
      },
      dashboard: {
        'GET /api/coi/statistics': 'Get COI statistics',
        'GET /api/coi/users/:userId/dashboard': 'Get user dashboard'
      }
    },
    features: [
      'Declaration Management with Risk Assessment',
      'Multi-Step Approval Workflows',
      'Automated Conflict Detection',
      'Real-time Transaction Monitoring',
      'Configurable Blocking Rules',
      'Pre-Disbursement Compliance Checklists',
      'Incentive Amount Caps and Thresholds',
      'Dual Approval Requirements',
      'Automatic Alerting System',
      'Compliance Reporting and Analytics',
      'User Dashboard and Notifications',
      'Audit Trail Integration'
    ]
  });
});

// Mount COI routes
app.use('/api/coi', coiRoutes);

// Mount Compliance routes
app.use('/api/compliance', complianceRoutes);

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  const requestId = req.headers['x-request-id'];
  
  logger.error('Unhandled error', {
    error: err.message,
    stack: err.stack,
    requestId,
    method: req.method,
    url: req.url,
    body: req.body,
    params: req.params,
    query: req.query
  });

  res.status(err.status || 500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong',
    requestId,
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use((req: express.Request, res: express.Response) => {
  const requestId = req.headers['x-request-id'];
  
  logger.warn('Route not found', {
    method: req.method,
    url: req.url,
    requestId
  });

  res.status(404).json({
    error: 'Route not found',
    message: `Cannot ${req.method} ${req.url}`,
    requestId,
    timestamp: new Date().toISOString(),
    availableRoutes: [
      'GET /health',
      'GET /docs',
      'POST /api/coi/declarations',
      'GET /api/coi/statistics',
      'GET /api/coi/users/:userId/dashboard'
    ]
  });
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

// Start server
app.listen(port, () => {
  logger.info(`COI Management Service started on port ${port}`, {
    port,
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
  
  console.log(`
🚀 COI Management System is running!
📍 Server: http://localhost:${port}
📖 API Docs: http://localhost:${port}/docs
🔍 Health Check: http://localhost:${port}/health
🎯 Main API: http://localhost:${port}/api/coi

Key Features:
✅ Declaration Management
✅ Approval Workflows  
✅ Conflict Detection
✅ Automated Blocking
✅ Compliance Dashboard
✅ Audit Integration
  `);
});

export default app;
