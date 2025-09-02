import { 
  IncentiveTrigger, 
  IncentiveScheme, 
  TriggerStatus,
  RiskFlag,
  IncentiveCalculationLog,
  CalculationStep,
  CalculationAdjustment,
  ValidationResult
} from '@apent/shared';
import { logger } from '@apent/common';
import { IncentiveSchemeService } from './IncentiveSchemeService';
import { RiskScoringService } from './RiskScoringService';

export interface OrderDetails {
  orderId: string;
  employeeId: string;
  orderValue: number;
  orderDate: Date;
  currency: string;
  customerId: string;
  productCategories: string[];
  customerType: string;
  geolocation?: {
    latitude: number;
    longitude: number;
    address: string;
  };
  metadata?: Record<string, any>;
}

export interface TriggerEvaluationResult {
  trigger: IncentiveTrigger;
  calculationLog: IncentiveCalculationLog;
  isEligible: boolean;
  riskFlags: RiskFlag[];
  recommendedAction: 'approve' | 'review' | 'reject';
}

export class TriggerEvaluationService {
  private readonly logger = logger.child({ service: 'trigger-evaluation' });
  private readonly schemeService: IncentiveSchemeService;
  private readonly riskService: RiskScoringService;

  constructor() {
    this.schemeService = new IncentiveSchemeService();
    this.riskService = new RiskScoringService();
  }

  /**
   * Evaluate all active schemes for a given order
   */
  async evaluateOrderForIncentives(orderDetails: OrderDetails): Promise<TriggerEvaluationResult[]> {
    try {
      this.logger.info('Evaluating order for incentives', { 
        orderId: orderDetails.orderId,
        employeeId: orderDetails.employeeId,
        orderValue: orderDetails.orderValue
      });

      // Get all active schemes
      const activeSchemes = await this.getActiveSchemes();
      
      const results: TriggerEvaluationResult[] = [];

      for (const scheme of activeSchemes) {
        try {
          const result = await this.evaluateOrderForScheme(orderDetails, scheme);
          if (result) {
            results.push(result);
          }
        } catch (error: any) {
          this.logger.error('Failed to evaluate scheme for order', {
            error: error.message,
            orderId: orderDetails.orderId,
            schemeId: scheme.id
          });
        }
      }

      this.logger.info('Order evaluation completed', {
        orderId: orderDetails.orderId,
        triggersGenerated: results.length
      });

      return results;
    } catch (error: any) {
      this.logger.error('Failed to evaluate order for incentives', {
        error: error.message,
        orderId: orderDetails.orderId
      });
      throw error;
    }
  }

  /**
   * Evaluate an order against a specific scheme
   */
  async evaluateOrderForScheme(orderDetails: OrderDetails, scheme: IncentiveScheme): Promise<TriggerEvaluationResult | null> {
    try {
      this.logger.debug('Evaluating order for scheme', {
        orderId: orderDetails.orderId,
        schemeId: scheme.id,
        schemeName: scheme.name
      });

      // Check if employee is eligible for this scheme
      const eligibility = await this.schemeService.checkEligibility(scheme.id, orderDetails.employeeId);
      if (!eligibility.isEligible) {
        this.logger.debug('Employee not eligible for scheme', {
          orderId: orderDetails.orderId,
          schemeId: scheme.id,
          reasons: eligibility.reasons
        });
        return null;
      }

      // Check if order meets scheme criteria
      const criteriaResult = await this.evaluateCriteria(orderDetails, scheme);
      if (!criteriaResult.qualifies) {
        this.logger.debug('Order does not meet scheme criteria', {
          orderId: orderDetails.orderId,
          schemeId: scheme.id,
          failedCriteria: criteriaResult.failedCriteria
        });
        return null;
      }

      // Calculate incentive amount
      const calculationResult = await this.calculateIncentiveAmount(
        orderDetails,
        scheme,
        criteriaResult.qualifyingAmount
      );

      // Generate trigger
      const trigger = await this.createTrigger(orderDetails, scheme, calculationResult);

      // Perform risk assessment
      const riskAssessment = await this.riskService.assessTriggerRisk(trigger, orderDetails);

      // Update trigger with risk information
      trigger.riskScore = riskAssessment.overallRiskScore;
      trigger.riskFlags = riskAssessment.riskFlags;
      trigger.approvalRequired = this.determineApprovalRequired(scheme, trigger);

      // Determine recommended action
      const recommendedAction = this.determineRecommendedAction(trigger, riskAssessment);

      const result: TriggerEvaluationResult = {
        trigger,
        calculationLog: calculationResult.log,
        isEligible: true,
        riskFlags: riskAssessment.riskFlags,
        recommendedAction
      };

      this.logger.info('Trigger generated for order', {
        orderId: orderDetails.orderId,
        schemeId: scheme.id,
        triggerAmount: trigger.calculatedAmount,
        riskScore: trigger.riskScore,
        approvalRequired: trigger.approvalRequired
      });

      return result;
    } catch (error: any) {
      this.logger.error('Failed to evaluate order for scheme', {
        error: error.message,
        orderId: orderDetails.orderId,
        schemeId: scheme.id
      });
      throw error;
    }
  }

  /**
   * Recalculate an existing trigger (for updates or corrections)
   */
  async recalculateTrigger(triggerId: string): Promise<TriggerEvaluationResult> {
    try {
      this.logger.info('Recalculating trigger', { triggerId });

      // Get existing trigger
      const trigger = await this.getTrigger(triggerId);
      if (!trigger) {
        throw new Error(`Trigger with ID ${triggerId} not found`);
      }

      // Get scheme
      const scheme = await this.schemeService.getScheme(trigger.schemeId);
      if (!scheme) {
        throw new Error(`Scheme with ID ${trigger.schemeId} not found`);
      }

      // Reconstruct order details from trigger
      const orderDetails: OrderDetails = {
        orderId: trigger.orderId,
        employeeId: trigger.employeeId,
        orderValue: trigger.orderValue,
        orderDate: trigger.orderDate,
        currency: trigger.currency,
        customerId: trigger.metadata?.customerId || 'unknown',
        productCategories: trigger.metadata?.productCategories || [],
        customerType: trigger.metadata?.customerType || 'individual',
        geolocation: trigger.metadata?.geolocation,
        metadata: trigger.metadata
      };

      // Re-evaluate
      const result = await this.evaluateOrderForScheme(orderDetails, scheme);
      if (!result) {
        throw new Error('Order no longer qualifies for scheme');
      }

      // Update status
      result.trigger.status = TriggerStatus.VALIDATED;
      result.trigger.updatedAt = new Date();

      this.logger.info('Trigger recalculated successfully', {
        triggerId,
        newAmount: result.trigger.calculatedAmount,
        oldAmount: trigger.calculatedAmount
      });

      return result;
    } catch (error: any) {
      this.logger.error('Failed to recalculate trigger', {
        error: error.message,
        triggerId
      });
      throw error;
    }
  }

  /**
   * Process a batch of orders for incentive evaluation
   */
  async processBatchOrders(orders: OrderDetails[]): Promise<{
    totalOrders: number;
    processedOrders: number;
    triggersGenerated: number;
    errors: { orderId: string; error: string }[];
  }> {
    try {
      this.logger.info('Processing batch orders for incentives', { orderCount: orders.length });

      let processedOrders = 0;
      let triggersGenerated = 0;
      const errors: { orderId: string; error: string }[] = [];

      for (const order of orders) {
        try {
          const results = await this.evaluateOrderForIncentives(order);
          processedOrders++;
          triggersGenerated += results.length;
        } catch (error: any) {
          errors.push({
            orderId: order.orderId,
            error: error.message
          });
        }
      }

      const summary = {
        totalOrders: orders.length,
        processedOrders,
        triggersGenerated,
        errors
      };

      this.logger.info('Batch processing completed', summary);

      return summary;
    } catch (error: any) {
      this.logger.error('Failed to process batch orders', { error: error.message });
      throw error;
    }
  }

  // Private helper methods

  private async getActiveSchemes(): Promise<IncentiveScheme[]> {
    // In a real implementation, this would query active schemes from database
    const mockScheme = await this.schemeService.getScheme('mock-scheme-1');
    return mockScheme ? [mockScheme] : [];
  }

  private async evaluateCriteria(orderDetails: OrderDetails, scheme: IncentiveScheme): Promise<{
    qualifies: boolean;
    qualifyingAmount: number;
    failedCriteria: string[];
  }> {
    const failedCriteria: string[] = [];
    let qualifyingAmount = orderDetails.orderValue;

    for (const criteria of scheme.criteria) {
      const passes = this.evaluateSingleCriteria(orderDetails, criteria);
      if (!passes) {
        failedCriteria.push(criteria.description || `Criteria ${criteria.id} failed`);
      }
    }

    return {
      qualifies: failedCriteria.length === 0,
      qualifyingAmount,
      failedCriteria
    };
  }

  private evaluateSingleCriteria(orderDetails: OrderDetails, criteria: any): boolean {
    switch (criteria.type) {
      case 'order_value':
        return this.evaluateValueCriteria(orderDetails.orderValue, criteria);
      case 'order_count':
        return true; // Would need order count data
      case 'product_category':
        return this.evaluateCategoryCriteria(orderDetails.productCategories, criteria);
      case 'customer_type':
        return this.evaluateCustomerTypeCriteria(orderDetails.customerType, criteria);
      default:
        return true;
    }
  }

  private evaluateValueCriteria(orderValue: number, criteria: any): boolean {
    switch (criteria.operator) {
      case 'greater_than':
        return orderValue > criteria.value;
      case 'less_than':
        return orderValue < criteria.value;
      case 'equals':
        return orderValue === criteria.value;
      case 'between':
        return orderValue >= criteria.value[0] && orderValue <= criteria.value[1];
      default:
        return false;
    }
  }

  private evaluateCategoryCriteria(categories: string[], criteria: any): boolean {
    switch (criteria.operator) {
      case 'in':
        return criteria.value.some((cat: string) => categories.includes(cat));
      case 'not_in':
        return !criteria.value.some((cat: string) => categories.includes(cat));
      default:
        return false;
    }
  }

  private evaluateCustomerTypeCriteria(customerType: string, criteria: any): boolean {
    switch (criteria.operator) {
      case 'equals':
        return customerType === criteria.value;
      case 'in':
        return criteria.value.includes(customerType);
      default:
        return false;
    }
  }

  private async calculateIncentiveAmount(
    orderDetails: OrderDetails,
    scheme: IncentiveScheme,
    qualifyingAmount: number
  ): Promise<{
    finalAmount: number;
    log: IncentiveCalculationLog;
  }> {
    const steps: CalculationStep[] = [];
    const adjustments: CalculationAdjustment[] = [];
    const validationResults: ValidationResult[] = [];

    let calculatedAmount = 0;
    let baseAmount = qualifyingAmount;

    // Apply calculation rules
    for (let i = 0; i < scheme.calculations.length; i++) {
      const calc = scheme.calculations[i];
      const stepResult = this.applyCalculationRule(baseAmount, calc, i + 1);
      
      calculatedAmount += stepResult.amount;
      steps.push(stepResult.step);

      if (stepResult.validation) {
        validationResults.push(stepResult.validation);
      }
    }

    // Apply limits and adjustments
    const limitResult = this.applyLimits(calculatedAmount, scheme);
    const finalAmount = limitResult.finalAmount;
    adjustments.push(...limitResult.limitAdjustments);

    // Generate calculation log
    const log: IncentiveCalculationLog = {
      id: this.generateId(),
      triggerId: '', // Will be set when trigger is created
      schemeId: scheme.id,
      employeeId: orderDetails.employeeId,
      calculationDate: new Date(),
      baseAmount,
      qualifyingAmount,
      calculationType: scheme.calculations.map(c => c.calculationType).join(', '),
      calculationDetails: steps,
      finalAmount,
      currency: scheme.currency,
      adjustments,
      validationResults,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: 'system',
      updatedBy: 'system'
    };

    return { finalAmount, log };
  }

  private applyCalculationRule(baseAmount: number, calc: any, stepNumber: number): {
    amount: number;
    step: CalculationStep;
    validation?: ValidationResult;
  } {
    let amount = 0;
    let description = '';
    let formula = '';

    switch (calc.calculationType) {
      case 'percentage':
        amount = (baseAmount * calc.value) / 100;
        description = `Apply ${calc.value}% of base amount`;
        formula = `${baseAmount} × ${calc.value}% = ${amount}`;
        break;
      
      case 'fixed_amount':
        amount = calc.value;
        description = `Apply fixed amount`;
        formula = `Fixed amount = ${amount}`;
        break;
      
      case 'tiered':
        const tierResult = this.calculateTieredAmount(baseAmount, calc.tiers);
        amount = tierResult.amount;
        description = `Apply tiered calculation`;
        formula = tierResult.formula;
        break;
      
      default:
        amount = 0;
        description = `Unknown calculation type: ${calc.calculationType}`;
        formula = 'N/A';
    }

    // Apply min/max limits for this calculation
    if (calc.minAmount && amount < calc.minAmount) {
      amount = calc.minAmount;
      description += ` (adjusted to minimum: ${calc.minAmount})`;
    }
    
    if (calc.maxAmount && amount > calc.maxAmount) {
      amount = calc.maxAmount;
      description += ` (adjusted to maximum: ${calc.maxAmount})`;
    }

    const step: CalculationStep = {
      step: stepNumber,
      description,
      formula,
      input: { baseAmount, calculation: calc },
      output: amount,
      explanation: `Step ${stepNumber}: ${description}`
    };

    return { amount, step };
  }

  private calculateTieredAmount(amount: number, tiers: any[]): { amount: number; formula: string } {
    let totalAmount = 0;
    let formula = '';

    for (const tier of tiers) {
      const tierAmount = Math.min(amount, tier.to || amount) - tier.from;
      if (tierAmount > 0) {
        const tierIncentive = tier.type === 'percentage' 
          ? (tierAmount * tier.rate) / 100
          : tier.rate;
        totalAmount += tierIncentive;
        formula += `Tier ${tier.from}-${tier.to || '∞'}: ${tierAmount} × ${tier.rate}${tier.type === 'percentage' ? '%' : ''} = ${tierIncentive}; `;
      }
    }

    return { amount: totalAmount, formula };
  }

  private applyLimits(amount: number, scheme: IncentiveScheme): {
    finalAmount: number;
    limitAdjustments: CalculationAdjustment[];
  } {
    const limitAdjustments: CalculationAdjustment[] = [];
    let finalAmount = amount;

    // Apply transaction limit
    if (scheme.limits.maxPerTransaction && finalAmount > scheme.limits.maxPerTransaction) {
      limitAdjustments.push({
        type: 'limit_applied',
        amount: scheme.limits.maxPerTransaction - finalAmount,
        reason: `Transaction limit applied: ${scheme.limits.maxPerTransaction}`
      });
      finalAmount = scheme.limits.maxPerTransaction;
    }

    // Apply rounding
    finalAmount = Math.round(finalAmount * 100) / 100; // Round to 2 decimal places

    return { finalAmount, limitAdjustments };
  }

  private async createTrigger(
    orderDetails: OrderDetails,
    scheme: IncentiveScheme,
    calculationResult: { finalAmount: number; log: IncentiveCalculationLog }
  ): Promise<IncentiveTrigger> {
    const triggerNumber = await this.generateTriggerNumber();
    
    const trigger: IncentiveTrigger = {
      id: this.generateId(),
      triggerNumber,
      schemeId: scheme.id,
      scheme,
      employeeId: orderDetails.employeeId,
      orderId: orderDetails.orderId,
      orderValue: orderDetails.orderValue,
      orderDate: orderDetails.orderDate,
      triggeredAt: new Date(),
      status: TriggerStatus.IDENTIFIED,
      calculatedAmount: calculationResult.finalAmount,
      currency: scheme.currency,
      eligibilityPassed: true,
      riskScore: 0, // Will be updated by risk service
      riskFlags: [],
      approvalRequired: false, // Will be determined later
      metadata: {
        customerId: orderDetails.customerId,
        productCategories: orderDetails.productCategories,
        customerType: orderDetails.customerType,
        geolocation: orderDetails.geolocation,
        ...orderDetails.metadata
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: 'system',
      updatedBy: 'system'
    };

    // Update calculation log with trigger ID
    calculationResult.log.triggerId = trigger.id;

    return trigger;
  }

  private determineApprovalRequired(scheme: IncentiveScheme, trigger: IncentiveTrigger): boolean {
    // Check approval rules
    for (const rule of scheme.approvalRules) {
      if (rule.triggerCondition === 'always') {
        return true;
      }
      
      if (rule.triggerCondition === 'amount_threshold' && 
          rule.threshold && 
          trigger.calculatedAmount >= rule.threshold) {
        return true;
      }
      
      if (rule.triggerCondition === 'risk_score' && 
          rule.threshold && 
          trigger.riskScore >= rule.threshold) {
        return true;
      }
    }

    return false;
  }

  private determineRecommendedAction(
    trigger: IncentiveTrigger,
    riskAssessment: any
  ): 'approve' | 'review' | 'reject' {
    // High risk triggers should be reviewed or rejected
    if (trigger.riskScore >= 80) {
      return 'reject';
    }
    
    if (trigger.riskScore >= 50 || trigger.riskFlags.some(f => f.severity === 'high' || f.severity === 'critical')) {
      return 'review';
    }
    
    // Low risk triggers can be auto-approved if no approval required
    if (!trigger.approvalRequired && trigger.riskScore < 30) {
      return 'approve';
    }
    
    return 'review';
  }

  private async generateTriggerNumber(): Promise<string> {
    const now = new Date();
    const timestamp = now.getFullYear().toString() + 
                     (now.getMonth() + 1).toString().padStart(2, '0') + 
                     now.getDate().toString().padStart(2, '0');
    const sequence = Math.floor(Math.random() * 99999) + 1;
    return `TRG-${timestamp}-${sequence.toString().padStart(5, '0')}`;
  }

  private async getTrigger(triggerId: string): Promise<IncentiveTrigger | null> {
    // Mock implementation - would query database
    return null;
  }

  private generateId(): string {
    return 'trigger_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }
}
