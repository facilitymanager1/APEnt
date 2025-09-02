import { logger } from '../lib/common';
import * as cron from 'node-cron';
import _ from 'lodash';
import {
  FailurePoint,
  FailureType,
  SeverityLevel,
  RCATrend,
  TrendType,
  SOPRecommendation,
  RCAAlert,
  AlertType,
  RCAAnalysisResult,
  RCAEngineConfig,
  ResolutionStatus,
  RecommendationPriority,
  AlertStatus,
  TrendCorrelation,
  TrendPrediction
} from '../types/rca';

export class RCAEngine {
  private static instance: RCAEngine;
  private config: RCAEngineConfig;
  private failurePoints: Map<string, FailurePoint> = new Map();
  private trends: Map<string, RCATrend> = new Map();
  private recommendations: Map<string, SOPRecommendation> = new Map();
  private alerts: Map<string, RCAAlert> = new Map();
  private analysisRunning = false;

  private constructor() {
    this.config = this.getDefaultConfig();
    this.initializeCronJobs();
    logger.info('RCA Engine initialized');
  }

  public static getInstance(): RCAEngine {
    if (!RCAEngine.instance) {
      RCAEngine.instance = new RCAEngine();
    }
    return RCAEngine.instance;
  }

  private getDefaultConfig(): RCAEngineConfig {
    return {
      analysis: {
        lookbackPeriod: 30,
        trendDetectionWindow: 7,
        minimumFrequency: 3,
        confidenceThreshold: 0.7
      },
      alerts: {
        enableRealtime: true,
        aggregationWindow: 15,
        escalationDelay: 60
      },
      recommendations: {
        autoGenerate: true,
        minImpactThreshold: 1000,
        maxRecommendations: 10
      }
    };
  }

  private initializeCronJobs(): void {
    // Run analysis every hour
    cron.schedule('0 * * * *', () => {
      this.runPeriodicAnalysis().catch(error => {
        logger.error('Error in periodic RCA analysis:', error);
      });
    });

    // Daily trend analysis
    cron.schedule('0 6 * * *', () => {
      this.analyzeTrends().catch(error => {
        logger.error('Error in trend analysis:', error);
      });
    });

    // Weekly SOP recommendations
    cron.schedule('0 9 * * 1', () => {
      this.generateSOPRecommendations().catch(error => {
        logger.error('Error generating SOP recommendations:', error);
      });
    });
  }

  public async recordFailure(failure: Partial<FailurePoint>): Promise<string> {
    const failureId = this.generateId();
    const now = new Date();

    const existingFailure = this.findSimilarFailure(failure);
    
    if (existingFailure) {
      // Update existing failure point
      existingFailure.frequency += 1;
      existingFailure.lastOccurrence = now;
      existingFailure.impactScore = this.calculateImpactScore(existingFailure);
      
      logger.info(`Updated existing failure point: ${existingFailure.id}`);
      
      // Check for real-time alerts
      await this.checkRealTimeAlerts(existingFailure);
      
      return existingFailure.id;
    } else {
      // Create new failure point
      const newFailure: FailurePoint = {
        id: failureId,
        type: failure.type || FailureType.SYSTEM_ERROR,
        category: failure.category || 'unknown',
        description: failure.description || '',
        severity: failure.severity || SeverityLevel.MEDIUM,
        frequency: 1,
        firstOccurrence: now,
        lastOccurrence: now,
        affectedSystems: failure.affectedSystems || [],
        metadata: failure.metadata || {},
        rootCauses: failure.rootCauses || [],
        impactScore: 0,
        resolutionStatus: ResolutionStatus.OPEN
      };

      newFailure.impactScore = this.calculateImpactScore(newFailure);
      this.failurePoints.set(failureId, newFailure);
      
      // Check for real-time alerts
      await this.checkRealTimeAlerts(newFailure);
      
      logger.info(`Recorded new failure point: ${failureId}`);
      return failureId;
    }
  }

  private findSimilarFailure(failure: Partial<FailurePoint>): FailurePoint | undefined {
    return Array.from(this.failurePoints.values()).find(existing => 
      existing.type === failure.type &&
      existing.category === failure.category &&
      this.calculateSimilarity(existing.description, failure.description || '') > 0.8
    );
  }

  private calculateSimilarity(str1: string, str2: string): number {
    // Simple similarity calculation - in production, use more sophisticated NLP
    const words1 = str1.toLowerCase().split(/\s+/);
    const words2 = str2.toLowerCase().split(/\s+/);
    const intersection = _.intersection(words1, words2);
    const union = _.union(words1, words2);
    return union.length > 0 ? intersection.length / union.length : 0;
  }

  private calculateImpactScore(failure: FailurePoint): number {
    let score = 0;

    // Frequency impact (0-30 points)
    score += Math.min(failure.frequency * 2, 30);

    // Severity impact (0-40 points)
    const severityScores = {
      [SeverityLevel.CRITICAL]: 40,
      [SeverityLevel.HIGH]: 30,
      [SeverityLevel.MEDIUM]: 20,
      [SeverityLevel.LOW]: 10
    };
    score += severityScores[failure.severity];

    // System impact (0-20 points)
    score += Math.min(failure.affectedSystems.length * 5, 20);

    // Recency impact (0-10 points)
    const daysSinceLastOccurrence = (Date.now() - failure.lastOccurrence.getTime()) / (1000 * 60 * 60 * 24);
    score += Math.max(10 - daysSinceLastOccurrence, 0);

    return Math.round(score);
  }

  private async checkRealTimeAlerts(failure: FailurePoint): Promise<void> {
    const alerts: RCAAlert[] = [];

    // Frequency threshold alert
    if (failure.frequency >= 5 && failure.frequency % 5 === 0) {
      alerts.push(this.createAlert({
        type: AlertType.THRESHOLD_BREACH,
        severity: failure.severity,
        title: `High Frequency Failure Detected`,
        description: `${failure.type} has occurred ${failure.frequency} times`,
        triggerConditions: [{
          condition: 'frequency_threshold',
          threshold: 5,
          timeframe: '1h',
          triggered: true,
          triggeredAt: new Date()
        }],
        affectedSystems: failure.affectedSystems,
        recommendations: this.getQuickRecommendations(failure)
      }));
    }

    // Critical severity immediate alert
    if (failure.severity === SeverityLevel.CRITICAL) {
      alerts.push(this.createAlert({
        type: AlertType.CRITICAL_FAILURE,
        severity: SeverityLevel.CRITICAL,
        title: `Critical Failure Detected`,
        description: `Critical failure in ${failure.category}: ${failure.description}`,
        triggerConditions: [{
          condition: 'critical_severity',
          threshold: 1,
          timeframe: 'immediate',
          triggered: true,
          triggeredAt: new Date()
        }],
        affectedSystems: failure.affectedSystems,
        recommendations: this.getCriticalRecommendations(failure)
      }));
    }

    // Store alerts
    for (const alert of alerts) {
      this.alerts.set(alert.id, alert);
      logger.warn(`RCA Alert created: ${alert.title}`);
    }
  }

  private async runPeriodicAnalysis(): Promise<RCAAnalysisResult> {
    if (this.analysisRunning) {
      logger.info('RCA analysis already running, skipping');
      return this.getLastAnalysisResult();
    }

    this.analysisRunning = true;
    logger.info('Starting periodic RCA analysis');

    try {
      // Clean old data
      this.cleanupOldData();

      // Analyze patterns
      await this.analyzeFailurePatterns();

      // Detect trends
      await this.analyzeTrends();

      // Generate recommendations
      if (this.config.recommendations.autoGenerate) {
        await this.generateSOPRecommendations();
      }

      const result = this.generateAnalysisResult();
      logger.info(`RCA analysis completed. Found ${result.topFailurePoints.length} failure points, ${result.significantTrends.length} trends`);

      return result;
    } finally {
      this.analysisRunning = false;
    }
  }

  private cleanupOldData(): void {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.config.analysis.lookbackPeriod);

    // Remove old failure points that haven't occurred recently
    for (const [id, failure] of this.failurePoints.entries()) {
      if (failure.lastOccurrence < cutoffDate && failure.resolutionStatus === ResolutionStatus.CLOSED) {
        this.failurePoints.delete(id);
      }
    }

    // Clean up resolved alerts older than 7 days
    const alertCutoff = new Date();
    alertCutoff.setDate(alertCutoff.getDate() - 7);
    
    for (const [id, alert] of this.alerts.entries()) {
      if (alert.resolvedAt && alert.resolvedAt < alertCutoff) {
        this.alerts.delete(id);
      }
    }
  }

  private async analyzeFailurePatterns(): Promise<void> {
    const failures = Array.from(this.failurePoints.values());
    const patterns = new Map<string, FailurePoint[]>();

    // Group by type and category
    for (const failure of failures) {
      const key = `${failure.type}_${failure.category}`;
      if (!patterns.has(key)) {
        patterns.set(key, []);
      }
      patterns.get(key)!.push(failure);
    }

    // Analyze each pattern
    for (const [pattern, patternFailures] of patterns.entries()) {
      if (patternFailures.length >= this.config.analysis.minimumFrequency) {
        await this.analyzeSinglePattern(pattern, patternFailures);
      }
    }
  }

  private async analyzeSinglePattern(pattern: string, failures: FailurePoint[]): Promise<void> {
    const totalOccurrences = failures.reduce((sum, f) => sum + f.frequency, 0);
    
    if (totalOccurrences < this.config.analysis.minimumFrequency) {
      return;
    }

    // Check for increasing trend
    const recentFailures = failures.filter(f => {
      const daysSince = (Date.now() - f.lastOccurrence.getTime()) / (1000 * 60 * 60 * 24);
      return daysSince <= this.config.analysis.trendDetectionWindow;
    });

    const recentCount = recentFailures.reduce((sum, f) => sum + f.frequency, 0);
    const historicalAvg = totalOccurrences / this.config.analysis.lookbackPeriod;
    const recentAvg = recentCount / this.config.analysis.trendDetectionWindow;

    if (recentAvg > historicalAvg * 1.5) {
      // Increasing trend detected
      await this.createTrendAlert(pattern, failures, TrendType.INCREASING);
    }
  }

  private async createTrendAlert(pattern: string, failures: FailurePoint[], trendType: TrendType): Promise<void> {
    const alert = this.createAlert({
      type: AlertType.TREND_DETECTION,
      severity: this.determineTrendSeverity(failures),
      title: `${trendType.charAt(0).toUpperCase() + trendType.slice(1)} Trend Detected`,
      description: `Pattern "${pattern}" showing ${trendType} trend with ${failures.length} related failures`,
      triggerConditions: [{
        condition: 'trend_detection',
        threshold: 1.5,
        timeframe: `${this.config.analysis.trendDetectionWindow}d`,
        triggered: true,
        triggeredAt: new Date()
      }],
      affectedSystems: _.uniq(failures.flatMap(f => f.affectedSystems)),
      recommendations: this.getTrendRecommendations(pattern, failures)
    });

    this.alerts.set(alert.id, alert);
  }

  private determineTrendSeverity(failures: FailurePoint[]): SeverityLevel {
    const maxSeverity = failures.reduce((max, f) => {
      const severityValues = {
        [SeverityLevel.LOW]: 1,
        [SeverityLevel.MEDIUM]: 2,
        [SeverityLevel.HIGH]: 3,
        [SeverityLevel.CRITICAL]: 4
      };
      return Math.max(max, severityValues[f.severity]);
    }, 0);

    const severityMap = {
      1: SeverityLevel.LOW,
      2: SeverityLevel.MEDIUM,
      3: SeverityLevel.HIGH,
      4: SeverityLevel.CRITICAL
    };

    return severityMap[maxSeverity as keyof typeof severityMap] || SeverityLevel.MEDIUM;
  }

  private async analyzeTrends(): Promise<void> {
    const failures = Array.from(this.failurePoints.values());
    const trendGroups = _.groupBy(failures, f => f.type);

    for (const [type, typeFailures] of Object.entries(trendGroups)) {
      const trend = await this.detectTrend(type as FailureType, typeFailures);
      if (trend) {
        this.trends.set(trend.id, trend);
      }
    }
  }

  private async detectTrend(failureType: FailureType, failures: FailurePoint[]): Promise<RCATrend | null> {
    if (failures.length < 3) return null;

    const timeSeriesData = this.createTimeSeries(failures);
    const trendAnalysis = this.analyzeTrendDirection(timeSeriesData);

    if (trendAnalysis.confidence < this.config.analysis.confidenceThreshold) {
      return null;
    }

    const trendId = this.generateId();
    const now = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - this.config.analysis.lookbackPeriod);

    return {
      id: trendId,
      pattern: `${failureType}_trend`,
      failureTypes: [failureType],
      trendType: trendAnalysis.type,
      confidence: trendAnalysis.confidence,
      timeframe: {
        start: startDate,
        end: now
      },
      frequency: {
        count: failures.reduce((sum, f) => sum + f.frequency, 0),
        rate: trendAnalysis.rate,
        acceleration: trendAnalysis.acceleration
      },
      impact: this.calculateTrendImpact(failures),
      correlations: await this.findCorrelations(failureType, failures),
      predictions: this.generatePredictions(trendAnalysis)
    };
  }

  private createTimeSeries(failures: FailurePoint[]): Array<{ date: Date; count: number }> {
    const series: Array<{ date: Date; count: number }> = [];
    const now = new Date();
    
    for (let i = this.config.analysis.lookbackPeriod; i >= 0; i--) {
      const date = new Date();
      date.setDate(now.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const dayFailures = failures.filter(f => {
        const fDate = new Date(f.lastOccurrence);
        fDate.setHours(0, 0, 0, 0);
        return fDate.getTime() === date.getTime();
      });
      
      const count = dayFailures.reduce((sum, f) => sum + f.frequency, 0);
      series.push({ date, count });
    }
    
    return series;
  }

  private analyzeTrendDirection(timeSeries: Array<{ date: Date; count: number }>): {
    type: TrendType;
    confidence: number;
    rate: number;
    acceleration: number;
  } {
    const values = timeSeries.map(d => d.count);
    const n = values.length;
    
    if (n < 3) {
      return { type: TrendType.STABLE, confidence: 0, rate: 0, acceleration: 0 };
    }

    // Calculate linear trend
    const sumX = n * (n - 1) / 2;
    const sumY = values.reduce((a, b) => a + b, 0);
    const sumXY = values.reduce((sum, y, x) => sum + x * y, 0);
    const sumXX = n * (n - 1) * (2 * n - 1) / 6;

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    // Calculate R-squared for confidence
    const yMean = sumY / n;
    const totalSumSquares = values.reduce((sum, y) => sum + Math.pow(y - yMean, 2), 0);
    const residualSumSquares = values.reduce((sum, y, x) => {
      const predicted = slope * x + intercept;
      return sum + Math.pow(y - predicted, 2);
    }, 0);

    const rSquared = 1 - (residualSumSquares / totalSumSquares);
    const confidence = Math.max(0, Math.min(1, rSquared));

    // Determine trend type
    let trendType: TrendType;
    if (Math.abs(slope) < 0.1) {
      trendType = TrendType.STABLE;
    } else if (slope > 0) {
      trendType = TrendType.INCREASING;
    } else {
      trendType = TrendType.DECREASING;
    }

    // Calculate acceleration (second derivative)
    const acceleration = this.calculateAcceleration(values);

    return {
      type: trendType,
      confidence,
      rate: slope,
      acceleration
    };
  }

  private calculateAcceleration(values: number[]): number {
    if (values.length < 3) return 0;
    
    const n = values.length;
    const firstHalf = values.slice(0, Math.floor(n / 2));
    const secondHalf = values.slice(Math.ceil(n / 2));
    
    const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
    
    return secondAvg - firstAvg;
  }

  private calculateTrendImpact(failures: FailurePoint[]): {
    financialImpact: number;
    operationalImpact: number;
    customerImpact: number;
  } {
    const totalImpact = failures.reduce((sum, f) => sum + f.impactScore, 0);
    
    // Estimate financial impact based on failure type and frequency
    const financialImpact = failures.reduce((sum, f) => {
      let cost = 0;
      switch (f.type) {
        case FailureType.INVOICE_REVISION:
          cost = f.frequency * 500; // ₹500 per revision
          break;
        case FailureType.INCENTIVE_REVERSAL:
          cost = f.frequency * 2000; // ₹2000 per reversal
          break;
        case FailureType.PAYMENT_FAILURE:
          cost = f.frequency * 1000; // ₹1000 per failure
          break;
        default:
          cost = f.frequency * 200; // Default cost
      }
      return sum + cost;
    }, 0);

    return {
      financialImpact,
      operationalImpact: totalImpact * 0.7, // 70% of total impact
      customerImpact: totalImpact * 0.5 // 50% of total impact
    };
  }

  private async findCorrelations(failureType: FailureType, failures: FailurePoint[]): Promise<TrendCorrelation[]> {
    const correlations: TrendCorrelation[] = [];
    
    // Find correlations with other failure types
    const allFailures = Array.from(this.failurePoints.values());
    const otherTypes = _.uniq(allFailures.map(f => f.type)).filter(t => t !== failureType);
    
    for (const otherType of otherTypes) {
      const otherFailures = allFailures.filter(f => f.type === otherType);
      const correlation = this.calculateCorrelation(failures, otherFailures);
      
      if (Math.abs(correlation) > 0.3) { // Significant correlation
        correlations.push({
          factor: otherType,
          correlation,
          significance: Math.abs(correlation)
        });
      }
    }
    
    return correlations.sort((a, b) => b.significance - a.significance);
  }

  private calculateCorrelation(failures1: FailurePoint[], failures2: FailurePoint[]): number {
    // Simplified correlation calculation based on timing
    const times1 = failures1.map(f => f.lastOccurrence.getTime());
    const times2 = failures2.map(f => f.lastOccurrence.getTime());
    
    if (times1.length === 0 || times2.length === 0) return 0;
    
    // Count co-occurrences within 24 hours
    let coOccurrences = 0;
    const timeWindow = 24 * 60 * 60 * 1000; // 24 hours
    
    for (const time1 of times1) {
      for (const time2 of times2) {
        if (Math.abs(time1 - time2) <= timeWindow) {
          coOccurrences++;
        }
      }
    }
    
    const maxPossible = Math.min(times1.length, times2.length);
    return maxPossible > 0 ? coOccurrences / maxPossible : 0;
  }

  private generatePredictions(trendAnalysis: any): TrendPrediction[] {
    const predictions: TrendPrediction[] = [];
    
    if (trendAnalysis.type === TrendType.INCREASING) {
      predictions.push({
        timeframe: '7 days',
        likelihood: trendAnalysis.confidence,
        expectedFrequency: Math.ceil(trendAnalysis.rate * 7),
        recommendedActions: [
          'Implement preventive measures',
          'Increase monitoring',
          'Review affected processes'
        ]
      });
      
      predictions.push({
        timeframe: '30 days',
        likelihood: trendAnalysis.confidence * 0.8,
        expectedFrequency: Math.ceil(trendAnalysis.rate * 30),
        recommendedActions: [
          'Process redesign may be required',
          'Consider additional resources',
          'Implement automated solutions'
        ]
      });
    }
    
    return predictions;
  }

  private async generateSOPRecommendations(): Promise<void> {
    const failures = Array.from(this.failurePoints.values());
    const highImpactFailures = failures.filter(f => f.impactScore >= 50);
    
    const recommendations = new Map<string, SOPRecommendation>();
    
    // Generate recommendations by failure type
    const typeGroups = _.groupBy(highImpactFailures, f => f.type);
    
    for (const [type, typeFailures] of Object.entries(typeGroups)) {
      const recommendation = this.generateTypeRecommendation(type as FailureType, typeFailures);
      if (recommendation) {
        recommendations.set(recommendation.id, recommendation);
      }
    }
    
    // Generate recommendations by root cause
    const causeGroups = _.groupBy(highImpactFailures, f => f.rootCauses[0] || 'unknown');
    
    for (const [cause, causeFailures] of Object.entries(causeGroups)) {
      if (causeFailures.length >= 3) {
        const recommendation = this.generateCauseRecommendation(cause, causeFailures);
        if (recommendation) {
          recommendations.set(recommendation.id, recommendation);
        }
      }
    }
    
    // Store top recommendations
    const sortedRecommendations = Array.from(recommendations.values())
      .sort((a, b) => b.estimatedImpact.roi - a.estimatedImpact.roi)
      .slice(0, this.config.recommendations.maxRecommendations);
    
    for (const rec of sortedRecommendations) {
      this.recommendations.set(rec.id, rec);
    }
  }

  private generateTypeRecommendation(type: FailureType, failures: FailurePoint[]): SOPRecommendation | null {
    const totalImpact = failures.reduce((sum, f) => sum + f.impactScore, 0);
    if (totalImpact < this.config.recommendations.minImpactThreshold) {
      return null;
    }

    const recId = this.generateId();
    const now = new Date();
    
    let recommendation: Partial<SOPRecommendation> = {
      id: recId,
      category: 'Process Improvement',
      targetedFailures: failures.map(f => f.id),
      status: 'proposed' as any,
      createdAt: now,
      updatedAt: now
    };

    switch (type) {
      case FailureType.INVOICE_REVISION:
        recommendation = {
          ...recommendation,
          title: 'Optimize Invoice Validation Process',
          description: 'Implement automated validation checks to reduce invoice revision requirements',
          priority: RecommendationPriority.HIGH,
          implementation: {
            steps: [
              'Analyze common revision reasons',
              'Implement pre-validation rules',
              'Add real-time validation feedback',
              'Train users on best practices',
              'Monitor revision rates'
            ],
            timeframe: '4-6 weeks',
            resources: ['Development Team', 'Process Analyst', 'Training Coordinator'],
            dependencies: ['Invoice System Update', 'User Training Program']
          },
          metrics: {
            successCriteria: [
              'Reduce invoice revisions by 60%',
              'Improve first-time accuracy to 95%',
              'Decrease processing time by 30%'
            ],
            kpis: ['Revision Rate', 'Processing Time', 'User Satisfaction']
          }
        };
        break;

      case FailureType.INCENTIVE_REVERSAL:
        recommendation = {
          ...recommendation,
          title: 'Enhance Incentive Calculation Accuracy',
          description: 'Implement robust calculation engine and approval workflow for incentives',
          priority: RecommendationPriority.CRITICAL,
          implementation: {
            steps: [
              'Review calculation logic',
              'Implement automated validation',
              'Add multi-level approval workflow',
              'Create calculation audit trail',
              'Implement real-time monitoring'
            ],
            timeframe: '6-8 weeks',
            resources: ['Development Team', 'Business Analyst', 'Finance Team'],
            dependencies: ['Incentive System Upgrade', 'Workflow Engine Setup']
          },
          metrics: {
            successCriteria: [
              'Reduce incentive reversals by 80%',
              'Achieve 99% calculation accuracy',
              'Implement full audit trail'
            ],
            kpis: ['Reversal Rate', 'Calculation Accuracy', 'Audit Compliance']
          }
        };
        break;

      default:
        recommendation = {
          ...recommendation,
          title: `Improve ${type.replace('_', ' ')} Process`,
          description: `General improvements to reduce ${type} failures`,
          priority: RecommendationPriority.MEDIUM,
          implementation: {
            steps: ['Analyze root causes', 'Design improvements', 'Implement changes', 'Monitor results'],
            timeframe: '2-4 weeks',
            resources: ['Process Team'],
            dependencies: []
          },
          metrics: {
            successCriteria: [`Reduce ${type} failures by 50%`],
            kpis: ['Failure Rate']
          }
        };
    }

    // Calculate estimated impact
    const reductionPercentage = this.getExpectedReduction(type);
    const costSavings = totalImpact * (reductionPercentage / 100) * 100; // ₹100 per impact point
    const implementationCost = this.getImplementationCost(type);
    const roi = implementationCost > 0 ? (costSavings - implementationCost) / implementationCost : 0;

    recommendation.estimatedImpact = {
      reductionPercentage,
      costSavings,
      implementationCost,
      roi
    };

    return recommendation as SOPRecommendation;
  }

  private generateCauseRecommendation(cause: string, failures: FailurePoint[]): SOPRecommendation | null {
    if (cause === 'unknown' || failures.length < 3) return null;

    const recId = this.generateId();
    const totalImpact = failures.reduce((sum, f) => sum + f.impactScore, 0);
    
    return {
      id: recId,
      title: `Address Root Cause: ${cause}`,
      description: `Systematic approach to eliminate recurring issues caused by ${cause}`,
      category: 'Root Cause Mitigation',
      priority: RecommendationPriority.HIGH,
      targetedFailures: failures.map(f => f.id),
      estimatedImpact: {
        reductionPercentage: 70,
        costSavings: totalImpact * 0.7 * 150, // ₹150 per impact point
        implementationCost: 50000, // ₹50,000 base cost
        roi: 2.1
      },
      implementation: {
        steps: [
          `Detailed analysis of ${cause}`,
          'Design preventive measures',
          'Implement systematic controls',
          'Monitor effectiveness',
          'Continuous improvement'
        ],
        timeframe: '4-6 weeks',
        resources: ['Process Team', 'Subject Matter Expert'],
        dependencies: ['Root Cause Analysis', 'Management Approval']
      },
      metrics: {
        successCriteria: [
          `Eliminate ${cause} as primary root cause`,
          'Reduce related failures by 70%',
          'Implement monitoring controls'
        ],
        kpis: ['Root Cause Frequency', 'Related Failure Rate', 'Control Effectiveness']
      },
      status: 'proposed' as any,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  private getExpectedReduction(type: FailureType): number {
    const reductionMap = {
      [FailureType.INVOICE_REVISION]: 60,
      [FailureType.INCENTIVE_REVERSAL]: 80,
      [FailureType.PAYMENT_FAILURE]: 50,
      [FailureType.VALIDATION_ERROR]: 70,
      [FailureType.APPROVAL_TIMEOUT]: 40,
      [FailureType.SYSTEM_ERROR]: 30,
      [FailureType.INTEGRATION_FAILURE]: 45,
      [FailureType.COMPLIANCE_VIOLATION]: 85,
      [FailureType.DATA_INCONSISTENCY]: 65,
      [FailureType.WORKFLOW_BOTTLENECK]: 55
    };
    
    return reductionMap[type] || 40;
  }

  private getImplementationCost(type: FailureType): number {
    const costMap = {
      [FailureType.INVOICE_REVISION]: 75000,
      [FailureType.INCENTIVE_REVERSAL]: 150000,
      [FailureType.PAYMENT_FAILURE]: 100000,
      [FailureType.VALIDATION_ERROR]: 50000,
      [FailureType.APPROVAL_TIMEOUT]: 25000,
      [FailureType.SYSTEM_ERROR]: 80000,
      [FailureType.INTEGRATION_FAILURE]: 120000,
      [FailureType.COMPLIANCE_VIOLATION]: 200000,
      [FailureType.DATA_INCONSISTENCY]: 60000,
      [FailureType.WORKFLOW_BOTTLENECK]: 40000
    };
    
    return costMap[type] || 50000;
  }

  private createAlert(alertData: Partial<RCAAlert>): RCAAlert {
    return {
      id: this.generateId(),
      type: alertData.type || AlertType.THRESHOLD_BREACH,
      severity: alertData.severity || SeverityLevel.MEDIUM,
      title: alertData.title || '',
      description: alertData.description || '',
      triggerConditions: alertData.triggerConditions || [],
      affectedSystems: alertData.affectedSystems || [],
      recommendations: alertData.recommendations || [],
      actionable: true,
      escalationRules: [
        { level: 1, timeThreshold: 60, assignee: 'operations-team', actions: ['notify'] },
        { level: 2, timeThreshold: 180, assignee: 'manager', actions: ['escalate', 'notify'] },
        { level: 3, timeThreshold: 360, assignee: 'director', actions: ['urgent-escalate'] }
      ],
      status: AlertStatus.ACTIVE,
      createdAt: new Date(),
      metadata: alertData.metadata || {}
    };
  }

  private getQuickRecommendations(failure: FailurePoint): string[] {
    switch (failure.type) {
      case FailureType.INVOICE_REVISION:
        return [
          'Review invoice validation rules',
          'Check data quality at source',
          'Verify approval workflows'
        ];
      case FailureType.INCENTIVE_REVERSAL:
        return [
          'Validate calculation parameters',
          'Review eligibility criteria',
          'Check for duplicate processing'
        ];
      default:
        return [
          'Investigate root cause',
          'Check system logs',
          'Review recent changes'
        ];
    }
  }

  private getCriticalRecommendations(failure: FailurePoint): string[] {
    return [
      'Immediate investigation required',
      'Escalate to senior management',
      'Consider system rollback if needed',
      'Implement emergency monitoring',
      ...this.getQuickRecommendations(failure)
    ];
  }

  private getTrendRecommendations(pattern: string, failures: FailurePoint[]): string[] {
    return [
      'Analyze trend root causes',
      'Implement preventive measures',
      'Increase monitoring frequency',
      'Review affected processes',
      'Consider process redesign'
    ];
  }

  private generateAnalysisResult(): RCAAnalysisResult {
    const failures = Array.from(this.failurePoints.values());
    const trends = Array.from(this.trends.values());
    const recommendations = Array.from(this.recommendations.values());
    const alerts = Array.from(this.alerts.values()).filter(a => a.status === AlertStatus.ACTIVE);

    const criticalFailures = failures.filter(f => f.severity === SeverityLevel.CRITICAL);
    const topFailures = failures
      .sort((a, b) => b.impactScore - a.impactScore)
      .slice(0, 10);

    const significantTrends = trends
      .filter(t => t.confidence >= this.config.analysis.confidenceThreshold)
      .sort((a, b) => b.impact.financialImpact - a.impact.financialImpact)
      .slice(0, 5);

    const healthScore = this.calculateSystemHealthScore(failures, trends, alerts);

    return {
      summary: {
        totalFailures: failures.length,
        criticalFailures: criticalFailures.length,
        trendsIdentified: significantTrends.length,
        recommendationsGenerated: recommendations.length,
        alertsCreated: alerts.length,
        analysisDate: new Date()
      },
      topFailurePoints: topFailures,
      significantTrends,
      recommendations: recommendations.slice(0, 5),
      activeAlerts: alerts,
      metrics: {
        systemHealthScore: healthScore,
        improvementOpportunities: recommendations.length,
        riskLevel: this.calculateRiskLevel(failures, alerts),
        nextAnalysisDate: new Date(Date.now() + 60 * 60 * 1000) // Next hour
      }
    };
  }

  private calculateSystemHealthScore(failures: FailurePoint[], trends: RCATrend[], alerts: RCAAlert[]): number {
    let score = 100;

    // Deduct for active failures
    const recentFailures = failures.filter(f => {
      const daysSince = (Date.now() - f.lastOccurrence.getTime()) / (1000 * 60 * 60 * 24);
      return daysSince <= 7;
    });

    score -= recentFailures.length * 2;

    // Deduct for high-impact trends
    const badTrends = trends.filter(t => 
      t.trendType === TrendType.INCREASING && 
      t.impact.financialImpact > 10000
    );
    score -= badTrends.length * 10;

    // Deduct for active alerts
    score -= alerts.filter(a => a.severity === SeverityLevel.CRITICAL).length * 15;
    score -= alerts.filter(a => a.severity === SeverityLevel.HIGH).length * 10;
    score -= alerts.filter(a => a.severity === SeverityLevel.MEDIUM).length * 5;

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  private calculateRiskLevel(failures: FailurePoint[], alerts: RCAAlert[]): SeverityLevel {
    const criticalAlerts = alerts.filter(a => a.severity === SeverityLevel.CRITICAL);
    const highAlerts = alerts.filter(a => a.severity === SeverityLevel.HIGH);
    const criticalFailures = failures.filter(f => f.severity === SeverityLevel.CRITICAL);

    if (criticalAlerts.length > 0 || criticalFailures.length >= 3) {
      return SeverityLevel.CRITICAL;
    }
    if (highAlerts.length >= 2 || criticalFailures.length >= 1) {
      return SeverityLevel.HIGH;
    }
    if (highAlerts.length >= 1 || alerts.length >= 5) {
      return SeverityLevel.MEDIUM;
    }
    return SeverityLevel.LOW;
  }

  private getLastAnalysisResult(): RCAAnalysisResult {
    return this.generateAnalysisResult();
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Public API methods
  public async getAnalysisResult(): Promise<RCAAnalysisResult> {
    return this.generateAnalysisResult();
  }

  public async getFailurePoints(filters?: any): Promise<FailurePoint[]> {
    let failures = Array.from(this.failurePoints.values());

    if (filters) {
      if (filters.type) {
        failures = failures.filter(f => f.type === filters.type);
      }
      if (filters.severity) {
        failures = failures.filter(f => f.severity === filters.severity);
      }
      if (filters.status) {
        failures = failures.filter(f => f.resolutionStatus === filters.status);
      }
      if (filters.minImpact) {
        failures = failures.filter(f => f.impactScore >= filters.minImpact);
      }
    }

    return failures.sort((a, b) => b.impactScore - a.impactScore);
  }

  public async getTrends(filters?: any): Promise<RCATrend[]> {
    let trends = Array.from(this.trends.values());

    if (filters) {
      if (filters.type) {
        trends = trends.filter(t => t.trendType === filters.type);
      }
      if (filters.minConfidence) {
        trends = trends.filter(t => t.confidence >= filters.minConfidence);
      }
    }

    return trends.sort((a, b) => b.confidence - a.confidence);
  }

  public async getRecommendations(filters?: any): Promise<SOPRecommendation[]> {
    let recommendations = Array.from(this.recommendations.values());

    if (filters) {
      if (filters.priority) {
        recommendations = recommendations.filter(r => r.priority === filters.priority);
      }
      if (filters.status) {
        recommendations = recommendations.filter(r => r.status === filters.status);
      }
    }

    return recommendations.sort((a, b) => b.estimatedImpact.roi - a.estimatedImpact.roi);
  }

  public async getAlerts(filters?: any): Promise<RCAAlert[]> {
    let alerts = Array.from(this.alerts.values());

    if (filters) {
      if (filters.status) {
        alerts = alerts.filter(a => a.status === filters.status);
      }
      if (filters.severity) {
        alerts = alerts.filter(a => a.severity === filters.severity);
      }
      if (filters.type) {
        alerts = alerts.filter(a => a.type === filters.type);
      }
    }

    return alerts.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  public async acknowledgeAlert(alertId: string, userId: string): Promise<void> {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.status = AlertStatus.ACKNOWLEDGED;
      alert.acknowledgedAt = new Date();
      alert.assignee = userId;
      this.alerts.set(alertId, alert);
      logger.info(`Alert ${alertId} acknowledged by ${userId}`);
    }
  }

  public async resolveAlert(alertId: string, userId: string): Promise<void> {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.status = AlertStatus.RESOLVED;
      alert.resolvedAt = new Date();
      this.alerts.set(alertId, alert);
      logger.info(`Alert ${alertId} resolved by ${userId}`);
    }
  }

  public async updateRecommendationStatus(recId: string, status: any, userId: string): Promise<void> {
    const recommendation = this.recommendations.get(recId);
    if (recommendation) {
      recommendation.status = status;
      recommendation.updatedAt = new Date();
      this.recommendations.set(recId, recommendation);
      logger.info(`Recommendation ${recId} status updated to ${status} by ${userId}`);
    }
  }
}
