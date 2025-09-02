import { Request, Response } from 'express';
import crypto from 'crypto';
import { logger } from '@apent/common';
import { BankOfBarodaAdapter } from './BankOfBarodaAdapter';
import { WebhookPayload, WebhookData } from './types';

/**
 * Bank of Baroda Webhook Listener Service
 * Handles webhook events from Bank of Baroda CMS
 */
export class BankOfBarodaWebhookService {
  private readonly adapter: BankOfBarodaAdapter;
  private readonly webhookLogger;
  private readonly eventHandlers: Map<string, (data: WebhookData) => Promise<void>>;

  constructor(adapter: BankOfBarodaAdapter) {
    this.adapter = adapter;
    this.webhookLogger = logger.child({ service: 'bob-webhook-service' });
    this.eventHandlers = new Map();
    
    this.setupEventHandlers();
  }

  /**
   * Setup default event handlers
   */
  private setupEventHandlers(): void {
    this.eventHandlers.set('PAYMENT_STATUS_UPDATE', this.handlePaymentStatusUpdate.bind(this));
    this.eventHandlers.set('VIRTUAL_ACCOUNT_COLLECTION', this.handleVirtualAccountCollection.bind(this));
    this.eventHandlers.set('CHALLAN_PAYMENT', this.handleChallanPayment.bind(this));
  }

  /**
   * Register custom event handler
   */
  registerEventHandler(eventType: string, handler: (data: WebhookData) => Promise<void>): void {
    this.eventHandlers.set(eventType, handler);
    this.webhookLogger.info('Custom event handler registered', { eventType });
  }

  /**
   * Main webhook endpoint handler
   */
  async handleWebhook(req: Request, res: Response): Promise<void> {
    try {
      const signature = req.headers['x-bob-signature'] as string;
      const payload = JSON.stringify(req.body);

      if (!signature) {
        this.webhookLogger.error('Missing webhook signature');
        res.status(400).json({ error: 'Missing signature' });
        return;
      }

      // Verify webhook signature
      if (!this.adapter.verifyWebhookSignature(payload, signature)) {
        this.webhookLogger.error('Invalid webhook signature');
        res.status(401).json({ error: 'Invalid signature' });
        return;
      }

      const webhookPayload: WebhookPayload = req.body;

      this.webhookLogger.info('Webhook received', {
        eventType: webhookPayload.eventType,
        timestamp: webhookPayload.timestamp
      });

      // Process webhook asynchronously
      this.processWebhookAsync(webhookPayload);

      // Respond immediately to acknowledge receipt
      res.status(200).json({ 
        status: 'received',
        timestamp: new Date().toISOString()
      });

    } catch (error: any) {
      this.webhookLogger.error('Webhook processing error', {
        error: error.message,
        stack: error.stack
      });
      
      res.status(500).json({ 
        error: 'Internal server error',
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Process webhook asynchronously
   */
  private async processWebhookAsync(payload: WebhookPayload): Promise<void> {
    try {
      const handler = this.eventHandlers.get(payload.eventType);
      
      if (handler) {
        await handler(payload.data);
        this.webhookLogger.info('Webhook processed successfully', {
          eventType: payload.eventType
        });
      } else {
        this.webhookLogger.warn('No handler found for event type', {
          eventType: payload.eventType
        });
      }
    } catch (error: any) {
      this.webhookLogger.error('Async webhook processing error', {
        eventType: payload.eventType,
        error: error.message
      });
      
      // Implement retry logic for failed webhook processing
      await this.retryWebhookProcessing(payload);
    }
  }

  /**
   * Retry webhook processing with exponential backoff
   */
  private async retryWebhookProcessing(payload: WebhookPayload, attempt: number = 1): Promise<void> {
    const maxRetries = 3;
    const baseDelay = 5000; // 5 seconds

    if (attempt > maxRetries) {
      this.webhookLogger.error('Max webhook retry attempts exceeded', {
        eventType: payload.eventType,
        attempts: attempt - 1
      });
      
      // Send to dead letter queue or alert system
      await this.handleFailedWebhook(payload);
      return;
    }

    const delay = baseDelay * Math.pow(2, attempt - 1);
    
    this.webhookLogger.info('Retrying webhook processing', {
      eventType: payload.eventType,
      attempt,
      delayMs: delay
    });

    setTimeout(async () => {
      try {
        const handler = this.eventHandlers.get(payload.eventType);
        if (handler) {
          await handler(payload.data);
          this.webhookLogger.info('Webhook retry successful', {
            eventType: payload.eventType,
            attempt
          });
        }
      } catch (error: any) {
        this.webhookLogger.error('Webhook retry failed', {
          eventType: payload.eventType,
          attempt,
          error: error.message
        });
        
        await this.retryWebhookProcessing(payload, attempt + 1);
      }
    }, delay);
  }

  /**
   * Handle failed webhook after all retries
   */
  private async handleFailedWebhook(payload: WebhookPayload): Promise<void> {
    // This could be implemented to:
    // 1. Store in database for manual processing
    // 2. Send alert to administrators
    // 3. Forward to dead letter queue
    
    this.webhookLogger.error('Webhook processing permanently failed', {
      eventType: payload.eventType,
      timestamp: payload.timestamp,
      data: payload.data
    });

    // For now, just log the failure
    // In production, implement proper failure handling
  }

  /**
   * Handle payment status update webhook
   */
  private async handlePaymentStatusUpdate(data: WebhookData): Promise<void> {
    this.webhookLogger.info('Processing payment status update', {
      txnId: data.txnId,
      bankTxnId: data.bankTxnId,
      status: data.status
    });

    // Update payment status in database
    // Send notifications to relevant parties
    // Trigger downstream processes based on status

    if (data.status === 'SUCCESS') {
      await this.handleSuccessfulPayment(data);
    } else if (data.status === 'FAILED') {
      await this.handleFailedPayment(data);
    }
  }

  /**
   * Handle virtual account collection webhook
   */
  private async handleVirtualAccountCollection(data: WebhookData): Promise<void> {
    this.webhookLogger.info('Processing virtual account collection', {
      virtualAccountNumber: data.virtualAccountNumber,
      amount: data.amount,
      utrNumber: data.utrNumber
    });

    // Process collection
    // Update account balances
    // Send confirmation notifications
    // Trigger invoice reconciliation
    
    if (data.collectionDetails) {
      await this.processCollectionDetails(data.collectionDetails);
    }
  }

  /**
   * Handle challan payment webhook
   */
  private async handleChallanPayment(data: WebhookData): Promise<void> {
    this.webhookLogger.info('Processing challan payment', {
      challanId: data.challanId,
      status: data.status,
      amount: data.amount
    });

    // Update challan status
    // Generate payment acknowledgment
    // Update tax compliance records
    // Send confirmation to taxpayer
  }

  /**
   * Handle successful payment
   */
  private async handleSuccessfulPayment(data: WebhookData): Promise<void> {
    // Implementation for successful payment handling
    this.webhookLogger.info('Payment successful', {
      txnId: data.txnId,
      utrNumber: data.utrNumber
    });

    // Update payment status in database
    // Send success notification
    // Release goods/services
    // Update accounting records
  }

  /**
   * Handle failed payment
   */
  private async handleFailedPayment(data: WebhookData): Promise<void> {
    // Implementation for failed payment handling
    this.webhookLogger.error('Payment failed', {
      txnId: data.txnId,
      additionalInfo: data.additionalInfo
    });

    // Update payment status in database
    // Send failure notification
    // Initiate refund if applicable
    // Alert finance team
  }

  /**
   * Process collection details
   */
  private async processCollectionDetails(collectionDetails: any): Promise<void> {
    // Implementation for processing collection details
    this.webhookLogger.info('Processing collection details', {
      remitterName: collectionDetails.remitterName,
      amount: collectionDetails.amount
    });

    // Match with pending invoices
    // Update customer account
    // Generate receipt
    // Send confirmation email
  }

  /**
   * Get webhook endpoint URL for registration with bank
   */
  getWebhookUrl(baseUrl: string): string {
    return `${baseUrl}/api/finance/bank-of-baroda/webhook`;
  }

  /**
   * Validate webhook configuration
   */
  validateConfiguration(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!this.eventHandlers.has('PAYMENT_STATUS_UPDATE')) {
      errors.push('Payment status update handler not configured');
    }

    if (!this.eventHandlers.has('VIRTUAL_ACCOUNT_COLLECTION')) {
      errors.push('Virtual account collection handler not configured');
    }

    if (!this.eventHandlers.has('CHALLAN_PAYMENT')) {
      errors.push('Challan payment handler not configured');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Get webhook statistics
   */
  getWebhookStats(): {
    eventsProcessed: number;
    eventsSuccess: number;
    eventsFailed: number;
    lastProcessedAt?: string;
  } {
    // This would typically be stored in a database or cache
    // For now, return mock data
    return {
      eventsProcessed: 0,
      eventsSuccess: 0,
      eventsFailed: 0,
      lastProcessedAt: undefined
    };
  }
}
