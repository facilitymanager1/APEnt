import * as nodemailer from 'nodemailer';
import { createTransport, Transporter, SendMailOptions } from 'nodemailer';
import {
  BaseMessage,
  DeliveryStatus,
  CommunicationConfig,
  Attachment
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
 * Email service implementation using Nodemailer
 * Supports SMTP delivery with attachments and templates
 */
export class EmailService {
  private transporter: Transporter;
  private config: CommunicationConfig['email'];
  private rateLimiter: SimpleRateLimiter;

  constructor(config: CommunicationConfig['email']) {
    this.config = config;
    
    // Initialize Nodemailer transporter
    this.transporter = createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: {
        user: config.smtp.auth.user,
        pass: config.smtp.auth.pass
      },
      pool: true, // Use connection pooling
      maxConnections: 5,
      maxMessages: 100,
      rateLimit: config.rateLimits.perMinute / 60 // messages per second
    });

    // Setup rate limiting (5 emails per second, burst of 20)
    this.rateLimiter = new SimpleRateLimiter(20, 5);

    this.setupTransporter();
  }

  // ============================================================================
  // MESSAGE SENDING
  // ============================================================================

  /**
   * Send an email message
   */
  async sendMessage(message: BaseMessage): Promise<DeliveryStatus> {
    if (!this.config.enabled) {
      throw new CommunicationError('Email service is disabled', 'SERVICE_DISABLED', 'email', 'nodemailer', message.id, false);
    }

    logger.info('Sending email message', {
      messageId: message.id,
      recipient: message.recipient.email,
      subject: message.content.subject,
      priority: message.priority
    });

    try {
      // Check rate limits
      await this.rateLimiter.consume();

      // Validate recipient
      if (!message.recipient.email) {
        throw new CommunicationError('Recipient email address is required', 'INVALID_RECIPIENT', 'email', 'nodemailer', message.id, false);
      }

      // Validate message content
      if (!message.content.text && !message.content.html) {
        throw new CommunicationError('Email content (text or HTML) is required', 'INVALID_CONTENT', 'email', 'nodemailer', message.id, false);
      }

      // Prepare email options
      const mailOptions: SendMailOptions = {
        from: {
          name: this.config.from.name,
          address: this.config.from.address
        },
        to: {
          name: message.recipient.name,
          address: message.recipient.email
        },
        subject: message.content.subject || 'No Subject',
        text: message.content.text,
        html: message.content.html,
        priority: this.mapPriorityToEmail(message.priority),
        messageId: `${message.id}@${this.config.from.address.split('@')[1]}`,
        headers: {
          'X-Message-ID': message.id,
          'X-Priority-Level': message.priority
        }
      };

      // Add attachments if present
      if (message.content.attachments && message.content.attachments.length > 0) {
        mailOptions.attachments = message.content.attachments.map(attachment => ({
          filename: attachment.filename,
          content: attachment.content,
          contentType: attachment.contentType
        }));
      }

      // Send email
      const result = await this.transporter.sendMail(mailOptions);

      logger.info('Email sent successfully', {
        messageId: message.id,
        nodemailerMessageId: result.messageId,
        accepted: result.accepted,
        rejected: result.rejected
      });

      return {
        messageId: message.id,
        status: result.rejected.length > 0 ? 'failed' : 'sent',
        timestamp: new Date(),
        provider: 'nodemailer',
        providerId: result.messageId,
        metadata: {
          nodemailerMessageId: result.messageId,
          accepted: result.accepted,
          rejected: result.rejected,
          pending: result.pending,
          response: result.response
        }
      };

    } catch (error) {
      logger.error('Failed to send email message', {
        messageId: message.id,
        error: error instanceof Error ? error.message : String(error)
      });

      if (error instanceof CommunicationError) {
        throw error;
      }

      throw new CommunicationError(
        `Email delivery failed: ${error instanceof Error ? error.message : String(error)}`,
        'DELIVERY_FAILED',
        'email',
        'nodemailer',
        message.id,
        this.isRetryableError(error)
      );
    }
  }

  // ============================================================================
  // BULK MESSAGING
  // ============================================================================

  /**
   * Send bulk email messages
   */
  async sendBulkMessages(messages: BaseMessage[]): Promise<Map<string, DeliveryStatus>> {
    logger.info('Sending bulk email messages', { count: messages.length });

    const results = new Map<string, DeliveryStatus>();
    const batchSize = 10; // Conservative batch size for email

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
            provider: 'nodemailer',
            error: error instanceof Error ? error.message : String(error)
          });
        }
      });

      await Promise.allSettled(batchPromises);
      
      // Rate limiting between batches
      if (i + batchSize < messages.length) {
        await new Promise(resolve => setTimeout(resolve, 5000)); // 5 second delay
      }
    }

    return results;
  }

  // ============================================================================
  // TEMPLATE SUPPORT
  // ============================================================================

  /**
   * Send templated email
   */
  async sendTemplatedEmail(
    recipient: { name: string; email: string },
    templateName: string,
    variables: Record<string, any>,
    options: {
      subject?: string;
      priority?: any;
      attachments?: Attachment[];
    } = {}
  ): Promise<DeliveryStatus> {
    // This would integrate with a template engine like Handlebars
    // For now, we'll create a basic message structure
    
    const message: BaseMessage = {
      id: `email_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: 'email',
      priority: options.priority || 'normal',
      recipient: {
        id: recipient.email,
        name: recipient.name,
        email: recipient.email
      },
      content: {
        subject: options.subject || `Template: ${templateName}`,
        text: `Template: ${templateName}\nVariables: ${JSON.stringify(variables, null, 2)}`,
        template: {
          name: templateName,
          variables
        },
        attachments: options.attachments
      }
    };

    return this.sendMessage(message);
  }

  // ============================================================================
  // EMAIL VALIDATION
  // ============================================================================

  /**
   * Validate email address format
   */
  validateEmailAddress(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Verify email delivery capability
   */
  async verifyConnection(): Promise<boolean> {
    try {
      await this.transporter.verify();
      return true;
    } catch (error) {
      logger.error('Email connection verification failed', { error });
      return false;
    }
  }

  // ============================================================================
  // HEALTH CHECK
  // ============================================================================

  /**
   * Check email service health
   */
  async checkHealth(): Promise<boolean> {
    try {
      const isVerified = await this.transporter.verify();
      return isVerified;
    } catch (error) {
      logger.warn('Email health check failed', { error });
      return false;
    }
  }

  // ============================================================================
  // REPORTS AND ANALYTICS
  // ============================================================================

  /**
   * Send system report via email
   */
  async sendReport(
    reportData: any,
    reportType: string,
    recipients: string[]
  ): Promise<Map<string, DeliveryStatus>> {
    const results = new Map<string, DeliveryStatus>();

    for (const email of recipients) {
      try {
        const message: BaseMessage = {
          id: `report_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          type: 'email',
          priority: 'normal',
          recipient: {
            id: email,
            name: 'System Administrator',
            email: email
          },
          content: {
            subject: `System Report: ${reportType} - ${new Date().toLocaleDateString()}`,
            text: `Please find the ${reportType} report attached.`,
            html: this.generateReportHTML(reportData, reportType),
            attachments: [{
              filename: `${reportType}_report_${new Date().toISOString().split('T')[0]}.json`,
              content: JSON.stringify(reportData, null, 2),
              contentType: 'application/json',
              size: JSON.stringify(reportData).length
            }]
          }
        };

        const result = await this.sendMessage(message);
        results.set(email, result);

      } catch (error) {
        results.set(email, {
          messageId: `report_${email}`,
          status: 'failed',
          timestamp: new Date(),
          provider: 'nodemailer',
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }

    return results;
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Map message priority to email priority
   */
  private mapPriorityToEmail(priority: any): 'high' | 'normal' | 'low' {
    const priorityMap: Record<string, 'high' | 'normal' | 'low'> = {
      'urgent': 'high',
      'high': 'high',
      'normal': 'normal',
      'low': 'low'
    };

    return priorityMap[priority] || 'normal';
  }

  /**
   * Generate HTML for system reports
   */
  private generateReportHTML(reportData: any, reportType: string): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${reportType} Report</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          .header { color: #333; border-bottom: 2px solid #007bff; padding-bottom: 10px; }
          .content { margin-top: 20px; }
          .data { background: #f8f9fa; padding: 15px; border-left: 4px solid #007bff; }
          pre { background: #f1f1f1; padding: 10px; overflow-x: auto; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${reportType} Report</h1>
          <p>Generated on: ${new Date().toLocaleString()}</p>
        </div>
        <div class="content">
          <div class="data">
            <h3>Report Data:</h3>
            <pre>${JSON.stringify(reportData, null, 2)}</pre>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Check if error is retryable
   */
  private isRetryableError(error: any): boolean {
    // Network errors and temporary SMTP errors are retryable
    const retryableErrorCodes = [
      'ENOTFOUND',
      'ECONNRESET',
      'ETIMEDOUT',
      'ECONNREFUSED'
    ];

    if (error?.code && retryableErrorCodes.includes(error.code)) {
      return true;
    }

    // SMTP 4xx errors (temporary) are retryable, 5xx errors (permanent) are not
    if (error?.responseCode && error.responseCode >= 400 && error.responseCode < 500) {
      return true;
    }

    return false;
  }

  /**
   * Setup transporter with event handlers
   */
  private setupTransporter(): void {
    this.transporter.on('token', (token) => {
      logger.debug('Email transporter token refresh', { token });
    });

    this.transporter.on('idle', () => {
      logger.debug('Email transporter is idle');
    });
  }

  /**
   * Close transporter connections
   */
  async close(): Promise<void> {
    this.transporter.close();
    logger.info('Email transporter connections closed');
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
