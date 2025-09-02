import axios, { AxiosInstance, AxiosResponse } from 'axios';
import {
  BaseMessage,
  MessageContent,
  DeliveryStatus,
  CommunicationConfig,
  MediaContent
} from '../types';

/**
 * Simple in-memory rate limiter
 */
class SimpleRateLimiter {
  private tokens: number;
  private lastRefill: number;
  private readonly maxTokens: number;
  private readonly refillRate: number; // tokens per second

  constructor(maxTokens: number, refillRate: number) {
    this.maxTokens = maxTokens;
    this.refillRate = refillRate;
    this.tokens = maxTokens;
    this.lastRefill = Date.now();
  }

  async consume(): Promise<void> {
    this.refillTokens();
    
    if (this.tokens < 1) {
      const waitTime = (1 - this.tokens) / this.refillRate * 1000;
      await new Promise(resolve => setTimeout(resolve, waitTime));
      this.refillTokens();
    }
    
    this.tokens -= 1;
  }

  private refillTokens(): void {
    const now = Date.now();
    const timePassed = (now - this.lastRefill) / 1000;
    const tokensToAdd = timePassed * this.refillRate;
    
    this.tokens = Math.min(this.maxTokens, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }
}

// Temporary logger implementation until @apent/common is available
const logger = {
  info: (message: string, meta?: any) => console.log(`[INFO] ${message}`, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[DEBUG] ${message}`, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[WARN] ${message}`, meta || ''),
  error: (message: string, meta?: any) => console.error(`[ERROR] ${message}`, meta || '')
};

/**
 * WhatsApp service implementation using Gupshup API
 * Handles text messages, media, templates, and delivery tracking
 */
export class WhatsAppService {
  private httpClient: AxiosInstance;
  private config: CommunicationConfig['whatsapp'];
  private rateLimiter: SimpleRateLimiter;

  constructor(config: CommunicationConfig['whatsapp']) {
    this.config = config;
    
    // Initialize HTTP client for Gupshup API
    this.httpClient = axios.create({
      baseURL: config.apiUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'apikey': config.apiKey
      }
    });

    // Setup rate limiting (1 request per second, burst of 10)
    this.rateLimiter = new SimpleRateLimiter(10, 1);

    this.setupInterceptors();
  }

  // ============================================================================
  // MESSAGE SENDING
  // ============================================================================

  /**
   * Send a WhatsApp message
   */
  async sendMessage(message: BaseMessage): Promise<DeliveryStatus> {
    if (!this.config.enabled) {
      throw new CommunicationError('WhatsApp service is disabled', 'SERVICE_DISABLED', 'whatsapp', 'gupshup', message.id, false);
    }

    logger.info('Sending WhatsApp message', {
      messageId: message.id,
      recipient: message.recipient.whatsappNumber,
      priority: message.priority
    });

    try {
      // Check rate limits
      await this.rateLimiter.consume();

      // Validate recipient
      if (!message.recipient.whatsappNumber) {
        throw new CommunicationError('Recipient WhatsApp number is required', 'INVALID_RECIPIENT', 'whatsapp', 'gupshup', message.id, false);
      }

      // Send based on content type
      let response: AxiosResponse;
      
      if (message.content.template) {
        response = await this.sendTemplateMessage(message);
      } else if (message.content.media && message.content.media.length > 0) {
        response = await this.sendMediaMessage(message);
      } else {
        response = await this.sendTextMessage(message);
      }

      return this.parseDeliveryResponse(response, message.id);

    } catch (error) {
      logger.error('Failed to send WhatsApp message', {
        messageId: message.id,
        error: error instanceof Error ? error.message : String(error)
      });

      if (error instanceof CommunicationError) {
        throw error;
      }

      throw new CommunicationError(
        `WhatsApp delivery failed: ${error instanceof Error ? error.message : String(error)}`,
        'DELIVERY_FAILED',
        'whatsapp',
        'gupshup',
        message.id,
        this.isRetryableError(error)
      );
    }
  }

  /**
   * Send text message
   */
  private async sendTextMessage(message: BaseMessage): Promise<AxiosResponse> {
    const payload = new URLSearchParams({
      channel: 'whatsapp',
      source: this.config.source,
      destination: this.formatPhoneNumber(message.recipient.whatsappNumber!),
      'src.name': this.config.appName,
      message: JSON.stringify({
        type: 'text',
        text: message.content.text
      })
    });

    return await this.httpClient.post('/msg', payload);
  }

  /**
   * Send media message
   */
  private async sendMediaMessage(message: BaseMessage): Promise<AxiosResponse> {
    const media = message.content.media![0]; // Send first media item

    const messageContent: any = {
      type: media.type,
      [media.type]: {
        link: media.url
      }
    };

    // Add caption if provided
    if (media.caption) {
      messageContent[media.type].caption = media.caption;
    }

    // Add filename for documents
    if (media.type === 'document' && media.filename) {
      messageContent[media.type].filename = media.filename;
    }

    const payload = new URLSearchParams({
      channel: 'whatsapp',
      source: this.config.source,
      destination: this.formatPhoneNumber(message.recipient.whatsappNumber!),
      'src.name': this.config.appName,
      message: JSON.stringify(messageContent)
    });

    return await this.httpClient.post('/msg', payload);
  }

  /**
   * Send template message
   */
  private async sendTemplateMessage(message: BaseMessage): Promise<AxiosResponse> {
    const template = message.content.template!;
    
    const messageContent = {
      type: 'template',
      template: {
        namespace: this.config.appName,
        name: template.name,
        language: {
          policy: 'deterministic',
          code: 'en'
        },
        components: this.buildTemplateComponents(template.variables)
      }
    };

    const payload = new URLSearchParams({
      channel: 'whatsapp',
      source: this.config.source,
      destination: this.formatPhoneNumber(message.recipient.whatsappNumber!),
      'src.name': this.config.appName,
      message: JSON.stringify(messageContent)
    });

    return await this.httpClient.post('/msg', payload);
  }

  // ============================================================================
  // BULK MESSAGING
  // ============================================================================

  /**
   * Send bulk WhatsApp messages
   */
  async sendBulkMessages(messages: BaseMessage[]): Promise<Map<string, DeliveryStatus>> {
    logger.info('Sending bulk WhatsApp messages', { count: messages.length });

    const results = new Map<string, DeliveryStatus>();
    const batchSize = 10; // Gupshup recommended batch size

    for (let i = 0; i < messages.length; i += batchSize) {
      const batch = messages.slice(i, i + batchSize);
      
      const batchPromises = batch.map(async (message) => {
        try {
          const result = await this.sendMessage(message);
          results.set(message.id, result);
        } catch (error) {
          results.set(message.id, {
            messageId: message.id,
            status: 'failed',
            timestamp: new Date(),
            provider: 'gupshup',
            error: error instanceof Error ? error.message : String(error)
          });
        }
      });

      await Promise.allSettled(batchPromises);
      
      // Rate limiting between batches
      if (i + batchSize < messages.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    return results;
  }

  // ============================================================================
  // TEMPLATE MANAGEMENT
  // ============================================================================

  /**
   * Get approved WhatsApp templates
   */
  async getApprovedTemplates(): Promise<any[]> {
    try {
      const response = await this.httpClient.get('/template');
      
      if (response.data.status === 'success') {
        return response.data.templates || [];
      }
      
      throw new Error('Failed to fetch templates');
    } catch (error) {
      logger.error('Failed to fetch WhatsApp templates', { error });
      throw error;
    }
  }

  /**
   * Submit template for approval
   */
  async submitTemplate(template: any): Promise<string> {
    try {
      const payload = new URLSearchParams({
        elementName: template.name,
        languageCode: template.language || 'en',
        category: template.category || 'UTILITY',
        components: JSON.stringify(template.components)
      });

      const response = await this.httpClient.post('/template', payload);
      
      if (response.data.status === 'success') {
        return response.data.template.id;
      }
      
      throw new Error(response.data.message || 'Template submission failed');
    } catch (error) {
      logger.error('Failed to submit WhatsApp template', { error });
      throw error;
    }
  }

  // ============================================================================
  // DELIVERY TRACKING
  // ============================================================================

  /**
   * Get message delivery status
   */
  async getDeliveryStatus(messageId: string): Promise<DeliveryStatus | null> {
    try {
      const response = await this.httpClient.get(`/msg/${messageId}/status`);
      
      if (response.data.status === 'success') {
        return {
          messageId,
          status: this.mapGupshupStatus(response.data.messageStatus),
          timestamp: new Date(response.data.timestamp),
          provider: 'gupshup',
          providerId: response.data.messageId,
          metadata: response.data
        };
      }
      
      return null;
    } catch (error) {
      logger.warn('Failed to get delivery status', { messageId, error });
      return null;
    }
  }

  /**
   * Process delivery webhook
   */
  processDeliveryWebhook(payload: any): DeliveryStatus | null {
    try {
      if (!payload.type || payload.type !== 'message-event') {
        return null;
      }

      return {
        messageId: payload.payload.id,
        status: this.mapGupshupStatus(payload.payload.status),
        timestamp: new Date(payload.timestamp),
        provider: 'gupshup',
        providerId: payload.payload.gsId,
        metadata: payload.payload
      };
    } catch (error) {
      logger.error('Failed to process delivery webhook', { error });
      return null;
    }
  }

  // ============================================================================
  // HEALTH CHECK
  // ============================================================================

  /**
   * Check WhatsApp service health
   */
  async checkHealth(): Promise<boolean> {
    try {
      const response = await this.httpClient.get('/health', { timeout: 5000 });
      return response.status === 200;
    } catch (error) {
      logger.warn('WhatsApp health check failed', { error });
      return false;
    }
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Format phone number for Gupshup
   */
  private formatPhoneNumber(phoneNumber: string): string {
    // Remove + prefix and ensure it's a valid international number
    return phoneNumber.replace(/^\+/, '');
  }

  /**
   * Build template components for Gupshup
   */
  private buildTemplateComponents(variables: Record<string, any>): any[] {
    const components = [];

    // Header component (if variables contain header data)
    if (variables.header) {
      components.push({
        type: 'header',
        parameters: Array.isArray(variables.header) ? variables.header : [variables.header]
      });
    }

    // Body component (main template variables)
    const bodyVariables = Object.entries(variables)
      .filter(([key]) => !['header', 'footer', 'buttons'].includes(key))
      .map(([, value]) => ({ type: 'text', text: String(value) }));

    if (bodyVariables.length > 0) {
      components.push({
        type: 'body',
        parameters: bodyVariables
      });
    }

    // Button components (if variables contain button data)
    if (variables.buttons) {
      variables.buttons.forEach((button: any, index: number) => {
        components.push({
          type: 'button',
          sub_type: button.type,
          index: index.toString(),
          parameters: [{ type: 'text', text: button.text }]
        });
      });
    }

    return components;
  }

  /**
   * Map Gupshup status to our status
   */
  private mapGupshupStatus(gupshupStatus: string): any {
    const statusMap: Record<string, any> = {
      'enroute': 'queued',
      'sent': 'sent',
      'delivered': 'delivered',
      'read': 'read',
      'failed': 'failed',
      'rejected': 'failed'
    };

    return statusMap[gupshupStatus.toLowerCase()] || 'pending';
  }

  /**
   * Parse delivery response from Gupshup
   */
  private parseDeliveryResponse(response: AxiosResponse, messageId: string): DeliveryStatus {
    if (response.data.status === 'submitted') {
      return {
        messageId,
        status: 'queued',
        timestamp: new Date(),
        provider: 'gupshup',
        providerId: response.data.messageId,
        metadata: response.data
      };
    } else {
      throw new CommunicationError(
        response.data.message || 'Message submission failed',
        'SUBMISSION_FAILED',
        'whatsapp',
        'gupshup',
        messageId,
        false
      );
    }
  }

  /**
   * Check if error is retryable
   */
  private isRetryableError(error: any): boolean {
    if (axios.isAxiosError(error)) {
      // Network errors and 5xx server errors are retryable
      return !error.response || error.response.status >= 500;
    }
    
    return false;
  }

  /**
   * Setup HTTP interceptors
   */
  private setupInterceptors(): void {
    this.httpClient.interceptors.request.use(
      (config) => {
        logger.debug('WhatsApp API request', {
          method: config.method,
          url: config.url,
          headers: { ...config.headers, apikey: '[REDACTED]' }
        });
        return config;
      },
      (error) => {
        logger.error('WhatsApp API request error', { error });
        return Promise.reject(error);
      }
    );

    this.httpClient.interceptors.response.use(
      (response) => {
        logger.debug('WhatsApp API response', {
          status: response.status,
          data: response.data
        });
        return response;
      },
      (error) => {
        logger.error('WhatsApp API response error', {
          status: error.response?.status,
          data: error.response?.data,
          message: error.message
        });
        return Promise.reject(error);
      }
    );
  }
}

/**
 * Custom error class for communication errors
 */
class CommunicationError extends Error {
  constructor(
    message: string,
    public code: string,
    public type: 'whatsapp' | 'sms' | 'email',
    public provider: string,
    public messageId: string,
    public retryable: boolean,
    public originalError?: any
  ) {
    super(message);
    this.name = 'CommunicationError';
  }
}
