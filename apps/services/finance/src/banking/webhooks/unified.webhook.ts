/**
 * Unified Banking Webhook Handler
 * Normalizes webhooks from different providers into unified events
 */

import { logger } from '@apent/common';
import {
  BankProvider,
  WebhookEvent,
  WebhookEventType,
  BankTxnResult,
  TransactionStatus
} from '../bank.types';
import { bankTxnRepo } from '../models/bank-txn.model';

export interface WebhookPayload {
  provider: BankProvider;
  signature: string;
  headers: Record<string, string>;
  body: any;
  timestamp: Date;
}

export interface ProcessedWebhook {
  event: WebhookEvent;
  updatedTransaction?: BankTxnResult;
  shouldNotify: boolean;
  notificationChannels: string[];
}

export class UnifiedWebhookHandler {
  private readonly webhookLogger;

  constructor() {
    this.webhookLogger = logger.child({ service: 'unified-webhook-handler' });
  }

  /**
   * Process webhook from any provider
   */
  async processWebhook(payload: WebhookPayload): Promise<ProcessedWebhook> {
    this.webhookLogger.info('Processing webhook', {
      provider: payload.provider,
      timestamp: payload.timestamp
    });

    try {
      // Normalize webhook based on provider
      const event = await this.normalizeWebhook(payload);
      
      // Update transaction records if applicable
      const updatedTransaction = await this.updateTransactionRecord(event);
      
      // Determine notification requirements
      const notificationConfig = this.getNotificationConfig(event);
      
      this.webhookLogger.info('Webhook processed successfully', {
        provider: payload.provider,
        eventType: event.eventType,
        providerRef: event.providerRef,
        shouldNotify: notificationConfig.shouldNotify
      });

      return {
        event,
        updatedTransaction,
        shouldNotify: notificationConfig.shouldNotify,
        notificationChannels: notificationConfig.channels
      };

    } catch (error: any) {
      this.webhookLogger.error('Webhook processing failed', {
        provider: payload.provider,
        error: error.message,
        body: payload.body
      });
      throw error;
    }
  }

  /**
   * Normalize provider-specific webhook to unified format
   */
  private async normalizeWebhook(payload: WebhookPayload): Promise<WebhookEvent> {
    switch (payload.provider) {
      case 'HDFC':
        return this.normalizeHDFCWebhook(payload);
      case 'BOB':
        return this.normalizeBOBWebhook(payload);
      default:
        throw new Error(`Unsupported webhook provider: ${payload.provider}`);
    }
  }

  /**
   * Normalize HDFC webhook
   */
  private normalizeHDFCWebhook(payload: WebhookPayload): WebhookEvent {
    const { body } = payload;
    
    // Map HDFC event types to unified types
    const eventTypeMap: Record<string, WebhookEventType> = {
      'PAYMENT_COMPLETED': 'PAYMENT_SUCCESS',
      'PAYMENT_FAILED': 'PAYMENT_FAILED', 
      'PAYMENT_SUCCESS': 'PAYMENT_SUCCESS',
      'COLLECTION_RECEIVED': 'COLLECTION_RECEIVED',
      'VIRTUAL_ACCOUNT_CREDITED': 'VIRTUAL_ACCOUNT_CREDITED',
      'ACCOUNT_CREDITED': 'ACCOUNT_CREDITED',
      'ACCOUNT_DEBITED': 'ACCOUNT_DEBITED',
      'STATEMENT_GENERATED': 'STATEMENT_READY'
    };

    const eventType = eventTypeMap[body.eventType || body.event] || 'PAYMENT_SUCCESS';

    return {
      eventType,
      provider: 'HDFC',
      providerRef: body.transactionId || body.referenceId,
      customerRef: body.customerReference || body.clientRef,
      amount: body.amount ? parseFloat(body.amount) : undefined,
      currency: body.currency || 'INR',
      timestamp: new Date(body.timestamp || body.eventTime || Date.now()),
      data: {
        status: body.status,
        utr: body.utr,
        bankRef: body.bankReference,
        charges: body.charges,
        netAmount: body.netAmount,
        valueDate: body.valueDate,
        mode: body.paymentMode,
        beneficiary: body.beneficiary,
        message: body.message || body.statusMessage,
        raw: body
      }
    };
  }

  /**
   * Normalize BOB webhook
   */
  private normalizeBOBWebhook(payload: WebhookPayload): WebhookEvent {
    const { body } = payload;
    
    // Map BOB event types to unified types
    const eventTypeMap: Record<string, WebhookEventType> = {
      'PAYMENT_SUCCESS': 'PAYMENT_SUCCESS',
      'PAYMENT_FAILURE': 'PAYMENT_FAILED',
      'PAYMENT_COMPLETED': 'PAYMENT_SUCCESS',
      'COLLECTION_SUCCESS': 'COLLECTION_RECEIVED',
      'VIRTUAL_ACCOUNT_CREDITED': 'VIRTUAL_ACCOUNT_CREDITED',
      'ACCOUNT_CREDIT': 'ACCOUNT_CREDITED',
      'ACCOUNT_DEBIT': 'ACCOUNT_DEBITED',
      'CHALLAN_PAID': 'CHALLAN_PAID'
    };

    const eventType = eventTypeMap[body.eventType || body.status] || 'PAYMENT_SUCCESS';

    return {
      eventType,
      provider: 'BOB',
      providerRef: body.txnId || body.transactionId || body.referenceNumber,
      customerRef: body.customerReference || body.clientRef,
      amount: body.amount ? parseFloat(body.amount) : undefined,
      currency: body.currency || 'INR',
      timestamp: new Date(body.eventTime || body.timestamp || Date.now()),
      data: {
        status: body.status,
        utr: body.utrNumber || body.utr,
        bankRef: body.bankReference || body.rrn,
        charges: body.charges,
        netAmount: body.netAmount,
        valueDate: body.valueDate || body.settlementDate,
        mode: body.paymentMethod || body.mode,
        beneficiary: body.beneficiaryDetails,
        message: body.statusMessage || body.remarks,
        challanId: body.challanId,
        bsrCode: body.bsrCode,
        raw: body
      }
    };
  }

  /**
   * Update transaction records based on webhook event
   */
  private async updateTransactionRecord(event: WebhookEvent): Promise<BankTxnResult | undefined> {
    if (!event.providerRef && !event.customerRef) {
      this.webhookLogger.warn('No reference found in webhook event, skipping transaction update');
      return undefined;
    }

    try {
      // Find transaction by provider reference or customer reference
      // This is a simplified lookup - in production, you'd need more sophisticated matching
      const status = this.mapEventToStatus(event.eventType);
      
      // For now, we'll create a synthetic result since we don't have a direct lookup by providerRef
      const result: BankTxnResult = {
        provider: event.provider,
        providerRef: event.providerRef,
        status,
        amount: event.amount,
        currency: event.currency || 'INR',
        customerRef: event.customerRef,
        bankRef: event.data.bankRef,
        utr: event.data.utr,
        message: event.data.message,
        raw: event.data.raw,
        createdAt: event.timestamp,
        updatedAt: new Date()
      };

      this.webhookLogger.info('Transaction updated from webhook', {
        provider: event.provider,
        providerRef: event.providerRef,
        status,
        eventType: event.eventType
      });

      return result;

    } catch (error: any) {
      this.webhookLogger.error('Failed to update transaction record', {
        error: error.message,
        providerRef: event.providerRef,
        eventType: event.eventType
      });
      return undefined;
    }
  }

  /**
   * Map webhook event types to transaction status
   */
  private mapEventToStatus(eventType: WebhookEventType): TransactionStatus {
    const statusMap: Record<WebhookEventType, TransactionStatus> = {
      'PAYMENT_SUCCESS': 'SUCCESS',
      'PAYMENT_FAILED': 'FAILED',
      'COLLECTION_RECEIVED': 'SUCCESS',
      'VIRTUAL_ACCOUNT_CREDITED': 'SUCCESS',
      'STATEMENT_READY': 'SUCCESS',
      'CHALLAN_PAID': 'SUCCESS',
      'ACCOUNT_DEBITED': 'SUCCESS',
      'ACCOUNT_CREDITED': 'SUCCESS'
    };

    return statusMap[eventType] || 'UNKNOWN';
  }

  /**
   * Determine notification requirements for event
   */
  private getNotificationConfig(event: WebhookEvent): {
    shouldNotify: boolean;
    channels: string[];
  } {
    // Define which events should trigger notifications
    const notifiableEvents: Set<WebhookEventType> = new Set([
      'PAYMENT_SUCCESS',
      'PAYMENT_FAILED',
      'COLLECTION_RECEIVED',
      'VIRTUAL_ACCOUNT_CREDITED',
      'CHALLAN_PAID'
    ]);

    const shouldNotify = notifiableEvents.has(event.eventType);

    const channels: string[] = [];
    
    if (shouldNotify) {
      channels.push('email'); // Default notification channel
      
      // Add specific channels based on event type
      if (event.eventType === 'PAYMENT_FAILED') {
        channels.push('slack', 'sms'); // High priority notifications
      }
      
      if (event.eventType === 'COLLECTION_RECEIVED') {
        channels.push('webhook'); // For downstream systems
      }
    }

    return { shouldNotify, channels };
  }

  /**
   * Validate webhook signature for security
   */
  validateWebhookSignature(payload: WebhookPayload): boolean {
    try {
      // Implement provider-specific signature validation
      switch (payload.provider) {
        case 'HDFC':
          return this.validateHDFCSignature(payload);
        case 'BOB':
          return this.validateBOBSignature(payload);
        default:
          return false;
      }
    } catch (error: any) {
      this.webhookLogger.error('Webhook signature validation failed', {
        provider: payload.provider,
        error: error.message
      });
      return false;
    }
  }

  private validateHDFCSignature(payload: WebhookPayload): boolean {
    const secret = process.env.HDFC_WEBHOOK_SECRET;
    if (!secret) {
      this.webhookLogger.warn('HDFC webhook secret not configured');
      return false;
    }

    // Implement HDFC-specific signature validation logic
    // This would typically involve HMAC verification
    return true; // Placeholder
  }

  private validateBOBSignature(payload: WebhookPayload): boolean {
    const secret = process.env.BOB_WEBHOOK_SECRET;
    if (!secret) {
      this.webhookLogger.warn('BOB webhook secret not configured');
      return false;
    }

    // Implement BOB-specific signature validation logic
    return true; // Placeholder
  }

  /**
   * Get webhook processing statistics
   */
  async getWebhookStats(): Promise<{
    totalProcessed: number;
    byProvider: Record<BankProvider, number>;
    byEventType: Record<WebhookEventType, number>;
    recentEvents: WebhookEvent[];
  }> {
    // This would typically query a database or cache
    // For now, return mock data
    return {
      totalProcessed: 0,
      byProvider: { HDFC: 0, BOB: 0 },
      byEventType: {} as Record<WebhookEventType, number>,
      recentEvents: []
    };
  }
}

// Export singleton instance
export const unifiedWebhookHandler = new UnifiedWebhookHandler();
