import express from 'express';
import { 
  ComplianceRule,
  IncentiveTransaction,
  PreDisbursementChecklist,
  ComplianceEvaluationResult,
  ChecklistEvaluationResult
} from '../types/compliance';
import { ComplianceEnforcementService } from '../services/complianceEnforcementService';
import { PreDisbursementChecklistService } from '../services/preDisbursementChecklistService';
import { IncentiveDisbursementService } from '../services/incentiveDisbursementService';
import { logger } from '@apent/common';

const router = express.Router();

// Initialize services
const complianceService = new ComplianceEnforcementService();
const checklistService = new PreDisbursementChecklistService();
const disbursementService = new IncentiveDisbursementService();

// ===== COMPLIANCE ENFORCEMENT ENDPOINTS =====

/**
 * GET /api/compliance/rules
 * Get all compliance rules
 */
router.get('/rules', async (req, res) => {
  try {
    const rules = await complianceService.getAllComplianceRules();
    res.json({
      success: true,
      data: rules,
      total: rules.length
    });
  } catch (error) {
    logger.error('Error fetching compliance rules:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch compliance rules',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/compliance/rules/:ruleId
 * Get a specific compliance rule
 */
router.get('/rules/:ruleId', async (req, res) => {
  try {
    const { ruleId } = req.params;
    const rule = await complianceService.getComplianceRule(ruleId);
    
    if (!rule) {
      return res.status(404).json({
        success: false,
        error: 'Compliance rule not found'
      });
    }

    res.json({
      success: true,
      data: rule
    });
  } catch (error) {
    logger.error('Error fetching compliance rule:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch compliance rule',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * POST /api/compliance/rules
 * Create a new compliance rule
 */
router.post('/rules', async (req, res) => {
  try {
    const ruleData: ComplianceRule = req.body;
    
    // Basic validation
    if (!ruleData.ruleName || !ruleData.ruleType) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: ruleName, ruleType'
      });
    }

    // Generate ID if not provided
    if (!ruleData.id) {
      ruleData.id = `RULE_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    // Set timestamps
    ruleData.createdAt = new Date();
    ruleData.updatedAt = new Date();

    await complianceService.addComplianceRule(ruleData);

    res.status(201).json({
      success: true,
      data: ruleData,
      message: 'Compliance rule created successfully'
    });
  } catch (error) {
    logger.error('Error creating compliance rule:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create compliance rule',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * PUT /api/compliance/rules/:ruleId
 * Update a compliance rule
 */
router.put('/rules/:ruleId', async (req, res) => {
  try {
    const { ruleId } = req.params;
    const updates: Partial<ComplianceRule> = req.body;
    
    await complianceService.updateComplianceRule(ruleId, updates);

    const updatedRule = await complianceService.getComplianceRule(ruleId);
    
    res.json({
      success: true,
      data: updatedRule,
      message: 'Compliance rule updated successfully'
    });
  } catch (error) {
    logger.error('Error updating compliance rule:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update compliance rule',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * DELETE /api/compliance/rules/:ruleId
 * Delete a compliance rule
 */
router.delete('/rules/:ruleId', async (req, res) => {
  try {
    const { ruleId } = req.params;
    await complianceService.deleteComplianceRule(ruleId);
    
    res.json({
      success: true,
      message: 'Compliance rule deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting compliance rule:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete compliance rule',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * POST /api/compliance/evaluate
 * Evaluate compliance for a transaction
 */
router.post('/evaluate', async (req, res) => {
  try {
    const { transaction, userId } = req.body;
    
    if (!transaction || !userId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: transaction, userId'
      });
    }

    const result = await complianceService.evaluateCompliance(transaction, userId);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    logger.error('Error evaluating compliance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to evaluate compliance',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// ===== PRE-DISBURSEMENT CHECKLIST ENDPOINTS =====

/**
 * GET /api/compliance/checklists
 * Get all pre-disbursement checklists
 */
router.get('/checklists', async (req, res) => {
  try {
    const checklists = await checklistService.getAllChecklists();
    res.json({
      success: true,
      data: checklists,
      total: checklists.length
    });
  } catch (error) {
    logger.error('Error fetching checklists:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch checklists',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/compliance/checklists/:checklistId
 * Get a specific checklist
 */
router.get('/checklists/:checklistId', async (req, res) => {
  try {
    const { checklistId } = req.params;
    const checklist = await checklistService.getChecklist(checklistId);
    
    if (!checklist) {
      return res.status(404).json({
        success: false,
        error: 'Checklist not found'
      });
    }

    res.json({
      success: true,
      data: checklist
    });
  } catch (error) {
    logger.error('Error fetching checklist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch checklist',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * POST /api/compliance/checklists/execute
 * Execute a pre-disbursement checklist
 */
router.post('/checklists/execute', async (req, res) => {
  try {
    const { transaction, checklistId } = req.body;
    
    if (!transaction) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: transaction'
      });
    }

    const result = await checklistService.executeChecklist(transaction, checklistId);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    logger.error('Error executing checklist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to execute checklist',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// ===== INCENTIVE DISBURSEMENT ENDPOINTS =====

/**
 * POST /api/compliance/incentives/process
 * Process incentive disbursement with full compliance enforcement
 */
router.post('/incentives/process', async (req, res) => {
  try {
    const { transaction, userId } = req.body;
    
    if (!transaction || !userId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: transaction, userId'
      });
    }

    const result = await disbursementService.processIncentiveDisbursement(transaction, userId);
    
    res.json({
      success: true,
      data: result,
      message: `Transaction ${result.approved ? 'approved' : 'requires approval'} - ${result.canDisburse ? 'can disburse' : 'cannot disburse'}`
    });
  } catch (error) {
    logger.error('Error processing incentive disbursement:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to process incentive disbursement',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/compliance/incentives/transactions
 * Get all incentive transactions
 */
router.get('/incentives/transactions', async (req, res) => {
  try {
    const { status, recipient } = req.query;
    
    let transactions;
    
    if (status) {
      transactions = await disbursementService.getTransactionsByStatus(status as any);
    } else if (recipient) {
      transactions = await disbursementService.getTransactionsByRecipient(recipient as string);
    } else {
      transactions = await disbursementService.getAllTransactions();
    }
    
    res.json({
      success: true,
      data: transactions,
      total: transactions.length
    });
  } catch (error) {
    logger.error('Error fetching transactions:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch transactions',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/compliance/incentives/transactions/:transactionId
 * Get a specific transaction
 */
router.get('/incentives/transactions/:transactionId', async (req, res) => {
  try {
    const { transactionId } = req.params;
    const transaction = await disbursementService.getTransaction(transactionId);
    
    if (!transaction) {
      return res.status(404).json({
        success: false,
        error: 'Transaction not found'
      });
    }

    res.json({
      success: true,
      data: transaction
    });
  } catch (error) {
    logger.error('Error fetching transaction:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch transaction',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * PUT /api/compliance/incentives/transactions/:transactionId/approve
 * Approve or reject a transaction
 */
router.put('/incentives/transactions/:transactionId/approve', async (req, res) => {
  try {
    const { transactionId } = req.params;
    const { approverId, approved, comments } = req.body;
    
    if (!approverId || approved === undefined) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: approverId, approved'
      });
    }

    const transaction = await disbursementService.updateTransactionApproval(
      transactionId, 
      approverId, 
      approved, 
      comments
    );
    
    res.json({
      success: true,
      data: transaction,
      message: `Transaction ${approved ? 'approved' : 'rejected'} successfully`
    });
  } catch (error) {
    logger.error('Error updating transaction approval:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update transaction approval',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * POST /api/compliance/incentives/transactions/:transactionId/disburse
 * Execute disbursement for approved transaction
 */
router.post('/incentives/transactions/:transactionId/disburse', async (req, res) => {
  try {
    const { transactionId } = req.params;
    
    const transaction = await disbursementService.executeDisbursement(transactionId);
    
    res.json({
      success: true,
      data: transaction,
      message: 'Disbursement executed successfully'
    });
  } catch (error) {
    logger.error('Error executing disbursement:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to execute disbursement',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/compliance/incentives/summary
 * Get compliance summary statistics
 */
router.get('/incentives/summary', async (req, res) => {
  try {
    const summary = await disbursementService.getComplianceSummary();
    
    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    logger.error('Error fetching compliance summary:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch compliance summary',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// ===== DEMO ENDPOINTS =====

/**
 * POST /api/compliance/demo/full-process
 * Demo endpoint that shows full compliance enforcement process
 */
router.post('/demo/full-process', async (req, res) => {
  try {
    logger.info('=== COMPLIANCE ENFORCEMENT DEMO ===');

    // Sample incentive transaction
    const sampleTransaction = {
      recipientId: 'EMP_001',
      recipientName: 'John Smith',
      recipientRole: 'Sales Manager',
      recipientDepartment: 'Sales',
      transactionType: 'BONUS_PAYMENT' as any,
      incentiveType: 'CASH' as any,
      incentiveCategory: 'SALES_PERFORMANCE' as any,
      amount: 15000,
      currency: 'USD',
      description: 'Q4 2024 Performance Bonus',
      reason: 'Exceeded sales targets by 25%',
      performancePeriod: 'Q4 2024',
      approvedBy: ['MGR_001'],
      disbursementMethod: 'BANK_TRANSFER',
      scheduledDisbursementDate: new Date(Date.now() + 24 * 60 * 60 * 1000) // Tomorrow
    };

    const userId = 'USER_DEMO_001';

    logger.info('Processing sample incentive disbursement...');
    const result = await disbursementService.processIncentiveDisbursement(sampleTransaction, userId);

    logger.info('=== PROCESS RESULTS ===');
    logger.info(`Transaction ID: ${result.transaction.id}`);
    logger.info(`Approved: ${result.approved}`);
    logger.info(`Can Disburse: ${result.canDisburse}`);
    logger.info(`Compliance Status: ${result.transaction.complianceStatus}`);
    logger.info(`Disbursement Status: ${result.transaction.disbursementStatus}`);
    logger.info(`Violations Detected: ${result.complianceResult.violationsDetected}`);
    logger.info(`Warnings Generated: ${result.complianceResult.warningsGenerated}`);
    logger.info(`Checklist Completion: ${result.checklistResult.completionPercentage}%`);

    if (result.complianceResult.alertsSent.length > 0) {
      logger.info(`Alerts Sent: ${result.complianceResult.alertsSent.length}`);
    }

    if (result.complianceResult.approvalsRequired.length > 0) {
      logger.info(`Additional Approvals Required: ${result.complianceResult.approvalsRequired.length}`);
    }

    res.json({
      success: true,
      data: {
        transaction: result.transaction,
        complianceResult: result.complianceResult,
        checklistResult: result.checklistResult,
        summary: {
          approved: result.approved,
          canDisburse: result.canDisburse,
          violationsDetected: result.complianceResult.violationsDetected,
          warningsGenerated: result.complianceResult.warningsGenerated,
          checklistCompletion: `${result.checklistResult.completionPercentage}%`,
          alertsSent: result.complianceResult.alertsSent.length,
          approvalsRequired: result.complianceResult.approvalsRequired.length
        }
      },
      message: 'Full compliance enforcement process completed successfully'
    });

  } catch (error) {
    logger.error('Error in compliance enforcement demo:', error);
    res.status(500).json({
      success: false,
      error: 'Demo failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;
