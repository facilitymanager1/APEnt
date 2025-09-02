import express from 'express';
import cors from 'cors';
import { logger } from '@apent/common';

export async function setupMiddleware(app: express.Application): Promise<void> {
  // CORS
  app.use(cors({
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
    credentials: true
  }));

  // JSON parsing
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Request logging
  app.use((req, res, next) => {
    const requestId = req.headers['x-request-id'] || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    req.headers['x-request-id'] = requestId;
    res.setHeader('x-request-id', requestId);
    
    logger.info('Incoming request', {
      method: req.method,
      url: req.url,
      requestId,
      userAgent: req.headers['user-agent']
    });
    
    next();
  });

  // Health check endpoint
  app.get('/health', (req, res) => {
    res.json({
      status: 'healthy',
      service: 'reports-service',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0'
    });
  });

  logger.info('Middleware setup completed');
}
