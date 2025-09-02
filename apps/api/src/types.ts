/**
 * Type definitions for API Gateway
 */
import { Request } from 'express';

// Authentication types
export interface APITokenUser {
  id: string;
  email: string;
  permissions: string[];
  role: string;
}

export interface AuthRequest extends Request {
  user?: APITokenUser;
}

// Customer Health Types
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

export interface Customer {
  id: string;
  name: string;
  email: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  primaryContactId?: string;
  assignedSalesRepId?: string;
}

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface HealthScore {
  overall: number;
  customerId: string;
  category: HealthCategory;
  factors: HealthFactor[];
  calculatedAt: string;
  previousScore?: number;
  scoreChange?: number;
  scoreTrend?: ScoreTrend;
}

export interface OrderHistory {
  customerId: string;
  totalOrders: number;
  totalValue: number;
  averageOrderValue: number;
  summary?: OrderSummary;
}

export interface PaymentAnalysis {
  customerId: string;
  totalPayments: number;
  averagePaymentTime: number;
  paymentMethods: PaymentMethod[];
}

export interface IncentiveEligibility {
  customerId: string;
  isEligible: boolean;
  totalEarned: number;
  availableSchemes: IncentiveScheme[];
}

export interface RiskAssessment {
  customerId: string;
  riskScore: number;
  riskCategory: RiskCategory;
  factors: RiskFactor[];
  recommendations: string[];
}

export interface CustomerRecommendation {
  type: string;
  priority: string;
  message: string;
  actionRequired: boolean;
}

export interface DataFreshness {
  lastUpdated: string;
  isStale: boolean;
}

// Enum types
export enum HealthCategory {
  EXCELLENT = 'EXCELLENT',
  HEALTHY = 'HEALTHY',
  AT_RISK = 'AT_RISK',
  CRITICAL = 'CRITICAL'
}

export enum RiskCategory {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export enum CustomerOrderBy {
  HEALTH_SCORE_DESC = 'HEALTH_SCORE_DESC',
  HEALTH_SCORE_ASC = 'HEALTH_SCORE_ASC',
  NAME_ASC = 'NAME_ASC',
  NAME_DESC = 'NAME_DESC',
  CREATED_AT_DESC = 'CREATED_AT_DESC',
  CREATED_AT_ASC = 'CREATED_AT_ASC'
}

export enum ScoreTrend {
  IMPROVING = 'IMPROVING',
  STABLE = 'STABLE',
  DECLINING = 'DECLINING'
}

// Supporting types
export interface HealthFactor {
  name: string;
  score: number;
  weight: number;
  impact: string;
}

export interface OrderSummary {
  totalOrders: number;
  totalValue: number;
  averageOrderValue: number;
}

export interface PaymentMethod {
  method: string;
  usageCount: number;
  totalAmount: number;
  averageAmount: number;
  preferenceRank: number;
}

export interface IncentiveScheme {
  id: string;
  name: string;
  description: string;
  eligibilityRequirements: string[];
  potentialEarnings: number;
}

export interface RiskFactor {
  type: string;
  severity: string;
  description: string;
  impact: number;
}

// Service request types
export interface ServiceRequest {
  id: string;
  serviceType: ServiceName;
  status: string;
  payload: any;
  createdAt: string;
}

export enum ServiceName {
  FINANCE = 'FINANCE',
  PROCUREMENT = 'PROCUREMENT',
  CRM = 'CRM',
  INVENTORY = 'INVENTORY',
  AUDIT = 'AUDIT'
}

// Additional customer health types
export interface CustomerHealthFilters {
  healthCategory?: HealthCategory;
  riskThreshold?: number;
  dateRange?: DateRange;
}

export interface Period {
  startDate: string;
  endDate: string;
  label: string;
}

export interface HealthTrend {
  period: string;
  score: number;
  change: number;
  factors: string[];
}

export interface CustomerSegmentation {
  category: HealthCategory;
  count: number;
  percentage: number;
  averageScore: number;
  customers: Customer[];
}

