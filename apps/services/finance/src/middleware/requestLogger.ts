import { Request, Response, NextFunction } from 'express';
import { createServiceLogger } from '@apent/common';

const logger = createServiceLogger('finance-request-logger');

export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
  const startTime = Date.now();
  const { method, url, body, query, params } = req;
  const userAgent = req.get('User-Agent');
  const ip = req.ip || req.connection.remoteAddress;

  // Log request
  logger.info('Finance API Request', {
    method,
    url,
    query,
    params,
    userAgent,
    ip,
    timestamp: new Date().toISOString(),
    // Only log body for non-sensitive endpoints
    body: shouldLogBody(url) ? body : '[REDACTED]'
  });

  // Capture response
  const originalSend = res.send;
  res.send = function(body: any) {
    const duration = Date.now() - startTime;
    
    logger.info('Finance API Response', {
      method,
      url,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      timestamp: new Date().toISOString(),
      // Only log response body for successful requests and non-sensitive data
      responseBody: shouldLogResponseBody(url, res.statusCode) ? 
        (typeof body === 'string' ? body.substring(0, 1000) : '[LARGE_RESPONSE]') : 
        '[REDACTED]'
    });

    return originalSend.call(this, body);
  };

  next();
};

// Helper function to determine if request body should be logged
const shouldLogBody = (url: string): boolean => {
  const sensitiveEndpoints = [
    '/api/v1/bank',
    '/api/v1/payments',
    '/login',
    '/auth'
  ];
  
  return !sensitiveEndpoints.some(endpoint => url.includes(endpoint));
};

// Helper function to determine if response body should be logged
const shouldLogResponseBody = (url: string, statusCode: number): boolean => {
  // Don't log response body for sensitive endpoints or error responses
  const sensitiveEndpoints = [
    '/api/v1/bank',
    '/api/v1/payments'
  ];
  
  if (sensitiveEndpoints.some(endpoint => url.includes(endpoint))) {
    return false;
  }
  
  // Log successful responses and client errors (for debugging)
  return statusCode >= 200 && statusCode < 500;
};
