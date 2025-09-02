export { LeadService } from './services/leadService';
export { CustomerProfileService } from './services/customerProfileService';
export { EngagementLogService } from './services/engagementLogService';
export { HealthScoringService } from './services/healthScoringService';
export { CustomerSegmentationService } from './services/customerSegmentationService';
export { CampaignBuilderService } from './services/campaignBuilderService';
export { LeadScoringService } from './services/leadScoringService';
export { ReferralRewardService } from './services/referralRewardService';
export { DynamicPricingService } from './services/dynamicPricingService';

// Export specific types to avoid conflicts
export type {
  Lead,
  LeadSource,
  LeadStatus,
  CreateLeadRequest,
  UpdateLeadRequest,
  LeadSearchFilters
} from './services/leadService';

export type {
  Customer,
  CreateCustomerRequest,
  UpdateCustomerRequest,
  CustomerSearchFilters,
  BulkCustomerOperation
} from './services/customerProfileService';

export type {
  EngagementLog,
  EngagementType,
  EngagementDirection,
  EngagementOutcome,
  CreateEngagementRequest,
  UpdateEngagementRequest,
  EngagementSearchFilters,
  EngagementAnalytics
} from './services/engagementLogService';

export type {
  HealthScoringCriteria,
  HealthScoreRequest,
  BulkHealthScoreRequest,
  HealthScoreAnalytics
} from './services/healthScoringService';

// Common enums (export once to avoid conflicts)
export { ChurnRisk, CustomerType } from './services/customerProfileService';
export { Priority, LifecycleStage } from './services/leadService';

// Re-export middleware
export { errorHandler } from './middleware/errorHandler';
export { requestLogger } from './middleware/requestLogger';
export { notFoundHandler } from './middleware/notFoundHandler';
export { validateRequest } from './middleware/validation';
