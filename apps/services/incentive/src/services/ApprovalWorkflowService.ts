import { 
  IncentiveApproval, 
  ApprovalStatus,
  ApprovalRule,
  IncentiveTrigger,
  IncentiveScheme,
  IncentivePayout,
  RiskAssessment,
  BaseEntity,
  RiskFlag
} from '@apent/shared';
import { logger } from '@apent/common';

export interface ApprovalRequest {
  triggerId: string;
  requestedBy: string;
  justification?: string;
  urgencyLevel: 'low' | 'medium' | 'high' | 'critical';
  metadata?: Record<string, any>;
}

export interface ApprovalDecision {
  approvalId: string;
  decision: 'approve' | 'reject' | 'escalate';
  approvedBy: string;
  comments: string;
  conditions?: string[];
  escalationLevel?: number;
}

export interface ApprovalWorkflowResult {
  approval: IncentiveApproval;
  nextAction: 'pending_approval' | 'auto_approved' | 'escalated' | 'rejected' | 'completed';
  nextApprover?: string;
  estimatedCompletionDate?: Date;
}

export class ApprovalWorkflowService {
  private readonly logger = logger.child({ service: 'approval-workflow' });

  /**
   * Submit a trigger for approval workflow
   */
  async submitForApproval(request: ApprovalRequest): Promise<ApprovalWorkflowResult> {
    this.logger.info('Submitting trigger for approval', { triggerId: request.triggerId });

    try {
      // Get trigger details
      const trigger = await this.getTriggerDetails(request.triggerId);
      if (!trigger) {
        throw new Error(`Trigger ${request.triggerId} not found`);
      }

      // Get scheme and risk assessment
      const scheme = trigger.scheme;
      const riskAssessment = await this.getRiskAssessment(request.triggerId);

      // Determine approval requirements
      const approvalRules = await this.getApprovalRules(scheme, trigger, riskAssessment);
      
      // Check for auto-approval
      const autoApprovalResult = this.checkAutoApproval(trigger, riskAssessment, approvalRules);
      if (autoApprovalResult.canAutoApprove) {
        return await this.processAutoApproval(trigger, request, autoApprovalResult.reason || 'Auto-approved');
      }

      // Create approval workflow
      const approval = await this.createApprovalWorkflow(trigger, request, approvalRules);
      
      // Assign to appropriate approver
      const nextApprover = await this.assignApprover(approval, approvalRules);
      
      // Send notifications
      await this.sendApprovalNotification(approval, nextApprover);

      return {
        approval,
        nextAction: 'pending_approval',
        nextApprover: nextApprover.approverId,
        estimatedCompletionDate: this.calculateEstimatedCompletion(approvalRules)
      };

    } catch (error) {
      this.logger.error('Error submitting for approval', { 
        triggerId: request.triggerId, 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Process an approval decision
   */
  async processApprovalDecision(decision: ApprovalDecision): Promise<ApprovalWorkflowResult> {
    this.logger.info('Processing approval decision', { 
      approvalId: decision.approvalId, 
      decision: decision.decision 
    });

    try {
      const approval = await this.getApprovalDetails(decision.approvalId);
      if (!approval) {
        throw new Error(`Approval ${decision.approvalId} not found`);
      }

      // Update approval with decision
      const updatedApproval = await this.updateApprovalDecision(approval, decision);

      switch (decision.decision) {
        case 'approve':
          return await this.processApproval(updatedApproval);
        
        case 'reject':
          return await this.processRejection(updatedApproval, decision.comments);
        
        case 'escalate':
          return await this.processEscalation(updatedApproval, decision.escalationLevel || 1);
        
        default:
          throw new Error(`Invalid decision: ${decision.decision}`);
      }

    } catch (error) {
      this.logger.error('Error processing approval decision', { 
        approvalId: decision.approvalId, 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Get pending approvals for an approver
   */
  async getPendingApprovals(approverId: string, options: {
    priority?: 'low' | 'medium' | 'high' | 'critical';
    schemeType?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{
    approvals: IncentiveApproval[];
    totalCount: number;
    priorityBreakdown: Record<string, number>;
  }> {
    this.logger.info('Getting pending approvals', { approverId, options });

    try {
      // Mock implementation - in real system, this would query the database
      const mockApprovals: IncentiveApproval[] = [];
      
      // Apply filters
      let filteredApprovals = mockApprovals.filter(approval => 
        approval.approverId === approverId &&
        approval.status === ApprovalStatus.PENDING
      );

      // Sort by level and creation date
      filteredApprovals.sort((a, b) => {
        if (a.level !== b.level) {
          return b.level - a.level; // Higher level first
        }
        
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });

      // Apply pagination
      const { limit = 50, offset = 0 } = options;
      const paginatedApprovals = filteredApprovals.slice(offset, offset + limit);

      return {
        approvals: paginatedApprovals,
        totalCount: filteredApprovals.length,
        priorityBreakdown: {}
      };

    } catch (error) {
      this.logger.error('Error getting pending approvals', { 
        approverId, 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Get approval history for a trigger
   */
  async getApprovalHistory(triggerId: string): Promise<{
    approvals: IncentiveApproval[];
    currentStatus: ApprovalStatus;
    timeline: Array<{
      timestamp: Date;
      action: string;
      actor: string;
      details: string;
    }>;
  }> {
    this.logger.info('Getting approval history', { triggerId });

    try {
      // Mock implementation
      const approvals: IncentiveApproval[] = [];
      const timeline: Array<{
        timestamp: Date;
        action: string;
        actor: string;
        details: string;
      }> = [];

      const currentStatus = approvals.length > 0 
        ? approvals[approvals.length - 1].status 
        : ApprovalStatus.PENDING;

      return {
        approvals,
        currentStatus,
        timeline
      };

    } catch (error) {
      this.logger.error('Error getting approval history', { 
        triggerId, 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Bulk approve multiple triggers
   */
  async bulkApprove(request: {
    triggerIds: string[];
    approvedBy: string;
    comments: string;
    conditions?: string[];
  }): Promise<{
    successful: string[];
    failed: Array<{ triggerId: string; error: string }>;
    summary: {
      totalProcessed: number;
      successCount: number;
      failureCount: number;
    };
  }> {
    this.logger.info('Processing bulk approval', { 
      triggerCount: request.triggerIds.length,
      approvedBy: request.approvedBy 
    });

    const successful: string[] = [];
    const failed: Array<{ triggerId: string; error: string }> = [];

    for (const triggerId of request.triggerIds) {
      try {
        // Find existing approval for this trigger
        const approval = await this.findApprovalByTriggerId(triggerId);
        if (!approval) {
          failed.push({ triggerId, error: 'No pending approval found' });
          continue;
        }

        const decision: ApprovalDecision = {
          approvalId: approval.id,
          decision: 'approve',
          approvedBy: request.approvedBy,
          comments: request.comments,
          conditions: request.conditions
        };

        await this.processApprovalDecision(decision);
        successful.push(triggerId);

      } catch (error) {
        failed.push({ 
          triggerId, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
      }
    }

    const summary = {
      totalProcessed: request.triggerIds.length,
      successCount: successful.length,
      failureCount: failed.length
    };

    this.logger.info('Bulk approval completed', summary);

    return {
      successful,
      failed,
      summary
    };
  }

  // Private helper methods

  private async getTriggerDetails(triggerId: string): Promise<IncentiveTrigger | null> {
    // Mock implementation - would query database
    return null;
  }

  private async getRiskAssessment(triggerId: string): Promise<RiskAssessment | null> {
    // Mock implementation - would query database
    return null;
  }

  private async getApprovalRules(
    scheme: IncentiveScheme | undefined,
    trigger: IncentiveTrigger,
    riskAssessment: RiskAssessment | null
  ): Promise<ApprovalRule[]> {
    // Default approval rules based on scheme type and risk level
    const rules: ApprovalRule[] = [];

    if (!scheme) return rules;

    // Amount-based rules
    if (trigger.calculatedAmount > 10000) {
      rules.push({
        id: 'high-value-approval',
        name: 'High Value Approval',
        description: 'Approval required for high value incentives',
        conditions: [{
          field: 'amount',
          operator: 'greater_than',
          value: 10000
        }],
        approvers: [{
          level: 1,
          approverRole: 'manager',
          isRequired: true,
          canDelegate: false,
          timeoutDays: 2
        }],
        isActive: true,
        priority: 1
      });
    }

    // Risk-based rules
    if (riskAssessment && riskAssessment.overallRiskScore > 70) {
      rules.push({
        id: 'high-risk-approval',
        name: 'High Risk Approval',
        description: 'Approval required for high risk incentives',
        conditions: [{
          field: 'risk_score',
          operator: 'greater_than',
          value: 70
        }],
        approvers: [{
          level: 2,
          approverRole: 'risk_manager',
          isRequired: true,
          canDelegate: false,
          timeoutDays: 1
        }],
        isActive: true,
        priority: 2
      });
    }

    return rules;
  }

  private checkAutoApproval(
    trigger: IncentiveTrigger,
    riskAssessment: RiskAssessment | null,
    rules: ApprovalRule[]
  ): { canAutoApprove: boolean; reason?: string } {
    // Auto-approve if no rules require manual approval
    if (rules.length === 0) {
      return { canAutoApprove: true, reason: 'No approval rules triggered' };
    }

    // Auto-approve low-risk, low-value transactions
    if (
      trigger.calculatedAmount < 1000 &&
      (!riskAssessment || riskAssessment.overallRiskScore < 30)
    ) {
      return { canAutoApprove: true, reason: 'Low risk and low value' };
    }

    return { canAutoApprove: false };
  }

  private async processAutoApproval(
    trigger: IncentiveTrigger,
    request: ApprovalRequest,
    reason: string
  ): Promise<ApprovalWorkflowResult> {
    const approval: IncentiveApproval = {
      id: `auto-${Date.now()}`,
      approvalNumber: await this.generateApprovalNumber(),
      triggerId: trigger.id,
      requestedAmount: trigger.calculatedAmount,
      approvedAmount: trigger.calculatedAmount,
      status: ApprovalStatus.APPROVED,
      level: 0,
      approverId: 'system',
      approverName: 'System Auto-Approval',
      approverRole: 'system',
      requestedAt: new Date(),
      responseDate: new Date(),
      comments: reason,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: 'system',
      updatedBy: 'system'
    };

    // Save approval record
    await this.saveApproval(approval);

    this.logger.info('Auto-approved trigger', { 
      triggerId: trigger.id, 
      reason 
    });

    return {
      approval,
      nextAction: 'completed'
    };
  }

  private async createApprovalWorkflow(
    trigger: IncentiveTrigger,
    request: ApprovalRequest,
    rules: ApprovalRule[]
  ): Promise<IncentiveApproval> {
    const approval: IncentiveApproval = {
      id: `appr-${Date.now()}`,
      approvalNumber: await this.generateApprovalNumber(),
      triggerId: trigger.id,
      requestedAmount: trigger.calculatedAmount,
      status: ApprovalStatus.PENDING,
      level: 1,
      approverId: '',
      approverName: '',
      approverRole: rules[0]?.approvers[0]?.approverRole || 'manager',
      requestedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: request.requestedBy,
      updatedBy: request.requestedBy
    };

    await this.saveApproval(approval);
    return approval;
  }

  private async assignApprover(
    approval: IncentiveApproval,
    rules: ApprovalRule[]
  ): Promise<{ approverId: string; approverName: string }> {
    // Mock implementation - would use role-based assignment
    const requiredRole = approval.approverRole;
    
    // Find appropriate approver based on role and workload
    const approverId = await this.findBestApprover(requiredRole);
    
    // Update assignment
    approval.approverId = approverId;
    approval.approverName = `Approver ${approverId}`;
    
    await this.saveApproval(approval);

    return {
      approverId,
      approverName: approval.approverName
    };
  }

  private async findBestApprover(requiredRole: string): Promise<string> {
    // Mock implementation - would query user management system
    const approvers = {
      'manager': ['mgr001', 'mgr002'],
      'risk_manager': ['risk001', 'risk002'],
      'director': ['dir001'],
      'cfo': ['cfo001']
    };

    const roleApprovers = approvers[requiredRole as keyof typeof approvers] || ['default001'];
    
    // Return first available approver (in real system, would check workload)
    return roleApprovers[0];
  }

  private async sendApprovalNotification(
    approval: IncentiveApproval,
    approver: { approverId: string; approverName: string }
  ): Promise<void> {
    // Mock implementation - would send email/SMS notifications
    this.logger.info('Sending approval notification', {
      approvalId: approval.id,
      approverId: approver.approverId
    });
  }

  private calculateEstimatedCompletion(rules: ApprovalRule[]): Date {
    const totalHours = rules.reduce((sum, rule) => {
      const timeoutDays = rule.approvers[0]?.timeoutDays || 2;
      return sum + (timeoutDays * 24);
    }, 0);

    const estimatedDate = new Date();
    estimatedDate.setHours(estimatedDate.getHours() + totalHours);
    return estimatedDate;
  }

  private async getApprovalDetails(approvalId: string): Promise<IncentiveApproval | null> {
    // Mock implementation - would query database
    return null;
  }

  private async updateApprovalDecision(
    approval: IncentiveApproval,
    decision: ApprovalDecision
  ): Promise<IncentiveApproval> {
    // Update approval with decision
    approval.status = decision.decision === 'approve' 
      ? ApprovalStatus.APPROVED 
      : ApprovalStatus.REJECTED;
    approval.responseDate = new Date();
    approval.comments = decision.comments;
    approval.updatedAt = new Date();
    approval.updatedBy = decision.approvedBy;

    if (decision.decision === 'approve') {
      approval.approvedAmount = approval.requestedAmount;
    }

    await this.saveApproval(approval);
    return approval;
  }

  private async processApproval(approval: IncentiveApproval): Promise<ApprovalWorkflowResult> {
    // Check if more approval levels are needed
    // For simplicity, assume single level approval
    approval.status = ApprovalStatus.APPROVED;
    
    await this.saveApproval(approval);
    
    // Trigger payout processing
    await this.triggerPayoutProcessing(approval.triggerId);
    
    return {
      approval,
      nextAction: 'completed'
    };
  }

  private async processRejection(
    approval: IncentiveApproval,
    comments: string
  ): Promise<ApprovalWorkflowResult> {
    approval.status = ApprovalStatus.REJECTED;
    approval.comments = comments;
    
    await this.saveApproval(approval);
    
    // Notify submitter of rejection
    await this.sendRejectionNotification(approval);
    
    return {
      approval,
      nextAction: 'rejected'
    };
  }

  private async processEscalation(
    approval: IncentiveApproval,
    escalationLevel: number
  ): Promise<ApprovalWorkflowResult> {
    // Find escalation approver
    const escalationApproverId = await this.findEscalationApprover(escalationLevel);
    
    approval.approverId = escalationApproverId;
    approval.level = approval.level + 1;
    approval.status = ApprovalStatus.ESCALATED;
    
    await this.saveApproval(approval);
    
    return {
      approval,
      nextAction: 'escalated',
      nextApprover: escalationApproverId
    };
  }

  private async findApprovalByTriggerId(triggerId: string): Promise<IncentiveApproval | null> {
    // Mock implementation - would query database
    return null;
  }

  private async generateApprovalNumber(): Promise<string> {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const sequence = Math.floor(Math.random() * 9999) + 1;
    return `APR-${date}-${sequence.toString().padStart(4, '0')}`;
  }

  private async saveApproval(approval: IncentiveApproval): Promise<void> {
    // Mock implementation - would save to database
    this.logger.debug('Saving approval', { approvalId: approval.id });
  }

  private async triggerPayoutProcessing(triggerId: string): Promise<void> {
    // Mock implementation - would trigger payout service
    this.logger.info('Triggering payout processing', { triggerId });
  }

  private async sendRejectionNotification(approval: IncentiveApproval): Promise<void> {
    // Mock implementation - would send notification
    this.logger.info('Sending rejection notification', { approvalId: approval.id });
  }

  private async findEscalationApprover(escalationLevel: number): Promise<string> {
    // Mock implementation - would find higher level approver
    const escalationMap = {
      1: 'senior_manager',
      2: 'director',
      3: 'cfo'
    };
    
    const role = escalationMap[escalationLevel as keyof typeof escalationMap] || 'cfo';
    return await this.findBestApprover(role);
  }
}
