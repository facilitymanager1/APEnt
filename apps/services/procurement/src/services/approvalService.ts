import { ApprovalStep, ApprovalRule, ApprovalCondition, PurchaseOrder } from '@apent/shared';
import { createServiceLogger } from '@apent/common';
import { DigitalSignatureService } from '../utils/digitalSignature';

const logger = createServiceLogger('procurement:approvalService');

export class ApprovalService {
  private digitalSignatureService: DigitalSignatureService;

  constructor() {
    this.digitalSignatureService = new DigitalSignatureService();
  }

  /**
   * Determine approval workflow for a purchase order
   */
  async determineApprovalWorkflow(
    purchaseOrder: PurchaseOrder,
    requestorId: string
  ): Promise<ApprovalStep[]> {
    const approvalRules = await this.getApprovalRules();
    const matchingRules = this.findMatchingRules(purchaseOrder, approvalRules);
    
    // Sort rules by priority (higher priority first)
    matchingRules.sort((a, b) => b.priority - a.priority);
    
    const approvalSteps: ApprovalStep[] = [];
    const usedApprovers = new Set<string>();

    for (const rule of matchingRules) {
      for (const level of rule.approvers) {
        const approverId = this.resolveApproverId(level, requestorId);
        
        // Avoid duplicate approvers unless specifically required
        if (usedApprovers.has(approverId) && !level.isRequired) {
          continue;
        }

        const step: ApprovalStep = {
          id: crypto.randomUUID(),
          approverId,
          approverName: await this.getApproverName(approverId),
          approverRole: level.approverRole || 'Approver',
          level: level.level,
          status: 'pending',
          isRequired: level.isRequired,
          canDelegate: level.canDelegate
        };

        approvalSteps.push(step);
        usedApprovers.add(approverId);
      }
    }

    // Sort by approval level
    approvalSteps.sort((a, b) => a.level - b.level);

    logger.info('Approval workflow determined', {
      purchaseOrderId: purchaseOrder.id,
      totalSteps: approvalSteps.length,
      requiredSteps: approvalSteps.filter(s => s.isRequired).length
    });

    return approvalSteps;
  }

  /**
   * Process approval action (approve, reject, delegate)
   */
  async processApproval(
    purchaseOrderId: string,
    approverId: string,
    action: 'approve' | 'reject' | 'delegate',
    comments?: string,
    delegateToId?: string,
    authMethod: string = 'password',
    authValue: string = ''
  ): Promise<{ success: boolean; nextStep?: ApprovalStep; isComplete: boolean }> {
    try {
      // Authenticate approver for digital signature
      const isAuthenticated = await this.digitalSignatureService.authenticateForSignature(
        approverId,
        authMethod as any,
        authValue
      );

      if (!isAuthenticated) {
        throw new Error('Authentication failed for digital signature');
      }

      // Get current purchase order
      const purchaseOrder = await this.getPurchaseOrder(purchaseOrderId);
      if (!purchaseOrder) {
        throw new Error('Purchase order not found');
      }

      // Find the current approval step
      const currentStep = purchaseOrder.approvalWorkflow.find(
        step => step.approverId === approverId && step.status === 'pending'
      );

      if (!currentStep) {
        throw new Error('No pending approval step found for this approver');
      }

      // Create digital signature for the approval
      const documentContent = JSON.stringify({
        purchaseOrderId,
        action,
        timestamp: new Date().toISOString(),
        approver: currentStep.approverName
      });

      const digitalSignature = await this.digitalSignatureService.createSignature(
        approverId,
        currentStep.approverName,
        await this.getApproverEmail(approverId),
        documentContent,
        'approval'
      );

      // Update approval step
      currentStep.status = action === 'approve' ? 'approved' : 
                          action === 'reject' ? 'rejected' : 'skipped';
      currentStep.approvalDate = new Date();
      currentStep.comments = comments;
      currentStep.digitalSignature = digitalSignature;

      if (action === 'delegate' && delegateToId) {
        currentStep.delegatedTo = delegateToId;
        currentStep.status = 'skipped';

        // Create new approval step for delegate
        const delegateStep: ApprovalStep = {
          id: crypto.randomUUID(),
          approverId: delegateToId,
          approverName: await this.getApproverName(delegateToId),
          approverRole: currentStep.approverRole,
          level: currentStep.level,
          status: 'pending',
          isRequired: currentStep.isRequired,
          canDelegate: currentStep.canDelegate
        };

        // Insert delegate step at the same level
        const stepIndex = purchaseOrder.approvalWorkflow.findIndex(s => s.id === currentStep.id);
        purchaseOrder.approvalWorkflow.splice(stepIndex + 1, 0, delegateStep);
      }

      // Check if approval workflow is complete
      const isComplete = this.isApprovalWorkflowComplete(purchaseOrder.approvalWorkflow);
      
      // Update purchase order status
      if (action === 'reject') {
        purchaseOrder.status = 'cancelled';
        purchaseOrder.approvalStatus = 'rejected';
      } else if (isComplete) {
        purchaseOrder.status = 'approved';
        purchaseOrder.approvalStatus = 'approved';
      }

      // Find next pending step
      const nextStep = purchaseOrder.approvalWorkflow.find(
        step => step.status === 'pending'
      );

      // Save updated purchase order
      await this.savePurchaseOrder(purchaseOrder);

      logger.info('Approval processed', {
        purchaseOrderId,
        approverId,
        action,
        isComplete,
        hasNextStep: !!nextStep
      });

      return {
        success: true,
        nextStep,
        isComplete
      };

    } catch (error) {
      logger.error('Failed to process approval', {
        error,
        purchaseOrderId,
        approverId,
        action
      });
      throw error;
    }
  }

  /**
   * Check if dual approval is required
   */
  isDualApprovalRequired(purchaseOrder: PurchaseOrder): boolean {
    // Dual approval required for high-value orders
    if (purchaseOrder.totalAmount >= 25000) {
      return true;
    }

    // Dual approval required for certain vendor types
    if (purchaseOrder.vendor?.vendorType === 'contractor') {
      return true;
    }

    // Dual approval required for urgent requests
    const hasUrgentItems = purchaseOrder.items.some(
      item => item.metadata?.priority === 'urgent'
    );

    return hasUrgentItems;
  }

  /**
   * Get approval rules (mock implementation)
   */
  private async getApprovalRules(): Promise<ApprovalRule[]> {
    // In a real implementation, this would fetch from database
    return [
      {
        id: '1',
        name: 'Standard Purchase Order Approval',
        description: 'Standard approval workflow for purchase orders',
        conditions: [
          {
            field: 'totalAmount',
            operator: 'less_than',
            value: 10000
          }
        ],
        approvers: [
          {
            level: 1,
            approverRole: 'manager',
            isRequired: true,
            canDelegate: true
          }
        ],
        isActive: true,
        priority: 1
      },
      {
        id: '2',
        name: 'High Value Purchase Order Approval',
        description: 'Enhanced approval workflow for high-value orders',
        conditions: [
          {
            field: 'totalAmount',
            operator: 'greater_than',
            value: 10000
          }
        ],
        approvers: [
          {
            level: 1,
            approverRole: 'manager',
            isRequired: true,
            canDelegate: true
          },
          {
            level: 2,
            approverRole: 'director',
            isRequired: true,
            canDelegate: false
          }
        ],
        isActive: true,
        priority: 2
      },
      {
        id: '3',
        name: 'Executive Approval',
        description: 'Executive approval for very high-value orders',
        conditions: [
          {
            field: 'totalAmount',
            operator: 'greater_than',
            value: 50000
          }
        ],
        approvers: [
          {
            level: 1,
            approverRole: 'manager',
            isRequired: true,
            canDelegate: true
          },
          {
            level: 2,
            approverRole: 'director',
            isRequired: true,
            canDelegate: false
          },
          {
            level: 3,
            approverRole: 'executive',
            isRequired: true,
            canDelegate: false
          }
        ],
        isActive: true,
        priority: 3
      }
    ];
  }

  /**
   * Find matching approval rules for a purchase order
   */
  private findMatchingRules(
    purchaseOrder: PurchaseOrder,
    rules: ApprovalRule[]
  ): ApprovalRule[] {
    return rules.filter(rule => 
      rule.isActive && this.evaluateConditions(purchaseOrder, rule.conditions)
    );
  }

  /**
   * Evaluate approval conditions
   */
  private evaluateConditions(
    purchaseOrder: PurchaseOrder,
    conditions: ApprovalCondition[]
  ): boolean {
    return conditions.every(condition => {
      const fieldValue = this.getFieldValue(purchaseOrder, condition.field);
      return this.evaluateCondition(fieldValue, condition);
    });
  }

  /**
   * Get field value from purchase order
   */
  private getFieldValue(purchaseOrder: PurchaseOrder, field: string): any {
    switch (field) {
      case 'totalAmount':
        return purchaseOrder.totalAmount;
      case 'vendorType':
        return purchaseOrder.vendor?.vendorType;
      case 'status':
        return purchaseOrder.status;
      default:
        return null;
    }
  }

  /**
   * Evaluate individual condition
   */
  private evaluateCondition(fieldValue: any, condition: ApprovalCondition): boolean {
    switch (condition.operator) {
      case 'equals':
        return fieldValue === condition.value;
      case 'greater_than':
        return fieldValue > condition.value;
      case 'less_than':
        return fieldValue < condition.value;
      case 'contains':
        return String(fieldValue).includes(String(condition.value));
      case 'in':
        return Array.isArray(condition.value) && condition.value.includes(fieldValue);
      default:
        return false;
    }
  }

  /**
   * Resolve approver ID based on role
   */
  private resolveApproverId(level: any, requestorId: string): string {
    // In a real implementation, this would query user hierarchy
    const mockApprovers: Record<string, string> = {
      'manager': 'manager-001',
      'director': 'director-001',
      'executive': 'executive-001'
    };

    return mockApprovers[level.approverRole] || 'default-approver';
  }

  /**
   * Get approver name (mock implementation)
   */
  private async getApproverName(approverId: string): Promise<string> {
    const mockNames: Record<string, string> = {
      'manager-001': 'John Manager',
      'director-001': 'Jane Director',
      'executive-001': 'Bob Executive'
    };

    return mockNames[approverId] || 'Unknown Approver';
  }

  /**
   * Get approver email (mock implementation)
   */
  private async getApproverEmail(approverId: string): Promise<string> {
    const mockEmails: Record<string, string> = {
      'manager-001': 'john.manager@apent.com',
      'director-001': 'jane.director@apent.com',
      'executive-001': 'bob.executive@apent.com'
    };

    return mockEmails[approverId] || 'approver@apent.com';
  }

  /**
   * Check if approval workflow is complete
   */
  private isApprovalWorkflowComplete(workflow: ApprovalStep[]): boolean {
    const requiredSteps = workflow.filter(step => step.isRequired);
    return requiredSteps.every(step => step.status === 'approved');
  }

  /**
   * Mock database operations
   */
  private async getPurchaseOrder(id: string): Promise<PurchaseOrder | null> {
    // Mock implementation - would query database
    return null;
  }

  private async savePurchaseOrder(purchaseOrder: PurchaseOrder): Promise<void> {
    // Mock implementation - would save to database
    logger.info('Purchase order saved', { id: purchaseOrder.id });
  }
}
