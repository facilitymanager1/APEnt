import app from './main';
import { createServiceLogger } from '@apent/common';
import { bankingService } from './banking';

const logger = createServiceLogger('finance-service');

// Start the server
startServer();

async function startServer(): Promise<void> {
  try {
    // Initialize banking system
    const bankingHealth = await bankingService.healthCheck();
    logger.info('Banking system status', { 
      overall: bankingHealth.overall,
      providers: bankingHealth.providers 
    });

    logger.info('Finance Service startup complete');
    logger.info('Available endpoints:');
    logger.info('  - GET  /health');
    logger.info('  - GET  /api/v1');
    logger.info('  - POST /api/v1/invoices');
    logger.info('  - GET  /api/v1/invoices');
    logger.info('  - PUT  /api/v1/invoices/:id');
    logger.info('  - POST /api/v1/invoices/:id/revise');
    logger.info('  - POST /api/v1/invoices/:id/writeoff');
    logger.info('  - POST /api/v1/payments');
    logger.info('  - GET  /api/v1/payments');
    logger.info('  - GET  /api/v1/payments/schedules');
    logger.info('');
    logger.info('Banking System endpoints:');
    logger.info('  - POST /api/v1/banking/payments');
    logger.info('  - POST /api/v1/banking/virtual-accounts');  
    logger.info('  - POST /api/v1/banking/statements');
    logger.info('  - POST /api/v1/banking/tax-challans');
    logger.info('  - GET  /api/v1/banking/balance/:account');
    logger.info('  - POST /webhooks/banking');
    logger.info('  - GET  /api/v1/banking/health');
    logger.info('  - GET  /api/v1/banking/stats');
    
  } catch (error) {
    logger.error('Failed to start Finance Service', { error });
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});
