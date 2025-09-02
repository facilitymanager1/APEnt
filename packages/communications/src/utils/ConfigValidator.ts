import * as Joi from 'joi';
import { 
  CommunicationConfig,
  BaseMessage,
  BaseMessageSchema,
  CampaignSchema,
  RecipientSchema,
  MessageContentSchema
} from '../types';

// Temporary logger implementation until @apent/common is available
const logger = {
  info: (message: string, meta?: any) => console.log(`[INFO] ${message}`, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[DEBUG] ${message}`, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[WARN] ${message}`, meta || ''),
  error: (message: string, meta?: any) => console.error(`[ERROR] ${message}`, meta || '')
};

/**
 * Configuration validator for communications service
 * Validates all configuration objects and message data
 */
export class ConfigValidator {
  
  // ============================================================================
  // CONFIGURATION VALIDATION
  // ============================================================================

  /**
   * Validate complete communication configuration
   */
  static validateConfig(config: any): { valid: boolean; errors: string[] } {
    const schema = Joi.object({
      whatsapp: Joi.object({
        enabled: Joi.boolean().required(),
        apiUrl: Joi.string().uri().required(),
        apiKey: Joi.string().required(),
        appName: Joi.string().required(),
        source: Joi.string().required(),
        rateLimits: Joi.object({
          perMinute: Joi.number().integer().min(1).max(1000).required(),
          perHour: Joi.number().integer().min(1).max(10000).required(),
          perDay: Joi.number().integer().min(1).max(100000).required()
        }).required()
      }).required(),

      sms: Joi.object({
        enabled: Joi.boolean().required(),
        accountSid: Joi.string().required(),
        authToken: Joi.string().required(),
        fromNumber: Joi.string().pattern(/^\+[1-9]\d{1,14}$/).required(),
        rateLimits: Joi.object({
          perMinute: Joi.number().integer().min(1).max(100).required(),
          perHour: Joi.number().integer().min(1).max(1000).required(),
          perDay: Joi.number().integer().min(1).max(10000).required()
        }).required()
      }).required(),

      email: Joi.object({
        enabled: Joi.boolean().required(),
        smtp: Joi.object({
          host: Joi.string().required(),
          port: Joi.number().integer().min(1).max(65535).required(),
          secure: Joi.boolean().required(),
          auth: Joi.object({
            user: Joi.string().required(),
            pass: Joi.string().required()
          }).required()
        }).required(),
        from: Joi.object({
          name: Joi.string().required(),
          address: Joi.string().email().required()
        }).required(),
        rateLimits: Joi.object({
          perMinute: Joi.number().integer().min(1).max(60).required(),
          perHour: Joi.number().integer().min(1).max(1000).required(),
          perDay: Joi.number().integer().min(1).max(10000).required()
        }).required()
      }).required(),

      queue: Joi.object({
        redis: Joi.object({
          host: Joi.string().required(),
          port: Joi.number().integer().min(1).max(65535).required(),
          password: Joi.string().optional(),
          db: Joi.number().integer().min(0).max(15).required()
        }).required(),
        options: Joi.object({
          defaultJobOptions: Joi.object({
            removeOnComplete: Joi.number().integer().min(0).required(),
            removeOnFail: Joi.number().integer().min(0).required(),
            attempts: Joi.number().integer().min(1).max(10).required(),
            backoff: Joi.string().valid('exponential', 'fixed').required()
          }).required()
        }).required()
      }).required(),

      templates: Joi.object({
        basePath: Joi.string().required(),
        cacheEnabled: Joi.boolean().required(),
        cacheTTL: Joi.number().integer().min(0).required()
      }).required()
    });

    const { error } = schema.validate(config, { abortEarly: false });
    
    if (error) {
      const errors = error.details.map(detail => detail.message);
      logger.error('Configuration validation failed', { errors });
      return { valid: false, errors };
    }

    logger.info('Configuration validation passed');
    return { valid: true, errors: [] };
  }

  // ============================================================================
  // MESSAGE VALIDATION
  // ============================================================================

  /**
   * Validate base message structure
   */
  static validateMessage(message: any): { valid: boolean; errors: string[] } {
    const { error } = BaseMessageSchema.validate(message, { abortEarly: false });
    
    if (error) {
      const errors = error.details.map(detail => detail.message);
      return { valid: false, errors };
    }

    return { valid: true, errors: [] };
  }

  /**
   * Validate recipient data
   */
  static validateRecipient(recipient: any): { valid: boolean; errors: string[] } {
    const { error } = RecipientSchema.validate(recipient, { abortEarly: false });
    
    if (error) {
      const errors = error.details.map(detail => detail.message);
      return { valid: false, errors };
    }

    // Additional validation - at least one contact method required
    if (!recipient.phone && !recipient.email && !recipient.whatsappNumber) {
      return { 
        valid: false, 
        errors: ['At least one contact method (phone, email, or whatsappNumber) is required'] 
      };
    }

    return { valid: true, errors: [] };
  }

  /**
   * Validate message content
   */
  static validateMessageContent(content: any): { valid: boolean; errors: string[] } {
    const { error } = MessageContentSchema.validate(content, { abortEarly: false });
    
    if (error) {
      const errors = error.details.map(detail => detail.message);
      return { valid: false, errors };
    }

    return { valid: true, errors: [] };
  }

  /**
   * Validate campaign configuration
   */
  static validateCampaign(campaign: any): { valid: boolean; errors: string[] } {
    const { error } = CampaignSchema.validate(campaign, { abortEarly: false });
    
    if (error) {
      const errors = error.details.map(detail => detail.message);
      return { valid: false, errors };
    }

    return { valid: true, errors: [] };
  }

  // ============================================================================
  // CHANNEL-SPECIFIC VALIDATION
  // ============================================================================

  /**
   * Validate WhatsApp-specific requirements
   */
  static validateWhatsAppMessage(message: BaseMessage): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check if recipient has WhatsApp number
    if (!message.recipient.whatsappNumber) {
      errors.push('WhatsApp number is required for WhatsApp messages');
    }

    // Validate WhatsApp number format
    if (message.recipient.whatsappNumber && !this.isValidPhoneNumber(message.recipient.whatsappNumber)) {
      errors.push('Invalid WhatsApp number format');
    }

    // Check message length for text messages
    if (message.content.text && message.content.text.length > 4096) {
      errors.push('WhatsApp message text cannot exceed 4096 characters');
    }

    // Validate media if present
    if (message.content.media) {
      for (const media of message.content.media) {
        if (!this.isValidMediaUrl(media.url)) {
          errors.push(`Invalid media URL: ${media.url}`);
        }
        
        if (media.caption && media.caption.length > 1024) {
          errors.push('WhatsApp media caption cannot exceed 1024 characters');
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Validate SMS-specific requirements
   */
  static validateSMSMessage(message: BaseMessage): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check if recipient has phone number
    if (!message.recipient.phone) {
      errors.push('Phone number is required for SMS messages');
    }

    // Validate phone number format
    if (message.recipient.phone && !this.isValidPhoneNumber(message.recipient.phone)) {
      errors.push('Invalid phone number format');
    }

    // Check message length
    if (message.content.text && message.content.text.length > 1600) {
      errors.push('SMS message cannot exceed 1600 characters');
    }

    // SMS doesn't support HTML or media
    if (message.content.html) {
      errors.push('SMS messages do not support HTML content');
    }

    if (message.content.media && message.content.media.length > 0) {
      errors.push('SMS messages do not support media attachments');
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Validate Email-specific requirements
   */
  static validateEmailMessage(message: BaseMessage): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check if recipient has email address
    if (!message.recipient.email) {
      errors.push('Email address is required for email messages');
    }

    // Validate email format
    if (message.recipient.email && !this.isValidEmail(message.recipient.email)) {
      errors.push('Invalid email address format');
    }

    // Check subject line
    if (message.content.subject && message.content.subject.length > 78) {
      errors.push('Email subject line should not exceed 78 characters');
    }

    // Validate HTML content if present
    if (message.content.html && !this.isValidHTML(message.content.html)) {
      errors.push('Invalid HTML content');
    }

    // Validate attachments
    if (message.content.attachments) {
      for (const attachment of message.content.attachments) {
        if (attachment.size > 25 * 1024 * 1024) { // 25MB limit
          errors.push(`Attachment ${attachment.filename} exceeds 25MB size limit`);
        }
        
        if (!this.isValidContentType(attachment.contentType)) {
          errors.push(`Invalid content type for attachment ${attachment.filename}: ${attachment.contentType}`);
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  // ============================================================================
  // VALIDATION HELPERS
  // ============================================================================

  /**
   * Validate phone number format (E.164)
   */
  static isValidPhoneNumber(phoneNumber: string): boolean {
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    return phoneRegex.test(phoneNumber);
  }

  /**
   * Validate email address format
   */
  static isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Validate URL format
   */
  static isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Validate media URL
   */
  static isValidMediaUrl(url: string): boolean {
    if (!this.isValidUrl(url)) {
      return false;
    }

    // Check if URL has valid media extension
    const mediaExtensions = [
      '.jpg', '.jpeg', '.png', '.gif', '.webp', // Images
      '.mp4', '.mov', '.avi', '.mkv', // Videos
      '.mp3', '.wav', '.aac', '.ogg', // Audio
      '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx' // Documents
    ];

    const urlLower = url.toLowerCase();
    return mediaExtensions.some(ext => urlLower.includes(ext));
  }

  /**
   * Basic HTML validation
   */
  static isValidHTML(html: string): boolean {
    // Basic check for balanced tags
    const tagRegex = /<\/?[a-zA-Z][^>]*>/g;
    const tags = html.match(tagRegex) || [];
    
    const stack: string[] = [];
    
    for (const tag of tags) {
      if (tag.startsWith('</')) {
        // Closing tag
        const tagName = tag.slice(2, -1);
        if (stack.length === 0 || stack.pop() !== tagName) {
          return false;
        }
      } else if (!tag.endsWith('/>')) {
        // Opening tag (not self-closing)
        const tagName = tag.slice(1).split(/\s/)[0].replace('>', '');
        stack.push(tagName);
      }
    }
    
    return stack.length === 0;
  }

  /**
   * Validate content type
   */
  static isValidContentType(contentType: string): boolean {
    const validTypes = [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'video/mp4', 'video/quicktime', 'video/x-msvideo',
      'audio/mpeg', 'audio/wav', 'audio/aac', 'audio/ogg',
      'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain', 'text/csv', 'application/json'
    ];

    return validTypes.includes(contentType);
  }

  // ============================================================================
  // BATCH VALIDATION
  // ============================================================================

  /**
   * Validate multiple messages
   */
  static validateMessages(messages: any[]): { valid: boolean; errors: Array<{ index: number; errors: string[] }> } {
    const errors: Array<{ index: number; errors: string[] }> = [];

    messages.forEach((message, index) => {
      const validation = this.validateMessage(message);
      if (!validation.valid) {
        errors.push({ index, errors: validation.errors });
      }
    });

    return { valid: errors.length === 0, errors };
  }

  /**
   * Validate message for specific channel
   */
  static validateMessageForChannel(message: BaseMessage, channel: string): { valid: boolean; errors: string[] } {
    // First validate basic message structure
    const baseValidation = this.validateMessage(message);
    if (!baseValidation.valid) {
      return baseValidation;
    }

    // Then validate channel-specific requirements
    switch (channel) {
      case 'whatsapp':
        return this.validateWhatsAppMessage(message);
      case 'sms':
        return this.validateSMSMessage(message);
      case 'email':
        return this.validateEmailMessage(message);
      default:
        return { valid: false, errors: [`Unsupported channel: ${channel}`] };
    }
  }

  // ============================================================================
  // SANITIZATION
  // ============================================================================

  /**
   * Sanitize message content for security
   */
  static sanitizeMessage(message: BaseMessage): BaseMessage {
    const sanitized = { ...message };

    // Sanitize text content
    if (sanitized.content.text) {
      sanitized.content.text = this.sanitizeText(sanitized.content.text);
    }

    // Sanitize HTML content
    if (sanitized.content.html) {
      sanitized.content.html = this.sanitizeHTML(sanitized.content.html);
    }

    // Sanitize recipient data
    if (sanitized.recipient.name) {
      sanitized.recipient.name = this.sanitizeText(sanitized.recipient.name);
    }

    return sanitized;
  }

  /**
   * Sanitize text content
   */
  static sanitizeText(text: string): string {
    // Remove potentially dangerous characters
    return text
      .replace(/[<>]/g, '') // Remove angle brackets
      .replace(/javascript:/gi, '') // Remove javascript protocol
      .replace(/data:/gi, '') // Remove data protocol
      .trim();
  }

  /**
   * Basic HTML sanitization
   */
  static sanitizeHTML(html: string): string {
    // Remove script tags and other dangerous elements
    return html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '') // Remove event handlers
      .trim();
  }
}
