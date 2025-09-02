import { Request, Response, NextFunction } from 'express';
import { createServiceLogger } from '@apent/common';

const logger = createServiceLogger('crm-request-logger');

export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
  const startTime = Date.now();
  
  // Log request details
  logger.info('CRM API Request', {
    method: req.method,
    url: req.url,
    userAgent: req.get('User-Agent'),
    ip: req.ip,
    body: req.method !== 'GET' ? req.body : {},
    params: req.params,
    query: req.query,
    timestamp: new Date().toISOString()
  });

  // Override res.json to log response details
  const originalJson = res.json;
  res.json = function(body: any) {
    const duration = Date.now() - startTime;
    
    logger.info('CRM API Response', {
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      responseBody: typeof body === 'string' && body.length > 1000 ? '[LARGE_RESPONSE]' : body,
      timestamp: new Date().toISOString()
    });

    // Call the original json method
    return originalJson.call(this, body);
  };

  next();
};
