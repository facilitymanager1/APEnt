import { WhatsAppService } from './WhatsAppService';
import { SMSService } from './SMSService';
import { EmailService } from './EmailService';
import {
  BaseMessage,
  CommunicationConfig,
  DeliveryStatus,
  MessageType,
  CampaignConfig,
  CampaignResult,
  NotificationConfig,
  CommunicationReport
} from '../types';

// Temporary logger implementation until @apent/common is available
const logger = {
  info: (message: string, meta?: any) => console.log(`[INFO] ${message}`, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[DEBUG] ${message}`, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[WARN] ${message}`, meta || ''),
  error: (message: string, meta?: any) => console.error(`[ERROR] ${message}`, meta || '')
};

/**
 * Main Communications Service
 * Orchestrates WhatsApp, SMS, and Email delivery with fallback mechanisms
 */
export class CommunicationsService {
  private whatsappService?: WhatsAppService;
  private smsService?: SMSService;
  private emailService?: EmailService;
  private config: CommunicationConfig;

  constructor(config: CommunicationConfig) {
    this.config = config;
    this.initializeServices();
  }

  // ============================================================================
  // SERVICE INITIALIZATION
  // ============================================================================

  private initializeServices(): void {
    try {
      // Initialize WhatsApp service
      if (this.config.whatsapp.enabled) {
        this.whatsappService = new WhatsAppService(this.config.whatsapp);
        logger.info('WhatsApp service initialized');
      }

      // Initialize SMS service
      if (this.config.sms.enabled) {
        this.smsService = new SMSService(this.config.sms);
        logger.info('SMS service initialized');
      }

      // Initialize Email service
      if (this.config.email.enabled) {
        this.emailService = new EmailService(this.config.email);
        logger.info('Email service initialized');
      }

      logger.info('Communications services initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize communications services', { error });
      throw error;
    }
  }

  // ============================================================================
  // MESSAGE SENDING WITH FALLBACK
  // ============================================================================

  /**
   * Send message with automatic fallback mechanism
   */
  async sendMessage(message: BaseMessage): Promise<DeliveryStatus> {
    logger.info('Sending message with fallback', {
      messageId: message.id,
      primaryType: message.type,
      fallbackEnabled: message.fallbackEnabled
    });

    // Try primary channel first
    try {
      const result = await this.sendToChannel(message, message.type);
      if (result.status !== 'failed') {
        return result;
      }
    } catch (error) {
      logger.warn('Primary channel failed, attempting fallback', {
        messageId: message.id,
        primaryType: message.type,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    // Attempt fallback if enabled
    if (message.fallbackEnabled !== false) {
      const fallbackChannels = this.getFallbackChannels(message.type, message.recipient);
      
      for (const channel of fallbackChannels) {
        try {
          logger.info('Attempting fallback channel', {
            messageId: message.id,
            fallbackChannel: channel
          });

          const fallbackMessage = { ...message, type: channel };
          const result = await this.sendToChannel(fallbackMessage, channel);
          
          if (result.status !== 'failed') {
            return {
              ...result,
              metadata: {
                ...result.metadata,
                fallbackUsed: true,
                originalChannel: message.type,
                fallbackChannel: channel
              }
            };
          }
        } catch (error) {
          logger.warn('Fallback channel failed', {
            messageId: message.id,
            fallbackChannel: channel,
            error: error instanceof Error ? error.message : String(error)
          });
        }
      }
    }

    // All channels failed
    throw new Error(`All delivery channels failed for message ${message.id}`);
  }

  /**
   * Send message to specific channel
   */
  private async sendToChannel(message: BaseMessage, channel: MessageType): Promise<DeliveryStatus> {
    switch (channel) {
      case 'whatsapp':
        if (!this.whatsappService) {
          throw new Error('WhatsApp service not enabled');
        }
        return await this.whatsappService.sendMessage(message);

      case 'sms':
        if (!this.smsService) {
          throw new Error('SMS service not enabled');
        }
        return await this.smsService.sendMessage(message);

      case 'email':
        if (!this.emailService) {
          throw new Error('Email service not enabled');
        }
        return await this.emailService.sendMessage(message);

      default:
        throw new Error(`Unsupported channel: ${channel}`);
    }
  }

  // ============================================================================
  // BULK MESSAGING
  // ============================================================================

  /**
   * Send bulk messages with intelligent routing
   */
  async sendBulkMessages(messages: BaseMessage[]): Promise<Map<string, DeliveryStatus>> {
    logger.info('Sending bulk messages', { count: messages.length });

    const results = new Map<string, DeliveryStatus>();
    
    // Group messages by type for efficient processing
    const messagesByType = this.groupMessagesByType(messages);

    // Process each type in parallel
    const promises = Object.entries(messagesByType).map(async ([type, typeMessages]) => {
      const typeResults = await this.sendBulkByType(typeMessages as BaseMessage[], type as MessageType);
      
      // Merge results
      for (const [messageId, status] of typeResults) {
        results.set(messageId, status);
      }
    });

    await Promise.allSettled(promises);

    logger.info('Bulk messaging completed', {
      total: messages.length,
      successful: Array.from(results.values()).filter(r => r.status === 'sent' || r.status === 'delivered').length,
      failed: Array.from(results.values()).filter(r => r.status === 'failed').length
    });

    return results;
  }

  /**
   * Send bulk messages of a specific type
   */
  private async sendBulkByType(messages: BaseMessage[], type: MessageType): Promise<Map<string, DeliveryStatus>> {
    switch (type) {
      case 'whatsapp':
        return this.whatsappService ? await this.whatsappService.sendBulkMessages(messages) : new Map();
      
      case 'sms':
        return this.smsService ? await this.smsService.sendBulkMessages(messages) : new Map();
      
      case 'email':
        return this.emailService ? await this.emailService.sendBulkMessages(messages) : new Map();
      
      default:
        return new Map();
    }
  }

  // ============================================================================
  // CAMPAIGN MANAGEMENT
  // ============================================================================

  /**
   * Execute a communication campaign
   */
  async executeCampaign(campaignConfig: CampaignConfig): Promise<CampaignResult> {
    logger.info('Executing communication campaign', {
      campaignId: campaignConfig.id,
      recipientCount: campaignConfig.recipients.length,
      channels: campaignConfig.channels
    });

    const startTime = new Date();
    const deliveryResults = new Map<string, DeliveryStatus>();
    const errors: string[] = [];

    try {
      // Generate messages for each recipient
      const messages: BaseMessage[] = [];
      
      for (const recipient of campaignConfig.recipients) {
        for (const channel of campaignConfig.channels) {
          // Check recipient preferences
          if (!this.isChannelAllowedForRecipient(recipient, channel)) {
            continue;
          }

          const message: BaseMessage = {
            id: `${campaignConfig.id}_${recipient.id}_${channel}_${Date.now()}`,
            type: channel,
            priority: campaignConfig.priority || 'normal',
            recipient,
            content: await this.renderCampaignContent(campaignConfig.template, recipient),
            scheduledAt: campaignConfig.scheduledAt,
            fallbackEnabled: campaignConfig.fallbackEnabled !== false,
            trackingEnabled: true
          };

          messages.push(message);
        }
      }

      // Send campaign messages
      const results = await this.sendBulkMessages(messages);
      
      // Merge results
      for (const [messageId, status] of results) {
        deliveryResults.set(messageId, status);
      }

      // Calculate metrics
      const totalSent = Array.from(deliveryResults.values()).filter(r => r.status === 'sent' || r.status === 'delivered').length;
      const totalFailed = Array.from(deliveryResults.values()).filter(r => r.status === 'failed').length;

      const result: CampaignResult = {
        campaignId: campaignConfig.id,
        status: totalFailed === 0 ? 'completed' : 'completed_with_errors',
        startTime,
        endTime: new Date(),
        metrics: {
          totalRecipients: campaignConfig.recipients.length,
          totalMessages: messages.length,
          sentCount: totalSent,
          failedCount: totalFailed,
          deliveryRate: totalSent / messages.length,
          channelBreakdown: this.calculateChannelBreakdown(deliveryResults)
        },
        deliveryResults,
        errors
      };

      logger.info('Campaign execution completed', {
        campaignId: campaignConfig.id,
        status: result.status,
        deliveryRate: result.metrics.deliveryRate
      });

      return result;

    } catch (error) {
      logger.error('Campaign execution failed', {
        campaignId: campaignConfig.id,
        error: error instanceof Error ? error.message : String(error)
      });

      return {
        campaignId: campaignConfig.id,
        status: 'failed',
        startTime,
        endTime: new Date(),
        metrics: {
          totalRecipients: campaignConfig.recipients.length,
          totalMessages: 0,
          sentCount: 0,
          failedCount: 0,
          deliveryRate: 0,
          channelBreakdown: new Map()
        },
        deliveryResults,
        errors: [error instanceof Error ? error.message : String(error)]
      };
    }
  }

  // ============================================================================
  // NOTIFICATION SYSTEM
  // ============================================================================

  /**
   * Send payment reminder notification
   */
  async sendPaymentReminder(config: NotificationConfig): Promise<DeliveryStatus[]> {
    logger.info('Sending payment reminder', {
      recipientId: config.recipient.id,
      amount: config.context.amount,
      dueDate: config.context.dueDate
    });

    const messages: BaseMessage[] = config.channels.map(channel => ({
      id: `payment_reminder_${config.recipient.id}_${channel}_${Date.now()}`,
      type: channel,
      priority: 'high',
      recipient: config.recipient,
      content: {
        subject: 'Payment Reminder',
        text: `Dear ${config.recipient.name}, your payment of ₹${config.context.amount} is due on ${config.context.dueDate}. Please make the payment to avoid any penalties.`,
        template: {
          name: 'payment_reminder',
          variables: config.context
        }
      },
      fallbackEnabled: true,
      trackingEnabled: true
    }));

    const results: DeliveryStatus[] = [];
    for (const message of messages) {
      try {
        const result = await this.sendMessage(message);
        results.push(result);
      } catch (error) {
        results.push({
          messageId: message.id,
          status: 'failed',
          timestamp: new Date(),
          provider: 'unknown',
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }

    return results;
  }

  /**
   * Send approval notification
   */
  async sendApprovalNotification(config: NotificationConfig): Promise<DeliveryStatus[]> {
    logger.info('Sending approval notification', {
      recipientId: config.recipient.id,
      requestType: config.context.requestType,
      requestId: config.context.requestId
    });

    const messages: BaseMessage[] = config.channels.map(channel => ({
      id: `approval_${config.recipient.id}_${channel}_${Date.now()}`,
      type: channel,
      priority: 'urgent',
      recipient: config.recipient,
      content: {
        subject: 'Approval Required',
        text: `Dear ${config.recipient.name}, approval is required for ${config.context.requestType} - ${config.context.requestId}. Please review and approve at your earliest convenience.`,
        template: {
          name: 'approval_required',
          variables: config.context
        }
      },
      fallbackEnabled: true,
      trackingEnabled: true
    }));

    const results: DeliveryStatus[] = [];
    for (const message of messages) {
      try {
        const result = await this.sendMessage(message);
        results.push(result);
      } catch (error) {
        results.push({
          messageId: message.id,
          status: 'failed',
          timestamp: new Date(),
          provider: 'unknown',
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }

    return results;
  }

  // ============================================================================
  // REPORTING
  // ============================================================================

  /**
   * Generate communication report
   */
  async generateReport(
    startDate: Date,
    endDate: Date,
    filters?: {
      messageTypes?: MessageType[];
      recipients?: string[];
      campaigns?: string[];
    }
  ): Promise<CommunicationReport> {
    // This would typically fetch data from a database
    // For now, return a mock report structure
    
    return {
      reportId: `report_${Date.now()}`,
      id: `report_${Date.now()}`,
      type: type || 'delivery_summary',
      period: { 
        start: startDate, 
        end: endDate,
        timezone: 'Asia/Kolkata',
        startDate, 
        endDate 
      },
      filters: filters || {},
      data: {},
      summary: {
        totalMessages: 0,
        successfulDeliveries: 0,
        failedDeliveries: 0,
        deliveryRate: 0,
        channelBreakdown: new Map(),
        costBreakdown: new Map()
      },
      campaignMetrics: [],
      topRecipients: [],
      errorAnalysis: {
        commonErrors: [],
        failuresByChannel: new Map(),
        retryAnalysis: {
          totalRetries: 0,
          successfulRetries: 0,
          retrySuccessRate: 0
        }
      },
      recommendations: [],
      generatedAt: new Date(),
      generatedBy: 'system'
      campaignMetrics: [],
      topRecipients: [],
      errorAnalysis: {
        commonErrors: [],
        failuresByChannel: new Map(),
        retryAnalysis: {
          totalRetries: 0,
          successfulRetries: 0,
          retrySuccessRate: 0
        }
      },
      recommendations: []
    };
  }

  /**
   * Send system report via email
   */
  async sendSystemReport(
    reportData: any,
    reportType: string,
    recipients: string[]
  ): Promise<Map<string, DeliveryStatus>> {
    if (!this.emailService) {
      throw new Error('Email service not enabled for reports');
    }

    return await this.emailService.sendReport(reportData, reportType, recipients);
  }

  // ============================================================================
  // HEALTH CHECK
  // ============================================================================

  /**
   * Check health of all communication services
   */
  async checkHealth(): Promise<Record<string, boolean>> {
    const health: Record<string, boolean> = {};

    if (this.whatsappService) {
      health.whatsapp = await this.whatsappService.checkHealth();
    }

    if (this.smsService) {
      health.sms = await this.smsService.checkHealth();
    }

    if (this.emailService) {
      health.email = await this.emailService.checkHealth();
    }

    return health;
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Get fallback channels for a message type
   */
  private getFallbackChannels(primaryType: MessageType, recipient: any): MessageType[] {
    const fallbackChains: Record<MessageType, MessageType[]> = {
      whatsapp: recipient.phone ? ['sms'] : recipient.email ? ['email'] : [],
      sms: recipient.email ? ['email'] : [],
      email: recipient.phone ? ['sms'] : []
    };

    return fallbackChains[primaryType] || [];
  }

  /**
   * Check if channel is allowed for recipient
   */
  private isChannelAllowedForRecipient(recipient: any, channel: MessageType): boolean {
    if (!recipient.preferences) {
      return true; // Default to allow if no preferences
    }

    const allowMap = {
      whatsapp: recipient.preferences.allowWhatsApp,
      sms: recipient.preferences.allowSMS,
      email: recipient.preferences.allowEmail
    };

    return allowMap[channel] !== false;
  }

  /**
   * Group messages by type
   */
  private groupMessagesByType(messages: BaseMessage[]): Record<string, BaseMessage[]> {
    return messages.reduce((groups, message) => {
      const type = message.type;
      if (!groups[type]) {
        groups[type] = [];
      }
      groups[type].push(message);
      return groups;
    }, {} as Record<string, BaseMessage[]>);
  }

  /**
   * Render campaign content for recipient
   */
  private async renderCampaignContent(template: any, recipient: any): Promise<any> {
    // This would integrate with a template engine
    // For now, return basic content
    return {
      subject: template.subject || 'Campaign Message',
      text: template.content?.replace('{{name}}', recipient.name) || `Hello ${recipient.name}`,
      template: {
        name: template.name,
        variables: { ...template.variables, recipient }
      }
    };
  }

  /**
   * Calculate channel breakdown from delivery results
   */
  private calculateChannelBreakdown(deliveryResults: Map<string, DeliveryStatus>): Map<string, number> {
    const breakdown = new Map<string, number>();
    
    for (const result of deliveryResults.values()) {
      const provider = result.provider;
      breakdown.set(provider, (breakdown.get(provider) || 0) + 1);
    }

    return breakdown;
  }

  /**
   * Close all services
   */
  async close(): Promise<void> {
    if (this.emailService) {
      await this.emailService.close();
    }
    
    logger.info('Communications services closed');
  }
}
