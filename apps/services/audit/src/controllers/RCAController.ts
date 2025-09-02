import { Request, Response } from 'express';
import { logger } from '../lib/common';
import { RCAEngine } from '../services/RCAEngine';
import {
  FailurePoint,
  FailureType,
  SeverityLevel,
  AlertStatus,
  RecommendationPriority,
  RCADashboardData
} from '../types/rca';

interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
}

export class RCAController {
  private rcaEngine: RCAEngine;

  constructor() {
    this.rcaEngine = RCAEngine.getInstance();
  }

  public async recordFailure(req: AuthRequest, res: Response): Promise<void> {
    try {
      const failureData = req.body;
      
      // Validate required fields
      if (!failureData.type || !failureData.description) {
        res.status(400).json({
          success: false,
          error: 'Missing required fields: type, description'
        });
        return;
      }

      const failureId = await this.rcaEngine.recordFailure(failureData);
      
      logger.info(`Failure recorded: ${failureId}`, {
        type: failureData.type,
        user: req.user?.id
      });

      res.status(201).json({
        success: true,
        data: { failureId },
        message: 'Failure recorded successfully'
      });
    } catch (error) {
      logger.error('Error recording failure:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to record failure'
      });
    }
  }

  public async getAnalysisResult(req: AuthRequest, res: Response): Promise<void> {
    try {
      const result = await this.rcaEngine.getAnalysisResult();
      
      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Error getting analysis result:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get analysis result'
      });
    }
  }

  public async getFailurePoints(req: AuthRequest, res: Response): Promise<void> {
    try {
      const filters = {
        type: req.query.type as FailureType,
        severity: req.query.severity as SeverityLevel,
        status: req.query.status as string,
        minImpact: req.query.minImpact ? parseInt(req.query.minImpact as string) : undefined
      };

      // Remove undefined filters
      Object.keys(filters).forEach(key => {
        if (filters[key as keyof typeof filters] === undefined) {
          delete filters[key as keyof typeof filters];
        }
      });

      const failures = await this.rcaEngine.getFailurePoints(Object.keys(filters).length > 0 ? filters : undefined);
      
      res.json({
        success: true,
        data: {
          failures,
          count: failures.length,
          filters: Object.keys(filters).length > 0 ? filters : null
        }
      });
    } catch (error) {
      logger.error('Error getting failure points:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get failure points'
      });
    }
  }

  public async getTrends(req: AuthRequest, res: Response): Promise<void> {
    try {
      const filters = {
        type: req.query.type as string,
        minConfidence: req.query.minConfidence ? parseFloat(req.query.minConfidence as string) : undefined
      };

      Object.keys(filters).forEach(key => {
        if (filters[key as keyof typeof filters] === undefined) {
          delete filters[key as keyof typeof filters];
        }
      });

      const trends = await this.rcaEngine.getTrends(Object.keys(filters).length > 0 ? filters : undefined);
      
      res.json({
        success: true,
        data: {
          trends,
          count: trends.length,
          filters: Object.keys(filters).length > 0 ? filters : null
        }
      });
    } catch (error) {
      logger.error('Error getting trends:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get trends'
      });
    }
  }

  public async getRecommendations(req: AuthRequest, res: Response): Promise<void> {
    try {
      const filters = {
        priority: req.query.priority as RecommendationPriority,
        status: req.query.status as string
      };

      Object.keys(filters).forEach(key => {
        if (filters[key as keyof typeof filters] === undefined) {
          delete filters[key as keyof typeof filters];
        }
      });

      const recommendations = await this.rcaEngine.getRecommendations(Object.keys(filters).length > 0 ? filters : undefined);
      
      res.json({
        success: true,
        data: {
          recommendations,
          count: recommendations.length,
          filters: Object.keys(filters).length > 0 ? filters : null
        }
      });
    } catch (error) {
      logger.error('Error getting recommendations:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get recommendations'
      });
    }
  }

  public async getAlerts(req: AuthRequest, res: Response): Promise<void> {
    try {
      const filters = {
        status: req.query.status as AlertStatus,
        severity: req.query.severity as SeverityLevel,
        type: req.query.type as string
      };

      Object.keys(filters).forEach(key => {
        if (filters[key as keyof typeof filters] === undefined) {
          delete filters[key as keyof typeof filters];
        }
      });

      const alerts = await this.rcaEngine.getAlerts(Object.keys(filters).length > 0 ? filters : undefined);
      
      res.json({
        success: true,
        data: {
          alerts,
          count: alerts.length,
          filters: Object.keys(filters).length > 0 ? filters : null
        }
      });
    } catch (error) {
      logger.error('Error getting alerts:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get alerts'
      });
    }
  }

  public async acknowledgeAlert(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { alertId } = req.params;
      const userId = req.user?.id;

      if (!userId) {
        res.status(401).json({
          success: false,
          error: 'User authentication required'
        });
        return;
      }

      await this.rcaEngine.acknowledgeAlert(alertId, userId);
      
      logger.info(`Alert acknowledged: ${alertId} by ${userId}`);

      res.json({
        success: true,
        message: 'Alert acknowledged successfully'
      });
    } catch (error) {
      logger.error('Error acknowledging alert:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to acknowledge alert'
      });
    }
  }

  public async resolveAlert(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { alertId } = req.params;
      const userId = req.user?.id;

      if (!userId) {
        res.status(401).json({
          success: false,
          error: 'User authentication required'
        });
        return;
      }

      await this.rcaEngine.resolveAlert(alertId, userId);
      
      logger.info(`Alert resolved: ${alertId} by ${userId}`);

      res.json({
        success: true,
        message: 'Alert resolved successfully'
      });
    } catch (error) {
      logger.error('Error resolving alert:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to resolve alert'
      });
    }
  }

  public async updateRecommendationStatus(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { recommendationId } = req.params;
      const { status } = req.body;
      const userId = req.user?.id;

      if (!userId) {
        res.status(401).json({
          success: false,
          error: 'User authentication required'
        });
        return;
      }

      if (!status) {
        res.status(400).json({
          success: false,
          error: 'Status is required'
        });
        return;
      }

      await this.rcaEngine.updateRecommendationStatus(recommendationId, status, userId);
      
      logger.info(`Recommendation status updated: ${recommendationId} to ${status} by ${userId}`);

      res.json({
        success: true,
        message: 'Recommendation status updated successfully'
      });
    } catch (error) {
      logger.error('Error updating recommendation status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update recommendation status'
      });
    }
  }

  public async getDashboard(req: AuthRequest, res: Response): Promise<void> {
    try {
      const [failures, alerts, trends, recommendations] = await Promise.all([
        this.rcaEngine.getFailurePoints(),
        this.rcaEngine.getAlerts({ status: AlertStatus.ACTIVE }),
        this.rcaEngine.getTrends(),
        this.rcaEngine.getRecommendations({ status: 'proposed' })
      ]);

      const analysisResult = await this.rcaEngine.getAnalysisResult();

      // Calculate dashboard metrics
      const failureDistribution = this.calculateFailureDistribution(failures);
      const trendData = this.calculateTrendData(failures);
      const insights = this.generateInsights(failures, trends);

      const dashboardData: RCADashboardData = {
        overview: {
          totalFailures: failures.length,
          activeAlerts: alerts.length,
          openRecommendations: recommendations.length,
          systemHealthScore: analysisResult.metrics.systemHealthScore,
          trendDirection: this.determineTrendDirection(trendData.failureFrequency)
        },
        failureDistribution,
        trends: trendData,
        insights
      };

      res.json({
        success: true,
        data: dashboardData,
        lastUpdated: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Error getting dashboard data:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get dashboard data'
      });
    }
  }

  public async getSystemHealth(req: AuthRequest, res: Response): Promise<void> {
    try {
      const result = await this.rcaEngine.getAnalysisResult();
      
      const healthData = {
        score: result.metrics.systemHealthScore,
        riskLevel: result.metrics.riskLevel,
        criticalFailures: result.summary.criticalFailures,
        activeAlerts: result.activeAlerts.length,
        improvementOpportunities: result.metrics.improvementOpportunities,
        nextAnalysis: result.metrics.nextAnalysisDate,
        recommendations: result.recommendations.slice(0, 3).map(r => ({
          id: r.id,
          title: r.title,
          priority: r.priority,
          estimatedImpact: r.estimatedImpact.roi
        }))
      };

      res.json({
        success: true,
        data: healthData
      });
    } catch (error) {
      logger.error('Error getting system health:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get system health'
      });
    }
  }

  public async getTopInsights(req: AuthRequest, res: Response): Promise<void> {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 5;
      
      const [failures, trends, recommendations] = await Promise.all([
        this.rcaEngine.getFailurePoints(),
        this.rcaEngine.getTrends(),
        this.rcaEngine.getRecommendations()
      ]);

      const topFailures = failures
        .sort((a, b) => b.impactScore - a.impactScore)
        .slice(0, limit)
        .map(f => ({
          id: f.id,
          type: f.type,
          description: f.description,
          frequency: f.frequency,
          impactScore: f.impactScore,
          lastOccurrence: f.lastOccurrence
        }));

      const topTrends = trends
        .sort((a, b) => b.impact.financialImpact - a.impact.financialImpact)
        .slice(0, limit)
        .map(t => ({
          id: t.id,
          pattern: t.pattern,
          trendType: t.trendType,
          confidence: t.confidence,
          financialImpact: t.impact.financialImpact,
          predictions: t.predictions.slice(0, 2)
        }));

      const topRecommendations = recommendations
        .sort((a, b) => b.estimatedImpact.roi - a.estimatedImpact.roi)
        .slice(0, limit)
        .map(r => ({
          id: r.id,
          title: r.title,
          priority: r.priority,
          roi: r.estimatedImpact.roi,
          costSavings: r.estimatedImpact.costSavings,
          timeframe: r.implementation.timeframe
        }));

      res.json({
        success: true,
        data: {
          topFailures,
          topTrends,
          topRecommendations
        }
      });
    } catch (error) {
      logger.error('Error getting top insights:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get top insights'
      });
    }
  }

  private calculateFailureDistribution(failures: FailurePoint[]) {
    const byType: Record<string, number> = {};
    const bySeverity: Record<string, number> = {};
    const bySystem: Record<string, number> = {};

    failures.forEach(failure => {
      // By type
      byType[failure.type] = (byType[failure.type] || 0) + failure.frequency;
      
      // By severity
      bySeverity[failure.severity] = (bySeverity[failure.severity] || 0) + failure.frequency;
      
      // By system
      failure.affectedSystems.forEach(system => {
        bySystem[system] = (bySystem[system] || 0) + failure.frequency;
      });
    });

    return { byType, bySeverity, bySystem };
  }

  private calculateTrendData(failures: FailurePoint[]) {
    const now = new Date();
    const failureFrequency: Array<{ date: string; count: number }> = [];
    const resolutionTime: Array<{ date: string; avgTime: number }> = [];
    const impactMetrics: Array<{ date: string; impact: number }> = [];

    // Generate data for the last 30 days
    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setDate(now.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      // Calculate failures for this date
      const dayFailures = failures.filter(f => {
        const fDate = new Date(f.lastOccurrence);
        return fDate.toISOString().split('T')[0] === dateStr;
      });

      const dayCount = dayFailures.reduce((sum, f) => sum + f.frequency, 0);
      const dayImpact = dayFailures.reduce((sum, f) => sum + f.impactScore, 0);

      failureFrequency.push({ date: dateStr, count: dayCount });
      impactMetrics.push({ date: dateStr, impact: dayImpact });

      // Calculate average resolution time (simplified)
      const resolvedFailures = dayFailures.filter(f => f.resolutionStatus === 'resolved');
      const avgTime = resolvedFailures.length > 0 ? 
        resolvedFailures.reduce((sum, f) => {
          const resTime = (f.lastOccurrence.getTime() - f.firstOccurrence.getTime()) / (1000 * 60 * 60); // hours
          return sum + resTime;
        }, 0) / resolvedFailures.length : 0;

      resolutionTime.push({ date: dateStr, avgTime });
    }

    return { failureFrequency, resolutionTime, impactMetrics };
  }

  private generateInsights(failures: FailurePoint[], trends: any[]) {
    // Top causes by frequency and impact
    const causeMap = new Map<string, { frequency: number; impact: number }>();
    
    failures.forEach(failure => {
      failure.rootCauses.forEach(cause => {
        if (!causeMap.has(cause)) {
          causeMap.set(cause, { frequency: 0, impact: 0 });
        }
        const existing = causeMap.get(cause)!;
        existing.frequency += failure.frequency;
        existing.impact += failure.impactScore;
      });
    });

    const topCauses = Array.from(causeMap.entries())
      .map(([cause, data]) => ({ cause, ...data }))
      .sort((a, b) => b.impact - a.impact)
      .slice(0, 5);

    // Improving and deteriorating areas based on trends
    const improvingAreas = trends
      .filter(t => t.trendType === 'decreasing')
      .map(t => t.pattern)
      .slice(0, 3);

    const deterioratingAreas = trends
      .filter(t => t.trendType === 'increasing')
      .map(t => t.pattern)
      .slice(0, 3);

    return {
      topCauses,
      improvingAreas,
      deterioratingAreas
    };
  }

  private determineTrendDirection(failureData: Array<{ date: string; count: number }>): 'improving' | 'degrading' | 'stable' {
    if (failureData.length < 2) return 'stable';

    const recent = failureData.slice(-7); // Last 7 days
    const previous = failureData.slice(-14, -7); // Previous 7 days

    const recentAvg = recent.reduce((sum, d) => sum + d.count, 0) / recent.length;
    const previousAvg = previous.reduce((sum, d) => sum + d.count, 0) / previous.length;

    const change = (recentAvg - previousAvg) / (previousAvg || 1);

    if (change > 0.1) return 'degrading';
    if (change < -0.1) return 'improving';
    return 'stable';
  }
}
