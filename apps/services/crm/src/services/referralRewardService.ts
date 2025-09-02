import { v4 as uuidv4 } from 'uuid';

// Logger utility
const createLogger = (service: string) => ({
  info: (message: string, meta?: any) => console.log(`[${service}] INFO:`, message, meta || ''),
  error: (message: string, meta?: any) => console.error(`[${service}] ERROR:`, message, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[${service}] WARN:`, message, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[${service}] DEBUG:`, message, meta || '')
});

const logger = createLogger('ReferralRewardService');

// Enums and Types
export enum ReferralStatus {
  PENDING = 'pending',
  VALIDATED = 'validated',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  PAID = 'paid',
  CLAWED_BACK = 'clawed_back',
  EXPIRED = 'expired'
}

export enum OrderValidationStatus {
  PENDING = 'pending',
  VALID = 'valid',
  INVALID = 'invalid',
  BULK_QUALIFIED = 'bulk_qualified',
  BULK_DISQUALIFIED = 'bulk_disqualified'
}

export enum ApprovalStatus {
  PENDING = 'pending',
  LEVEL_1_APPROVED = 'level_1_approved',
  LEVEL_2_APPROVED = 'level_2_approved',
  FINAL_APPROVED = 'final_approved',
  REJECTED = 'rejected',
  ESCALATED = 'escalated'
}

export enum PayoutStatus {
  PENDING = 'pending',
  CALCULATED = 'calculated',
  APPROVED = 'approved',
  PROCESSED = 'processed',
  PAID = 'paid',
  FAILED = 'failed',
  CLAWED_BACK = 'clawed_back'
}

export enum ConflictType {
  FAMILY_RELATIONSHIP = 'family_relationship',
  BUSINESS_PARTNERSHIP = 'business_partnership',
  FINANCIAL_INTEREST = 'financial_interest',
  COMPETITIVE_CONFLICT = 'competitive_conflict',
  EMPLOYEE_REFERRAL = 'employee_referral',
  VENDOR_RELATIONSHIP = 'vendor_relationship'
}

export enum ClawbackReason {
  ORDER_CANCELLED = 'order_cancelled',
  ORDER_RETURNED = 'order_returned',
  PAYMENT_FAILED = 'payment_failed',
  FRAUD_DETECTED = 'fraud_detected',
  POLICY_VIOLATION = 'policy_violation',
  CONFLICT_DISCOVERED = 'conflict_discovered',
  DUPLICATE_REFERRAL = 'duplicate_referral'
}

// Interfaces
export interface ReferralIntake {
  referralId: string;
  referrerCustomerId: string;
  referrerName: string;
  referrerEmail: string;
  referredCustomerId?: string;
  referredName: string;
  referredEmail: string;
  referredCompany?: string;
  expectedOrderValue?: number;
  referralSource: string;
  referralDate: Date;
  notes?: string;
  conflictDeclarations: ConflictDeclaration[];
  metadata: Record<string, any>;
}

export interface ConflictDeclaration {
  conflictId: string;
  conflictType: ConflictType;
  description: string;
  declaredAt: Date;
  declaredBy: string;
  verified: boolean;
  verifiedBy?: string;
  verifiedAt?: Date;
  riskLevel: 'low' | 'medium' | 'high';
  approvalRequired: boolean;
}

export interface BulkOrderValidation {
  validationId: string;
  referralId: string;
  orderId: string;
  customerId: string;
  orderValue: number;
  orderItems: OrderItem[];
  orderDate: Date;
  bulkCriteria: BulkCriteria;
  validationStatus: OrderValidationStatus;
  validationNotes: string[];
  validatedBy?: string;
  validatedAt?: Date;
  qualificationScore: number;
}

export interface OrderItem {
  itemId: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  category: string;
  isBulkEligible: boolean;
}

export interface BulkCriteria {
  minimumOrderValue: number;
  minimumQuantity: number;
  eligibleCategories: string[];
  excludedProducts: string[];
  bulkDiscountThreshold: number;
  timeWindowDays: number;
}

export interface IncentiveTrigger {
  triggerId: string;
  referralId: string;
  triggerType: 'referral_validated' | 'order_confirmed' | 'payment_received' | 'bulk_qualified';
  triggerData: Record<string, any>;
  createdAt: Date;
  processedAt?: Date;
  incentiveRules: IncentiveRule[];
  calculatedReward: RewardCalculation;
}

export interface IncentiveRule {
  ruleId: string;
  ruleName: string;
  ruleType: 'percentage' | 'fixed_amount' | 'tiered' | 'progressive';
  baseAmount?: number;
  percentage?: number;
  tiers?: RewardTier[];
  conditions: RuleCondition[];
  maxPayout?: number;
  effectiveFrom: Date;
  effectiveTo?: Date;
}

export interface RewardTier {
  tierLevel: number;
  minimumValue: number;
  maximumValue?: number;
  rewardAmount?: number;
  rewardPercentage?: number;
  description: string;
}

export interface RuleCondition {
  field: string;
  operator: 'equals' | 'greater_than' | 'less_than' | 'contains' | 'in';
  value: any;
  description: string;
}

export interface RewardCalculation {
  calculationId: string;
  referralId: string;
  baseOrderValue: number;
  eligibleOrderValue: number;
  appliedRules: AppliedRule[];
  grossReward: number;
  deductions: Deduction[];
  netReward: number;
  taxableAmount: number;
  calculatedAt: Date;
  calculatedBy: string;
  confidence: number;
}

export interface AppliedRule {
  ruleId: string;
  ruleName: string;
  appliedValue: number;
  rewardAmount: number;
  calculation: string;
}

export interface Deduction {
  deductionType: 'tax' | 'fee' | 'adjustment' | 'penalty';
  description: string;
  amount: number;
  percentage?: number;
}

export interface ApprovalWorkflow {
  workflowId: string;
  referralId: string;
  currentLevel: number;
  maxLevel: number;
  approvalStatus: ApprovalStatus;
  approvalSteps: ApprovalStep[];
  escalationRules: EscalationRule[];
  createdAt: Date;
  completedAt?: Date;
  autoApprovalEligible: boolean;
}

export interface ApprovalStep {
  stepId: string;
  level: number;
  approverRole: string;
  approverUserId?: string;
  approverName?: string;
  status: 'pending' | 'approved' | 'rejected' | 'skipped';
  decision?: string;
  comments?: string;
  approvedAt?: Date;
  deadline: Date;
  notificationsSent: number;
}

export interface EscalationRule {
  ruleId: string;
  condition: string;
  escalateTo: string;
  timeoutHours: number;
  description: string;
}

export interface PayoutComputation {
  payoutId: string;
  referralId: string;
  payoutAmount: number;
  payoutCurrency: string;
  payoutMethod: 'bank_transfer' | 'check' | 'credit' | 'gift_card';
  payoutStatus: PayoutStatus;
  payoutDetails: PayoutDetails;
  taxInformation: TaxInformation;
  scheduledDate?: Date;
  processedDate?: Date;
  confirmationNumber?: string;
  failureReason?: string;
}

export interface PayoutDetails {
  beneficiaryName: string;
  beneficiaryEmail: string;
  paymentMethodId?: string;
  bankAccount?: BankAccountDetails;
  address: AddressDetails;
  taxId?: string;
}

export interface BankAccountDetails {
  accountNumber: string;
  routingNumber: string;
  bankName: string;
  accountType: 'checking' | 'savings';
}

export interface AddressDetails {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface TaxInformation {
  taxable: boolean;
  taxRate?: number;
  taxAmount?: number;
  taxYear: number;
  form1099Required: boolean;
  taxId?: string;
}

export interface ClawbackManagement {
  clawbackId: string;
  referralId: string;
  payoutId: string;
  clawbackReason: ClawbackReason;
  clawbackAmount: number;
  originalPayoutAmount: number;
  clawbackStatus: 'initiated' | 'processing' | 'completed' | 'failed' | 'disputed';
  initiatedBy: string;
  initiatedAt: Date;
  completedAt?: Date;
  disputeReason?: string;
  resolution?: string;
  recoveryMethod: 'deduction' | 'reversal' | 'collection' | 'writeoff';
}

export interface ReferralAnalytics {
  totalReferrals: number;
  activeReferrals: number;
  completedReferrals: number;
  totalRewardsEarned: number;
  totalRewardsPaid: number;
  averageOrderValue: number;
  conversionRate: number;
  topReferrers: TopReferrer[];
  rewardDistribution: RewardDistribution[];
  conflictAnalytics: ConflictAnalytics;
  clawbackAnalytics: ClawbackAnalytics;
}

export interface TopReferrer {
  customerId: string;
  customerName: string;
  totalReferrals: number;
  successfulReferrals: number;
  totalRewardsEarned: number;
  averageOrderValue: number;
}

export interface RewardDistribution {
  rewardRange: string;
  count: number;
  totalAmount: number;
  percentage: number;
}

export interface ConflictAnalytics {
  totalConflicts: number;
  conflictsByType: Record<ConflictType, number>;
  approvedWithConflicts: number;
  rejectedDueToConflicts: number;
}

export interface ClawbackAnalytics {
  totalClawbacks: number;
  totalClawbackAmount: number;
  clawbacksByReason: Record<ClawbackReason, number>;
  averageClawbackAmount: number;
  clawbackRate: number;
}

// Main Service Class
export class ReferralRewardService {
  private static instance: ReferralRewardService;
  private referrals: Map<string, ReferralIntake> = new Map();
  private validations: Map<string, BulkOrderValidation> = new Map();
  private triggers: Map<string, IncentiveTrigger> = new Map();
  private workflows: Map<string, ApprovalWorkflow> = new Map();
  private payouts: Map<string, PayoutComputation> = new Map();
  private clawbacks: Map<string, ClawbackManagement> = new Map();
  private incentiveRules: IncentiveRule[] = [];
  private bulkCriteria: BulkCriteria = {
    minimumOrderValue: 0,
    minimumQuantity: 0,
    eligibleCategories: [],
    excludedProducts: [],
    bulkDiscountThreshold: 0,
    timeWindowDays: 0
  };

  private constructor() {
    this.initializeDefaultRules();
    this.initializeBulkCriteria();
    logger.info('ReferralRewardService initialized');
  }

  public static getInstance(): ReferralRewardService {
    if (!ReferralRewardService.instance) {
      ReferralRewardService.instance = new ReferralRewardService();
    }
    return ReferralRewardService.instance;
  }

  private initializeDefaultRules(): void {
    this.incentiveRules = [
      {
        ruleId: 'standard-referral',
        ruleName: 'Standard Referral Reward',
        ruleType: 'percentage',
        percentage: 5,
        maxPayout: 10000,
        conditions: [
          { field: 'orderValue', operator: 'greater_than', value: 1000, description: 'Minimum order value' }
        ],
        effectiveFrom: new Date('2025-01-01'),
        effectiveTo: new Date('2025-12-31')
      },
      {
        ruleId: 'bulk-referral',
        ruleName: 'Bulk Order Referral Reward',
        ruleType: 'tiered',
        tiers: [
          { tierLevel: 1, minimumValue: 10000, maximumValue: 25000, rewardPercentage: 7, description: 'Tier 1 Bulk' },
          { tierLevel: 2, minimumValue: 25001, maximumValue: 50000, rewardPercentage: 8, description: 'Tier 2 Bulk' },
          { tierLevel: 3, minimumValue: 50001, rewardPercentage: 10, description: 'Tier 3 Bulk' }
        ],
        conditions: [
          { field: 'isBulkOrder', operator: 'equals', value: true, description: 'Must be bulk order' }
        ],
        effectiveFrom: new Date('2025-01-01'),
        effectiveTo: new Date('2025-12-31')
      }
    ];
  }

  private initializeBulkCriteria(): void {
    this.bulkCriteria = {
      minimumOrderValue: 10000,
      minimumQuantity: 100,
      eligibleCategories: ['Electronics', 'Office Supplies', 'Industrial Equipment'],
      excludedProducts: ['PROMO-001', 'SAMPLE-002'],
      bulkDiscountThreshold: 15000,
      timeWindowDays: 30
    };
  }

  // 1. Referral Intake
  public async intakeReferral(referralData: Omit<ReferralIntake, 'referralId'>): Promise<ReferralIntake> {
    const referralId = uuidv4();
    
    // Validate conflict declarations
    const validatedConflicts = await this.validateConflictDeclarations(referralData.conflictDeclarations);
    
    const referral: ReferralIntake = {
      ...referralData,
      referralId,
      conflictDeclarations: validatedConflicts
    };

    this.referrals.set(referralId, referral);
    
    logger.info('Referral intake completed', { referralId, referrerCustomerId: referral.referrerCustomerId });
    
    return referral;
  }

  private async validateConflictDeclarations(declarations: ConflictDeclaration[]): Promise<ConflictDeclaration[]> {
    return declarations.map(declaration => {
      // Add risk assessment logic
      let riskLevel: 'low' | 'medium' | 'high' = 'low';
      let approvalRequired = false;

      switch (declaration.conflictType) {
        case ConflictType.FAMILY_RELATIONSHIP:
          riskLevel = 'medium';
          approvalRequired = true;
          break;
        case ConflictType.COMPETITIVE_CONFLICT:
        case ConflictType.FINANCIAL_INTEREST:
          riskLevel = 'high';
          approvalRequired = true;
          break;
        case ConflictType.EMPLOYEE_REFERRAL:
          riskLevel = 'low';
          approvalRequired = false;
          break;
        default:
          riskLevel = 'medium';
          approvalRequired = true;
      }

      return {
        ...declaration,
        conflictId: declaration.conflictId || uuidv4(),
        riskLevel,
        approvalRequired
      };
    });
  }

  // 2. Bulk Order Validation
  public async validateBulkOrder(orderData: {
    referralId: string;
    orderId: string;
    customerId: string;
    orderValue: number;
    orderItems: OrderItem[];
    orderDate: Date;
  }): Promise<BulkOrderValidation> {
    const validationId = uuidv4();
    const validationNotes: string[] = [];
    let qualificationScore = 0;
    let validationStatus = OrderValidationStatus.PENDING;

    // Check minimum order value
    if (orderData.orderValue >= this.bulkCriteria.minimumOrderValue) {
      qualificationScore += 25;
      validationNotes.push(`Order value ${orderData.orderValue} meets minimum threshold`);
    } else {
      validationNotes.push(`Order value ${orderData.orderValue} below minimum ${this.bulkCriteria.minimumOrderValue}`);
    }

    // Check quantity
    const totalQuantity = orderData.orderItems.reduce((sum, item) => sum + item.quantity, 0);
    if (totalQuantity >= this.bulkCriteria.minimumQuantity) {
      qualificationScore += 25;
      validationNotes.push(`Total quantity ${totalQuantity} meets minimum threshold`);
    } else {
      validationNotes.push(`Total quantity ${totalQuantity} below minimum ${this.bulkCriteria.minimumQuantity}`);
    }

    // Check eligible categories
    const eligibleItems = orderData.orderItems.filter(item => 
      this.bulkCriteria.eligibleCategories.includes(item.category) &&
      !this.bulkCriteria.excludedProducts.includes(item.productId)
    );
    
    if (eligibleItems.length > 0) {
      qualificationScore += 25;
      validationNotes.push(`${eligibleItems.length} items qualify for bulk pricing`);
    }

    // Check bulk discount threshold
    if (orderData.orderValue >= this.bulkCriteria.bulkDiscountThreshold) {
      qualificationScore += 25;
      validationNotes.push(`Order qualifies for bulk discount threshold`);
    }

    // Determine validation status
    if (qualificationScore >= 75) {
      validationStatus = OrderValidationStatus.BULK_QUALIFIED;
    } else if (qualificationScore >= 50) {
      validationStatus = OrderValidationStatus.VALID;
    } else {
      validationStatus = OrderValidationStatus.BULK_DISQUALIFIED;
    }

    const validation: BulkOrderValidation = {
      validationId,
      referralId: orderData.referralId,
      orderId: orderData.orderId,
      customerId: orderData.customerId,
      orderValue: orderData.orderValue,
      orderItems: orderData.orderItems,
      orderDate: orderData.orderDate,
      bulkCriteria: this.bulkCriteria,
      validationStatus,
      validationNotes,
      qualificationScore,
      validatedAt: new Date(),
      validatedBy: 'system'
    };

    this.validations.set(validationId, validation);
    
    logger.info('Bulk order validation completed', { 
      validationId, 
      referralId: orderData.referralId, 
      status: validationStatus,
      score: qualificationScore 
    });

    return validation;
  }

  // 3. Create Incentive Trigger
  public async createIncentiveTrigger(triggerData: {
    referralId: string;
    triggerType: 'referral_validated' | 'order_confirmed' | 'payment_received' | 'bulk_qualified';
    triggerData: Record<string, any>;
  }): Promise<IncentiveTrigger> {
    const triggerId = uuidv4();
    const referral = this.referrals.get(triggerData.referralId);
    
    if (!referral) {
      throw new Error(`Referral not found: ${triggerData.referralId}`);
    }

    // Calculate reward based on trigger type and data
    const calculatedReward = await this.calculateReward(triggerData.referralId, triggerData.triggerData);

    const trigger: IncentiveTrigger = {
      triggerId,
      referralId: triggerData.referralId,
      triggerType: triggerData.triggerType,
      triggerData: triggerData.triggerData,
      createdAt: new Date(),
      incentiveRules: this.incentiveRules,
      calculatedReward
    };

    this.triggers.set(triggerId, trigger);
    
    logger.info('Incentive trigger created', { 
      triggerId, 
      referralId: triggerData.referralId,
      rewardAmount: calculatedReward.netReward 
    });

    return trigger;
  }

  private async calculateReward(referralId: string, triggerData: Record<string, any>): Promise<RewardCalculation> {
    const calculationId = uuidv4();
    const orderValue = triggerData.orderValue || 0;
    const isBulkOrder = triggerData.isBulkOrder || false;
    
    let eligibleOrderValue = orderValue;
    const appliedRules: AppliedRule[] = [];
    let grossReward = 0;

    // Apply applicable rules
    for (const rule of this.incentiveRules) {
      if (this.evaluateRuleConditions(rule.conditions, { orderValue, isBulkOrder, ...triggerData })) {
        let rewardAmount = 0;

        switch (rule.ruleType) {
          case 'percentage':
            rewardAmount = (eligibleOrderValue * (rule.percentage || 0)) / 100;
            break;
          case 'fixed_amount':
            rewardAmount = rule.baseAmount || 0;
            break;
          case 'tiered':
            rewardAmount = this.calculateTieredReward(rule.tiers || [], eligibleOrderValue);
            break;
        }

        // Apply max payout limit
        if (rule.maxPayout && rewardAmount > rule.maxPayout) {
          rewardAmount = rule.maxPayout;
        }

        appliedRules.push({
          ruleId: rule.ruleId,
          ruleName: rule.ruleName,
          appliedValue: eligibleOrderValue,
          rewardAmount,
          calculation: `${rule.ruleType}: ${rule.percentage || rule.baseAmount}`
        });

        grossReward += rewardAmount;
      }
    }

    // Calculate deductions
    const deductions: Deduction[] = [
      {
        deductionType: 'tax',
        description: 'Federal tax withholding',
        amount: grossReward * 0.24,
        percentage: 24
      }
    ];

    const totalDeductions = deductions.reduce((sum, d) => sum + d.amount, 0);
    const netReward = grossReward - totalDeductions;

    return {
      calculationId,
      referralId,
      baseOrderValue: orderValue,
      eligibleOrderValue,
      appliedRules,
      grossReward,
      deductions,
      netReward,
      taxableAmount: grossReward,
      calculatedAt: new Date(),
      calculatedBy: 'system',
      confidence: 100
    };
  }

  private evaluateRuleConditions(conditions: RuleCondition[], data: Record<string, any>): boolean {
    return conditions.every(condition => {
      const fieldValue = data[condition.field];
      
      switch (condition.operator) {
        case 'equals':
          return fieldValue === condition.value;
        case 'greater_than':
          return fieldValue > condition.value;
        case 'less_than':
          return fieldValue < condition.value;
        case 'contains':
          return Array.isArray(fieldValue) && fieldValue.includes(condition.value);
        case 'in':
          return Array.isArray(condition.value) && condition.value.includes(fieldValue);
        default:
          return false;
      }
    });
  }

  private calculateTieredReward(tiers: RewardTier[], orderValue: number): number {
    for (const tier of tiers.sort((a, b) => b.minimumValue - a.minimumValue)) {
      if (orderValue >= tier.minimumValue && (!tier.maximumValue || orderValue <= tier.maximumValue)) {
        if (tier.rewardPercentage) {
          return (orderValue * tier.rewardPercentage) / 100;
        } else if (tier.rewardAmount) {
          return tier.rewardAmount;
        }
      }
    }
    return 0;
  }

  // 4. Route Through Approval
  public async routeForApproval(referralId: string): Promise<ApprovalWorkflow> {
    const workflowId = uuidv4();
    const referral = this.referrals.get(referralId);
    
    if (!referral) {
      throw new Error(`Referral not found: ${referralId}`);
    }

    // Determine approval levels based on conflicts and reward amount
    const hasHighRiskConflicts = referral.conflictDeclarations.some(c => c.riskLevel === 'high');
    const trigger = Array.from(this.triggers.values()).find(t => t.referralId === referralId);
    const rewardAmount = trigger?.calculatedReward.netReward || 0;

    let maxLevel = 1;
    let autoApprovalEligible = true;

    if (hasHighRiskConflicts || rewardAmount > 5000) {
      maxLevel = 2;
      autoApprovalEligible = false;
    }
    if (hasHighRiskConflicts && rewardAmount > 10000) {
      maxLevel = 3;
      autoApprovalEligible = false;
    }

    const approvalSteps: ApprovalStep[] = [];
    for (let level = 1; level <= maxLevel; level++) {
      approvalSteps.push({
        stepId: uuidv4(),
        level,
        approverRole: this.getApproverRole(level),
        status: 'pending',
        deadline: new Date(Date.now() + 24 * 60 * 60 * 1000 * level), // level * 24 hours
        notificationsSent: 0
      });
    }

    const workflow: ApprovalWorkflow = {
      workflowId,
      referralId,
      currentLevel: 1,
      maxLevel,
      approvalStatus: ApprovalStatus.PENDING,
      approvalSteps,
      escalationRules: [
        {
          ruleId: 'timeout-escalation',
          condition: 'deadline_exceeded',
          escalateTo: 'manager',
          timeoutHours: 48,
          description: 'Escalate if not approved within 48 hours'
        }
      ],
      createdAt: new Date(),
      autoApprovalEligible
    };

    this.workflows.set(workflowId, workflow);
    
    logger.info('Approval workflow created', { 
      workflowId, 
      referralId, 
      maxLevel, 
      autoApprovalEligible 
    });

    return workflow;
  }

  private getApproverRole(level: number): string {
    switch (level) {
      case 1: return 'sales_manager';
      case 2: return 'regional_director';
      case 3: return 'vp_sales';
      default: return 'sales_manager';
    }
  }

  public async processApproval(workflowId: string, level: number, decision: 'approved' | 'rejected', approverUserId: string, comments?: string): Promise<ApprovalWorkflow> {
    const workflow = this.workflows.get(workflowId);
    
    if (!workflow) {
      throw new Error(`Workflow not found: ${workflowId}`);
    }

    const step = workflow.approvalSteps.find(s => s.level === level);
    if (!step) {
      throw new Error(`Approval step not found for level: ${level}`);
    }

    step.status = decision;
    step.approverUserId = approverUserId;
    step.comments = comments;
    step.approvedAt = new Date();

    if (decision === 'approved') {
      if (level === workflow.maxLevel) {
        workflow.approvalStatus = ApprovalStatus.FINAL_APPROVED;
        workflow.completedAt = new Date();
      } else {
        workflow.currentLevel = level + 1;
        workflow.approvalStatus = level === 1 ? ApprovalStatus.LEVEL_1_APPROVED : ApprovalStatus.LEVEL_2_APPROVED;
      }
    } else {
      workflow.approvalStatus = ApprovalStatus.REJECTED;
      workflow.completedAt = new Date();
    }

    this.workflows.set(workflowId, workflow);
    
    logger.info('Approval processed', { 
      workflowId, 
      level, 
      decision, 
      finalStatus: workflow.approvalStatus 
    });

    return workflow;
  }

  // 5. Compute Payout
  public async computePayout(referralId: string, payoutDetails: PayoutDetails): Promise<PayoutComputation> {
    const payoutId = uuidv4();
    const trigger = Array.from(this.triggers.values()).find(t => t.referralId === referralId);
    
    if (!trigger) {
      throw new Error(`No incentive trigger found for referral: ${referralId}`);
    }

    const workflow = Array.from(this.workflows.values()).find(w => w.referralId === referralId);
    if (!workflow || workflow.approvalStatus !== ApprovalStatus.FINAL_APPROVED) {
      throw new Error(`Referral not approved for payout: ${referralId}`);
    }

    const rewardCalculation = trigger.calculatedReward;
    
    const payout: PayoutComputation = {
      payoutId,
      referralId,
      payoutAmount: rewardCalculation.netReward,
      payoutCurrency: 'INR',
      payoutMethod: 'bank_transfer',
      payoutStatus: PayoutStatus.CALCULATED,
      payoutDetails,
      taxInformation: {
        taxable: true,
        taxRate: 24,
        taxAmount: rewardCalculation.deductions.find(d => d.deductionType === 'tax')?.amount || 0,
        taxYear: new Date().getFullYear(),
        form1099Required: rewardCalculation.netReward >= 600,
        taxId: payoutDetails.taxId
      },
      scheduledDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
    };

    this.payouts.set(payoutId, payout);
    
    logger.info('Payout computed', { 
      payoutId, 
      referralId, 
      amount: payout.payoutAmount 
    });

    return payout;
  }

  public async processPayout(payoutId: string): Promise<PayoutComputation> {
    const payout = this.payouts.get(payoutId);
    
    if (!payout) {
      throw new Error(`Payout not found: ${payoutId}`);
    }

    // Simulate payment processing
    payout.payoutStatus = PayoutStatus.PROCESSED;
    payout.processedDate = new Date();
    payout.confirmationNumber = `PAY-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    // In real implementation, integrate with payment processor
    setTimeout(() => {
      payout.payoutStatus = PayoutStatus.PAID;
      this.payouts.set(payoutId, payout);
      logger.info('Payout completed', { payoutId, confirmationNumber: payout.confirmationNumber });
    }, 1000);

    this.payouts.set(payoutId, payout);
    
    logger.info('Payout processing initiated', { payoutId, confirmationNumber: payout.confirmationNumber });

    return payout;
  }

  // 6. Manage Clawbacks
  public async initiateClawback(payoutId: string, reason: ClawbackReason, initiatedBy: string, description?: string): Promise<ClawbackManagement> {
    const clawbackId = uuidv4();
    const payout = this.payouts.get(payoutId);
    
    if (!payout) {
      throw new Error(`Payout not found: ${payoutId}`);
    }

    if (payout.payoutStatus !== PayoutStatus.PAID) {
      throw new Error(`Cannot clawback unpaid payout: ${payoutId}`);
    }

    const clawback: ClawbackManagement = {
      clawbackId,
      referralId: payout.referralId,
      payoutId,
      clawbackReason: reason,
      clawbackAmount: payout.payoutAmount,
      originalPayoutAmount: payout.payoutAmount,
      clawbackStatus: 'initiated',
      initiatedBy,
      initiatedAt: new Date(),
      recoveryMethod: this.determineRecoveryMethod(reason, payout.payoutAmount)
    };

    this.clawbacks.set(clawbackId, clawback);
    
    // Update payout status
    payout.payoutStatus = PayoutStatus.CLAWED_BACK;
    this.payouts.set(payoutId, payout);
    
    logger.info('Clawback initiated', { 
      clawbackId, 
      payoutId, 
      reason, 
      amount: clawback.clawbackAmount 
    });

    return clawback;
  }

  private determineRecoveryMethod(reason: ClawbackReason, amount: number): 'deduction' | 'reversal' | 'collection' | 'writeoff' {
    switch (reason) {
      case ClawbackReason.PAYMENT_FAILED:
      case ClawbackReason.ORDER_CANCELLED:
        return 'reversal';
      case ClawbackReason.FRAUD_DETECTED:
      case ClawbackReason.POLICY_VIOLATION:
        return 'collection';
      case ClawbackReason.DUPLICATE_REFERRAL:
        return amount > 1000 ? 'collection' : 'deduction';
      default:
        return amount > 5000 ? 'collection' : 'deduction';
    }
  }

  public async processClawback(clawbackId: string): Promise<ClawbackManagement> {
    const clawback = this.clawbacks.get(clawbackId);
    
    if (!clawback) {
      throw new Error(`Clawback not found: ${clawbackId}`);
    }

    clawback.clawbackStatus = 'processing';
    
    // Simulate clawback processing based on recovery method
    setTimeout(() => {
      clawback.clawbackStatus = 'completed';
      clawback.completedAt = new Date();
      this.clawbacks.set(clawbackId, clawback);
      logger.info('Clawback completed', { clawbackId, method: clawback.recoveryMethod });
    }, 2000);

    this.clawbacks.set(clawbackId, clawback);
    
    logger.info('Clawback processing started', { clawbackId, method: clawback.recoveryMethod });

    return clawback;
  }

  // Analytics and Reporting
  public async getReferralAnalytics(): Promise<ReferralAnalytics> {
    const totalReferrals = this.referrals.size;
    const activeReferrals = Array.from(this.referrals.values()).filter(r => 
      Array.from(this.workflows.values()).some(w => w.referralId === r.referralId && w.approvalStatus !== ApprovalStatus.REJECTED)
    ).length;
    
    const completedReferrals = Array.from(this.workflows.values()).filter(w => 
      w.approvalStatus === ApprovalStatus.FINAL_APPROVED
    ).length;
    
    const totalRewardsEarned = Array.from(this.triggers.values()).reduce((sum, t) => 
      sum + t.calculatedReward.grossReward, 0
    );
    
    const totalRewardsPaid = Array.from(this.payouts.values())
      .filter(p => p.payoutStatus === PayoutStatus.PAID)
      .reduce((sum, p) => sum + p.payoutAmount, 0);
    
    const orders = Array.from(this.validations.values());
    const averageOrderValue = orders.length > 0 ? 
      orders.reduce((sum, o) => sum + o.orderValue, 0) / orders.length : 0;
    
    const conversionRate = totalReferrals > 0 ? (completedReferrals / totalReferrals) * 100 : 0;

    // Top referrers calculation
    const referrerStats = new Map<string, any>();
    this.referrals.forEach(referral => {
      if (!referrerStats.has(referral.referrerCustomerId)) {
        referrerStats.set(referral.referrerCustomerId, {
          customerId: referral.referrerCustomerId,
          customerName: referral.referrerName,
          totalReferrals: 0,
          successfulReferrals: 0,
          totalRewardsEarned: 0,
          orderValues: []
        });
      }
      
      const stats = referrerStats.get(referral.referrerCustomerId);
      stats.totalReferrals++;
      
      const workflow = Array.from(this.workflows.values()).find(w => w.referralId === referral.referralId);
      if (workflow?.approvalStatus === ApprovalStatus.FINAL_APPROVED) {
        stats.successfulReferrals++;
        const trigger = Array.from(this.triggers.values()).find(t => t.referralId === referral.referralId);
        if (trigger) {
          stats.totalRewardsEarned += trigger.calculatedReward.netReward;
        }
      }
      
      const validation = Array.from(this.validations.values()).find(v => v.referralId === referral.referralId);
      if (validation) {
        stats.orderValues.push(validation.orderValue);
      }
    });

    const topReferrers: TopReferrer[] = Array.from(referrerStats.values())
      .map(stats => ({
        ...stats,
        averageOrderValue: stats.orderValues.length > 0 ? 
          stats.orderValues.reduce((sum: number, val: number) => sum + val, 0) / stats.orderValues.length : 0
      }))
      .sort((a, b) => b.totalRewardsEarned - a.totalRewardsEarned)
      .slice(0, 10);

    // Conflict analytics
    const allConflicts = Array.from(this.referrals.values()).flatMap(r => r.conflictDeclarations);
    const conflictsByType = allConflicts.reduce((acc, conflict) => {
      acc[conflict.conflictType] = (acc[conflict.conflictType] || 0) + 1;
      return acc;
    }, {} as Record<ConflictType, number>);

    const approvedWithConflicts = Array.from(this.workflows.values()).filter(w => 
      w.approvalStatus === ApprovalStatus.FINAL_APPROVED &&
      (this.referrals.get(w.referralId)?.conflictDeclarations.length || 0) > 0
    ).length;

    const rejectedDueToConflicts = Array.from(this.workflows.values()).filter(w => 
      w.approvalStatus === ApprovalStatus.REJECTED &&
      (this.referrals.get(w.referralId)?.conflictDeclarations.some(c => c.riskLevel === 'high') || false)
    ).length;

    // Clawback analytics
    const allClawbacks = Array.from(this.clawbacks.values());
    const totalClawbackAmount = allClawbacks.reduce((sum, c) => sum + c.clawbackAmount, 0);
    const clawbacksByReason = allClawbacks.reduce((acc, clawback) => {
      acc[clawback.clawbackReason] = (acc[clawback.clawbackReason] || 0) + 1;
      return acc;
    }, {} as Record<ClawbackReason, number>);

    return {
      totalReferrals,
      activeReferrals,
      completedReferrals,
      totalRewardsEarned,
      totalRewardsPaid,
      averageOrderValue,
      conversionRate,
      topReferrers,
      rewardDistribution: [
        { rewardRange: '$0-$500', count: 5, totalAmount: 1250, percentage: 25 },
        { rewardRange: '$500-$1000', count: 8, totalAmount: 6400, percentage: 40 },
        { rewardRange: '$1000-$5000', count: 5, totalAmount: 12500, percentage: 25 },
        { rewardRange: '$5000+', count: 2, totalAmount: 15000, percentage: 10 }
      ],
      conflictAnalytics: {
        totalConflicts: allConflicts.length,
        conflictsByType,
        approvedWithConflicts,
        rejectedDueToConflicts
      },
      clawbackAnalytics: {
        totalClawbacks: allClawbacks.length,
        totalClawbackAmount,
        clawbacksByReason,
        averageClawbackAmount: allClawbacks.length > 0 ? totalClawbackAmount / allClawbacks.length : 0,
        clawbackRate: totalRewardsPaid > 0 ? (totalClawbackAmount / totalRewardsPaid) * 100 : 0
      }
    };
  }

  // Getter methods for data access
  public getReferral(referralId: string): ReferralIntake | undefined {
    return this.referrals.get(referralId);
  }

  public getValidation(validationId: string): BulkOrderValidation | undefined {
    return this.validations.get(validationId);
  }

  public getTrigger(triggerId: string): IncentiveTrigger | undefined {
    return this.triggers.get(triggerId);
  }

  public getWorkflow(workflowId: string): ApprovalWorkflow | undefined {
    return this.workflows.get(workflowId);
  }

  public getPayout(payoutId: string): PayoutComputation | undefined {
    return this.payouts.get(payoutId);
  }

  public getClawback(clawbackId: string): ClawbackManagement | undefined {
    return this.clawbacks.get(clawbackId);
  }

  public getAllReferrals(): ReferralIntake[] {
    return Array.from(this.referrals.values());
  }

  public getAllValidations(): BulkOrderValidation[] {
    return Array.from(this.validations.values());
  }

  public getAllWorkflows(): ApprovalWorkflow[] {
    return Array.from(this.workflows.values());
  }

  public getAllPayouts(): PayoutComputation[] {
    return Array.from(this.payouts.values());
  }

  public getAllClawbacks(): ClawbackManagement[] {
    return Array.from(this.clawbacks.values());
  }
}
