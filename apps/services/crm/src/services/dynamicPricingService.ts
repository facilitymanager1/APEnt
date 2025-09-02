import { v4 as uuidv4 } from 'uuid';
import { logger } from '@apent/common';

// ==================== ENUMS ====================

export const DEFAULT_CURRENCY = 'INR';

export enum CustomerTier {
  BRONZE = 'bronze',
  SILVER = 'silver',
  GOLD = 'gold',
  PLATINUM = 'platinum',
  DIAMOND = 'diamond'
}

export enum PricingRuleType {
  VOLUME_DISCOUNT = 'volume_discount',
  LOYALTY_DISCOUNT = 'loyalty_discount',
  COMBO_PROMOTION = 'combo_promotion',
  SEASONAL_DISCOUNT = 'seasonal_discount',
  FIRST_TIME_BUYER = 'first_time_buyer',
  REACTIVATION_OFFER = 'reactivation_offer'
}

export enum PromotionType {
  PERCENTAGE = 'percentage',
  FIXED_AMOUNT = 'fixed_amount',
  BUY_X_GET_Y = 'buy_x_get_y',
  FREE_SHIPPING = 'free_shipping',
  BUNDLE_DISCOUNT = 'bundle_discount'
}

export enum ActivityStatus {
  ACTIVE = 'active',
  DORMANT = 'dormant',
  CHURNED = 'churned',
  NEW = 'new'
}

// ==================== INTERFACES ====================

export interface CustomerLoyaltyProfile {
  customerId: string;
  customerName: string;
  currentTier: CustomerTier;
  loyaltyPoints: number;
  totalSpent: number;
  orderHistory: OrderSummary[];
  lastOrderDate?: Date;
  joinDate: Date;
  activityStatus: ActivityStatus;
  tierProgress: TierProgress;
  preferences: CustomerPreferences;
}

export interface TierProgress {
  currentTier: CustomerTier;
  nextTier?: CustomerTier;
  spentInCurrentTier: number;
  requiredForNextTier?: number;
  progressPercentage: number;
  tierBenefits: TierBenefits;
}

export interface TierBenefits {
  discountPercentage: number;
  pointsMultiplier: number;
  freeShippingThreshold: number;
  exclusiveOffers: boolean;
  prioritySupport: boolean;
  earlyAccess: boolean;
}

export interface CustomerPreferences {
  preferredCategories: string[];
  priceRange: {
    min: number;
    max: number;
  };
  communicationPreferences: {
    email: boolean;
    sms: boolean;
    push: boolean;
  };
  seasonalInterests: string[];
}

export interface OrderSummary {
  orderId: string;
  orderDate: Date;
  totalAmount: number;
  currency: string;
  itemCount: number;
  categories: string[];
  appliedDiscounts: AppliedDiscount[];
}

export interface AppliedDiscount {
  discountId: string;
  discountType: PricingRuleType;
  amount: number;
  currency: string;
  description: string;
}

export interface PricingRule {
  ruleId: string;
  ruleName: string;
  ruleType: PricingRuleType;
  isActive: boolean;
  validFrom: Date;
  validTo?: Date;
  conditions: PricingCondition[];
  action: PricingAction;
  priority: number;
  applicableCustomerTiers: CustomerTier[];
  usageLimit?: number;
  usageCount: number;
  description: string;
}

export interface PricingCondition {
  field: string;
  operator: 'equals' | 'greater_than' | 'less_than' | 'between' | 'in' | 'contains';
  value: any;
  description: string;
}

export interface PricingAction {
  promotionType: PromotionType;
  value: number;
  maxDiscount?: number;
  minOrderValue?: number;
  applicableProducts?: string[];
  bundleProducts?: BundleProduct[];
  freeProduct?: string;
  description: string;
}

export interface BundleProduct {
  productId: string;
  productName: string;
  quantity: number;
  category: string;
}

export interface ComboPromotion {
  promotionId: string;
  promotionName: string;
  description: string;
  requiredProducts: BundleProduct[];
  discountType: PromotionType;
  discountValue: number;
  maxDiscount?: number;
  isActive: boolean;
  validFrom: Date;
  validTo?: Date;
  applicableCustomerTiers: CustomerTier[];
  minimumQuantities: { [productId: string]: number };
  usageLimit?: number;
  usageCount: number;
}

export interface VolumeRebate {
  rebateId: string;
  rebateName: string;
  description: string;
  volumeTiers: VolumeTier[];
  calculationPeriod: 'monthly' | 'quarterly' | 'yearly';
  applicableProducts: string[];
  applicableCategories: string[];
  customerTiers: CustomerTier[];
  isActive: boolean;
  validFrom: Date;
  validTo?: Date;
}

export interface VolumeTier {
  tierLevel: number;
  minimumVolume: number;
  maximumVolume?: number;
  rebatePercentage: number;
  flatRebateAmount?: number;
  description: string;
}

export interface ReactivationOffer {
  offerId: string;
  offerName: string;
  description: string;
  targetActivityStatus: ActivityStatus[];
  inactivityThresholdDays: number;
  discountType: PromotionType;
  discountValue: number;
  maxDiscount?: number;
  validityDays: number;
  personalizedMessage: string;
  incentives: ReactivationIncentive[];
  isActive: boolean;
  successRate?: number;
  usageCount: number;
}

export interface ReactivationIncentive {
  type: 'discount' | 'free_shipping' | 'loyalty_points' | 'free_product' | 'upgrade';
  value: number;
  description: string;
  productId?: string;
  serviceUpgrade?: string;
}

export interface PricingCalculationRequest {
  customerId: string;
  products: ProductForPricing[];
  orderValue: number;
  orderDate?: Date;
  promoCode?: string;
  context: PricingContext;
}

export interface ProductForPricing {
  productId: string;
  productName: string;
  category: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface PricingContext {
  channel: 'online' | 'mobile' | 'in_store' | 'phone';
  location?: string;
  seasonalContext?: string;
  eventContext?: string;
  isNewCustomer?: boolean;
  referralSource?: string;
}

export interface PricingCalculationResult {
  calculationId: string;
  customerId: string;
  originalTotal: number;
  finalTotal: number;
  totalSavings: number;
  appliedRules: AppliedPricingRule[];
  loyaltyPointsEarned: number;
  nextTierProgress?: TierProgress;
  recommendations: PricingRecommendation[];
  calculatedAt: Date;
  validUntil: Date;
}

export interface AppliedPricingRule {
  ruleId: string;
  ruleName: string;
  ruleType: PricingRuleType;
  discount: number;
  description: string;
  products: string[];
}

export interface PricingRecommendation {
  type: 'tier_upgrade' | 'combo_opportunity' | 'volume_discount' | 'loyalty_redemption';
  title: string;
  description: string;
  potentialSavings: number;
  actionRequired: string;
  priority: number;
}

// ==================== DYNAMIC PRICING SERVICE ====================

export class DynamicPricingService {
  private static instance: DynamicPricingService;
  
  private customerProfiles: Map<string, CustomerLoyaltyProfile> = new Map();
  private pricingRules: Map<string, PricingRule> = new Map();
  private comboPromotions: Map<string, ComboPromotion> = new Map();
  private volumeRebates: Map<string, VolumeRebate> = new Map();
  private reactivationOffers: Map<string, ReactivationOffer> = new Map();
  private pricingHistory: Map<string, PricingCalculationResult[]> = new Map();

  // Tier thresholds (in INR)
  private tierThresholds = {
    [CustomerTier.BRONZE]: { minSpent: 0, maxSpent: 82500 },
    [CustomerTier.SILVER]: { minSpent: 82500, maxSpent: 412500 },
    [CustomerTier.GOLD]: { minSpent: 412500, maxSpent: 1237500 },
    [CustomerTier.PLATINUM]: { minSpent: 1237500, maxSpent: 4125000 },
    [CustomerTier.DIAMOND]: { minSpent: 4125000, maxSpent: Infinity }
  };

  private constructor() {
    this.initializeSampleData();
    logger.info('DynamicPricingService initialized');
  }

  public static getInstance(): DynamicPricingService {
    if (!DynamicPricingService.instance) {
      DynamicPricingService.instance = new DynamicPricingService();
    }
    return DynamicPricingService.instance;
  }

  // ==================== CUSTOMER LOYALTY MANAGEMENT ====================

  public async getCustomerLoyaltyProfile(customerId: string): Promise<CustomerLoyaltyProfile | null> {
    const profile = this.customerProfiles.get(customerId);
    if (profile) {
      // Update activity status and tier progress
      await this.updateCustomerActivityStatus(profile);
      profile.tierProgress = this.calculateTierProgress(profile.currentTier, profile.totalSpent);
    }
    return profile || null;
  }

  public async createCustomerLoyaltyProfile(
    customerId: string,
    customerName: string,
    initialOrderValue?: number
  ): Promise<CustomerLoyaltyProfile> {
    const profile: CustomerLoyaltyProfile = {
      customerId,
      customerName,
      currentTier: CustomerTier.BRONZE,
      loyaltyPoints: 0,
      totalSpent: initialOrderValue || 0,
      orderHistory: [],
      joinDate: new Date(),
      activityStatus: ActivityStatus.NEW,
      tierProgress: this.calculateTierProgress(CustomerTier.BRONZE, initialOrderValue || 0),
      preferences: {
        preferredCategories: [],
        priceRange: { min: 0, max: Infinity },
        communicationPreferences: { email: true, sms: false, push: false },
        seasonalInterests: []
      }
    };

    // Update tier based on initial order
    if (initialOrderValue) {
      profile.currentTier = this.calculateCustomerTier(initialOrderValue);
      profile.tierProgress = this.calculateTierProgress(profile.currentTier, initialOrderValue);
    }

    this.customerProfiles.set(customerId, profile);
    
    logger.info('Customer loyalty profile created', {
      customerId,
      initialTier: profile.currentTier,
      initialOrderValue
    });

    return profile;
  }

  public async updateCustomerOrder(
    customerId: string,
    orderSummary: OrderSummary
  ): Promise<CustomerLoyaltyProfile> {
    let profile = this.customerProfiles.get(customerId);
    
    if (!profile) {
      profile = await this.createCustomerLoyaltyProfile(customerId, `Customer ${customerId}`, orderSummary.totalAmount);
    }

    // Update order history
    profile.orderHistory.push(orderSummary);
    profile.lastOrderDate = orderSummary.orderDate;
    profile.totalSpent += orderSummary.totalAmount;

    // Calculate loyalty points (1 point per dollar + tier multiplier)
    const tierBenefits = this.getTierBenefits(profile.currentTier);
    const pointsEarned = Math.floor(orderSummary.totalAmount * tierBenefits.pointsMultiplier);
    profile.loyaltyPoints += pointsEarned;

    // Update preferred categories
    orderSummary.categories.forEach(category => {
      if (!profile!.preferences.preferredCategories.includes(category)) {
        profile!.preferences.preferredCategories.push(category);
      }
    });

    // Recalculate tier
    const newTier = this.calculateCustomerTier(profile.totalSpent);
    if (newTier !== profile.currentTier) {
      const oldTier = profile.currentTier;
      profile.currentTier = newTier;
      
      logger.info('Customer tier upgraded', {
        customerId,
        oldTier,
        newTier,
        totalSpent: profile.totalSpent
      });
    }

    // Update tier progress and activity status
    profile.tierProgress = this.calculateTierProgress(profile.currentTier, profile.totalSpent);
    await this.updateCustomerActivityStatus(profile);

    this.customerProfiles.set(customerId, profile);
    return profile;
  }

  private calculateCustomerTier(totalSpent: number): CustomerTier {
    if (totalSpent >= this.tierThresholds[CustomerTier.DIAMOND].minSpent) {
      return CustomerTier.DIAMOND;
    } else if (totalSpent >= this.tierThresholds[CustomerTier.PLATINUM].minSpent) {
      return CustomerTier.PLATINUM;
    } else if (totalSpent >= this.tierThresholds[CustomerTier.GOLD].minSpent) {
      return CustomerTier.GOLD;
    } else if (totalSpent >= this.tierThresholds[CustomerTier.SILVER].minSpent) {
      return CustomerTier.SILVER;
    } else {
      return CustomerTier.BRONZE;
    }
  }

  private calculateTierProgress(currentTier: CustomerTier, totalSpent: number): TierProgress {
    const tierNames = Object.values(CustomerTier);
    const currentIndex = tierNames.indexOf(currentTier);
    const nextTier = currentIndex < tierNames.length - 1 ? tierNames[currentIndex + 1] : undefined;
    
    const currentThreshold = this.tierThresholds[currentTier];
    const spentInCurrentTier = totalSpent - currentThreshold.minSpent;
    
    let requiredForNextTier: number | undefined;
    let progressPercentage: number;

    if (nextTier) {
      const nextThreshold = this.tierThresholds[nextTier];
      requiredForNextTier = nextThreshold.minSpent - totalSpent;
      const tierRange = nextThreshold.minSpent - currentThreshold.minSpent;
      progressPercentage = Math.min(100, (spentInCurrentTier / tierRange) * 100);
    } else {
      progressPercentage = 100; // Already at highest tier
    }

    return {
      currentTier,
      nextTier,
      spentInCurrentTier,
      requiredForNextTier,
      progressPercentage,
      tierBenefits: this.getTierBenefits(currentTier)
    };
  }

  private getTierBenefits(tier: CustomerTier): TierBenefits {
    const benefits = {
      [CustomerTier.BRONZE]: {
        discountPercentage: 2,
        pointsMultiplier: 1,
        freeShippingThreshold: 75,
        exclusiveOffers: false,
        prioritySupport: false,
        earlyAccess: false
      },
      [CustomerTier.SILVER]: {
        discountPercentage: 5,
        pointsMultiplier: 1.2,
        freeShippingThreshold: 50,
        exclusiveOffers: false,
        prioritySupport: false,
        earlyAccess: false
      },
      [CustomerTier.GOLD]: {
        discountPercentage: 8,
        pointsMultiplier: 1.5,
        freeShippingThreshold: 25,
        exclusiveOffers: true,
        prioritySupport: false,
        earlyAccess: true
      },
      [CustomerTier.PLATINUM]: {
        discountPercentage: 12,
        pointsMultiplier: 2,
        freeShippingThreshold: 0,
        exclusiveOffers: true,
        prioritySupport: true,
        earlyAccess: true
      },
      [CustomerTier.DIAMOND]: {
        discountPercentage: 15,
        pointsMultiplier: 2.5,
        freeShippingThreshold: 0,
        exclusiveOffers: true,
        prioritySupport: true,
        earlyAccess: true
      }
    };

    return benefits[tier];
  }

  private async updateCustomerActivityStatus(profile: CustomerLoyaltyProfile): Promise<void> {
    if (!profile.lastOrderDate) {
      profile.activityStatus = ActivityStatus.NEW;
      return;
    }

    const daysSinceLastOrder = Math.floor(
      (new Date().getTime() - profile.lastOrderDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (daysSinceLastOrder <= 30) {
      profile.activityStatus = ActivityStatus.ACTIVE;
    } else if (daysSinceLastOrder <= 90) {
      profile.activityStatus = ActivityStatus.DORMANT;
    } else {
      profile.activityStatus = ActivityStatus.CHURNED;
    }
  }

  // ==================== PRICING CALCULATION ENGINE ====================

  public async calculateDynamicPricing(request: PricingCalculationRequest): Promise<PricingCalculationResult> {
    const calculationId = uuidv4();
    const calculatedAt = new Date();
    const validUntil = new Date(calculatedAt.getTime() + 24 * 60 * 60 * 1000); // Valid for 24 hours

    // Get customer profile
    const customerProfile = await this.getCustomerLoyaltyProfile(request.customerId);
    
    let appliedRules: AppliedPricingRule[] = [];
    let totalDiscount = 0;
    let loyaltyPointsEarned = 0;

    // 1. Apply tier-based discounts
    if (customerProfile) {
      const tierDiscount = await this.applyTierDiscount(customerProfile, request);
      if (tierDiscount.discount > 0) {
        appliedRules.push(tierDiscount);
        totalDiscount += tierDiscount.discount;
      }

      // Calculate loyalty points
      const tierBenefits = this.getTierBenefits(customerProfile.currentTier);
      loyaltyPointsEarned = Math.floor(request.orderValue * tierBenefits.pointsMultiplier);
    }

    // 2. Apply volume discounts
    const volumeDiscounts = await this.applyVolumeDiscounts(request, customerProfile || undefined);
    volumeDiscounts.forEach(discount => {
      appliedRules.push(discount);
      totalDiscount += discount.discount;
    });

    // 3. Apply combo promotions
    const comboDiscounts = await this.applyComboPromotions(request, customerProfile || undefined);
    comboDiscounts.forEach(discount => {
      appliedRules.push(discount);
      totalDiscount += discount.discount;
    });

    // 4. Apply reactivation offers
    if (customerProfile && 
        (customerProfile.activityStatus === ActivityStatus.DORMANT || 
         customerProfile.activityStatus === ActivityStatus.CHURNED)) {
      const reactivationDiscount = await this.applyReactivationOffers(customerProfile, request);
      if (reactivationDiscount && reactivationDiscount.discount > 0) {
        appliedRules.push(reactivationDiscount);
        totalDiscount += reactivationDiscount.discount;
      }
    }

    // 5. Apply seasonal and contextual discounts
    const contextualDiscounts = await this.applyContextualDiscounts(request, customerProfile || undefined);
    contextualDiscounts.forEach(discount => {
      appliedRules.push(discount);
      totalDiscount += discount.discount;
    });

    // Calculate final pricing
    const finalTotal = Math.max(0, request.orderValue - totalDiscount);
    const totalSavings = request.orderValue - finalTotal;

    // Generate recommendations
    const recommendations = await this.generatePricingRecommendations(request, customerProfile || undefined, appliedRules);

    const result: PricingCalculationResult = {
      calculationId,
      customerId: request.customerId,
      originalTotal: request.orderValue,
      finalTotal,
      totalSavings,
      appliedRules,
      loyaltyPointsEarned,
      nextTierProgress: customerProfile?.tierProgress,
      recommendations,
      calculatedAt,
      validUntil
    };

    // Store calculation history
    const customerHistory = this.pricingHistory.get(request.customerId) || [];
    customerHistory.push(result);
    this.pricingHistory.set(request.customerId, customerHistory);

    logger.info('Dynamic pricing calculated', {
      calculationId,
      customerId: request.customerId,
      originalTotal: request.orderValue,
      finalTotal,
      totalSavings,
      rulesApplied: appliedRules.length
    });

    return result;
  }

  private async applyTierDiscount(
    customerProfile: CustomerLoyaltyProfile,
    request: PricingCalculationRequest
  ): Promise<AppliedPricingRule> {
    const tierBenefits = this.getTierBenefits(customerProfile.currentTier);
    const discount = (request.orderValue * tierBenefits.discountPercentage) / 100;

    return {
      ruleId: `tier-${customerProfile.currentTier}`,
      ruleName: `${customerProfile.currentTier.toUpperCase()} Tier Discount`,
      ruleType: PricingRuleType.LOYALTY_DISCOUNT,
      discount,
      description: `${tierBenefits.discountPercentage}% discount for ${customerProfile.currentTier} tier members`,
      products: request.products.map(p => p.productId)
    };
  }

  private async applyVolumeDiscounts(
    request: PricingCalculationRequest,
    customerProfile?: CustomerLoyaltyProfile
  ): Promise<AppliedPricingRule[]> {
    const appliedDiscounts: AppliedPricingRule[] = [];

    for (const [rebateId, rebate] of this.volumeRebates) {
      if (!rebate.isActive || new Date() < rebate.validFrom || 
          (rebate.validTo && new Date() > rebate.validTo)) {
        continue;
      }

      // Check if customer tier is applicable
      if (customerProfile && !rebate.customerTiers.includes(customerProfile.currentTier)) {
        continue;
      }

      // Check if products are applicable
      const applicableProducts = request.products.filter(product => 
        rebate.applicableProducts.includes(product.productId) ||
        rebate.applicableCategories.includes(product.category)
      );

      if (applicableProducts.length === 0) continue;

      // Calculate volume for applicable products
      const totalVolume = applicableProducts.reduce((sum, product) => sum + product.quantity, 0);
      const totalValue = applicableProducts.reduce((sum, product) => sum + product.totalPrice, 0);

      // Find applicable tier
      const applicableTier = rebate.volumeTiers
        .filter(tier => totalVolume >= tier.minimumVolume && 
                       (!tier.maximumVolume || totalVolume <= tier.maximumVolume))
        .sort((a, b) => b.tierLevel - a.tierLevel)[0];

      if (applicableTier) {
        const discount = applicableTier.flatRebateAmount || 
                        (totalValue * applicableTier.rebatePercentage / 100);

        appliedDiscounts.push({
          ruleId: rebateId,
          ruleName: rebate.rebateName,
          ruleType: PricingRuleType.VOLUME_DISCOUNT,
          discount,
          description: `Volume rebate: ${applicableTier.rebatePercentage}% for ${totalVolume} units`,
          products: applicableProducts.map(p => p.productId)
        });
      }
    }

    return appliedDiscounts;
  }

  private async applyComboPromotions(
    request: PricingCalculationRequest,
    customerProfile?: CustomerLoyaltyProfile
  ): Promise<AppliedPricingRule[]> {
    const appliedDiscounts: AppliedPricingRule[] = [];

    for (const [promotionId, promotion] of this.comboPromotions) {
      if (!promotion.isActive || new Date() < promotion.validFrom || 
          (promotion.validTo && new Date() > promotion.validTo)) {
        continue;
      }

      // Check if customer tier is applicable
      if (customerProfile && !promotion.applicableCustomerTiers.includes(customerProfile.currentTier)) {
        continue;
      }

      // Check if all required products are in the order
      const hasAllRequired = promotion.requiredProducts.every(required => {
        const orderProduct = request.products.find(p => p.productId === required.productId);
        const minQuantity = promotion.minimumQuantities[required.productId] || required.quantity;
        return orderProduct && orderProduct.quantity >= minQuantity;
      });

      if (hasAllRequired) {
        // Calculate combo discount
        const comboProducts = request.products.filter(p => 
          promotion.requiredProducts.some(required => required.productId === p.productId)
        );
        
        const comboValue = comboProducts.reduce((sum, product) => sum + product.totalPrice, 0);
        
        let discount = 0;
        if (promotion.discountType === PromotionType.PERCENTAGE) {
          discount = (comboValue * promotion.discountValue) / 100;
        } else if (promotion.discountType === PromotionType.FIXED_AMOUNT) {
          discount = promotion.discountValue;
        }

        if (promotion.maxDiscount) {
          discount = Math.min(discount, promotion.maxDiscount);
        }

        appliedDiscounts.push({
          ruleId: promotionId,
          ruleName: promotion.promotionName,
          ruleType: PricingRuleType.COMBO_PROMOTION,
          discount,
          description: promotion.description,
          products: comboProducts.map(p => p.productId)
        });

        // Update usage count
        promotion.usageCount++;
      }
    }

    return appliedDiscounts;
  }

  private async applyReactivationOffers(
    customerProfile: CustomerLoyaltyProfile,
    request: PricingCalculationRequest
  ): Promise<AppliedPricingRule | null> {
    if (!customerProfile.lastOrderDate) return null;

    const daysSinceLastOrder = Math.floor(
      (new Date().getTime() - customerProfile.lastOrderDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    for (const [offerId, offer] of this.reactivationOffers) {
      if (!offer.isActive || !offer.targetActivityStatus.includes(customerProfile.activityStatus)) {
        continue;
      }

      if (daysSinceLastOrder >= offer.inactivityThresholdDays) {
        let discount = 0;
        if (offer.discountType === PromotionType.PERCENTAGE) {
          discount = (request.orderValue * offer.discountValue) / 100;
        } else if (offer.discountType === PromotionType.FIXED_AMOUNT) {
          discount = offer.discountValue;
        }

        if (offer.maxDiscount) {
          discount = Math.min(discount, offer.maxDiscount);
        }

        // Update usage count
        offer.usageCount++;

        return {
          ruleId: offerId,
          ruleName: offer.offerName,
          ruleType: PricingRuleType.REACTIVATION_OFFER,
          discount,
          description: `Welcome back! ${offer.description}`,
          products: request.products.map(p => p.productId)
        };
      }
    }

    return null;
  }

  private async applyContextualDiscounts(
    request: PricingCalculationRequest,
    customerProfile?: CustomerLoyaltyProfile
  ): Promise<AppliedPricingRule[]> {
    const appliedDiscounts: AppliedPricingRule[] = [];

    // Apply first-time buyer discount
    if (request.context.isNewCustomer || 
        (customerProfile && customerProfile.activityStatus === ActivityStatus.NEW)) {
      const discount = Math.min(request.orderValue * 0.1, 50); // 10% up to $50
      appliedDiscounts.push({
        ruleId: 'first-time-buyer',
        ruleName: 'First Time Buyer Discount',
        ruleType: PricingRuleType.FIRST_TIME_BUYER,
        discount,
        description: 'Welcome! 10% off your first order (up to $50)',
        products: request.products.map(p => p.productId)
      });
    }

    // Apply seasonal discounts
    if (request.context.seasonalContext) {
      const seasonalDiscount = this.getSeasonalDiscount(request.context.seasonalContext, request.orderValue);
      if (seasonalDiscount > 0) {
        appliedDiscounts.push({
          ruleId: `seasonal-${request.context.seasonalContext}`,
          ruleName: `${request.context.seasonalContext} Seasonal Discount`,
          ruleType: PricingRuleType.SEASONAL_DISCOUNT,
          discount: seasonalDiscount,
          description: `Special ${request.context.seasonalContext} promotion`,
          products: request.products.map(p => p.productId)
        });
      }
    }

    return appliedDiscounts;
  }

  private getSeasonalDiscount(season: string, orderValue: number): number {
    const seasonalRates = {
      'black-friday': 0.25,
      'cyber-monday': 0.20,
      'christmas': 0.15,
      'new-year': 0.10,
      'summer': 0.08,
      'back-to-school': 0.12
    };

    const rate = seasonalRates[season.toLowerCase() as keyof typeof seasonalRates] || 0;
    return orderValue * rate;
  }

  private async generatePricingRecommendations(
    request: PricingCalculationRequest,
    customerProfile?: CustomerLoyaltyProfile,
    appliedRules?: AppliedPricingRule[]
  ): Promise<PricingRecommendation[]> {
    const recommendations: PricingRecommendation[] = [];

    if (customerProfile) {
      // Tier upgrade recommendation
      if (customerProfile.tierProgress.nextTier && customerProfile.tierProgress.requiredForNextTier) {
        const requiredAmount = customerProfile.tierProgress.requiredForNextTier;
        const nextTierBenefits = this.getTierBenefits(customerProfile.tierProgress.nextTier);
        const currentTierBenefits = this.getTierBenefits(customerProfile.currentTier);
        const additionalDiscount = nextTierBenefits.discountPercentage - currentTierBenefits.discountPercentage;

        recommendations.push({
          type: 'tier_upgrade',
          title: `Upgrade to ${customerProfile.tierProgress.nextTier.toUpperCase()} Tier`,
          description: `Spend $${requiredAmount.toFixed(2)} more to unlock ${additionalDiscount}% additional discount and exclusive benefits`,
          potentialSavings: request.orderValue * (additionalDiscount / 100),
          actionRequired: `Add $${requiredAmount.toFixed(2)} to your current order`,
          priority: 1
        });
      }

      // Combo opportunity recommendations
      for (const [promotionId, promotion] of this.comboPromotions) {
        if (promotion.isActive && promotion.applicableCustomerTiers.includes(customerProfile.currentTier)) {
          const hasPartialMatch = promotion.requiredProducts.some(required => 
            request.products.some(p => p.productId === required.productId)
          );

          if (hasPartialMatch) {
            const missingProducts = promotion.requiredProducts.filter(required => 
              !request.products.some(p => p.productId === required.productId)
            );

            if (missingProducts.length > 0) {
              recommendations.push({
                type: 'combo_opportunity',
                title: promotion.promotionName,
                description: `Add ${missingProducts.map(p => p.productName).join(', ')} to unlock combo discount`,
                potentialSavings: promotion.discountValue,
                actionRequired: `Add missing products to cart`,
                priority: 2
              });
            }
          }
        }
      }

      // Volume discount recommendations
      for (const [rebateId, rebate] of this.volumeRebates) {
        if (rebate.isActive && rebate.customerTiers.includes(customerProfile.currentTier)) {
          const applicableProducts = request.products.filter(product => 
            rebate.applicableProducts.includes(product.productId) ||
            rebate.applicableCategories.includes(product.category)
          );

          if (applicableProducts.length > 0) {
            const currentVolume = applicableProducts.reduce((sum, product) => sum + product.quantity, 0);
            const nextTier = rebate.volumeTiers.find(tier => tier.minimumVolume > currentVolume);

            if (nextTier) {
              const additionalQuantity = nextTier.minimumVolume - currentVolume;
              recommendations.push({
                type: 'volume_discount',
                title: `Volume Discount Opportunity`,
                description: `Add ${additionalQuantity} more units to unlock ${nextTier.rebatePercentage}% volume rebate`,
                potentialSavings: request.orderValue * (nextTier.rebatePercentage / 100),
                actionRequired: `Increase quantity by ${additionalQuantity}`,
                priority: 3
              });
            }
          }
        }
      }
    }

    return recommendations.sort((a, b) => a.priority - b.priority);
  }

  // ==================== COMBO PROMOTIONS MANAGEMENT ====================

  public async createComboPromotion(promotion: Omit<ComboPromotion, 'promotionId' | 'usageCount'>): Promise<ComboPromotion> {
    const promotionId = uuidv4();
    const newPromotion: ComboPromotion = {
      ...promotion,
      promotionId,
      usageCount: 0
    };

    this.comboPromotions.set(promotionId, newPromotion);
    
    logger.info('Combo promotion created', {
      promotionId,
      promotionName: promotion.promotionName,
      requiredProducts: promotion.requiredProducts.length
    });

    return newPromotion;
  }

  public async getActiveComboPromotions(customerTier?: CustomerTier): Promise<ComboPromotion[]> {
    const now = new Date();
    return Array.from(this.comboPromotions.values()).filter(promotion => 
      promotion.isActive && 
      promotion.validFrom <= now &&
      (!promotion.validTo || promotion.validTo >= now) &&
      (!customerTier || promotion.applicableCustomerTiers.includes(customerTier))
    );
  }

  // ==================== VOLUME REBATES MANAGEMENT ====================

  public async createVolumeRebate(rebate: Omit<VolumeRebate, 'rebateId'>): Promise<VolumeRebate> {
    const rebateId = uuidv4();
    const newRebate: VolumeRebate = {
      ...rebate,
      rebateId
    };

    this.volumeRebates.set(rebateId, newRebate);
    
    logger.info('Volume rebate created', {
      rebateId,
      rebateName: rebate.rebateName,
      tiers: rebate.volumeTiers.length
    });

    return newRebate;
  }

  public async calculateVolumeRebate(
    customerId: string,
    period: 'monthly' | 'quarterly' | 'yearly',
    products: string[]
  ): Promise<{ rebateAmount: number; applicableRebates: VolumeRebate[] }> {
    const customerProfile = this.customerProfiles.get(customerId);
    if (!customerProfile) {
      return { rebateAmount: 0, applicableRebates: [] };
    }

    // Calculate period start date
    const now = new Date();
    let periodStart: Date;
    switch (period) {
      case 'monthly':
        periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'quarterly':
        const quarter = Math.floor(now.getMonth() / 3);
        periodStart = new Date(now.getFullYear(), quarter * 3, 1);
        break;
      case 'yearly':
        periodStart = new Date(now.getFullYear(), 0, 1);
        break;
    }

    // Get orders within period
    const periodOrders = customerProfile.orderHistory.filter(order => 
      order.orderDate >= periodStart
    );

    let totalRebateAmount = 0;
    const applicableRebates: VolumeRebate[] = [];

    for (const [rebateId, rebate] of this.volumeRebates) {
      if (!rebate.isActive || rebate.calculationPeriod !== period ||
          !rebate.customerTiers.includes(customerProfile.currentTier)) {
        continue;
      }

      // Calculate volume for applicable products
      let totalVolume = 0;
      let totalValue = 0;

      periodOrders.forEach(order => {
        // This is simplified - in reality, you'd need detailed order items
        const applicableValue = order.totalAmount; // Simplified calculation
        totalValue += applicableValue;
        totalVolume += order.itemCount; // Simplified calculation
      });

      // Find applicable tier
      const applicableTier = rebate.volumeTiers
        .filter(tier => totalVolume >= tier.minimumVolume && 
                       (!tier.maximumVolume || totalVolume <= tier.maximumVolume))
        .sort((a, b) => b.tierLevel - a.tierLevel)[0];

      if (applicableTier) {
        const rebateAmount = applicableTier.flatRebateAmount || 
                           (totalValue * applicableTier.rebatePercentage / 100);
        totalRebateAmount += rebateAmount;
        applicableRebates.push(rebate);
      }
    }

    return { rebateAmount: totalRebateAmount, applicableRebates };
  }

  // ==================== REACTIVATION OFFERS MANAGEMENT ====================

  public async createReactivationOffer(offer: Omit<ReactivationOffer, 'offerId' | 'usageCount'>): Promise<ReactivationOffer> {
    const offerId = uuidv4();
    const newOffer: ReactivationOffer = {
      ...offer,
      offerId,
      usageCount: 0
    };

    this.reactivationOffers.set(offerId, newOffer);
    
    logger.info('Reactivation offer created', {
      offerId,
      offerName: offer.offerName,
      inactivityThreshold: offer.inactivityThresholdDays
    });

    return newOffer;
  }

  public async getEligibleReactivationOffers(customerId: string): Promise<ReactivationOffer[]> {
    const customerProfile = this.customerProfiles.get(customerId);
    if (!customerProfile || !customerProfile.lastOrderDate) {
      return [];
    }

    const daysSinceLastOrder = Math.floor(
      (new Date().getTime() - customerProfile.lastOrderDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    return Array.from(this.reactivationOffers.values()).filter(offer => 
      offer.isActive &&
      offer.targetActivityStatus.includes(customerProfile.activityStatus) &&
      daysSinceLastOrder >= offer.inactivityThresholdDays
    );
  }

  // ==================== ANALYTICS AND REPORTING ====================

  public async getLoyaltyAnalytics(): Promise<any> {
    const profiles = Array.from(this.customerProfiles.values());
    const totalCustomers = profiles.length;
    
    const tierDistribution = profiles.reduce((acc, profile) => {
      acc[profile.currentTier] = (acc[profile.currentTier] || 0) + 1;
      return acc;
    }, {} as Record<CustomerTier, number>);

    const activityDistribution = profiles.reduce((acc, profile) => {
      acc[profile.activityStatus] = (acc[profile.activityStatus] || 0) + 1;
      return acc;
    }, {} as Record<ActivityStatus, number>);

    const totalLoyaltyPoints = profiles.reduce((sum, profile) => sum + profile.loyaltyPoints, 0);
    const totalSpent = profiles.reduce((sum, profile) => sum + profile.totalSpent, 0);
    const averageOrderValue = totalSpent / profiles.reduce((sum, profile) => sum + profile.orderHistory.length, 0) || 0;

    return {
      totalCustomers,
      tierDistribution,
      activityDistribution,
      totalLoyaltyPoints,
      totalSpent,
      averageOrderValue,
      topCustomers: profiles
        .sort((a, b) => b.totalSpent - a.totalSpent)
        .slice(0, 10)
        .map(profile => ({
          customerId: profile.customerId,
          customerName: profile.customerName,
          tier: profile.currentTier,
          totalSpent: profile.totalSpent,
          loyaltyPoints: profile.loyaltyPoints
        }))
    };
  }

  public async getPromotionAnalytics(): Promise<any> {
    const comboPromotions = Array.from(this.comboPromotions.values());
    const reactivationOffers = Array.from(this.reactivationOffers.values());

    const comboStats = comboPromotions.map(promotion => ({
      promotionId: promotion.promotionId,
      promotionName: promotion.promotionName,
      usageCount: promotion.usageCount,
      isActive: promotion.isActive,
      conversionRate: promotion.usageCount > 0 ? (promotion.usageCount / 100) * 100 : 0 // Simplified
    }));

    const reactivationStats = reactivationOffers.map(offer => ({
      offerId: offer.offerId,
      offerName: offer.offerName,
      usageCount: offer.usageCount,
      successRate: offer.successRate || 0,
      isActive: offer.isActive
    }));

    return {
      comboPromotions: {
        totalPromotions: comboPromotions.length,
        activePromotions: comboPromotions.filter(p => p.isActive).length,
        totalUsage: comboPromotions.reduce((sum, p) => sum + p.usageCount, 0),
        promotionStats: comboStats
      },
      reactivationOffers: {
        totalOffers: reactivationOffers.length,
        activeOffers: reactivationOffers.filter(o => o.isActive).length,
        totalUsage: reactivationOffers.reduce((sum, o) => sum + o.usageCount, 0),
        averageSuccessRate: reactivationOffers.reduce((sum, o) => sum + (o.successRate || 0), 0) / reactivationOffers.length,
        offerStats: reactivationStats
      }
    };
  }

  // ==================== INITIALIZATION ====================

  private initializeSampleData(): void {
    // Sample customer profiles (amounts in INR)
    this.customerProfiles.set('CUST-001', {
      customerId: 'CUST-001',
      customerName: 'Alice Johnson',
      currentTier: CustomerTier.GOLD,
      loyaltyPoints: 103125, // Converted from 1250 USD
      totalSpent: 701250, // Converted from 8500 USD to INR
      orderHistory: [
        {
          orderId: 'ORD-001',
          orderDate: new Date('2025-07-15'),
          totalAmount: 206250, // Converted from 2500 USD to INR
          currency: 'INR',
          itemCount: 5,
          categories: ['Electronics', 'Accessories'],
          appliedDiscounts: []
        }
      ],
      lastOrderDate: new Date('2025-07-15'),
      joinDate: new Date('2024-01-15'),
      activityStatus: ActivityStatus.ACTIVE,
      tierProgress: this.calculateTierProgress(CustomerTier.GOLD, 701250),
      preferences: {
        preferredCategories: ['Electronics', 'Accessories'],
        priceRange: { min: 0, max: 5000 },
        communicationPreferences: { email: true, sms: true, push: false },
        seasonalInterests: ['black-friday', 'cyber-monday']
      }
    });

    // Sample combo promotion
    this.comboPromotions.set('COMBO-001', {
      promotionId: 'COMBO-001',
      promotionName: 'Tech Bundle Deal',
      description: 'Buy laptop + mouse + keyboard together and save 15%',
      requiredProducts: [
        { productId: 'LAPTOP-001', productName: 'Gaming Laptop', quantity: 1, category: 'Electronics' },
        { productId: 'MOUSE-001', productName: 'Gaming Mouse', quantity: 1, category: 'Accessories' },
        { productId: 'KEYBOARD-001', productName: 'Gaming Keyboard', quantity: 1, category: 'Accessories' }
      ],
      discountType: PromotionType.PERCENTAGE,
      discountValue: 15,
      maxDiscount: 500,
      isActive: true,
      validFrom: new Date('2025-08-01'),
      validTo: new Date('2025-08-31'),
      applicableCustomerTiers: [CustomerTier.SILVER, CustomerTier.GOLD, CustomerTier.PLATINUM, CustomerTier.DIAMOND],
      minimumQuantities: {
        'LAPTOP-001': 1,
        'MOUSE-001': 1,
        'KEYBOARD-001': 1
      },
      usageLimit: 100,
      usageCount: 0
    });

    // Sample volume rebate
    this.volumeRebates.set('VOLUME-001', {
      rebateId: 'VOLUME-001',
      rebateName: 'Office Supplies Volume Rebate',
      description: 'Volume-based rebates for office supplies',
      volumeTiers: [
        { tierLevel: 1, minimumVolume: 50, maximumVolume: 99, rebatePercentage: 5, description: 'Tier 1: 5% rebate' },
        { tierLevel: 2, minimumVolume: 100, maximumVolume: 199, rebatePercentage: 8, description: 'Tier 2: 8% rebate' },
        { tierLevel: 3, minimumVolume: 200, rebatePercentage: 12, description: 'Tier 3: 12% rebate' }
      ],
      calculationPeriod: 'quarterly',
      applicableProducts: ['PAPER-001', 'PEN-001', 'FOLDER-001'],
      applicableCategories: ['Office Supplies'],
      customerTiers: [CustomerTier.SILVER, CustomerTier.GOLD, CustomerTier.PLATINUM, CustomerTier.DIAMOND],
      isActive: true,
      validFrom: new Date('2025-01-01'),
      validTo: new Date('2025-12-31')
    });

    // Sample reactivation offer
    this.reactivationOffers.set('REACT-001', {
      offerId: 'REACT-001',
      offerName: 'Welcome Back Special',
      description: 'We miss you! Come back with 20% off your next order',
      targetActivityStatus: [ActivityStatus.DORMANT, ActivityStatus.CHURNED],
      inactivityThresholdDays: 60,
      discountType: PromotionType.PERCENTAGE,
      discountValue: 20,
      maxDiscount: 100,
      validityDays: 30,
      personalizedMessage: 'We noticed you haven\'t been around. Here\'s a special offer just for you!',
      incentives: [
        { type: 'discount', value: 20, description: '20% off your next order' },
        { type: 'free_shipping', value: 0, description: 'Free shipping on any order' },
        { type: 'loyalty_points', value: 100, description: 'Bonus 100 loyalty points' }
      ],
      isActive: true,
      successRate: 25,
      usageCount: 0
    });

    logger.info('Sample dynamic pricing data initialized');
  }

  // Currency formatting utilities
  public formatCurrency(amount: number, currency: string = DEFAULT_CURRENCY): string {
    if (currency === 'INR') {
      return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return `${currency} ${amount.toFixed(2)}`;
  }

  public parseAmount(amountString: string): { amount: number; currency: string } {
    // Handle INR format: ₹1,23,456.78
    if (amountString.includes('₹')) {
      const amount = parseFloat(amountString.replace(/[₹,]/g, ''));
      return { amount, currency: 'INR' };
    }
    
    // Handle other currency formats
    const parts = amountString.split(' ');
    if (parts.length === 2) {
      return { amount: parseFloat(parts[1]), currency: parts[0] };
    }
    
    return { amount: parseFloat(amountString), currency: DEFAULT_CURRENCY };
  }
}
