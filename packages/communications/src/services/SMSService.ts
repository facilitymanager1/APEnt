import { Twilio } from 'twilio';
import {
  BaseMessage,
  DeliveryStatus,
  CommunicationConfig
} from '../types';

// Temporary logger implementation until @apent/common is available
const logger = {
  info: (message: string, meta?: any) => console.log(`[INFO] ${message}`, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[DEBUG] ${message}`, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[WARN] ${message}`, meta || ''),
  error: (message: string, meta?: any) => console.error(`[ERROR] ${message}`, meta || '')
};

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

/**
 * SMS service implementation using Twilio
 * Provides fallback functionality for WhatsApp failures
 */
export class SMSService {
  private twilioClient: Twilio;
  private config: CommunicationConfig['sms'];
  private rateLimiter: SimpleRateLimiter;

  constructor(config: CommunicationConfig['sms']) {
    this.config = config;
    
    // Initialize Twilio client
    this.twilioClient = new Twilio(config.accountSid, config.authToken);

    // Setup rate limiting (10 messages per second, burst of 50)
    this.rateLimiter = new SimpleRateLimiter(50, 10);
  }

  // ============================================================================
  // MESSAGE SENDING
  // ============================================================================

  /**
   * Send an SMS message
   */
  async sendMessage(message: BaseMessage): Promise<DeliveryStatus> {
    if (!this.config.enabled) {
      throw new CommunicationError('SMS service is disabled', 'SERVICE_DISABLED', 'sms', 'twilio', message.id, false);
    }

    logger.info('Sending SMS message', {
      messageId: message.id,
      recipient: message.recipient.phone,
      priority: message.priority
    });

    try {
      // Check rate limits
      await this.rateLimiter.consume();

      // Validate recipient
      if (!message.recipient.phone) {
        throw new CommunicationError('Recipient phone number is required', 'INVALID_RECIPIENT', 'sms', 'twilio', message.id, false);
      }

      // Validate message content
      if (!message.content.text) {
        throw new CommunicationError('SMS text content is required', 'INVALID_CONTENT', 'sms', 'twilio', message.id, false);
      }

      // Truncate message if too long (SMS limit is 1600 characters for concatenated messages)
      const truncatedText = this.truncateMessage(message.content.text, 1600);
      if (truncatedText !== message.content.text) {
        logger.warn('SMS message truncated', {
          messageId: message.id,
          originalLength: message.content.text.length,
          truncatedLength: truncatedText.length
        });
      }

      // Send SMS via Twilio
      const twilioMessage = await this.twilioClient.messages.create({
        body: truncatedText,
        from: this.config.fromNumber,
        to: this.formatPhoneNumber(message.recipient.phone),
        statusCallback: undefined // We'll add webhook support later
      });

      logger.info('SMS sent successfully', {
        messageId: message.id,
        twilioSid: twilioMessage.sid,
        status: twilioMessage.status
      });

      return {
        messageId: message.id,
        status: this.mapTwilioStatus(twilioMessage.status),
        timestamp: new Date(),
        provider: 'twilio',
        providerId: twilioMessage.sid,
        metadata: {
          twilioSid: twilioMessage.sid,
          numSegments: twilioMessage.numSegments,
          price: twilioMessage.price,
          priceUnit: twilioMessage.priceUnit
        }
      };

    } catch (error) {
      logger.error('Failed to send SMS message', {
        messageId: message.id,
        error: error instanceof Error ? error.message : String(error)
      });

      if (error instanceof CommunicationError) {
        throw error;
      }

      throw new CommunicationError(
        `SMS delivery failed: ${error instanceof Error ? error.message : String(error)}`,
        'DELIVERY_FAILED',
        'sms',
        'twilio',
        message.id,
        this.isRetryableError(error)
      );
    }
  }

  // ============================================================================
  // BULK MESSAGING
  // ============================================================================

  /**
   * Send bulk SMS messages
   */
  async sendBulkMessages(messages: BaseMessage[]): Promise<Map<string, DeliveryStatus>> {
    logger.info('Sending bulk SMS messages', { count: messages.length });

    const results = new Map<string, DeliveryStatus>();
    const batchSize = 20; // Twilio recommended batch size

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
            provider: 'twilio',
            error: error instanceof Error ? error.message : String(error)
          });
        }
      });

      await Promise.allSettled(batchPromises);
      
      // Rate limiting between batches
      if (i + batchSize < messages.length) {
        await new Promise(resolve => setTimeout(resolve, 2000)); // 2 second delay
      }
    }

    return results;
  }

  // ============================================================================
  // DELIVERY TRACKING
  // ============================================================================

  /**
   * Get message delivery status
   */
  async getDeliveryStatus(messageId: string, twilioSid: string): Promise<DeliveryStatus | null> {
    try {
      const message = await this.twilioClient.messages(twilioSid).fetch();
      
      return {
        messageId,
        status: this.mapTwilioStatus(message.status),
        timestamp: message.dateUpdated || message.dateCreated,
        provider: 'twilio',
        providerId: twilioSid,
        metadata: {
          twilioSid: message.sid,
          numSegments: message.numSegments,
          price: message.price,
          priceUnit: message.priceUnit,
          errorCode: message.errorCode,
          errorMessage: message.errorMessage
        }
      };
    } catch (error) {
      logger.warn('Failed to get SMS delivery status', { messageId, twilioSid, error });
      return null;
    }
  }

  /**
   * Process delivery webhook from Twilio
   */
  processDeliveryWebhook(payload: any): DeliveryStatus | null {
    try {
      if (!payload.MessageSid || !payload.MessageStatus) {
        return null;
      }

      return {
        messageId: payload.MessageSid, // We'll need to map this back to our message ID
        status: this.mapTwilioStatus(payload.MessageStatus),
        timestamp: new Date(),
        provider: 'twilio',
        providerId: payload.MessageSid,
        metadata: {
          twilioSid: payload.MessageSid,
          numSegments: payload.NumSegments,
          price: payload.Price,
          priceUnit: payload.PriceUnit,
          errorCode: payload.ErrorCode,
          errorMessage: payload.ErrorMessage
        }
      };
    } catch (error) {
      logger.error('Failed to process SMS delivery webhook', { error });
      return null;
    }
  }

  // ============================================================================
  // PHONE NUMBER MANAGEMENT
  // ============================================================================

  /**
   * Validate phone number format
   */
  async validatePhoneNumber(phoneNumber: string): Promise<boolean> {
    try {
      const lookup = await this.twilioClient.lookups.v2.phoneNumbers(phoneNumber).fetch();
      return lookup.valid || false;
    } catch (error) {
      logger.warn('Phone number validation failed', { phoneNumber, error });
      return false;
    }
  }

  /**
   * Get phone number info (carrier, country, etc.)
   */
  async getPhoneNumberInfo(phoneNumber: string): Promise<any> {
    try {
      const lookup = await this.twilioClient.lookups.v2.phoneNumbers(phoneNumber).fetch({
        fields: 'line_type_intelligence,caller_name'
      });
      
      return {
        valid: lookup.valid,
        countryCode: lookup.countryCode,
        nationalFormat: lookup.nationalFormat,
        lineType: lookup.lineTypeIntelligence?.type,
        carrierName: lookup.lineTypeIntelligence?.carrierName,
        callerName: lookup.callerName?.caller_name
      };
    } catch (error) {
      logger.warn('Failed to get phone number info', { phoneNumber, error });
      return null;
    }
  }

  // ============================================================================
  // HEALTH CHECK
  // ============================================================================

  /**
   * Check SMS service health
   */
  async checkHealth(): Promise<boolean> {
    try {
      // Check if we can access Twilio account info
      const account = await this.twilioClient.api.accounts(this.config.accountSid).fetch();
      return account.status === 'active';
    } catch (error) {
      logger.warn('SMS health check failed', { error });
      return false;
    }
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Format phone number for Twilio (E.164 format)
   */
  private formatPhoneNumber(phoneNumber: string): string {
    // Ensure phone number starts with + for international format
    if (!phoneNumber.startsWith('+')) {
      // Assume Indian number if no country code
      if (phoneNumber.length === 10) {
        return `+91${phoneNumber}`;
      }
      return `+${phoneNumber}`;
    }
    return phoneNumber;
  }

  /**
   * Truncate message to SMS character limit
   */
  private truncateMessage(text: string, maxLength: number): string {
    if (text.length <= maxLength) {
      return text;
    }
    
    return text.substring(0, maxLength - 3) + '...';
  }

  /**
   * Map Twilio status to our status
   */
  private mapTwilioStatus(twilioStatus: string): any {
    const statusMap: Record<string, any> = {
      'accepted': 'queued',
      'queued': 'queued',
      'sending': 'sent',
      'sent': 'sent',
      'delivered': 'delivered',
      'undelivered': 'failed',
      'failed': 'failed',
      'received': 'delivered'
    };

    return statusMap[twilioStatus.toLowerCase()] || 'pending';
  }

  /**
   * Check if error is retryable
   */
  private isRetryableError(error: any): boolean {
    // Twilio errors that are retryable
    const retryableErrorCodes = [
      20429, // Too Many Requests
      20001, // Internal error
      30001, // Queue overflow
      30002, // Account suspended
      30003, // Unreachable destination handset
      30004, // Message blocked
      30007  // Message delivery - unknown error
    ];

    if (error?.code && retryableErrorCodes.includes(error.code)) {
      return true;
    }

    // Network errors are retryable
    if (error?.code === 'ENOTFOUND' || error?.code === 'ECONNRESET') {
      return true;
    }

    return false;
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
