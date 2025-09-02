import { v4 as uuidv4 } from 'uuid';
import {
  COIApprovalWorkflow,
  COIDeclaration,
  WorkflowType,
  WorkflowStatus,
  ApprovalStep,
  StepStatus,
  ApprovalAction,
  WorkflowComment,
  WorkflowHistoryEntry,
  DeclarationStatus
} from '../types/coi';

/**
 * COI Approval Workflow Management Service
 * Handles the approval process for conflict of interest declarations
 */
export class COIApprovalService {
  private workflows: Map<string, COIApprovalWorkflow> = new Map();
  private declarationWorkflows: Map<string, string> = new Map(); // declarationId -> workflowId

  /**
   * Create approval workflow for a declaration
   */
  async createApprovalWorkflow(
    declarationId: string,
    requester: string,
    workflowType: WorkflowType = WorkflowType.STANDARD_APPROVAL
  ): Promise<COIApprovalWorkflow> {
    const workflow: COIApprovalWorkflow = {
      id: uuidv4(),
      declarationId,
      workflowType,
      status: WorkflowStatus.PENDING,
      
      steps: this.generateWorkflowSteps(workflowType),
      currentStep: 0,
      
      requester,
      approvers: this.getApprovers(workflowType),
      reviewers: this.getReviewers(workflowType),
      
      submittedDate: new Date(),
      dueDate: this.calculateDueDate(workflowType),
      
      comments: [],
      history: [{
        id: uuidv4(),
        action: 'WORKFLOW_CREATED',
        performedBy: requester,
        performedAt: new Date(),
        details: { workflowType }
      }],
      
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.workflows.set(workflow.id, workflow);
    this.declarationWorkflows.set(declarationId, workflow.id);

    // Start the workflow
    await this.startWorkflow(workflow.id);

    return workflow;
  }

  /**
   * Process approval action
   */
  async processApproval(
    workflowId: string,
    userId: string,
    action: ApprovalAction,
    comments?: string
  ): Promise<COIApprovalWorkflow> {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) {
      throw new Error(`Workflow ${workflowId} not found`);
    }

    if (workflow.status !== WorkflowStatus.IN_PROGRESS) {
      throw new Error('Workflow is not in progress');
    }

    const currentStep = workflow.steps[workflow.currentStep];
    if (!currentStep) {
      throw new Error('No current step found');
    }

    if (currentStep.assignee !== userId) {
      throw new Error('User not authorized for this step');
    }

    // Update current step
    currentStep.status = StepStatus.COMPLETED;
    currentStep.completedDate = new Date();
    currentStep.action = action;
    currentStep.comments = comments;

    // Add comment if provided
    if (comments) {
      workflow.comments.push({
        id: uuidv4(),
        userId,
        userRole: await this.getUserRole(userId),
        comment: comments,
        isPrivate: false,
        createdAt: new Date()
      });
    }

    // Add history entry
    workflow.history.push({
      id: uuidv4(),
      action: `STEP_${action}`,
      performedBy: userId,
      performedAt: new Date(),
      details: { 
        stepNumber: currentStep.stepNumber,
        stepName: currentStep.stepName,
        comments
      }
    });

    // Process action
    switch (action) {
      case ApprovalAction.APPROVE:
        await this.handleApproval(workflow);
        break;
      case ApprovalAction.REJECT:
        await this.handleRejection(workflow, userId, comments);
        break;
      case ApprovalAction.REQUEST_INFORMATION:
        await this.handleInformationRequest(workflow, comments);
        break;
      case ApprovalAction.ESCALATE:
        await this.handleEscalation(workflow);
        break;
      case ApprovalAction.DELEGATE:
        await this.handleDelegation(workflow, comments);
        break;
    }

    workflow.updatedAt = new Date();
    this.workflows.set(workflowId, workflow);
    return workflow;
  }

  /**
   * Get workflow for a declaration
   */
  async getWorkflowForDeclaration(declarationId: string): Promise<COIApprovalWorkflow | null> {
    const workflowId = this.declarationWorkflows.get(declarationId);
    if (!workflowId) return null;
    return this.workflows.get(workflowId) || null;
  }

  /**
   * Get workflow by ID
   */
  async getWorkflow(workflowId: string): Promise<COIApprovalWorkflow | null> {
    return this.workflows.get(workflowId) || null;
  }

  /**
   * Get pending workflows for a user
   */
  async getPendingWorkflowsForUser(userId: string): Promise<COIApprovalWorkflow[]> {
    return Array.from(this.workflows.values()).filter(workflow => {
      if (workflow.status !== WorkflowStatus.IN_PROGRESS) return false;
      
      const currentStep = workflow.steps[workflow.currentStep];
      return currentStep && currentStep.assignee === userId;
    });
  }

  /**
   * Get overdue workflows
   */
  async getOverdueWorkflows(): Promise<COIApprovalWorkflow[]> {
    const now = new Date();
    return Array.from(this.workflows.values()).filter(workflow => 
      workflow.status === WorkflowStatus.IN_PROGRESS && workflow.dueDate < now
    );
  }

  /**
   * Add comment to workflow
   */
  async addComment(
    workflowId: string,
    userId: string,
    comment: string,
    isPrivate: boolean = false
  ): Promise<COIApprovalWorkflow> {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) {
      throw new Error(`Workflow ${workflowId} not found`);
    }

    workflow.comments.push({
      id: uuidv4(),
      userId,
      userRole: await this.getUserRole(userId),
      comment,
      isPrivate,
      createdAt: new Date()
    });

    workflow.history.push({
      id: uuidv4(),
      action: 'COMMENT_ADDED',
      performedBy: userId,
      performedAt: new Date(),
      details: { comment, isPrivate }
    });

    workflow.updatedAt = new Date();
    this.workflows.set(workflowId, workflow);
    return workflow;
  }

  /**
   * Cancel workflow
   */
  async cancelWorkflow(workflowId: string, userId: string, reason: string): Promise<COIApprovalWorkflow> {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) {
      throw new Error(`Workflow ${workflowId} not found`);
    }

    if (workflow.requester !== userId) {
      throw new Error('Only the requester can cancel the workflow');
    }

    workflow.status = WorkflowStatus.CANCELLED;
    workflow.completedDate = new Date();

    workflow.history.push({
      id: uuidv4(),
      action: 'WORKFLOW_CANCELLED',
      performedBy: userId,
      performedAt: new Date(),
      details: { reason }
    });

    workflow.updatedAt = new Date();
    this.workflows.set(workflowId, workflow);
    return workflow;
  }

  /**
   * Get workflow statistics
   */
  async getWorkflowStatistics(): Promise<{
    totalWorkflows: number;
    pendingWorkflows: number;
    approvedWorkflows: number;
    rejectedWorkflows: number;
    overdueWorkflows: number;
    averageApprovalTime: number;
  }> {
    const workflows = Array.from(this.workflows.values());
    const now = new Date();

    const approvedWorkflows = workflows.filter(w => w.status === WorkflowStatus.APPROVED);
    const totalApprovalTime = approvedWorkflows.reduce((total, workflow) => {
      if (workflow.completedDate) {
        return total + (workflow.completedDate.getTime() - workflow.submittedDate.getTime());
      }
      return total;
    }, 0);

    return {
      totalWorkflows: workflows.length,
      pendingWorkflows: workflows.filter(w => w.status === WorkflowStatus.IN_PROGRESS).length,
      approvedWorkflows: approvedWorkflows.length,
      rejectedWorkflows: workflows.filter(w => w.status === WorkflowStatus.REJECTED).length,
      overdueWorkflows: workflows.filter(w => 
        w.status === WorkflowStatus.IN_PROGRESS && w.dueDate < now
      ).length,
      averageApprovalTime: approvedWorkflows.length > 0 ? 
        totalApprovalTime / approvedWorkflows.length / (1000 * 60 * 60) : 0 // in hours
    };
  }

  // Private helper methods

  private generateWorkflowSteps(workflowType: WorkflowType): ApprovalStep[] {
    switch (workflowType) {
      case WorkflowType.STANDARD_APPROVAL:
        return [
          {
            stepNumber: 1,
            stepName: 'Manager Review',
            assignee: 'manager', // This would be determined dynamically
            status: StepStatus.PENDING,
            dueDate: this.addDays(new Date(), 3),
            required: true
          },
          {
            stepNumber: 2,
            stepName: 'Compliance Review',
            assignee: 'compliance-officer',
            status: StepStatus.PENDING,
            dueDate: this.addDays(new Date(), 5),
            required: true
          }
        ];

      case WorkflowType.EXPEDITED_APPROVAL:
        return [
          {
            stepNumber: 1,
            stepName: 'Manager Review',
            assignee: 'manager',
            status: StepStatus.PENDING,
            dueDate: this.addDays(new Date(), 1),
            required: true
          }
        ];

      case WorkflowType.COMMITTEE_REVIEW:
        return [
          {
            stepNumber: 1,
            stepName: 'Initial Review',
            assignee: 'compliance-officer',
            status: StepStatus.PENDING,
            dueDate: this.addDays(new Date(), 3),
            required: true
          },
          {
            stepNumber: 2,
            stepName: 'Committee Review',
            assignee: 'ethics-committee',
            status: StepStatus.PENDING,
            dueDate: this.addDays(new Date(), 10),
            required: true
          },
          {
            stepNumber: 3,
            stepName: 'Final Approval',
            assignee: 'chief-compliance-officer',
            status: StepStatus.PENDING,
            dueDate: this.addDays(new Date(), 14),
            required: true
          }
        ];

      case WorkflowType.LEGAL_REVIEW:
        return [
          {
            stepNumber: 1,
            stepName: 'Legal Review',
            assignee: 'legal-counsel',
            status: StepStatus.PENDING,
            dueDate: this.addDays(new Date(), 7),
            required: true
          },
          {
            stepNumber: 2,
            stepName: 'Compliance Approval',
            assignee: 'chief-compliance-officer',
            status: StepStatus.PENDING,
            dueDate: this.addDays(new Date(), 10),
            required: true
          }
        ];

      default:
        return [
          {
            stepNumber: 1,
            stepName: 'Standard Review',
            assignee: 'compliance-officer',
            status: StepStatus.PENDING,
            dueDate: this.addDays(new Date(), 5),
            required: true
          }
        ];
    }
  }

  private getApprovers(workflowType: WorkflowType): string[] {
    switch (workflowType) {
      case WorkflowType.STANDARD_APPROVAL:
        return ['manager', 'compliance-officer'];
      case WorkflowType.EXPEDITED_APPROVAL:
        return ['manager'];
      case WorkflowType.COMMITTEE_REVIEW:
        return ['compliance-officer', 'ethics-committee', 'chief-compliance-officer'];
      case WorkflowType.LEGAL_REVIEW:
        return ['legal-counsel', 'chief-compliance-officer'];
      default:
        return ['compliance-officer'];
    }
  }

  private getReviewers(workflowType: WorkflowType): string[] {
    switch (workflowType) {
      case WorkflowType.COMMITTEE_REVIEW:
        return ['ethics-committee-members'];
      case WorkflowType.LEGAL_REVIEW:
        return ['legal-team'];
      default:
        return [];
    }
  }

  private calculateDueDate(workflowType: WorkflowType): Date {
    const days = {
      [WorkflowType.STANDARD_APPROVAL]: 5,
      [WorkflowType.EXPEDITED_APPROVAL]: 1,
      [WorkflowType.COMMITTEE_REVIEW]: 14,
      [WorkflowType.LEGAL_REVIEW]: 10,
      [WorkflowType.COMPLIANCE_REVIEW]: 7
    };

    return this.addDays(new Date(), days[workflowType] || 5);
  }

  private async startWorkflow(workflowId: string): Promise<void> {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) return;

    workflow.status = WorkflowStatus.IN_PROGRESS;
    
    if (workflow.steps.length > 0) {
      workflow.steps[0].status = StepStatus.IN_PROGRESS;
    }

    workflow.history.push({
      id: uuidv4(),
      action: 'WORKFLOW_STARTED',
      performedBy: 'system',
      performedAt: new Date(),
      details: {}
    });

    this.workflows.set(workflowId, workflow);
  }

  private async handleApproval(workflow: COIApprovalWorkflow): Promise<void> {
    // Move to next step or complete workflow
    if (workflow.currentStep < workflow.steps.length - 1) {
      workflow.currentStep++;
      const nextStep = workflow.steps[workflow.currentStep];
      nextStep.status = StepStatus.IN_PROGRESS;
    } else {
      // Workflow completed
      workflow.status = WorkflowStatus.APPROVED;
      workflow.completedDate = new Date();
      
      workflow.history.push({
        id: uuidv4(),
        action: 'WORKFLOW_APPROVED',
        performedBy: 'system',
        performedAt: new Date(),
        details: {}
      });
    }
  }

  private async handleRejection(
    workflow: COIApprovalWorkflow, 
    userId: string, 
    reason?: string
  ): Promise<void> {
    workflow.status = WorkflowStatus.REJECTED;
    workflow.completedDate = new Date();

    workflow.history.push({
      id: uuidv4(),
      action: 'WORKFLOW_REJECTED',
      performedBy: userId,
      performedAt: new Date(),
      details: { reason }
    });
  }

  private async handleInformationRequest(
    workflow: COIApprovalWorkflow, 
    information?: string
  ): Promise<void> {
    // Reset current step to pending
    const currentStep = workflow.steps[workflow.currentStep];
    currentStep.status = StepStatus.PENDING;
    currentStep.completedDate = undefined;

    workflow.history.push({
      id: uuidv4(),
      action: 'INFORMATION_REQUESTED',
      performedBy: currentStep.assignee,
      performedAt: new Date(),
      details: { information }
    });
  }

  private async handleEscalation(workflow: COIApprovalWorkflow): Promise<void> {
    workflow.status = WorkflowStatus.ESCALATED;
    
    // Add escalation step
    const escalationStep: ApprovalStep = {
      stepNumber: workflow.steps.length + 1,
      stepName: 'Escalation Review',
      assignee: 'chief-compliance-officer',
      status: StepStatus.PENDING,
      dueDate: this.addDays(new Date(), 2),
      required: true
    };

    workflow.steps.push(escalationStep);
    workflow.currentStep = workflow.steps.length - 1;

    workflow.history.push({
      id: uuidv4(),
      action: 'WORKFLOW_ESCALATED',
      performedBy: 'system',
      performedAt: new Date(),
      details: {}
    });
  }

  private async handleDelegation(
    workflow: COIApprovalWorkflow, 
    delegateTo?: string
  ): Promise<void> {
    if (!delegateTo) {
      throw new Error('Delegation target is required');
    }

    const currentStep = workflow.steps[workflow.currentStep];
    currentStep.assignee = delegateTo;
    currentStep.status = StepStatus.PENDING;

    workflow.history.push({
      id: uuidv4(),
      action: 'STEP_DELEGATED',
      performedBy: currentStep.assignee,
      performedAt: new Date(),
      details: { delegatedTo: delegateTo }
    });
  }

  private async getUserRole(userId: string): Promise<string> {
    // This would typically fetch from user service
    // For now, return a default role
    return 'user';
  }

  private addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }
}
