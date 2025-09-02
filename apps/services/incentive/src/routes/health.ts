import { Router } from 'express';
import { logger } from '@apent/common';

const router = Router();
const incentiveLogger = logger.child({ service: 'incentive' });

router.get('/', (req, res) => {
  const healthStatus = {
    service: 'incentive-engine',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    environment: process.env.NODE_ENV || 'development'
  };

  incentiveLogger.debug('Health check requested', healthStatus);

  res.json({
    success: true,
    data: healthStatus
  });
});

export { router as healthRoutes };
