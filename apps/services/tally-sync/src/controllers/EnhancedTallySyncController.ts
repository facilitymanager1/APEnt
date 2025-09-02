/**
 * Enhanced Tally Sync API Controller
 * 
 * Provides REST API endpoints for:
 * - Sales invoice import and management
 * - Ledger balance reconciliation
 * - Real-time sync monitoring
 * - Bulk operations and batch processing
 */

import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import multer from 'multer';
import * as path from 'path';
import { EnhancedTallySyncAgent, TallySalesInvoice, ImportOptions } from './EnhancedTallySyncAgent';
import { TallyConfig } from '../types';

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/',
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
    files: 10 // Maximum 10 files
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.xml', '.json', '.csv'];
    const ext = path.extname(file.originalname).toLowerCase();
    
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only XML, JSON, and CSV files are allowed.'));
    }
  }
});

// ================================
// API CONTROLLER CLASS
// ================================

export class EnhancedTallySyncController {
  private agent: EnhancedTallySyncAgent;
  private router: Router;

  constructor(config: TallyConfig) {
    this.agent = new EnhancedTallySyncAgent(config);
    this.router = Router();
    this.setupRoutes();
    this.setupEventListeners();
  }

  /**
   * Initialize the agent
   */
  async initialize(): Promise<void> {
    await this.agent.initialize();
  }

  /**
   * Get the Express router
   */
  getRouter(): Router {
    return this.router;
  }

  /**
   * Setup API routes
   */
  private setupRoutes(): void {
    // ================================
    // STATUS & HEALTH ENDPOINTS
    // ================================

    /**
     * GET /status - Get agent status
     */
    this.router.get('/status', this.getStatus.bind(this));

    /**
     * GET /health - Health check
     */
    this.router.get('/health', this.healthCheck.bind(this));

    // ================================
    // SALES INVOICE ENDPOINTS
    // ================================

    /**
     * POST /invoices/import - Import single sales invoice
     */
    this.router.post('/invoices/import',
      [
        body('invoiceNumber').notEmpty().withMessage('Invoice number is required'),
        body('customerName').notEmpty().withMessage('Customer name is required'),
        body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
        body('totalAmount').isFloat({ gt: 0 }).withMessage('Total amount must be greater than 0')
      ],
      this.importSalesInvoice.bind(this)
    );

    /**
     * POST /invoices/bulk-import - Bulk import sales invoices
     */
    this.router.post('/invoices/bulk-import',
      [
        body('invoices').isArray({ min: 1 }).withMessage('At least one invoice is required'),
        body('options.batchSize').optional().isInt({ min: 1, max: 100 }),
        body('options.skipErrors').optional().isBoolean()
      ],
      this.bulkImportSalesInvoices.bind(this)
    );

    /**
     * POST /invoices/import-xml - Import from XML file
     */
    this.router.post('/invoices/import-xml',
      upload.single('xmlFile'),
      this.importFromXML.bind(this)
    );

    /**
     * POST /invoices/import-multiple-xml - Import from multiple XML files
     */
    this.router.post('/invoices/import-multiple-xml',
      upload.array('xmlFiles', 10),
      this.importFromMultipleXML.bind(this)
    );

    // ================================
    // RECONCILIATION ENDPOINTS
    // ================================

    /**
     * POST /reconciliation/start - Start ledger reconciliation
     */
    this.router.post('/reconciliation/start',
      [
        body('asOfDate').optional().isISO8601(),
        body('ledgerNames').optional().isArray(),
        body('toleranceAmount').optional().isFloat({ min: 0 })
      ],
      this.startReconciliation.bind(this)
    );

    /**
     * POST /reconciliation/ledger - Reconcile specific ledger
     */
    this.router.post('/reconciliation/ledger',
      [
        body('ledgerName').notEmpty().withMessage('Ledger name is required'),
        body('expectedBalance').isFloat().withMessage('Expected balance must be a number')
      ],
      this.reconcileSpecificLedger.bind(this)
    );

    /**
     * GET /reconciliation/balances - Get ledger balances
     */
    this.router.get('/reconciliation/balances',
      [
        query('asOfDate').optional().isISO8601(),
        query('ledgerNames').optional().isString()
      ],
      this.getLedgerBalances.bind(this)
    );

    // ================================
    // UTILITY ENDPOINTS
    // ================================

    /**
     * POST /test-connection - Test Tally connection
     */
    this.router.post('/test-connection', this.testConnection.bind(this));

    /**
     * GET /company-info - Get Tally company information
     */
    this.router.get('/company-info', this.getCompanyInfo.bind(this));

    /**
     * POST /validate-invoice - Validate invoice data
     */
    this.router.post('/validate-invoice',
      [
        body('invoiceData').notEmpty().withMessage('Invoice data is required')
      ],
      this.validateInvoice.bind(this)
    );
  }

  /**
   * Setup event listeners for real-time updates
   */
  private setupEventListeners(): void {
    this.agent.on('initialized', (data) => {
      console.log('✅ Tally Sync Agent initialized:', data);
    });

    this.agent.on('invoiceImported', (data) => {
      console.log('📄 Invoice imported:', data.invoice.invoiceNumber);
    });

    this.agent.on('invoiceImportError', (data) => {
      console.error('❌ Invoice import error:', data.invoice.invoiceNumber, data.error);
    });

    this.agent.on('bulkImportCompleted', (data) => {
      console.log('📦 Bulk import completed:', `${data.successful}/${data.total} invoices`);
    });

    this.agent.on('reconciliationCompleted', (data) => {
      console.log('⚖️ Reconciliation completed:', `${data.reconciliationAccuracy.toFixed(2)}% accuracy`);
    });
  }

  // ================================
  // ROUTE HANDLERS
  // ================================

  /**
   * Get agent status
   */
  private async getStatus(req: Request, res: Response): Promise<void> {
    try {
      const status = this.agent.getStatus();
      
      res.json({
        success: true,
        data: {
          ...status,
          uptime: process.uptime(),
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to get status',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Health check
   */
  private async healthCheck(req: Request, res: Response): Promise<void> {
    try {
      const status = this.agent.getStatus();
      
      if (status.isConnected) {
        res.json({
          success: true,
          status: 'healthy',
          message: 'Tally Sync Agent is running and connected'
        });
      } else {
        res.status(503).json({
          success: false,
          status: 'unhealthy',
          message: 'Tally Sync Agent is not connected'
        });
      }
    } catch (error) {
      res.status(503).json({
        success: false,
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Import single sales invoice
   */
  private async importSalesInvoice(req: Request, res: Response): Promise<void> {
    try {
      // Validate request
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errors.array()
        });
        return;
      }

      const invoiceData: TallySalesInvoice = {
        ...req.body,
        id: req.body.id || `INV_${Date.now()}`,
        createdAt: new Date(),
        syncStatus: 'PENDING'
      };

      const options: ImportOptions = {
        validateData: req.body.validateData !== false,
        autoCreateLedgers: req.body.autoCreateLedgers === true,
        autoCreateItems: req.body.autoCreateItems === true,
        overwriteExisting: req.body.overwriteExisting === true
      };

      const result = await this.agent.importSalesInvoice(invoiceData, options);

      res.json({
        success: true,
        data: result,
        message: result.success ? 'Invoice imported successfully' : 'Invoice import failed'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to import sales invoice',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Bulk import sales invoices
   */
  private async bulkImportSalesInvoices(req: Request, res: Response): Promise<void> {
    try {
      // Validate request
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errors.array()
        });
        return;
      }

      const invoices: TallySalesInvoice[] = req.body.invoices.map((inv: any, index: number) => ({
        ...inv,
        id: inv.id || `BULK_INV_${Date.now()}_${index}`,
        createdAt: new Date(),
        syncStatus: 'PENDING'
      }));

      const options: ImportOptions = req.body.options || {};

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
        message: `Bulk import completed: ${successCount}/${invoices.length} invoices imported successfully`
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to perform bulk import',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Import from XML file
   */
  private async importFromXML(req: Request, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: 'No XML file provided'
        });
        return;
      }

      const result = await this.agent.importSalesInvoiceFromXML(req.file.path);

      // Clean up uploaded file
      try {
        await import('fs/promises').then(fs => fs.unlink(req.file!.path));
      } catch (cleanupError) {
        console.warn('Failed to clean up uploaded file:', cleanupError);
      }

      res.json({
        success: true,
        data: result,
        message: result.success ? 'Invoice imported from XML successfully' : 'XML import failed'
      });
    } catch (error) {
      // Clean up uploaded file on error
      if (req.file) {
        try {
          await import('fs/promises').then(fs => fs.unlink(req.file!.path));
        } catch (cleanupError) {
          console.warn('Failed to clean up uploaded file:', cleanupError);
        }
      }

      res.status(500).json({
        success: false,
        error: 'Failed to import from XML',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Import from multiple XML files
   */
  private async importFromMultipleXML(req: Request, res: Response): Promise<void> {
    const files = req.files as Express.Multer.File[];
    
    try {
      if (!files || files.length === 0) {
        res.status(400).json({
          success: false,
          error: 'No XML files provided'
        });
        return;
      }

      const results = [];

      for (const file of files) {
        try {
          const result = await this.agent.importSalesInvoiceFromXML(file.path);
          results.push({
            filename: file.originalname,
            result
          });
        } catch (error) {
          results.push({
            filename: file.originalname,
            result: {
              success: false,
              message: error instanceof Error ? error.message : 'Unknown error'
            }
          });
        }
      }

      // Clean up uploaded files
      for (const file of files) {
        try {
          await import('fs/promises').then(fs => fs.unlink(file.path));
        } catch (cleanupError) {
          console.warn('Failed to clean up uploaded file:', cleanupError);
        }
      }

      const successCount = results.filter(r => r.result.success).length;

      res.json({
        success: true,
        data: {
          results,
          summary: {
            total: files.length,
            successful: successCount,
            failed: files.length - successCount
          }
        },
        message: `Multiple XML import completed: ${successCount}/${files.length} files imported successfully`
      });
    } catch (error) {
      // Clean up uploaded files on error
      if (files) {
        for (const file of files) {
          try {
            await import('fs/promises').then(fs => fs.unlink(file.path));
          } catch (cleanupError) {
            console.warn('Failed to clean up uploaded file:', cleanupError);
          }
        }
      }

      res.status(500).json({
        success: false,
        error: 'Failed to import multiple XML files',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Start ledger reconciliation
   */
  private async startReconciliation(req: Request, res: Response): Promise<void> {
    try {
      // Validate request
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errors.array()
        });
        return;
      }

      const options = {
        asOfDate: req.body.asOfDate,
        ledgerNames: req.body.ledgerNames,
        toleranceAmount: req.body.toleranceAmount
      };

      const summary = await this.agent.reconcileLedgerBalances(options);

      res.json({
        success: true,
        data: summary,
        message: `Reconciliation completed with ${summary.reconciliationAccuracy.toFixed(2)}% accuracy`
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to start reconciliation',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Reconcile specific ledger
   */
  private async reconcileSpecificLedger(req: Request, res: Response): Promise<void> {
    try {
      // Validate request
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errors.array()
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
  }

  /**
   * Get ledger balances
   */
  private async getLedgerBalances(req: Request, res: Response): Promise<void> {
    try {
      // Validate request
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errors.array()
        });
        return;
      }

      const asOfDate = req.query.asOfDate as string;
      const ledgerNames = req.query.ledgerNames 
        ? (req.query.ledgerNames as string).split(',')
        : undefined;

      const balances = await this.agent.getTallyLedgerBalances(asOfDate);

      // Filter by ledger names if specified
      const filteredBalances = ledgerNames 
        ? balances.filter(b => ledgerNames.includes(b.ledgerName))
        : balances;

      res.json({
        success: true,
        data: {
          balances: filteredBalances,
          count: filteredBalances.length,
          asOfDate: asOfDate || 'Current'
        },
        message: `Retrieved ${filteredBalances.length} ledger balances`
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to get ledger balances',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Test Tally connection
   */
  private async testConnection(req: Request, res: Response): Promise<void> {
    try {
      const isConnected = await this.agent.testConnection();

      res.json({
        success: true,
        data: {
          isConnected,
          timestamp: new Date().toISOString()
        },
        message: isConnected ? 'Tally connection successful' : 'Tally connection failed'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Connection test failed',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get company information
   */
  private async getCompanyInfo(req: Request, res: Response): Promise<void> {
    try {
      const companyInfo = await this.agent.getCompanyInfo();

      res.json({
        success: true,
        data: companyInfo,
        message: 'Company information retrieved successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to get company info',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Validate invoice data
   */
  private async validateInvoice(req: Request, res: Response): Promise<void> {
    try {
      // Validate request
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errors.array()
        });
        return;
      }

      const invoiceData = req.body.invoiceData;

      // Basic validation
      const validationErrors = [];

      if (!invoiceData.invoiceNumber) {
        validationErrors.push('Invoice number is required');
      }

      if (!invoiceData.customerName) {
        validationErrors.push('Customer name is required');
      }

      if (!invoiceData.items || invoiceData.items.length === 0) {
        validationErrors.push('At least one item is required');
      }

      if (!invoiceData.totalAmount || invoiceData.totalAmount <= 0) {
        validationErrors.push('Total amount must be greater than zero');
      }

      const isValid = validationErrors.length === 0;

      res.json({
        success: true,
        data: {
          isValid,
          errors: validationErrors,
          invoice: invoiceData
        },
        message: isValid ? 'Invoice data is valid' : 'Invoice data validation failed'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to validate invoice',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}

export default EnhancedTallySyncController;
