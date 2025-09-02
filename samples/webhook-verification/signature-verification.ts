/**
 * Webhook Signature Verification Logic
 * 
 * This module provides comprehensive webhook signature verification
 * functionality for various payment gateways and external services.
 * Supports multiple signature algorithms and security patterns.
 */

import crypto from 'crypto';
import { logger } from '@apent/common';

export interface WebhookVerificationConfig {
  secretKey: string;
  algorithm: 'sha256' | 'sha1' | 'md5';
  signatureFormat: 'hex' | 'base64';
  headerName: string;
  bodyEncoding: 'utf8' | 'binary';
  prefix?: string; // For signatures like "sha256=xxxxx"
  timeWindow?: number; // Seconds to allow for replay protection
}

export interface VerificationResult {
  isValid: boolean;
  errorCode?: string;
  errorMessage?: string;
  computedSignature?: string;
  receivedSignature?: string;
  timestamp?: Date;
}

/**
 * Universal webhook signature verifier
 * Supports multiple signature formats and validation patterns
 */
export class WebhookSignatureVerifier {
  private readonly config: WebhookVerificationConfig;
  private readonly verificationLogger;

  constructor(config: WebhookVerificationConfig) {
    this.config = config;
    this.verificationLogger = logger.child({ 
      service: 'webhook-signature-verifier',
      algorithm: config.algorithm 
    });
  }

  /**
   * Verify webhook signature
   */
  public verifySignature(
    payload: string | Buffer, 
    receivedSignature: string,
    timestamp?: string
  ): VerificationResult {
    try {
      // Input validation
      if (!payload || !receivedSignature) {
        return {
          isValid: false,
          errorCode: 'MISSING_PARAMETERS',
          errorMessage: 'Payload and signature are required'
        };
      }

      // Convert payload to string if Buffer
      const payloadString = typeof payload === 'string' ? payload : payload.toString(this.config.bodyEncoding);

      // Remove prefix if configured (e.g., "sha256=")
      const cleanSignature = this.config.prefix 
        ? receivedSignature.replace(this.config.prefix, '')
        : receivedSignature;

      // Compute expected signature
      const computedSignature = this.computeSignature(payloadString, timestamp);

      // Verify timestamp if provided (replay attack protection)
      if (timestamp && this.config.timeWindow) {
        const timestampValid = this.verifyTimestamp(timestamp);
        if (!timestampValid.isValid) {
          return timestampValid;
        }
      }

      // Compare signatures using timing-safe comparison
      const isValid = this.timingSafeCompare(cleanSignature, computedSignature);

      this.verificationLogger.info('Webhook signature verification completed', {
        isValid,
        payloadLength: payloadString.length,
        algorithm: this.config.algorithm,
        format: this.config.signatureFormat
      });

      return {
        isValid,
        computedSignature,
        receivedSignature: cleanSignature,
        timestamp: timestamp ? new Date(parseInt(timestamp) * 1000) : undefined
      };

    } catch (error: any) {
      this.verificationLogger.error('Webhook signature verification error', {
        error: error.message,
        stack: error.stack
      });

      return {
        isValid: false,
        errorCode: 'VERIFICATION_ERROR',
        errorMessage: error.message
      };
    }
  }

  /**
   * Compute signature for given payload
   */
  private computeSignature(payload: string, timestamp?: string): string {
    let dataToSign = payload;
    
    // Include timestamp in signature if provided
    if (timestamp) {
      dataToSign = `${timestamp}.${payload}`;
    }

    const hmac = crypto.createHmac(this.config.algorithm, this.config.secretKey);
    hmac.update(dataToSign, this.config.bodyEncoding);
    
    return this.config.signatureFormat === 'base64' 
      ? hmac.digest('base64')
      : hmac.digest('hex');
  }

  /**
   * Verify timestamp to prevent replay attacks
   */
  private verifyTimestamp(timestamp: string): VerificationResult {
    try {
      const webhookTime = parseInt(timestamp);
      const currentTime = Math.floor(Date.now() / 1000);
      const timeDifference = Math.abs(currentTime - webhookTime);

      if (timeDifference > this.config.timeWindow!) {
        return {
          isValid: false,
          errorCode: 'TIMESTAMP_EXPIRED',
          errorMessage: `Webhook timestamp is too old. Difference: ${timeDifference}s, Allowed: ${this.config.timeWindow}s`
        };
      }

      return { isValid: true };
    } catch (error: any) {
      return {
        isValid: false,
        errorCode: 'INVALID_TIMESTAMP',
        errorMessage: 'Invalid timestamp format'
      };
    }
  }

  /**
   * Timing-safe string comparison to prevent timing attacks
   */
  private timingSafeCompare(signature1: string, signature2: string): boolean {
    if (signature1.length !== signature2.length) {
      return false;
    }

    return crypto.timingSafeEqual(
      Buffer.from(signature1),
      Buffer.from(signature2)
    );
  }
}

/**
 * Bank of Baroda specific webhook verifier
 */
export class BoBWebhookVerifier extends WebhookSignatureVerifier {
  constructor(secretKey: string) {
    super({
      secretKey,
      algorithm: 'sha256',
      signatureFormat: 'hex',
      headerName: 'x-bob-signature',
      bodyEncoding: 'utf8',
      timeWindow: 300 // 5 minutes
    });
  }

  /**
   * Verify BoB webhook with additional validation
   */
  public verifyBoBWebhook(
    payload: string,
    signature: string,
    timestamp: string,
    clientId?: string
  ): VerificationResult {
    // Basic signature verification
    const baseResult = this.verifySignature(payload, signature, timestamp);
    
    if (!baseResult.isValid) {
      return baseResult;
    }

    // Additional BoB-specific validations
    try {
      const parsedPayload = JSON.parse(payload);
      
      // Validate required fields
      if (!parsedPayload.eventType || !parsedPayload.data) {
        return {
          isValid: false,
          errorCode: 'INVALID_PAYLOAD_STRUCTURE',
          errorMessage: 'Missing required fields: eventType or data'
        };
      }

      // Validate client ID if provided
      if (clientId && parsedPayload.clientId !== clientId) {
        return {
          isValid: false,
          errorCode: 'CLIENT_ID_MISMATCH',
          errorMessage: 'Client ID in payload does not match expected value'
        };
      }

      return baseResult;

    } catch (error: any) {
      return {
        isValid: false,
        errorCode: 'PAYLOAD_PARSE_ERROR',
        errorMessage: 'Failed to parse webhook payload as JSON'
      };
    }
  }
}

/**
 * Payment Gateway webhook verifier factory
 */
export class WebhookVerifierFactory {
  /**
   * Create verifier for Stripe webhooks
   */
  static createStripeVerifier(endpointSecret: string): WebhookSignatureVerifier {
    return new WebhookSignatureVerifier({
      secretKey: endpointSecret,
      algorithm: 'sha256',
      signatureFormat: 'hex',
      headerName: 'stripe-signature',
      bodyEncoding: 'utf8',
      prefix: 'v1=',
      timeWindow: 300
    });
  }

  /**
   * Create verifier for PayPal webhooks
   */
  static createPayPalVerifier(webhookSecret: string): WebhookSignatureVerifier {
    return new WebhookSignatureVerifier({
      secretKey: webhookSecret,
      algorithm: 'sha256',
      signatureFormat: 'base64',
      headerName: 'paypal-transmission-sig',
      bodyEncoding: 'utf8',
      timeWindow: 300
    });
  }

  /**
   * Create verifier for Razorpay webhooks
   */
  static createRazorpayVerifier(webhookSecret: string): WebhookSignatureVerifier {
    return new WebhookSignatureVerifier({
      secretKey: webhookSecret,
      algorithm: 'sha256',
      signatureFormat: 'hex',
      headerName: 'x-razorpay-signature',
      bodyEncoding: 'utf8'
    });
  }

  /**
   * Create verifier for custom webhook implementations
   */
  static createCustomVerifier(config: WebhookVerificationConfig): WebhookSignatureVerifier {
    return new WebhookSignatureVerifier(config);
  }
}

/**
 * Express middleware for webhook signature verification
 */
export function createWebhookVerificationMiddleware(
  verifier: WebhookSignatureVerifier,
  options: {
    signatureHeader?: string;
    timestampHeader?: string;
    onVerificationFailure?: (req: any, res: any, error: VerificationResult) => void;
  } = {}
) {
  return (req: any, res: any, next: any) => {
    try {
      const signature = req.headers[options.signatureHeader || verifier['config'].headerName];
      const timestamp = req.headers[options.timestampHeader || 'x-timestamp'];
      const payload = req.rawBody || JSON.stringify(req.body);

      if (!signature) {
        const error: VerificationResult = {
          isValid: false,
          errorCode: 'MISSING_SIGNATURE',
          errorMessage: 'Webhook signature header is missing'
        };

        if (options.onVerificationFailure) {
          options.onVerificationFailure(req, res, error);
          return;
        }

        return res.status(401).json({
          error: 'Webhook signature verification failed',
          code: error.errorCode,
          message: error.errorMessage
        });
      }

      const result = verifier.verifySignature(payload, signature, timestamp);

      if (!result.isValid) {
        if (options.onVerificationFailure) {
          options.onVerificationFailure(req, res, result);
          return;
        }

        return res.status(401).json({
          error: 'Webhook signature verification failed',
          code: result.errorCode,
          message: result.errorMessage
        });
      }

      // Add verification result to request for later use
      req.webhookVerification = result;
      next();

    } catch (error: any) {
      logger.error('Webhook verification middleware error', {
        error: error.message,
        stack: error.stack
      });

      res.status(500).json({
        error: 'Internal server error during webhook verification'
      });
    }
  };
}

/**
 * Utility functions for webhook security
 */
export class WebhookSecurityUtils {
  /**
   * Generate a secure webhook secret
   */
  static generateWebhookSecret(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Validate webhook URL format
   */
  static validateWebhookUrl(url: string): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    try {
      const parsed = new URL(url);
      
      if (parsed.protocol !== 'https:') {
        errors.push('Webhook URL must use HTTPS protocol');
      }

      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        errors.push('Webhook URL cannot be localhost');
      }

      if (parsed.port && !['443', '8443'].includes(parsed.port)) {
        errors.push('Webhook URL should use standard HTTPS ports');
      }

    } catch (error) {
      errors.push('Invalid URL format');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Generate test webhook payload for verification testing
   */
  static generateTestPayload(eventType: string = 'test_event'): {
    payload: string;
    timestamp: string;
    signature: string;
  } {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const payload = JSON.stringify({
      eventType,
      timestamp,
      data: {
        testField: 'test_value',
        amount: 100.00,
        id: crypto.randomUUID()
      }
    });

    // Generate signature with a test secret
    const testSecret = 'test_webhook_secret_key';
    const verifier = new WebhookSignatureVerifier({
      secretKey: testSecret,
      algorithm: 'sha256',
      signatureFormat: 'hex',
      headerName: 'x-test-signature',
      bodyEncoding: 'utf8'
    });

    const result = verifier.verifySignature(payload, '', timestamp);

    return {
      payload,
      timestamp,
      signature: result.computedSignature!
    };
  }
}
