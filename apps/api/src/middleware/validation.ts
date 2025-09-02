import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { logger } from '@apent/common';

// Dashboard request validation schemas
const dashboardQuerySchema = Joi.object({
  timeframe: Joi.string().valid('1h', '24h', '7d', '30d', '90d').optional(),
  includeAlerts: Joi.string().valid('true', 'false').optional(),
  includeHealth: Joi.string().valid('true', 'false').optional()
});

const kpiTrendsSchema = Joi.object({
  kpi: Joi.string().required().messages({
    'any.required': 'KPI parameter is required',
    'string.empty': 'KPI parameter cannot be empty'
  }),
  timeframe: Joi.string().valid('1h', '24h', '7d', '30d', '90d').optional(),
  granularity: Joi.string().valid('1m', '5m', '15m', '1h', '1d').optional()
});

const serviceKPISchema = Joi.object({
  service: Joi.string().valid('audit', 'crm', 'finance', 'procurement', 'inventory', 'incentive', 'reports', 'tally-sync').required(),
  metrics: Joi.array().items(Joi.string()).min(1).optional(),
  timeframe: Joi.string().valid('1h', '24h', '7d', '30d', '90d').optional(),
  aggregation: Joi.string().valid('avg', 'sum', 'min', 'max').optional()
});

/**
 * Middleware to validate dashboard requests
 */
export const validateDashboardRequest = (req: Request, res: Response, next: NextFunction): void => {
  try {
    // Determine which schema to use based on the route
    let schema: Joi.ObjectSchema;
    const path = req.route?.path || req.path;

    if (path.includes('/trends')) {
      schema = kpiTrendsSchema;
    } else if (path.includes('/service-kpi')) {
      schema = serviceKPISchema;
    } else {
      schema = dashboardQuerySchema;
    }

    // Validate query parameters
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      logger.warn('Dashboard request validation failed', {
        path: req.path,
        query: req.query,
        errors: error.details.map(detail => detail.message)
      });

      res.status(400).json({
        success: false,
        error: 'Invalid request parameters',
        details: error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message
        }))
      });
      return;
    }

    // Replace query with validated/cleaned values
    req.query = value;
    next();

  } catch (error) {
    logger.error('Error in dashboard validation middleware:', error);
    res.status(500).json({
      success: false,
      error: 'Validation error',
      message: 'Internal server error during request validation'
    });
  }
};

/**
 * Middleware to validate KPI access permissions
 */
export const validateKPIPermissions = (req: Request, res: Response, next: NextFunction): void => {
  try {
    const user = (req as any).user;
    
    if (!user || !user.permissions) {
      res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
      return;
    }

    // Check if user has dashboard access
    const hasDashboardAccess = user.permissions.some((permission: string) => 
      permission === 'dashboard:read' || 
      permission === 'admin:*' ||
      permission === '*:*'
    );

    if (!hasDashboardAccess) {
      logger.warn('Unauthorized dashboard access attempt', {
        userId: user.id,
        permissions: user.permissions,
        path: req.path
      });

      res.status(403).json({
        success: false,
        error: 'Insufficient permissions',
        message: 'You do not have permission to access dashboard data'
      });
      return;
    }

    // Check service-specific permissions for detailed endpoints
    const path = req.route?.path || req.path;
    let requiredService: string | null = null;

    if (path.includes('/sales-velocity')) requiredService = 'crm';
    else if (path.includes('/liquidity-position')) requiredService = 'finance';
    else if (path.includes('/campaign-effectiveness')) requiredService = 'crm';
    else if (path.includes('/audit-risk-score')) requiredService = 'audit';
    else if (path.includes('/customer-health')) requiredService = 'crm';

    if (requiredService) {
      const hasServiceAccess = user.permissions.some((permission: string) => 
        permission === `${requiredService}:read` ||
        permission === `${requiredService}:*` ||
        permission === 'dashboard:read' ||
        permission === 'admin:*' ||
        permission === '*:*'
      );

      if (!hasServiceAccess) {
        logger.warn('Unauthorized service-specific dashboard access', {
          userId: user.id,
          service: requiredService,
          path: req.path
        });

        res.status(403).json({
          success: false,
          error: 'Insufficient service permissions',
          message: `You do not have permission to access ${requiredService} data`
        });
        return;
      }
    }

    next();

  } catch (error) {
    logger.error('Error in KPI permissions validation:', error);
    res.status(500).json({
      success: false,
      error: 'Permission validation error'
    });
  }
};

/**
 * Middleware to validate request rate limiting for dashboard APIs
 */
export const validateDashboardRateLimit = (req: Request, res: Response, next: NextFunction): void => {
  // This would integrate with a rate limiting service like Redis
  // For now, we'll implement a simple in-memory rate limiter
  
  const user = (req as any).user;
  const clientKey = user?.id || req.ip;
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute window
  const maxRequests = 100; // Max requests per minute

  // In production, this would use Redis or similar distributed cache
  const requestLog = global.dashboardRequestLog || new Map();
  global.dashboardRequestLog = requestLog;

  const userRequests = requestLog.get(clientKey) || [];
  const recentRequests = userRequests.filter((timestamp: number) => now - timestamp < windowMs);

  if (recentRequests.length >= maxRequests) {
    logger.warn('Dashboard rate limit exceeded', {
      clientKey,
      requestCount: recentRequests.length,
      path: req.path
    });

    res.status(429).json({
      success: false,
      error: 'Rate limit exceeded',
      message: 'Too many dashboard requests. Please try again later.',
      retryAfter: Math.ceil(windowMs / 1000)
    });
    return;
  }

  // Add current request timestamp
  recentRequests.push(now);
  requestLog.set(clientKey, recentRequests);

  // Clean up old entries periodically
  if (Math.random() < 0.01) { // 1% chance to clean up
    for (const [key, timestamps] of requestLog.entries()) {
      const validTimestamps = timestamps.filter((timestamp: number) => now - timestamp < windowMs);
      if (validTimestamps.length === 0) {
        requestLog.delete(key);
      } else {
        requestLog.set(key, validTimestamps);
      }
    }
  }

  next();
};

// Export validation schemas for testing
export {
  dashboardQuerySchema,
  kpiTrendsSchema,
  serviceKPISchema
};
