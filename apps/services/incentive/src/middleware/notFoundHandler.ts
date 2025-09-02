import { Request, Response } from 'express';
import { logger } from '@apent/common';

const incentiveLogger = logger.child({ service: 'incentive' });

export const notFoundHandler = (req: Request, res: Response) => {
  incentiveLogger.warn('Route not found', {
    method: req.method,
    url: req.url,
    userAgent: req.get('User-Agent')
  });

  res.status(404).json({
    success: false,
    error: {
      message: `Route ${req.method} ${req.url} not found`,
      code: 404,
      timestamp: new Date().toISOString(),
      path: req.url
    }
  });
};
