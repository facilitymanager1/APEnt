/**
 * Generated GraphQL Types
 * Enhanced type definitions for GraphQL schema
 */

// Basic scalar types
export type Maybe<T> = T | null;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };

// Date range type
export interface DateRange {
  startDate: string;
  endDate: string;
}

// Customer types
export interface Customer {
  id: string;
  name: string;
  email: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

// GraphQL Query arguments
export interface QueryCustomerHealthArgs {
  customerId: string;
  dateRange?: Maybe<DateRange>;
  includeRecommendations?: boolean;
  includePredictions?: boolean;
}

export interface QueryCustomerHealthBatchArgs {
  customerIds?: string[];
  filters?: any;
  limit?: number;
  orderBy?: string;
}

export interface QueryCustomerHealthTrendsArgs {
  customerId: string;
  period: string;
  months?: number;
}

export interface QueryCustomerSegmentationArgs {
  healthCategory?: string;
  riskThreshold?: number;
  limit?: number;
  orderBy?: string;
}

export interface QueryOrderAnalyticsArgs {
  filters?: any;
}

export interface QueryPaymentAnalyticsArgs {
  customerId?: Maybe<string>;
  period?: Maybe<string>;
}

// Resolver types
export type Resolver<TResult, TParent = {}, TContext = {}, TArgs = {}> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: any
) => Promise<TResult> | TResult;

export interface QueryResolvers<ContextType = any> {
  customerHealth?: Resolver<any, {}, ContextType, QueryCustomerHealthArgs>;
  customerHealthBatch?: Resolver<any, {}, ContextType, QueryCustomerHealthBatchArgs>;
  customerHealthTrends?: Resolver<any, {}, ContextType, QueryCustomerHealthTrendsArgs>;
  customerSegmentation?: Resolver<any, {}, ContextType, QueryCustomerSegmentationArgs>;
  orderAnalytics?: Resolver<any, {}, ContextType, QueryOrderAnalyticsArgs>;
  paymentAnalytics?: Resolver<any, {}, ContextType, QueryPaymentAnalyticsArgs>;
  riskAssessment?: Resolver<any, {}, ContextType, any>;
  [key: string]: any;
}

export interface MutationResolvers<ContextType = any> {
  createCustomer?: Resolver<any, {}, ContextType, any>;
  updateCustomer?: Resolver<any, {}, ContextType, any>;
  createOrder?: Resolver<any, {}, ContextType, any>;
  [key: string]: any;
}

export interface SubscriptionResolvers<ContextType = any> {
  [key: string]: any;
}

export interface CustomerResolvers<ContextType = any> {
  id?: Resolver<string, any, ContextType>;
  name?: Resolver<string, any, ContextType>;
  email?: Resolver<string, any, ContextType>;
  orders?: Resolver<any[], any, ContextType>;
  payments?: Resolver<any[], any, ContextType>;
  healthScore?: Resolver<any, any, ContextType>;
  [key: string]: any;
}

export interface OrderHistoryResolvers<ContextType = any> {
  customerId?: Resolver<string, any, ContextType>;
  orders?: Resolver<any[], any, ContextType>;
  totalValue?: Resolver<number, any, ContextType>;
  [key: string]: any;
}

export interface PaymentAnalyticsResolvers<ContextType = any> {
  totalPayments?: Resolver<number, any, ContextType>;
  totalAmount?: Resolver<number, any, ContextType>;
  [key: string]: any;
}

export interface HealthScoreResolvers<ContextType = any> {
  scoreBreakdown?: Resolver<any[], any, ContextType>;
  previousScore?: Resolver<number | null, any, ContextType>;
  scoreChange?: Resolver<number, any, ContextType>;
  scoreTrend?: Resolver<string, any, ContextType>;
  [key: string]: any;
}

export interface PaymentAnalysisResolvers<ContextType = any> {
  paymentMethods?: Resolver<any[], any, ContextType>;
  [key: string]: any;
}

export interface RiskAssessmentResolvers<ContextType = any> {
  monitoringAlerts?: Resolver<any[], any, ContextType>;
  [key: string]: any;
}

export interface IncentiveEligibilityResolvers<ContextType = any> {
  availableSchemes?: Resolver<any[], any, ContextType>;
  [key: string]: any;
}

export interface Resolvers<ContextType = any> {
  Query?: QueryResolvers<ContextType>;
  Mutation?: MutationResolvers<ContextType>;
  Subscription?: SubscriptionResolvers<ContextType>;
  Customer?: CustomerResolvers<ContextType>;
  OrderHistory?: OrderHistoryResolvers<ContextType>;
  PaymentAnalytics?: PaymentAnalyticsResolvers<ContextType>;
  HealthScore?: HealthScoreResolvers<ContextType>;
  PaymentAnalysis?: PaymentAnalysisResolvers<ContextType>;
  RiskAssessment?: RiskAssessmentResolvers<ContextType>;
  IncentiveEligibility?: IncentiveEligibilityResolvers<ContextType>;
}

export interface GraphQLScalarType {
  [key: string]: any;
}