/**
 * Unified Banking System
 * Main exports for the multi-provider banking system
 */

// Core service
export { BankingService, bankingService } from './banking.service';

// Router and configuration
export { BankRouter, createBankRouter } from './bank.router';

// Types and interfaces
export * from './bank.types';
export * from './banking.provider';

// Capabilities and configuration
export * from './bank.capabilities';

// Individual provider adapters
export { HDFCAdapter } from './providers/hdfc.adapter';
export { BOBAdapter } from './providers/bob.adapter';

// Webhook handling
export { unifiedWebhookHandler } from './webhooks/unified.webhook';
export type { WebhookPayload, ProcessedWebhook } from './webhooks/unified.webhook';

// Models and persistence
export { bankTxnRepo, recordToResult, bankTxnTableSQL } from './models/bank-txn.model';
export type { BankTxnRecord } from './models/bank-txn.model';

// Convenience functions for quick setup
export function createUnifiedBankingService(): BankingService {
  return new BankingService();
}

export function initializeBankingSystem(): {
  service: BankingService;
  router: BankRouter;
} {
  const router = createBankRouter();
  const service = new BankingService(router);
  
  return { service, router };
}
