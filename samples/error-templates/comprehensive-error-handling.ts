/**
 * Comprehensive Error Handling Templates
 * 
 * This module provides standardized error handling patterns,
 * error templates, and recovery strategies for the APEnt enterprise system.
 */

export interface ErrorTemplate {
  code: string;
  httpStatus: number;
  category: 'VALIDATION' | 'BUSINESS' | 'SYSTEM' | 'INTEGRATION' | 'SECURITY';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  message: string;
  userMessage: string;
  retryable: boolean;
  suggestedActions: string[];
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

/**
 * Standard error templates for common scenarios
 */
export const ERROR_TEMPLATES: Record<string, ErrorTemplate> = {
  // Validation Errors
  INVALID_REQUEST_FORMAT: {
    code: 'INVALID_REQUEST_FORMAT',
    httpStatus: 400,
    category: 'VALIDATION',
    severity: 'LOW',
    message: 'Request format is invalid or malformed',
    userMessage: 'Please check your request format and try again.',
    retryable: false,
    suggestedActions: [
      'Validate JSON structure',
      'Check required fields',
      'Verify data types'
    ],
    logLevel: 'warn'
  },

  MISSING_REQUIRED_FIELDS: {
    code: 'MISSING_REQUIRED_FIELDS',
    httpStatus: 400,
    category: 'VALIDATION',
    severity: 'LOW',
    message: 'One or more required fields are missing',
    userMessage: 'Please provide all required fields and try again.',
    retryable: false,
    suggestedActions: [
      'Check API documentation for required fields',
      'Validate request payload',
      'Ensure all mandatory parameters are included'
    ],
    logLevel: 'warn'
  },

  INVALID_FIELD_VALUE: {
    code: 'INVALID_FIELD_VALUE',
    httpStatus: 400,
    category: 'VALIDATION',
    severity: 'LOW',
    message: 'One or more field values are invalid',
    userMessage: 'Please check your input values and try again.',
    retryable: false,
    suggestedActions: [
      'Validate field formats (email, phone, etc.)',
      'Check numeric ranges and constraints',
      'Verify enum values'
    ],
    logLevel: 'warn'
  },

  // Authentication & Authorization Errors
  AUTHENTICATION_FAILED: {
    code: 'AUTHENTICATION_FAILED',
    httpStatus: 401,
    category: 'SECURITY',
    severity: 'MEDIUM',
    message: 'Authentication credentials are invalid or expired',
    userMessage: 'Please log in again to continue.',
    retryable: false,
    suggestedActions: [
      'Verify username and password',
      'Check if account is locked',
      'Renew authentication tokens'
    ],
    logLevel: 'warn'
  },

  INSUFFICIENT_PERMISSIONS: {
    code: 'INSUFFICIENT_PERMISSIONS',
    httpStatus: 403,
    category: 'SECURITY',
    severity: 'MEDIUM',
    message: 'User does not have sufficient permissions',
    userMessage: 'You do not have permission to perform this action.',
    retryable: false,
    suggestedActions: [
      'Contact system administrator',
      'Request appropriate permissions',
      'Check role assignments'
    ],
    logLevel: 'warn'
  },

  // Business Logic Errors
  INSUFFICIENT_BALANCE: {
    code: 'INSUFFICIENT_BALANCE',
    httpStatus: 422,
    category: 'BUSINESS',
    severity: 'MEDIUM',
    message: 'Insufficient balance for the requested operation',
    userMessage: 'Insufficient funds to complete this transaction.',
    retryable: false,
    suggestedActions: [
      'Check account balance',
      'Add funds to account',
      'Reduce transaction amount'
    ],
    logLevel: 'info'
  },

  PAYMENT_LIMIT_EXCEEDED: {
    code: 'PAYMENT_LIMIT_EXCEEDED',
    httpStatus: 422,
    category: 'BUSINESS',
    severity: 'MEDIUM',
    message: 'Payment amount exceeds allowed limits',
    userMessage: 'Transaction amount exceeds your daily/monthly limit.',
    retryable: false,
    suggestedActions: [
      'Check payment limits',
      'Split into smaller transactions',
      'Request limit increase'
    ],
    logLevel: 'info'
  },

  DUPLICATE_TRANSACTION: {
    code: 'DUPLICATE_TRANSACTION',
    httpStatus: 409,
    category: 'BUSINESS',
    severity: 'LOW',
    message: 'Transaction with same details already exists',
    userMessage: 'This transaction appears to be a duplicate.',
    retryable: false,
    suggestedActions: [
      'Check transaction history',
      'Use different reference number',
      'Verify transaction details'
    ],
    logLevel: 'info'
  },

  // Integration Errors
  BANK_API_ERROR: {
    code: 'BANK_API_ERROR',
    httpStatus: 502,
    category: 'INTEGRATION',
    severity: 'HIGH',
    message: 'Bank API returned an error response',
    userMessage: 'Banking service is temporarily unavailable. Please try again later.',
    retryable: true,
    suggestedActions: [
      'Retry after delay',
      'Check bank service status',
      'Contact support if problem persists'
    ],
    logLevel: 'error'
  },

  TALLY_SYNC_FAILED: {
    code: 'TALLY_SYNC_FAILED',
    httpStatus: 502,
    category: 'INTEGRATION',
    severity: 'HIGH',
    message: 'Failed to synchronize with Tally ERP',
    userMessage: 'ERP synchronization failed. Data will be synced automatically later.',
    retryable: true,
    suggestedActions: [
      'Check Tally connectivity',
      'Verify Tally service status',
      'Retry synchronization'
    ],
    logLevel: 'error'
  },

  WEBHOOK_VERIFICATION_FAILED: {
    code: 'WEBHOOK_VERIFICATION_FAILED',
    httpStatus: 401,
    category: 'SECURITY',
    severity: 'HIGH',
    message: 'Webhook signature verification failed',
    userMessage: 'Security verification failed. Please contact support.',
    retryable: false,
    suggestedActions: [
      'Check webhook signature',
      'Verify webhook secret',
      'Check timestamp validity'
    ],
    logLevel: 'error'
  },

  // System Errors
  DATABASE_CONNECTION_ERROR: {
    code: 'DATABASE_CONNECTION_ERROR',
    httpStatus: 503,
    category: 'SYSTEM',
    severity: 'CRITICAL',
    message: 'Database connection failed',
    userMessage: 'Service is temporarily unavailable. Please try again later.',
    retryable: true,
    suggestedActions: [
      'Check database connectivity',
      'Verify connection pool',
      'Scale database resources'
    ],
    logLevel: 'error'
  },

  RATE_LIMIT_EXCEEDED: {
    code: 'RATE_LIMIT_EXCEEDED',
    httpStatus: 429,
    category: 'SYSTEM',
    severity: 'MEDIUM',
    message: 'Rate limit exceeded for this endpoint',
    userMessage: 'Too many requests. Please wait before trying again.',
    retryable: true,
    suggestedActions: [
      'Wait before retrying',
      'Implement exponential backoff',
      'Optimize request frequency'
    ],
    logLevel: 'warn'
  },

  INTERNAL_SERVER_ERROR: {
    code: 'INTERNAL_SERVER_ERROR',
    httpStatus: 500,
    category: 'SYSTEM',
    severity: 'CRITICAL',
    message: 'An unexpected error occurred',
    userMessage: 'Something went wrong. Our team has been notified.',
    retryable: true,
    suggestedActions: [
      'Check system logs',
      'Monitor system health',
      'Contact development team'
    ],
    logLevel: 'error'
  }
};

/**
 * Error response interface for API responses
 */
export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
    retryable: boolean;
    retryAfter?: number; // seconds
    correlationId?: string;
    timestamp: string;
    suggestedActions?: string[];
  };
}

/**
 * Enhanced error class with template support
 */
export class APEntError extends Error {
  public readonly code: string;
  public readonly httpStatus: number;
  public readonly category: string;
  public readonly severity: string;
  public readonly userMessage: string;
  public readonly retryable: boolean;
  public readonly suggestedActions: string[];
  public readonly logLevel: string;
  public readonly details?: any;
  public readonly correlationId: string;

  constructor(templateCode: string, details?: any, correlationId?: string) {
    const template = ERROR_TEMPLATES[templateCode];
    
    if (!template) {
      throw new Error(`Error template not found: ${templateCode}`);
    }

    super(template.message);
    
    this.code = template.code;
    this.httpStatus = template.httpStatus;
    this.category = template.category;
    this.severity = template.severity;
    this.userMessage = template.userMessage;
    this.retryable = template.retryable;
    this.suggestedActions = template.suggestedActions;
    this.logLevel = template.logLevel;
    this.details = details;
    this.correlationId = correlationId || this.generateCorrelationId();

    // Maintain proper stack trace
    Error.captureStackTrace(this, APEntError);
  }

  /**
   * Convert error to API response format
   */
  toResponse(): ErrorResponse {
    return {
      success: false,
      error: {
        code: this.code,
        message: this.userMessage,
        details: this.details,
        retryable: this.retryable,
        correlationId: this.correlationId,
        timestamp: new Date().toISOString(),
        suggestedActions: this.suggestedActions
      }
    };
  }

  /**
   * Generate correlation ID for error tracking
   */
  private generateCorrelationId(): string {
    return `ERR_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * Error handler middleware for Express applications
 */
export function errorHandlerMiddleware(
  err: any,
  req: any,
  res: any,
  next: any
) {
  let error: APEntError;

  // Convert known errors to APEntError
  if (err instanceof APEntError) {
    error = err;
  } else if (err.name === 'ValidationError') {
    error = new APEntError('INVALID_REQUEST_FORMAT', err.details);
  } else if (err.name === 'UnauthorizedError') {
    error = new APEntError('AUTHENTICATION_FAILED');
  } else if (err.code === 'ECONNREFUSED') {
    error = new APEntError('DATABASE_CONNECTION_ERROR', err.details);
  } else {
    // Unknown error - use generic internal server error
    error = new APEntError('INTERNAL_SERVER_ERROR', {
      originalError: err.message,
      stack: err.stack
    });
  }

  // Log error based on severity
  const logger = getLogger(); // Assume logger is available
  const logData = {
    correlationId: error.correlationId,
    code: error.code,
    message: error.message,
    details: error.details,
    url: req.url,
    method: req.method,
    userAgent: req.headers['user-agent'],
    ip: req.ip
  };

  switch (error.logLevel) {
    case 'error':
      logger.error('API Error', logData);
      break;
    case 'warn':
      logger.warn('API Warning', logData);
      break;
    case 'info':
      logger.info('API Info', logData);
      break;
    default:
      logger.debug('API Debug', logData);
  }

  // Send error response
  const response = error.toResponse();
  
  // Add retry-after header for retryable errors
  if (error.retryable && error.httpStatus === 429) {
    res.set('Retry-After', '60'); // 60 seconds
    response.error.retryAfter = 60;
  }

  res.status(error.httpStatus).json(response);
}

/**
 * Error recovery strategies
 */
export class ErrorRecoveryStrategy {
  /**
   * Implement exponential backoff for retryable errors
   */
  static async withExponentialBackoff<T>(
    operation: () => Promise<T>,
    maxRetries: number = 3,
    baseDelay: number = 1000
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error: any) {
        lastError = error;

        // Don't retry if error is not retryable
        if (error instanceof APEntError && !error.retryable) {
          throw error;
        }

        // Don't retry on last attempt
        if (attempt === maxRetries) {
          break;
        }

        // Calculate delay with exponential backoff
        const delay = baseDelay * Math.pow(2, attempt);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError!;
  }

  /**
   * Circuit breaker pattern for external service calls
   */
  static createCircuitBreaker<T>(
    operation: () => Promise<T>,
    options: {
      failureThreshold: number;
      resetTimeout: number;
      monitoringPeriod: number;
    }
  ) {
    let failures = 0;
    let lastFailureTime = 0;
    let state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';

    return async (): Promise<T> => {
      const now = Date.now();

      // Reset circuit breaker if monitoring period has passed
      if (now - lastFailureTime > options.monitoringPeriod) {
        failures = 0;
        state = 'CLOSED';
      }

      // If circuit is open, check if we should try again
      if (state === 'OPEN') {
        if (now - lastFailureTime < options.resetTimeout) {
          throw new APEntError('INTERNAL_SERVER_ERROR', {
            circuitBreakerState: 'OPEN',
            message: 'Circuit breaker is open'
          });
        } else {
          state = 'HALF_OPEN';
        }
      }

      try {
        const result = await operation();
        
        // Success - reset failure count
        if (state === 'HALF_OPEN') {
          failures = 0;
          state = 'CLOSED';
        }
        
        return result;
      } catch (error) {
        failures++;
        lastFailureTime = now;

        // Open circuit if threshold exceeded
        if (failures >= options.failureThreshold) {
          state = 'OPEN';
        }

        throw error;
      }
    };
  }
}

/**
 * Utility function to get logger (placeholder)
 */
function getLogger() {
  return {
    error: (message: string, data?: any) => console.error(message, data),
    warn: (message: string, data?: any) => console.warn(message, data),
    info: (message: string, data?: any) => console.info(message, data),
    debug: (message: string, data?: any) => console.debug(message, data)
  };
}

/**
 * Payment-specific error templates
 */
export const PAYMENT_ERROR_TEMPLATES: Record<string, ErrorTemplate> = {
  PAYMENT_PROCESSING_FAILED: {
    code: 'PAYMENT_PROCESSING_FAILED',
    httpStatus: 502,
    category: 'INTEGRATION',
    severity: 'HIGH',
    message: 'Payment processing failed at bank level',
    userMessage: 'Payment could not be processed. Please try again or contact support.',
    retryable: true,
    suggestedActions: [
      'Verify account details',
      'Check available balance',
      'Retry after some time',
      'Contact bank if issue persists'
    ],
    logLevel: 'error'
  },

  INVALID_BENEFICIARY: {
    code: 'INVALID_BENEFICIARY',
    httpStatus: 422,
    category: 'BUSINESS',
    severity: 'MEDIUM',
    message: 'Beneficiary account details are invalid',
    userMessage: 'Invalid beneficiary account details. Please verify and try again.',
    retryable: false,
    suggestedActions: [
      'Verify account number',
      'Check IFSC code',
      'Confirm account holder name',
      'Contact beneficiary to verify details'
    ],
    logLevel: 'warn'
  },

  PAYMENT_TIMEOUT: {
    code: 'PAYMENT_TIMEOUT',
    httpStatus: 504,
    category: 'SYSTEM',
    severity: 'HIGH',
    message: 'Payment request timed out',
    userMessage: 'Payment request is taking longer than expected. Please check status later.',
    retryable: true,
    suggestedActions: [
      'Check payment status',
      'Wait for confirmation',
      'Contact support if no update',
      'Do not retry immediately'
    ],
    logLevel: 'error'
  }
};

// Merge payment error templates with main templates
Object.assign(ERROR_TEMPLATES, PAYMENT_ERROR_TEMPLATES);
