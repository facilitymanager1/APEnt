import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { DatabaseService } from './services/database';
import { migrationService } from './services/migration';
import authRoutes from './routes/auth';
import BoBPaymentAdapter from './services/bob-payment-adapter';
import BoBTestFlowService from './services/bob-test-flow';
import { BoBReconciliationLoggingService } from './services/bob-reconciliation-logging';
import RBACService from './services/rbac';
import createBoBPaymentRoutes from './routes/bob-payments-simple';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// ================================
// SECURITY MIDDLEWARE
// ================================

// Security headers
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
        },
    },
    crossOriginEmbedderPolicy: false
}));

// CORS configuration
app.use(cors({
    origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000', 'http://localhost:4200'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    credentials: true,
    maxAge: 86400 // 24 hours
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // Limit each IP to 1000 requests per windowMs
    message: {
        error: 'Too many requests from this IP, please try again later.',
        retryAfter: '15 minutes'
    },
    standardHeaders: true,
    legacyHeaders: false,
    // Skip rate limiting for health checks
    skip: (req) => req.path === '/health' || req.path === '/api/health'
});

app.use('/api/', limiter);

// Stricter rate limiting for auth endpoints
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 50, // Limit each IP to 50 requests per windowMs for auth
    message: {
        error: 'Too many authentication attempts, please try again later.',
        retryAfter: '15 minutes'
    },
    standardHeaders: true,
    legacyHeaders: false
});

app.use('/api/auth', authLimiter);

// ================================
// GENERAL MIDDLEWARE
// ================================

// Compression
app.use(compression({
    filter: (req, res) => {
        if (req.headers['x-no-compression']) {
            return false;
        }
        return compression.filter(req, res);
    }
}));

// Request logging
app.use(morgan('combined', {
    skip: (req) => process.env.NODE_ENV === 'test'
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ================================
// HEALTH CHECK ENDPOINTS
// ================================

// Basic health check
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        version: process.env.npm_package_version || '1.0.0'
    });
});

// Detailed system health check
app.get('/api/health', async (req, res) => {
    try {
        const dbStatus = await migrationService.getDatabaseStatus();
        
        res.status(200).json({
            status: 'healthy',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            version: process.env.npm_package_version || '1.0.0',
            environment: process.env.NODE_ENV || 'development',
            database: dbStatus,
            memory: {
                used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
                total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
                external: Math.round(process.memoryUsage().external / 1024 / 1024)
            }
        });
    } catch (error) {
        res.status(503).json({
            status: 'unhealthy',
            timestamp: new Date().toISOString(),
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});

// ================================
// API ROUTES
// ================================

// Authentication routes
app.use('/api/auth', authRoutes);

// Initialize BoB services and routes
let bobPaymentRoutes: express.Router | null = null;

async function initializeBoBServices(): Promise<void> {
    try {
        const db = DatabaseService.getInstance();
        
        // Initialize BoB services with sandbox credentials
        const bobCredentials = {
            clientId: process.env.BOB_CLIENT_ID || 'sandbox_client_id',
            clientSecret: process.env.BOB_CLIENT_SECRET || 'sandbox_client_secret',
            username: process.env.BOB_USERNAME || 'sandbox_user',
            password: process.env.BOB_PASSWORD || 'sandbox_pass',
            baseUrl: process.env.BOB_BASE_URL || 'https://sandbox-api.bankofbaroda.co.in',
            sandboxMode: process.env.NODE_ENV !== 'production'
        };
        
        const paymentAdapter = new BoBPaymentAdapter(bobCredentials);
        await paymentAdapter.initialize();
        
        const testFlowService = new BoBTestFlowService(paymentAdapter, db);
        await testFlowService.initialize();
        
        const loggingService = new BoBReconciliationLoggingService(db);
        await loggingService.initialize();
        
        const rbacService = new RBACService();
        await rbacService.initialize(db);
        
        // Create BoB payment routes
        bobPaymentRoutes = createBoBPaymentRoutes(
            db,
            paymentAdapter,
            testFlowService,
            loggingService,
            rbacService
        );
        
        // Mount BoB routes
        app.use('/api/bob', bobPaymentRoutes);
        
        console.log('✅ BoB Payment services initialized');
    } catch (error) {
        console.error('❌ Failed to initialize BoB services:', error);
        if (process.env.NODE_ENV === 'production') {
            throw error;
        }
    }
}

// API root endpoint
app.get('/api', (req, res) => {
    res.json({
        message: 'APEnt API Server',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        endpoints: {
            health: '/health',
            auth: '/api/auth',
            bob: '/api/bob',
            docs: '/api/docs'
        }
    });
});

// ================================
// ERROR HANDLING
// ================================

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: `Route ${req.originalUrl} not found`,
        timestamp: new Date().toISOString()
    });
});

// Global error handler
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('💥 Server error:', error);
    
    // Don't send error details in production
    const isDevelopment = process.env.NODE_ENV !== 'production';
    
    res.status(error.status || 500).json({
        error: 'Internal Server Error',
        message: isDevelopment ? error.message : 'Something went wrong',
        timestamp: new Date().toISOString(),
        ...(isDevelopment && { stack: error.stack })
    });
});

// ================================
// DATABASE INITIALIZATION
// ================================

async function initializeDatabase(): Promise<void> {
    try {
        console.log('🔗 Connecting to database...');
        
        // Test database connection
        const db = DatabaseService.getInstance();
        await db.query('SELECT 1');
        console.log('✅ Database connection established');

        // Run migrations
        console.log('🚀 Running database migrations...');
        await migrationService.migrate();

        // Initialize default data
        console.log('📊 Initializing default data...');
        await migrationService.initializeDefaultData();

        // Initialize BoB services
        console.log('🏦 Initializing BoB Payment services...');
        await initializeBoBServices();

        console.log('🎉 Database and services initialization completed!');
    } catch (error) {
        console.error('❌ Database initialization failed:', error);
        
        if (process.env.NODE_ENV === 'production') {
            console.error('🛑 Exiting due to database initialization failure in production');
            process.exit(1);
        } else {
            console.warn('⚠️  Continuing in development mode despite database initialization failure');
        }
    }
}

// ================================
// SERVER STARTUP
// ================================

async function startServer(): Promise<void> {
    try {
        // Initialize database first
        await initializeDatabase();

        // Start the server
        const server = app.listen(PORT, () => {
            console.log('🚀 APEnt API Server started successfully!');
            console.log(`📍 Server running on port ${PORT}`);
            console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
            console.log(`� API Documentation: http://localhost:${PORT}/api`);
            console.log(`❤️  Health Check: http://localhost:${PORT}/health`);
            console.log('=====================================');
        });

        // Graceful shutdown handling
        process.on('SIGTERM', async () => {
            console.log('🛑 SIGTERM received, shutting down gracefully');
            server.close(() => {
                console.log('✅ Server closed');
                process.exit(0);
            });
        });

        process.on('SIGINT', async () => {
            console.log('🛑 SIGINT received, shutting down gracefully');
            server.close(() => {
                console.log('✅ Server closed');
                process.exit(0);
            });
        });

        // Handle uncaught exceptions
        process.on('uncaughtException', (error) => {
            console.error('🚨 Uncaught Exception:', error);
            if (process.env.NODE_ENV === 'production') {
                process.exit(1);
            }
        });

        process.on('unhandledRejection', (reason, promise) => {
            console.error('🚨 Unhandled Rejection at:', promise, 'reason:', reason);
            if (process.env.NODE_ENV === 'production') {
                process.exit(1);
            }
        });

    } catch (error) {
        console.error('💥 Failed to start server:', error);
        process.exit(1);
    }
}

// Start the server
if (require.main === module) {
    startServer();
}

export default app;
