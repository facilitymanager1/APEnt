import { logger } from '@apent/common';
import { FailureType, SeverityLevel } from '../types/rca';

/**
 * Integration service for recording failures to the RCA Engine
 * This service should be used by other microservices to report failures
 */
export class RCAIntegrationService {
  private rcaServiceUrl: string;
  private defaultHeaders: Record<string, string>;

  constructor(rcaServiceUrl = 'http://localhost:3006', userId = 'system', userEmail = 'system@apent.com') {
    this.rcaServiceUrl = rcaServiceUrl;
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      'X-User-Id': userId,
      'X-User-Email': userEmail
    };
  }

  /**
   * Record an invoice revision failure
   */
  async recordInvoiceRevision(data: {
    invoiceId: string;
    originalAmount: number;
    revisedAmount: number;
    revisionReason: string;
    errorDetails?: any;
  }): Promise<string | null> {
    try {
      const failureData = {
        type: FailureType.INVOICE_REVISION,
        category: 'financial',
        description: `Invoice revision required: ${data.revisionReason}`,
        severity: this.calculateInvoiceRevisionSeverity(data.originalAmount, data.revisedAmount),
        affectedSystems: ['finance', 'erp', 'accounting'],
        metadata: {
          invoiceId: data.invoiceId,
          originalAmount: data.originalAmount,
          revisedAmount: data.revisedAmount,
          revisionReason: data.revisionReason,
          amountDifference: Math.abs(data.revisedAmount - data.originalAmount),
          percentageChange: ((data.revisedAmount - data.originalAmount) / data.originalAmount) * 100,
          errorDetails: data.errorDetails
        },
        rootCauses: this.identifyInvoiceRevisionCauses(data.revisionReason)
      };

      return await this.recordFailure(failureData);
    } catch (error) {
      logger.error('Failed to record invoice revision failure:', error);
      return null;
    }
  }

  /**
   * Record an incentive reversal failure
   */
  async recordIncentiveReversal(data: {
    incentiveId: string;
    programType: string;
    originalAmount: number;
    reversalReason: string;
    affectedUser: string;
    calculationError?: any;
  }): Promise<string | null> {
    try {
      const failureData = {
        type: FailureType.INCENTIVE_REVERSAL,
        category: 'incentive',
        description: `Incentive reversal required: ${data.reversalReason}`,
        severity: this.calculateIncentiveReversalSeverity(data.originalAmount, data.programType),
        affectedSystems: ['incentive', 'crm', 'finance'],
        metadata: {
          incentiveId: data.incentiveId,
          programType: data.programType,
          originalAmount: data.originalAmount,
          reversalReason: data.reversalReason,
          affectedUser: data.affectedUser,
          calculationError: data.calculationError
        },
        rootCauses: this.identifyIncentiveReversalCauses(data.reversalReason)
      };

      return await this.recordFailure(failureData);
    } catch (error) {
      logger.error('Failed to record incentive reversal failure:', error);
      return null;
    }
  }

  /**
   * Record a payment failure
   */
  async recordPaymentFailure(data: {
    paymentId: string;
    amount: number;
    paymentMethod: string;
    errorCode?: string;
    errorMessage: string;
    customerId?: string;
  }): Promise<string | null> {
    try {
      const failureData = {
        type: FailureType.PAYMENT_FAILURE,
        category: 'payment',
        description: `Payment processing failed: ${data.errorMessage}`,
        severity: this.calculatePaymentFailureSeverity(data.amount, data.errorCode),
        affectedSystems: ['payment', 'finance', 'bank-integration'],
        metadata: {
          paymentId: data.paymentId,
          amount: data.amount,
          paymentMethod: data.paymentMethod,
          errorCode: data.errorCode,
          errorMessage: data.errorMessage,
          customerId: data.customerId
        },
        rootCauses: this.identifyPaymentFailureCauses(data.errorCode, data.errorMessage)
      };

      return await this.recordFailure(failureData);
    } catch (error) {
      logger.error('Failed to record payment failure:', error);
      return null;
    }
  }

  /**
   * Record an approval timeout failure
   */
  async recordApprovalTimeout(data: {
    requestId: string;
    requestType: string;
    submittedAt: Date;
    expectedApprovalTime: number; // hours
    currentApprover: string;
    approvalLevel: number;
  }): Promise<string | null> {
    try {
      const hoursOverdue = (Date.now() - data.submittedAt.getTime()) / (1000 * 60 * 60) - data.expectedApprovalTime;

      const failureData = {
        type: FailureType.APPROVAL_TIMEOUT,
        category: 'workflow',
        description: `Approval timeout for ${data.requestType} request`,
        severity: this.calculateApprovalTimeoutSeverity(hoursOverdue, data.approvalLevel),
        affectedSystems: ['workflow', 'approval', data.requestType],
        metadata: {
          requestId: data.requestId,
          requestType: data.requestType,
          submittedAt: data.submittedAt,
          expectedApprovalTime: data.expectedApprovalTime,
          currentApprover: data.currentApprover,
          approvalLevel: data.approvalLevel,
          hoursOverdue: hoursOverdue
        },
        rootCauses: this.identifyApprovalTimeoutCauses(hoursOverdue, data.currentApprover)
      };

      return await this.recordFailure(failureData);
    } catch (error) {
      logger.error('Failed to record approval timeout failure:', error);
      return null;
    }
  }

  /**
   * Record a validation error
   */
  async recordValidationError(data: {
    entityType: string;
    entityId: string;
    validationRules: string[];
    failedValidations: string[];
    inputData?: any;
  }): Promise<string | null> {
    try {
      const failureData = {
        type: FailureType.VALIDATION_ERROR,
        category: 'data-quality',
        description: `Validation failed for ${data.entityType}: ${data.failedValidations.join(', ')}`,
        severity: this.calculateValidationErrorSeverity(data.failedValidations.length),
        affectedSystems: ['validation', 'data-entry', data.entityType],
        metadata: {
          entityType: data.entityType,
          entityId: data.entityId,
          validationRules: data.validationRules,
          failedValidations: data.failedValidations,
          failureRate: (data.failedValidations.length / data.validationRules.length) * 100,
          inputData: data.inputData
        },
        rootCauses: this.identifyValidationErrorCauses(data.failedValidations)
      };

      return await this.recordFailure(failureData);
    } catch (error) {
      logger.error('Failed to record validation error:', error);
      return null;
    }
  }

  /**
   * Record a system error
   */
  async recordSystemError(data: {
    service: string;
    operation: string;
    errorType: string;
    errorMessage: string;
    stackTrace?: string;
    userId?: string;
  }): Promise<string | null> {
    try {
      const failureData = {
        type: FailureType.SYSTEM_ERROR,
        category: 'technical',
        description: `System error in ${data.service}.${data.operation}: ${data.errorMessage}`,
        severity: this.calculateSystemErrorSeverity(data.errorType),
        affectedSystems: [data.service],
        metadata: {
          service: data.service,
          operation: data.operation,
          errorType: data.errorType,
          errorMessage: data.errorMessage,
          stackTrace: data.stackTrace,
          userId: data.userId
        },
        rootCauses: this.identifySystemErrorCauses(data.errorType, data.errorMessage)
      };

      return await this.recordFailure(failureData);
    } catch (error) {
      logger.error('Failed to record system error:', error);
      return null;
    }
  }

  /**
   * Generic method to record any failure
   */
  private async recordFailure(failureData: any): Promise<string | null> {
    try {
      const response = await fetch(`${this.rcaServiceUrl}/api/rca/failures`, {
        method: 'POST',
        headers: this.defaultHeaders,
        body: JSON.stringify(failureData)
      });

      if (!response.ok) {
        throw new Error(`Failed to record failure: ${response.status} ${response.statusText}`);
      }

      const result: any = await response.json();
      
      if (result.success) {
        logger.info(`Failure recorded with ID: ${result.data.failureId}`, {
          type: failureData.type,
          category: failureData.category
        });
        return result.data.failureId;
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      logger.error('Error recording failure to RCA service:', error);
      return null;
    }
  }

  // Helper methods for severity calculation
  private calculateInvoiceRevisionSeverity(original: number, revised: number): SeverityLevel {
    const amountDiff = Math.abs(revised - original);
    const percentageChange = (amountDiff / original) * 100;

    if (amountDiff > 100000 || percentageChange > 50) return SeverityLevel.CRITICAL;
    if (amountDiff > 50000 || percentageChange > 25) return SeverityLevel.HIGH;
    if (amountDiff > 10000 || percentageChange > 10) return SeverityLevel.MEDIUM;
    return SeverityLevel.LOW;
  }

  private calculateIncentiveReversalSeverity(amount: number, programType: string): SeverityLevel {
    if (amount > 50000 || programType === 'executive') return SeverityLevel.CRITICAL;
    if (amount > 20000 || programType === 'manager') return SeverityLevel.HIGH;
    if (amount > 5000) return SeverityLevel.MEDIUM;
    return SeverityLevel.LOW;
  }

  private calculatePaymentFailureSeverity(amount: number, errorCode?: string): SeverityLevel {
    const criticalErrors = ['INSUFFICIENT_FUNDS', 'CARD_DECLINED', 'FRAUD_DETECTED'];
    
    if (amount > 100000 || (errorCode && criticalErrors.includes(errorCode))) {
      return SeverityLevel.CRITICAL;
    }
    if (amount > 50000) return SeverityLevel.HIGH;
    if (amount > 10000) return SeverityLevel.MEDIUM;
    return SeverityLevel.LOW;
  }

  private calculateApprovalTimeoutSeverity(hoursOverdue: number, approvalLevel: number): SeverityLevel {
    if (hoursOverdue > 72 || approvalLevel >= 3) return SeverityLevel.CRITICAL;
    if (hoursOverdue > 24 || approvalLevel === 2) return SeverityLevel.HIGH;
    if (hoursOverdue > 8) return SeverityLevel.MEDIUM;
    return SeverityLevel.LOW;
  }

  private calculateValidationErrorSeverity(failedCount: number): SeverityLevel {
    if (failedCount > 5) return SeverityLevel.CRITICAL;
    if (failedCount > 3) return SeverityLevel.HIGH;
    if (failedCount > 1) return SeverityLevel.MEDIUM;
    return SeverityLevel.LOW;
  }

  private calculateSystemErrorSeverity(errorType: string): SeverityLevel {
    const criticalTypes = ['DATABASE_CONNECTION', 'MEMORY_LEAK', 'SECURITY_BREACH'];
    const highTypes = ['API_TIMEOUT', 'SERVICE_UNAVAILABLE', 'DATA_CORRUPTION'];
    
    if (criticalTypes.includes(errorType)) return SeverityLevel.CRITICAL;
    if (highTypes.includes(errorType)) return SeverityLevel.HIGH;
    return SeverityLevel.MEDIUM;
  }

  // Helper methods for root cause identification
  private identifyInvoiceRevisionCauses(reason: string): string[] {
    const causes: string[] = [];
    
    if (reason.toLowerCase().includes('tax')) {
      causes.push('outdated_tax_rates', 'manual_tax_calculation');
    }
    if (reason.toLowerCase().includes('discount')) {
      causes.push('incorrect_discount_rules', 'manual_discount_entry');
    }
    if (reason.toLowerCase().includes('amount')) {
      causes.push('calculation_error', 'data_entry_mistake');
    }
    if (reason.toLowerCase().includes('customer')) {
      causes.push('incorrect_customer_data', 'pricing_rule_mismatch');
    }
    
    return causes.length > 0 ? causes : ['manual_process_error'];
  }

  private identifyIncentiveReversalCauses(reason: string): string[] {
    const causes: string[] = [];
    
    if (reason.toLowerCase().includes('calculation')) {
      causes.push('calculation_logic_error', 'parameter_mismatch');
    }
    if (reason.toLowerCase().includes('eligibility')) {
      causes.push('eligibility_rule_error', 'data_inconsistency');
    }
    if (reason.toLowerCase().includes('duplicate')) {
      causes.push('duplicate_processing', 'workflow_error');
    }
    if (reason.toLowerCase().includes('approval')) {
      causes.push('approval_bypass', 'insufficient_validation');
    }
    
    return causes.length > 0 ? causes : ['process_design_flaw'];
  }

  private identifyPaymentFailureCauses(errorCode?: string, errorMessage?: string): string[] {
    const causes: string[] = [];
    
    if (errorCode) {
      switch (errorCode) {
        case 'INSUFFICIENT_FUNDS':
          causes.push('customer_account_balance', 'timing_issue');
          break;
        case 'CARD_DECLINED':
          causes.push('card_validation_failure', 'bank_communication');
          break;
        case 'NETWORK_ERROR':
          causes.push('network_connectivity', 'api_timeout');
          break;
        case 'FRAUD_DETECTED':
          causes.push('fraud_detection_system', 'suspicious_activity');
          break;
        default:
          causes.push('unknown_payment_error');
      }
    }
    
    if (errorMessage?.toLowerCase().includes('timeout')) {
      causes.push('api_timeout', 'network_latency');
    }
    
    return causes.length > 0 ? causes : ['payment_processing_error'];
  }

  private identifyApprovalTimeoutCauses(hoursOverdue: number, approver: string): string[] {
    const causes: string[] = [];
    
    if (hoursOverdue > 48) {
      causes.push('approver_unavailable', 'notification_failure');
    }
    if (hoursOverdue > 24) {
      causes.push('workload_overload', 'priority_unclear');
    }
    
    if (approver.includes('manager')) {
      causes.push('management_bottleneck');
    }
    
    causes.push('workflow_inefficiency');
    return causes;
  }

  private identifyValidationErrorCauses(failedValidations: string[]): string[] {
    const causes: string[] = [];
    
    if (failedValidations.some(v => v.includes('required'))) {
      causes.push('missing_required_data', 'form_design_issue');
    }
    if (failedValidations.some(v => v.includes('format'))) {
      causes.push('data_format_error', 'user_input_error');
    }
    if (failedValidations.some(v => v.includes('range'))) {
      causes.push('business_rule_violation', 'validation_rule_outdated');
    }
    
    return causes.length > 0 ? causes : ['validation_rule_error'];
  }

  private identifySystemErrorCauses(errorType: string, errorMessage: string): string[] {
    const causes: string[] = [];
    
    if (errorType.includes('DATABASE')) {
      causes.push('database_connectivity', 'query_performance');
    }
    if (errorType.includes('MEMORY')) {
      causes.push('memory_leak', 'resource_management');
    }
    if (errorType.includes('API')) {
      causes.push('api_integration', 'service_dependency');
    }
    if (errorMessage.toLowerCase().includes('timeout')) {
      causes.push('performance_issue', 'resource_contention');
    }
    
    return causes.length > 0 ? causes : ['technical_debt'];
  }
}

// Export singleton instance
export const rcaIntegration = new RCAIntegrationService();
