import { 
  IncentiveClawback, 
  ClawbackStatus,
  ClawbackReason,
  ClawbackInstallment,
  IncentivePayout,
  IncentiveTrigger,
  BaseEntity
} from '@apent/shared';
import { logger } from '@apent/common';

export interface ClawbackRequest {
  payoutId?: string;
  triggerId?: string;
  clawbackReason: ClawbackReason;
  clawbackAmount: number;
  currency: string;
  recoveryMethod: 'salary_deduction' | 'direct_recovery' | 'installments' | 'write_off';
  installmentPlan?: {
    numberOfInstallments: number;
    installmentAmount: number;
    startDate: Date;
    frequency: 'monthly' | 'bi_weekly' | 'weekly';
  };
  approvalRequired?: boolean;
  justification: string;
  metadata?: Record<string, any>;
}

export interface ClawbackProcessingResult {
  clawback: IncentiveClawback;
  status: 'initiated' | 'approved' | 'processing' | 'completed' | 'failed';
  recoveredAmount: number;
  remainingAmount: number;
  nextAction?: string;
  errors?: string[];
  warnings?: string[];
}

export interface RecoveryResult {
  success: boolean;
  recoveredAmount: number;
  transactionReference?: string;
  errorMessage?: string;
  nextRecoveryDate?: Date;
}

export interface ClawbackSummary {
  totalClawbacks: number;
  totalAmount: number;
  recoveredAmount: number;
  outstandingAmount: number;
  currency: string;
  byStatus: Record<string, number>;
  byReason: Record<string, number>;
  byRecoveryMethod: Record<string, number>;
  completionRate: number;
  averageRecoveryTime: number; // days
}

export class ClawbackService {
  private readonly logger = logger.child({ service: 'clawback' });

  /**
   * Initiate a clawback process
   */
  async initiateClawback(request: ClawbackRequest): Promise<ClawbackProcessingResult> {
    this.logger.info('Initiating clawback', { 
      payoutId: request.payoutId,
      triggerId: request.triggerId,
      amount: request.clawbackAmount,
      reason: request.clawbackReason
    });

    try {
      // Validate request
      await this.validateClawbackRequest(request);

      // Get related payout or trigger details
      const { payout, trigger } = await this.getClawbackContext(request);
      
      if (!payout && !trigger) {
        throw new Error('Either payout or trigger must be specified');
      }

      // Check for existing clawbacks
      const existingClawbacks = await this.getExistingClawbacks(request.payoutId, request.triggerId);
      if (existingClawbacks.length > 0 && request.clawbackReason !== ClawbackReason.MANUAL_ADJUSTMENT) {
        throw new Error('Clawback already exists for this payout/trigger');
      }

      // Validate clawback amount
      const maxClawbackAmount = await this.calculateMaxClawbackAmount(payout, trigger);
      if (request.clawbackAmount > maxClawbackAmount) {
        throw new Error(`Clawback amount ${request.clawbackAmount} exceeds maximum allowed ${maxClawbackAmount}`);
      }

      // Create clawback record
      const clawback = await this.createClawback(request, payout, trigger);

      // Create installment plan if needed
      if (request.recoveryMethod === 'installments' && request.installmentPlan) {
        clawback.installmentPlan = this.createInstallmentPlan(
          request.clawbackAmount,
          request.installmentPlan
        );
      }

      // Check if approval is required
      if (request.approvalRequired || this.requiresApproval(clawback)) {
        clawback.approvalRequired = true;
        clawback.status = ClawbackStatus.PENDING;
        
        await this.submitForApproval(clawback);
        await this.saveClawback(clawback);

        return {
          clawback,
          status: 'initiated',
          recoveredAmount: 0,
          remainingAmount: clawback.clawbackAmount,
          nextAction: 'Awaiting approval'
        };
      }

      // Auto-approve and process if applicable
      return await this.processApprovedClawback(clawback);

    } catch (error) {
      this.logger.error('Error initiating clawback', { 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Approve a pending clawback
   */
  async approveClawback(clawbackId: string, approvedBy: string, comments?: string): Promise<ClawbackProcessingResult> {
    this.logger.info('Approving clawback', { clawbackId, approvedBy });

    try {
      const clawback = await this.getClawbackDetails(clawbackId);
      if (!clawback) {
        throw new Error(`Clawback ${clawbackId} not found`);
      }

      if (clawback.status !== ClawbackStatus.PENDING) {
        throw new Error(`Clawback ${clawbackId} is not pending approval`);
      }

      // Update approval details
      clawback.approvedBy = approvedBy;
      clawback.approvedAt = new Date();
      clawback.notes = comments;

      // Process the approved clawback
      return await this.processApprovedClawback(clawback);

    } catch (error) {
      this.logger.error('Error approving clawback', { 
        clawbackId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Process recovery for a clawback (called by scheduler)
   */
  async processRecovery(clawbackId: string): Promise<ClawbackProcessingResult> {
    this.logger.info('Processing recovery', { clawbackId });

    try {
      const clawback = await this.getClawbackDetails(clawbackId);
      if (!clawback) {
        throw new Error(`Clawback ${clawbackId} not found`);
      }

      if (clawback.status !== ClawbackStatus.IN_PROGRESS) {
        throw new Error(`Clawback ${clawbackId} is not in progress`);
      }

      // Process recovery based on method
      let recoveryResult: RecoveryResult;

      switch (clawback.recoveryMethod) {
        case 'salary_deduction':
          recoveryResult = await this.processSalaryDeduction(clawback);
          break;
        
        case 'direct_recovery':
          recoveryResult = await this.processDirectRecovery(clawback);
          break;
        
        case 'installments':
          recoveryResult = await this.processInstallmentRecovery(clawback);
          break;
        
        case 'write_off':
          recoveryResult = await this.processWriteOff(clawback);
          break;
        
        default:
          throw new Error(`Unsupported recovery method: ${clawback.recoveryMethod}`);
      }

      // Update clawback with recovery result
      clawback.recoveredAmount += recoveryResult.recoveredAmount;
      clawback.outstandingAmount = clawback.clawbackAmount - clawback.recoveredAmount;

      // Determine next status
      if (clawback.outstandingAmount <= 0) {
        clawback.status = ClawbackStatus.COMPLETED;
      } else if (!recoveryResult.success) {
        clawback.status = ClawbackStatus.FAILED;
      }

      await this.saveClawback(clawback);

      // Log recovery transaction
      await this.logRecoveryTransaction(clawback, recoveryResult);

      this.logger.info('Recovery processed', { 
        clawbackId,
        recoveredAmount: recoveryResult.recoveredAmount,
        outstandingAmount: clawback.outstandingAmount
      });

      return {
        clawback,
        status: clawback.status === ClawbackStatus.COMPLETED ? 'completed' : 'processing',
        recoveredAmount: clawback.recoveredAmount,
        remainingAmount: clawback.outstandingAmount,
        errors: recoveryResult.success ? undefined : [recoveryResult.errorMessage || 'Recovery failed']
      };

    } catch (error) {
      this.logger.error('Error processing recovery', { 
        clawbackId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Get clawback summary for reporting
   */
  async getClawbackSummary(options: {
    startDate?: Date;
    endDate?: Date;
    employeeId?: string;
    status?: ClawbackStatus;
    reason?: ClawbackReason;
  } = {}): Promise<ClawbackSummary> {
    this.logger.info('Getting clawback summary', options);

    try {
      // Mock implementation - would query database
      const clawbacks = await this.getClawbacks(options);

      const totalClawbacks = clawbacks.length;
      const totalAmount = clawbacks.reduce((sum, c) => sum + c.clawbackAmount, 0);
      const recoveredAmount = clawbacks.reduce((sum, c) => sum + c.recoveredAmount, 0);
      const outstandingAmount = totalAmount - recoveredAmount;

      const byStatus = clawbacks.reduce((acc, c) => {
        acc[c.status] = (acc[c.status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const byReason = clawbacks.reduce((acc, c) => {
        acc[c.clawbackReason] = (acc[c.clawbackReason] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const byRecoveryMethod = clawbacks.reduce((acc, c) => {
        acc[c.recoveryMethod] = (acc[c.recoveryMethod] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const completedClawbacks = clawbacks.filter(c => c.status === ClawbackStatus.COMPLETED);
      const completionRate = totalClawbacks > 0 ? (completedClawbacks.length / totalClawbacks) * 100 : 0;

      // Calculate average recovery time for completed clawbacks
      const averageRecoveryTime = completedClawbacks.length > 0
        ? completedClawbacks.reduce((sum, c) => {
            const daysDiff = Math.floor((new Date().getTime() - new Date(c.createdAt).getTime()) / (1000 * 60 * 60 * 24));
            return sum + daysDiff;
          }, 0) / completedClawbacks.length
        : 0;

      return {
        totalClawbacks,
        totalAmount,
        recoveredAmount,
        outstandingAmount,
        currency: clawbacks[0]?.currency || 'INR',
        byStatus,
        byReason,
        byRecoveryMethod,
        completionRate,
        averageRecoveryTime
      };

    } catch (error) {
      this.logger.error('Error getting clawback summary', { 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Process due installments (called by scheduler)
   */
  async processDueInstallments(processingDate: Date = new Date()): Promise<{
    processedCount: number;
    failedCount: number;
    totalRecovered: number;
    results: Array<{
      clawbackId: string;
      installmentNumber: number;
      success: boolean;
      recoveredAmount: number;
      error?: string;
    }>;
  }> {
    this.logger.info('Processing due installments', { processingDate });

    try {
      // Get clawbacks with due installments
      const dueInstallments = await this.getDueInstallments(processingDate);
      
      const results: Array<{
        clawbackId: string;
        installmentNumber: number;
        success: boolean;
        recoveredAmount: number;
        error?: string;
      }> = [];

      let processedCount = 0;
      let failedCount = 0;
      let totalRecovered = 0;

      for (const { clawback, installment } of dueInstallments) {
        try {
          const recoveryResult = await this.processInstallment(clawback, installment);
          
          results.push({
            clawbackId: clawback.id,
            installmentNumber: installment.installmentNumber,
            success: recoveryResult.success,
            recoveredAmount: recoveryResult.recoveredAmount,
            error: recoveryResult.errorMessage
          });

          if (recoveryResult.success) {
            processedCount++;
            totalRecovered += recoveryResult.recoveredAmount;
          } else {
            failedCount++;
          }

        } catch (error) {
          failedCount++;
          results.push({
            clawbackId: clawback.id,
            installmentNumber: installment.installmentNumber,
            success: false,
            recoveredAmount: 0,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }

      return {
        processedCount,
        failedCount,
        totalRecovered,
        results
      };

    } catch (error) {
      this.logger.error('Error processing due installments', { 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  // Private helper methods

  private async validateClawbackRequest(request: ClawbackRequest): Promise<void> {
    if (!request.payoutId && !request.triggerId) {
      throw new Error('Either payoutId or triggerId must be provided');
    }

    if (request.clawbackAmount <= 0) {
      throw new Error('Clawback amount must be greater than zero');
    }

    if (request.recoveryMethod === 'installments' && !request.installmentPlan) {
      throw new Error('Installment plan is required for installment recovery method');
    }
  }

  private async getClawbackContext(request: ClawbackRequest): Promise<{
    payout?: IncentivePayout;
    trigger?: IncentiveTrigger;
  }> {
    let payout: IncentivePayout | undefined;
    let trigger: IncentiveTrigger | undefined;

    if (request.payoutId) {
      payout = await this.getPayoutDetails(request.payoutId) || undefined;
    }

    if (request.triggerId) {
      trigger = await this.getTriggerDetails(request.triggerId) || undefined;
    }

    return { payout, trigger };
  }

  private async getExistingClawbacks(payoutId?: string, triggerId?: string): Promise<IncentiveClawback[]> {
    // Mock implementation - would query database
    return [];
  }

  private async calculateMaxClawbackAmount(payout?: IncentivePayout, trigger?: IncentiveTrigger): Promise<number> {
    if (payout) {
      // Can clawback up to the net amount paid
      return payout.netAmount;
    }

    if (trigger) {
      // Can clawback up to the calculated amount
      return trigger.calculatedAmount;
    }

    return 0;
  }

  private async createClawback(
    request: ClawbackRequest,
    payout?: IncentivePayout,
    trigger?: IncentiveTrigger
  ): Promise<IncentiveClawback> {
    const clawback: IncentiveClawback = {
      id: `clawback-${Date.now()}`,
      clawbackNumber: await this.generateClawbackNumber(),
      originalPayoutId: request.payoutId || 'unknown',
      originalPayout: payout,
      triggerId: request.triggerId,
      trigger: trigger,
      clawbackReason: request.clawbackReason,
      clawbackAmount: request.clawbackAmount,
      currency: request.currency,
      clawbackDate: new Date(),
      recoveryMethod: request.recoveryMethod,
      status: ClawbackStatus.PENDING,
      approvalRequired: request.approvalRequired || false,
      recoveredAmount: 0,
      outstandingAmount: request.clawbackAmount,
      notes: request.justification,
      metadata: request.metadata,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: 'system',
      updatedBy: 'system'
    };

    return clawback;
  }

  private createInstallmentPlan(
    totalAmount: number,
    plan: ClawbackRequest['installmentPlan']
  ): ClawbackInstallment[] {
    if (!plan) return [];

    const installments: ClawbackInstallment[] = [];
    let currentDate = new Date(plan.startDate);

    for (let i = 1; i <= plan.numberOfInstallments; i++) {
      installments.push({
        installmentNumber: i,
        dueDate: new Date(currentDate),
        amount: plan.installmentAmount,
        status: 'pending'
      });

      // Calculate next due date based on frequency
      switch (plan.frequency) {
        case 'weekly':
          currentDate.setDate(currentDate.getDate() + 7);
          break;
        case 'bi_weekly':
          currentDate.setDate(currentDate.getDate() + 14);
          break;
        case 'monthly':
          currentDate.setMonth(currentDate.getMonth() + 1);
          break;
      }
    }

    return installments;
  }

  private requiresApproval(clawback: IncentiveClawback): boolean {
    // Require approval for high amounts or certain reasons
    return (
      clawback.clawbackAmount > 10000 ||
      clawback.clawbackReason === ClawbackReason.FRAUD_DETECTED ||
      clawback.recoveryMethod === 'write_off'
    );
  }

  private async processApprovedClawback(clawback: IncentiveClawback): Promise<ClawbackProcessingResult> {
    clawback.status = ClawbackStatus.IN_PROGRESS;
    await this.saveClawback(clawback);

    // For immediate recovery methods, process now
    if (clawback.recoveryMethod === 'direct_recovery' || clawback.recoveryMethod === 'write_off') {
      return await this.processRecovery(clawback.id);
    }

    // For salary deduction and installments, schedule for later processing
    await this.scheduleRecovery(clawback);

    return {
      clawback,
      status: 'processing',
      recoveredAmount: 0,
      remainingAmount: clawback.clawbackAmount,
      nextAction: `Recovery scheduled via ${clawback.recoveryMethod}`
    };
  }

  private async processSalaryDeduction(clawback: IncentiveClawback): Promise<RecoveryResult> {
    this.logger.info('Processing salary deduction', { clawbackId: clawback.id });

    // Mock implementation - would integrate with payroll system
    const success = Math.random() > 0.1; // 90% success rate
    
    if (success) {
      const recoveredAmount = Math.min(clawback.outstandingAmount, clawback.clawbackAmount);
      return {
        success: true,
        recoveredAmount,
        transactionReference: `SAL-${Date.now()}`
      };
    } else {
      return {
        success: false,
        recoveredAmount: 0,
        errorMessage: 'Salary deduction failed: Employee not on payroll',
        nextRecoveryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // Retry in 30 days
      };
    }
  }

  private async processDirectRecovery(clawback: IncentiveClawback): Promise<RecoveryResult> {
    this.logger.info('Processing direct recovery', { clawbackId: clawback.id });

    // Mock implementation - would process bank transfer or other direct method
    const success = Math.random() > 0.2; // 80% success rate
    
    if (success) {
      return {
        success: true,
        recoveredAmount: clawback.outstandingAmount,
        transactionReference: `DIR-${Date.now()}`
      };
    } else {
      return {
        success: false,
        recoveredAmount: 0,
        errorMessage: 'Direct recovery failed: Insufficient funds in employee account'
      };
    }
  }

  private async processInstallmentRecovery(clawback: IncentiveClawback): Promise<RecoveryResult> {
    this.logger.info('Processing installment recovery', { clawbackId: clawback.id });

    if (!clawback.installmentPlan || clawback.installmentPlan.length === 0) {
      return {
        success: false,
        recoveredAmount: 0,
        errorMessage: 'No installment plan found'
      };
    }

    // Find next due installment
    const dueInstallment = clawback.installmentPlan.find(i => 
      i.status === 'pending' && new Date(i.dueDate) <= new Date()
    );

    if (!dueInstallment) {
      return {
        success: false,
        recoveredAmount: 0,
        errorMessage: 'No installments due for recovery'
      };
    }

    return await this.processInstallment(clawback, dueInstallment);
  }

  private async processInstallment(
    clawback: IncentiveClawback, 
    installment: ClawbackInstallment
  ): Promise<RecoveryResult> {
    this.logger.info('Processing installment', { 
      clawbackId: clawback.id, 
      installmentNumber: installment.installmentNumber 
    });

    // Mock installment processing
    const success = Math.random() > 0.15; // 85% success rate
    
    if (success) {
      installment.status = 'recovered';
      installment.recoveredAmount = installment.amount;
      installment.recoveredDate = new Date();
      
      return {
        success: true,
        recoveredAmount: installment.amount,
        transactionReference: `INST-${clawback.id}-${installment.installmentNumber}`
      };
    } else {
      installment.status = 'overdue';
      
      return {
        success: false,
        recoveredAmount: 0,
        errorMessage: 'Installment recovery failed: Payment method declined',
        nextRecoveryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // Retry in 7 days
      };
    }
  }

  private async processWriteOff(clawback: IncentiveClawback): Promise<RecoveryResult> {
    this.logger.info('Processing write-off', { clawbackId: clawback.id });

    // Write-off is always successful (marking as unrecoverable)
    return {
      success: true,
      recoveredAmount: 0, // No actual recovery, just marking as written off
      transactionReference: `WO-${Date.now()}`
    };
  }

  private async getClawbackDetails(clawbackId: string): Promise<IncentiveClawback | null> {
    // Mock implementation - would query database
    return null;
  }

  private async getPayoutDetails(payoutId: string): Promise<IncentivePayout | null> {
    // Mock implementation - would query database
    return null;
  }

  private async getTriggerDetails(triggerId: string): Promise<IncentiveTrigger | null> {
    // Mock implementation - would query database
    return null;
  }

  private async getClawbacks(options: any): Promise<IncentiveClawback[]> {
    // Mock implementation - would query database with filters
    return [];
  }

  private async getDueInstallments(processingDate: Date): Promise<Array<{
    clawback: IncentiveClawback;
    installment: ClawbackInstallment;
  }>> {
    // Mock implementation - would query database for due installments
    return [];
  }

  private async generateClawbackNumber(): Promise<string> {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const sequence = Math.floor(Math.random() * 9999) + 1;
    return `CLB-${date}-${sequence.toString().padStart(4, '0')}`;
  }

  private async submitForApproval(clawback: IncentiveClawback): Promise<void> {
    // Mock implementation - would submit for approval workflow
    this.logger.info('Submitting clawback for approval', { clawbackId: clawback.id });
  }

  private async scheduleRecovery(clawback: IncentiveClawback): Promise<void> {
    // Mock implementation - would schedule recovery task
    this.logger.info('Scheduling recovery', { 
      clawbackId: clawback.id, 
      method: clawback.recoveryMethod 
    });
  }

  private async logRecoveryTransaction(
    clawback: IncentiveClawback, 
    result: RecoveryResult
  ): Promise<void> {
    // Mock implementation - would log transaction details
    this.logger.info('Logging recovery transaction', { 
      clawbackId: clawback.id,
      success: result.success,
      amount: result.recoveredAmount
    });
  }

  private async saveClawback(clawback: IncentiveClawback): Promise<void> {
    // Mock implementation - would save to database
    this.logger.debug('Saving clawback', { clawbackId: clawback.id });
  }
}
