import express from 'express';
import { logger } from '@apent/common';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFoundHandler';

// Import routes
import { schemeRoutes } from './routes/schemes';
import { triggerRoutes } from './routes/triggers';
import { riskRoutes } from './routes/risk';
import { approvalRoutes } from './routes/approvals';
import { payoutRoutes } from './routes/payouts';
import { clawbackRoutes } from './routes/clawbacks';
import { reportRoutes } from './routes/reports';
import { healthRoutes } from './routes/health';

const app = express();
const PORT = process.env.INCENTIVE_PORT || 3004;

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// CORS
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

// Health check (no auth required)
app.use('/health', healthRoutes);

// TODO: Add authentication middleware when auth service is integrated
// app.use(authenticateToken);

// API Routes
app.use('/api/incentive/schemes', schemeRoutes);
app.use('/api/incentive/triggers', triggerRoutes);
app.use('/api/incentive/risk', riskRoutes);
app.use('/api/incentive/approvals', approvalRoutes);
app.use('/api/incentive/payouts', payoutRoutes);
app.use('/api/incentive/clawbacks', clawbackRoutes);
app.use('/api/incentive/reports', reportRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

const incentiveLogger = logger.child({ service: 'incentive' });

app.listen(PORT, () => {
  incentiveLogger.info(`Incentive Engine service running on port ${PORT}`);
});

export default app;
