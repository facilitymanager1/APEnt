import { v4 as uuidv4 } from 'uuid';

// Type definitions
interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  updatedBy?: string;
}

export enum EngagementType {
  EMAIL = 'email',
  PHONE_CALL = 'phone_call',
  MEETING = 'meeting',
  DEMO = 'demo',
  WEBINAR = 'webinar',
  PROPOSAL = 'proposal',
  CONTRACT_NEGOTIATION = 'contract_negotiation',
  SUPPORT_TICKET = 'support_ticket',
  SOCIAL_MEDIA = 'social_media',
  WEBSITE_VISIT = 'website_visit',
  DOCUMENT_DOWNLOAD = 'document_download',
  PRODUCT_USAGE = 'product_usage',
  FEEDBACK = 'feedback',
  COMPLAINT = 'complaint',
  REFERRAL = 'referral',
  EVENT_ATTENDANCE = 'event_attendance',
  OTHER = 'other'
}

export enum EngagementDirection {
  INBOUND = 'inbound',
  OUTBOUND = 'outbound'
}

export enum EngagementOutcome {
  POSITIVE = 'positive',
  NEUTRAL = 'neutral',
  NEGATIVE = 'negative',
  FOLLOW_UP_REQUIRED = 'follow_up_required',
  ESCALATION_REQUIRED = 'escalation_required'
}

export interface EngagementLog extends BaseEntity {
  id: string;
  customerId?: string;
  leadId?: string;
  type: EngagementType;
  direction: EngagementDirection;
  subject: string;
  description: string;
  outcome: EngagementOutcome;
  duration?: number; // in minutes
  engagementScore: number; // 1-10 scale
  sentiment: 'positive' | 'neutral' | 'negative';
  followUpRequired: boolean;
  followUpDate?: Date;
  assignedTo: string;
  tags: string[];
  metadata?: {
    emailId?: string;
    meetingLink?: string;
    documentUrl?: string;
    phoneNumber?: string;
    campaignId?: string;
    eventId?: string;
    socialMediaPlatform?: string;
    websitePageUrl?: string;
    productFeature?: string;
    ticketId?: string;
  };
  attachments?: Array<{
    fileName: string;
    fileUrl: string;
    fileType: string;
  }>;
  nextSteps?: string;
  internalNotes?: string;
}

// Simple logger
const createServiceLogger = (service: string) => ({
  info: (message: string, meta?: any) => console.log(`[${service}] INFO:`, message, meta || ''),
  error: (message: string, meta?: any) => console.error(`[${service}] ERROR:`, message, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[${service}] WARN:`, message, meta || '')
});

const logger = createServiceLogger('crm-engagement-service');

export interface CreateEngagementRequest {
  customerId?: string;
  leadId?: string;
  type: EngagementType;
  direction: EngagementDirection;
  subject: string;
  description: string;
  outcome: EngagementOutcome;
  duration?: number;
  engagementScore: number;
  sentiment: 'positive' | 'neutral' | 'negative';
  followUpRequired: boolean;
  followUpDate?: Date;
  assignedTo: string;
  tags?: string[];
  metadata?: {
    emailId?: string;
    meetingLink?: string;
    documentUrl?: string;
    phoneNumber?: string;
    campaignId?: string;
    eventId?: string;
    socialMediaPlatform?: string;
    websitePageUrl?: string;
    productFeature?: string;
    ticketId?: string;
  };
  attachments?: Array<{
    fileName: string;
    fileUrl: string;
    fileType: string;
  }>;
  nextSteps?: string;
  internalNotes?: string;
}

export interface UpdateEngagementRequest extends Partial<CreateEngagementRequest> {}

export interface EngagementSearchFilters {
  customerId?: string;
  leadId?: string;
  type?: EngagementType[];
  direction?: EngagementDirection[];
  outcome?: EngagementOutcome[];
  sentiment?: Array<'positive' | 'neutral' | 'negative'>;
  assignedTo?: string;
  tags?: string[];
  createdAfter?: Date;
  createdBefore?: Date;
  followUpRequired?: boolean;
  followUpDateFrom?: Date;
  followUpDateTo?: Date;
  minEngagementScore?: number;
  maxEngagementScore?: number;
  searchTerm?: string;
}

export interface EngagementAnalytics {
  totalEngagements: number;
  engagementsByType: Record<EngagementType, number>;
  engagementsByOutcome: Record<EngagementOutcome, number>;
  engagementsBySentiment: Record<string, number>;
  averageEngagementScore: number;
  averageDuration: number;
  responseRate: number;
  followUpRate: number;
  engagementTrends: Array<{
    date: string;
    count: number;
    averageScore: number;
  }>;
}

export class EngagementLogService {
  private static instance: EngagementLogService;
  private engagements: Map<string, EngagementLog> = new Map();

  public static getInstance(): EngagementLogService {
    if (!EngagementLogService.instance) {
      EngagementLogService.instance = new EngagementLogService();
    }
    return EngagementLogService.instance;
  }

  private constructor() {
    logger.info('Engagement Log Service initialized');
  }

  /**
   * Create a new engagement log entry
   */
  async createEngagement(request: CreateEngagementRequest): Promise<EngagementLog> {
    try {
      if (!request.customerId && !request.leadId) {
        throw new Error('Either customerId or leadId must be provided');
      }

      const engagementId = uuidv4();
      const now = new Date();

      const engagement: EngagementLog = {
        id: engagementId,
        customerId: request.customerId,
        leadId: request.leadId,
        type: request.type,
        direction: request.direction,
        subject: request.subject,
        description: request.description,
        outcome: request.outcome,
        duration: request.duration,
        engagementScore: request.engagementScore,
        sentiment: request.sentiment,
        followUpRequired: request.followUpRequired,
        followUpDate: request.followUpDate,
        assignedTo: request.assignedTo,
        tags: request.tags || [],
        metadata: request.metadata,
        attachments: request.attachments,
        nextSteps: request.nextSteps,
        internalNotes: request.internalNotes,
        createdAt: now,
        updatedAt: now
      };

      this.engagements.set(engagementId, engagement);

      logger.info('Engagement logged successfully', {
        engagementId,
        customerId: engagement.customerId,
        leadId: engagement.leadId,
        type: engagement.type,
        outcome: engagement.outcome,
        engagementScore: engagement.engagementScore
      });

      return engagement;
    } catch (error) {
      logger.error('Failed to create engagement', { error, request });
      throw error;
    }
  }

  /**
   * Update existing engagement
   */
  async updateEngagement(engagementId: string, request: UpdateEngagementRequest): Promise<EngagementLog> {
    try {
      const engagement = this.engagements.get(engagementId);
      if (!engagement) {
        throw new Error(`Engagement not found: ${engagementId}`);
      }

      // Update engagement properties
      Object.assign(engagement, {
        ...request,
        updatedAt: new Date()
      });

      this.engagements.set(engagementId, engagement);

      logger.info('Engagement updated successfully', {
        engagementId,
        updatedFields: Object.keys(request)
      });

      return engagement;
    } catch (error) {
      logger.error('Failed to update engagement', { error, engagementId, request });
      throw error;
    }
  }

  /**
   * Get engagement by ID
   */
  async getEngagementById(engagementId: string): Promise<EngagementLog | null> {
    return this.engagements.get(engagementId) || null;
  }

  /**
   * Search engagements with filters
   */
  async searchEngagements(filters: EngagementSearchFilters, page = 1, limit = 20): Promise<{
    engagements: EngagementLog[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    try {
      let filteredEngagements = Array.from(this.engagements.values());

      // Apply filters
      if (filters.customerId) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          engagement.customerId === filters.customerId
        );
      }

      if (filters.leadId) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          engagement.leadId === filters.leadId
        );
      }

      if (filters.type?.length) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          filters.type!.includes(engagement.type)
        );
      }

      if (filters.direction?.length) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          filters.direction!.includes(engagement.direction)
        );
      }

      if (filters.outcome?.length) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          filters.outcome!.includes(engagement.outcome)
        );
      }

      if (filters.sentiment?.length) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          filters.sentiment!.includes(engagement.sentiment)
        );
      }

      if (filters.assignedTo) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          engagement.assignedTo === filters.assignedTo
        );
      }

      if (filters.tags?.length) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          filters.tags!.some(tag => engagement.tags.includes(tag))
        );
      }

      if (filters.createdAfter) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          engagement.createdAt >= filters.createdAfter!
        );
      }

      if (filters.createdBefore) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          engagement.createdAt <= filters.createdBefore!
        );
      }

      if (filters.followUpRequired !== undefined) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          engagement.followUpRequired === filters.followUpRequired
        );
      }

      if (filters.followUpDateFrom) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          engagement.followUpDate && engagement.followUpDate >= filters.followUpDateFrom!
        );
      }

      if (filters.followUpDateTo) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          engagement.followUpDate && engagement.followUpDate <= filters.followUpDateTo!
        );
      }

      if (filters.minEngagementScore !== undefined) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          engagement.engagementScore >= filters.minEngagementScore!
        );
      }

      if (filters.maxEngagementScore !== undefined) {
        filteredEngagements = filteredEngagements.filter(engagement => 
          engagement.engagementScore <= filters.maxEngagementScore!
        );
      }

      if (filters.searchTerm) {
        const searchTerm = filters.searchTerm.toLowerCase();
        filteredEngagements = filteredEngagements.filter(engagement =>
          engagement.subject.toLowerCase().includes(searchTerm) ||
          engagement.description.toLowerCase().includes(searchTerm) ||
          engagement.tags.some(tag => tag.toLowerCase().includes(searchTerm)) ||
          (engagement.nextSteps && engagement.nextSteps.toLowerCase().includes(searchTerm))
        );
      }

      // Sort by creation date (newest first)
      filteredEngagements.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      // Apply pagination
      const total = filteredEngagements.length;
      const totalPages = Math.ceil(total / limit);
      const startIndex = (page - 1) * limit;
      const paginatedEngagements = filteredEngagements.slice(startIndex, startIndex + limit);

      logger.info('Engagement search completed', {
        filters,
        total,
        page,
        limit,
        resultCount: paginatedEngagements.length
      });

      return {
        engagements: paginatedEngagements,
        total,
        page,
        totalPages
      };
    } catch (error) {
      logger.error('Failed to search engagements', { error, filters });
      throw error;
    }
  }

  /**
   * Get customer engagement history
   */
  async getCustomerEngagements(customerId: string, limit = 50): Promise<EngagementLog[]> {
    const customerEngagements = Array.from(this.engagements.values())
      .filter(engagement => engagement.customerId === customerId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);

    logger.info('Customer engagement history retrieved', {
      customerId,
      engagementCount: customerEngagements.length
    });

    return customerEngagements;
  }

  /**
   * Get lead engagement history
   */
  async getLeadEngagements(leadId: string, limit = 50): Promise<EngagementLog[]> {
    const leadEngagements = Array.from(this.engagements.values())
      .filter(engagement => engagement.leadId === leadId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);

    logger.info('Lead engagement history retrieved', {
      leadId,
      engagementCount: leadEngagements.length
    });

    return leadEngagements;
  }

  /**
   * Get engagements requiring follow-up
   */
  async getFollowUpEngagements(assignedTo?: string): Promise<EngagementLog[]> {
    let followUpEngagements = Array.from(this.engagements.values())
      .filter(engagement => 
        engagement.followUpRequired && 
        (!engagement.followUpDate || engagement.followUpDate <= new Date())
      );

    if (assignedTo) {
      followUpEngagements = followUpEngagements.filter(engagement => 
        engagement.assignedTo === assignedTo
      );
    }

    // Sort by follow-up date (overdue first)
    followUpEngagements.sort((a, b) => {
      if (!a.followUpDate) return 1;
      if (!b.followUpDate) return -1;
      return a.followUpDate.getTime() - b.followUpDate.getTime();
    });

    logger.info('Follow-up engagements retrieved', {
      assignedTo,
      count: followUpEngagements.length
    });

    return followUpEngagements;
  }

  /**
   * Generate engagement analytics
   */
  async generateAnalytics(filters?: EngagementSearchFilters): Promise<EngagementAnalytics> {
    try {
      let engagements = Array.from(this.engagements.values());

      // Apply filters if provided
      if (filters) {
        const searchResult = await this.searchEngagements(filters, 1, 999999);
        engagements = searchResult.engagements;
      }

      const totalEngagements = engagements.length;

      // Engagement by type
      const engagementsByType = {} as Record<EngagementType, number>;
      Object.values(EngagementType).forEach(type => {
        engagementsByType[type] = engagements.filter(e => e.type === type).length;
      });

      // Engagement by outcome
      const engagementsByOutcome = {} as Record<EngagementOutcome, number>;
      Object.values(EngagementOutcome).forEach(outcome => {
        engagementsByOutcome[outcome] = engagements.filter(e => e.outcome === outcome).length;
      });

      // Engagement by sentiment
      const engagementsBySentiment = {
        positive: engagements.filter(e => e.sentiment === 'positive').length,
        neutral: engagements.filter(e => e.sentiment === 'neutral').length,
        negative: engagements.filter(e => e.sentiment === 'negative').length
      };

      // Average engagement score
      const averageEngagementScore = engagements.length > 0 
        ? engagements.reduce((sum, e) => sum + e.engagementScore, 0) / engagements.length 
        : 0;

      // Average duration
      const engagementsWithDuration = engagements.filter(e => e.duration !== undefined);
      const averageDuration = engagementsWithDuration.length > 0
        ? engagementsWithDuration.reduce((sum, e) => sum + (e.duration || 0), 0) / engagementsWithDuration.length
        : 0;

      // Response rate (outbound engagements that got a positive outcome)
      const outboundEngagements = engagements.filter(e => e.direction === EngagementDirection.OUTBOUND);
      const responseRate = outboundEngagements.length > 0
        ? outboundEngagements.filter(e => e.outcome === EngagementOutcome.POSITIVE).length / outboundEngagements.length * 100
        : 0;

      // Follow-up rate
      const engagementsRequiringFollowUp = engagements.filter(e => e.followUpRequired);
      const followUpRate = engagements.length > 0
        ? engagementsRequiringFollowUp.length / engagements.length * 100
        : 0;

      // Engagement trends (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      const recentEngagements = engagements.filter(e => e.createdAt >= thirtyDaysAgo);
      const engagementTrends = this.generateDailyTrends(recentEngagements);

      const analytics: EngagementAnalytics = {
        totalEngagements,
        engagementsByType,
        engagementsByOutcome,
        engagementsBySentiment,
        averageEngagementScore: Math.round(averageEngagementScore * 100) / 100,
        averageDuration: Math.round(averageDuration * 100) / 100,
        responseRate: Math.round(responseRate * 100) / 100,
        followUpRate: Math.round(followUpRate * 100) / 100,
        engagementTrends
      };

      logger.info('Engagement analytics generated', {
        totalEngagements,
        averageScore: analytics.averageEngagementScore,
        responseRate: analytics.responseRate
      });

      return analytics;
    } catch (error) {
      logger.error('Failed to generate engagement analytics', { error, filters });
      throw error;
    }
  }

  /**
   * Bulk update engagements
   */
  async bulkUpdateEngagements(engagementIds: string[], updates: Partial<UpdateEngagementRequest>): Promise<{
    updated: EngagementLog[];
    failed: Array<{ engagementId: string; error: string }>;
  }> {
    const updated: EngagementLog[] = [];
    const failed: Array<{ engagementId: string; error: string }> = [];

    for (const engagementId of engagementIds) {
      try {
        const engagement = await this.updateEngagement(engagementId, updates);
        updated.push(engagement);
      } catch (error) {
        failed.push({
          engagementId,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    logger.info('Bulk engagement update completed', {
      totalRequested: engagementIds.length,
      updated: updated.length,
      failed: failed.length,
      updates
    });

    return { updated, failed };
  }

  // Private helper methods

  private generateDailyTrends(engagements: EngagementLog[]): Array<{
    date: string;
    count: number;
    averageScore: number;
  }> {
    const dailyData = new Map<string, { count: number; totalScore: number }>();

    engagements.forEach(engagement => {
      const dateKey = engagement.createdAt.toISOString().split('T')[0];
      const existing = dailyData.get(dateKey) || { count: 0, totalScore: 0 };
      
      dailyData.set(dateKey, {
        count: existing.count + 1,
        totalScore: existing.totalScore + engagement.engagementScore
      });
    });

    return Array.from(dailyData.entries())
      .map(([date, data]) => ({
        date,
        count: data.count,
        averageScore: Math.round((data.totalScore / data.count) * 100) / 100
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }
}
