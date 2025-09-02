import winston from 'winston';
import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';

// Enhanced log format with correlation IDs and structured data
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss.SSS'
  }),
  winston.format.errors({ stack: true }),
  winston.format.printf((info) => {
    const correlationId = getCorrelationId();
    // Only spread info, do not reassign duplicate fields
    const logObj = {
      '@timestamp': info.timestamp,
      service: info.service || 'apent',
      correlationId,
      ...info
    };
    return JSON.stringify(logObj);
  })
);

// Async local storage for correlation IDs
const correlationStorage = new AsyncLocalStorage<{ correlationId: string; userId?: string; sessionId?: string }>();

// Create base logger instance
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  defaultMeta: { service: 'apent', environment: process.env.NODE_ENV || 'development' },
  transports: [
    // Error logs
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
      maxsize: 50 * 1024 * 1024, // 50MB
      maxFiles: 5,
      tailable: true
    }),
    // Combined logs
    new winston.transports.File({
      filename: 'logs/combined.log',
      maxsize: 100 * 1024 * 1024, // 100MB
      maxFiles: 10,
      tailable: true
    }),
    // Audit logs (separate for compliance)
    new winston.transports.File({
      filename: 'logs/audit.log',
      level: 'info',
      maxsize: 50 * 1024 * 1024,
      maxFiles: 20,
      tailable: true,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json(),
        winston.format.printf((info) => {
          // Always return a string; only log audit entries, else empty JSON
          if (info.audit) {
            return JSON.stringify({
              '@timestamp': info.timestamp,
              correlationId: getCorrelationId(),
              audit: true,
              ...info
            });
          }
          // Return empty JSON string for non-audit logs (will be ignored by log processors)
          return '{}';
        })
      )
    })
  ],
  // Handle uncaught exceptions and rejections
  exceptionHandlers: [
    new winston.transports.File({ filename: 'logs/exceptions.log' })
  ],
  rejectionHandlers: [
    new winston.transports.File({ filename: 'logs/rejections.log' })
  ]
});

// Add console transport for development and structured JSON for production
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.printf((info) => {
        const correlationId = getCorrelationId();
        return `${info.timestamp} [${info.level}] [${correlationId?.substring(0, 8) || 'no-correlation'}] ${info.service}: ${info.message} ${
          Object.keys(info).length > 6 ? JSON.stringify(info, null, 2) : ''
        }`;
      })
    )
  }));
} else {
  // Production console output (structured JSON for log aggregation)
  logger.add(new winston.transports.Console({
    format: logFormat
  }));
}

/**
 * Get correlation ID from async local storage
 */
export const getCorrelationId = (): string | undefined => {
  const store = correlationStorage.getStore();
  return store?.correlationId;
};

/**
 * Get user context from async local storage
 */
export const getUserContext = (): { userId?: string; sessionId?: string } => {
  const store = correlationStorage.getStore();
  return {
    userId: store?.userId,
    sessionId: store?.sessionId
  };
};

/**
 * Set correlation context
 */
export const setCorrelationContext = <T>(
  correlationId: string,
  userId?: string,
  sessionId?: string,
  callback?: () => T
): T => {
  const context = { correlationId, userId, sessionId };
  if (callback) {
    return correlationStorage.run(context, callback);
  }
  return correlationStorage.run(context, () => {}) as T;
};

/**
 * Create service-specific logger with enhanced context
 */
export const createServiceLogger = (serviceName: string): winston.Logger => {
  return logger.child({
    service: serviceName,
    version: process.env.SERVICE_VERSION || '1.0.0',
    hostname: process.env.HOSTNAME || 'localhost'
  });
};

/**
 * Enhanced request logging middleware with correlation IDs and metrics
 */
export const logRequest = (req: any, res: any, next: any): void => {
  const start = process.hrtime.bigint();
  const correlationId = req.headers['x-correlation-id'] || randomUUID();
  const userId = req.user?.id;
  const sessionId = req.session?.id;

  // Set correlation context for this request
  correlationStorage.run({ correlationId, userId, sessionId }, () => {
    // Add correlation ID to response headers
    res.setHeader('x-correlation-id', correlationId);

    // Enhanced request logging
    logger.info('HTTP Request Started', {
      method: req.method,
      url: req.url,
      userAgent: req.get('User-Agent'),
      ip: req.ip,
      userId,
      sessionId,
      correlationId,
      requestSize: req.get('Content-Length') ? parseInt(req.get('Content-Length')) : 0
    });

    res.on('finish', () => {
      const end = process.hrtime.bigint();
      const duration = Number(end - start) / 1000000; // Convert to milliseconds

      const logLevel = res.statusCode >= 500 ? 'error' : 
                      res.statusCode >= 400 ? 'warn' : 'info';

      logger[logLevel]('HTTP Request Completed', {
        method: req.method,
        url: req.url,
        status: res.statusCode,
        duration: Math.round(duration * 100) / 100, // Round to 2 decimal places
        responseSize: res.get('Content-Length') ? parseInt(res.get('Content-Length')) : 0,
        userAgent: req.get('User-Agent'),
        ip: req.ip,
        userId,
        sessionId,
        correlationId
      });
    });

  });
};

/**
 * Business audit logging function
 */
export const auditLog = (action: string, details: any, userId?: string): void => {
  const correlationId = getCorrelationId();
  const userContext = getUserContext();
  
  logger.info('Business Audit Event', {
    audit: true,
    action,
    details,
    userId: userId || userContext.userId,
    sessionId: userContext.sessionId,
    correlationId,
    timestamp: new Date().toISOString()
  });
};

/**
 * Security audit logging function
 */
export const securityAuditLog = (event: string, severity: 'low' | 'medium' | 'high' | 'critical', details: any): void => {
  const correlationId = getCorrelationId();
  const userContext = getUserContext();
  
  logger.warn('Security Audit Event', {
    audit: true,
    security: true,
    event,
    severity,
    details,
    userId: userContext.userId,
    sessionId: userContext.sessionId,
    correlationId,
    timestamp: new Date().toISOString()
  });
};

/**
 * Performance monitoring function
 */
export const performanceLog = (operation: string, duration: number, metadata?: any): void => {
  const correlationId = getCorrelationId();
  
  logger.info('Performance Metric', {
    performance: true,
    operation,
    duration,
    metadata,
    correlationId,
    timestamp: new Date().toISOString()
  });
};

/**
 * Error logging with context
 */
export const errorLog = (error: Error, context?: any): void => {
  const correlationId = getCorrelationId();
  const userContext = getUserContext();
  
  logger.error('Application Error', {
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack
    },
    context,
    userId: userContext.userId,
    sessionId: userContext.sessionId,
    correlationId,
    timestamp: new Date().toISOString()
  });
};

/**
 * Structured business event logging
 */
export const businessEventLog = (eventType: string, eventData: any): void => {
  const correlationId = getCorrelationId();
  const userContext = getUserContext();
  
  logger.info('Business Event', {
    eventType,
    eventData,
    userId: userContext.userId,
    sessionId: userContext.sessionId,
    correlationId,
    timestamp: new Date().toISOString()
  });
};

/**
 * GST/TDS compliance logging
 */
export const complianceLog = (complianceType: 'GST' | 'TDS' | 'AUDIT', operation: string, details: any, status: 'success' | 'failure'): void => {
  const correlationId = getCorrelationId();
  const userContext = getUserContext();
  
  logger.info('Compliance Event', {
    audit: true,
    compliance: true,
    complianceType,
    operation,
    details,
    status,
    userId: userContext.userId,
    sessionId: userContext.sessionId,
    correlationId,
    timestamp: new Date().toISOString()
  });
};

/**
 * Tally integration logging
 */
export const tallyIntegrationLog = (operation: string, status: 'success' | 'failure' | 'in_progress', details: any): void => {
  const correlationId = getCorrelationId();
  
  logger.info('Tally Integration Event', {
    integration: true,
    system: 'tally',
    operation,
    status,
    details,
    correlationId,
    timestamp: new Date().toISOString()
  });
};

/**
 * Payment gateway logging
 */
export const paymentLog = (gateway: string, operation: string, transactionId: string, status: string, amount?: number): void => {
  const correlationId = getCorrelationId();
  const userContext = getUserContext();
  
  logger.info('Payment Event', {
    audit: true,
    payment: true,
    gateway,
    operation,
    transactionId,
    status,
    amount,
    userId: userContext.userId,
    sessionId: userContext.sessionId,
    correlationId,
    timestamp: new Date().toISOString()
  });
};
