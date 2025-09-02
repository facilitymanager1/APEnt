import { Request, Response } from 'express';
import { createServiceLogger } from '@apent/common';

const logger = createServiceLogger('finance-404-handler');

export const notFoundHandler = (req: Request, res: Response): void => {
  logger.warn('Finance API endpoint not found', {
    method: req.method,
    url: req.url,
    userAgent: req.get('User-Agent'),
    ip: req.ip || req.connection.remoteAddress
  });

  res.status(404).json({
    success: false,
    error: {
      code: 'ENDPOINT_NOT_FOUND',
      message: `Endpoint ${req.method} ${req.url} not found`,
      timestamp: new Date().toISOString(),
      availableEndpoints: [
        'GET  /health',
        'POST /api/v1/invoices',
        'GET  /api/v1/invoices',
        'PUT  /api/v1/invoices/:id',
        'POST /api/v1/invoices/:id/revise',
        'POST /api/v1/invoices/:id/writeoff',
        'POST /api/v1/payments',
        'GET  /api/v1/payments',
        'POST /api/v1/payments/bulk',
        'POST /api/v1/journals',
        'GET  /api/v1/journals',
        'POST /api/v1/taxes/calculate/gst',
        'POST /api/v1/taxes/calculate/tds',
        'GET  /api/v1/bank/transactions',
        'POST /api/v1/bank/reconcile',
        'GET  /api/v1/schedules',
        'POST /api/v1/schedules/generate'
      ]
    }
  });
};
