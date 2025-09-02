import { BaseEntity } from '@apent/shared';

export interface FailurePoint {
  id: string;
  type: FailureType;
  category: string;
  description: string;
  severity: SeverityLevel;
  frequency: number;
  firstOccurrence: Date;
  lastOccurrence: Date;
  affectedSystems: string[];
  metadata: Record<string, any>;
  rootCauses: string[];
  impactScore: number;
  resolutionStatus: ResolutionStatus;
}

export enum FailureType {
  INVOICE_REVISION = 'invoice_revision',
  INCENTIVE_REVERSAL = 'incentive_reversal',
  PAYMENT_FAILURE = 'payment_failure',
  APPROVAL_TIMEOUT = 'approval_timeout',
  VALIDATION_ERROR = 'validation_error',
  SYSTEM_ERROR = 'system_error',
  INTEGRATION_FAILURE = 'integration_failure',
  COMPLIANCE_VIOLATION = 'compliance_violation',
  DATA_INCONSISTENCY = 'data_inconsistency',
  WORKFLOW_BOTTLENECK = 'workflow_bottleneck'
}

export enum SeverityLevel {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low'
}

export enum ResolutionStatus {
  OPEN = 'open',
  IN_PROGRESS = 'in_progress',
  RESOLVED = 'resolved',
  MONITORING = 'monitoring',
  CLOSED = 'closed'
}

export interface RCATrend {
  id: string;
  pattern: string;
  failureTypes: FailureType[];
  trendType: TrendType;
  confidence: number;
  timeframe: {
    start: Date;
    end: Date;
  };
  frequency: {
    count: number;
    rate: number;
    acceleration: number;
  };
  impact: {
    financialImpact: number;
    operationalImpact: number;
    customerImpact: number;
  };
  correlations: TrendCorrelation[];
  predictions: TrendPrediction[];
}

export enum TrendType {
  INCREASING = 'increasing',
  DECREASING = 'decreasing',
  CYCLICAL = 'cyclical',
  SEASONAL = 'seasonal',
  ANOMALOUS = 'anomalous',
  STABLE = 'stable'
}

export interface TrendCorrelation {
  factor: string;
  correlation: number;
  significance: number;
}

export interface TrendPrediction {
  timeframe: string;
  likelihood: number;
  expectedFrequency: number;
  recommendedActions: string[];
}

export interface SOPRecommendation {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: RecommendationPriority;
  targetedFailures: string[];
  estimatedImpact: {
    reductionPercentage: number;
    costSavings: number;
    implementationCost: number;
    roi: number;
  };
  implementation: {
    steps: string[];
    timeframe: string;
    resources: string[];
    dependencies: string[];
  };
  metrics: {
    successCriteria: string[];
    kpis: string[];
  };
  status: ImplementationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export enum RecommendationPriority {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low'
}

export enum ImplementationStatus {
  PROPOSED = 'proposed',
  APPROVED = 'approved',
  IN_PROGRESS = 'in_progress',
  IMPLEMENTED = 'implemented',
  REJECTED = 'rejected'
}

export interface RCAAlert {
  id: string;
  type: AlertType;
  severity: SeverityLevel;
  title: string;
  description: string;
  triggerConditions: AlertTrigger[];
  affectedSystems: string[];
  recommendations: string[];
  actionable: boolean;
  assignee?: string;
  dueDate?: Date;
  escalationRules: EscalationRule[];
  status: AlertStatus;
  createdAt: Date;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
  metadata: Record<string, any>;
}

export enum AlertType {
  TREND_DETECTION = 'trend_detection',
  THRESHOLD_BREACH = 'threshold_breach',
  PATTERN_ANOMALY = 'pattern_anomaly',
  CRITICAL_FAILURE = 'critical_failure',
  SOP_RECOMMENDATION = 'sop_recommendation',
  COMPLIANCE_RISK = 'compliance_risk'
}

export interface AlertTrigger {
  condition: string;
  threshold: number;
  timeframe: string;
  triggered: boolean;
  triggeredAt?: Date;
}

export interface EscalationRule {
  level: number;
  timeThreshold: number; // minutes
  assignee: string;
  actions: string[];
}

export enum AlertStatus {
  ACTIVE = 'active',
  ACKNOWLEDGED = 'acknowledged',
  IN_PROGRESS = 'in_progress',
  RESOLVED = 'resolved',
  DISMISSED = 'dismissed'
}

export interface RCAAnalysisResult {
  summary: {
    totalFailures: number;
    criticalFailures: number;
    trendsIdentified: number;
    recommendationsGenerated: number;
    alertsCreated: number;
    analysisDate: Date;
  };
  topFailurePoints: FailurePoint[];
  significantTrends: RCATrend[];
  recommendations: SOPRecommendation[];
  activeAlerts: RCAAlert[];
  metrics: {
    systemHealthScore: number;
    improvementOpportunities: number;
    riskLevel: SeverityLevel;
    nextAnalysisDate: Date;
  };
}

export interface RCADashboardData {
  overview: {
    totalFailures: number;
    activeAlerts: number;
    openRecommendations: number;
    systemHealthScore: number;
    trendDirection: 'improving' | 'degrading' | 'stable';
  };
  failureDistribution: {
    byType: Record<FailureType, number>;
    bySeverity: Record<SeverityLevel, number>;
    bySystem: Record<string, number>;
  };
  trends: {
    failureFrequency: Array<{ date: string; count: number }>;
    resolutionTime: Array<{ date: string; avgTime: number }>;
    impactMetrics: Array<{ date: string; impact: number }>;
  };
  insights: {
    topCauses: Array<{ cause: string; frequency: number; impact: number }>;
    improvingAreas: string[];
    deterioratingAreas: string[];
  };
}

export interface RCAEngineConfig {
  analysis: {
    lookbackPeriod: number; // days
    trendDetectionWindow: number; // days
    minimumFrequency: number;
    confidenceThreshold: number;
  };
  alerts: {
    enableRealtime: boolean;
    aggregationWindow: number; // minutes
    escalationDelay: number; // minutes
  };
  recommendations: {
    autoGenerate: boolean;
    minImpactThreshold: number;
    maxRecommendations: number;
  };
}
