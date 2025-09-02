// User shape for API token context (matches middleware/auth.ts)
export interface APITokenUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  permissions: string[];
  isActive: boolean;
}
import { Request } from 'express';
import { Pool } from 'pg';

export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: UserRole;
  permissions: Permission[];
  isActive: boolean;
  isBiometricEnabled?: boolean;
  registeredDevices?: DeviceInfo[];
  lastLoginAt?: Date;
  failedLoginAttempts?: number;
  accountLockedUntil?: Date;
  mfaEnabled?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserRole {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
  isSystemRole?: boolean;
  riskLevel?: 'low' | 'medium' | 'high' | 'critical';
}

export interface Permission {
  id: string;
  name: string;
  resource: string;
  action: string;
  description: string;
  riskLevel?: 'low' | 'medium' | 'high' | 'critical';
  requiresBiometric?: boolean;
  requiresApproval?: boolean;
}

export interface DeviceInfo {
  id: string;
  fingerprint: string;
  name: string;
  type: 'desktop' | 'mobile' | 'tablet';
  os: string;
  browser: string;
  ipAddress: string;
  isVerified: boolean;
  isTrusted: boolean;
  registeredAt: Date;
  lastUsedAt: Date;
  location?: {
    country: string;
    city: string;
    coordinates?: [number, number];
  };
}

export interface SecurityContext {
  userId: string;
  sessionId: string;
  deviceId: string;
  ipAddress: string;
  userAgent: string;
  riskScore: number;
  biometricRequired: boolean;
  biometricVerified: boolean;
  permissions: string[];
  roleRiskLevel: 'low' | 'medium' | 'high' | 'critical';
}

export interface AuthRequest extends Request {
  user?: APITokenUser;
  securityContext?: SecurityContext;
  sessionId?: string;
}

export interface JWTPayload {
  userId: string;
  email: string;
  role: string;
  permissions: string[];
  deviceId?: string;
  sessionId: string;
  requiresBiometric?: boolean;
  biometricVerified?: boolean;
  riskScore: number;
  iat: number;
  exp: number;
}

export interface BiometricChallenge {
  challengeId: string;
  action: string;
  resource: string;
  riskScore: number;
  expiresAt: Date;
  completed: boolean;
}

export interface AuthSession {
  id: string;
  userId: string;
  deviceId: string;
  accessToken: string;
  refreshToken: string;
  isActive: boolean;
  biometricVerified: boolean;
  riskScore: number;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
  lastActiveAt: Date;
  expiresAt: Date;
}

export interface LoginRequest {
  email: string;
  password: string;
  deviceFingerprint?: string;
  rememberDevice?: boolean;
  mfaToken?: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role?: string;
  deviceFingerprint?: string;
}

export interface BiometricVerificationRequest {
  challengeId: string;
  biometricData: string;
  deviceId?: string;
}

export interface TokenRefreshRequest {
  refreshToken: string;
  deviceFingerprint?: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  code?: string;
  riskScore?: number;
  biometricChallenge?: BiometricChallenge;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresIn: number;
  tokenType: 'Bearer';
  deviceId: string;
  sessionId: string;
  requiresMfa?: boolean;
  requiresBiometric?: boolean;
}

// Service types
export type ServiceName = 'procurement' | 'finance' | 'crm' | 'incentive' | 'audit';

export interface ServiceRequest {
  service: ServiceName;
  action: string;
  payload: any;
}

// Risk assessment types
export interface RiskAssessment {
  score: number;
  factors: RiskFactor[];
  requiresBiometric: boolean;
  requiresApproval: boolean;
  recommendation: 'allow' | 'challenge' | 'deny';
}

export interface RiskFactor {
  factor: string;
  impact: number;
  description: string;
}

// Customer Health Analysis Types
export interface Customer {
  id: string;
  customerCode: string;
  name: string;
  legalName?: string;
  customerType: CustomerType;
  industry?: string;
  status: CustomerStatus;
  customerSince: string;
  primaryContactId?: string;
  assignedSalesRepId?: string;
  paymentTerms?: string;
  creditLimit?: number;
  totalOrdersCount?: number;
  totalOrderValue?: number;
  lastOrderDate?: string;
  primaryContact?: Contact;
  assignedSalesRep?: User;
}

export interface Contact {
  id?: string;
  name: string;
  email?: string;
  phone?: string;
}

export enum CustomerType {
  INDIVIDUAL = 'INDIVIDUAL',
  BUSINESS = 'BUSINESS',
  ENTERPRISE = 'ENTERPRISE',
  GOVERNMENT = 'GOVERNMENT'
}

export enum CustomerStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  SUSPENDED = 'SUSPENDED',
  PROSPECT = 'PROSPECT'
}

export interface HealthScore {
  customerId: string;
  overall: number;
  healthCategory: HealthCategory;
  paymentBehavior: number;
  orderFrequency: number;
  orderValue: number;
  productDiversity: number;
  engagement: number;
  growthTrend: number;
  scoreBreakdown?: ScoreBreakdown[];
  previousScore?: number;
  scoreChange?: number;
  scoreTrend?: ScoreTrend;
  calculatedAt: string;
}

export enum HealthCategory {
  EXCELLENT = 'EXCELLENT',
  GOOD = 'GOOD', 
  FAIR = 'FAIR',
  POOR = 'POOR',
  AT_RISK = 'AT_RISK'
}

export enum ScoreTrend {
  IMPROVING = 'IMPROVING',
  DECLINING = 'DECLINING',
  STABLE = 'STABLE'
}

export interface ScoreBreakdown {
  component: string;
  score: number;
  weight: number;
  contributionPoints: number;
  benchmarkPercentile: number;
  trendDirection: ScoreTrend;
}

export interface OrderHistory {
  customerId: string;
  summary: OrderSummary;
  recentOrders?: Order[];
  patterns?: OrderPatterns;
  productAnalysis?: ProductAnalysis;
  seasonalTrends?: SeasonalTrend[];
}

export interface OrderSummary {
  last30Days: PeriodSummary;
  last90Days: PeriodSummary;
  last365Days: PeriodSummary;
  lifetimeTotalOrders: number;
  lifetimeTotalValue: number;
  averageOrderValue: number;
  largestOrder: number;
  orderFrequency: number;
  daysSinceLastOrder: number;
  longestGapBetweenOrders?: number;
}

export interface PeriodSummary {
  orderCount: number;
  totalValue: number;
  averageValue: number;
  growthRate: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  orderDate: string;
  totalAmount: number;
  status: string;
  itemCount: number;
  uniqueProductCount?: number;
  isLargeOrder: boolean;
  isRushOrder: boolean;
  profitMargin?: number;
}

export interface OrderPatterns {
  preferredDayOfWeek: string;
  preferredTimeOfMonth: string;
  averageDaysBetweenOrders: number;
  orderValueTrend: ScoreTrend;
  orderValueVolatility: number;
  repeatPurchaseRate: number;
  bulkOrderTendency: number;
  urgencyPattern: string;
}

export interface ProductAnalysis {
  totalProductsOrdered: number;
  uniqueCategoriesPurchased: number;
  categoryDiversityIndex: number;
  newProductAdoptionRate: number;
  brandLoyaltyScore: number;
  priceSenesitivityIndex: number;
  topProducts: ProductSummary[];
  topCategories: CategorySummary[];
}

export interface ProductSummary {
  productId: string;
  productName: string;
  orderCount: number;
  totalQuantity?: number;
  totalValue: number;
  lastOrderDate: string;
}

export interface CategorySummary {
  categoryName: string;
  orderCount: number;
  totalValue: number;
  productCount?: number;
  penetrationRate: number;
}

export interface SeasonalTrend {
  month: number;
  year: number;
  orderCount: number;
  totalValue: number;
  averageValue: number;
  seasonalIndex: number;
}

export interface PaymentAnalysis {
  customerId: string;
  paymentTimeliness: PaymentTimeliness;
  paymentMethods: PaymentMethodSummary[];
  paymentPatterns: PaymentPatterns;
  paymentRiskIndicators: PaymentRiskIndicators;
  creditAnalysis: CreditAnalysis;
}

export interface PaymentTimeliness {
  averagePaymentDelay: number;
  medianPaymentDelay: number;
  onTimePaymentRate: number;
  earlyPaymentRate: number;
  latePaymentRate: number;
  paymentBehaviorTrend: ScoreTrend;
  improvementScore: number;
  last30Days: PaymentPeriodSummary;
  last90Days: PaymentPeriodSummary;
  last365Days: PaymentPeriodSummary;
}

export interface PaymentPeriodSummary {
  totalInvoices: number;
  paidInvoices: number;
  pendingInvoices: number;
  overdueInvoices: number;
  averageDelayDays: number;
  worstDelayDays?: number;
  paymentScore: number;
}

export interface PaymentMethodSummary {
  method: string;
  usageCount: number;
  totalAmount: number;
  averageAmount: number;
  preferenceRank: number;
}

export interface PaymentPatterns {
  preferredPaymentDay: string;
  paymentCyclePattern: string;
  partialPaymentTendency: number;
  disputeRate: number;
  preferredPaymentMethod: string;
  paymentMethodDiversity: number;
}

export interface PaymentRiskIndicators {
  paymentRiskScore: number;
  creditRiskScore: number;
  riskFactors: CustomerRiskFactor[];
  warningSignals: WarningSignal[];
  collectionsHistory: CollectionsHistory;
}

export interface CustomerRiskFactor {
  factor: string;
  severity: RiskSeverity;
  description: string;
  contributionScore: number;
  detectedAt: string;
}

export interface WarningSignal {
  signal: string;
  severity: RiskSeverity;
  description: string;
  firstDetected: string;
  lastOccurrence?: string;
  frequency: number;
}

export enum RiskSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export interface CollectionsHistory {
  totalCollectionsCases: number;
  activeCollectionsCases: number;
  averageCollectionTime: number;
  collectionSuccessRate: number;
  lastCollectionDate?: string;
}

export interface CreditAnalysis {
  creditScore: number;
  creditLimit: number;
  creditUtilization: number;
  creditHistory: CreditHistory;
  creditRecommendations: CreditRecommendation[];
}

export interface CreditHistory {
  accountAge: number;
  totalCreditExtended: number;
  totalCreditRepaid: number;
  defaultCount: number;
  restructuredPaymentCount: number;
}

export interface CreditRecommendation {
  type: string;
  description: string;
  suggestedAction: string;
  impact: string;
}

export interface IncentiveEligibility {
  customerId: string;
  overallEligibility: boolean;
  availableSchemes: SchemeEligibility[];
  referralOpportunities: ReferralOpportunities;
  incentiveHistory: IncentiveHistory;
  projectedIncentives: ProjectedIncentive[];
}

export interface SchemeEligibility {
  scheme: IncentiveScheme;
  eligibilityStatus: EligibilityStatus;
  eligibilityReasons: string[];
  qualificationProgress: QualificationProgress[];
  potentialEarnings: PotentialEarnings;
  actionsNeeded: ActionItem[];
}

export interface IncentiveScheme {
  id: string;
  name: string;
  description: string;
  schemeType: SchemeType;
  status: SchemeStatus;
  validFrom: string;
  validTo?: string;
}

export enum SchemeType {
  VOLUME = 'VOLUME',
  VALUE = 'VALUE',
  REFERRAL = 'REFERRAL',
  LOYALTY = 'LOYALTY',
  PERFORMANCE = 'PERFORMANCE'
}

export enum SchemeStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  DRAFT = 'DRAFT',
  EXPIRED = 'EXPIRED'
}

export enum EligibilityStatus {
  ELIGIBLE = 'ELIGIBLE',
  NOT_ELIGIBLE = 'NOT_ELIGIBLE',
  PENDING = 'PENDING',
  PARTIALLY_ELIGIBLE = 'PARTIALLY_ELIGIBLE'
}

export interface QualificationProgress {
  criterion: string;
  currentValue: number;
  requiredValue: number;
  progressPercentage: number;
  onTrack: boolean;
}

export interface PotentialEarnings {
  minimumEarning: number;
  expectedEarning: number;
  maximumEarning: number;
  earningPeriod: string;
  assumptions: string[];
}

export interface ReferralOpportunities {
  canMakeReferrals: boolean;
  activeReferralCode?: string;
  totalReferralsMade: number;
  successfulReferrals: number;
  referralConversionRate: number;
  totalReferralEarnings: number;
  pendingReferralEarnings: number;
  potentialReferralTargets: ReferralTarget[];
}

export interface ReferralTarget {
  industry: string;
  companySize: string;
  estimatedValue: number;
  conversionProbability: number;
  referralIncentive: number;
}

export interface IncentiveHistory {
  totalEarned: number;
  totalPaid: number;
  pendingAmount: number;
  schemeParticipation: SchemeParticipation[];
  recentPayouts: IncentivePayout[];
}

export interface SchemeParticipation {
  scheme: IncentiveScheme;
  participationStart: string;
  participationEnd?: string;
  totalEarned: number;
  qualificationRate: number;
}

export interface IncentivePayout {
  id: string;
  payoutNumber: string;
  scheme: IncentiveScheme;
  amount: number;
  payoutDate: string;
  status: PayoutStatus;
}

export enum PayoutStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  PAID = 'PAID',
  CANCELLED = 'CANCELLED'
}

export interface ProjectedIncentive {
  scheme: IncentiveScheme;
  projectedAmount: number;
  confidence: number;
  projectionPeriod: string;
  assumptionBasis: string;
}

export interface RiskAssessment {
  customerId: string;
  overallRiskScore: number;
  riskCategory: RiskCategory;
  churnRisk?: ChurnRisk;
  paymentRisk?: PaymentRisk;
  creditRisk?: CreditRisk;
  riskFactors: CustomerRiskFactor[];
  mitigationStrategies: MitigationStrategy[];
  monitoringAlerts: MonitoringAlert[];
}

export enum RiskCategory {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export interface ChurnRisk {
  churnProbability: number;
  churnRiskScore: number;
  timeToLikelyChurn?: number;
  churnIndicators: ChurnIndicator[];
  retentionRecommendations: RetentionRecommendation[];
}

export interface ChurnIndicator {
  indicator: string;
  strength: number;
  description: string;
  timeSinceDetected: number;
}

export interface RetentionRecommendation {
  strategy: string;
  description: string;
  estimatedEffectiveness: number;
  implementationCost: string;
  timeline?: string;
}

export interface PaymentRisk {
  riskScore: number;
  riskTrend: ScoreTrend;
  riskFactors: PaymentRiskFactor[];
  mitigationActions: string[];
}

export interface PaymentRiskFactor {
  factor: string;
  impact: number;
  description: string;
  recommendation: string;
}

export interface CreditRisk {
  creditRiskScore: number;
  defaultProbability: number;
  exposureAmount: number;
  riskMitigants: RiskMitigant[];
}

export interface RiskMitigant {
  type: string;
  description: string;
  effectivenessScore: number;
}

export interface MitigationStrategy {
  strategy: string;
  description: string;
  priority: Priority;
  estimatedImpact: string;
  resources: string[];
}

export interface MonitoringAlert {
  alertType: string;
  severity: RiskSeverity;
  message: string;
  triggeredAt: string;
  acknowledged: boolean;
  actionRequired: boolean;
}

export enum Priority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export interface CustomerRecommendation {
  type: RecommendationType;
  priority: Priority;
  title: string;
  description: string;
  expectedImpact: string;
  implementationEffort: ImplementationEffort;
  category: RecommendationCategory;
  actionItems: ActionItem[];
}

export enum RecommendationType {
  PAYMENT_IMPROVEMENT = 'PAYMENT_IMPROVEMENT',
  ORDER_GROWTH = 'ORDER_GROWTH',
  CHURN_PREVENTION = 'CHURN_PREVENTION',
  INCENTIVE_OPTIMIZATION = 'INCENTIVE_OPTIMIZATION',
  RISK_MITIGATION = 'RISK_MITIGATION',
  ENGAGEMENT_INCREASE = 'ENGAGEMENT_INCREASE'
}

export enum ImplementationEffort {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH'
}

export enum RecommendationCategory {
  PAYMENT = 'PAYMENT',
  SALES = 'SALES',
  RETENTION = 'RETENTION',
  RISK = 'RISK',
  ENGAGEMENT = 'ENGAGEMENT'
}

export interface ActionItem {
  description: string;
  assignedTo: AssignedTo;
  dueDate: string;
  status: ActionStatus;
  estimatedHours: number;
}

export enum AssignedTo {
  SALES_TEAM = 'SALES_TEAM',
  ACCOUNT_MANAGER = 'ACCOUNT_MANAGER',
  CUSTOMER_SUCCESS = 'CUSTOMER_SUCCESS',
  COLLECTIONS_TEAM = 'COLLECTIONS_TEAM',
  FINANCE_TEAM = 'FINANCE_TEAM'
}

export enum ActionStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  URGENT = 'URGENT'
}

export interface CustomerHealth {
  customer: Customer;
  healthScore: HealthScore;
  orderHistory: OrderHistory;
  paymentAnalysis: PaymentAnalysis;
  incentiveEligibility: IncentiveEligibility;
  riskAssessment: RiskAssessment;
  recommendations: CustomerRecommendation[];
  calculatedAt: string;
  calculationVersion: string;
  dataFreshness: DataFreshness;
}

export interface DataFreshness {
  customerDataLastUpdated?: string;
  ordersLastUpdated?: string;
  paymentsLastUpdated?: string;
  healthScoreLastCalculated?: string;
}

export interface CustomerHealthFilters {
  healthCategories?: HealthCategory[];
  riskCategories?: RiskCategory[];
  minHealthScore?: number;
  maxHealthScore?: number;
  paymentDelayThreshold?: number;
  assignedSalesRepId?: string;
  industry?: string;
  customerType?: CustomerType;
  hasOrdersInPeriod?: DateRange;
}

export interface DateRange {
  from: string;
  to: string;
}

export enum CustomerOrderBy {
  HEALTH_SCORE_DESC = 'HEALTH_SCORE_DESC',
  HEALTH_SCORE_ASC = 'HEALTH_SCORE_ASC',
  RISK_SCORE_DESC = 'RISK_SCORE_DESC',
  RISK_SCORE_ASC = 'RISK_SCORE_ASC',
  NAME = 'NAME',
  TOTAL_VALUE_DESC = 'TOTAL_VALUE_DESC',
  LAST_ORDER_DATE = 'LAST_ORDER_DATE'
}

export enum Period {
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
  QUARTERLY = 'QUARTERLY',
  YEARLY = 'YEARLY'
}

export interface HealthTrend {
  date: string;
  healthScore: number;
  healthCategory: HealthCategory;
  orderCount: number;
  totalValue: number;
  paymentDelay: number;
}

export interface CustomerSegmentation {
  totalCustomers: number;
  customers: CustomerSummary[];
  segmentStatistics: SegmentStatistics;
}

export interface CustomerSummary {
  id: string;
  customerCode: string;
  name: string;
  customerType: CustomerType;
  industry?: string;
  status: CustomerStatus;
  totalOrderValue: number;
  lastOrderDate?: string;
}

export interface SegmentStatistics {
  averageHealthScore: number;
  averageOrderValue: number;
  averagePaymentDelay: number;
  churnRiskDistribution: RiskDistribution[];
}

export interface RiskDistribution {
  category: RiskCategory;
  count: number;
  percentage: number;
}
