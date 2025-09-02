import { v4 as uuidv4 } from 'uuid';
import {
  COIBlockingRule,
  BlockingCondition,
  BlockingAction,
  ConditionType,
  ConditionOperator,
  LogicalOperator,
  ActionType,
  ActionSeverity,
  LogLevel,
  PotentialConflict,
  ConflictSeverity,
  DeclarationStatus
} from '../types/coi';
import { COIDetectionService } from './coiDetectionService';
import { COIDeclarationService } from './coiDeclarationService';

/**
 * COI Blocking and Access Control Service
 * Automatically blocks operations when undeclared conflicts are detected
 */
export class COIBlockingService {
  private blockingRules: Map<string, COIBlockingRule> = new Map();
  private activeBlocks: Map<string, BlockedOperation> = new Map();
  private detectionService: COIDetectionService;
  private declarationService: COIDeclarationService;

  constructor(
    detectionService: COIDetectionService,
    declarationService: COIDeclarationService
  ) {
    this.detectionService = detectionService;
    this.declarationService = declarationService;
    this.initializeDefaultRules();
  }

  /**
   * Create a new blocking rule
   */
  async createBlockingRule(
    ruleName: string,
    description: string,
    conditions: BlockingCondition[],
    actions: BlockingAction[],
    createdBy: string,
    options?: {
      applicableUsers?: string[];
      applicableRoles?: string[];
      applicableOperations?: string[];
      effectiveDate?: Date;
      expirationDate?: Date;
    }
  ): Promise<COIBlockingRule> {
    const rule: COIBlockingRule = {
      id: uuidv4(),
      ruleName,
      description,
      active: true,
      
      conditions,
      actions,
      
      applicableUsers: options?.applicableUsers || [],
      applicableRoles: options?.applicableRoles || [],
      applicableOperations: options?.applicableOperations || [],
      
      effectiveDate: options?.effectiveDate || new Date(),
      expirationDate: options?.expirationDate,
      
      createdBy,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.blockingRules.set(rule.id, rule);
    return rule;
  }

  /**
   * Evaluate operation against all blocking rules
   */
  async evaluateOperation(
    userId: string,
    userRole: string,
    operation: string,
    operationData: {
      entityName?: string;
      amount?: number;
      type?: string;
      description?: string;
      metadata?: Record<string, any>;
    }
  ): Promise<BlockingEvaluation> {
    const evaluation: BlockingEvaluation = {
      allowed: true,
      blockedBy: [],
      warnings: [],
      requiredApprovals: [],
      actions: []
    };

    // Get applicable rules
    const applicableRules = this.getApplicableRules(userId, userRole, operation);
    
    for (const rule of applicableRules) {
      if (!this.isRuleActive(rule)) continue;

      const ruleResult = await this.evaluateRule(rule, userId, userRole, operation, operationData);
      
      if (ruleResult.triggered) {
        evaluation.blockedBy.push(rule.id);
        evaluation.actions.push(...ruleResult.actions);

        // Check if any action blocks the operation
        const hasBlockingAction = ruleResult.actions.some(action =>
          action.type === ActionType.BLOCK_TRANSACTION ||
          action.type === ActionType.SUSPEND_ACCESS
        );

        if (hasBlockingAction) {
          evaluation.allowed = false;
        }

        // Check for approval requirements
        const approvalActions = ruleResult.actions.filter(action =>
          action.type === ActionType.REQUIRE_APPROVAL && action.requiresApproval
        );

        for (const action of approvalActions) {
          if (action.approvers) {
            evaluation.requiredApprovals.push(...action.approvers);
          }
        }

        // Collect warnings
        const warningActions = ruleResult.actions.filter(action =>
          action.type === ActionType.LOG_WARNING || action.type === ActionType.GENERATE_ALERT
        );

        evaluation.warnings.push(...warningActions.map(action => action.message));
      }
    }

    // Remove duplicate approvers
    evaluation.requiredApprovals = [...new Set(evaluation.requiredApprovals)];

    // If operation is blocked, create active block record
    if (!evaluation.allowed) {
      await this.createActiveBlock(userId, operation, operationData, evaluation);
    }

    return evaluation;
  }

  /**
   * Check if user has undisclosed conflicts for an entity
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
    // Get user's potential conflicts
    const potentialConflicts = await this.detectionService.getUserPotentialConflicts(userId);
    
    // Find conflicts related to this entity
    const relatedConflicts = potentialConflicts.filter(conflict =>
      conflict.detectedEntity.toLowerCase().includes(entityName.toLowerCase()) ||
      entityName.toLowerCase().includes(conflict.detectedEntity.toLowerCase())
    );

    // Check if user has declared this relationship
    const userDeclarations = await this.declarationService.getUserDeclarations(userId);
    const hasDeclaration = userDeclarations.some(declaration =>
      declaration.status === DeclarationStatus.APPROVED &&
      (declaration.entityName.toLowerCase().includes(entityName.toLowerCase()) ||
       entityName.toLowerCase().includes(declaration.entityName.toLowerCase()))
    );

    const hasConflict = relatedConflicts.length > 0;
    const shouldBlock = hasConflict && !hasDeclaration;

    return {
      hasConflict,
      conflicts: relatedConflicts,
      shouldBlock,
      blockingReason: shouldBlock ? 
        'Potential undisclosed conflict of interest detected' : undefined
    };
  }

  /**
   * Override a blocking rule for a specific operation
   */
  async overrideBlock(
    blockId: string,
    overrideBy: string,
    reason: string,
    duration?: number // in minutes
  ): Promise<BlockOverride> {
    const block = this.activeBlocks.get(blockId);
    if (!block) {
      throw new Error(`Block ${blockId} not found`);
    }

    const override: BlockOverride = {
      id: uuidv4(),
      blockId,
      overrideBy,
      reason,
      overrideDate: new Date(),
      expiresAt: duration ? new Date(Date.now() + duration * 60000) : undefined,
      active: true
    };

    block.overrides.push(override);
    block.status = 'overridden';
    block.updatedAt = new Date();

    this.activeBlocks.set(blockId, block);
    return override;
  }

  /**
   * Get active blocks for a user
   */
  async getActiveBlocksForUser(userId: string): Promise<BlockedOperation[]> {
    return Array.from(this.activeBlocks.values()).filter(
      block => block.userId === userId && block.status === 'active'
    );
  }

  /**
   * Get all active blocks
   */
  async getAllActiveBlocks(): Promise<BlockedOperation[]> {
    return Array.from(this.activeBlocks.values()).filter(
      block => block.status === 'active'
    );
  }

  /**
   * Update blocking rule
   */
  async updateBlockingRule(
    ruleId: string,
    updates: Partial<COIBlockingRule>
  ): Promise<COIBlockingRule> {
    const rule = this.blockingRules.get(ruleId);
    if (!rule) {
      throw new Error(`Blocking rule ${ruleId} not found`);
    }

    const updatedRule: COIBlockingRule = {
      ...rule,
      ...updates,
      id: rule.id, // Prevent ID changes
      updatedAt: new Date()
    };

    this.blockingRules.set(ruleId, updatedRule);
    return updatedRule;
  }

  /**
   * Deactivate blocking rule
   */
  async deactivateRule(ruleId: string): Promise<COIBlockingRule> {
    return this.updateBlockingRule(ruleId, { active: false });
  }

  /**
   * Get all blocking rules
   */
  async getAllBlockingRules(): Promise<COIBlockingRule[]> {
    return Array.from(this.blockingRules.values());
  }

  /**
   * Get active blocking rules
   */
  async getActiveBlockingRules(): Promise<COIBlockingRule[]> {
    return Array.from(this.blockingRules.values()).filter(rule => rule.active);
  }

  /**
   * Get blocking statistics
   */
  async getBlockingStatistics(): Promise<{
    totalRules: number;
    activeRules: number;
    totalBlocks: number;
    activeBlocks: number;
    overriddenBlocks: number;
    blocksByRule: Record<string, number>;
    blocksByUser: Record<string, number>;
  }> {
    const blocks = Array.from(this.activeBlocks.values());
    
    const blocksByRule: Record<string, number> = {};
    const blocksByUser: Record<string, number> = {};

    blocks.forEach(block => {
      block.triggeredRules.forEach(ruleId => {
        blocksByRule[ruleId] = (blocksByRule[ruleId] || 0) + 1;
      });
      
      blocksByUser[block.userId] = (blocksByUser[block.userId] || 0) + 1;
    });

    return {
      totalRules: this.blockingRules.size,
      activeRules: Array.from(this.blockingRules.values()).filter(r => r.active).length,
      totalBlocks: blocks.length,
      activeBlocks: blocks.filter(b => b.status === 'active').length,
      overriddenBlocks: blocks.filter(b => b.status === 'overridden').length,
      blocksByRule,
      blocksByUser
    };
  }

  // Private helper methods

  private initializeDefaultRules(): void {
    // Rule 1: Block transactions with undisclosed vendor relationships
    this.createBlockingRule(
      'Undisclosed Vendor Relationship',
      'Block transactions with vendors where user has undisclosed relationships',
      [
        {
          type: ConditionType.RELATIONSHIP_TYPE,
          field: 'entityType',
          operator: ConditionOperator.EQUALS,
          value: 'vendor'
        },
        {
          type: ConditionType.DECLARATION_STATUS,
          field: 'hasDeclaration',
          operator: ConditionOperator.EQUALS,
          value: false,
          logicalOperator: LogicalOperator.AND
        }
      ],
      [
        {
          type: ActionType.BLOCK_TRANSACTION,
          severity: ActionSeverity.ERROR,
          message: 'Transaction blocked due to potential undisclosed vendor relationship',
          requiresApproval: true,
          approvers: ['compliance-officer', 'manager'],
          notifyUsers: ['compliance-team'],
          logLevel: LogLevel.ERROR
        }
      ],
      'system'
    );

    // Rule 2: Require approval for high-value transactions
    this.createBlockingRule(
      'High Value Transaction Approval',
      'Require approval for transactions over $50,000',
      [
        {
          type: ConditionType.FINANCIAL_THRESHOLD,
          field: 'amount',
          operator: ConditionOperator.GREATER_THAN,
          value: 50000
        }
      ],
      [
        {
          type: ActionType.REQUIRE_APPROVAL,
          severity: ActionSeverity.WARNING,
          message: 'High-value transaction requires approval',
          requiresApproval: true,
          approvers: ['manager', 'finance-director'],
          notifyUsers: ['compliance-officer'],
          logLevel: LogLevel.WARN
        }
      ],
      'system'
    );

    // Rule 3: Alert on competitor interactions
    this.createBlockingRule(
      'Competitor Interaction Alert',
      'Generate alerts for interactions with competitors',
      [
        {
          type: ConditionType.ENTITY_MATCH,
          field: 'entityType',
          operator: ConditionOperator.EQUALS,
          value: 'competitor'
        }
      ],
      [
        {
          type: ActionType.GENERATE_ALERT,
          severity: ActionSeverity.WARNING,
          message: 'Interaction with competitor detected',
          requiresApproval: false,
          notifyUsers: ['compliance-officer', 'manager'],
          logLevel: LogLevel.WARN
        }
      ],
      'system'
    );
  }

  private getApplicableRules(
    userId: string,
    userRole: string,
    operation: string
  ): COIBlockingRule[] {
    return Array.from(this.blockingRules.values()).filter(rule => {
      // Check if rule is applicable to user
      if (rule.applicableUsers.length > 0 && !rule.applicableUsers.includes(userId)) {
        return false;
      }

      // Check if rule is applicable to role
      if (rule.applicableRoles.length > 0 && !rule.applicableRoles.includes(userRole)) {
        return false;
      }

      // Check if rule is applicable to operation
      if (rule.applicableOperations.length > 0 && !rule.applicableOperations.includes(operation)) {
        return false;
      }

      return true;
    });
  }

  private isRuleActive(rule: COIBlockingRule): boolean {
    if (!rule.active) return false;

    const now = new Date();
    if (rule.effectiveDate > now) return false;
    if (rule.expirationDate && rule.expirationDate < now) return false;

    return true;
  }

  private async evaluateRule(
    rule: COIBlockingRule,
    userId: string,
    userRole: string,
    operation: string,
    operationData: any
  ): Promise<RuleEvaluationResult> {
    const result: RuleEvaluationResult = {
      triggered: false,
      actions: []
    };

    // Evaluate conditions
    let conditionsMet = true;
    
    for (let i = 0; i < rule.conditions.length; i++) {
      const condition = rule.conditions[i];
      const conditionResult = await this.evaluateCondition(
        condition,
        userId,
        userRole,
        operation,
        operationData
      );

      if (i === 0) {
        conditionsMet = conditionResult;
      } else {
        const logicalOp = rule.conditions[i - 1].logicalOperator || LogicalOperator.AND;
        
        switch (logicalOp) {
          case LogicalOperator.AND:
            conditionsMet = conditionsMet && conditionResult;
            break;
          case LogicalOperator.OR:
            conditionsMet = conditionsMet || conditionResult;
            break;
          case LogicalOperator.NOT:
            conditionsMet = conditionsMet && !conditionResult;
            break;
        }
      }
    }

    if (conditionsMet) {
      result.triggered = true;
      result.actions = rule.actions;
    }

    return result;
  }

  private async evaluateCondition(
    condition: BlockingCondition,
    userId: string,
    userRole: string,
    operation: string,
    operationData: any
  ): Promise<boolean> {
    let fieldValue: any;

    // Get field value based on condition type
    switch (condition.type) {
      case ConditionType.ENTITY_MATCH:
        fieldValue = operationData.entityName || operationData.type;
        break;
      case ConditionType.FINANCIAL_THRESHOLD:
        fieldValue = operationData.amount;
        break;
      case ConditionType.DECLARATION_STATUS:
        if (condition.field === 'hasDeclaration') {
          const conflictCheck = await this.checkForUndisclosedConflicts(
            userId,
            operationData.entityName || ''
          );
          fieldValue = !conflictCheck.shouldBlock;
        }
        break;
      case ConditionType.RISK_LEVEL:
        // This would integrate with risk assessment
        fieldValue = 'MEDIUM';
        break;
      default:
        fieldValue = operationData[condition.field];
    }

    // Evaluate condition
    return this.evaluateOperator(condition.operator, fieldValue, condition.value);
  }

  private evaluateOperator(operator: ConditionOperator, fieldValue: any, conditionValue: any): boolean {
    switch (operator) {
      case ConditionOperator.EQUALS:
        return fieldValue === conditionValue;
      case ConditionOperator.NOT_EQUALS:
        return fieldValue !== conditionValue;
      case ConditionOperator.GREATER_THAN:
        return fieldValue > conditionValue;
      case ConditionOperator.LESS_THAN:
        return fieldValue < conditionValue;
      case ConditionOperator.CONTAINS:
        return typeof fieldValue === 'string' && 
               fieldValue.toLowerCase().includes(conditionValue.toLowerCase());
      case ConditionOperator.IN_LIST:
        return Array.isArray(conditionValue) && conditionValue.includes(fieldValue);
      case ConditionOperator.REGEX_MATCH:
        const regex = new RegExp(conditionValue, 'i');
        return regex.test(fieldValue);
      default:
        return false;
    }
  }

  private async createActiveBlock(
    userId: string,
    operation: string,
    operationData: any,
    evaluation: BlockingEvaluation
  ): Promise<void> {
    const block: BlockedOperation = {
      id: uuidv4(),
      userId,
      operation,
      operationData,
      triggeredRules: evaluation.blockedBy,
      blockDate: new Date(),
      status: 'active',
      overrides: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.activeBlocks.set(block.id, block);
  }
}

// Supporting interfaces

interface BlockingEvaluation {
  allowed: boolean;
  blockedBy: string[];
  warnings: string[];
  requiredApprovals: string[];
  actions: BlockingAction[];
}

interface RuleEvaluationResult {
  triggered: boolean;
  actions: BlockingAction[];
}

interface BlockedOperation {
  id: string;
  userId: string;
  operation: string;
  operationData: any;
  triggeredRules: string[];
  blockDate: Date;
  status: 'active' | 'overridden' | 'expired';
  overrides: BlockOverride[];
  createdAt: Date;
  updatedAt: Date;
}

interface BlockOverride {
  id: string;
  blockId: string;
  overrideBy: string;
  reason: string;
  overrideDate: Date;
  expiresAt?: Date;
  active: boolean;
}
