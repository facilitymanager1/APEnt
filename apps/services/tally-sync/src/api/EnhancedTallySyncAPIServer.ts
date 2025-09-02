/**
 * Enhanced Tally Sync API Server
 * 
 * Provides REST API endpoints for Tally ERP integration with:
 * - Sales invoice import and synchronization
 * - Ledger balance reconciliation
 * - Real-time monitoring and status updates
 */

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { EnhancedTallySyncAgent, TallySalesInvoice } from '../services/EnhancedTallySyncAgent';
import { TallyConfig } from '../types';

// Simple logger
const logger = {
  info: (message: string, meta?: any) => console.log(`[INFO] ${message}`, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[DEBUG] ${message}`, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[WARN] ${message}`, meta || ''),
  error: (message: string, meta?: any) => console.error(`[ERROR] ${message}`, meta || '')
};

// ================================
// API SERVER CLASS
// ================================

export class TallySyncAPIServer {
  private app: express.Application;
  private agent: EnhancedTallySyncAgent;
  private config: TallyConfig;

  constructor(config: TallyConfig) {
    this.config = config;
    this.app = express();
    this.agent = new EnhancedTallySyncAgent(config);
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
    this.setupEventListeners();
  }

  /**
   * Setup middleware
   */
  private setupMiddleware(): void {
    // Security
    this.app.use(helmet());
    
    // CORS
    this.app.use(cors({
      origin: ['http://localhost:3000', 'http://localhost:4200'],
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true
    }));

    // Compression
    this.app.use(compression());

    // Body parsing
    this.app.use(express.json({ limit: '50mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '50mb' }));

    // Request logging
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      logger.info(`${req.method} ${req.path}`, {
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });
      next();
    });
  }

  /**
   * Setup API routes
   */
  private setupRoutes(): void {
    // ================================
    // HEALTH & STATUS ENDPOINTS
    // ================================

    this.app.get('/health', (req: Request, res: Response) => {
      const status = this.agent.getStatus();
      
      res.json({
        success: true,
        status: status.isConnected ? 'healthy' : 'unhealthy',
        data: {
          ...status,
          timestamp: new Date().toISOString(),
          uptime: process.uptime()
        }
      });
    });

    this.app.get('/status', (req: Request, res: Response) => {
      const status = this.agent.getStatus();
      
      res.json({
        success: true,
        data: status
      });
    });

    // ================================
    // CONNECTION ENDPOINTS
    // ================================

    this.app.post('/test-connection', async (req: Request, res: Response) => {
      try {
        const isConnected = await this.agent.testConnection();
        
        res.json({
          success: true,
          data: { isConnected },
          message: isConnected ? 'Connection successful' : 'Connection failed'
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: 'Connection test failed',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    this.app.get('/company-info', async (req: Request, res: Response) => {
      try {
        const companyInfo = await this.agent.getCompanyInfo();
        
        res.json({
          success: true,
          data: companyInfo
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: 'Failed to get company info',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // ================================
    // SALES INVOICE ENDPOINTS
    // ================================

    this.app.post('/invoices/import', async (req: Request, res: Response) => {
      try {
        // Basic validation
        if (!req.body.invoiceNumber || !req.body.customerName || !req.body.items) {
          res.status(400).json({
            success: false,
            error: 'Missing required fields: invoiceNumber, customerName, items'
          });
          return;
        }

        const invoiceData: TallySalesInvoice = {
          id: req.body.id || `INV_${Date.now()}`,
          invoiceNumber: req.body.invoiceNumber,
          invoiceDate: req.body.invoiceDate,
          customerName: req.body.customerName,
          customerCode: req.body.customerCode,
          customerGSTIN: req.body.customerGSTIN,
          items: req.body.items,
          taxDetails: req.body.taxDetails || [],
          totalAmount: req.body.totalAmount,
          taxAmount: req.body.taxAmount || 0,
          finalAmount: req.body.finalAmount,
          reference: req.body.reference,
          dueDate: req.body.dueDate,
          terms: req.body.terms,
          narration: req.body.narration,
          createdBy: req.body.createdBy || 'api',
          createdAt: new Date(),
          syncStatus: 'PENDING'
        };

        const result = await this.agent.importSalesInvoice(invoiceData);

        res.json({
          success: true,
          data: result,
          message: result.success ? 'Invoice imported successfully' : 'Invoice import failed'
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: 'Failed to import invoice',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    this.app.post('/invoices/bulk-import', async (req: Request, res: Response) => {
      try {
        if (!req.body.invoices || !Array.isArray(req.body.invoices)) {
          res.status(400).json({
            success: false,
            error: 'Missing or invalid invoices array'
          });
          return;
        }

        const invoices: TallySalesInvoice[] = req.body.invoices.map((inv: any, index: number) => ({
          id: inv.id || `BULK_${Date.now()}_${index}`,
          invoiceNumber: inv.invoiceNumber,
          invoiceDate: inv.invoiceDate,
          customerName: inv.customerName,
          customerCode: inv.customerCode,
          customerGSTIN: inv.customerGSTIN,
          items: inv.items || [],
          taxDetails: inv.taxDetails || [],
          totalAmount: inv.totalAmount,
          taxAmount: inv.taxAmount || 0,
          finalAmount: inv.finalAmount,
          reference: inv.reference,
          dueDate: inv.dueDate,
          terms: inv.terms,
          narration: inv.narration,
          createdBy: inv.createdBy || 'api',
          createdAt: new Date(),
          syncStatus: 'PENDING'
        }));

        const options = {
          batchSize: req.body.batchSize || 10,
          skipErrors: req.body.skipErrors || false,
          validateData: req.body.validateData !== false
        };

        const results = await this.agent.bulkImportSalesInvoices(invoices, options);
        const successCount = results.filter(r => r.success).length;

        res.json({
          success: true,
          data: {
            results,
            summary: {
              total: invoices.length,
              successful: successCount,
              failed: invoices.length - successCount
            }
          },
          message: `Bulk import completed: ${successCount}/${invoices.length} invoices imported`
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: 'Failed to perform bulk import',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // ================================
    // RECONCILIATION ENDPOINTS
    // ================================

    this.app.post('/reconciliation/start', async (req: Request, res: Response) => {
      try {
        const options = {
          asOfDate: req.body.asOfDate,
          ledgerNames: req.body.ledgerNames,
          toleranceAmount: req.body.toleranceAmount
        };

        const summary = await this.agent.reconcileLedgerBalances(options);

        res.json({
          success: true,
          data: summary,
          message: `Reconciliation completed: ${summary.reconciliationAccuracy.toFixed(2)}% accuracy`
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: 'Failed to start reconciliation',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    this.app.post('/reconciliation/ledger', async (req: Request, res: Response) => {
      try {
        if (!req.body.ledgerName || req.body.expectedBalance === undefined) {
          res.status(400).json({
            success: false,
            error: 'Missing required fields: ledgerName, expectedBalance'
          });
          return;
        }

        const { ledgerName, expectedBalance } = req.body;
        const discrepancy = await this.agent.reconcileSpecificLedger(ledgerName, expectedBalance);

        res.json({
          success: true,
          data: {
            ledgerName,
            expectedBalance,
            discrepancy,
            isReconciled: discrepancy === null
          },
          message: discrepancy === null 
            ? 'Ledger is reconciled' 
            : `Discrepancy found: ${discrepancy.variance} variance`
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: 'Failed to reconcile ledger',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    this.app.get('/reconciliation/balances', async (req: Request, res: Response) => {
      try {
        const asOfDate = req.query.asOfDate as string;
        const balances = await this.agent.getTallyLedgerBalances(asOfDate);

        res.json({
          success: true,
          data: {
            balances,
            count: balances.length,
            asOfDate: asOfDate || 'Current'
          },
          message: `Retrieved ${balances.length} ledger balances`
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: 'Failed to get ledger balances',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // ================================
    // UTILITY ENDPOINTS
    // ================================

    this.app.post('/validate-invoice', (req: Request, res: Response) => {
      try {
        const invoiceData = req.body.invoiceData;
        const errors = [];

        if (!invoiceData.invoiceNumber) errors.push('Invoice number is required');
        if (!invoiceData.customerName) errors.push('Customer name is required');
        if (!invoiceData.items || invoiceData.items.length === 0) errors.push('At least one item is required');
        if (!invoiceData.totalAmount || invoiceData.totalAmount <= 0) errors.push('Total amount must be greater than zero');

        const isValid = errors.length === 0;

        res.json({
          success: true,
          data: {
            isValid,
            errors,
            invoice: invoiceData
          },
          message: isValid ? 'Invoice is valid' : 'Invoice validation failed'
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: 'Failed to validate invoice',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // Root endpoint
    this.app.get('/', (req: Request, res: Response) => {
      res.json({
        success: true,
        message: 'Enhanced Tally Sync API Server',
        version: '2.0.0',
        endpoints: {
          health: '/health',
          status: '/status',
          testConnection: 'POST /test-connection',
          companyInfo: '/company-info',
          importInvoice: 'POST /invoices/import',
          bulkImportInvoices: 'POST /invoices/bulk-import',
          startReconciliation: 'POST /reconciliation/start',
          reconcileLedger: 'POST /reconciliation/ledger',
          getLedgerBalances: '/reconciliation/balances',
          validateInvoice: 'POST /validate-invoice'
        }
      });
    });
  }

  /**
   * Setup error handling
   */
  private setupErrorHandling(): void {
    // 404 handler
    this.app.use((req: Request, res: Response) => {
      res.status(404).json({
        success: false,
        error: 'Not Found',
        message: `Route ${req.originalUrl} not found`
      });
    });

    // Global error handler
    this.app.use((error: any, req: Request, res: Response, next: NextFunction) => {
      logger.error('Server error:', error);
      
      res.status(error.status || 500).json({
        success: false,
        error: 'Internal Server Error',
        message: process.env.NODE_ENV !== 'production' ? error.message : 'Something went wrong'
      });
    });
  }

  /**
   * Setup event listeners
   */
  private setupEventListeners(): void {
    this.agent.on('initialized', (data: any) => {
      logger.info('✅ Tally Sync Agent initialized', data);
    });

    this.agent.on('invoiceImported', (data: any) => {
      logger.info(`📄 Invoice imported: ${data.invoice.invoiceNumber}`);
    });

    this.agent.on('invoiceImportError', (data: any) => {
      logger.error(`❌ Invoice import error: ${data.invoice.invoiceNumber}`, data.error);
    });

    this.agent.on('bulkImportCompleted', (data: any) => {
      logger.info(`📦 Bulk import completed: ${data.successful}/${data.total} invoices`);
    });

    this.agent.on('reconciliationCompleted', (data: any) => {
      logger.info(`⚖️ Reconciliation completed: ${data.reconciliationAccuracy.toFixed(2)}% accuracy`);
    });
  }

  /**
   * Initialize and start the server
   */
  async start(port: number = 3002): Promise<void> {
    try {
      // Initialize the Tally sync agent
      await this.agent.initialize();

      // Start the Express server
      this.app.listen(port, () => {
        logger.info(`🚀 Enhanced Tally Sync API Server started`);
        logger.info(`📍 Server running on port ${port}`);
        logger.info(`🌍 Health check: http://localhost:${port}/health`);
        logger.info(`📚 API docs: http://localhost:${port}/`);
        logger.info('=====================================');
      });
    } catch (error) {
      logger.error('💥 Failed to start server:', error);
      throw error;
    }
  }

  /**
   * Get the Express app instance
   */
  getApp(): express.Application {
    return this.app;
  }
}

export default TallySyncAPIServer;
