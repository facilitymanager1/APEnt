import { v4 as uuidv4 } from 'uuid';

// Simple logger for this service
const createServiceLogger = (service: string) => ({
  info: (message: string, meta?: any) => console.log(`[${service}] INFO:`, message, meta || ''),
  error: (message: string, meta?: any) => console.error(`[${service}] ERROR:`, message, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[${service}] WARN:`, message, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[${service}] DEBUG:`, message, meta || '')
});

const logger = createServiceLogger('crm-lead-scoring');

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface LeadScoringFeatures {
  frequency: {
    interactionCount: number;
    daysSinceLastInteraction: number;
    interactionTrend: 'increasing' | 'stable' | 'decreasing';
  };
  orderValue: {
    totalOrderValue: number;
    averageOrderValue: number;
    orderCount: number;
    largestOrderValue: number;
    recentOrderTrend: 'increasing' | 'stable' | 'decreasing';
  };
  paymentTimeliness: {
    averagePaymentDays: number;
    onTimePaymentRate: number; // Percentage (0-100)
    latePaymentCount: number;
    creditRating: 'excellent' | 'good' | 'fair' | 'poor';
  };
  engagement: {
    emailOpenRate: number; // Percentage (0-100)
    emailClickRate: number; // Percentage (0-100)
    websiteVisits: number;
    documentDownloads: number;
    responseRate: number; // Percentage (0-100)
    socialEngagement: number;
  };
  demographic: {
    companySize: 'startup' | 'small' | 'medium' | 'large' | 'enterprise';
    industry: string;
    decisionMakerLevel: 'individual' | 'manager' | 'director' | 'executive' | 'c-level';
    budget: 'low' | 'medium' | 'high' | 'enterprise';
  };
  behavioral: {
    pageViewDepth: number;
    sessionDuration: number; // in minutes
    featureUsage: number; // Number of different features used
    supportTickets: number;
    referralCount: number;
  };
}

export interface LeadScoringWeights {
  frequency: number;
  orderValue: number;
  paymentTimeliness: number;
  engagement: number;
  demographic: number;
  behavioral: number;
}

export interface LeadScore {
  leadId: string;
  compositeScore: number; // 0-100
  confidence: number; // 0-100
  scoreBreakdown: {
    frequency: {
      score: number;
      weight: number;
      contribution: number;
    };
    orderValue: {
      score: number;
      weight: number;
      contribution: number;
    };
    paymentTimeliness: {
      score: number;
      weight: number;
      contribution: number;
    };
    engagement: {
      score: number;
      weight: number;
      contribution: number;
    };
    demographic: {
      score: number;
      weight: number;
      contribution: number;
    };
    behavioral: {
      score: number;
      weight: number;
      contribution: number;
    };
  };
  features: LeadScoringFeatures;
  calculatedAt: Date;
  riskFactors: string[];
  opportunities: string[];
  recommendedActions: string[];
}

export interface TopPotentialLead {
  leadId: string;
  name: string;
  company: string;
  email: string;
  phone?: string;
  compositeScore: number;
  scoreGrade: 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D';
  potentialValue: number;
  conversionProbability: number;
  timeToConversion: number; // estimated days
  primaryStrengths: string[];
  keyRisks: string[];
  nextBestAction: string;
  assignedTo?: string;
  lastContact: Date;
  createdAt: Date;
}

export interface LeadScoringAnalytics {
  totalLeadsScored: number;
  averageScore: number;
  scoreDistribution: {
    'A+': number; // 90-100
    'A': number;  // 80-89
    'B+': number; // 70-79
    'B': number;  // 60-69
    'C+': number; // 50-59
    'C': number;  // 40-49
    'D': number;  // 0-39
  };
  topPerformingFeatures: string[];
  conversionRateByScore: {
    grade: string;
    conversionRate: number;
    sampleSize: number;
  }[];
  trendsOverTime: {
    date: string;
    averageScore: number;
    totalScored: number;
  }[];
}

// ============================================================================
// LEAD SCORING SERVICE
// ============================================================================

export class LeadScoringService {
  private static instance: LeadScoringService;
  private leadScores = new Map<string, LeadScore>();
  private scoringWeights: LeadScoringWeights;
  private conversionData = new Map<string, { converted: boolean; conversionDate?: Date; revenue?: number }>();

  constructor() {
    // Default scoring weights (can be configured)
    this.scoringWeights = {
      frequency: 0.20,      // 20% - How often they interact
      orderValue: 0.25,     // 25% - Financial potential
      paymentTimeliness: 0.15, // 15% - Payment reliability
      engagement: 0.20,     // 20% - How engaged they are
      demographic: 0.10,    // 10% - Company profile fit
      behavioral: 0.10      // 10% - Usage behavior
    };

    this.initializeSampleData();
  }

  public static getInstance(): LeadScoringService {
    if (!LeadScoringService.instance) {
      LeadScoringService.instance = new LeadScoringService();
    }
    return LeadScoringService.instance;
  }

  /**
   * Calculate lead score based on features
   */
  async calculateLeadScore(leadId: string, features: LeadScoringFeatures): Promise<LeadScore> {
    try {
      // Calculate individual feature scores
      const frequencyScore = this.calculateFrequencyScore(features.frequency);
      const orderValueScore = this.calculateOrderValueScore(features.orderValue);
      const paymentTimelinessScore = this.calculatePaymentTimelinessScore(features.paymentTimeliness);
      const engagementScore = this.calculateEngagementScore(features.engagement);
      const demographicScore = this.calculateDemographicScore(features.demographic);
      const behavioralScore = this.calculateBehavioralScore(features.behavioral);

      // Calculate weighted composite score
      const compositeScore = Math.round(
        (frequencyScore * this.scoringWeights.frequency) +
        (orderValueScore * this.scoringWeights.orderValue) +
        (paymentTimelinessScore * this.scoringWeights.paymentTimeliness) +
        (engagementScore * this.scoringWeights.engagement) +
        (demographicScore * this.scoringWeights.demographic) +
        (behavioralScore * this.scoringWeights.behavioral)
      );

      // Calculate confidence based on data completeness
      const confidence = this.calculateConfidence(features);

      // Identify risk factors and opportunities
      const riskFactors = this.identifyRiskFactors(features);
      const opportunities = this.identifyOpportunities(features);
      const recommendedActions = this.generateRecommendedActions(features, compositeScore);

      const leadScore: LeadScore = {
        leadId,
        compositeScore,
        confidence,
        scoreBreakdown: {
          frequency: {
            score: frequencyScore,
            weight: this.scoringWeights.frequency,
            contribution: frequencyScore * this.scoringWeights.frequency
          },
          orderValue: {
            score: orderValueScore,
            weight: this.scoringWeights.orderValue,
            contribution: orderValueScore * this.scoringWeights.orderValue
          },
          paymentTimeliness: {
            score: paymentTimelinessScore,
            weight: this.scoringWeights.paymentTimeliness,
            contribution: paymentTimelinessScore * this.scoringWeights.paymentTimeliness
          },
          engagement: {
            score: engagementScore,
            weight: this.scoringWeights.engagement,
            contribution: engagementScore * this.scoringWeights.engagement
          },
          demographic: {
            score: demographicScore,
            weight: this.scoringWeights.demographic,
            contribution: demographicScore * this.scoringWeights.demographic
          },
          behavioral: {
            score: behavioralScore,
            weight: this.scoringWeights.behavioral,
            contribution: behavioralScore * this.scoringWeights.behavioral
          }
        },
        features,
        calculatedAt: new Date(),
        riskFactors,
        opportunities,
        recommendedActions
      };

      this.leadScores.set(leadId, leadScore);

      logger.info('Lead score calculated', {
        leadId,
        compositeScore,
        confidence,
        topContributors: this.getTopContributors(leadScore.scoreBreakdown)
      });

      return leadScore;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to calculate lead score', { leadId, error: errorMessage });
      throw new Error(`Failed to calculate lead score: ${errorMessage}`);
    }
  }

  /**
   * Get top potential leads
   */
  async getTopPotentialLeads(limit: number = 20, minScore: number = 70): Promise<TopPotentialLead[]> {
    try {
      const allScores = Array.from(this.leadScores.values());
      
      // Filter by minimum score and sort by composite score
      const topScores = allScores
        .filter(score => score.compositeScore >= minScore && score.confidence >= 70)
        .sort((a, b) => b.compositeScore - a.compositeScore)
        .slice(0, limit);

      const topLeads: TopPotentialLead[] = topScores.map(score => ({
        leadId: score.leadId,
        name: this.getLeadName(score.leadId),
        company: this.getLeadCompany(score.leadId),
        email: this.getLeadEmail(score.leadId),
        phone: this.getLeadPhone(score.leadId),
        compositeScore: score.compositeScore,
        scoreGrade: this.getScoreGrade(score.compositeScore),
        potentialValue: this.calculatePotentialValue(score),
        conversionProbability: this.calculateConversionProbability(score.compositeScore),
        timeToConversion: this.estimateTimeToConversion(score),
        primaryStrengths: this.identifyPrimaryStrengths(score),
        keyRisks: score.riskFactors.slice(0, 3),
        nextBestAction: this.determineNextBestAction(score),
        assignedTo: this.getAssignedSalesperson(score.leadId),
        lastContact: this.getLastContactDate(score.leadId),
        createdAt: score.calculatedAt
      }));

      logger.info('Retrieved top potential leads', {
        totalLeads: topLeads.length,
        averageScore: Math.round(topLeads.reduce((sum, lead) => sum + lead.compositeScore, 0) / topLeads.length),
        scoreRange: {
          highest: topLeads[0]?.compositeScore || 0,
          lowest: topLeads[topLeads.length - 1]?.compositeScore || 0
        }
      });

      return topLeads;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to get top potential leads', { error: errorMessage });
      throw new Error(`Failed to get top potential leads: ${errorMessage}`);
    }
  }

  /**
   * Get lead scoring analytics
   */
  async getLeadScoringAnalytics(): Promise<LeadScoringAnalytics> {
    try {
      const allScores = Array.from(this.leadScores.values());
      const totalLeads = allScores.length;
      const averageScore = totalLeads > 0 
        ? Math.round(allScores.reduce((sum, score) => sum + score.compositeScore, 0) / totalLeads)
        : 0;

      // Calculate score distribution
      const scoreDistribution = {
        'A+': allScores.filter(s => s.compositeScore >= 90).length,
        'A': allScores.filter(s => s.compositeScore >= 80 && s.compositeScore < 90).length,
        'B+': allScores.filter(s => s.compositeScore >= 70 && s.compositeScore < 80).length,
        'B': allScores.filter(s => s.compositeScore >= 60 && s.compositeScore < 70).length,
        'C+': allScores.filter(s => s.compositeScore >= 50 && s.compositeScore < 60).length,
        'C': allScores.filter(s => s.compositeScore >= 40 && s.compositeScore < 50).length,
        'D': allScores.filter(s => s.compositeScore < 40).length
      };

      // Identify top performing features
      const featureAverages = this.calculateFeatureAverages(allScores);
      const topPerformingFeatures = Object.entries(featureAverages)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 3)
        .map(([feature]) => feature);

      // Calculate conversion rates by score grade
      const conversionRateByScore = this.calculateConversionRatesByGrade();

      // Generate trends (mock data for last 30 days)
      const trendsOverTime = this.generateTrendsData();

      const analytics: LeadScoringAnalytics = {
        totalLeadsScored: totalLeads,
        averageScore,
        scoreDistribution,
        topPerformingFeatures,
        conversionRateByScore,
        trendsOverTime
      };

      logger.info('Generated lead scoring analytics', {
        totalLeads,
        averageScore,
        topGrades: Object.entries(scoreDistribution)
          .filter(([, count]) => count > 0)
          .slice(0, 3)
      });

      return analytics;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to get lead scoring analytics', { error: errorMessage });
      throw new Error(`Failed to get lead scoring analytics: ${errorMessage}`);
    }
  }

  /**
   * Update scoring weights
   */
  async updateScoringWeights(newWeights: Partial<LeadScoringWeights>): Promise<LeadScoringWeights> {
    try {
      this.scoringWeights = { ...this.scoringWeights, ...newWeights };
      
      // Ensure weights sum to 1.0
      const totalWeight = Object.values(this.scoringWeights).reduce((sum, weight) => sum + weight, 0);
      if (Math.abs(totalWeight - 1.0) > 0.01) {
        throw new Error(`Weights must sum to 1.0, current sum: ${totalWeight}`);
      }

      logger.info('Updated scoring weights', { newWeights: this.scoringWeights });
      return this.scoringWeights;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to update scoring weights', { error: errorMessage });
      throw new Error(`Failed to update scoring weights: ${errorMessage}`);
    }
  }

  /**
   * Get lead score by ID
   */
  async getLeadScore(leadId: string): Promise<LeadScore | null> {
    return this.leadScores.get(leadId) || null;
  }

  /**
   * Recalculate all lead scores
   */
  async recalculateAllScores(): Promise<{ processed: number; succeeded: number; failed: number }> {
    let processed = 0;
    let succeeded = 0;
    let failed = 0;

    try {
      const leadIds = Array.from(this.leadScores.keys());
      
      for (const leadId of leadIds) {
        try {
          processed++;
          const existingScore = this.leadScores.get(leadId);
          if (existingScore) {
            await this.calculateLeadScore(leadId, existingScore.features);
            succeeded++;
          }
        } catch (error) {
          failed++;
          logger.error('Failed to recalculate score for lead', { leadId, error });
        }
      }

      logger.info('Recalculated all lead scores', { processed, succeeded, failed });
      return { processed, succeeded, failed };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to recalculate all scores', { error: errorMessage });
      throw new Error(`Failed to recalculate all scores: ${errorMessage}`);
    }
  }

  // ============================================================================
  // PRIVATE HELPER METHODS
  // ============================================================================

  private calculateFrequencyScore(frequency: LeadScoringFeatures['frequency']): number {
    let score = 0;

    // Interaction count (0-40 points)
    score += Math.min(frequency.interactionCount * 2, 40);

    // Recency bonus/penalty (0-30 points)
    if (frequency.daysSinceLastInteraction <= 7) score += 30;
    else if (frequency.daysSinceLastInteraction <= 14) score += 20;
    else if (frequency.daysSinceLastInteraction <= 30) score += 10;
    else if (frequency.daysSinceLastInteraction > 90) score -= 10;

    // Trend bonus/penalty (0-30 points)
    if (frequency.interactionTrend === 'increasing') score += 30;
    else if (frequency.interactionTrend === 'stable') score += 15;
    else score -= 10;

    return Math.max(0, Math.min(100, score));
  }

  private calculateOrderValueScore(orderValue: LeadScoringFeatures['orderValue']): number {
    let score = 0;

    // Total order value (0-40 points)
    if (orderValue.totalOrderValue > 100000) score += 40;
    else if (orderValue.totalOrderValue > 50000) score += 30;
    else if (orderValue.totalOrderValue > 25000) score += 20;
    else if (orderValue.totalOrderValue > 10000) score += 10;

    // Average order value (0-30 points)
    if (orderValue.averageOrderValue > 20000) score += 30;
    else if (orderValue.averageOrderValue > 10000) score += 20;
    else if (orderValue.averageOrderValue > 5000) score += 10;

    // Order frequency (0-30 points)
    score += Math.min(orderValue.orderCount * 3, 30);

    // Recent trend
    if (orderValue.recentOrderTrend === 'increasing') score += 20;
    else if (orderValue.recentOrderTrend === 'stable') score += 10;
    else score -= 10;

    return Math.max(0, Math.min(100, score));
  }

  private calculatePaymentTimelinessScore(payment: LeadScoringFeatures['paymentTimeliness']): number {
    let score = 0;

    // On-time payment rate (0-50 points)
    score += payment.onTimePaymentRate * 0.5;

    // Average payment days (0-30 points)
    if (payment.averagePaymentDays <= 15) score += 30;
    else if (payment.averagePaymentDays <= 30) score += 20;
    else if (payment.averagePaymentDays <= 45) score += 10;
    else score -= 10;

    // Credit rating (0-20 points)
    switch (payment.creditRating) {
      case 'excellent': score += 20; break;
      case 'good': score += 15; break;
      case 'fair': score += 5; break;
      case 'poor': score -= 10; break;
    }

    // Late payment penalty
    score -= payment.latePaymentCount * 5;

    return Math.max(0, Math.min(100, score));
  }

  private calculateEngagementScore(engagement: LeadScoringFeatures['engagement']): number {
    let score = 0;

    // Email engagement (0-30 points)
    score += (engagement.emailOpenRate * 0.15) + (engagement.emailClickRate * 0.15);

    // Website activity (0-25 points)
    score += Math.min(engagement.websiteVisits * 2, 15);
    score += Math.min(engagement.documentDownloads * 5, 10);

    // Response rate (0-25 points)
    score += engagement.responseRate * 0.25;

    // Social engagement (0-20 points)
    score += Math.min(engagement.socialEngagement * 2, 20);

    return Math.max(0, Math.min(100, score));
  }

  private calculateDemographicScore(demo: LeadScoringFeatures['demographic']): number {
    let score = 50; // Base score

    // Company size
    switch (demo.companySize) {
      case 'enterprise': score += 30; break;
      case 'large': score += 20; break;
      case 'medium': score += 10; break;
      case 'small': score += 0; break;
      case 'startup': score -= 10; break;
    }

    // Decision maker level
    switch (demo.decisionMakerLevel) {
      case 'c-level': score += 25; break;
      case 'executive': score += 20; break;
      case 'director': score += 15; break;
      case 'manager': score += 5; break;
      case 'individual': score -= 5; break;
    }

    // Budget level
    switch (demo.budget) {
      case 'enterprise': score += 20; break;
      case 'high': score += 15; break;
      case 'medium': score += 5; break;
      case 'low': score -= 10; break;
    }

    return Math.max(0, Math.min(100, score));
  }

  private calculateBehavioralScore(behavior: LeadScoringFeatures['behavioral']): number {
    let score = 0;

    // Page view depth (0-25 points)
    score += Math.min(behavior.pageViewDepth * 3, 25);

    // Session duration (0-25 points)
    score += Math.min(behavior.sessionDuration * 0.5, 25);

    // Feature usage (0-25 points)
    score += Math.min(behavior.featureUsage * 5, 25);

    // Support engagement (0-15 points)
    score += Math.min(behavior.supportTickets * 3, 15);

    // Referrals (0-10 points)
    score += Math.min(behavior.referralCount * 10, 10);

    return Math.max(0, Math.min(100, score));
  }

  private calculateConfidence(features: LeadScoringFeatures): number {
    let dataPoints = 0;
    let totalPoints = 0;

    // Check frequency data completeness
    if (features.frequency.interactionCount > 0) dataPoints += 2;
    if (features.frequency.daysSinceLastInteraction >= 0) dataPoints += 1;
    totalPoints += 3;

    // Check order value data
    if (features.orderValue.orderCount > 0) dataPoints += 3;
    if (features.orderValue.totalOrderValue > 0) dataPoints += 2;
    totalPoints += 5;

    // Check payment data
    if (features.paymentTimeliness.onTimePaymentRate >= 0) dataPoints += 2;
    if (features.paymentTimeliness.averagePaymentDays > 0) dataPoints += 1;
    totalPoints += 3;

    // Check engagement data
    if (features.engagement.emailOpenRate >= 0) dataPoints += 1;
    if (features.engagement.websiteVisits > 0) dataPoints += 1;
    if (features.engagement.responseRate >= 0) dataPoints += 1;
    totalPoints += 3;

    // Check demographic data
    if (features.demographic.companySize) dataPoints += 1;
    if (features.demographic.decisionMakerLevel) dataPoints += 1;
    totalPoints += 2;

    return Math.round((dataPoints / totalPoints) * 100);
  }

  private identifyRiskFactors(features: LeadScoringFeatures): string[] {
    const risks: string[] = [];

    if (features.frequency.daysSinceLastInteraction > 60) {
      risks.push('Extended period of inactivity');
    }
    if (features.frequency.interactionTrend === 'decreasing') {
      risks.push('Declining engagement trend');
    }
    if (features.paymentTimeliness.onTimePaymentRate < 70) {
      risks.push('Poor payment history');
    }
    if (features.paymentTimeliness.creditRating === 'poor') {
      risks.push('Poor credit rating');
    }
    if (features.engagement.responseRate < 20) {
      risks.push('Low response rate to communications');
    }
    if (features.orderValue.recentOrderTrend === 'decreasing') {
      risks.push('Decreasing order values');
    }

    return risks;
  }

  private identifyOpportunities(features: LeadScoringFeatures): string[] {
    const opportunities: string[] = [];

    if (features.frequency.interactionTrend === 'increasing') {
      opportunities.push('Growing engagement - prime for upselling');
    }
    if (features.orderValue.recentOrderTrend === 'increasing') {
      opportunities.push('Increasing order values indicate growth');
    }
    if (features.engagement.websiteVisits > 10) {
      opportunities.push('High website engagement suggests interest');
    }
    if (features.demographic.decisionMakerLevel === 'c-level') {
      opportunities.push('Direct access to decision makers');
    }
    if (features.behavioral.referralCount > 0) {
      opportunities.push('Active referrer - leverage for testimonials');
    }

    return opportunities;
  }

  private generateRecommendedActions(features: LeadScoringFeatures, score: number): string[] {
    const actions: string[] = [];

    if (score >= 80) {
      actions.push('Priority follow-up within 24 hours');
      actions.push('Schedule executive meeting');
      actions.push('Prepare detailed proposal');
    } else if (score >= 60) {
      actions.push('Regular follow-up within 3 days');
      actions.push('Share relevant case studies');
      actions.push('Invite to product demo');
    } else if (score >= 40) {
      actions.push('Nurture with valuable content');
      actions.push('Re-engage with special offers');
      actions.push('Gather more qualification data');
    } else {
      actions.push('Add to long-term nurture campaign');
      actions.push('Monitor for re-engagement signals');
    }

    // Add specific actions based on weaknesses
    if (features.engagement.emailOpenRate < 30) {
      actions.push('Improve email subject lines and timing');
    }
    if (features.frequency.daysSinceLastInteraction > 30) {
      actions.push('Re-engagement campaign needed');
    }

    return actions;
  }

  private getTopContributors(breakdown: any): string[] {
    return Object.entries(breakdown)
      .map(([feature, data]: [string, any]) => ({ feature, contribution: data.contribution }))
      .sort((a, b) => b.contribution - a.contribution)
      .slice(0, 3)
      .map(item => item.feature);
  }

  private getScoreGrade(score: number): 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D' {
    if (score >= 90) return 'A+';
    if (score >= 80) return 'A';
    if (score >= 70) return 'B+';
    if (score >= 60) return 'B';
    if (score >= 50) return 'C+';
    if (score >= 40) return 'C';
    return 'D';
  }

  private calculatePotentialValue(score: LeadScore): number {
    const baseValue = score.features.orderValue.averageOrderValue || 10000;
    const multiplier = score.compositeScore / 100;
    return Math.round(baseValue * multiplier * 3); // 3x potential multiplier
  }

  private calculateConversionProbability(score: number): number {
    // Sigmoid function for conversion probability
    return Math.round(1 / (1 + Math.exp(-(score - 50) / 15)) * 100);
  }

  private estimateTimeToConversion(score: LeadScore): number {
    const baseTime = 90; // 90 days base
    const scoreFactor = (100 - score.compositeScore) / 100;
    const engagementFactor = score.features.frequency.interactionTrend === 'increasing' ? 0.7 : 1.0;
    
    return Math.round(baseTime * scoreFactor * engagementFactor);
  }

  private identifyPrimaryStrengths(score: LeadScore): string[] {
    const strengths: string[] = [];
    const breakdown = score.scoreBreakdown;

    if (breakdown.orderValue.score >= 80) strengths.push('High order value');
    if (breakdown.engagement.score >= 80) strengths.push('Strong engagement');
    if (breakdown.paymentTimeliness.score >= 80) strengths.push('Reliable payments');
    if (breakdown.frequency.score >= 80) strengths.push('Frequent interactions');
    if (breakdown.demographic.score >= 80) strengths.push('Ideal demographic fit');

    return strengths.slice(0, 3);
  }

  private determineNextBestAction(score: LeadScore): string {
    if (score.compositeScore >= 85) return 'Schedule immediate sales call';
    if (score.compositeScore >= 70) return 'Send personalized proposal';
    if (score.compositeScore >= 55) return 'Invite to product demonstration';
    if (score.compositeScore >= 40) return 'Share relevant case studies';
    return 'Add to nurture campaign';
  }

  // Mock data helpers (in production, these would query actual database)
  private getLeadName(leadId: string): string {
    const names = ['John Smith', 'Sarah Johnson', 'Mike Chen', 'Emily Davis', 'Robert Wilson'];
    return names[parseInt(leadId.slice(-1)) % names.length] || 'Unknown Lead';
  }

  private getLeadCompany(leadId: string): string {
    const companies = ['TechCorp Inc', 'Global Solutions Ltd', 'Innovation Systems', 'Future Tech Co', 'Digital Dynamics'];
    return companies[parseInt(leadId.slice(-1)) % companies.length] || 'Unknown Company';
  }

  private getLeadEmail(leadId: string): string {
    const name = this.getLeadName(leadId).toLowerCase().replace(' ', '.');
    const company = this.getLeadCompany(leadId).toLowerCase().replace(/[^a-z]/g, '');
    return `${name}@${company}.com`;
  }

  private getLeadPhone(leadId: string): string | undefined {
    return Math.random() > 0.3 ? `+1-555-${String(Math.floor(Math.random() * 900) + 100)}-${String(Math.floor(Math.random() * 9000) + 1000)}` : undefined;
  }

  private getAssignedSalesperson(leadId: string): string | undefined {
    const salespeople = ['Alice Johnson', 'Bob Smith', 'Carol Davis', 'David Wilson'];
    return Math.random() > 0.2 ? salespeople[parseInt(leadId.slice(-1)) % salespeople.length] : undefined;
  }

  private getLastContactDate(leadId: string): Date {
    const daysAgo = Math.floor(Math.random() * 30);
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    return date;
  }

  private calculateFeatureAverages(scores: LeadScore[]): Record<string, number> {
    if (scores.length === 0) return {};

    const averages: Record<string, number> = {};
    const features = ['frequency', 'orderValue', 'paymentTimeliness', 'engagement', 'demographic', 'behavioral'];

    features.forEach(feature => {
      const total = scores.reduce((sum, score) => sum + (score.scoreBreakdown as any)[feature].score, 0);
      averages[feature] = Math.round(total / scores.length);
    });

    return averages;
  }

  private calculateConversionRatesByGrade(): { grade: string; conversionRate: number; sampleSize: number }[] {
    // Mock conversion data
    return [
      { grade: 'A+', conversionRate: 85, sampleSize: 20 },
      { grade: 'A', conversionRate: 65, sampleSize: 35 },
      { grade: 'B+', conversionRate: 45, sampleSize: 50 },
      { grade: 'B', conversionRate: 30, sampleSize: 40 },
      { grade: 'C+', conversionRate: 18, sampleSize: 25 },
      { grade: 'C', conversionRate: 8, sampleSize: 15 },
      { grade: 'D', conversionRate: 2, sampleSize: 10 }
    ];
  }

  private generateTrendsData(): { date: string; averageScore: number; totalScored: number }[] {
    const trends = [];
    const today = new Date();
    
    for (let i = 29; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      
      trends.push({
        date: date.toISOString().split('T')[0],
        averageScore: Math.round(60 + Math.random() * 25),
        totalScored: Math.round(5 + Math.random() * 15)
      });
    }
    
    return trends;
  }

  private initializeSampleData(): void {
    // Initialize some sample lead scores for demonstration
    const sampleFeatures: LeadScoringFeatures[] = [
      {
        frequency: {
          interactionCount: 25,
          daysSinceLastInteraction: 5,
          interactionTrend: 'increasing'
        },
        orderValue: {
          totalOrderValue: 75000,
          averageOrderValue: 15000,
          orderCount: 5,
          largestOrderValue: 25000,
          recentOrderTrend: 'increasing'
        },
        paymentTimeliness: {
          averagePaymentDays: 18,
          onTimePaymentRate: 92,
          latePaymentCount: 1,
          creditRating: 'excellent'
        },
        engagement: {
          emailOpenRate: 85,
          emailClickRate: 35,
          websiteVisits: 45,
          documentDownloads: 8,
          responseRate: 78,
          socialEngagement: 12
        },
        demographic: {
          companySize: 'large',
          industry: 'Technology',
          decisionMakerLevel: 'c-level',
          budget: 'high'
        },
        behavioral: {
          pageViewDepth: 15,
          sessionDuration: 25,
          featureUsage: 8,
          supportTickets: 2,
          referralCount: 3
        }
      },
      // Add more sample data...
    ];

    // Calculate sample scores
    sampleFeatures.forEach((features, index) => {
      const leadId = `lead-${index + 1}`;
      this.calculateLeadScore(leadId, features).catch(error => {
        logger.error('Failed to initialize sample lead score', { leadId, error });
      });
    });

    logger.info('Lead Scoring Service initialized', {
      sampleDataLoaded: sampleFeatures.length,
      weights: this.scoringWeights
    });
  }
}
