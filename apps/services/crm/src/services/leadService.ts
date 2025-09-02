import { v4 as uuidv4 } from 'uuid';

// Temporarily define types here until workspace deps are resolved
interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  updatedBy?: string;
}

export enum LeadSource {
  WEBSITE = 'website',
  SOCIAL_MEDIA = 'social_media',
  EMAIL_CAMPAIGN = 'email_campaign',
  PHONE_CALL = 'phone_call',
  REFERRAL = 'referral',
  TRADE_SHOW = 'trade_show',
  WEBINAR = 'webinar',
  CONTENT_DOWNLOAD = 'content_download',
  PARTNER = 'partner',
  ADVERTISING = 'advertising',
  COLD_OUTREACH = 'cold_outreach',
  OTHER = 'other'
}

export enum LeadStatus {
  NEW = 'new',
  CONTACTED = 'contacted',
  QUALIFIED = 'qualified',
  PROPOSAL = 'proposal',
  NEGOTIATION = 'negotiation',
  CLOSED_WON = 'closed_won',
  CLOSED_LOST = 'closed_lost',
  NURTURING = 'nurturing',
  UNQUALIFIED = 'unqualified'
}

export enum Priority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent'
}

export enum LifecycleStage {
  LEAD = 'lead',
  MARKETING_QUALIFIED_LEAD = 'marketing_qualified_lead',
  SALES_QUALIFIED_LEAD = 'sales_qualified_lead',
  OPPORTUNITY = 'opportunity',
  CUSTOMER = 'customer',
  EVANGELIST = 'evangelist'
}

export interface GeoLocation {
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
  accuracy?: number;
  capturedAt: Date;
}

export interface LeadAttachment extends BaseEntity {
  leadId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  filePath: string;
  description?: string;
  isPublic: boolean;
}

export interface LeadCaptureMetadata {
  captureMethod: 'form' | 'api' | 'import' | 'manual' | 'chat';
  userAgent?: string;
  ipAddress?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  deviceType?: string;
  attachments?: LeadAttachment[];
}

export interface Lead extends BaseEntity {
  leadNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company?: string;
  title?: string;
  source: LeadSource;
  status: LeadStatus;
  priority: Priority;
  qualificationScore: number;
  estimatedValue?: number;
  expectedCloseDate?: Date;
  assignedTo?: string;
  geolocation?: GeoLocation;
  captureMetadata: LeadCaptureMetadata;
  notes?: string;
  tags: string[];
  customFields?: Record<string, any>;
}

// Simple logger
const createServiceLogger = (service: string) => ({
  info: (message: string, meta?: any) => console.log(`[${service}] INFO:`, message, meta || ''),
  error: (message: string, meta?: any) => console.error(`[${service}] ERROR:`, message, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[${service}] WARN:`, message, meta || '')
});

const logger = createServiceLogger('crm-lead-service');

export interface CreateLeadRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company?: string;
  title?: string;
  source: LeadSource;
  priority?: Priority;
  estimatedValue?: number;
  expectedCloseDate?: Date;
  notes?: string;
  tags?: string[];
  customFields?: Record<string, any>;
  geolocation?: GeoLocation;
  captureMetadata?: Partial<LeadCaptureMetadata>;
}

export interface UpdateLeadRequest extends Partial<CreateLeadRequest> {
  status?: LeadStatus;
  assignedTo?: string;
  qualificationScore?: number;
}

export interface LeadSearchFilters {
  status?: LeadStatus[];
  source?: LeadSource[];
  priority?: Priority[];
  assignedTo?: string;
  tags?: string[];
  createdAfter?: Date;
  createdBefore?: Date;
  minEstimatedValue?: number;
  maxEstimatedValue?: number;
  qualificationScoreMin?: number;
  qualificationScoreMax?: number;
  searchTerm?: string;
}

export interface LeadQualificationCriteria {
  hasValidEmail: boolean;
  hasValidPhone: boolean;
  hasCompany: boolean;
  hasEstimatedValue: boolean;
  engagementLevel: number;
  fitScore: number;
}

export class LeadService {
  private static instance: LeadService;
  private leads: Map<string, Lead> = new Map();

  public static getInstance(): LeadService {
    if (!LeadService.instance) {
      LeadService.instance = new LeadService();
    }
    return LeadService.instance;
  }

  private constructor() {
    logger.info('Lead Service initialized');
  }

  /**
   * Create a new lead with geolocation and metadata capture
   */
  async createLead(request: CreateLeadRequest, ipAddress?: string): Promise<Lead> {
    try {
      const leadId = uuidv4();
      const leadNumber = this.generateLeadNumber();
      
      // Enhance geolocation data from IP if not provided
      let geolocation = request.geolocation;
      if (!geolocation && ipAddress) {
        geolocation = this.getGeolocationFromIP(ipAddress);
      }

      // Calculate initial qualification score
      const qualificationScore = this.calculateQualificationScore({
        hasValidEmail: this.isValidEmail(request.email),
        hasValidPhone: this.isValidPhone(request.phone),
        hasCompany: !!request.company,
        hasEstimatedValue: !!request.estimatedValue,
        engagementLevel: 0,
        fitScore: this.calculateFitScore(request)
      });

      const now = new Date();
      const lead: Lead = {
        id: leadId,
        leadNumber,
        firstName: request.firstName,
        lastName: request.lastName,
        email: request.email,
        phone: request.phone,
        company: request.company,
        title: request.title,
        source: request.source,
        status: LeadStatus.NEW,
        priority: request.priority || Priority.MEDIUM,
        qualificationScore,
        estimatedValue: request.estimatedValue,
        expectedCloseDate: request.expectedCloseDate,
        geolocation,
        captureMetadata: {
          captureMethod: request.captureMetadata?.captureMethod || 'manual',
          userAgent: request.captureMetadata?.userAgent,
          ipAddress,
          referrer: request.captureMetadata?.referrer,
          utmSource: request.captureMetadata?.utmSource,
          utmMedium: request.captureMetadata?.utmMedium,
          utmCampaign: request.captureMetadata?.utmCampaign,
          deviceType: request.captureMetadata?.deviceType,
          attachments: []
        },
        notes: request.notes,
        tags: request.tags || [],
        customFields: request.customFields,
        createdAt: now,
        updatedAt: now
      };

      this.leads.set(leadId, lead);

      logger.info('Lead created successfully', {
        leadId,
        leadNumber,
        email: lead.email,
        source: lead.source,
        qualificationScore
      });

      return lead;
    } catch (error) {
      logger.error('Failed to create lead', { error, request });
      throw error;
    }
  }

  /**
   * Update existing lead
   */
  async updateLead(leadId: string, request: UpdateLeadRequest): Promise<Lead> {
    try {
      const lead = this.leads.get(leadId);
      if (!lead) {
        throw new Error(`Lead not found: ${leadId}`);
      }

      // Update lead properties
      Object.assign(lead, {
        ...request,
        updatedAt: new Date()
      });

      // Recalculate qualification score if relevant fields changed
      if (request.email || request.phone || request.company || request.estimatedValue) {
        lead.qualificationScore = this.calculateQualificationScore({
          hasValidEmail: this.isValidEmail(lead.email),
          hasValidPhone: this.isValidPhone(lead.phone),
          hasCompany: !!lead.company,
          hasEstimatedValue: !!lead.estimatedValue,
          engagementLevel: lead.qualificationScore > 50 ? 1 : 0,
          fitScore: this.calculateFitScore(lead)
        });
      }

      this.leads.set(leadId, lead);

      logger.info('Lead updated successfully', {
        leadId,
        leadNumber: lead.leadNumber,
        updatedFields: Object.keys(request)
      });

      return lead;
    } catch (error) {
      logger.error('Failed to update lead', { error, leadId, request });
      throw error;
    }
  }

  /**
   * Get lead by ID
   */
  async getLeadById(leadId: string): Promise<Lead | null> {
    return this.leads.get(leadId) || null;
  }

  /**
   * Search leads with filters
   */
  async searchLeads(filters: LeadSearchFilters, page = 1, limit = 20): Promise<{
    leads: Lead[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    try {
      let filteredLeads = Array.from(this.leads.values());

      // Apply filters
      if (filters.status?.length) {
        filteredLeads = filteredLeads.filter(lead => 
          filters.status!.includes(lead.status)
        );
      }

      if (filters.source?.length) {
        filteredLeads = filteredLeads.filter(lead => 
          filters.source!.includes(lead.source)
        );
      }

      if (filters.priority?.length) {
        filteredLeads = filteredLeads.filter(lead => 
          filters.priority!.includes(lead.priority)
        );
      }

      if (filters.assignedTo) {
        filteredLeads = filteredLeads.filter(lead => 
          lead.assignedTo === filters.assignedTo
        );
      }

      if (filters.tags?.length) {
        filteredLeads = filteredLeads.filter(lead => 
          filters.tags!.some(tag => lead.tags.includes(tag))
        );
      }

      if (filters.createdAfter) {
        filteredLeads = filteredLeads.filter(lead => 
          lead.createdAt >= filters.createdAfter!
        );
      }

      if (filters.createdBefore) {
        filteredLeads = filteredLeads.filter(lead => 
          lead.createdAt <= filters.createdBefore!
        );
      }

      if (filters.minEstimatedValue !== undefined) {
        filteredLeads = filteredLeads.filter(lead => 
          (lead.estimatedValue || 0) >= filters.minEstimatedValue!
        );
      }

      if (filters.maxEstimatedValue !== undefined) {
        filteredLeads = filteredLeads.filter(lead => 
          (lead.estimatedValue || 0) <= filters.maxEstimatedValue!
        );
      }

      if (filters.searchTerm) {
        const searchTerm = filters.searchTerm.toLowerCase();
        filteredLeads = filteredLeads.filter(lead =>
          lead.firstName.toLowerCase().includes(searchTerm) ||
          lead.lastName.toLowerCase().includes(searchTerm) ||
          lead.email.toLowerCase().includes(searchTerm) ||
          lead.phone.includes(searchTerm) ||
          (lead.company && lead.company.toLowerCase().includes(searchTerm))
        );
      }

      // Sort by creation date (newest first)
      filteredLeads.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      // Apply pagination
      const total = filteredLeads.length;
      const totalPages = Math.ceil(total / limit);
      const startIndex = (page - 1) * limit;
      const paginatedLeads = filteredLeads.slice(startIndex, startIndex + limit);

      logger.info('Leads search completed', {
        filters,
        total,
        page,
        limit,
        resultCount: paginatedLeads.length
      });

      return {
        leads: paginatedLeads,
        total,
        page,
        totalPages
      };
    } catch (error) {
      logger.error('Failed to search leads', { error, filters });
      throw error;
    }
  }

  /**
   * Convert lead to customer
   */
  async convertLead(leadId: string, conversionReason?: string): Promise<{
    lead: Lead;
    customerId: string;
  }> {
    try {
      const lead = this.leads.get(leadId);
      if (!lead) {
        throw new Error(`Lead not found: ${leadId}`);
      }

      if (lead.status === LeadStatus.CLOSED_WON) {
        throw new Error('Lead is already converted');
      }

      // Update lead status
      lead.status = LeadStatus.CLOSED_WON;
      lead.updatedAt = new Date();
      
      // In a real implementation, this would create a customer record
      const customerId = uuidv4();

      this.leads.set(leadId, lead);

      logger.info('Lead converted to customer', {
        leadId,
        leadNumber: lead.leadNumber,
        customerId,
        conversionReason
      });

      return {
        lead,
        customerId
      };
    } catch (error) {
      logger.error('Failed to convert lead', { error, leadId });
      throw error;
    }
  }

  /**
   * Attach file to lead
   */
  async attachFile(leadId: string, attachment: Omit<LeadAttachment, 'id' | 'leadId' | 'createdAt' | 'updatedAt'>): Promise<LeadAttachment> {
    try {
      const lead = this.leads.get(leadId);
      if (!lead) {
        throw new Error(`Lead not found: ${leadId}`);
      }

      const now = new Date();
      const leadAttachment: LeadAttachment = {
        id: uuidv4(),
        leadId,
        ...attachment,
        createdAt: now,
        updatedAt: now
      };

      if (!lead.captureMetadata.attachments) {
        lead.captureMetadata.attachments = [];
      }
      lead.captureMetadata.attachments.push(leadAttachment);
      lead.updatedAt = now;

      this.leads.set(leadId, lead);

      logger.info('File attached to lead', {
        leadId,
        attachmentId: leadAttachment.id,
        fileName: attachment.fileName,
        fileSize: attachment.fileSize
      });

      return leadAttachment;
    } catch (error) {
      logger.error('Failed to attach file to lead', { error, leadId });
      throw error;
    }
  }

  /**
   * Bulk update leads
   */
  async bulkUpdateLeads(leadIds: string[], updates: Partial<UpdateLeadRequest>): Promise<{
    updated: Lead[];
    failed: Array<{ leadId: string; error: string }>;
  }> {
    const updated: Lead[] = [];
    const failed: Array<{ leadId: string; error: string }> = [];

    for (const leadId of leadIds) {
      try {
        const lead = await this.updateLead(leadId, updates);
        updated.push(lead);
      } catch (error) {
        failed.push({
          leadId,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    logger.info('Bulk lead update completed', {
      totalRequested: leadIds.length,
      updated: updated.length,
      failed: failed.length,
      updates
    });

    return { updated, failed };
  }

  // Private helper methods

  private generateLeadNumber(): string {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `LD${timestamp}${random}`;
  }

  private getGeolocationFromIP(ipAddress: string): GeoLocation | undefined {
    try {
      // For now, return a placeholder geolocation
      // In production, this would use a real geolocation service
      logger.warn('Geolocation service not implemented, returning placeholder', { ipAddress });
      
      return {
        latitude: 0,
        longitude: 0,
        city: 'Unknown',
        country: 'Unknown',
        accuracy: 100000, // Very low accuracy for placeholder
        capturedAt: new Date()
      };
    } catch (error) {
      logger.warn('Failed to get geolocation from IP', { ipAddress, error });
    }
    return undefined;
  }

  private calculateQualificationScore(criteria: LeadQualificationCriteria): number {
    let score = 0;
    
    if (criteria.hasValidEmail) score += 20;
    if (criteria.hasValidPhone) score += 15;
    if (criteria.hasCompany) score += 15;
    if (criteria.hasEstimatedValue) score += 20;
    
    score += criteria.engagementLevel * 10;
    score += criteria.fitScore;

    return Math.min(100, Math.max(0, score));
  }

  private calculateFitScore(lead: CreateLeadRequest | Lead): number {
    let score = 0;
    
    // Company size indicator
    if (lead.title) {
      const seniorTitles = ['director', 'manager', 'vp', 'president', 'ceo', 'cto', 'cfo'];
      if (seniorTitles.some(title => lead.title!.toLowerCase().includes(title))) {
        score += 15;
      }
    }

    // Estimated value indicator
    if (lead.estimatedValue) {
      if (lead.estimatedValue > 100000) score += 15;
      else if (lead.estimatedValue > 50000) score += 10;
      else if (lead.estimatedValue > 10000) score += 5;
    }

    return Math.min(30, score);
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  private isValidPhone(phone: string): boolean {
    const phoneRegex = /^[\+]?[\d\s\-\(\)]{10,}$/;
    return phoneRegex.test(phone);
  }
}
