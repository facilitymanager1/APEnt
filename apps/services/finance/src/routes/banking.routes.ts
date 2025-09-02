/**
 * Banking Routes
 * Express routes for the unified banking system
 */

import { Router, Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { logger } from '@apent/common';
import { bankingService } from '../banking';

const router = Router();
const routeLogger = logger.child({ service: 'banking-routes' });

// Validation middleware using Joi
const validate = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error, value } = schema.validate({
      body: req.body,
      params: req.params,
      query: req.query
    });
    
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: error.details
      });
    }
    
    req.body = value.body;
    req.params = value.params;
    req.query = value.query;
    next();
  };
};

// Request logging middleware
router.use((req: Request, res: Response, next: NextFunction) => {
  routeLogger.info('Banking API request', {
    method: req.method,
    path: req.path,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });
  next();
});

// ===================================
// VALIDATION SCHEMAS
// ===================================

const paymentSchema = Joi.object({
  body: Joi.object({
    amount: Joi.number().positive().required(),
    mode: Joi.string().valid('NEFT', 'RTGS', 'IMPS').required(),
    beneficiary: Joi.object({
      name: Joi.string().required(),
      account: Joi.string().min(9).max(18).required(),
      ifsc: Joi.string().pattern(/^[A-Z]{4}0[A-Z0-9]{6}$/).optional()
    }).required(),
    purpose: Joi.string().optional(),
    narration: Joi.string().optional(),
    customerRef: Joi.string().optional(),
    valueDate: Joi.date().optional(),
    urgency: Joi.string().valid('NORMAL', 'HIGH').optional(),
    forceProvider: Joi.string().valid('HDFC', 'BOB').optional(),
    metadata: Joi.object().optional()
  }).required(),
  params: Joi.object().optional(),
  query: Joi.object().optional()
});

const paymentStatusSchema = Joi.object({
  body: Joi.object().optional(),
  params: Joi.object().optional(),
  query: Joi.object({
    providerRef: Joi.string().optional(),
    customerRef: Joi.string().optional(),
    provider: Joi.string().valid('HDFC', 'BOB').optional()
  }).required()
});

const virtualAccountSchema = Joi.object({
  body: Joi.object({
    customerName: Joi.string().required(),
    customerRef: Joi.string().required(),
    amount: Joi.number().positive().optional(),
    description: Joi.string().optional(),
    validUntil: Joi.date().optional(),
    allowPartialPayments: Joi.boolean().optional(),
    maxPayments: Joi.number().integer().positive().optional(),
    notificationUrls: Joi.array().items(Joi.string().uri()).optional(),
    forceProvider: Joi.string().valid('HDFC', 'BOB').optional(),
    metadata: Joi.object().optional()
  }).required(),
  params: Joi.object().optional(),
  query: Joi.object().optional()
});

const statementSchema = Joi.object({
  body: Joi.object({
    accountNumber: Joi.string().min(9).max(18).required(),
    fromDate: Joi.date().required(),
    toDate: Joi.date().required(),
    format: Joi.string().valid('JSON', 'PDF', 'CSV', 'XLS').optional(),
    includeNarration: Joi.boolean().optional(),
    transactionType: Joi.string().valid('CREDIT', 'DEBIT').optional(),
    forceProvider: Joi.string().valid('HDFC', 'BOB').optional()
  }).required(),
  params: Joi.object().optional(),
  query: Joi.object().optional()
});

const taxChallanSchema = Joi.object({
  body: Joi.object({
    challanType: Joi.string().valid('ADVANCE_TAX', 'SELF_ASSESSMENT', 'TDS', 'TCS').required(),
    taxType: Joi.string().valid('INCOME_TAX', 'CORPORATE_TAX', 'GST').required(),
    amount: Joi.number().positive().required(),
    assessmentYear: Joi.string().pattern(/^\d{4}-\d{2}$/).required(),
    panNumber: Joi.string().pattern(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/).required(),
    tanNumber: Joi.string().optional(),
    address: Joi.object({
      line1: Joi.string().required(),
      line2: Joi.string().optional(),
      city: Joi.string().required(),
      state: Joi.string().required(),
      pincode: Joi.string().pattern(/^\d{6}$/).required()
    }).required(),
    bankBranch: Joi.string().optional(),
    forceProvider: Joi.string().valid('HDFC', 'BOB').optional()
  }).required(),
  params: Joi.object().optional(),
  query: Joi.object().optional()
});

const balanceSchema = Joi.object({
  body: Joi.object().optional(),
  params: Joi.object({
    accountNumber: Joi.string().min(9).max(18).required()
  }).required(),
  query: Joi.object({
    forceProvider: Joi.string().valid('HDFC', 'BOB').optional()
  }).optional()
});

const transactionHistorySchema = Joi.object({
  body: Joi.object().optional(),
  params: Joi.object().optional(),
  query: Joi.object({
    provider: Joi.string().valid('HDFC', 'BOB').optional(),
    status: Joi.string().valid('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'UNKNOWN', 'PROCESSING').optional(),
    decision: Joi.string().valid('PRIMARY', 'FALLBACK', 'FORCED').optional(),
    limit: Joi.number().integer().min(1).max(100).optional()
  }).optional()
});

// ===================================
// PAYMENT OPERATIONS
// ===================================

/**
 * Initiate Payment
 * POST /api/v1/banking/payments
 */
router.post('/payments', validate(paymentSchema), async (req: Request, res: Response) => {
  try {
    const result = await bankingService.initiatePayment({
      amount: req.body.amount,
      mode: req.body.mode,
      beneficiary: req.body.beneficiary,
      purpose: req.body.purpose,
      narration: req.body.narration,
      customerRef: req.body.customerRef,
      valueDate: req.body.valueDate ? new Date(req.body.valueDate) : undefined,
      urgency: req.body.urgency,
      forceProvider: req.body.forceProvider,
      userId: req.headers['x-user-id'] as string,
      metadata: req.body.metadata
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    routeLogger.error('Payment initiation failed', { error: error.message });
    res.status(500).json({
      success: false,
      error: error.message,
      code: error.code
    });
  }
});

/**
 * Get Payment Status
 * GET /api/v1/banking/payments/status
 */
router.get('/payments/status', validate(paymentStatusSchema), async (req: Request, res: Response) => {
  try {
    if (!req.query.providerRef && !req.query.customerRef) {
      return res.status(400).json({
        success: false,
        error: 'Either providerRef or customerRef must be provided'
      });
    }

    const result = await bankingService.getPaymentStatus({
      providerRef: req.query.providerRef as string,
      customerRef: req.query.customerRef as string,
      provider: req.query.provider as 'HDFC' | 'BOB'
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    routeLogger.error('Payment status check failed', { error: error.message });
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===================================
// VIRTUAL ACCOUNT OPERATIONS
// ===================================

/**
 * Create Virtual Account
 * POST /api/v1/banking/virtual-accounts
 */
router.post('/virtual-accounts', validate(virtualAccountSchema), async (req: Request, res: Response) => {
  try {
    const result = await bankingService.createVirtualAccount({
      customerName: req.body.customerName,
      customerRef: req.body.customerRef,
      amount: req.body.amount,
      description: req.body.description,
      validUntil: req.body.validUntil ? new Date(req.body.validUntil) : undefined,
      allowPartialPayments: req.body.allowPartialPayments,
      maxPayments: req.body.maxPayments,
      notificationUrls: req.body.notificationUrls,
      forceProvider: req.body.forceProvider,
      userId: req.headers['x-user-id'] as string,
      metadata: req.body.metadata
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    routeLogger.error('Virtual account creation failed', { error: error.message });
    res.status(500).json({
      success: false,
      error: error.message,
      code: error.code
    });
  }
});

// ===================================
// STATEMENT OPERATIONS  
// ===================================

/**
 * Fetch Account Statement
 * POST /api/v1/banking/statements
 */
router.post('/statements', validate(statementSchema), async (req: Request, res: Response) => {
  try {
    const result = await bankingService.fetchStatement({
      accountNumber: req.body.accountNumber,
      fromDate: new Date(req.body.fromDate),
      toDate: new Date(req.body.toDate),
      format: req.body.format,
      includeNarration: req.body.includeNarration,
      transactionType: req.body.transactionType,
      forceProvider: req.body.forceProvider,
      userId: req.headers['x-user-id'] as string
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    routeLogger.error('Statement fetch failed', { error: error.message });
    res.status(500).json({
      success: false,
      error: error.message,
      code: error.code
    });
  }
});

// ===================================
// TAX CHALLAN OPERATIONS
// ===================================

/**
 * Create Tax Challan
 * POST /api/v1/banking/tax-challans
 */
router.post('/tax-challans', validate(taxChallanSchema), async (req: Request, res: Response) => {
  try {
    const result = await bankingService.createTaxChallan({
      challanType: req.body.challanType,
      taxType: req.body.taxType,
      amount: req.body.amount,
      assessmentYear: req.body.assessmentYear,
      panNumber: req.body.panNumber,
      tanNumber: req.body.tanNumber,
      address: req.body.address,
      bankBranch: req.body.bankBranch,
      forceProvider: req.body.forceProvider || 'BOB', // Tax challans typically use BOB
      userId: req.headers['x-user-id'] as string
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    routeLogger.error('Tax challan creation failed', { error: error.message });
    res.status(500).json({
      success: false,
      error: error.message,
      code: error.code
    });
  }
});

// ===================================
// ACCOUNT OPERATIONS
// ===================================

/**
 * Get Account Balance
 * GET /api/v1/banking/balance/:accountNumber
 */
router.get('/balance/:accountNumber', validate(balanceSchema), async (req: Request, res: Response) => {
  try {
    const result = await bankingService.getAccountBalance({
      accountNumber: req.params.accountNumber,
      forceProvider: req.query?.forceProvider as 'HDFC' | 'BOB',
      userId: req.headers['x-user-id'] as string
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    routeLogger.error('Balance fetch failed', { error: error.message });
    res.status(500).json({
      success: false,
      error: error.message,
      code: error.code
    });
  }
});

// ===================================
// SYSTEM OPERATIONS
// ===================================

/**
 * Health Check
 * GET /api/v1/banking/health
 */
router.get('/health', async (req: Request, res: Response) => {
  try {
    const health = await bankingService.healthCheck();
    const status = health.overall ? 200 : 503;

    res.status(status).json({
      success: true,
      data: health
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get Statistics
 * GET /api/v1/banking/stats
 */
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const stats = await bankingService.getStats();

    res.json({
      success: true,
      data: stats
    });
  } catch (error: any) {
    routeLogger.error('Stats fetch failed', { error: error.message });
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get Transaction History
 * GET /api/v1/banking/transactions
 */
router.get('/transactions', validate(transactionHistorySchema), async (req: Request, res: Response) => {
  try {
    const history = await bankingService.getTransactionHistory({
      provider: req.query?.provider as 'HDFC' | 'BOB',
      status: req.query?.status as any,
      decision: req.query?.decision as any,
      limit: req.query?.limit ? parseInt(req.query.limit as string) : undefined
    });

    res.json({
      success: true,
      data: history
    });
  } catch (error: any) {
    routeLogger.error('Transaction history fetch failed', { error: error.message });
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===================================
// WEBHOOK ENDPOINT
// ===================================

/**
 * Unified Webhook Handler
 * POST /webhooks/banking
 */
router.post('/webhooks', async (req: Request, res: Response) => {
  try {
    const provider = req.headers['x-provider'] as 'HDFC' | 'BOB';
    const signature = req.headers['x-signature'] as string;

    if (!provider) {
      return res.status(400).json({
        success: false,
        error: 'Missing x-provider header'
      });
    }

    const result = await bankingService.processWebhook({
      provider,
      signature,
      headers: req.headers as any,
      body: req.body
    });

    routeLogger.info('Webhook processed', {
      provider,
      eventType: result.event.eventType,
      providerRef: result.event.providerRef,
      shouldNotify: result.shouldNotify
    });

    res.json({
      success: true,
      processed: true,
      eventType: result.event.eventType
    });
  } catch (error: any) {
    routeLogger.error('Webhook processing failed', { error: error.message });
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===================================
// ERROR HANDLING MIDDLEWARE
// ===================================

router.use((error: any, req: Request, res: Response, next: NextFunction) => {
  routeLogger.error('Banking route error', {
    error: error.message,
    stack: error.stack,
    path: req.path,
    method: req.method
  });

  res.status(500).json({
    success: false,
    error: 'Internal server error',
    code: error.code
  });
});

export default router;
