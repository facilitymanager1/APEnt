import { Request, Response, NextFunction } from 'express';
import { createServiceLogger } from '@apent/common';

const logger = createServiceLogger('finance-error-handler');

export interface FinanceError extends Error {
  statusCode?: number;
  code?: string;
  details?: any;
}

export const errorHandler = (
  error: FinanceError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Log the error
  logger.error('Finance service error', {
    error: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    body: req.body,
    params: req.params,
    query: req.query
  });

  // Default error response
  let statusCode = error.statusCode || 500;
  let errorCode = error.code || 'INTERNAL_ERROR';
  let message = error.message || 'An unexpected error occurred';

  // Handle specific error types
  if (error.name === 'ValidationError') {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
    message = 'Request validation failed';
  } else if (error.name === 'UnauthorizedError') {
    statusCode = 401;
    errorCode = 'UNAUTHORIZED';
    message = 'Authentication required';
  } else if (error.name === 'ForbiddenError') {
    statusCode = 403;
    errorCode = 'FORBIDDEN';
    message = 'Insufficient permissions';
  } else if (error.name === 'NotFoundError') {
    statusCode = 404;
    errorCode = 'NOT_FOUND';
    message = 'Resource not found';
  } else if (error.name === 'ConflictError') {
    statusCode = 409;
    errorCode = 'CONFLICT';
    message = 'Resource conflict';
  } else if (error.name === 'BusinessLogicError') {
    statusCode = 422;
    errorCode = 'BUSINESS_LOGIC_ERROR';
    message = error.message || 'Business logic validation failed';
  } else if (error.name === 'ExternalServiceError') {
    statusCode = 502;
    errorCode = 'EXTERNAL_SERVICE_ERROR';
    message = 'External service unavailable';
  } else if (error.name === 'TaxCalculationError') {
    statusCode = 422;
    errorCode = 'TAX_CALCULATION_ERROR';
    message = error.message || 'Tax calculation failed';
  } else if (error.name === 'BankIntegrationError') {
    statusCode = 502;
    errorCode = 'BANK_INTEGRATION_ERROR';
    message = error.message || 'Bank integration service error';
  } else if (error.name === 'InvoiceError') {
    statusCode = 422;
    errorCode = 'INVOICE_ERROR';
    message = error.message || 'Invoice processing error';
  } else if (error.name === 'PaymentError') {
    statusCode = 422;
    errorCode = 'PAYMENT_ERROR';
    message = error.message || 'Payment processing error';
  } else if (error.name === 'JournalEntryError') {
    statusCode = 422;
    errorCode = 'JOURNAL_ENTRY_ERROR';
    message = error.message || 'Journal entry error';
  }

  // Send error response
  res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message: message,
      details: error.details || null,
      timestamp: new Date().toISOString(),
      path: req.path
    }
  });
};

// Custom error classes
export class ValidationError extends Error {
  statusCode = 400;
  code = 'VALIDATION_ERROR';
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class BusinessLogicError extends Error {
  statusCode = 422;
  code = 'BUSINESS_LOGIC_ERROR';
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'BusinessLogicError';
  }
}

export class TaxCalculationError extends Error {
  statusCode = 422;
  code = 'TAX_CALCULATION_ERROR';
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'TaxCalculationError';
  }
}

export class BankIntegrationError extends Error {
  statusCode = 502;
  code = 'BANK_INTEGRATION_ERROR';
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'BankIntegrationError';
  }
}

export class InvoiceError extends Error {
  statusCode = 422;
  code = 'INVOICE_ERROR';
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'InvoiceError';
  }
}

export class PaymentError extends Error {
  statusCode = 422;
  code = 'PAYMENT_ERROR';
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'PaymentError';
  }
}

export class JournalEntryError extends Error {
  statusCode = 422;
  code = 'JOURNAL_ENTRY_ERROR';
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'JournalEntryError';
  }
}
