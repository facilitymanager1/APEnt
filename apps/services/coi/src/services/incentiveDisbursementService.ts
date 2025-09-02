import {
  IncentiveTransaction,
  ComplianceEvaluationResult,
  ChecklistEvaluationResult,
  ComplianceResult,
  ComplianceStatus,
  DisbursementStatus,
  IncentiveTransactionType,
  IncentiveType,
  IncentiveCategory
} from '../types/compliance';
import { ComplianceEnforcementService } from './complianceEnforcementService';
import { PreDisbursementChecklistService } from './preDisbursementChecklistService';
import { logger } from '@apent/common';

export class IncentiveDisbursementService {
  private complianceService: ComplianceEnforcementService;
  private checklistService: PreDisbursementChecklistService;
  private transactions: Map<string, IncentiveTransaction> = new Map();

  constructor() {
    this.complianceService = new ComplianceEnforcementService();
    this.checklistService = new PreDisbursementChecklistService();
  }

  /**
   * Process an incentive disbursement request with full compliance enforcement
   */
  async processIncentiveDisbursement(
    transactionRequest: Partial<IncentiveTransaction>,
    userId: string
  ): Promise<{
    transaction: IncentiveTransaction;
    complianceResult: ComplianceEvaluationResult;
    checklistResult: ChecklistEvaluationResult;
    approved: boolean;
    canDisburse: boolean;
  }> {
    const transactionId = `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    logger.info(`Processing incentive disbursement request: ${transactionId}`);

    // Create transaction object
    const transaction: IncentiveTransaction = {
      id: transactionId,
      transactionType: transactionRequest.transactionType || IncentiveTransactionType.BONUS_PAYMENT,
      recipientId: transactionRequest.recipientId || '',
      recipientName: transactionRequest.recipientName || '',
      recipientRole: transactionRequest.recipientRole || '',
      recipientDepartment: transactionRequest.recipientDepartment || '',
      incentiveType: transactionRequest.incentiveType || IncentiveType.CASH,
      incentiveCategory: transactionRequest.incentiveCategory || IncentiveCategory.SALES_PERFORMANCE,
      amount: transactionRequest.amount || 0,
      currency: transactionRequest.currency || 'USD',
      description: transactionRequest.description || '',
      reason: transactionRequest.reason || '',
      performancePeriod: transactionRequest.performancePeriod || '',
      requestedBy: userId,
      approvedBy: transactionRequest.approvedBy || [],
      approvalDate: transactionRequest.approvalDate || new Date(),
      complianceStatus: ComplianceStatus.PENDING,
      disbursementStatus: DisbursementStatus.PENDING_COMPLIANCE,
      scheduledDisbursementDate: transactionRequest.scheduledDisbursementDate || new Date(),
      disbursementMethod: transactionRequest.disbursementMethod || 'BANK_TRANSFER',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Store transaction
    this.transactions.set(transactionId, transaction);

    try {
      // Step 1: Execute pre-disbursement checklist
      logger.info(`Step 1: Executing pre-disbursement checklist for ${transactionId}`);
      const checklistResult = await this.checklistService.executeChecklist(transaction);

      // Step 2: Evaluate compliance
      logger.info(`Step 2: Evaluating compliance for ${transactionId}`);
      const complianceResult = await this.complianceService.evaluateCompliance(transaction, userId);

      // Step 3: Determine if transaction can proceed
      const canDisburse = this.determineCanDisburse(checklistResult, complianceResult);
      const approved = this.determineApprovalStatus(checklistResult, complianceResult);

      // Step 4: Update transaction status
      await this.updateTransactionStatus(transaction, complianceResult, checklistResult, approved, canDisburse);

      // Step 5: Handle compliance violations and approvals
      if (complianceResult.blockedTransaction) {
        logger.warn(`Transaction ${transactionId} blocked due to compliance violations`);
        transaction.complianceStatus = ComplianceStatus.NON_COMPLIANT;
        transaction.disbursementStatus = DisbursementStatus.CANCELLED;
      } else if (!approved || complianceResult.approvalsRequired.length > 0) {
        logger.info(`Transaction ${transactionId} requires additional approvals`);
        transaction.complianceStatus = ComplianceStatus.IN_REVIEW;
        transaction.disbursementStatus = DisbursementStatus.PENDING_COMPLIANCE;
        
        // Initiate approval workflow
        await this.initiateApprovalWorkflow(transaction, complianceResult.approvalsRequired);
      } else if (canDisburse) {
        logger.info(`Transaction ${transactionId} approved for disbursement`);
        transaction.complianceStatus = ComplianceStatus.COMPLIANT;
        transaction.disbursementStatus = DisbursementStatus.APPROVED_FOR_DISBURSEMENT;
        
        // Schedule disbursement
        await this.scheduleDisbursement(transaction);
      }

      // Step 6: Save compliance evaluation result
      transaction.complianceEvaluation = complianceResult;
      transaction.updatedAt = new Date();
      this.transactions.set(transactionId, transaction);

      logger.info(`Incentive disbursement processing completed for ${transactionId}`, {
        approved,
        canDisburse,
        complianceStatus: transaction.complianceStatus,
        disbursementStatus: transaction.disbursementStatus
      });

      return {
        transaction,
        complianceResult,
        checklistResult,
        approved,
        canDisburse
      };

    } catch (error) {
      logger.error(`Error processing incentive disbursement for ${transactionId}:`, error);
      
      // Update transaction with error status
      transaction.complianceStatus = ComplianceStatus.NON_COMPLIANT;
      transaction.disbursementStatus = DisbursementStatus.FAILED;
      transaction.updatedAt = new Date();
      this.transactions.set(transactionId, transaction);

      throw error;
    }
  }

  /**
   * Determine if transaction can be disbursed based on compliance and checklist results
   */
  private determineCanDisburse(
    checklistResult: ChecklistEvaluationResult,
    complianceResult: ComplianceEvaluationResult
  ): boolean {
    // Cannot disburse if transaction is blocked
    if (complianceResult.blockedTransaction) {
      return false;
    }

    // Cannot disburse if checklist failed
    if (checklistResult.overallResult === ComplianceResult.FAIL) {
      return false;
    }

    // Cannot disburse if critical violations exist
    if (complianceResult.violationsDetected > 0 && complianceResult.overallResult === ComplianceResult.FAIL) {
      return false;
    }

    // Can disburse if all conditions are met
    return checklistResult.completionPercentage === 100 && 
           complianceResult.overallResult !== ComplianceResult.FAIL;
  }

  /**
   * Determine approval status
   */
  private determineApprovalStatus(
    checklistResult: ChecklistEvaluationResult,
    complianceResult: ComplianceEvaluationResult
  ): boolean {
    // Not approved if checklist incomplete
    if (checklistResult.completionPercentage < 100) {
      return false;
    }

    // Not approved if approvals required
    if (complianceResult.approvalsRequired.length > 0) {
      return false;
    }

    // Not approved if compliance failed
    if (complianceResult.overallResult === ComplianceResult.FAIL) {
      return false;
    }

    return true;
  }

  /**
   * Update transaction status based on results
   */
  private async updateTransactionStatus(
    transaction: IncentiveTransaction,
    complianceResult: ComplianceEvaluationResult,
    checklistResult: ChecklistEvaluationResult,
    approved: boolean,
    canDisburse: boolean
  ): Promise<void> {
    // Update compliance status
    if (complianceResult.blockedTransaction || complianceResult.overallResult === ComplianceResult.FAIL) {
      transaction.complianceStatus = ComplianceStatus.NON_COMPLIANT;
    } else if (complianceResult.approvalsRequired.length > 0 || !approved) {
      transaction.complianceStatus = ComplianceStatus.IN_REVIEW;
    } else {
      transaction.complianceStatus = ComplianceStatus.COMPLIANT;
    }

    // Update disbursement status
    if (complianceResult.blockedTransaction) {
      transaction.disbursementStatus = DisbursementStatus.CANCELLED;
    } else if (!canDisburse) {
      transaction.disbursementStatus = DisbursementStatus.PENDING_COMPLIANCE;
    } else if (canDisburse && approved) {
      transaction.disbursementStatus = DisbursementStatus.APPROVED_FOR_DISBURSEMENT;
    }

    transaction.updatedAt = new Date();
  }

  /**
   * Initiate approval workflow for transactions requiring additional approvals
   */
  private async initiateApprovalWorkflow(
    transaction: IncentiveTransaction,
    approvalRequirements: any[]
  ): Promise<void> {
    logger.info(`Initiating approval workflow for transaction ${transaction.id}`);

    for (const requirement of approvalRequirements) {
      logger.info(`Approval required from roles: ${requirement.requiredRoles.join(', ')}`);
      
      // In a real implementation, this would:
      // 1. Create approval tasks
      // 2. Send notifications to approvers
      // 3. Set up approval timeouts and escalations
      // 4. Track approval status
      
      // For demo purposes, we'll just log the requirement
      logger.info(`Approval requirement: ${requirement.requirementName}`);
    }
  }

  /**
   * Schedule disbursement for approved transactions
   */
  private async scheduleDisbursement(transaction: IncentiveTransaction): Promise<void> {
    logger.info(`Scheduling disbursement for transaction ${transaction.id}`);
    
    // Update disbursement status
    transaction.disbursementStatus = DisbursementStatus.SCHEDULED;
    
    // In a real implementation, this would:
    // 1. Create disbursement job/task
    // 2. Queue for payment processing
    // 3. Set up retry mechanisms
    // 4. Track payment status
    
    logger.info(`Disbursement scheduled for ${transaction.scheduledDisbursementDate.toISOString()}`);
  }

  /**
   * Get transaction by ID
   */
  async getTransaction(transactionId: string): Promise<IncentiveTransaction | undefined> {
    return this.transactions.get(transactionId);
  }

  /**
   * Get all transactions
   */
  async getAllTransactions(): Promise<IncentiveTransaction[]> {
    return Array.from(this.transactions.values());
  }

  /**
   * Get transactions by status
   */
  async getTransactionsByStatus(status: DisbursementStatus): Promise<IncentiveTransaction[]> {
    return Array.from(this.transactions.values()).filter(t => t.disbursementStatus === status);
  }

  /**
   * Get transactions by recipient
   */
  async getTransactionsByRecipient(recipientId: string): Promise<IncentiveTransaction[]> {
    return Array.from(this.transactions.values()).filter(t => t.recipientId === recipientId);
  }

  /**
   * Update transaction approval
   */
  async updateTransactionApproval(
    transactionId: string,
    approverId: string,
    approved: boolean,
    comments?: string
  ): Promise<IncentiveTransaction> {
    const transaction = this.transactions.get(transactionId);
    if (!transaction) {
      throw new Error(`Transaction ${transactionId} not found`);
    }

    logger.info(`Updating approval for transaction ${transactionId}: ${approved ? 'APPROVED' : 'REJECTED'} by ${approverId}`);

    // Update approval chain
    if (approved && !transaction.approvedBy.includes(approverId)) {
      transaction.approvedBy.push(approverId);
    }

    // Re-evaluate compliance if approved
    if (approved) {
      const complianceResult = await this.complianceService.evaluateCompliance(transaction, approverId);
      const checklistResult = await this.checklistService.executeChecklist(transaction);
      
      const canDisburse = this.determineCanDisburse(checklistResult, complianceResult);
      const fullyApproved = this.determineApprovalStatus(checklistResult, complianceResult);

      await this.updateTransactionStatus(transaction, complianceResult, checklistResult, fullyApproved, canDisburse);
      
      if (canDisburse && fullyApproved) {
        await this.scheduleDisbursement(transaction);
      }
    } else {
      // Rejection
      transaction.complianceStatus = ComplianceStatus.NON_COMPLIANT;
      transaction.disbursementStatus = DisbursementStatus.CANCELLED;
    }

    transaction.updatedAt = new Date();
    this.transactions.set(transactionId, transaction);

    return transaction;
  }

  /**
   * Execute disbursement for approved and scheduled transactions
   */
  async executeDisbursement(transactionId: string): Promise<IncentiveTransaction> {
    const transaction = this.transactions.get(transactionId);
    if (!transaction) {
      throw new Error(`Transaction ${transactionId} not found`);
    }

    if (transaction.disbursementStatus !== DisbursementStatus.SCHEDULED) {
      throw new Error(`Transaction ${transactionId} is not scheduled for disbursement`);
    }

    logger.info(`Executing disbursement for transaction ${transactionId}`);

    try {
      // Update status to processing
      transaction.disbursementStatus = DisbursementStatus.PROCESSING;
      transaction.updatedAt = new Date();

      // In a real implementation, this would:
      // 1. Call payment gateway/system
      // 2. Handle payment processing
      // 3. Track payment confirmation
      // 4. Handle failures and retries

      // For demo purposes, simulate successful disbursement
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Update to disbursed
      transaction.disbursementStatus = DisbursementStatus.DISBURSED;
      transaction.actualDisbursementDate = new Date();
      transaction.updatedAt = new Date();

      this.transactions.set(transactionId, transaction);
      
      logger.info(`Disbursement completed successfully for transaction ${transactionId}`);
      return transaction;

    } catch (error) {
      logger.error(`Disbursement failed for transaction ${transactionId}:`, error);
      
      transaction.disbursementStatus = DisbursementStatus.FAILED;
      transaction.updatedAt = new Date();
      this.transactions.set(transactionId, transaction);
      
      throw error;
    }
  }

  /**
   * Get compliance summary for transactions
   */
  async getComplianceSummary(): Promise<{
    totalTransactions: number;
    compliantTransactions: number;
    pendingApproval: number;
    blocked: number;
    disbursed: number;
    complianceRate: number;
  }> {
    const transactions = Array.from(this.transactions.values());
    const total = transactions.length;
    const compliant = transactions.filter(t => t.complianceStatus === ComplianceStatus.COMPLIANT).length;
    const pending = transactions.filter(t => t.complianceStatus === ComplianceStatus.IN_REVIEW).length;
    const blocked = transactions.filter(t => t.complianceStatus === ComplianceStatus.NON_COMPLIANT).length;
    const disbursed = transactions.filter(t => t.disbursementStatus === DisbursementStatus.DISBURSED).length;

    return {
      totalTransactions: total,
      compliantTransactions: compliant,
      pendingApproval: pending,
      blocked,
      disbursed,
      complianceRate: total > 0 ? (compliant / total) * 100 : 0
    };
  }
}
