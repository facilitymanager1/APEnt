import { TallySyncDaemon } from './services/TallySyncDaemon';
import { TallySyncAPI } from './api';
import { TallyConfig } from './types';

// Temporary logger implementation until @apent/common is available
const logger = {
  info: (message: string, meta?: any) => console.log(`[INFO] ${message}`, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[DEBUG] ${message}`, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[WARN] ${message}`, meta || ''),
  error: (message: string, meta?: any) => console.error(`[ERROR] ${message}`, meta || '')
};

// Load configuration from environment variables
const config: TallyConfig = {
  // Tally Server Configuration
  tallyHost: process.env.TALLY_HOST || 'localhost',
  tallyPort: parseInt(process.env.TALLY_PORT || '9000'),
  tallyCompany: process.env.TALLY_COMPANY || 'APEnt Technologies Pvt Ltd',
  
  // HTTP/XML Configuration
  xmlGatewayUrl: process.env.TALLY_XML_GATEWAY_URL || 'http://localhost:9000',
  xmlTimeout: parseInt(process.env.TALLY_XML_TIMEOUT || '30000'),
  xmlRetryAttempts: parseInt(process.env.TALLY_XML_RETRY_ATTEMPTS || '3'),
  
  // ODBC Configuration
  odbcConnectionString: process.env.TALLY_ODBC_CONNECTION || 
    'Driver={Tally ODBC Driver};Server=localhost;Port=9000;Company=APEnt Technologies Pvt Ltd',
  odbcTimeout: parseInt(process.env.TALLY_ODBC_TIMEOUT || '60000'),
  odbcPoolSize: parseInt(process.env.TALLY_ODBC_POOL_SIZE || '5'),
  
  // Sync Configuration
  syncInterval: process.env.TALLY_SYNC_INTERVAL || '*/5 * * * *', // Every 5 minutes
  batchSize: parseInt(process.env.TALLY_BATCH_SIZE || '100'),
  maxRetries: parseInt(process.env.TALLY_MAX_RETRIES || '3'),
  retryDelay: parseInt(process.env.TALLY_RETRY_DELAY || '1000'),
  
  // Reconciliation Configuration
  reconciliationEnabled: process.env.TALLY_RECONCILIATION_ENABLED === 'true',
  reconciliationSchedule: process.env.TALLY_RECONCILIATION_SCHEDULE || '0 2 * * *', // Daily at 2 AM
  reconciliationThreshold: parseFloat(process.env.TALLY_RECONCILIATION_THRESHOLD || '0.95'),
  toleranceAmount: parseFloat(process.env.TALLY_TOLERANCE_AMOUNT || '0.01'),
  
  // Logging Configuration
  logLevel: (process.env.TALLY_LOG_LEVEL as 'debug' | 'info' | 'warn' | 'error') || 'info',
  enableDetailedLogging: process.env.TALLY_DETAILED_LOGGING === 'true'
};

// Initialize services
const daemon = new TallySyncDaemon(config);
const api = new TallySyncAPI(daemon);

// Configuration
const API_PORT = parseInt(process.env.TALLY_API_PORT || '3001');

// Enhanced API Server (if available)
let TallySyncAPIServer: any;
try {
  TallySyncAPIServer = require('./services/TallySyncAPIServer').TallySyncAPIServer;
} catch (error) {
  logger.warn('Enhanced API Server not available, using daemon mode only');
}

// Graceful shutdown handling
process.on('SIGINT', async () => {
  logger.info('Received SIGINT signal. Gracefully shutting down...');
  await daemon.stop();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('Received SIGTERM signal. Gracefully shutting down...');
  await daemon.stop();
  process.exit(0);
});

// Unhandled exception handling
process.on('uncaughtException', async (error) => {
  logger.error('Uncaught exception occurred', { error: error.message, stack: error.stack });
  await daemon.stop();
  process.exit(1);
});

process.on('unhandledRejection', async (reason, promise) => {
  logger.error('Unhandled promise rejection', { reason, promise });
  await daemon.stop();
  process.exit(1);
});

// Main function to start the service
async function main(): Promise<void> {
  try {
    const runMode = process.env.TALLY_RUN_MODE || 'daemon';
    
    logger.info('Tally Sync Service starting...', {
      nodeVersion: process.version,
      platform: process.platform,
      pid: process.pid,
      runMode: runMode,
      config: {
        tallyHost: config.tallyHost,
        tallyPort: config.tallyPort,
        tallyCompany: config.tallyCompany,
        syncInterval: config.syncInterval,
        reconciliationEnabled: config.reconciliationEnabled,
        batchSize: config.batchSize,
        apiPort: API_PORT
      }
    });

    // Validate configuration
    validateConfig(config);

    if (runMode === 'enhanced' && TallySyncAPIServer) {
      // Start the enhanced Tally sync server
      logger.info('Starting Enhanced Tally Sync API Server...');
      
      try {
        const enhancedServer = new TallySyncAPIServer();
        await enhancedServer.start();
        
        logger.info('Enhanced Tally Sync API Server started successfully', {
          mode: 'ENHANCED',
          apiUrl: `http://localhost:${API_PORT}`,
          features: [
            'Sales Invoice Import (JSON/XML)',
            'Bulk Import Operations', 
            'Ledger Balance Reconciliation',
            'Real-time Sync Monitoring',
            'Advanced Error Handling'
          ]
        });
      } catch (importError) {
        logger.warn('Enhanced Tally Sync server failed to start, falling back to daemon mode', {
          error: importError instanceof Error ? importError.message : String(importError)
        });
        await startDaemonMode();
      }
    } else {
      await startDaemonMode();
    }

  } catch (error) {
    logger.error('Failed to start Tally Sync Service', {
      error: error instanceof Error ? error.message : String(error)
    });
    process.exit(1);
  }
}

/**
 * Start the traditional daemon mode with background sync
 */
async function startDaemonMode(): Promise<void> {
  logger.info('Starting Traditional Tally Sync Daemon...');
  
  // Start the daemon
  await daemon.start();

  // Start the API server
  await api.start(API_PORT);

  logger.info('Tally Sync Service started successfully', {
    mode: 'DAEMON',
    daemonStatus: 'RUNNING',
    apiUrl: `http://localhost:${API_PORT}`,
    healthEndpoint: `http://localhost:${API_PORT}/api/daemon/health`,
    statusEndpoint: `http://localhost:${API_PORT}/api/daemon/status`,
    features: [
      'Background Sync Daemon',
      'Scheduled Reconciliation',
      'Health Monitoring',
      'Traditional API Endpoints'
    ]
  });
}

/**
 * Validate configuration parameters
 */
function validateConfig(config: TallyConfig): void {
  const errors: string[] = [];

  // Required string fields
  if (!config.tallyHost) errors.push('TALLY_HOST is required');
  if (!config.tallyCompany) errors.push('TALLY_COMPANY is required');
  if (!config.xmlGatewayUrl) errors.push('TALLY_XML_GATEWAY_URL is required');
  if (!config.odbcConnectionString) errors.push('TALLY_ODBC_CONNECTION is required');

  // Numeric validations
  if (config.tallyPort <= 0 || config.tallyPort > 65535) {
    errors.push('TALLY_PORT must be between 1 and 65535');
  }
  
  if (config.batchSize <= 0) {
    errors.push('TALLY_BATCH_SIZE must be greater than 0');
  }
  
  if (config.maxRetries < 0) {
    errors.push('TALLY_MAX_RETRIES must be non-negative');
  }
  
  if (config.retryDelay < 0) {
    errors.push('TALLY_RETRY_DELAY must be non-negative');
  }

  if (config.reconciliationThreshold < 0 || config.reconciliationThreshold > 1) {
    errors.push('TALLY_RECONCILIATION_THRESHOLD must be between 0 and 1');
  }

  if (config.toleranceAmount < 0) {
    errors.push('TALLY_TOLERANCE_AMOUNT must be non-negative');
  }

  // Timeout validations
  if (config.xmlTimeout < 1000) {
    errors.push('TALLY_XML_TIMEOUT must be at least 1000ms');
  }
  
  if (config.odbcTimeout < 1000) {
    errors.push('TALLY_ODBC_TIMEOUT must be at least 1000ms');
  }

  // Log level validation
  const validLogLevels = ['debug', 'info', 'warn', 'error'];
  if (!validLogLevels.includes(config.logLevel)) {
    errors.push(`TALLY_LOG_LEVEL must be one of: ${validLogLevels.join(', ')}`);
  }

  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
  }
}

// Start the service if this file is run directly
if (require.main === module) {
  main().catch((error) => {
    logger.error('Fatal error in main function', { error });
    process.exit(1);
  });
}

export { daemon, api, config };
