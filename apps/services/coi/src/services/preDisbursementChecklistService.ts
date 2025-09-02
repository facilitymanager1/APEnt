import {
  PreDisbursementChecklist,
  ChecklistItem,
  ChecklistEvaluationResult,
  ChecklistItemResult,
  IncentiveTransaction,
  ComplianceResult,
  ChecklistCategory,
  ValidationRule,
  ValidationRuleType,
  ValidationSeverity,
  DocumentationRequirement
} from '../types/compliance';
import { logger } from '@apent/common';

export class PreDisbursementChecklistService {
  private checklists: Map<string, PreDisbursementChecklist> = new Map();

  constructor() {
    this.initializeDefaultChecklists();
  }

  /**
   * Initialize default pre-disbursement checklists
   */
  private initializeDefaultChecklists(): void {
    const incentiveChecklist: PreDisbursementChecklist = {
      id: 'CHECKLIST_INCENTIVE_001',
      checklistName: 'Incentive Disbursement Checklist',
      transactionType: 'INCENTIVE_PAYMENT',
      version: '1.0',
      completionRequired: true,
      approvalRequired: true,
      items: [
        {
          id: 'ITEM_001',
          itemNumber: 1,
          description: 'Verify recipient eligibility and employment status',
          category: ChecklistCategory.COMPLIANCE_VERIFICATION,
          required: true,
          automatedCheck: true,
          checkFunction: 'verifyEmploymentStatus',
          validationRules: [
            {
              id: 'VAL_001',
              ruleName: 'Active Employee Check',
              ruleType: ValidationRuleType.EXISTENCE_CHECK,
              expression: 'employee.status === "ACTIVE"',
              errorMessage: 'Employee must be in active status',
              severity: ValidationSeverity.BLOCKING
            }
          ],
          documentation: [
            {
              id: 'DOC_001',
              documentType: 'Employment Verification',
              required: true,
              validityPeriod: 30,
              verificationRequired: true,
              verifier: 'HR_SYSTEM'
            }
          ]
        },
        {
          id: 'ITEM_002',
          itemNumber: 2,
          description: 'Check for conflicts of interest declarations',
          category: ChecklistCategory.CONFLICT_OF_INTEREST,
          required: true,
          automatedCheck: true,
          checkFunction: 'checkCOIDeclarations',
          validationRules: [
            {
              id: 'VAL_002',
              ruleName: 'COI Declaration Check',
              ruleType: ValidationRuleType.EXISTENCE_CHECK,
              expression: 'coiDeclarations.length > 0 && coiDeclarations.every(d => d.status === "APPROVED")',
              errorMessage: 'All COI declarations must be current and approved',
              severity: ValidationSeverity.BLOCKING
            }
          ],
          documentation: [
            {
              id: 'DOC_002',
              documentType: 'COI Declaration',
              required: true,
              validityPeriod: 365,
              verificationRequired: true,
              verifier: 'COMPLIANCE_OFFICER'
            }
          ]
        },
        {
          id: 'ITEM_003',
          itemNumber: 3,
          description: 'Verify transaction amount within approved limits',
          category: ChecklistCategory.FINANCIAL_LIMITS,
          required: true,
          automatedCheck: true,
          checkFunction: 'verifyAmountLimits',
          validationRules: [
            {
              id: 'VAL_003',
              ruleName: 'Amount Limit Check',
              ruleType: ValidationRuleType.RANGE_CHECK,
              expression: 'amount <= approvedLimit && amount > 0',
              errorMessage: 'Transaction amount exceeds approved limits',
              severity: ValidationSeverity.BLOCKING
            }
          ],
          documentation: []
        },
        {
          id: 'ITEM_004',
          itemNumber: 4,
          description: 'Confirm proper approval chain completion',
          category: ChecklistCategory.APPROVAL_VERIFICATION,
          required: true,
          automatedCheck: true,
          checkFunction: 'verifyApprovalChain',
          validationRules: [
            {
              id: 'VAL_004',
              ruleName: 'Approval Chain Check',
              ruleType: ValidationRuleType.BUSINESS_RULE_CHECK,
              expression: 'approvers.length >= requiredApprovers && approvers.every(a => a.status === "APPROVED")',
              errorMessage: 'Approval chain is incomplete or invalid',
              severity: ValidationSeverity.BLOCKING
            }
          ],
          documentation: [
            {
              id: 'DOC_004',
              documentType: 'Approval Documentation',
              required: true,
              validityPeriod: 90,
              verificationRequired: true,
              verifier: 'APPROVAL_SYSTEM'
            }
          ]
        },
        {
          id: 'ITEM_005',
          itemNumber: 5,
          description: 'Validate supporting documentation',
          category: ChecklistCategory.DOCUMENTATION,
          required: true,
          automatedCheck: false,
          validationRules: [
            {
              id: 'VAL_005',
              ruleName: 'Documentation Completeness',
              ruleType: ValidationRuleType.EXISTENCE_CHECK,
              expression: 'supportingDocuments.length > 0',
              errorMessage: 'Supporting documentation is required',
              severity: ValidationSeverity.ERROR
            }
          ],
          documentation: [
            {
              id: 'DOC_005',
              documentType: 'Performance Documentation',
              required: true,
              validityPeriod: 180,
              verificationRequired: true,
              verifier: 'MANAGER'
            }
          ]
        },
        {
          id: 'ITEM_006',
          itemNumber: 6,
          description: 'Verify tax and regulatory compliance',
          category: ChecklistCategory.REGULATORY_CHECK,
          required: true,
          automatedCheck: true,
          checkFunction: 'verifyTaxCompliance',
          validationRules: [
            {
              id: 'VAL_006',
              ruleName: 'Tax Compliance Check',
              ruleType: ValidationRuleType.BUSINESS_RULE_CHECK,
              expression: 'taxStatus.compliant === true',
              errorMessage: 'Tax compliance verification failed',
              severity: ValidationSeverity.BLOCKING
            }
          ],
          documentation: [
            {
              id: 'DOC_006',
              documentType: 'Tax Form W-4/W-9',
              required: true,
              validityPeriod: 365,
              verificationRequired: true,
              verifier: 'TAX_SYSTEM'
            }
          ]
        },
        {
          id: 'ITEM_007',
          itemNumber: 7,
          description: 'Check for policy violations or restrictions',
          category: ChecklistCategory.POLICY_COMPLIANCE,
          required: true,
          automatedCheck: true,
          checkFunction: 'checkPolicyViolations',
          validationRules: [
            {
              id: 'VAL_007',
              ruleName: 'Policy Violation Check',
              ruleType: ValidationRuleType.BUSINESS_RULE_CHECK,
              expression: 'policyViolations.length === 0',
              errorMessage: 'Active policy violations prevent disbursement',
              severity: ValidationSeverity.BLOCKING
            }
          ],
          documentation: []
        },
        {
          id: 'ITEM_008',
          itemNumber: 8,
          description: 'Validate bank account and payment method',
          category: ChecklistCategory.SYSTEM_VERIFICATION,
          required: true,
          automatedCheck: true,
          checkFunction: 'verifyPaymentMethod',
          validationRules: [
            {
              id: 'VAL_008',
              ruleName: 'Payment Method Validation',
              ruleType: ValidationRuleType.FORMAT_CHECK,
              expression: 'bankAccount.verified === true && bankAccount.status === "ACTIVE"',
              errorMessage: 'Bank account must be verified and active',
              severity: ValidationSeverity.BLOCKING
            }
          ],
          documentation: [
            {
              id: 'DOC_008',
              documentType: 'Bank Account Verification',
              required: true,
              validityPeriod: 90,
              verificationRequired: true,
              verifier: 'PAYMENT_SYSTEM'
            }
          ]
        }
      ],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.checklists.set(incentiveChecklist.id, incentiveChecklist);
    logger.info('Initialized default pre-disbursement checklists');
  }

  /**
   * Execute pre-disbursement checklist for a transaction
   */
  async executeChecklist(
    transaction: IncentiveTransaction,
    checklistId?: string
  ): Promise<ChecklistEvaluationResult> {
    const checklist = checklistId 
      ? this.checklists.get(checklistId)
      : await this.getApplicableChecklist(transaction);

    if (!checklist) {
      throw new Error('No applicable checklist found for transaction');
    }

    logger.info(`Executing checklist ${checklist.checklistName} for transaction ${transaction.id}`);

    const result: ChecklistEvaluationResult = {
      checklistId: checklist.id,
      checklistName: checklist.checklistName,
      itemResults: [],
      overallResult: ComplianceResult.PASS,
      completionPercentage: 0,
      requiredItemsCompleted: 0,
      totalRequiredItems: checklist.items.filter(item => item.required).length
    };

    // Execute each checklist item
    for (const item of checklist.items) {
      const itemResult = await this.executeChecklistItem(item, transaction);
      result.itemResults.push(itemResult);

      if (item.required && itemResult.completed) {
        result.requiredItemsCompleted++;
      }
    }

    // Calculate completion percentage
    result.completionPercentage = result.totalRequiredItems > 0 
      ? (result.requiredItemsCompleted / result.totalRequiredItems) * 100 
      : 100;

    // Determine overall result
    const blockingFailures = result.itemResults.filter(
      item => item.result === ComplianceResult.FAIL && 
              checklist.items.find(ci => ci.id === item.itemId)?.required
    );

    if (blockingFailures.length > 0) {
      result.overallResult = ComplianceResult.FAIL;
    } else if (result.completionPercentage < 100) {
      result.overallResult = ComplianceResult.WARNING;
    }

    logger.info(`Checklist execution completed. Result: ${result.overallResult}, Completion: ${result.completionPercentage}%`);
    return result;
  }

  /**
   * Execute a single checklist item
   */
  private async executeChecklistItem(
    item: ChecklistItem,
    transaction: IncentiveTransaction
  ): Promise<ChecklistItemResult> {
    const result: ChecklistItemResult = {
      itemId: item.id,
      description: item.description,
      result: ComplianceResult.PASS,
      completed: false,
      verificationTimestamp: new Date()
    };

    try {
      if (item.automatedCheck && item.checkFunction) {
        // Execute automated check
        const checkResult = await this.executeAutomatedCheck(item.checkFunction, transaction);
        result.completed = checkResult.passed;
        result.result = checkResult.passed ? ComplianceResult.PASS : ComplianceResult.FAIL;
        result.notes = checkResult.notes;
        
        if (checkResult.verifiedBy) {
          result.verifiedBy = checkResult.verifiedBy;
        }
      } else {
        // Manual check - for demo purposes, we'll simulate completion
        result.completed = true;
        result.result = ComplianceResult.PASS;
        result.notes = 'Manual verification required';
      }

      // Run validation rules
      for (const validationRule of item.validationRules) {
        const validationResult = await this.executeValidationRule(validationRule, transaction);
        if (!validationResult.passed) {
          result.result = validationResult.severity === ValidationSeverity.BLOCKING 
            ? ComplianceResult.FAIL 
            : ComplianceResult.WARNING;
          result.notes = (result.notes || '') + ` Validation failed: ${validationResult.message}`;
          
          if (validationResult.severity === ValidationSeverity.BLOCKING) {
            result.completed = false;
          }
        }
      }

    } catch (error) {
      logger.error(`Error executing checklist item ${item.id}:`, error);
      result.result = ComplianceResult.ERROR;
      result.completed = false;
      result.notes = `Error during execution: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return result;
  }

  /**
   * Execute an automated check function
   */
  private async executeAutomatedCheck(
    checkFunction: string,
    transaction: IncentiveTransaction
  ): Promise<{ passed: boolean; notes?: string; verifiedBy?: string }> {
    switch (checkFunction) {
      case 'verifyEmploymentStatus':
        return await this.verifyEmploymentStatus(transaction.recipientId);
      
      case 'checkCOIDeclarations':
        return await this.checkCOIDeclarations(transaction.recipientId);
      
      case 'verifyAmountLimits':
        return await this.verifyAmountLimits(transaction);
      
      case 'verifyApprovalChain':
        return await this.verifyApprovalChain(transaction);
      
      case 'verifyTaxCompliance':
        return await this.verifyTaxCompliance(transaction.recipientId);
      
      case 'checkPolicyViolations':
        return await this.checkPolicyViolations(transaction.recipientId);
      
      case 'verifyPaymentMethod':
        return await this.verifyPaymentMethod(transaction.recipientId);
      
      default:
        logger.warn(`Unknown check function: ${checkFunction}`);
        return { passed: false, notes: `Unknown check function: ${checkFunction}` };
    }
  }

  /**
   * Execute a validation rule
   */
  private async executeValidationRule(
    rule: ValidationRule,
    transaction: IncentiveTransaction
  ): Promise<{ passed: boolean; message: string; severity: ValidationSeverity }> {
    try {
      // For demo purposes, we'll simulate rule execution
      // In a real implementation, this would evaluate the expression against actual data
      const passed = Math.random() > 0.1; // 90% pass rate for demo
      
      return {
        passed,
        message: passed ? 'Validation passed' : rule.errorMessage,
        severity: rule.severity
      };
    } catch (error) {
      logger.error(`Error executing validation rule ${rule.id}:`, error);
      return {
        passed: false,
        message: `Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        severity: ValidationSeverity.ERROR
      };
    }
  }

  /**
   * Automated check implementations
   */
  private async verifyEmploymentStatus(recipientId: string): Promise<{ passed: boolean; notes?: string; verifiedBy?: string }> {
    // Mock employment verification
    logger.info(`Verifying employment status for ${recipientId}`);
    return {
      passed: true,
      notes: 'Employee status verified as ACTIVE',
      verifiedBy: 'HR_SYSTEM'
    };
  }

  private async checkCOIDeclarations(recipientId: string): Promise<{ passed: boolean; notes?: string; verifiedBy?: string }> {
    // Mock COI declaration check
    logger.info(`Checking COI declarations for ${recipientId}`);
    return {
      passed: true,
      notes: 'Current COI declarations found and approved',
      verifiedBy: 'COMPLIANCE_OFFICER'
    };
  }

  private async verifyAmountLimits(transaction: IncentiveTransaction): Promise<{ passed: boolean; notes?: string; verifiedBy?: string }> {
    // Mock amount limit verification
    logger.info(`Verifying amount limits for transaction ${transaction.id}`);
    const withinLimits = transaction.amount <= 50000; // Example limit
    
    return {
      passed: withinLimits,
      notes: withinLimits ? 'Amount within approved limits' : 'Amount exceeds approved limits',
      verifiedBy: 'COMPLIANCE_SYSTEM'
    };
  }

  private async verifyApprovalChain(transaction: IncentiveTransaction): Promise<{ passed: boolean; notes?: string; verifiedBy?: string }> {
    // Mock approval chain verification
    logger.info(`Verifying approval chain for transaction ${transaction.id}`);
    const hasRequiredApprovals = transaction.approvedBy && transaction.approvedBy.length >= 1;
    
    return {
      passed: hasRequiredApprovals,
      notes: hasRequiredApprovals ? 'Approval chain complete' : 'Missing required approvals',
      verifiedBy: 'APPROVAL_SYSTEM'
    };
  }

  private async verifyTaxCompliance(recipientId: string): Promise<{ passed: boolean; notes?: string; verifiedBy?: string }> {
    // Mock tax compliance verification
    logger.info(`Verifying tax compliance for ${recipientId}`);
    return {
      passed: true,
      notes: 'Tax compliance verified',
      verifiedBy: 'TAX_SYSTEM'
    };
  }

  private async checkPolicyViolations(recipientId: string): Promise<{ passed: boolean; notes?: string; verifiedBy?: string }> {
    // Mock policy violation check
    logger.info(`Checking policy violations for ${recipientId}`);
    return {
      passed: true,
      notes: 'No active policy violations found',
      verifiedBy: 'POLICY_SYSTEM'
    };
  }

  private async verifyPaymentMethod(recipientId: string): Promise<{ passed: boolean; notes?: string; verifiedBy?: string }> {
    // Mock payment method verification
    logger.info(`Verifying payment method for ${recipientId}`);
    return {
      passed: true,
      notes: 'Bank account verified and active',
      verifiedBy: 'PAYMENT_SYSTEM'
    };
  }

  /**
   * Get applicable checklist for a transaction
   */
  private async getApplicableChecklist(transaction: IncentiveTransaction): Promise<PreDisbursementChecklist | undefined> {
    // For simplicity, return the first checklist
    // In a real implementation, this would match based on transaction type, amount, etc.
    return Array.from(this.checklists.values())[0];
  }

  /**
   * Get all checklists
   */
  async getAllChecklists(): Promise<PreDisbursementChecklist[]> {
    return Array.from(this.checklists.values());
  }

  /**
   * Get a specific checklist
   */
  async getChecklist(checklistId: string): Promise<PreDisbursementChecklist | undefined> {
    return this.checklists.get(checklistId);
  }

  /**
   * Add a new checklist
   */
  async addChecklist(checklist: PreDisbursementChecklist): Promise<void> {
    this.checklists.set(checklist.id, checklist);
    logger.info(`Added checklist: ${checklist.checklistName}`);
  }

  /**
   * Update an existing checklist
   */
  async updateChecklist(checklistId: string, updates: Partial<PreDisbursementChecklist>): Promise<void> {
    const existing = this.checklists.get(checklistId);
    if (!existing) {
      throw new Error(`Checklist ${checklistId} not found`);
    }

    const updated = { ...existing, ...updates, updatedAt: new Date() };
    this.checklists.set(checklistId, updated);
    logger.info(`Updated checklist: ${checklistId}`);
  }

  /**
   * Delete a checklist
   */
  async deleteChecklist(checklistId: string): Promise<void> {
    const deleted = this.checklists.delete(checklistId);
    if (!deleted) {
      throw new Error(`Checklist ${checklistId} not found`);
    }
    logger.info(`Deleted checklist: ${checklistId}`);
  }
}
