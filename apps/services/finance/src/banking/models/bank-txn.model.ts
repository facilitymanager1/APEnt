/**
 * Bank Transaction Model
 * Handles persistence of bank transactions for idempotency and audit
 */

import { logger } from '@apent/common';
import {
  BankProvider,
  BankOperation,
  ProviderDecision,
  TransactionStatus,
  BankTxnResult
} from '../bank.types';

export interface BankTxnRecord {
  id?: number;
  op: BankOperation;
  idempotencyKey: string;
  provider: BankProvider;
  decision: ProviderDecision;
  providerRef?: string;
  status: TransactionStatus;
  amount?: number;
  currency?: string;
  customerRef?: string;
  payloadJson?: any;
  responseJson?: any;
  errorCode?: string;
  errorMessage?: string;
  processingTimeMs?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

// In-memory store for development/testing
// In production, this should be replaced with actual database implementation
class InMemoryBankTxnStore {
  private transactions: Map<string, BankTxnRecord> = new Map();
  private idCounter = 1;

  private getKey(op: BankOperation, idempotencyKey: string): string {
    return `${op}:${idempotencyKey}`;
  }

  async findByOpAndIdk(op: BankOperation, idempotencyKey: string): Promise<BankTxnRecord | null> {
    const key = this.getKey(op, idempotencyKey);
    return this.transactions.get(key) || null;
  }

  async insert(record: Omit<BankTxnRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<BankTxnRecord> {
    const key = this.getKey(record.op, record.idempotencyKey);
    
    if (this.transactions.has(key)) {
      throw new Error(`Transaction with operation ${record.op} and idempotency key ${record.idempotencyKey} already exists`);
    }

    const newRecord: BankTxnRecord = {
      ...record,
      id: this.idCounter++,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.transactions.set(key, newRecord);
    logger.info('Bank transaction record inserted', { 
      id: newRecord.id, 
      op: record.op, 
      provider: record.provider,
      decision: record.decision
    });

    return newRecord;
  }

  async updateOutcome(
    idempotencyKey: string, 
    op: BankOperation, 
    result: Partial<BankTxnResult> & { status: TransactionStatus }
  ): Promise<BankTxnRecord | null> {
    const key = this.getKey(op, idempotencyKey);
    const record = this.transactions.get(key);
    
    if (!record) {
      return null;
    }

    const updatedRecord: BankTxnRecord = {
      ...record,
      status: result.status,
      providerRef: result.providerRef || record.providerRef,
      amount: result.amount || record.amount,
      currency: result.currency || record.currency,
      responseJson: result.raw,
      processingTimeMs: result.processingTime,
      updatedAt: new Date()
    };

    this.transactions.set(key, updatedRecord);
    
    logger.info('Bank transaction record updated', {
      id: record.id,
      status: result.status,
      providerRef: result.providerRef
    });

    return updatedRecord;
  }

  async updateError(
    idempotencyKey: string,
    op: BankOperation,
    errorCode: string,
    errorMessage: string,
    errorData?: any
  ): Promise<BankTxnRecord | null> {
    const key = this.getKey(op, idempotencyKey);
    const record = this.transactions.get(key);
    
    if (!record) {
      return null;
    }

    const updatedRecord: BankTxnRecord = {
      ...record,
      status: 'FAILED',
      errorCode,
      errorMessage,
      responseJson: errorData,
      updatedAt: new Date()
    };

    this.transactions.set(key, updatedRecord);
    
    logger.error('Bank transaction record error updated', {
      id: record.id,
      errorCode,
      errorMessage
    });

    return updatedRecord;
  }

  async findById(id: number): Promise<BankTxnRecord | null> {
    for (const record of this.transactions.values()) {
      if (record.id === id) {
        return record;
      }
    }
    return null;
  }

  async findByProvider(provider: BankProvider, limit: number = 50): Promise<BankTxnRecord[]> {
    const results: BankTxnRecord[] = [];
    
    for (const record of this.transactions.values()) {
      if (record.provider === provider) {
        results.push(record);
        if (results.length >= limit) break;
      }
    }

    return results.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async findByStatus(status: TransactionStatus, limit: number = 50): Promise<BankTxnRecord[]> {
    const results: BankTxnRecord[] = [];
    
    for (const record of this.transactions.values()) {
      if (record.status === status) {
        results.push(record);
        if (results.length >= limit) break;
      }
    }

    return results.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async findByDecision(decision: ProviderDecision, limit: number = 50): Promise<BankTxnRecord[]> {
    const results: BankTxnRecord[] = [];
    
    for (const record of this.transactions.values()) {
      if (record.decision === decision) {
        results.push(record);
        if (results.length >= limit) break;
      }
    }

    return results.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async getStats(): Promise<{
    total: number;
    byProvider: Record<BankProvider, number>;
    byStatus: Record<TransactionStatus, number>;
    byDecision: Record<ProviderDecision, number>;
  }> {
    const byProvider: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    const byDecision: Record<string, number> = {};

    for (const record of this.transactions.values()) {
      byProvider[record.provider] = (byProvider[record.provider] || 0) + 1;
      byStatus[record.status] = (byStatus[record.status] || 0) + 1;
      byDecision[record.decision] = (byDecision[record.decision] || 0) + 1;
    }

    return {
      total: this.transactions.size,
      byProvider: byProvider as Record<BankProvider, number>,
      byStatus: byStatus as Record<TransactionStatus, number>,
      byDecision: byDecision as Record<ProviderDecision, number>
    };
  }

  async clear(): Promise<void> {
    this.transactions.clear();
    this.idCounter = 1;
    logger.info('Bank transaction store cleared');
  }
}

// Export singleton instance
export const bankTxnRepo = new InMemoryBankTxnStore();

// Helper function to convert record to result
export function recordToResult(record: BankTxnRecord): BankTxnResult {
  return {
    provider: record.provider,
    providerRef: record.providerRef || 'PENDING',
    status: record.status,
    amount: record.amount,
    currency: record.currency || 'INR',
    customerRef: record.customerRef,
    message: record.errorMessage,
    raw: record.responseJson,
    processingTime: record.processingTimeMs,
    createdAt: record.createdAt || new Date(),
    updatedAt: record.updatedAt || new Date()
  };
}

// SQL migration for production database
export const bankTxnTableSQL = `
CREATE TABLE IF NOT EXISTS bank_txn (
  id SERIAL PRIMARY KEY,
  op TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('HDFC','BOB')),
  decision TEXT NOT NULL CHECK (decision IN ('PRIMARY','FALLBACK','FORCED')),
  provider_ref TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SUCCESS','FAILED','CANCELLED','UNKNOWN','PROCESSING')),
  amount DECIMAL(15,2),
  currency CHAR(3) DEFAULT 'INR',
  customer_ref TEXT,
  payload_json JSONB,
  response_json JSONB,
  error_code TEXT,
  error_message TEXT,
  processing_time_ms INTEGER,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(op, idempotency_key)  -- idempotency constraint
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_bank_txn_provider ON bank_txn(provider);
CREATE INDEX IF NOT EXISTS idx_bank_txn_status ON bank_txn(status);
CREATE INDEX IF NOT EXISTS idx_bank_txn_decision ON bank_txn(decision);
CREATE INDEX IF NOT EXISTS idx_bank_txn_created_at ON bank_txn(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bank_txn_provider_ref ON bank_txn(provider_ref) WHERE provider_ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bank_txn_customer_ref ON bank_txn(customer_ref) WHERE customer_ref IS NOT NULL;
`;

// Database repository implementation (for production)
export class PostgresBankTxnRepository {
  constructor(private db: any) {}

  async findByOpAndIdk(op: BankOperation, idempotencyKey: string): Promise<BankTxnRecord | null> {
    const result = await this.db.query(
      'SELECT * FROM bank_txn WHERE op = $1 AND idempotency_key = $2',
      [op, idempotencyKey]
    );
    return result.rows[0] || null;
  }

  async insert(record: Omit<BankTxnRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<BankTxnRecord> {
    const result = await this.db.query(`
      INSERT INTO bank_txn (op, idempotency_key, provider, decision, provider_ref, status, amount, currency, customer_ref, payload_json, response_json)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `, [
      record.op,
      record.idempotencyKey,
      record.provider,
      record.decision,
      record.providerRef,
      record.status,
      record.amount,
      record.currency,
      record.customerRef,
      JSON.stringify(record.payloadJson),
      JSON.stringify(record.responseJson)
    ]);

    return result.rows[0];
  }

  async updateOutcome(
    idempotencyKey: string,
    op: BankOperation,
    result: Partial<BankTxnResult> & { status: TransactionStatus }
  ): Promise<BankTxnRecord | null> {
    const updateResult = await this.db.query(`
      UPDATE bank_txn 
      SET status = $1, provider_ref = $2, amount = $3, currency = $4, response_json = $5, processing_time_ms = $6, updated_at = now()
      WHERE idempotency_key = $7 AND op = $8
      RETURNING *
    `, [
      result.status,
      result.providerRef,
      result.amount,
      result.currency,
      JSON.stringify(result.raw),
      result.processingTime,
      idempotencyKey,
      op
    ]);

    return updateResult.rows[0] || null;
  }

  // Additional methods for production implementation...
}
