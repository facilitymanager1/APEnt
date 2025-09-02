/**
 * BoB Payment API Routes
 * 
 * Simplified API endpoints for Bank of Baroda payment operations
 */

import { Router, Request, Response } from 'express';
import DatabaseService from '../services/database';
import BoBPaymentAdapter from '../services/bob-payment-adapter';
import BoBTestFlowService from '../services/bob-test-flow';
import { BoBReconciliationLoggingService } from '../services/bob-reconciliation-logging';
import RBACService from '../services/rbac';
import { logger } from '@apent/common';

// Extend Request interface for user data
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        roles: string[];
      };
    }
  }
}

export function createBoBPaymentRoutes(
  db: DatabaseService,
  paymentAdapter: BoBPaymentAdapter,
  testFlowService: BoBTestFlowService,
  loggingService: BoBReconciliationLoggingService,
  rbacService: RBACService
): Router {
  const router = Router();

  /**
   * POST /payments/initiate
   * Initiate a payment through BoB
   */
  router.post('/payments/initiate', async (req: Request, res: Response) => {
    try {
      const { amount, currency, fromAccount, toAccount, toName, purpose, reference } = req.body;

      // Validate request
      if (!amount || !currency || !fromAccount || !toAccount || !toName) {
        return res.status(400).json({
          success: false,
          error: 'Missing required payment parameters'
        });
      }

      // Initiate payment
      const result = await paymentAdapter.initiatePayment({
        amount,
        currency,
        fromAccount,
        toAccount,
        toName,
        purpose: purpose || 'Payment',
        reference: reference || `PAY_${Date.now()}`
      });

      logger.info('Payment initiated successfully', {
        userId: req.user?.id,
        transactionId: result.transactionId,
        amount,
        currency
      });

      res.json({
        success: true,
        data: result
      });

    } catch (error) {
      logger.error('Failed to initiate payment', {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      res.status(500).json({
        success: false,
        error: 'Failed to initiate payment',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  /**
   * GET /payments/:paymentId/status
   * Get payment status
   */
  router.get('/payments/:paymentId/status', async (req: Request, res: Response) => {
    try {
      const { paymentId } = req.params;
      const status = await paymentAdapter.getPaymentStatus(paymentId);

      res.json({
        success: true,
        data: status
      });

    } catch (error) {
      logger.error('Failed to get payment status', {
        paymentId: req.params.paymentId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      res.status(500).json({
        success: false,
        error: 'Failed to get payment status',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  /**
   * GET /accounts/:accountNumber/balance
   * Get account balance
   */
  router.get('/accounts/:accountNumber/balance', async (req: Request, res: Response) => {
    try {
      const { accountNumber } = req.params;
      const balance = await paymentAdapter.getAccountBalance(accountNumber);

      res.json({
        success: true,
        data: balance
      });

    } catch (error) {
      logger.error('Failed to get account balance', {
        accountNumber: req.params.accountNumber,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      res.status(500).json({
        success: false,
        error: 'Failed to get account balance',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  /**
   * GET /accounts/:accountNumber/transactions
   * Get transaction history
   */
  router.get('/accounts/:accountNumber/transactions', async (req: Request, res: Response) => {
    try {
      const { accountNumber } = req.params;
      const { fromDate, toDate, limit = '50', offset = '0' } = req.query;

      const transactions = await paymentAdapter.getTransactionHistory({
        accountNumber,
        fromDate: fromDate as string,
        toDate: toDate as string,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      });

      res.json({
        success: true,
        data: transactions
      });

    } catch (error) {
      logger.error('Failed to get transaction history', {
        accountNumber: req.params.accountNumber,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      res.status(500).json({
        success: false,
        error: 'Failed to get transaction history',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  /**
   * POST /reconciliation/start
   * Start reconciliation job
   */
  router.post('/reconciliation/start', async (req: Request, res: Response) => {
    try {
      const { accountNumbers, dateRange, description } = req.body;

      // Validate request
      if (!accountNumbers || !dateRange) {
        return res.status(400).json({
          success: false,
          error: 'Missing required reconciliation parameters'
        });
      }

      const jobId = `RECON_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Start reconciliation job
      await loggingService.startReconciliationJob(jobId, {
        userId: req.user?.id,
        accountNumbers,
        dateRange,
        description
      });

      // Run reconciliation asynchronously
      setTimeout(async () => {
        try {
          const result = await paymentAdapter.performReconciliation({
            accountNumbers,
            dateRange
          });

          await loggingService.completeReconciliationJob(jobId, result, req.user?.id);
        } catch (error) {
          logger.error('Reconciliation job failed', { jobId, error });
        }
      }, 0);

      logger.info('Reconciliation job started', {
        userId: req.user?.id,
        jobId,
        accountNumbers
      });

      res.json({
        success: true,
        data: {
          jobId,
          status: 'started',
          message: 'Reconciliation job started successfully'
        }
      });

    } catch (error) {
      logger.error('Failed to start reconciliation', {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      res.status(500).json({
        success: false,
        error: 'Failed to start reconciliation',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  /**
   * GET /reconciliation/:jobId/status
   * Get reconciliation job status
   */
  router.get('/reconciliation/:jobId/status', async (req: Request, res: Response) => {
    try {
      const { jobId } = req.params;

      const logs = await loggingService.getReconciliationLogs(jobId, { limit: 10 });
      const metrics = await loggingService.getPerformanceMetrics([jobId]);

      res.json({
        success: true,
        data: {
          jobId,
          logs: logs.slice(0, 10),
          metrics: metrics[0] || null,
          lastActivity: logs[0]?.timestamp || null
        }
      });

    } catch (error) {
      logger.error('Failed to get reconciliation status', {
        jobId: req.params.jobId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      res.status(500).json({
        success: false,
        error: 'Failed to get reconciliation status',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  /**
   * GET /reconciliation/:jobId/report
   * Generate reconciliation report
   */
  router.get('/reconciliation/:jobId/report', async (req: Request, res: Response) => {
    try {
      const { jobId } = req.params;
      const { reportType = 'SUMMARY' } = req.query;

      const report = await loggingService.generateReconciliationReport(
        jobId,
        reportType as any,
        req.user?.id
      );

      res.json({
        success: true,
        data: report
      });

    } catch (error) {
      logger.error('Failed to generate reconciliation report', {
        jobId: req.params.jobId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      res.status(500).json({
        success: false,
        error: 'Failed to generate reconciliation report',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  /**
   * GET /discrepancies
   * Get unresolved discrepancy alerts
   */
  router.get('/discrepancies', async (req: Request, res: Response) => {
    try {
      const { severity } = req.query;
      const discrepancies = await loggingService.getUnresolvedDiscrepancies(severity as any);

      res.json({
        success: true,
        data: discrepancies
      });

    } catch (error) {
      logger.error('Failed to get discrepancies', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      res.status(500).json({
        success: false,
        error: 'Failed to get discrepancies',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  /**
   * POST /discrepancies/:alertId/resolve
   * Resolve a discrepancy alert
   */
  router.post('/discrepancies/:alertId/resolve', async (req: Request, res: Response) => {
    try {
      const { alertId } = req.params;
      const { resolutionNotes } = req.body;

      if (!resolutionNotes) {
        return res.status(400).json({
          success: false,
          error: 'Resolution notes are required'
        });
      }

      await loggingService.resolveDiscrepancyAlert(alertId, req.user?.id || 'system', resolutionNotes);

      logger.info('Discrepancy alert resolved', {
        userId: req.user?.id,
        alertId,
        resolutionNotes
      });

      res.json({
        success: true,
        message: 'Discrepancy alert resolved successfully'
      });

    } catch (error) {
      logger.error('Failed to resolve discrepancy alert', {
        alertId: req.params.alertId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      res.status(500).json({
        success: false,
        error: 'Failed to resolve discrepancy alert',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  /**
   * POST /test/run
   * Run BoB payment test flows
   */
  router.post('/test/run', async (req: Request, res: Response) => {
    try {
      const { testSuite, executionMode, testConfig } = req.body;

      if (!testSuite) {
        return res.status(400).json({
          success: false,
          error: 'Test suite must be specified'
        });
      }

      logger.info('Starting BoB payment test flow', {
        userId: req.user?.id,
        testSuite,
        executionMode
      });

      // Run tests
      const testResult = await testFlowService.executeSuite(
        testSuite,
        executionMode || 'sequential',
        testConfig
      );

      res.json({
        success: true,
        data: testResult
      });

    } catch (error) {
      logger.error('Failed to run payment tests', {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      res.status(500).json({
        success: false,
        error: 'Failed to run payment tests',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  /**
   * GET /health
   * Check BoB service health
   */
  router.get('/health', async (req: Request, res: Response) => {
    try {
      const health = await paymentAdapter.checkHealth();

      res.json({
        success: true,
        data: health
      });

    } catch (error) {
      logger.error('BoB health check failed', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      res.status(500).json({
        success: false,
        error: 'BoB service health check failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  return router;
}

export default createBoBPaymentRoutes;
