/**
 * Banking Provider Capabilities Matrix
 * Defines which operations each provider supports
 */

import { BankOperation, BankProvider } from './bank.types';

// Define capabilities per provider
export const CAPABILITIES: Record<BankProvider, Set<BankOperation>> = {
  HDFC: new Set<BankOperation>([
    "PAYMENT_NEFT",
    "PAYMENT_RTGS", 
    "PAYMENT_IMPS",
    "COLLECTION_CREATE_VIRTUAL_ACCOUNT",
    "COLLECTION_UPDATE_VIRTUAL_ACCOUNT",
    "COLLECTION_DELETE_VIRTUAL_ACCOUNT", 
    "STATEMENT_FETCH",
    "STATEMENT_DOWNLOAD",
    "ACCOUNT_BALANCE",
    "TRANSACTION_STATUS",
    // Note: HDFC may not support tax challans initially
    // "TAX_CHALLAN_CREATE",
    // "TAX_CHALLAN_STATUS"
  ]),
  
  BOB: new Set<BankOperation>([
    "PAYMENT_NEFT",
    "PAYMENT_RTGS",
    "PAYMENT_IMPS", 
    "COLLECTION_CREATE_VIRTUAL_ACCOUNT",
    "COLLECTION_UPDATE_VIRTUAL_ACCOUNT",
    "COLLECTION_DELETE_VIRTUAL_ACCOUNT",
    "STATEMENT_FETCH",
    "STATEMENT_DOWNLOAD",
    "TAX_CHALLAN_CREATE",
    "TAX_CHALLAN_STATUS",
    "ACCOUNT_BALANCE",
    "TRANSACTION_STATUS"
  ])
};

// Helper functions for capability checks
export function isOperationSupported(provider: BankProvider, operation: BankOperation): boolean {
  return CAPABILITIES[provider].has(operation);
}

export function getSupportedOperations(provider: BankProvider): BankOperation[] {
  return Array.from(CAPABILITIES[provider]);
}

export function getUnsupportedOperations(provider: BankProvider): BankOperation[] {
  const allOps = Object.values(CAPABILITIES).reduce((acc, ops) => {
    ops.forEach(op => acc.add(op));
    return acc;
  }, new Set<BankOperation>());
  
  return Array.from(allOps).filter(op => !CAPABILITIES[provider].has(op));
}

export function getProvidersForOperation(operation: BankOperation): BankProvider[] {
  return Object.entries(CAPABILITIES)
    .filter(([_, ops]) => ops.has(operation))
    .map(([provider]) => provider as BankProvider);
}

// Dynamic capability checking (for runtime config changes)
export function updateCapabilities(provider: BankProvider, operations: BankOperation[]) {
  CAPABILITIES[provider] = new Set(operations);
}

// Provider priority for operations (HDFC primary, BOB fallback)
export const PROVIDER_PRIORITY: BankProvider[] = ["HDFC", "BOB"];

// Get the next provider in priority order for fallback
export function getNextProvider(currentProvider: BankProvider): BankProvider | null {
  const currentIndex = PROVIDER_PRIORITY.indexOf(currentProvider);
  if (currentIndex === -1 || currentIndex === PROVIDER_PRIORITY.length - 1) {
    return null;
  }
  return PROVIDER_PRIORITY[currentIndex + 1];
}

// Get primary provider for an operation
export function getPrimaryProvider(operation: BankOperation): BankProvider | null {
  for (const provider of PROVIDER_PRIORITY) {
    if (isOperationSupported(provider, operation)) {
      return provider;
    }
  }
  return null;
}

// Operation-specific configurations
export interface OperationConfig {
  timeout?: number;
  retryAttempts?: number;
  requiresAuth?: boolean;
  rateLimit?: {
    requests: number;
    windowMs: number;
  };
}

export const OPERATION_CONFIGS: Partial<Record<BankOperation, OperationConfig>> = {
  PAYMENT_RTGS: {
    timeout: 60000,
    retryAttempts: 2,
    requiresAuth: true,
    rateLimit: { requests: 100, windowMs: 60000 }
  },
  PAYMENT_NEFT: {
    timeout: 45000,
    retryAttempts: 3,
    requiresAuth: true,
    rateLimit: { requests: 200, windowMs: 60000 }
  },
  PAYMENT_IMPS: {
    timeout: 30000,
    retryAttempts: 1,
    requiresAuth: true,
    rateLimit: { requests: 500, windowMs: 60000 }
  },
  STATEMENT_FETCH: {
    timeout: 120000,
    retryAttempts: 2,
    requiresAuth: true,
    rateLimit: { requests: 50, windowMs: 60000 }
  },
  TAX_CHALLAN_CREATE: {
    timeout: 90000,
    retryAttempts: 1,
    requiresAuth: true,
    rateLimit: { requests: 20, windowMs: 60000 }
  }
};

// Environment-based capability overrides
export function loadCapabilitiesFromEnv(): void {
  const hdfcOps = process.env.HDFC_SUPPORTED_OPERATIONS?.split(',') as BankOperation[];
  const bobOps = process.env.BOB_SUPPORTED_OPERATIONS?.split(',') as BankOperation[];
  
  if (hdfcOps?.length) {
    updateCapabilities('HDFC', hdfcOps);
  }
  
  if (bobOps?.length) {
    updateCapabilities('BOB', bobOps);
  }
}

// Capability matrix for debugging/monitoring
export function getCapabilityMatrix(): Record<BankOperation, BankProvider[]> {
  const allOps = Object.values(CAPABILITIES).reduce((acc, ops) => {
    ops.forEach(op => acc.add(op));
    return acc;
  }, new Set<BankOperation>());

  const matrix: Record<string, BankProvider[]> = {};
  
  allOps.forEach(op => {
    matrix[op] = getProvidersForOperation(op);
  });
  
  return matrix as Record<BankOperation, BankProvider[]>;
}
