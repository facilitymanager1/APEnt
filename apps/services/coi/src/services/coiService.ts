import {
  COIDeclaration,
  COIQuery,
  COIQueryResult,
  COIStatistics,
  COIApprovalWorkflow,
  PotentialConflict,
  COIBlockingRule,
  WorkflowType,
  ApprovalAction,
  ResolutionType,
  DeclarationStatus
} from '../types/coi';
import { COIDeclarationService } from './coiDeclarationService';
import { COIApprovalService } from './coiApprovalService';
import { COIDetectionService } from './coiDetectionService';
import { COIBlockingService } from './coiBlockingService';

/**
 * Main COI Service - Orchestrates all COI functionality
 * Entry point for conflict of interest management
 */
export class COIService {
  private declarationService: COIDeclarationService;
  private approvalService: COIApprovalService;
  private detectionService: COIDetectionService;
  private blockingService: COIBlockingService;

  constructor() {
    this.declarationService = new COIDeclarationService();
    this.approvalService = new COIApprovalService();
    this.detectionService = new COIDetectionService(this.declarationService);
    this.blockingService = new COIBlockingService(
      this.detectionService,
      this.declarationService
    );
  }

  // Declaration Management

  /**
   * Create a new COI declaration
   */
  async createDeclaration(
    userId: string,
    userRole: string,
    declarationData: Partial<COIDeclaration>
  ): Promise<COIDeclaration> {
    return this.declarationService.createDeclaration(userId, userRole, declarationData);
  }

  /**
   * Update an existing declaration
   */
  async updateDeclaration(
    declarationId: string,
    userId: string,
    updates: Partial<COIDeclaration>
  ): Promise<COIDeclaration> {
    return this.declarationService.updateDeclaration(declarationId, userId, updates);
  }

  /**
   * Submit declaration for approval
   */
  async submitDeclaration(declarationId: string, userId: string): Promise<{
    declaration: COIDeclaration;
    workflow?: COIApprovalWorkflow;
  }> {
    const declaration = await this.declarationService.submitDeclaration(declarationId, userId);
    
    let workflow: COIApprovalWorkflow | undefined;
    if (declaration.approvalRequired && declaration.status === DeclarationStatus.SUBMITTED) {
      workflow = await this.approvalService.createApprovalWorkflow(
        declaration.id,
        userId,
        this.determineWorkflowType(declaration)
      );
    }

    return { declaration, workflow };
  }

  /**
   * Get declaration by ID
   */
  async getDeclaration(declarationId: string): Promise<COIDeclaration | null> {
    return this.declarationService.getDeclaration(declarationId);
  }

  /**
   * Get declarations for a user
   */
  async getUserDeclarations(userId: string): Promise<COIDeclaration[]> {
    return this.declarationService.getUserDeclarations(userId);
  }

  /**
   * Query declarations
   */
  async queryDeclarations(query: COIQuery): Promise<COIQueryResult> {
    return this.declarationService.queryDeclarations(query);
  }

  // Approval Workflow Management

  /**
   * Process approval action
   */
  async processApproval(
    workflowId: string,
    userId: string,
    action: ApprovalAction,
    comments?: string
  ): Promise<{
    workflow: COIApprovalWorkflow;
    declaration?: COIDeclaration;
  }> {
    const workflow = await this.approvalService.processApproval(workflowId, userId, action, comments);
    
    let declaration: COIDeclaration | undefined;
    if (workflow.status === 'APPROVED') {
      // Update declaration status
      declaration = await this.declarationService.updateDeclaration(
        workflow.declarationId,
        workflow.requester,
        {
          status: DeclarationStatus.APPROVED,
          approvedBy: userId,
          approvedDate: new Date()
        }
      );
    } else if (workflow.status === 'REJECTED') {
      // Update declaration status
      declaration = await this.declarationService.updateDeclaration(
        workflow.declarationId,
        workflow.requester,
        {
          status: DeclarationStatus.REJECTED,
          rejectedBy: userId,
          rejectedDate: new Date(),
          rejectionReason: comments
        }
      );
    }

    return { workflow, declaration };
  }

  /**
   * Get pending workflows for user
   */
  async getPendingWorkflowsForUser(userId: string): Promise<COIApprovalWorkflow[]> {
    return this.approvalService.getPendingWorkflowsForUser(userId);
  }

  /**
   * Get workflow for declaration
   */
  async getWorkflowForDeclaration(declarationId: string): Promise<COIApprovalWorkflow | null> {
    return this.approvalService.getWorkflowForDeclaration(declarationId);
  }

  // Detection and Monitoring

  /**
   * Initialize monitoring for a user
   */
  async initializeMonitoring(userId: string): Promise<void> {
    await this.detectionService.createMonitoring(userId);
  }

  /**
   * Scan for potential conflicts
   */
  async scanForConflicts(userId: string): Promise<PotentialConflict[]> {
    return this.detectionService.scanForConflicts(userId);
  }

  /**
   * Scan all users for conflicts
   */
  async scanAllUsersForConflicts(): Promise<Map<string, PotentialConflict[]>> {
    return this.detectionService.scanAllUsers();
  }

  /**
   * Analyze transaction for conflicts
   */
  async analyzeTransaction(
    userId: string,
    transactionData: {
      entityName: string;
      amount: number;
      type: string;
      date: Date;
      description?: string;
    }
  ): Promise<{
    conflicts: PotentialConflict[];
    blocked: boolean;
    blockingReason?: string;
    requiredApprovals: string[];
  }> {
    // First, detect potential conflicts
    const conflicts = await this.detectionService.analyzeTransaction(userId, transactionData);
    
    // Then, evaluate blocking rules
    const userRole = 'user'; // This would be fetched from user service
    const evaluation = await this.blockingService.evaluateOperation(
      userId,
      userRole,
      'transaction',
      transactionData
    );

    return {
      conflicts,
      blocked: !evaluation.allowed,
      blockingReason: evaluation.warnings.join('; '),
      requiredApprovals: evaluation.requiredApprovals
    };
  }

  /**
   * Get potential conflicts for user
   */
  async getUserPotentialConflicts(userId: string): Promise<PotentialConflict[]> {
    return this.detectionService.getUserPotentialConflicts(userId);
  }

  /**
   * Investigate potential conflict
   */
  async investigateConflict(
    conflictId: string,
    investigatorId: string,
    findings: string
  ): Promise<PotentialConflict> {
    return this.detectionService.investigateConflict(conflictId, investigatorId, findings);
  }

  /**
   * Resolve potential conflict
   */
  async resolveConflict(
    conflictId: string,
    resolutionType: ResolutionType,
    description: string,
    resolvedBy: string,
    actionTaken: string
  ): Promise<PotentialConflict> {
    return this.detectionService.resolveConflict(
      conflictId,
      resolutionType,
      description,
      resolvedBy,
      actionTaken
    );
  }

  // Blocking and Access Control

  /**
   * Evaluate operation for blocking
   */
  async evaluateOperation(
    userId: string,
    userRole: string,
    operation: string,
    operationData: any
  ): Promise<{
    allowed: boolean;
    blockedBy: string[];
    warnings: string[];
    requiredApprovals: string[];
  }> {
    const evaluation = await this.blockingService.evaluateOperation(
      userId,
      userRole,
      operation,
      operationData
    );

    return {
      allowed: evaluation.allowed,
      blockedBy: evaluation.blockedBy,
      warnings: evaluation.warnings,
      requiredApprovals: evaluation.requiredApprovals
    };
  }

  /**
   * Check for undisclosed conflicts
   */
  async checkForUndisclosedConflicts(
    userId: string,
    entityName: string
  ): Promise<{
    hasConflict: boolean;
    conflicts: PotentialConflict[];
    shouldBlock: boolean;
    blockingReason?: string;
  }> {
    return this.blockingService.checkForUndisclosedConflicts(userId, entityName);
  }

  /**
   * Create blocking rule
   */
  async createBlockingRule(
    ruleName: string,
    description: string,
    conditions: any[],
    actions: any[],
    createdBy: string,
    options?: any
  ): Promise<COIBlockingRule> {
    return this.blockingService.createBlockingRule(
      ruleName,
      description,
      conditions,
      actions,
      createdBy,
      options
    );
  }

  /**
   * Get active blocks for user
   */
  async getActiveBlocksForUser(userId: string): Promise<any[]> {
    return this.blockingService.getActiveBlocksForUser(userId);
  }

  /**
   * Override a block
   */
  async overrideBlock(
    blockId: string,
    overrideBy: string,
    reason: string,
    duration?: number
  ): Promise<any> {
    return this.blockingService.overrideBlock(blockId, overrideBy, reason, duration);
  }

  // Statistics and Reporting

  /**
   * Get comprehensive COI statistics
   */
  async getCOIStatistics(): Promise<COIStatistics> {
    const declarations = await this.queryDeclarations({});
    const workflowStats = await this.approvalService.getWorkflowStatistics();
    const detectionStats = await this.detectionService.getDetectionStatistics();
    const blockingStats = await this.blockingService.getBlockingStatistics();

    // Calculate status breakdown
    const statusBreakdown: Record<string, number> = {};
    declarations.declarations.forEach(d => {
      statusBreakdown[d.status] = (statusBreakdown[d.status] || 0) + 1;
    });

    // Calculate risk level breakdown
    const riskLevelBreakdown: Record<string, number> = {};
    declarations.declarations.forEach(d => {
      riskLevelBreakdown[d.riskLevel] = (riskLevelBreakdown[d.riskLevel] || 0) + 1;
    });

    // Calculate type breakdown
    const typeBreakdown: Record<string, number> = {};
    declarations.declarations.forEach(d => {
      typeBreakdown[d.declarationType] = (typeBreakdown[d.declarationType] || 0) + 1;
    });

    // Calculate monthly trends (simplified)
    const monthlyTrends = this.calculateMonthlyTrends(declarations.declarations);

    return {
      totalDeclarations: declarations.totalCount,
      activeDeclarations: declarations.declarations.filter(
        d => d.status === DeclarationStatus.APPROVED
      ).length,
      pendingApprovals: workflowStats.pendingWorkflows,
      highRiskDeclarations: declarations.declarations.filter(
        d => d.riskLevel === 'HIGH' || d.riskLevel === 'CRITICAL'
      ).length,
      declaredConflicts: declarations.declarations.filter(
        d => d.status === DeclarationStatus.APPROVED
      ).length,
      potentialConflicts: detectionStats.totalConflicts,

      statusBreakdown: statusBreakdown as any,
      riskLevelBreakdown: riskLevelBreakdown as any,
      typeBreakdown: typeBreakdown as any,
      monthlyTrends,

      complianceRate: this.calculateComplianceRate(declarations.declarations, detectionStats),
      averageApprovalTime: workflowStats.averageApprovalTime,
      overdueDeclarations: workflowStats.overdueWorkflows
    };
  }

  /**
   * Get dashboard data for a user
   */
  async getUserDashboard(userId: string): Promise<{
    userDeclarations: COIDeclaration[];
    pendingApprovals: COIApprovalWorkflow[];
    potentialConflicts: PotentialConflict[];
    activeBlocks: any[];
    complianceStatus: {
      compliant: boolean;
      overdueDeclarations: number;
      unresolvedConflicts: number;
    };
  }> {
    const userDeclarations = await this.getUserDeclarations(userId);
    const pendingApprovals = await this.getPendingWorkflowsForUser(userId);
    const potentialConflicts = await this.getUserPotentialConflicts(userId);
    const activeBlocks = await this.getActiveBlocksForUser(userId);

    const overdueDeclarations = userDeclarations.filter(d => {
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
      return d.declarationDate < oneYearAgo && d.status === DeclarationStatus.APPROVED;
    }).length;

    const unresolvedConflicts = potentialConflicts.filter(c => 
      c.status === 'DETECTED' || c.status === 'UNDER_INVESTIGATION'
    ).length;

    return {
      userDeclarations,
      pendingApprovals,
      potentialConflicts,
      activeBlocks,
      complianceStatus: {
        compliant: overdueDeclarations === 0 && unresolvedConflicts === 0,
        overdueDeclarations,
        unresolvedConflicts
      }
    };
  }

  // Private helper methods

  private determineWorkflowType(declaration: COIDeclaration): WorkflowType {
    if (declaration.riskLevel === 'CRITICAL') {
      return WorkflowType.COMMITTEE_REVIEW;
    }
    if (declaration.riskLevel === 'HIGH') {
      return WorkflowType.LEGAL_REVIEW;
    }
    if (declaration.estimatedValue && declaration.estimatedValue > 100000) {
      return WorkflowType.COMMITTEE_REVIEW;
    }
    return WorkflowType.STANDARD_APPROVAL;
  }

  private calculateMonthlyTrends(declarations: COIDeclaration[]): {
    month: string;
    declarations: number;
    conflicts: number;
  }[] {
    // Simplified monthly trends calculation
    const trends: Record<string, { declarations: number; conflicts: number }> = {};
    
    declarations.forEach(d => {
      const month = d.declarationDate.toISOString().substring(0, 7); // YYYY-MM
      if (!trends[month]) {
        trends[month] = { declarations: 0, conflicts: 0 };
      }
      trends[month].declarations++;
      if (d.riskLevel === 'HIGH' || d.riskLevel === 'CRITICAL') {
        trends[month].conflicts++;
      }
    });

    return Object.entries(trends).map(([month, data]) => ({
      month,
      declarations: data.declarations,
      conflicts: data.conflicts
    }));
  }

  private calculateComplianceRate(
    declarations: COIDeclaration[],
    detectionStats: any
  ): number {
    const totalRequiredDeclarations = declarations.length + detectionStats.totalConflicts;
    const compliantDeclarations = declarations.filter(
      d => d.status === DeclarationStatus.APPROVED
    ).length;
    
    return totalRequiredDeclarations > 0 ? 
      (compliantDeclarations / totalRequiredDeclarations) * 100 : 100;
  }
}
