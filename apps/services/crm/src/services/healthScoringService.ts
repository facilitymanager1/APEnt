import { v4 as uuidv4 } from 'uuid';

// Type definitions
interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  updatedBy?: string;
}

export enum ChurnRisk {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export enum CustomerType {
  INDIVIDUAL = 'individual',
  SMALL_BUSINESS = 'small_business',
  ENTERPRISE = 'enterprise',
  NON_PROFIT = 'non_profit',
  GOVERNMENT = 'government'
}

export interface HealthScoringCriteria {
  engagementWeight: number;        // 0-1
  productUsageWeight: number;      // 0-1
  supportTicketWeight: number;     // 0-1
  paymentHistoryWeight: number;    // 0-1
  contractValueWeight: number;     // 0-1
  recencyWeight: number;          // 0-1
  satisfactionWeight: number;     // 0-1
  feature_adoptionWeight: number; // 0-1
}

export interface CustomerHealthMetrics {
  customerId: string;
  healthScore: number;
  churnRisk: ChurnRisk;
  
  // Individual metric scores (0-100)
  engagementScore: number;
  productUsageScore: number;
  supportScore: number;
  paymentScore: number;
  contractValueScore: number;
  recencyScore: number;
  satisfactionScore: number;
  featureAdoptionScore: number;
  
  // Raw data points
  engagementLevel: number;
  productUsage?: number;
  supportTicketCount: number;
  lastActivityDate: Date;
  contractValue: number;
  paymentHistory: 'excellent' | 'good' | 'poor' | 'delinquent';
  satisfactionRating?: number; // 1-10
  featuresUsed: string[];
  totalFeatures: number;
  
  // Trend indicators
  scoreChangeFromLastMonth: number;
  trendDirection: 'improving' | 'stable' | 'declining';
  
  // Predictions
  churnProbability: number; // 0-1
  estimatedLifetimeValue: number;
  nextBestAction?: string;
  
  lastCalculatedAt: Date;
}

export interface HealthScoreHistory extends BaseEntity {
  customerId: string;
  healthScore: number;
  churnRisk: ChurnRisk;
  calculatedAt: Date;
  factors: Record<string, number>;
  notes?: string;
}

export interface ChurnPredictionModel {
  modelVersion: string;
  accuracy: number;
  features: Array<{
    name: string;
    importance: number;
  }>;
  thresholds: {
    low: number;
    medium: number;
    high: number;
    critical: number;
  };
}

// Simple logger
const createServiceLogger = (service: string) => ({
  info: (message: string, meta?: any) => console.log(`[${service}] INFO:`, message, meta || ''),
  error: (message: string, meta?: any) => console.error(`[${service}] ERROR:`, message, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[${service}] WARN:`, message, meta || '')
});

const logger = createServiceLogger('crm-health-scoring-service');

export interface HealthScoreRequest {
  customerId: string;
  customerType: CustomerType;
  contractValue: number;
  paymentHistory: 'excellent' | 'good' | 'poor' | 'delinquent';
  lastActivityDate: Date;
  engagementLevel: number;
  supportTicketCount: number;
  productUsage?: number;
  satisfactionRating?: number;
  featuresUsed?: string[];
  totalFeatures?: number;
}

export interface BulkHealthScoreRequest {
  customerData: HealthScoreRequest[];
  customCriteria?: Partial<HealthScoringCriteria>;
}

export interface HealthScoreAnalytics {
  totalCustomers: number;
  averageHealthScore: number;
  churnRiskDistribution: Record<ChurnRisk, number>;
  healthScoreDistribution: {
    excellent: number; // 80-100
    good: number;      // 60-79
    fair: number;      // 40-59
    poor: number;      // 20-39
    critical: number;  // 0-19
  };
  topRiskFactors: Array<{
    factor: string;
    impact: number;
    affectedCustomers: number;
  }>;
  improvementOpportunities: Array<{
    customerId: string;
    currentScore: number;
    potentialScore: number;
    recommendedActions: string[];
  }>;
}

export class HealthScoringService {
  private static instance: HealthScoringService;
  private healthMetrics: Map<string, CustomerHealthMetrics> = new Map();
  private scoreHistory: Map<string, HealthScoreHistory[]> = new Map();
  private defaultCriteria: HealthScoringCriteria;
  private churnModel: ChurnPredictionModel;

  public static getInstance(): HealthScoringService {
    if (!HealthScoringService.instance) {
      HealthScoringService.instance = new HealthScoringService();
    }
    return HealthScoringService.instance;
  }

  private constructor() {
    this.defaultCriteria = {
      engagementWeight: 0.20,
      productUsageWeight: 0.15,
      supportTicketWeight: 0.10,
      paymentHistoryWeight: 0.20,
      contractValueWeight: 0.10,
      recencyWeight: 0.15,
      satisfactionWeight: 0.05,
      feature_adoptionWeight: 0.05
    };

    this.churnModel = {
      modelVersion: '1.0.0',
      accuracy: 0.85,
      features: [
        { name: 'engagement_level', importance: 0.25 },
        { name: 'payment_history', importance: 0.20 },
        { name: 'last_activity_recency', importance: 0.18 },
        { name: 'support_ticket_frequency', importance: 0.12 },
        { name: 'product_usage', importance: 0.10 },
        { name: 'contract_value', importance: 0.08 },
        { name: 'satisfaction_score', importance: 0.04 },
        { name: 'feature_adoption', importance: 0.03 }
      ],
      thresholds: {
        low: 80,
        medium: 60,
        high: 40,
        critical: 20
      }
    };

    logger.info('Health Scoring Service initialized', {
      modelVersion: this.churnModel.modelVersion,
      modelAccuracy: this.churnModel.accuracy
    });
  }

  /**
   * Calculate health score for a single customer
   */
  async calculateHealthScore(request: HealthScoreRequest, customCriteria?: Partial<HealthScoringCriteria>): Promise<CustomerHealthMetrics> {
    try {
      const criteria = { ...this.defaultCriteria, ...customCriteria };
      
      // Calculate individual metric scores
      const engagementScore = this.calculateEngagementScore(request.engagementLevel);
      const productUsageScore = this.calculateProductUsageScore(request.productUsage);
      const supportScore = this.calculateSupportScore(request.supportTicketCount);
      const paymentScore = this.calculatePaymentScore(request.paymentHistory);
      const contractValueScore = this.calculateContractValueScore(request.contractValue, request.customerType);
      const recencyScore = this.calculateRecencyScore(request.lastActivityDate);
      const satisfactionScore = this.calculateSatisfactionScore(request.satisfactionRating);
      const featureAdoptionScore = this.calculateFeatureAdoptionScore(
        request.featuresUsed?.length || 0,
        request.totalFeatures || 1
      );

      // Calculate weighted health score
      const healthScore = Math.round(
        (engagementScore * criteria.engagementWeight) +
        (productUsageScore * criteria.productUsageWeight) +
        (supportScore * criteria.supportTicketWeight) +
        (paymentScore * criteria.paymentHistoryWeight) +
        (contractValueScore * criteria.contractValueWeight) +
        (recencyScore * criteria.recencyWeight) +
        (satisfactionScore * criteria.satisfactionWeight) +
        (featureAdoptionScore * criteria.feature_adoptionWeight)
      );

      // Calculate churn risk and probability
      const churnRisk = this.calculateChurnRisk(healthScore);
      const churnProbability = this.calculateChurnProbability(request, healthScore);

      // Get previous metrics for trend calculation
      const previousMetrics = this.healthMetrics.get(request.customerId);
      const scoreChangeFromLastMonth = previousMetrics 
        ? healthScore - previousMetrics.healthScore 
        : 0;

      const trendDirection = this.determineTrendDirection(scoreChangeFromLastMonth);

      const healthMetrics: CustomerHealthMetrics = {
        customerId: request.customerId,
        healthScore,
        churnRisk,
        engagementScore,
        productUsageScore,
        supportScore,
        paymentScore,
        contractValueScore,
        recencyScore,
        satisfactionScore,
        featureAdoptionScore,
        engagementLevel: request.engagementLevel,
        productUsage: request.productUsage,
        supportTicketCount: request.supportTicketCount,
        lastActivityDate: request.lastActivityDate,
        contractValue: request.contractValue,
        paymentHistory: request.paymentHistory,
        satisfactionRating: request.satisfactionRating,
        featuresUsed: request.featuresUsed || [],
        totalFeatures: request.totalFeatures || 0,
        scoreChangeFromLastMonth,
        trendDirection,
        churnProbability,
        estimatedLifetimeValue: this.calculateLifetimeValue(request, healthScore),
        nextBestAction: this.recommendNextBestAction(healthScore, request),
        lastCalculatedAt: new Date()
      };

      // Store current metrics
      this.healthMetrics.set(request.customerId, healthMetrics);

      // Save to history
      await this.saveToHistory(healthMetrics, {
        engagement: engagementScore,
        productUsage: productUsageScore,
        support: supportScore,
        payment: paymentScore,
        contractValue: contractValueScore,
        recency: recencyScore,
        satisfaction: satisfactionScore,
        featureAdoption: featureAdoptionScore
      });

      logger.info('Health score calculated', {
        customerId: request.customerId,
        healthScore,
        churnRisk,
        churnProbability: Math.round(churnProbability * 100),
        trendDirection
      });

      return healthMetrics;
    } catch (error) {
      logger.error('Failed to calculate health score', { error, customerId: request.customerId });
      throw error;
    }
  }

  /**
   * Bulk calculate health scores
   */
  async bulkCalculateHealthScores(request: BulkHealthScoreRequest): Promise<{
    calculated: CustomerHealthMetrics[];
    failed: Array<{ customerId: string; error: string }>;
  }> {
    const calculated: CustomerHealthMetrics[] = [];
    const failed: Array<{ customerId: string; error: string }> = [];

    for (const customerData of request.customerData) {
      try {
        const healthMetrics = await this.calculateHealthScore(customerData, request.customCriteria);
        calculated.push(healthMetrics);
      } catch (error) {
        failed.push({
          customerId: customerData.customerId,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    logger.info('Bulk health score calculation completed', {
      totalRequested: request.customerData.length,
      calculated: calculated.length,
      failed: failed.length
    });

    return { calculated, failed };
  }

  /**
   * Get customer health metrics
   */
  async getHealthMetrics(customerId: string): Promise<CustomerHealthMetrics | null> {
    return this.healthMetrics.get(customerId) || null;
  }

  /**
   * Get customers by churn risk level
   */
  async getCustomersByChurnRisk(riskLevel: ChurnRisk): Promise<CustomerHealthMetrics[]> {
    const customers = Array.from(this.healthMetrics.values())
      .filter(metrics => metrics.churnRisk === riskLevel)
      .sort((a, b) => {
        if (riskLevel === ChurnRisk.CRITICAL || riskLevel === ChurnRisk.HIGH) {
          return a.healthScore - b.healthScore; // Lowest scores first for high risk
        }
        return b.healthScore - a.healthScore; // Highest scores first for low risk
      });

    logger.info('Customers by churn risk retrieved', {
      riskLevel,
      count: customers.length
    });

    return customers;
  }

  /**
   * Get health score history for a customer
   */
  async getHealthScoreHistory(customerId: string, limit = 12): Promise<HealthScoreHistory[]> {
    const history = this.scoreHistory.get(customerId) || [];
    return history
      .sort((a, b) => b.calculatedAt.getTime() - a.calculatedAt.getTime())
      .slice(0, limit);
  }

  /**
   * Generate health score analytics
   */
  async generateAnalytics(): Promise<HealthScoreAnalytics> {
    try {
      const allMetrics = Array.from(this.healthMetrics.values());
      const totalCustomers = allMetrics.length;

      if (totalCustomers === 0) {
        return {
          totalCustomers: 0,
          averageHealthScore: 0,
          churnRiskDistribution: {
            [ChurnRisk.LOW]: 0,
            [ChurnRisk.MEDIUM]: 0,
            [ChurnRisk.HIGH]: 0,
            [ChurnRisk.CRITICAL]: 0
          },
          healthScoreDistribution: {
            excellent: 0,
            good: 0,
            fair: 0,
            poor: 0,
            critical: 0
          },
          topRiskFactors: [],
          improvementOpportunities: []
        };
      }

      // Average health score
      const averageHealthScore = Math.round(
        allMetrics.reduce((sum, metrics) => sum + metrics.healthScore, 0) / totalCustomers
      );

      // Churn risk distribution
      const churnRiskDistribution = {
        [ChurnRisk.LOW]: allMetrics.filter(m => m.churnRisk === ChurnRisk.LOW).length,
        [ChurnRisk.MEDIUM]: allMetrics.filter(m => m.churnRisk === ChurnRisk.MEDIUM).length,
        [ChurnRisk.HIGH]: allMetrics.filter(m => m.churnRisk === ChurnRisk.HIGH).length,
        [ChurnRisk.CRITICAL]: allMetrics.filter(m => m.churnRisk === ChurnRisk.CRITICAL).length
      };

      // Health score distribution
      const healthScoreDistribution = {
        excellent: allMetrics.filter(m => m.healthScore >= 80).length,
        good: allMetrics.filter(m => m.healthScore >= 60 && m.healthScore < 80).length,
        fair: allMetrics.filter(m => m.healthScore >= 40 && m.healthScore < 60).length,
        poor: allMetrics.filter(m => m.healthScore >= 20 && m.healthScore < 40).length,
        critical: allMetrics.filter(m => m.healthScore < 20).length
      };

      // Top risk factors
      const topRiskFactors = this.analyzeRiskFactors(allMetrics);

      // Improvement opportunities
      const improvementOpportunities = this.identifyImprovementOpportunities(allMetrics);

      const analytics: HealthScoreAnalytics = {
        totalCustomers,
        averageHealthScore,
        churnRiskDistribution,
        healthScoreDistribution,
        topRiskFactors,
        improvementOpportunities
      };

      logger.info('Health score analytics generated', {
        totalCustomers,
        averageHealthScore,
        highRiskCustomers: churnRiskDistribution[ChurnRisk.HIGH] + churnRiskDistribution[ChurnRisk.CRITICAL]
      });

      return analytics;
    } catch (error) {
      logger.error('Failed to generate health score analytics', { error });
      throw error;
    }
  }

  /**
   * Update scoring criteria
   */
  async updateScoringCriteria(newCriteria: Partial<HealthScoringCriteria>): Promise<HealthScoringCriteria> {
    // Validate that weights sum to approximately 1.0
    const updatedCriteria = { ...this.defaultCriteria, ...newCriteria };
    const totalWeight = Object.values(updatedCriteria).reduce((sum, weight) => sum + weight, 0);
    
    if (Math.abs(totalWeight - 1.0) > 0.01) {
      throw new Error(`Scoring criteria weights must sum to 1.0, current sum: ${totalWeight}`);
    }

    this.defaultCriteria = updatedCriteria;

    logger.info('Scoring criteria updated', {
      newCriteria: updatedCriteria,
      totalWeight
    });

    return updatedCriteria;
  }

  // Private calculation methods

  private calculateEngagementScore(engagementLevel: number): number {
    // Scale engagement level (0-10) to score (0-100)
    return Math.min(100, Math.max(0, engagementLevel * 10));
  }

  private calculateProductUsageScore(productUsage?: number): number {
    if (productUsage === undefined) return 50; // Neutral score if no data
    // Assume usage is 0-1, scale to 0-100
    return Math.min(100, Math.max(0, productUsage * 100));
  }

  private calculateSupportScore(supportTicketCount: number): number {
    // Fewer tickets = higher score
    if (supportTicketCount === 0) return 100;
    if (supportTicketCount <= 2) return 80;
    if (supportTicketCount <= 5) return 60;
    if (supportTicketCount <= 10) return 40;
    return 20;
  }

  private calculatePaymentScore(paymentHistory: 'excellent' | 'good' | 'poor' | 'delinquent'): number {
    const scores = {
      excellent: 100,
      good: 75,
      poor: 40,
      delinquent: 10
    };
    return scores[paymentHistory];
  }

  private calculateContractValueScore(contractValue: number, customerType: CustomerType): number {
    // Different thresholds based on customer type
    const thresholds = {
      [CustomerType.INDIVIDUAL]: [1000, 5000, 10000],
      [CustomerType.SMALL_BUSINESS]: [10000, 50000, 100000],
      [CustomerType.ENTERPRISE]: [100000, 500000, 1000000],
      [CustomerType.NON_PROFIT]: [5000, 25000, 50000],
      [CustomerType.GOVERNMENT]: [50000, 200000, 500000]
    };

    const [low, medium, high] = thresholds[customerType];
    
    if (contractValue >= high) return 100;
    if (contractValue >= medium) return 75;
    if (contractValue >= low) return 50;
    return 25;
  }

  private calculateRecencyScore(lastActivityDate: Date): number {
    const daysSinceActivity = Math.floor(
      (new Date().getTime() - lastActivityDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    
    if (daysSinceActivity <= 7) return 100;
    if (daysSinceActivity <= 30) return 80;
    if (daysSinceActivity <= 90) return 60;
    if (daysSinceActivity <= 180) return 40;
    return 20;
  }

  private calculateSatisfactionScore(satisfactionRating?: number): number {
    if (satisfactionRating === undefined) return 50; // Neutral if no data
    // Scale 1-10 rating to 0-100 score
    return Math.min(100, Math.max(0, (satisfactionRating - 1) * 11.11));
  }

  private calculateFeatureAdoptionScore(featuresUsed: number, totalFeatures: number): number {
    if (totalFeatures === 0) return 50;
    const adoptionRate = featuresUsed / totalFeatures;
    return Math.min(100, adoptionRate * 100);
  }

  private calculateChurnRisk(healthScore: number): ChurnRisk {
    if (healthScore >= this.churnModel.thresholds.low) return ChurnRisk.LOW;
    if (healthScore >= this.churnModel.thresholds.medium) return ChurnRisk.MEDIUM;
    if (healthScore >= this.churnModel.thresholds.high) return ChurnRisk.HIGH;
    return ChurnRisk.CRITICAL;
  }

  private calculateChurnProbability(request: HealthScoreRequest, healthScore: number): number {
    // Simple logistic-like function based on health score
    const normalizedScore = healthScore / 100;
    return Math.max(0, Math.min(1, 1 - normalizedScore));
  }

  private calculateLifetimeValue(request: HealthScoreRequest, healthScore: number): number {
    // Simple LTV calculation based on contract value and health score
    const monthlyValue = request.contractValue / 12;
    const estimatedLifetimeMonths = Math.max(12, (healthScore / 100) * 36);
    return monthlyValue * estimatedLifetimeMonths;
  }

  private recommendNextBestAction(healthScore: number, request: HealthScoreRequest): string {
    if (healthScore >= 80) {
      return 'Focus on upselling and cross-selling opportunities';
    } else if (healthScore >= 60) {
      return 'Increase engagement through targeted campaigns';
    } else if (healthScore >= 40) {
      return 'Schedule success manager review and support check-in';
    } else {
      return 'Immediate intervention required - executive escalation recommended';
    }
  }

  private determineTrendDirection(scoreChange: number): 'improving' | 'stable' | 'declining' {
    if (scoreChange > 5) return 'improving';
    if (scoreChange < -5) return 'declining';
    return 'stable';
  }

  private async saveToHistory(metrics: CustomerHealthMetrics, factors: Record<string, number>): Promise<void> {
    const historyEntry: HealthScoreHistory = {
      id: uuidv4(),
      customerId: metrics.customerId,
      healthScore: metrics.healthScore,
      churnRisk: metrics.churnRisk,
      calculatedAt: metrics.lastCalculatedAt,
      factors,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const existingHistory = this.scoreHistory.get(metrics.customerId) || [];
    existingHistory.push(historyEntry);
    
    // Keep only last 24 entries
    if (existingHistory.length > 24) {
      existingHistory.splice(0, existingHistory.length - 24);
    }
    
    this.scoreHistory.set(metrics.customerId, existingHistory);
  }

  private analyzeRiskFactors(allMetrics: CustomerHealthMetrics[]): Array<{
    factor: string;
    impact: number;
    affectedCustomers: number;
  }> {
    const riskFactors = [
      {
        factor: 'Low engagement',
        impact: allMetrics.filter(m => m.engagementScore < 50).length / allMetrics.length,
        affectedCustomers: allMetrics.filter(m => m.engagementScore < 50).length
      },
      {
        factor: 'High support tickets',
        impact: allMetrics.filter(m => m.supportScore < 50).length / allMetrics.length,
        affectedCustomers: allMetrics.filter(m => m.supportScore < 50).length
      },
      {
        factor: 'Poor payment history',
        impact: allMetrics.filter(m => m.paymentScore < 50).length / allMetrics.length,
        affectedCustomers: allMetrics.filter(m => m.paymentScore < 50).length
      },
      {
        factor: 'Low activity recency',
        impact: allMetrics.filter(m => m.recencyScore < 50).length / allMetrics.length,
        affectedCustomers: allMetrics.filter(m => m.recencyScore < 50).length
      }
    ];

    return riskFactors
      .filter(factor => factor.affectedCustomers > 0)
      .sort((a, b) => b.impact - a.impact)
      .slice(0, 5);
  }

  private identifyImprovementOpportunities(allMetrics: CustomerHealthMetrics[]): Array<{
    customerId: string;
    currentScore: number;
    potentialScore: number;
    recommendedActions: string[];
  }> {
    return allMetrics
      .filter(m => m.healthScore < 80 && m.healthScore > 20) // Focus on improvable customers
      .map(metrics => {
        const actions: string[] = [];
        let potentialGain = 0;

        if (metrics.engagementScore < 60) {
          actions.push('Increase customer engagement through personalized campaigns');
          potentialGain += 10;
        }
        if (metrics.supportScore < 60) {
          actions.push('Proactive support outreach to address pain points');
          potentialGain += 8;
        }
        if (metrics.recencyScore < 60) {
          actions.push('Re-engagement campaign to increase activity');
          potentialGain += 12;
        }
        if (metrics.featureAdoptionScore < 60) {
          actions.push('Feature adoption training and onboarding');
          potentialGain += 6;
        }

        return {
          customerId: metrics.customerId,
          currentScore: metrics.healthScore,
          potentialScore: Math.min(100, metrics.healthScore + potentialGain),
          recommendedActions: actions
        };
      })
      .filter(opp => opp.recommendedActions.length > 0)
      .sort((a, b) => (b.potentialScore - b.currentScore) - (a.potentialScore - a.currentScore))
      .slice(0, 10);
  }
}
