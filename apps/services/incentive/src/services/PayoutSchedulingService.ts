import { 
  IncentivePayout, 
  PayoutStatus,
  IncentiveTrigger,
  IncentiveScheme,
  PayoutSchedule,
  PayoutTrigger,
  PayoutTax,
  PayoutDeduction,
  BaseEntity
} from '@apent/shared';
import { logger } from '@apent/common';

export interface PayoutRequest {
  triggerId: string;
  amount: number;
  currency: string;
  scheduledDate?: Date;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  paymentMethod?: 'bank_transfer' | 'check' | 'cash' | 'salary_addition' | 'digital_wallet';
  metadata?: Record<string, any>;
}

export interface BatchPayoutRequest {
  triggerIds: string[];
  batchName: string;
  scheduledDate: Date;
  paymentMethod: 'bank_transfer' | 'check' | 'cash' | 'salary_addition' | 'digital_wallet';
  approvalRequired?: boolean;
  metadata?: Record<string, any>;
}

export interface PayoutProcessingResult {
  payout: IncentivePayout;
  status: 'scheduled' | 'processed' | 'failed' | 'requires_approval';
  errors?: string[];
  warnings?: string[];
  nextRetryDate?: Date;
}

export interface BatchPayoutResult {
  batchId: string;
  totalPayouts: number;
  successfulPayouts: number;
  failedPayouts: number;
  totalAmount: number;
  currency: string;
  payouts: PayoutProcessingResult[];
  batchStatus: 'completed' | 'partial' | 'failed';
  errors: string[];
}

export class PayoutSchedulingService {
  private readonly logger = logger.child({ service: 'payout-scheduling' });

  /**
   * Schedule a single payout
   */
  async schedulePayout(request: PayoutRequest): Promise<PayoutProcessingResult> {
    this.logger.info('Scheduling payout', { 
      triggerId: request.triggerId, 
      amount: request.amount 
    });

    try {
      // Get trigger details
      const trigger = await this.getTriggerDetails(request.triggerId);
      if (!trigger) {
        throw new Error(`Trigger ${request.triggerId} not found`);
      }

      // Validate trigger is approved
      if (trigger.status !== 'approved') {
        throw new Error(`Trigger ${request.triggerId} is not approved for payout`);
      }

      // Get employee details
      const employee = await this.getEmployeeDetails(trigger.employeeId);
      if (!employee) {
        throw new Error(`Employee ${trigger.employeeId} not found`);
      }

      // Calculate taxes and deductions
      const taxCalculations = await this.calculateTaxes(trigger, request.amount);
      const deductions = await this.calculateDeductions(trigger.employeeId, request.amount);

      // Create payout record
      const payout = await this.createPayout(trigger, request, taxCalculations, deductions);

      // Determine payment schedule
      const schedule = await this.determinePaymentSchedule(trigger.scheme, request.scheduledDate);
      payout.scheduledDate = schedule.paymentDate;

      // Check if approval is required
      if (schedule.approvalRequired || request.amount > 5000) {
        payout.status = PayoutStatus.PENDING;
        await this.submitForApproval(payout);
        
        return {
          payout,
          status: 'requires_approval'
        };
      }

      // Schedule immediate processing if within processing window
      if (this.isWithinProcessingWindow(schedule.paymentDate)) {
        const processingResult = await this.processPayment(payout);
        return processingResult;
      }

      // Save scheduled payout
      await this.savePayout(payout);

      this.logger.info('Payout scheduled successfully', { 
        payoutId: payout.id, 
        scheduledDate: payout.scheduledDate 
      });

      return {
        payout,
        status: 'scheduled'
      };

    } catch (error) {
      this.logger.error('Error scheduling payout', { 
        triggerId: request.triggerId, 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Process batch payouts
   */
  async processBatchPayouts(request: BatchPayoutRequest): Promise<BatchPayoutResult> {
    this.logger.info('Processing batch payouts', { 
      batchName: request.batchName,
      triggerCount: request.triggerIds.length 
    });

    const batchId = `batch-${Date.now()}`;
    const results: PayoutProcessingResult[] = [];
    let totalAmount = 0;
    let successCount = 0;
    let failedCount = 0;
    const errors: string[] = [];

    try {
      // Process each trigger
      for (const triggerId of request.triggerIds) {
        try {
          const trigger = await this.getTriggerDetails(triggerId);
          if (!trigger) {
            errors.push(`Trigger ${triggerId} not found`);
            failedCount++;
            continue;
          }

          const payoutRequest: PayoutRequest = {
            triggerId,
            amount: trigger.calculatedAmount,
            currency: trigger.currency,
            scheduledDate: request.scheduledDate,
            priority: 'medium',
            paymentMethod: request.paymentMethod,
            metadata: { ...request.metadata, batchId }
          };

          const result = await this.schedulePayout(payoutRequest);
          results.push(result);

          if (result.status === 'processed' || result.status === 'scheduled') {
            successCount++;
            totalAmount += trigger.calculatedAmount;
          } else {
            failedCount++;
          }

        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : 'Unknown error';
          errors.push(`Trigger ${triggerId}: ${errorMsg}`);
          failedCount++;
        }
      }

      // Determine batch status
      let batchStatus: 'completed' | 'partial' | 'failed';
      if (failedCount === 0) {
        batchStatus = 'completed';
      } else if (successCount > 0) {
        batchStatus = 'partial';
      } else {
        batchStatus = 'failed';
      }

      const batchResult: BatchPayoutResult = {
        batchId,
        totalPayouts: request.triggerIds.length,
        successfulPayouts: successCount,
        failedPayouts: failedCount,
        totalAmount,
        currency: results[0]?.payout?.currency || 'INR',
        payouts: results,
        batchStatus,
        errors
      };

      // Save batch summary
      await this.saveBatchSummary(batchResult);

      this.logger.info('Batch payout processing completed', {
        batchId,
        batchStatus,
        successCount,
        failedCount
      });

      return batchResult;

    } catch (error) {
      this.logger.error('Error processing batch payouts', { 
        batchId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Get scheduled payouts for a date range
   */
  async getScheduledPayouts(options: {
    startDate: Date;
    endDate: Date;
    status?: PayoutStatus;
    employeeId?: string;
    paymentMethod?: string;
    limit?: number;
    offset?: number;
  }): Promise<{
    payouts: IncentivePayout[];
    totalCount: number;
    totalAmount: number;
    currency: string;
    summary: {
      byStatus: Record<string, number>;
      byPaymentMethod: Record<string, number>;
      averageAmount: number;
    };
  }> {
    this.logger.info('Getting scheduled payouts', options);

    try {
      // Mock implementation - would query database
      const mockPayouts: IncentivePayout[] = [];

      // Apply filters
      let filteredPayouts = mockPayouts.filter(payout => {
        const payoutDate = new Date(payout.scheduledDate);
        return payoutDate >= options.startDate && payoutDate <= options.endDate;
      });

      if (options.status) {
        filteredPayouts = filteredPayouts.filter(p => p.status === options.status);
      }

      if (options.employeeId) {
        filteredPayouts = filteredPayouts.filter(p => p.employeeId === options.employeeId);
      }

      if (options.paymentMethod) {
        filteredPayouts = filteredPayouts.filter(p => p.paymentMethod === options.paymentMethod);
      }

      // Sort by scheduled date
      filteredPayouts.sort((a, b) => 
        new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime()
      );

      // Apply pagination
      const { limit = 100, offset = 0 } = options;
      const paginatedPayouts = filteredPayouts.slice(offset, offset + limit);

      // Calculate summary
      const totalAmount = filteredPayouts.reduce((sum, p) => sum + p.amount, 0);
      const currency = filteredPayouts[0]?.currency || 'INR';
      
      const byStatus = filteredPayouts.reduce((acc, p) => {
        acc[p.status] = (acc[p.status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const byPaymentMethod = filteredPayouts.reduce((acc, p) => {
        acc[p.paymentMethod] = (acc[p.paymentMethod] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      return {
        payouts: paginatedPayouts,
        totalCount: filteredPayouts.length,
        totalAmount,
        currency,
        summary: {
          byStatus,
          byPaymentMethod,
          averageAmount: filteredPayouts.length > 0 ? totalAmount / filteredPayouts.length : 0
        }
      };

    } catch (error) {
      this.logger.error('Error getting scheduled payouts', { 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Process due payouts (called by scheduler)
   */
  async processDuePayouts(processingDate: Date = new Date()): Promise<{
    processedCount: number;
    failedCount: number;
    totalAmount: number;
    results: PayoutProcessingResult[];
  }> {
    this.logger.info('Processing due payouts', { processingDate });

    try {
      // Get payouts due for processing
      const duePayouts = await this.getDuePayouts(processingDate);
      
      if (duePayouts.length === 0) {
        this.logger.info('No payouts due for processing');
        return {
          processedCount: 0,
          failedCount: 0,
          totalAmount: 0,
          results: []
        };
      }

      const results: PayoutProcessingResult[] = [];
      let processedCount = 0;
      let failedCount = 0;
      let totalAmount = 0;

      // Process each due payout
      for (const payout of duePayouts) {
        try {
          const result = await this.processPayment(payout);
          results.push(result);

          if (result.status === 'processed') {
            processedCount++;
            totalAmount += payout.amount;
          } else {
            failedCount++;
          }

        } catch (error) {
          this.logger.error('Error processing payout', { 
            payoutId: payout.id, 
            error: error instanceof Error ? error.message : 'Unknown error'
          });
          failedCount++;
        }
      }

      this.logger.info('Due payouts processing completed', {
        processedCount,
        failedCount,
        totalAmount
      });

      return {
        processedCount,
        failedCount,
        totalAmount,
        results
      };

    } catch (error) {
      this.logger.error('Error processing due payouts', { 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Retry failed payouts
   */
  async retryFailedPayouts(options: {
    payoutIds?: string[];
    maxRetries?: number;
    retryAfterHours?: number;
  } = {}): Promise<{
    retriedCount: number;
    successCount: number;
    failedCount: number;
    results: PayoutProcessingResult[];
  }> {
    this.logger.info('Retrying failed payouts', options);

    try {
      // Get failed payouts for retry
      const failedPayouts = await this.getFailedPayoutsForRetry(options);
      
      const results: PayoutProcessingResult[] = [];
      let successCount = 0;
      let failedCount = 0;

      for (const payout of failedPayouts) {
        try {
          // Increment retry count
          payout.retryCount = (payout.retryCount || 0) + 1;
          
          // Check if max retries exceeded
          if (payout.retryCount > (options.maxRetries || 3)) {
            this.logger.warn('Max retries exceeded for payout', { 
              payoutId: payout.id, 
              retryCount: payout.retryCount 
            });
            
            payout.status = PayoutStatus.FAILED;
            payout.failureReason = 'Max retries exceeded';
            await this.savePayout(payout);
            
            failedCount++;
            continue;
          }

          const result = await this.processPayment(payout);
          results.push(result);

          if (result.status === 'processed') {
            successCount++;
          } else {
            failedCount++;
          }

        } catch (error) {
          this.logger.error('Error retrying payout', { 
            payoutId: payout.id, 
            error: error instanceof Error ? error.message : 'Unknown error'
          });
          failedCount++;
        }
      }

      return {
        retriedCount: failedPayouts.length,
        successCount,
        failedCount,
        results
      };

    } catch (error) {
      this.logger.error('Error retrying failed payouts', { 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  // Private helper methods

  private async getTriggerDetails(triggerId: string): Promise<IncentiveTrigger | null> {
    // Mock implementation - would query database
    return null;
  }

  private async getEmployeeDetails(employeeId: string): Promise<any> {
    // Mock implementation - would query HR system
    return {
      id: employeeId,
      name: `Employee ${employeeId}`,
      bankDetails: {
        accountNumber: '1234567890',
        ifscCode: 'HDFC0001234',
        accountHolderName: `Employee ${employeeId}`
      }
    };
  }

  private async calculateTaxes(trigger: IncentiveTrigger, amount: number): Promise<PayoutTax[]> {
    // Mock tax calculation
    const taxes: PayoutTax[] = [];

    // TDS calculation (10% for incentives above 1000)
    if (amount > 1000) {
      taxes.push({
        taxType: 'TDS',
        taxRate: 10,
        taxableAmount: amount,
        taxAmount: amount * 0.1,
        jurisdiction: 'India'
      });
    }

    return taxes;
  }

  private async calculateDeductions(employeeId: string, amount: number): Promise<PayoutDeduction[]> {
    // Mock deduction calculation
    const deductions: PayoutDeduction[] = [];

    // Check for any pending clawbacks
    const pendingClawbacks = await this.getPendingClawbacks(employeeId);
    for (const clawback of pendingClawbacks) {
      const deductionAmount = Math.min(clawback.outstandingAmount, amount * 0.5); // Max 50% deduction
      if (deductionAmount > 0) {
        deductions.push({
          type: 'clawback',
          description: `Clawback recovery: ${clawback.clawbackNumber}`,
          amount: deductionAmount,
          reference: clawback.id
        });
      }
    }

    return deductions;
  }

  private async createPayout(
    trigger: IncentiveTrigger,
    request: PayoutRequest,
    taxes: PayoutTax[],
    deductions: PayoutDeduction[]
  ): Promise<IncentivePayout> {
    const grossAmount = request.amount;
    const totalTaxes = taxes.reduce((sum, tax) => sum + tax.taxAmount, 0);
    const totalDeductions = deductions.reduce((sum, deduction) => sum + deduction.amount, 0);
    const netAmount = grossAmount - totalTaxes - totalDeductions;

    const payout: IncentivePayout = {
      id: `payout-${Date.now()}`,
      payoutNumber: await this.generatePayoutNumber(),
      batchId: request.metadata?.batchId,
      employeeId: trigger.employeeId,
      amount: grossAmount,
      currency: request.currency,
      payoutDate: new Date(),
      scheduledDate: request.scheduledDate || new Date(),
      status: PayoutStatus.SCHEDULED,
      paymentMethod: request.paymentMethod || 'bank_transfer',
      bankDetails: await this.getEmployeeBankDetails(trigger.employeeId),
      retryCount: 0,
      maxRetries: 3,
      triggers: [{
        triggerId: trigger.id,
        schemeId: trigger.schemeId,
        schemeName: trigger.scheme?.name || 'Unknown Scheme',
        amount: grossAmount,
        calculatedAt: new Date(),
        eligibleAmount: grossAmount
      }],
      taxes,
      deductions,
      netAmount,
      metadata: request.metadata,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: 'system',
      updatedBy: 'system'
    };

    return payout;
  }

  private async determinePaymentSchedule(
    scheme: IncentiveScheme | undefined,
    requestedDate?: Date
  ): Promise<{ paymentDate: Date; approvalRequired: boolean }> {
    if (!scheme) {
      return {
        paymentDate: requestedDate || new Date(),
        approvalRequired: true
      };
    }

    const schedule = scheme.payoutSchedule;
    let paymentDate: Date;

    switch (schedule.frequency) {
      case 'immediate':
        paymentDate = new Date();
        break;
      
      case 'daily':
        paymentDate = this.getNextBusinessDay(new Date());
        break;
      
      case 'weekly':
        paymentDate = this.getNextWeeklyDate(schedule.dayOfWeek || 5); // Friday default
        break;
      
      case 'monthly':
        paymentDate = this.getNextMonthlyDate(schedule.dayOfMonth || 1);
        break;
      
      case 'quarterly':
        paymentDate = this.getNextQuarterlyDate();
        break;
      
      default:
        paymentDate = requestedDate || new Date();
    }

    // Apply cutoff days if specified
    if (schedule.cutoffDays && schedule.cutoffDays > 0) {
      paymentDate.setDate(paymentDate.getDate() + schedule.cutoffDays);
    }

    return {
      paymentDate,
      approvalRequired: schedule.approvalRequired
    };
  }

  private async processPayment(payout: IncentivePayout): Promise<PayoutProcessingResult> {
    this.logger.info('Processing payment', { payoutId: payout.id });

    try {
      // Update status to processing
      payout.status = PayoutStatus.PROCESSING;
      payout.processedBy = 'system';
      payout.processedAt = new Date();
      await this.savePayout(payout);

      // Validate payment details
      const validationResult = await this.validatePaymentDetails(payout);
      if (!validationResult.isValid) {
        payout.status = PayoutStatus.FAILED;
        payout.failureReason = validationResult.errors.join(', ');
        await this.savePayout(payout);

        return {
          payout,
          status: 'failed',
          errors: validationResult.errors
        };
      }

      // Process payment based on method
      const paymentResult = await this.executePayment(payout);
      
      if (paymentResult.success) {
        payout.status = PayoutStatus.COMPLETED;
        payout.transactionReference = paymentResult.transactionId;
        payout.payoutDate = new Date();
        
        // Update trigger status
        await this.updateTriggerStatus(payout.triggers[0].triggerId, 'processed');
        
        this.logger.info('Payment processed successfully', { 
          payoutId: payout.id,
          transactionId: paymentResult.transactionId
        });
      } else {
        payout.status = PayoutStatus.FAILED;
        payout.failureReason = paymentResult.errorMessage;
        
        this.logger.error('Payment processing failed', { 
          payoutId: payout.id,
          error: paymentResult.errorMessage
        });
      }

      await this.savePayout(payout);

      return {
        payout,
        status: paymentResult.success ? 'processed' : 'failed',
        errors: paymentResult.success ? undefined : [paymentResult.errorMessage || 'Payment failed']
      };

    } catch (error) {
      payout.status = PayoutStatus.FAILED;
      payout.failureReason = error instanceof Error ? error.message : 'Unknown error';
      await this.savePayout(payout);

      this.logger.error('Error processing payment', { 
        payoutId: payout.id, 
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      return {
        payout,
        status: 'failed',
        errors: [error instanceof Error ? error.message : 'Unknown error']
      };
    }
  }

  private isWithinProcessingWindow(scheduledDate: Date): boolean {
    const now = new Date();
    const diffHours = (scheduledDate.getTime() - now.getTime()) / (1000 * 60 * 60);
    return diffHours <= 1; // Process if within 1 hour
  }

  private async getDuePayouts(processingDate: Date): Promise<IncentivePayout[]> {
    // Mock implementation - would query database for payouts scheduled before or on processingDate
    return [];
  }

  private async getFailedPayoutsForRetry(options: any): Promise<IncentivePayout[]> {
    // Mock implementation - would query database for failed payouts eligible for retry
    return [];
  }

  private async getPendingClawbacks(employeeId: string): Promise<any[]> {
    // Mock implementation - would query database for pending clawbacks
    return [];
  }

  private async generatePayoutNumber(): Promise<string> {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const sequence = Math.floor(Math.random() * 9999) + 1;
    return `PAY-${date}-${sequence.toString().padStart(4, '0')}`;
  }

  private async getEmployeeBankDetails(employeeId: string): Promise<any> {
    // Mock implementation - would query HR system
    return {
      accountNumber: '1234567890',
      ifscCode: 'HDFC0001234',
      bankName: 'HDFC Bank',
      branchName: 'Main Branch',
      accountType: 'Savings',
      accountHolderName: `Employee ${employeeId}`
    };
  }

  private getNextBusinessDay(date: Date): Date {
    const nextDay = new Date(date);
    nextDay.setDate(nextDay.getDate() + 1);
    
    // Skip weekends
    while (nextDay.getDay() === 0 || nextDay.getDay() === 6) {
      nextDay.setDate(nextDay.getDate() + 1);
    }
    
    return nextDay;
  }

  private getNextWeeklyDate(dayOfWeek: number): Date {
    const now = new Date();
    const currentDay = now.getDay();
    const daysUntilTarget = (dayOfWeek - currentDay + 7) % 7;
    
    const targetDate = new Date(now);
    targetDate.setDate(now.getDate() + (daysUntilTarget === 0 ? 7 : daysUntilTarget));
    
    return targetDate;
  }

  private getNextMonthlyDate(dayOfMonth: number): Date {
    const now = new Date();
    const targetDate = new Date(now.getFullYear(), now.getMonth(), dayOfMonth);
    
    if (targetDate <= now) {
      targetDate.setMonth(targetDate.getMonth() + 1);
    }
    
    return targetDate;
  }

  private getNextQuarterlyDate(): Date {
    const now = new Date();
    const currentQuarter = Math.floor(now.getMonth() / 3);
    const nextQuarterMonth = (currentQuarter + 1) * 3;
    
    return new Date(now.getFullYear() + (nextQuarterMonth >= 12 ? 1 : 0), nextQuarterMonth % 12, 1);
  }

  private async validatePaymentDetails(payout: IncentivePayout): Promise<{
    isValid: boolean;
    errors: string[];
  }> {
    const errors: string[] = [];

    // Validate amount
    if (payout.netAmount <= 0) {
      errors.push('Net payout amount must be greater than zero');
    }

    // Validate bank details
    if (payout.paymentMethod === 'bank_transfer' && !payout.bankDetails) {
      errors.push('Bank details required for bank transfer');
    }

    // Validate employee
    const employee = await this.getEmployeeDetails(payout.employeeId);
    if (!employee) {
      errors.push(`Employee ${payout.employeeId} not found`);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  private async executePayment(payout: IncentivePayout): Promise<{
    success: boolean;
    transactionId?: string;
    errorMessage?: string;
  }> {
    // Mock payment processing
    this.logger.info('Executing payment', { 
      payoutId: payout.id,
      method: payout.paymentMethod,
      amount: payout.netAmount
    });

    // Simulate payment processing
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Mock 95% success rate
    const success = Math.random() > 0.05;
    
    if (success) {
      return {
        success: true,
        transactionId: `TXN-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      };
    } else {
      return {
        success: false,
        errorMessage: 'Payment gateway error: Insufficient funds or network timeout'
      };
    }
  }

  private async updateTriggerStatus(triggerId: string, status: string): Promise<void> {
    // Mock implementation - would update trigger status in database
    this.logger.debug('Updating trigger status', { triggerId, status });
  }

  private async submitForApproval(payout: IncentivePayout): Promise<void> {
    // Mock implementation - would submit payout for approval
    this.logger.info('Submitting payout for approval', { payoutId: payout.id });
  }

  private async savePayout(payout: IncentivePayout): Promise<void> {
    // Mock implementation - would save to database
    this.logger.debug('Saving payout', { payoutId: payout.id });
  }

  private async saveBatchSummary(batchResult: BatchPayoutResult): Promise<void> {
    // Mock implementation - would save batch summary to database
    this.logger.debug('Saving batch summary', { batchId: batchResult.batchId });
  }
}
