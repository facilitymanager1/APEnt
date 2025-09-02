import { v4 as uuidv4 } from 'uuid';

// Simple logger for this service
const createServiceLogger = (service: string) => ({
  info: (message: string, meta?: any) => console.log(`[${service}] INFO:`, message, meta || ''),
  error: (message: string, meta?: any) => console.error(`[${service}] ERROR:`, message, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[${service}] WARN:`, message, meta || '')
});

const logger = createServiceLogger('crm-campaign-builder');

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  updatedBy?: string;
}

export enum MessageChannel {
  WHATSAPP = 'whatsapp',
  SMS = 'sms',
  EMAIL = 'email'
}

export enum CampaignStatus {
  DRAFT = 'draft',
  SCHEDULED = 'scheduled',
  RUNNING = 'running',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

export enum MessageType {
  TEXT = 'text',
  HTML = 'html',
  TEMPLATE = 'template',
  RICH_MEDIA = 'rich_media'
}

export enum DripTiming {
  IMMEDIATE = 'immediate',
  DELAYED = 'delayed',
  SCHEDULED = 'scheduled',
  TRIGGER_BASED = 'trigger_based'
}

export enum ABTestMetric {
  OPEN_RATE = 'open_rate',
  CLICK_RATE = 'click_rate',
  CONVERSION_RATE = 'conversion_rate',
  REDEMPTION_RATE = 'redemption_rate',
  RESPONSE_RATE = 'response_rate'
}

export interface MessageContent {
  subject?: string; // For email
  body: string;
  htmlBody?: string; // For email HTML version
  mediaUrl?: string; // For WhatsApp/SMS media
  templateId?: string; // For template-based messages
  templateVariables?: Record<string, string>;
  callToAction?: {
    text: string;
    url: string;
    trackingId?: string;
  };
}

export interface DripStep {
  id: string;
  stepNumber: number;
  name: string;
  timing: DripTiming;
  delayHours?: number; // For delayed timing
  scheduledAt?: Date; // For scheduled timing
  triggerCondition?: string; // For trigger-based timing
  channel: MessageChannel;
  messageType: MessageType;
  content: MessageContent;
  isActive: boolean;
}

export interface ABTestVariant {
  id: string;
  name: string;
  description?: string;
  trafficPercentage: number; // 0-100
  content: MessageContent;
  isControl: boolean;
}

export interface CampaignAudience {
  segmentIds: string[]; // References to customer segments
  totalCustomers?: number;
  includeFilters?: {
    tags?: string[];
    customerTypes?: string[];
    minHealthScore?: number;
    maxChurnRisk?: string;
  };
  excludeFilters?: {
    tags?: string[];
    customerTypes?: string[];
    recentCampaignIds?: string[];
  };
}

export interface CampaignSchedule {
  startDate: Date;
  endDate?: Date;
  timezone: string;
  sendHours?: {
    start: number; // 0-23
    end: number; // 0-23
  };
  sendDays?: number[]; // 0-6 (Sunday-Saturday)
  maxSendsPerDay?: number;
  rateLimitPerHour?: number;
}

export interface Campaign extends BaseEntity {
  name: string;
  description?: string;
  status: CampaignStatus;
  audience: CampaignAudience;
  schedule: CampaignSchedule;
  dripSteps: DripStep[];
  abTestConfig?: {
    isEnabled: boolean;
    variants: ABTestVariant[];
    testMetric: ABTestMetric;
    testDurationHours: number;
    winnerSelectionCriteria: 'automatic' | 'manual';
    confidenceLevel: number; // 90, 95, 99
  };
  trackingConfig: {
    trackOpens: boolean;
    trackClicks: boolean;
    trackRedemptions: boolean;
    utmParameters?: {
      source: string;
      medium: string;
      campaign: string;
      term?: string;
      content?: string;
    };
  };
  budget?: {
    maxSpend: number;
    costPerMessage: Record<MessageChannel, number>;
    spentAmount: number;
  };
  tags?: string[];
  approvalRequired?: boolean;
  approvedBy?: string;
  approvedAt?: Date;
}

export interface CampaignExecution extends BaseEntity {
  campaignId: string;
  customerId: string;
  dripStepId: string;
  variantId?: string; // For A/B tests
  channel: MessageChannel;
  status: 'pending' | 'sent' | 'delivered' | 'failed' | 'bounced';
  sentAt?: Date;
  deliveredAt?: Date;
  failureReason?: string;
  messageId?: string; // External provider message ID
  cost?: number;
}

export interface CampaignInteraction extends BaseEntity {
  campaignId: string;
  executionId: string;
  customerId: string;
  interactionType: 'open' | 'click' | 'reply' | 'redemption' | 'unsubscribe';
  timestamp: Date;
  metadata?: {
    clickedUrl?: string;
    redemptionCode?: string;
    redemptionValue?: number;
    userAgent?: string;
    ipAddress?: string;
    location?: string;
  };
}

export interface CampaignAnalytics {
  campaignId: string;
  overview: {
    totalSent: number;
    totalDelivered: number;
    totalFailed: number;
    totalOpened: number;
    totalClicked: number;
    totalRedemptions: number;
    totalCost: number;
    roi: number;
    revenueGenerated: number;
  };
  rates: {
    deliveryRate: number;
    openRate: number;
    clickRate: number;
    conversionRate: number;
    redemptionRate: number;
    unsubscribeRate: number;
  };
  channelBreakdown: Record<MessageChannel, {
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    cost: number;
  }>;
  abTestResults?: {
    variants: Record<string, {
      name: string;
      trafficPercentage: number;
      metrics: {
        opens: number;
        clicks: number;
        conversions: number;
        redemptions: number;
      };
      rates: {
        openRate: number;
        clickRate: number;
        conversionRate: number;
        redemptionRate: number;
      };
      isWinner?: boolean;
      confidenceLevel?: number;
    }>;
    winnerDeclaredAt?: Date;
    testStatus: 'running' | 'completed' | 'inconclusive';
  };
  timeline: {
    date: string;
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    redemptions: number;
  }[];
}

// ============================================================================
// CAMPAIGN BUILDER SERVICE
// ============================================================================

export class CampaignBuilderService {
  private static instance: CampaignBuilderService;
  private campaigns: Map<string, Campaign> = new Map();
  private executions: Map<string, CampaignExecution[]> = new Map(); // campaignId -> executions
  private interactions: Map<string, CampaignInteraction[]> = new Map(); // campaignId -> interactions

  public static getInstance(): CampaignBuilderService {
    if (!CampaignBuilderService.instance) {
      CampaignBuilderService.instance = new CampaignBuilderService();
    }
    return CampaignBuilderService.instance;
  }

  private constructor() {
    this.initializeSampleData();
    logger.info('Campaign Builder Service initialized');
  }

  /**
   * Initialize with sample campaigns and data
   */
  private initializeSampleData(): void {
    const sampleCampaign: Campaign = {
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
      name: 'Welcome Series - New Enterprise Customers',
      description: 'Multi-channel welcome campaign for new enterprise customers',
      status: CampaignStatus.DRAFT,
      audience: {
        segmentIds: ['465a15cf-41ef-48b2-96a3-f62977e1f590'], // High-Value Mumbai Customers
        totalCustomers: 1,
        includeFilters: {
          customerTypes: ['enterprise'],
          minHealthScore: 70
        },
        excludeFilters: {
          tags: ['unsubscribed']
        }
      },
      schedule: {
        startDate: new Date('2025-08-05T09:00:00Z'),
        endDate: new Date('2025-08-20T18:00:00Z'),
        timezone: 'Asia/Kolkata',
        sendHours: { start: 9, end: 18 },
        sendDays: [1, 2, 3, 4, 5], // Monday to Friday
        maxSendsPerDay: 1000,
        rateLimitPerHour: 100
      },
      dripSteps: [
        {
          id: uuidv4(),
          stepNumber: 1,
          name: 'Welcome Email',
          timing: DripTiming.IMMEDIATE,
          channel: MessageChannel.EMAIL,
          messageType: MessageType.HTML,
          content: {
            subject: 'Welcome to APEnt Technologies - Your Success Starts Here!',
            body: 'Welcome to APEnt Technologies! We\'re excited to help you streamline your business operations.',
            htmlBody: '<h1>Welcome to APEnt Technologies!</h1><p>We\'re excited to help you streamline your business operations.</p>',
            callToAction: {
              text: 'Get Started',
              url: 'https://apent.com/onboarding',
              trackingId: 'welcome-cta-1'
            }
          },
          isActive: true
        },
        {
          id: uuidv4(),
          stepNumber: 2,
          name: 'WhatsApp Follow-up',
          timing: DripTiming.DELAYED,
          delayHours: 24,
          channel: MessageChannel.WHATSAPP,
          messageType: MessageType.TEXT,
          content: {
            body: 'Hi {{firstName}}! This is APEnt Technologies. Did you have a chance to explore our platform? Reply HELP if you need assistance.',
            callToAction: {
              text: 'View Dashboard',
              url: 'https://apent.com/dashboard',
              trackingId: 'whatsapp-cta-2'
            }
          },
          isActive: true
        },
        {
          id: uuidv4(),
          stepNumber: 3,
          name: 'Product Demo Invitation',
          timing: DripTiming.DELAYED,
          delayHours: 72,
          channel: MessageChannel.EMAIL,
          messageType: MessageType.HTML,
          content: {
            subject: 'Ready for a personalized demo of APEnt?',
            body: 'Book a personalized demo to see how APEnt can transform your business.',
            htmlBody: '<h2>Ready for a personalized demo?</h2><p>Book a personalized demo to see how APEnt can transform your business.</p>',
            callToAction: {
              text: 'Book Demo',
              url: 'https://apent.com/demo',
              trackingId: 'demo-cta-3'
            }
          },
          isActive: true
        }
      ],
      abTestConfig: {
        isEnabled: true,
        variants: [
          {
            id: uuidv4(),
            name: 'Control - Standard Welcome',
            description: 'Standard welcome message',
            trafficPercentage: 50,
            isControl: true,
            content: {
              subject: 'Welcome to APEnt Technologies',
              body: 'Welcome! We\'re excited to have you on board.',
              htmlBody: '<h1>Welcome!</h1><p>We\'re excited to have you on board.</p>'
            }
          },
          {
            id: uuidv4(),
            name: 'Variant A - Personalized Welcome',
            description: 'Personalized welcome with customer name and company',
            trafficPercentage: 50,
            isControl: false,
            content: {
              subject: 'Welcome {{firstName}} from {{company}} to APEnt!',
              body: 'Hi {{firstName}}! Welcome to APEnt Technologies. We\'re excited to help {{company}} achieve its goals.',
              htmlBody: '<h1>Hi {{firstName}}!</h1><p>Welcome to APEnt Technologies. We\'re excited to help {{company}} achieve its goals.</p>'
            }
          }
        ],
        testMetric: ABTestMetric.OPEN_RATE,
        testDurationHours: 48,
        winnerSelectionCriteria: 'automatic',
        confidenceLevel: 95
      },
      trackingConfig: {
        trackOpens: true,
        trackClicks: true,
        trackRedemptions: true,
        utmParameters: {
          source: 'apent',
          medium: 'email',
          campaign: 'welcome-series',
          content: 'enterprise'
        }
      },
      budget: {
        maxSpend: 10000,
        costPerMessage: {
          [MessageChannel.EMAIL]: 0.02,
          [MessageChannel.SMS]: 0.05,
          [MessageChannel.WHATSAPP]: 0.03
        },
        spentAmount: 0
      },
      tags: ['welcome', 'enterprise', 'onboarding'],
      approvalRequired: false
    };

    this.campaigns.set(sampleCampaign.id, sampleCampaign);

    // Sample executions
    const sampleExecutions: CampaignExecution[] = [
      {
        id: uuidv4(),
        createdAt: new Date('2025-08-04T10:00:00Z'),
        updatedAt: new Date('2025-08-04T10:01:00Z'),
        campaignId: sampleCampaign.id,
        customerId: '1',
        dripStepId: sampleCampaign.dripSteps[0].id,
        variantId: sampleCampaign.abTestConfig?.variants[0].id,
        channel: MessageChannel.EMAIL,
        status: 'delivered',
        sentAt: new Date('2025-08-04T10:00:30Z'),
        deliveredAt: new Date('2025-08-04T10:01:00Z'),
        messageId: 'email_msg_001',
        cost: 0.02
      }
    ];

    this.executions.set(sampleCampaign.id, sampleExecutions);

    // Sample interactions
    const sampleInteractions: CampaignInteraction[] = [
      {
        id: uuidv4(),
        createdAt: new Date('2025-08-04T10:15:00Z'),
        updatedAt: new Date('2025-08-04T10:15:00Z'),
        campaignId: sampleCampaign.id,
        executionId: sampleExecutions[0].id,
        customerId: '1',
        interactionType: 'open',
        timestamp: new Date('2025-08-04T10:15:00Z'),
        metadata: {
          userAgent: 'Mozilla/5.0...',
          ipAddress: '192.168.1.1',
          location: 'Mumbai, India'
        }
      },
      {
        id: uuidv4(),
        createdAt: new Date('2025-08-04T10:20:00Z'),
        updatedAt: new Date('2025-08-04T10:20:00Z'),
        campaignId: sampleCampaign.id,
        executionId: sampleExecutions[0].id,
        customerId: '1',
        interactionType: 'click',
        timestamp: new Date('2025-08-04T10:20:00Z'),
        metadata: {
          clickedUrl: 'https://apent.com/onboarding?utm_source=apent&utm_medium=email',
          userAgent: 'Mozilla/5.0...',
          ipAddress: '192.168.1.1'
        }
      }
    ];

    this.interactions.set(sampleCampaign.id, sampleInteractions);

    logger.info('Sample campaign data initialized', {
      campaigns: 1,
      executions: sampleExecutions.length,
      interactions: sampleInteractions.length
    });
  }

  /**
   * Create a new campaign
   */
  async createCampaign(campaignData: Omit<Campaign, 'id' | 'createdAt' | 'updatedAt'>): Promise<Campaign> {
    try {
      const campaignId = uuidv4();
      const now = new Date();

      const campaign: Campaign = {
        ...campaignData,
        id: campaignId,
        createdAt: now,
        updatedAt: now
      };

      this.campaigns.set(campaignId, campaign);

      logger.info('Created new campaign', {
        campaignId,
        name: campaign.name,
        status: campaign.status
      });

      return campaign;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to create campaign', { error: errorMessage });
      throw new Error(`Failed to create campaign: ${errorMessage}`);
    }
  }

  /**
   * Get all campaigns
   */
  async getAllCampaigns(): Promise<Campaign[]> {
    return Array.from(this.campaigns.values());
  }

  /**
   * Get campaign by ID
   */
  async getCampaignById(campaignId: string): Promise<Campaign | null> {
    return this.campaigns.get(campaignId) || null;
  }

  /**
   * Update campaign
   */
  async updateCampaign(campaignId: string, updates: Partial<Campaign>): Promise<Campaign> {
    const campaign = this.campaigns.get(campaignId);
    if (!campaign) {
      throw new Error('Campaign not found');
    }

    const updatedCampaign: Campaign = {
      ...campaign,
      ...updates,
      id: campaignId, // Ensure ID doesn't change
      updatedAt: new Date()
    };

    this.campaigns.set(campaignId, updatedCampaign);

    logger.info('Updated campaign', { campaignId, name: updatedCampaign.name });
    return updatedCampaign;
  }

  /**
   * Delete campaign
   */
  async deleteCampaign(campaignId: string): Promise<boolean> {
    const campaign = this.campaigns.get(campaignId);
    if (!campaign) {
      return false;
    }

    this.campaigns.delete(campaignId);
    this.executions.delete(campaignId);
    this.interactions.delete(campaignId);

    logger.info('Deleted campaign', { campaignId, name: campaign.name });
    return true;
  }

  /**
   * Launch campaign (change status to running)
   */
  async launchCampaign(campaignId: string): Promise<Campaign> {
    const campaign = this.campaigns.get(campaignId);
    if (!campaign) {
      throw new Error('Campaign not found');
    }

    if (campaign.status !== CampaignStatus.DRAFT && campaign.status !== CampaignStatus.SCHEDULED) {
      throw new Error(`Cannot launch campaign with status: ${campaign.status}`);
    }

    campaign.status = CampaignStatus.RUNNING;
    campaign.updatedAt = new Date();

    this.campaigns.set(campaignId, campaign);

    logger.info('Launched campaign', { campaignId, name: campaign.name });
    return campaign;
  }

  /**
   * Pause campaign
   */
  async pauseCampaign(campaignId: string): Promise<Campaign> {
    const campaign = this.campaigns.get(campaignId);
    if (!campaign) {
      throw new Error('Campaign not found');
    }

    if (campaign.status !== CampaignStatus.RUNNING) {
      throw new Error(`Cannot pause campaign with status: ${campaign.status}`);
    }

    campaign.status = CampaignStatus.PAUSED;
    campaign.updatedAt = new Date();

    this.campaigns.set(campaignId, campaign);

    logger.info('Paused campaign', { campaignId, name: campaign.name });
    return campaign;
  }

  /**
   * Get campaign analytics
   */
  async getCampaignAnalytics(campaignId: string): Promise<CampaignAnalytics> {
    const campaign = this.campaigns.get(campaignId);
    if (!campaign) {
      throw new Error('Campaign not found');
    }

    const executions = this.executions.get(campaignId) || [];
    const interactions = this.interactions.get(campaignId) || [];

    const overview = {
      totalSent: executions.filter(e => e.status === 'sent' || e.status === 'delivered').length,
      totalDelivered: executions.filter(e => e.status === 'delivered').length,
      totalFailed: executions.filter(e => e.status === 'failed' || e.status === 'bounced').length,
      totalOpened: interactions.filter(i => i.interactionType === 'open').length,
      totalClicked: interactions.filter(i => i.interactionType === 'click').length,
      totalRedemptions: interactions.filter(i => i.interactionType === 'redemption').length,
      totalCost: executions.reduce((sum, e) => sum + (e.cost || 0), 0),
      roi: 0, // Would calculate based on revenue
      revenueGenerated: 0 // Would track from redemptions
    };

    const rates = {
      deliveryRate: overview.totalSent > 0 ? (overview.totalDelivered / overview.totalSent) * 100 : 0,
      openRate: overview.totalDelivered > 0 ? (overview.totalOpened / overview.totalDelivered) * 100 : 0,
      clickRate: overview.totalOpened > 0 ? (overview.totalClicked / overview.totalOpened) * 100 : 0,
      conversionRate: overview.totalClicked > 0 ? (overview.totalRedemptions / overview.totalClicked) * 100 : 0,
      redemptionRate: overview.totalDelivered > 0 ? (overview.totalRedemptions / overview.totalDelivered) * 100 : 0,
      unsubscribeRate: 0 // Would calculate from unsubscribe interactions
    };

    const channelBreakdown: Record<MessageChannel, any> = {
      [MessageChannel.EMAIL]: { sent: 0, delivered: 0, opened: 0, clicked: 0, cost: 0 },
      [MessageChannel.SMS]: { sent: 0, delivered: 0, opened: 0, clicked: 0, cost: 0 },
      [MessageChannel.WHATSAPP]: { sent: 0, delivered: 0, opened: 0, clicked: 0, cost: 0 }
    };

    executions.forEach(execution => {
      const channel = execution.channel;
      if (execution.status === 'sent' || execution.status === 'delivered') {
        channelBreakdown[channel].sent++;
      }
      if (execution.status === 'delivered') {
        channelBreakdown[channel].delivered++;
      }
      channelBreakdown[channel].cost += execution.cost || 0;
    });

    interactions.forEach(interaction => {
      const execution = executions.find(e => e.id === interaction.executionId);
      if (execution) {
        const channel = execution.channel;
        if (interaction.interactionType === 'open') {
          channelBreakdown[channel].opened++;
        }
        if (interaction.interactionType === 'click') {
          channelBreakdown[channel].clicked++;
        }
      }
    });

    // A/B Test Results
    let abTestResults;
    if (campaign.abTestConfig?.isEnabled) {
      const variants: Record<string, any> = {};
      
      campaign.abTestConfig.variants.forEach(variant => {
        const variantExecutions = executions.filter(e => e.variantId === variant.id);
        const variantInteractions = interactions.filter(i => {
          const execution = executions.find(e => e.id === i.executionId);
          return execution?.variantId === variant.id;
        });

        const opens = variantInteractions.filter(i => i.interactionType === 'open').length;
        const clicks = variantInteractions.filter(i => i.interactionType === 'click').length;
        const redemptions = variantInteractions.filter(i => i.interactionType === 'redemption').length;
        const delivered = variantExecutions.filter(e => e.status === 'delivered').length;

        variants[variant.id] = {
          name: variant.name,
          trafficPercentage: variant.trafficPercentage,
          metrics: {
            opens,
            clicks,
            conversions: clicks, // Simplified
            redemptions
          },
          rates: {
            openRate: delivered > 0 ? (opens / delivered) * 100 : 0,
            clickRate: opens > 0 ? (clicks / opens) * 100 : 0,
            conversionRate: clicks > 0 ? (redemptions / clicks) * 100 : 0,
            redemptionRate: delivered > 0 ? (redemptions / delivered) * 100 : 0
          }
        };
      });

      abTestResults = {
        variants,
        testStatus: 'running' as const,
        winnerDeclaredAt: undefined
      };
    }

    return {
      campaignId,
      overview,
      rates,
      channelBreakdown,
      abTestResults,
      timeline: [] // Would generate daily timeline data
    };
  }

  /**
   * Record campaign interaction (open, click, redemption)
   */
  async recordInteraction(interaction: Omit<CampaignInteraction, 'id' | 'createdAt' | 'updatedAt'>): Promise<CampaignInteraction> {
    const newInteraction: CampaignInteraction = {
      ...interaction,
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const campaignInteractions = this.interactions.get(interaction.campaignId) || [];
    campaignInteractions.push(newInteraction);
    this.interactions.set(interaction.campaignId, campaignInteractions);

    logger.info('Recorded campaign interaction', {
      campaignId: interaction.campaignId,
      customerId: interaction.customerId,
      type: interaction.interactionType
    });

    return newInteraction;
  }

  /**
   * Get campaign executions
   */
  async getCampaignExecutions(campaignId: string): Promise<CampaignExecution[]> {
    return this.executions.get(campaignId) || [];
  }

  /**
   * Get campaign interactions
   */
  async getCampaignInteractions(campaignId: string): Promise<CampaignInteraction[]> {
    return this.interactions.get(campaignId) || [];
  }

  /**
   * Simulate campaign execution (for demo purposes)
   */
  async simulateCampaignExecution(campaignId: string, customerId: string, dripStepId: string): Promise<CampaignExecution> {
    const campaign = this.campaigns.get(campaignId);
    if (!campaign) {
      throw new Error('Campaign not found');
    }

    const dripStep = campaign.dripSteps.find(step => step.id === dripStepId);
    if (!dripStep) {
      throw new Error('Drip step not found');
    }

    // Select variant for A/B test
    let variantId: string | undefined;
    if (campaign.abTestConfig?.isEnabled) {
      // Simple random selection based on traffic percentage
      const random = Math.random() * 100;
      let cumulative = 0;
      for (const variant of campaign.abTestConfig.variants) {
        cumulative += variant.trafficPercentage;
        if (random <= cumulative) {
          variantId = variant.id;
          break;
        }
      }
    }

    const execution: CampaignExecution = {
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
      campaignId,
      customerId,
      dripStepId,
      variantId,
      channel: dripStep.channel,
      status: 'sent',
      sentAt: new Date(),
      messageId: `msg_${Date.now()}`,
      cost: campaign.budget?.costPerMessage[dripStep.channel] || 0
    };

    // Simulate delivery after a short delay
    setTimeout(() => {
      execution.status = 'delivered';
      execution.deliveredAt = new Date();
      execution.updatedAt = new Date();
    }, 1000);

    const campaignExecutions = this.executions.get(campaignId) || [];
    campaignExecutions.push(execution);
    this.executions.set(campaignId, campaignExecutions);

    logger.info('Simulated campaign execution', {
      campaignId,
      customerId,
      channel: dripStep.channel,
      variantId
    });

    return execution;
  }

  /**
   * Get campaigns by status
   */
  async getCampaignsByStatus(status: CampaignStatus): Promise<Campaign[]> {
    return Array.from(this.campaigns.values()).filter(campaign => campaign.status === status);
  }

  /**
   * Search campaigns
   */
  async searchCampaigns(query: {
    name?: string;
    status?: CampaignStatus[];
    tags?: string[];
    createdAfter?: Date;
    createdBefore?: Date;
  }): Promise<Campaign[]> {
    return Array.from(this.campaigns.values()).filter(campaign => {
      if (query.name && !campaign.name.toLowerCase().includes(query.name.toLowerCase())) {
        return false;
      }
      if (query.status && !query.status.includes(campaign.status)) {
        return false;
      }
      if (query.tags && !query.tags.some(tag => campaign.tags?.includes(tag))) {
        return false;
      }
      if (query.createdAfter && campaign.createdAt < query.createdAfter) {
        return false;
      }
      if (query.createdBefore && campaign.createdAt > query.createdBefore) {
        return false;
      }
      return true;
    });
  }
}
