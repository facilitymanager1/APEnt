import { 
  ComplianceRule, 
  ComplianceEvaluationResult, 
  IncentiveTransaction,
  ComplianceResult,
  RuleEvaluationResult,
  ConditionEvaluationResult,
  ComplianceAction,
  ComplianceActionType,
  AlertType,
  AlertSeverity,
  ComplianceAlert,
  AlertChannel,
  ComplianceOperator,
  ThresholdType,
  CapType,
  TimePeriod,
  ThresholdScope,
  CapViolation,
  ThresholdViolation,
  ComplianceStatus,
  ComplianceCondition
} from '../types/compliance';
import { logger } from '@apent/common';

export class ComplianceEnforcementService {
  private complianceRules: Map<string, ComplianceRule> = new Map();
  private alertingService: AlertingService;
  private auditService: AuditService;
  
  constructor() {
    this.alertingService = new AlertingService();
    this.auditService = new AuditService();
    this.initializeDefaultRules();
  }

  /**
   * Initialize default compliance rules for incentive disbursements
   */
  private initializeDefaultRules(): void {
    const defaultRules: ComplianceRule[] = [
      {
        id: 'RULE_001',
        ruleName: 'Single Transaction Limit - Cash Incentives',
        ruleType: 'AMOUNT_CAP' as any,
        description: 'Cash incentives over $10,000 require dual approval',
        active: true,
        conditions: [{
          id: 'COND_001',
          conditionType: 'AMOUNT_CONDITION' as any,
          field: 'amount',
          operator: ComplianceOperator.GREATER_THAN,
          value: 10000,
          valueType: 'number',
          description: 'Transaction amount exceeds $10,000'
        }],
        actions: [{
          id: 'ACT_001',
          actionType: ComplianceActionType.REQUIRE_DUAL_APPROVAL,
          description: 'Require dual approval for high-value transactions',
          parameters: { minimumApprovers: 2 },
          priority: 'HIGH' as any,
          automatic: true
        }],
        exceptions: [],
        thresholds: [{
          id: 'THR_001',
          thresholdName: 'High Value Transaction',
          thresholdType: ThresholdType.SINGLE_TRANSACTION,
          amount: 10000,
          currency: 'USD',
          period: TimePeriod.DAILY,
          scope: ThresholdScope.TRANSACTION_TYPE,
          actions: [{
            id: 'ACT_001',
            actionType: ComplianceActionType.REQUIRE_DUAL_APPROVAL,
            description: 'Require dual approval',
            parameters: {},
            priority: 'HIGH' as any,
            automatic: true
          }]
        }],
        caps: [{
          id: 'CAP_001',
          capName: 'Monthly Individual Incentive Cap',
          capType: CapType.INDIVIDUAL_INCENTIVE,
          amount: 50000,
          currency: 'USD',
          period: TimePeriod.MONTHLY,
          scope: ThresholdScope.USER,
          hardCap: true,
          warningThreshold: 80,
          exceptions: []
        }],
        approvalRequirements: [{
          id: 'APP_001',
          requirementName: 'Dual Approval for High Value',
          requiredRoles: ['manager', 'finance_manager'],
          minimumApprovers: 2,
          dualApprovalRequired: true,
          sequentialApproval: false,
          timeLimit: 24,
          escalationRules: []
        }],
        dualApprovalRequired: true,
        dualApprovalThreshold: 10000,
        alerting: {
          enabled: true,
          alertChannels: [AlertChannel.EMAIL, AlertChannel.DASHBOARD],
          alertRecipients: [],
          alertThresholds: [],
          escalationAlerts: true,
          realTimeAlerts: true
        },
        applicableTransactionTypes: ['BONUS_PAYMENT', 'INCENTIVE_AWARD'],
        applicableUserRoles: ['*'],
        applicableDepartments: ['*'],
        regulatoryBasis: ['SOX', 'Internal Policy'],
        complianceFramework: 'SOX' as any,
        lastReviewDate: new Date(),
        nextReviewDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        createdBy: 'system',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'RULE_002',
        ruleName: 'Cumulative Monthly Limit',
        ruleType: 'AMOUNT_CAP' as any,
        description: 'Individual cannot receive more than $25,000 in incentives per month',
        active: true,
        conditions: [{
          id: 'COND_002',
          conditionType: 'CUMULATIVE_CONDITION' as any,
          field: 'monthlyTotal',
          operator: ComplianceOperator.GREATER_THAN,
          value: 25000,
          valueType: 'number',
          description: 'Monthly cumulative incentives exceed $25,000'
        }],
        actions: [{
          id: 'ACT_002',
          actionType: ComplianceActionType.BLOCK_TRANSACTION,
          description: 'Block transaction exceeding monthly limit',
          parameters: {},
          priority: 'CRITICAL' as any,
          automatic: true
        }],
        exceptions: [],
        thresholds: [],
        caps: [{
          id: 'CAP_002',
          capName: 'Monthly Individual Cap',
          capType: CapType.INDIVIDUAL_INCENTIVE,
          amount: 25000,
          currency: 'USD',
          period: TimePeriod.MONTHLY,
          scope: ThresholdScope.USER,
          hardCap: true,
          warningThreshold: 90,
          exceptions: []
        }],
        approvalRequirements: [],
        dualApprovalRequired: false,
        dualApprovalThreshold: 0,
        alerting: {
          enabled: true,
          alertChannels: [AlertChannel.EMAIL, AlertChannel.SLACK],
          alertRecipients: [],
          alertThresholds: [],
          escalationAlerts: true,
          realTimeAlerts: true
        },
        applicableTransactionTypes: ['*'],
        applicableUserRoles: ['*'],
        applicableDepartments: ['*'],
        regulatoryBasis: ['Internal Policy'],
        complianceFramework: 'CUSTOM' as any,
        lastReviewDate: new Date(),
        nextReviewDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        createdBy: 'system',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    defaultRules.forEach(rule => {
      this.complianceRules.set(rule.id, rule);
    });

    logger.info(`Initialized ${defaultRules.length} default compliance rules`);
  }

  /**
   * Evaluate compliance for an incentive transaction
   */
  async evaluateCompliance(transaction: IncentiveTransaction, userId: string): Promise<ComplianceEvaluationResult> {
    const evaluationId = `EVAL_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const startTime = Date.now();

    logger.info(`Starting compliance evaluation for transaction ${transaction.id}`);

    const result: ComplianceEvaluationResult = {
      evaluationId,
      transactionId: transaction.id,
      userId,
      evaluationTimestamp: new Date(),
      ruleResults: [],
      overallResult: ComplianceResult.PASS,
      actionsTaken: [],
      blockedTransaction: false,
      approvalsRequired: [],
      alertsSent: [],
      checklistResults: [],
      exceptionsApplied: [],
      violationsDetected: 0,
      warningsGenerated: 0,
      capViolations: [],
      thresholdViolations: []
    };

    try {
      // Get applicable rules
      const applicableRules = await this.getApplicableRules(transaction);
      logger.info(`Found ${applicableRules.length} applicable rules for evaluation`);

      // Evaluate each rule
      for (const rule of applicableRules) {
        const ruleResult = await this.evaluateRule(rule, transaction, userId);
        result.ruleResults.push(ruleResult);

        // Process rule result
        if (ruleResult.result === ComplianceResult.FAIL) {
          result.violationsDetected++;
          result.actionsTaken.push(...ruleResult.actionsTriggered);
          
          // Check for blocking actions
          const blockingActions = ruleResult.actionsTriggered.filter(
            action => action.actionType === ComplianceActionType.BLOCK_TRANSACTION
          );
          if (blockingActions.length > 0) {
            result.blockedTransaction = true;
          }

          // Check for approval requirements
          const approvalActions = ruleResult.actionsTriggered.filter(
            action => action.actionType === ComplianceActionType.REQUIRE_APPROVAL ||
                     action.actionType === ComplianceActionType.REQUIRE_DUAL_APPROVAL
          );
          
          if (approvalActions.length > 0 && rule.approvalRequirements.length > 0) {
            result.approvalsRequired.push(...rule.approvalRequirements);
          }
        } else if (ruleResult.result === ComplianceResult.WARNING) {
          result.warningsGenerated++;
        }
      }

      // Check caps and thresholds
      await this.checkCapsAndThresholds(transaction, result);

      // Determine overall result
      if (result.blockedTransaction) {
        result.overallResult = ComplianceResult.FAIL;
      } else if (result.violationsDetected > 0) {
        result.overallResult = ComplianceResult.WARNING;
      }

      // Send alerts if needed
      await this.processAlerts(result, transaction);

      // Audit the evaluation
      await this.auditService.logComplianceEvaluation(result);

      const executionTime = Date.now() - startTime;
      logger.info(`Compliance evaluation completed in ${executionTime}ms. Result: ${result.overallResult}`);

      return result;

    } catch (error) {
      logger.error('Error during compliance evaluation:', error);
      result.overallResult = ComplianceResult.ERROR;
      return result;
    }
  }

  /**
   * Get rules applicable to a transaction
   */
  private async getApplicableRules(transaction: IncentiveTransaction): Promise<ComplianceRule[]> {
    const applicableRules: ComplianceRule[] = [];

    for (const rule of this.complianceRules.values()) {
      if (!rule.active) continue;

      // Check transaction type applicability
      if (rule.applicableTransactionTypes.includes('*') || 
          rule.applicableTransactionTypes.includes(transaction.transactionType)) {
        
        // Check role applicability
        if (rule.applicableUserRoles.includes('*') || 
            rule.applicableUserRoles.includes(transaction.recipientRole)) {
          
          // Check department applicability
          if (rule.applicableDepartments.includes('*') || 
              rule.applicableDepartments.includes(transaction.recipientDepartment)) {
            
            applicableRules.push(rule);
          }
        }
      }
    }

    return applicableRules;
  }

  /**
   * Evaluate a single compliance rule
   */
  private async evaluateRule(
    rule: ComplianceRule, 
    transaction: IncentiveTransaction, 
    userId: string
  ): Promise<RuleEvaluationResult> {
    const startTime = Date.now();

    const result: RuleEvaluationResult = {
      ruleId: rule.id,
      ruleName: rule.ruleName,
      result: ComplianceResult.PASS,
      conditions: [],
      actionsTriggered: [],
      executionTime: 0
    };

    try {
      // Evaluate all conditions
      for (const condition of rule.conditions) {
        const conditionResult = await this.evaluateCondition(condition, transaction, userId);
        result.conditions.push(conditionResult);
      }

      // Determine rule result based on conditions
      const failedConditions = result.conditions.filter(c => !c.result);
      
      if (failedConditions.length > 0) {
        result.result = ComplianceResult.FAIL;
        result.actionsTriggered = [...rule.actions];
      }

      result.executionTime = Date.now() - startTime;
      return result;

    } catch (error) {
      logger.error(`Error evaluating rule ${rule.id}:`, error);
      result.result = ComplianceResult.ERROR;
      result.errorMessage = error instanceof Error ? error.message : 'Unknown error';
      result.executionTime = Date.now() - startTime;
      return result;
    }
  }

  /**
   * Evaluate a single condition
   */
  private async evaluateCondition(
    condition: ComplianceCondition,
    transaction: IncentiveTransaction,
    userId: string
  ): Promise<ConditionEvaluationResult> {
    const result: ConditionEvaluationResult = {
      conditionId: condition.id,
      result: false,
      actualValue: null,
      expectedValue: condition.value,
      operator: condition.operator
    };

    try {
      // Get actual value based on field
      let actualValue: any;
      
      switch (condition.field) {
        case 'amount':
          actualValue = transaction.amount;
          break;
        case 'monthlyTotal':
          actualValue = await this.getMonthlyTotal(transaction.recipientId, transaction.currency);
          break;
        case 'yearlyTotal':
          actualValue = await this.getYearlyTotal(transaction.recipientId, transaction.currency);
          break;
        case 'recipientRole':
          actualValue = transaction.recipientRole;
          break;
        case 'transactionType':
          actualValue = transaction.transactionType;
          break;
        default:
          actualValue = (transaction as any)[condition.field];
      }

      result.actualValue = actualValue;

      // Evaluate based on operator
      switch (condition.operator) {
        case ComplianceOperator.GREATER_THAN:
          result.result = actualValue > condition.value;
          break;
        case ComplianceOperator.GREATER_THAN_OR_EQUAL:
          result.result = actualValue >= condition.value;
          break;
        case ComplianceOperator.LESS_THAN:
          result.result = actualValue < condition.value;
          break;
        case ComplianceOperator.LESS_THAN_OR_EQUAL:
          result.result = actualValue <= condition.value;
          break;
        case ComplianceOperator.EQUALS:
          result.result = actualValue === condition.value;
          break;
        case ComplianceOperator.NOT_EQUALS:
          result.result = actualValue !== condition.value;
          break;
        case ComplianceOperator.CONTAINS:
          result.result = String(actualValue).includes(String(condition.value));
          break;
        case ComplianceOperator.IN:
          result.result = Array.isArray(condition.value) && condition.value.includes(actualValue);
          break;
        default:
          result.result = false;
      }

      return result;

    } catch (error) {
      logger.error(`Error evaluating condition ${condition.id}:`, error);
      result.result = false;
      return result;
    }
  }

  /**
   * Check caps and thresholds
   */
  private async checkCapsAndThresholds(
    transaction: IncentiveTransaction,
    result: ComplianceEvaluationResult
  ): Promise<void> {
    // Get all applicable caps and thresholds
    for (const rule of this.complianceRules.values()) {
      if (!rule.active) continue;

      // Check caps
      for (const cap of rule.caps) {
        const violation = await this.checkCapViolation(cap, transaction);
        if (violation) {
          result.capViolations.push(violation);
          result.violationsDetected++;
          
          if (cap.hardCap) {
            result.blockedTransaction = true;
          }
        }
      }

      // Check thresholds
      for (const threshold of rule.thresholds) {
        const violation = await this.checkThresholdViolation(threshold, transaction);
        if (violation) {
          result.thresholdViolations.push(violation);
          result.violationsDetected++;
          
          // Execute threshold actions
          result.actionsTaken.push(...threshold.actions);
        }
      }
    }
  }

  /**
   * Check if a cap is violated
   */
  private async checkCapViolation(cap: any, transaction: IncentiveTransaction): Promise<CapViolation | null> {
    let currentAmount = 0;

    switch (cap.period) {
      case TimePeriod.MONTHLY:
        currentAmount = await this.getMonthlyTotal(transaction.recipientId, transaction.currency);
        break;
      case TimePeriod.YEARLY:
        currentAmount = await this.getYearlyTotal(transaction.recipientId, transaction.currency);
        break;
      case TimePeriod.DAILY:
        currentAmount = await this.getDailyTotal(transaction.recipientId, transaction.currency);
        break;
    }

    const projectedAmount = currentAmount + transaction.amount;

    if (projectedAmount > cap.amount) {
      return {
        capId: cap.id,
        capName: cap.capName,
        currentAmount,
        capAmount: cap.amount,
        violationAmount: projectedAmount - cap.amount,
        period: cap.period,
        scope: cap.scope
      };
    }

    return null;
  }

  /**
   * Check if a threshold is violated
   */
  private async checkThresholdViolation(threshold: any, transaction: IncentiveTransaction): Promise<ThresholdViolation | null> {
    if (threshold.thresholdType === ThresholdType.SINGLE_TRANSACTION) {
      if (transaction.amount > threshold.amount) {
        return {
          thresholdId: threshold.id,
          thresholdName: threshold.thresholdName,
          currentAmount: transaction.amount,
          thresholdAmount: threshold.amount,
          violationAmount: transaction.amount - threshold.amount,
          period: threshold.period,
          scope: threshold.scope
        };
      }
    }

    return null;
  }

  /**
   * Process alerts for compliance violations
   */
  private async processAlerts(
    result: ComplianceEvaluationResult,
    transaction: IncentiveTransaction
  ): Promise<void> {
    if (result.violationsDetected === 0 && result.warningsGenerated === 0) {
      return;
    }

    const alerts: ComplianceAlert[] = [];

    // Create alerts for violations
    if (result.violationsDetected > 0) {
      const alert: ComplianceAlert = {
        id: `ALERT_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        alertType: AlertType.VIOLATION_DETECTED,
        severity: result.blockedTransaction ? AlertSeverity.CRITICAL : AlertSeverity.ERROR,
        title: 'Compliance Violation Detected',
        message: `Transaction ${transaction.id} violated ${result.violationsDetected} compliance rule(s)`,
        transactionId: transaction.id,
        userId: result.userId,
        recipients: [],
        channels: [AlertChannel.EMAIL, AlertChannel.DASHBOARD],
        sentTimestamp: new Date(),
        acknowledged: false
      };
      alerts.push(alert);
    }

    // Create alerts for cap violations
    for (const capViolation of result.capViolations) {
      const alert: ComplianceAlert = {
        id: `ALERT_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        alertType: AlertType.CAP_EXCEEDED,
        severity: AlertSeverity.CRITICAL,
        title: 'Incentive Cap Exceeded',
        message: `Cap "${capViolation.capName}" exceeded by ${capViolation.violationAmount}`,
        transactionId: transaction.id,
        userId: result.userId,
        recipients: [],
        channels: [AlertChannel.EMAIL, AlertChannel.SLACK],
        sentTimestamp: new Date(),
        acknowledged: false
      };
      alerts.push(alert);
    }

    // Send alerts
    for (const alert of alerts) {
      await this.alertingService.sendAlert(alert);
      result.alertsSent.push(alert);
    }
  }

  /**
   * Helper methods for calculating totals
   */
  private async getMonthlyTotal(recipientId: string, currency: string): Promise<number> {
    // In a real implementation, this would query the database
    // For now, return a mock value
    return Math.random() * 15000;
  }

  private async getYearlyTotal(recipientId: string, currency: string): Promise<number> {
    // In a real implementation, this would query the database
    return Math.random() * 100000;
  }

  private async getDailyTotal(recipientId: string, currency: string): Promise<number> {
    // In a real implementation, this would query the database
    return Math.random() * 5000;
  }

  /**
   * Add a new compliance rule
   */
  async addComplianceRule(rule: ComplianceRule): Promise<void> {
    this.complianceRules.set(rule.id, rule);
    logger.info(`Added compliance rule: ${rule.ruleName}`);
  }

  /**
   * Update an existing compliance rule
   */
  async updateComplianceRule(ruleId: string, updates: Partial<ComplianceRule>): Promise<void> {
    const existingRule = this.complianceRules.get(ruleId);
    if (!existingRule) {
      throw new Error(`Compliance rule ${ruleId} not found`);
    }

    const updatedRule = { ...existingRule, ...updates, updatedAt: new Date() };
    this.complianceRules.set(ruleId, updatedRule);
    logger.info(`Updated compliance rule: ${ruleId}`);
  }

  /**
   * Get all compliance rules
   */
  async getAllComplianceRules(): Promise<ComplianceRule[]> {
    return Array.from(this.complianceRules.values());
  }

  /**
   * Get a specific compliance rule
   */
  async getComplianceRule(ruleId: string): Promise<ComplianceRule | undefined> {
    return this.complianceRules.get(ruleId);
  }

  /**
   * Delete a compliance rule
   */
  async deleteComplianceRule(ruleId: string): Promise<void> {
    const deleted = this.complianceRules.delete(ruleId);
    if (!deleted) {
      throw new Error(`Compliance rule ${ruleId} not found`);
    }
    logger.info(`Deleted compliance rule: ${ruleId}`);
  }
}

/**
 * Alerting Service for sending compliance alerts
 */
class AlertingService {
  async sendAlert(alert: ComplianceAlert): Promise<void> {
    logger.warn(`COMPLIANCE ALERT: ${alert.title} - ${alert.message}`);
    
    // In a real implementation, this would send alerts via various channels
    for (const channel of alert.channels) {
      switch (channel) {
        case AlertChannel.EMAIL:
          await this.sendEmailAlert(alert);
          break;
        case AlertChannel.SLACK:
          await this.sendSlackAlert(alert);
          break;
        case AlertChannel.DASHBOARD:
          await this.updateDashboard(alert);
          break;
        default:
          logger.info(`Alert sent via ${channel}`);
      }
    }
  }

  private async sendEmailAlert(alert: ComplianceAlert): Promise<void> {
    // Mock email sending
    logger.info(`Email alert sent: ${alert.title}`);
  }

  private async sendSlackAlert(alert: ComplianceAlert): Promise<void> {
    // Mock Slack notification
    logger.info(`Slack alert sent: ${alert.title}`);
  }

  private async updateDashboard(alert: ComplianceAlert): Promise<void> {
    // Mock dashboard update
    logger.info(`Dashboard updated with alert: ${alert.title}`);
  }
}

/**
 * Audit Service for logging compliance activities
 */
class AuditService {
  async logComplianceEvaluation(result: ComplianceEvaluationResult): Promise<void> {
    logger.info(`COMPLIANCE AUDIT: Evaluation ${result.evaluationId} completed`, {
      transactionId: result.transactionId,
      userId: result.userId,
      result: result.overallResult,
      violations: result.violationsDetected,
      warnings: result.warningsGenerated,
      blocked: result.blockedTransaction
    });
  }
}
