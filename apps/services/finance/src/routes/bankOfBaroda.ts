import { Router, Request, Response } from 'express';
import { logger } from '@apent/common';
import { BankOfBarodaService } from '../adapters/bankOfBaroda/BankOfBarodaService';
import { BankOfBarodaConfig } from '../adapters/bankOfBaroda/types';

const router = Router();
const routeLogger = logger.child({ service: 'bank-of-baroda-routes' });

// Initialize Bank of Baroda service (in production, this would come from config)
const bobConfig: BankOfBarodaConfig = {
  apiUrl: process.env.BOB_API_URL || 'https://api.bankofbaroda.co.in/cms/v1',
  clientId: process.env.BOB_CLIENT_ID || '',
  clientSecret: process.env.BOB_CLIENT_SECRET || '',
  timeout: parseInt(process.env.BOB_TIMEOUT || '30000'),
  retryAttempts: parseInt(process.env.BOB_RETRY_ATTEMPTS || '3'),
  webhookSecret: process.env.BOB_WEBHOOK_SECRET || ''
};

const bobService = new BankOfBarodaService(bobConfig);

// Middleware for request logging
router.use((req, res, next) => {
  routeLogger.info('BOB API request', {
    method: req.method,
    path: req.path,
    ip: req.ip
  });
  next();
});

/**
 * POST /payments/initiate
 * Initiate a single payment (RTGS/NEFT/IMPS)
 */
router.post('/payments/initiate', async (req: Request, res: Response) => {
  try {
    const paymentRequest = req.body;

    const response = await bobService.getAdapter().initiatePayment(paymentRequest);

    res.status(201).json({
      success: true,
      data: response,
      message: 'Payment initiated successfully'
    });

  } catch (error: any) {
    routeLogger.error('Payment initiation failed', {
      error: error.message,
      txnId: req.body.txnId
    });

    res.status(500).json({
      success: false,
      error: 'Payment initiation failed',
      details: error.message
    });
  }
});

/**
 * POST /payments/bulk
 * Process bulk payments
 */
router.post('/payments/bulk', async (req: Request, res: Response) => {
  try {
    const { payments } = req.body;

    if (!Array.isArray(payments) || payments.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Payments array is required and cannot be empty'
      });
    }

    const result = await bobService.processBulkPayments(payments);

    res.status(200).json({
      success: true,
      data: result,
      message: `Processed ${result.summary.total} payments`
    });

  } catch (error: any) {
    routeLogger.error('Bulk payment processing failed', {
      error: error.message
    });

    res.status(500).json({
      success: false,
      error: 'Bulk payment processing failed',
      details: error.message
    });
  }
});

/**
 * GET /payments/status/:txnId
 * Check payment status
 */
router.get('/payments/status/:txnId', async (req: Request, res: Response) => {
  try {
    const { txnId } = req.params;

    const status = await bobService.getAdapter().getPaymentStatus(txnId);

    res.json({
      success: true,
      data: status
    });

  } catch (error: any) {
    routeLogger.error('Payment status check failed', {
      error: error.message,
      txnId: req.params.txnId
    });

    res.status(500).json({
      success: false,
      error: 'Failed to get payment status',
      details: error.message
    });
  }
});

/**
 * POST /payments/monitor/:txnId
 * Monitor payment status with automatic updates
 */
router.post('/payments/monitor/:txnId', async (req: Request, res: Response) => {
  try {
    const { txnId } = req.params;
    const { maxRetries = 10, intervalMs = 30000 } = req.body;

    const finalStatus = await bobService.monitorPaymentStatus(txnId, maxRetries, intervalMs);

    res.json({
      success: true,
      data: finalStatus,
      message: 'Payment monitoring completed'
    });

  } catch (error: any) {
    routeLogger.error('Payment monitoring failed', {
      error: error.message,
      txnId: req.params.txnId
    });

    res.status(500).json({
      success: false,
      error: 'Payment monitoring failed',
      details: error.message
    });
  }
});

/**
 * POST /payments/cancel/:txnId
 * Cancel a payment
 */
router.post('/payments/cancel/:txnId', async (req: Request, res: Response) => {
  try {
    const { txnId } = req.params;
    const { reason } = req.body;

    if (!reason) {
      return res.status(400).json({
        success: false,
        error: 'Cancellation reason is required'
      });
    }

    const response = await bobService.getAdapter().cancelPayment(txnId, reason);

    res.json({
      success: true,
      data: response,
      message: 'Payment cancellation initiated'
    });

  } catch (error: any) {
    routeLogger.error('Payment cancellation failed', {
      error: error.message,
      txnId: req.params.txnId
    });

    res.status(500).json({
      success: false,
      error: 'Payment cancellation failed',
      details: error.message
    });
  }
});

/**
 * POST /virtual-accounts/create
 * Create virtual account
 */
router.post('/virtual-accounts/create', async (req: Request, res: Response) => {
  try {
    const virtualAccountRequest = req.body;
    const { autoDeactivateAfterDays } = req.body;

    const response = await bobService.createManagedVirtualAccount(
      virtualAccountRequest,
      autoDeactivateAfterDays
    );

    res.status(201).json({
      success: true,
      data: response,
      message: 'Virtual account created successfully'
    });

  } catch (error: any) {
    routeLogger.error('Virtual account creation failed', {
      error: error.message,
      customerName: req.body.customerName
    });

    res.status(500).json({
      success: false,
      error: 'Virtual account creation failed',
      details: error.message
    });
  }
});

/**
 * GET /virtual-accounts/:accountNumber
 * Get virtual account details
 */
router.get('/virtual-accounts/:accountNumber', async (req: Request, res: Response) => {
  try {
    const { accountNumber } = req.params;

    const response = await bobService.getAdapter().getVirtualAccount(accountNumber);

    res.json({
      success: true,
      data: response
    });

  } catch (error: any) {
    routeLogger.error('Virtual account fetch failed', {
      error: error.message,
      accountNumber: req.params.accountNumber
    });

    res.status(500).json({
      success: false,
      error: 'Failed to get virtual account',
      details: error.message
    });
  }
});

/**
 * GET /virtual-accounts/:accountNumber/collections
 * Get virtual account collections
 */
router.get('/virtual-accounts/:accountNumber/collections', async (req: Request, res: Response) => {
  try {
    const { accountNumber } = req.params;
    const { fromDate, toDate } = req.query;

    const collections = await bobService.getAdapter().getVirtualAccountCollections(
      accountNumber,
      fromDate as string,
      toDate as string
    );

    res.json({
      success: true,
      data: collections,
      count: collections.length
    });

  } catch (error: any) {
    routeLogger.error('Virtual account collections fetch failed', {
      error: error.message,
      accountNumber: req.params.accountNumber
    });

    res.status(500).json({
      success: false,
      error: 'Failed to get virtual account collections',
      details: error.message
    });
  }
});

/**
 * POST /virtual-accounts/:accountNumber/deactivate
 * Deactivate virtual account
 */
router.post('/virtual-accounts/:accountNumber/deactivate', async (req: Request, res: Response) => {
  try {
    const { accountNumber } = req.params;

    await bobService.getAdapter().deactivateVirtualAccount(accountNumber);

    res.json({
      success: true,
      message: 'Virtual account deactivated successfully'
    });

  } catch (error: any) {
    routeLogger.error('Virtual account deactivation failed', {
      error: error.message,
      accountNumber: req.params.accountNumber
    });

    res.status(500).json({
      success: false,
      error: 'Virtual account deactivation failed',
      details: error.message
    });
  }
});

/**
 * POST /statements/fetch
 * Fetch account statement
 */
router.post('/statements/fetch', async (req: Request, res: Response) => {
  try {
    const statementRequest = req.body;

    const result = await bobService.generateAccountStatementWithAnalytics(statementRequest);

    res.json({
      success: true,
      data: result,
      message: 'Account statement generated successfully'
    });

  } catch (error: any) {
    routeLogger.error('Account statement fetch failed', {
      error: error.message,
      accountNumber: req.body.accountNumber
    });

    res.status(500).json({
      success: false,
      error: 'Account statement fetch failed',
      details: error.message
    });
  }
});

/**
 * POST /challans/create
 * Create tax challan
 */
router.post('/challans/create', async (req: Request, res: Response) => {
  try {
    const challanRequest = req.body;

    const response = await bobService.getAdapter().createChallan(challanRequest);

    res.status(201).json({
      success: true,
      data: response,
      message: 'Challan created successfully'
    });

  } catch (error: any) {
    routeLogger.error('Challan creation failed', {
      error: error.message,
      challanType: req.body.challanType
    });

    res.status(500).json({
      success: false,
      error: 'Challan creation failed',
      details: error.message
    });
  }
});

/**
 * POST /challans/pay
 * Process tax payment with challan
 */
router.post('/challans/pay', async (req: Request, res: Response) => {
  try {
    const { challanRequest, paymentDetails } = req.body;

    if (!challanRequest || !paymentDetails) {
      return res.status(400).json({
        success: false,
        error: 'Challan request and payment details are required'
      });
    }

    const result = await bobService.processTaxPayment(challanRequest, paymentDetails);

    res.status(201).json({
      success: true,
      data: result,
      message: 'Tax payment processed successfully'
    });

  } catch (error: any) {
    routeLogger.error('Tax payment processing failed', {
      error: error.message
    });

    res.status(500).json({
      success: false,
      error: 'Tax payment processing failed',
      details: error.message
    });
  }
});

/**
 * GET /challans/:challanId
 * Get challan details
 */
router.get('/challans/:challanId', async (req: Request, res: Response) => {
  try {
    const { challanId } = req.params;

    const response = await bobService.getAdapter().getChallan(challanId);

    res.json({
      success: true,
      data: response
    });

  } catch (error: any) {
    routeLogger.error('Challan fetch failed', {
      error: error.message,
      challanId: req.params.challanId
    });

    res.status(500).json({
      success: false,
      error: 'Failed to get challan',
      details: error.message
    });
  }
});

/**
 * POST /accounts/:accountNumber/balance
 * Get account balance
 */
router.get('/accounts/:accountNumber/balance', async (req: Request, res: Response) => {
  try {
    const { accountNumber } = req.params;

    const balance = await bobService.getAdapter().getAccountBalance(accountNumber);

    res.json({
      success: true,
      data: balance
    });

  } catch (error: any) {
    routeLogger.error('Account balance fetch failed', {
      error: error.message,
      accountNumber: req.params.accountNumber
    });

    res.status(500).json({
      success: false,
      error: 'Failed to get account balance',
      details: error.message
    });
  }
});

/**
 * POST /beneficiary/validate
 * Validate beneficiary account
 */
router.post('/beneficiary/validate', async (req: Request, res: Response) => {
  try {
    const { accountNumber, ifscCode } = req.body;

    if (!accountNumber || !ifscCode) {
      return res.status(400).json({
        success: false,
        error: 'Account number and IFSC code are required'
      });
    }

    const validation = await bobService.getAdapter().validateBeneficiary(accountNumber, ifscCode);

    res.json({
      success: true,
      data: validation
    });

  } catch (error: any) {
    routeLogger.error('Beneficiary validation failed', {
      error: error.message,
      accountNumber: req.body.accountNumber
    });

    res.status(500).json({
      success: false,
      error: 'Beneficiary validation failed',
      details: error.message
    });
  }
});

/**
 * GET /limits/:paymentMethod
 * Get transaction limits
 */
router.get('/limits/:paymentMethod', async (req: Request, res: Response) => {
  try {
    const { paymentMethod } = req.params;

    const limits = await bobService.getAdapter().getTransactionLimits(paymentMethod);

    res.json({
      success: true,
      data: limits
    });

  } catch (error: any) {
    routeLogger.error('Transaction limits fetch failed', {
      error: error.message,
      paymentMethod: req.params.paymentMethod
    });

    res.status(500).json({
      success: false,
      error: 'Failed to get transaction limits',
      details: error.message
    });
  }
});

/**
 * POST /webhook
 * Bank of Baroda webhook endpoint
 */
router.post('/webhook', async (req: Request, res: Response) => {
  await bobService.getWebhookService().handleWebhook(req, res);
});

/**
 * GET /health
 * Service health check
 */
router.get('/health', async (req: Request, res: Response) => {
  try {
    const health = await bobService.getServiceHealth();

    const statusCode = health.status === 'HEALTHY' ? 200 : 
                      health.status === 'DEGRADED' ? 206 : 503;

    res.status(statusCode).json({
      success: health.status === 'HEALTHY',
      data: health
    });

  } catch (error: any) {
    routeLogger.error('Health check failed', {
      error: error.message
    });

    res.status(503).json({
      success: false,
      error: 'Health check failed',
      details: error.message
    });
  }
});

export { router as bankOfBarodaRoutes };
