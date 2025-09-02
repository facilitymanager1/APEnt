import crypto from 'crypto';
import { 
  AuditEntry, 
  AuditChainInfo, 
  AuditQuery, 
  AuditQueryResult, 
  IntegrityCheckResult,
  CriticalOperation,
  EntityType,
  AuditAction,
  AuditMetadata,
  AuditAlert
} from '../types/auditLog';
import { logger } from '../lib/common';

export class ImmutableAuditLog {
  private auditEntries: Map<string, AuditEntry> = new Map();
  private chainHead: string = '';
  private blockIndex: number = 0;
  private readonly GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

  constructor() {
    this.initializeChain();
  }

  /**
   * Initialize the audit chain with genesis block
   */
  private initializeChain(): void {
    logger.info('Initializing immutable audit chain');
    // In production, this would load from persistent storage
    this.chainHead = this.GENESIS_HASH;
    this.blockIndex = 0;
  }

  /**
   * Create a new audit entry with hash chaining
   */
  async createAuditEntry(
    userId: string,
    userRole: string,
    operation: CriticalOperation,
    entityType: EntityType,
    entityId: string,
    action: AuditAction,
    previousState: any,
    newState: any,
    metadata: AuditMetadata
  ): Promise<AuditEntry> {
    const timestamp = new Date();
    const entryId = this.generateEntryId();

    // Create the audit entry
    const entry: Omit<AuditEntry, 'hash' | 'signature'> = {
      id: entryId,
      timestamp,
      userId,
      userRole,
      operation,
      entityType,
      entityId,
      action,
      previousState,
      newState,
      metadata,
      previousHash: this.chainHead,
      blockIndex: this.blockIndex
    };

    // Calculate hash for this entry
    const hash = this.calculateHash(entry);
    
    // Create final entry with hash
    const finalEntry: AuditEntry = {
      ...entry,
      hash,
      signature: await this.signEntry(entry, hash)
    };

    // Add to chain
    this.auditEntries.set(entryId, finalEntry);
    this.chainHead = hash;
    this.blockIndex++;

    // Log the audit entry creation
    logger.info('Audit entry created', {
      entryId,
      operation,
      entityType,
      entityId,
      userId,
      blockIndex: this.blockIndex - 1,
      hash
    });

    // Check for suspicious patterns
    await this.checkForSuspiciousActivity(finalEntry);

    return finalEntry;
  }

  /**
   * Calculate SHA-256 hash of an audit entry
   */
  private calculateHash(entry: Omit<AuditEntry, 'hash' | 'signature'>): string {
    const data = {
      id: entry.id,
      timestamp: entry.timestamp.toISOString(),
      userId: entry.userId,
      userRole: entry.userRole,
      operation: entry.operation,
      entityType: entry.entityType,
      entityId: entry.entityId,
      action: entry.action,
      previousState: entry.previousState,
      newState: entry.newState,
      metadata: entry.metadata,
      previousHash: entry.previousHash,
      blockIndex: entry.blockIndex
    };

    const dataString = JSON.stringify(data, Object.keys(data).sort());
    return crypto.createHash('sha256').update(dataString).digest('hex');
  }

  /**
   * Sign an audit entry (placeholder for HSM integration)
   */
  private async signEntry(entry: Omit<AuditEntry, 'hash' | 'signature'>, hash: string): Promise<string> {
    // In production, this would use HSM or secure key management
    const privateKey = process.env.AUDIT_PRIVATE_KEY || 'default-key';
    const signature = crypto.createHmac('sha256', privateKey)
      .update(`${hash}:${entry.id}:${entry.timestamp.toISOString()}`)
      .digest('hex');
    
    return signature;
  }

  /**
   * Generate unique entry ID
   */
  private generateEntryId(): string {
    const timestamp = Date.now();
    const random = crypto.randomBytes(8).toString('hex');
    return `audit_${timestamp}_${random}`;
  }

  /**
   * Query audit entries with filtering and pagination
   */
  async queryAuditEntries(query: AuditQuery): Promise<AuditQueryResult> {
    const startTime = Date.now();
    
    let entries = Array.from(this.auditEntries.values());

    // Apply filters
    if (query.userId) {
      entries = entries.filter(e => e.userId === query.userId);
    }

    if (query.operation) {
      const operations = Array.isArray(query.operation) ? query.operation : [query.operation];
      entries = entries.filter(e => operations.includes(e.operation));
    }

    if (query.entityType) {
      const entityTypes = Array.isArray(query.entityType) ? query.entityType : [query.entityType];
      entries = entries.filter(e => entityTypes.includes(e.entityType));
    }

    if (query.entityId) {
      entries = entries.filter(e => e.entityId === query.entityId);
    }

    if (query.dateFrom) {
      entries = entries.filter(e => e.timestamp >= query.dateFrom!);
    }

    if (query.dateTo) {
      entries = entries.filter(e => e.timestamp <= query.dateTo!);
    }

    if (query.action) {
      const actions = Array.isArray(query.action) ? query.action : [query.action];
      entries = entries.filter(e => actions.includes(e.action));
    }

    if (query.riskScoreMin !== undefined) {
      entries = entries.filter(e => e.metadata.riskScore !== undefined && e.metadata.riskScore >= query.riskScoreMin!);
    }

    if (query.riskScoreMax !== undefined) {
      entries = entries.filter(e => e.metadata.riskScore !== undefined && e.metadata.riskScore <= query.riskScoreMax!);
    }

    if (query.complianceFlag) {
      entries = entries.filter(e => 
        e.metadata.complianceFlags?.includes(query.complianceFlag!)
      );
    }

    // Sort entries
    const sortBy = query.sortBy || 'timestamp';
    const sortOrder = query.sortOrder || 'desc';
    
    entries.sort((a, b) => {
      let aVal: any, bVal: any;
      
      switch (sortBy) {
        case 'timestamp':
          aVal = a.timestamp.getTime();
          bVal = b.timestamp.getTime();
          break;
        case 'riskScore':
          aVal = a.metadata.riskScore || 0;
          bVal = b.metadata.riskScore || 0;
          break;
        case 'blockIndex':
          aVal = a.blockIndex;
          bVal = b.blockIndex;
          break;
        default:
          aVal = a.timestamp.getTime();
          bVal = b.timestamp.getTime();
      }

      if (sortOrder === 'asc') {
        return aVal - bVal;
      } else {
        return bVal - aVal;
      }
    });

    // Apply pagination
    const page = query.page || 1;
    const limit = Math.min(query.limit || 50, 1000); // Max 1000 entries per query
    const startIndex = (page - 1) * limit;
    const paginatedEntries = entries.slice(startIndex, startIndex + limit);

    // Check chain integrity for returned entries
    const chainIntegrity = await this.verifyChainIntegrity(paginatedEntries.map(e => e.id));

    const executionTime = Date.now() - startTime;

    logger.info('Audit query executed', {
      totalResults: entries.length,
      page,
      limit,
      executionTime,
      chainIntegrity: chainIntegrity.isValid
    });

    return {
      entries: paginatedEntries,
      totalCount: entries.length,
      page,
      limit,
      hasMore: startIndex + limit < entries.length,
      chainIntegrity: chainIntegrity.isValid,
      queryExecutionTime: executionTime
    };
  }

  /**
   * Verify the integrity of the audit chain
   */
  async verifyChainIntegrity(entryIds?: string[]): Promise<IntegrityCheckResult> {
    const startTime = Date.now();
    let entriesToCheck = Array.from(this.auditEntries.values());

    if (entryIds) {
      entriesToCheck = entriesToCheck.filter(e => entryIds.includes(e.id));
    }

    // Sort by block index
    entriesToCheck.sort((a, b) => a.blockIndex - b.blockIndex);

    const result: IntegrityCheckResult = {
      isValid: true,
      totalBlocks: entriesToCheck.length,
      validBlocks: 0,
      corruptedBlocks: [],
      checkTimestamp: new Date(),
      errors: []
    };

    let previousHash = this.GENESIS_HASH;

    for (const entry of entriesToCheck) {
      // Verify previous hash linkage
      if (entry.previousHash !== previousHash) {
        result.isValid = false;
        result.corruptedBlocks.push(entry);
        result.errors.push(`Block ${entry.blockIndex}: Previous hash mismatch. Expected: ${previousHash}, Found: ${entry.previousHash}`);
        continue;
      }

      // Verify hash calculation
      const expectedHash = this.calculateHash({
        id: entry.id,
        timestamp: entry.timestamp,
        userId: entry.userId,
        userRole: entry.userRole,
        operation: entry.operation,
        entityType: entry.entityType,
        entityId: entry.entityId,
        action: entry.action,
        previousState: entry.previousState,
        newState: entry.newState,
        metadata: entry.metadata,
        previousHash: entry.previousHash,
        blockIndex: entry.blockIndex
      });

      if (expectedHash !== entry.hash) {
        result.isValid = false;
        result.corruptedBlocks.push(entry);
        result.errors.push(`Block ${entry.blockIndex}: Hash tampering detected. Expected: ${expectedHash}, Found: ${entry.hash}`);
        continue;
      }

      result.validBlocks++;
      result.lastValidBlock = entry;
      previousHash = entry.hash;
    }

    const executionTime = Date.now() - startTime;

    logger.info('Chain integrity check completed', {
      totalBlocks: result.totalBlocks,
      validBlocks: result.validBlocks,
      corruptedBlocks: result.corruptedBlocks.length,
      isValid: result.isValid,
      executionTime
    });

    // Generate alerts for corrupted blocks
    if (result.corruptedBlocks.length > 0) {
      await this.generateIntegrityAlert(result);
    }

    return result;
  }

  /**
   * Get audit chain information
   */
  getChainInfo(): AuditChainInfo {
    const entries = Array.from(this.auditEntries.values());
    entries.sort((a, b) => a.blockIndex - b.blockIndex);

    return {
      totalEntries: entries.length,
      firstBlockHash: entries.length > 0 ? entries[0].hash : this.GENESIS_HASH,
      lastBlockHash: this.chainHead,
      chainIntegrity: true, // Would need full verification for accurate status
      lastVerifiedAt: new Date()
    };
  }

  /**
   * Check for suspicious activity patterns
   */
  private async checkForSuspiciousActivity(entry: AuditEntry): Promise<void> {
    const recentEntries = Array.from(this.auditEntries.values())
      .filter(e => e.userId === entry.userId)
      .filter(e => e.timestamp >= new Date(Date.now() - 60000)) // Last minute
      .length;

    // High frequency operations
    if (recentEntries > 10) {
      await this.generateSuspiciousActivityAlert(entry, 'High frequency operations detected');
    }

    // High risk operations
    if (entry.metadata.riskScore && entry.metadata.riskScore > 80) {
      await this.generateSuspiciousActivityAlert(entry, 'High risk operation detected');
    }

    // Off-hours operations
    const hour = entry.timestamp.getHours();
    if (hour < 6 || hour > 22) {
      await this.generateSuspiciousActivityAlert(entry, 'Off-hours operation detected');
    }
  }

  /**
   * Generate integrity violation alert
   */
  private async generateIntegrityAlert(integrityResult: IntegrityCheckResult): Promise<void> {
    const alert: AuditAlert = {
      id: `alert_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      type: 'integrity_violation',
      severity: 'critical',
      message: `Audit chain integrity violation detected. ${integrityResult.corruptedBlocks.length} corrupted blocks found.`,
      relatedEntries: integrityResult.corruptedBlocks.map(b => b.id),
      timestamp: new Date(),
      acknowledged: false
    };

    logger.error('Audit chain integrity violation', {
      alertId: alert.id,
      corruptedBlocks: integrityResult.corruptedBlocks.length,
      errors: integrityResult.errors
    });

    // In production, this would trigger immediate notifications
  }

  /**
   * Generate suspicious activity alert
   */
  private async generateSuspiciousActivityAlert(entry: AuditEntry, reason: string): Promise<void> {
    const alert: AuditAlert = {
      id: `alert_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      type: 'suspicious_activity',
      severity: 'medium',
      message: `Suspicious activity detected: ${reason}`,
      relatedEntries: [entry.id],
      timestamp: new Date(),
      acknowledged: false
    };

    logger.warn('Suspicious activity detected', {
      alertId: alert.id,
      userId: entry.userId,
      operation: entry.operation,
      reason
    });
  }

  /**
   * Export audit entries in various formats
   */
  async exportAuditEntries(query: AuditQuery, format: 'json' | 'csv' | 'xml'): Promise<string> {
    const result = await this.queryAuditEntries(query);
    
    switch (format) {
      case 'json':
        return JSON.stringify(result.entries, null, 2);
      case 'csv':
        return this.convertToCsv(result.entries);
      case 'xml':
        return this.convertToXml(result.entries);
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }

  /**
   * Convert entries to CSV format
   */
  private convertToCsv(entries: AuditEntry[]): string {
    if (entries.length === 0) return '';

    const headers = [
      'ID', 'Timestamp', 'User ID', 'User Role', 'Operation', 'Entity Type', 
      'Entity ID', 'Action', 'Block Index', 'Hash', 'Previous Hash', 'Risk Score'
    ];

    const rows = entries.map(entry => [
      entry.id,
      entry.timestamp.toISOString(),
      entry.userId,
      entry.userRole,
      entry.operation,
      entry.entityType,
      entry.entityId,
      entry.action,
      entry.blockIndex,
      entry.hash,
      entry.previousHash,
      entry.metadata.riskScore || ''
    ]);

    return [headers, ...rows].map(row => row.join(',')).join('\n');
  }

  /**
   * Convert entries to XML format
   */
  private convertToXml(entries: AuditEntry[]): string {
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<auditEntries>\n';
    
    for (const entry of entries) {
      xml += '  <entry>\n';
      xml += `    <id>${entry.id}</id>\n`;
      xml += `    <timestamp>${entry.timestamp.toISOString()}</timestamp>\n`;
      xml += `    <userId>${entry.userId}</userId>\n`;
      xml += `    <userRole>${entry.userRole}</userRole>\n`;
      xml += `    <operation>${entry.operation}</operation>\n`;
      xml += `    <entityType>${entry.entityType}</entityType>\n`;
      xml += `    <entityId>${entry.entityId}</entityId>\n`;
      xml += `    <action>${entry.action}</action>\n`;
      xml += `    <blockIndex>${entry.blockIndex}</blockIndex>\n`;
      xml += `    <hash>${entry.hash}</hash>\n`;
      xml += `    <previousHash>${entry.previousHash}</previousHash>\n`;
      if (entry.metadata.riskScore) {
        xml += `    <riskScore>${entry.metadata.riskScore}</riskScore>\n`;
      }
      xml += '  </entry>\n';
    }
    
    xml += '</auditEntries>';
    return xml;
  }
}

// Singleton instance
export const auditLog = new ImmutableAuditLog();
