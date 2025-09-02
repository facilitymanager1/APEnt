import { Request, Response, NextFunction } from 'express';
import { logger } from '../lib/common';

export interface AppError extends Error {
  statusCode?: number;
  status?: string;
  isOperational?: boolean;
}

export const errorHandler = (
  error: AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // Log error
  logger.error('Error occurred:', {
    error: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    userId: req.header('X-User-Id'),
    userEmail: req.header('X-User-Email')
  });

  // Default error values
  let statusCode = error.statusCode || 500;
  let status = error.status || 'error';
  let message = error.message || 'Something went wrong';

  // Validation errors
  if (error.name === 'ValidationError') {
    statusCode = 400;
    status = 'fail';
    message = error.message;
  }

  // Cast errors (invalid ObjectId, etc.)
  if (error.name === 'CastError') {
    statusCode = 400;
    status = 'fail';
    message = 'Invalid ID format';
  }

  // Duplicate key error
  if ((error as any).code === 11000) {
    statusCode = 400;
    status = 'fail';
    message = 'Duplicate field value';
  }

  // JSON syntax errors
  if (error instanceof SyntaxError && 'body' in error) {
    statusCode = 400;
    status = 'fail';
    message = 'Invalid JSON format';
  }

  // Authentication errors
  if (error.message.includes('Authentication') || error.message.includes('authorization')) {
    statusCode = 401;
    status = 'fail';
    message = error.message;
  }

  // Don't leak error details in production
  if (process.env.NODE_ENV === 'production' && statusCode === 500) {
    message = 'Internal server error';
  }

  res.status(statusCode).json({
    success: false,
    status,
    error: message,
    ...(process.env.NODE_ENV !== 'production' && { stack: error.stack })
  });
};

export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    status: 'fail',
    error: `Route ${req.originalUrl} not found`
  });
};

export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
