import { Request, Response, NextFunction } from 'express';
import { createServiceLogger } from '@apent/common';

const logger = createServiceLogger('inventory');

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
  };
}

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Log the error
  logger.error('Error occurred', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    body: req.body,
    params: req.params,
    query: req.query
  });

  // Default error response
  let statusCode = 500;
  let errorCode = 'INTERNAL_ERROR';
  let message = 'An internal error occurred';
  let details: any = undefined;

  // Handle specific error types
  if (err.name === 'ValidationError') {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = err.details || err.message;
  } else if (err.name === 'UnauthorizedError') {
    statusCode = 401;
    errorCode = 'UNAUTHORIZED';
    message = 'Authentication required';
  } else if (err.name === 'ForbiddenError') {
    statusCode = 403;
    errorCode = 'FORBIDDEN';
    message = 'Insufficient permissions';
  } else if (err.name === 'NotFoundError') {
    statusCode = 404;
    errorCode = 'NOT_FOUND';
    message = err.message || 'Resource not found';
  } else if (err.name === 'ConflictError') {
    statusCode = 409;
    errorCode = 'CONFLICT';
    message = err.message || 'Resource conflict';
  } else if (err.name === 'BusinessLogicError') {
    statusCode = 422;
    errorCode = 'BUSINESS_LOGIC_ERROR';
    message = err.message || 'Business rule violation';
    details = err.details;
  } else if (err.code === 'INVENTORY_INSUFFICIENT_STOCK') {
    statusCode = 422;
    errorCode = 'INSUFFICIENT_STOCK';
    message = err.message || 'Insufficient stock available';
    details = err.details;
  } else if (err.code === 'INVENTORY_BATCH_EXPIRED') {
    statusCode = 422;
    errorCode = 'BATCH_EXPIRED';
    message = err.message || 'Batch has expired';
    details = err.details;
  } else if (err.code === 'INVENTORY_NEGATIVE_STOCK') {
    statusCode = 422;
    errorCode = 'NEGATIVE_STOCK_NOT_ALLOWED';
    message = err.message || 'Negative stock not allowed';
    details = err.details;
  } else if (err.statusCode) {
    statusCode = err.statusCode;
    errorCode = err.code || errorCode;
    message = err.message || message;
    details = err.details;
  }

  const response: ErrorResponse = {
    success: false,
    error: {
      code: errorCode,
      message,
      ...(details && { details })
    }
  };

  res.status(statusCode).json(response);
};

// Custom error classes for inventory operations
export class InsufficientStockError extends Error {
  code = 'INVENTORY_INSUFFICIENT_STOCK';
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'InsufficientStockError';
  }
}

export class BatchExpiredError extends Error {
  code = 'INVENTORY_BATCH_EXPIRED';
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'BatchExpiredError';
  }
}

export class NegativeStockError extends Error {
  code = 'INVENTORY_NEGATIVE_STOCK';
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'NegativeStockError';
  }
}

export class InventoryValidationError extends Error {
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class InventoryNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class InventoryConflictError extends Error {
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class BusinessLogicError extends Error {
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'BusinessLogicError';
  }
}
