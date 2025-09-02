import axios, { AxiosInstance } from 'axios';
import {
  CriticalOperation,
  EntityType,
  AuditAction,
  AuditQuery,
  AuditQueryResult,
  AuditChainInfo,
  IntegrityCheckResult
} from '../types/auditLog';

/**
 * Audit Log Client for remote audit service communication
 */
export class AuditLogClient {
  private client: AxiosInstance;
  private defaultHeaders: Record<string, string>;

  constructor(auditServiceUrl: string, defaultHeaders: Record<string, string> = {}) {
    this.client = axios.create({
      baseURL: `${auditServiceUrl}/api/audit`,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        ...defaultHeaders
      }
    });
    
    this.defaultHeaders = defaultHeaders;
  }

  /**
   * Set authentication headers for requests
   */
  setAuthHeaders(userId: string, userRole: string, sessionId?: string): void {
    this.defaultHeaders = {
      ...this.defaultHeaders,
      'X-User-Id': userId,
      'X-User-Role': userRole,
      'X-Session-Id': sessionId || `session_${Date.now()}`
    };
    
    this.client.defaults.headers = {
      ...this.client.defaults.headers,
      ...this.defaultHeaders
    };
  }

  /**
   * Create a new audit entry
   */
  async createAuditEntry(
    operation: CriticalOperation,
    entityType: EntityType,
    entityId: string,
    action: AuditAction,
    previousState: any = null,
    newState: any = null,
    options: {
      userId?: string;
      userRole?: string;
      reason?: string;
      businessJustification?: string;
      riskScore?: number;
      complianceFlags?: string[];
      source?: string;
    } = {}
  ): Promise<any> {
    try {
      const response = await this.client.post('/entries', {
        userId: options.userId || this.defaultHeaders['X-User-Id'],
        userRole: options.userRole || this.defaultHeaders['X-User-Role'],
        operation,
        entityType,
        entityId,
        action,
        previousState,
        newState,
        reason: options.reason,
        businessJustification: options.businessJustification
      }, {
        headers: {
          'X-Source': options.source || 'audit-client',
          'X-Risk-Score': options.riskScore?.toString(),
          'X-Compliance-Flags': options.complianceFlags?.join(',')
        }
      });
      
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to create audit entry: ${error.message}`);
    }
  }

  /**
   * Query audit entries
   */
  async queryEntries(query: AuditQuery): Promise<AuditQueryResult> {
    try {
      const params = new URLSearchParams();
      
      // Convert query object to URL parameters
      Object.entries(query).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            value.forEach(v => params.append(key, v.toString()));
          } else if (value instanceof Date) {
            params.append(key, value.toISOString());
          } else {
            params.append(key, value.toString());
          }
        }
      });

      const response = await this.client.get(`/entries?${params.toString()}`);
      return response.data.data;
    } catch (error: any) {
      throw new Error(`Failed to query audit entries: ${error.message}`);
    }
  }

  /**
   * Get audit chain information
   */
  async getChainInfo(): Promise<AuditChainInfo> {
    try {
      const response = await this.client.get('/chain-info');
      return response.data.data;
    } catch (error: any) {
      throw new Error(`Failed to get chain info: ${error.message}`);
    }
  }

  /**
   * Verify chain integrity
   */
  async verifyIntegrity(entryIds?: string[]): Promise<IntegrityCheckResult> {
    try {
      const response = await this.client.post('/verify-integrity', { entryIds });
      return response.data.data;
    } catch (error: any) {
      throw new Error(`Failed to verify integrity: ${error.message}`);
    }
  }

  /**
   * Export audit entries
   */
  async exportEntries(
    query: AuditQuery,
    format: 'json' | 'csv' | 'xml' = 'json'
  ): Promise<string> {
    try {
      const response = await this.client.post('/export', { query, format }, {
        responseType: 'text'
      });
      
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to export audit entries: ${error.message}`);
    }
  }

  /**
   * Get audit statistics
   */
  async getStatistics(dateFrom?: Date, dateTo?: Date): Promise<any> {
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.append('dateFrom', dateFrom.toISOString());
      if (dateTo) params.append('dateTo', dateTo.toISOString());

      const response = await this.client.get(`/statistics?${params.toString()}`);
      return response.data.data;
    } catch (error: any) {
      throw new Error(`Failed to get audit statistics: ${error.message}`);
    }
  }

  /**
   * Get specific audit entry by ID
   */
  async getEntry(entryId: string): Promise<any> {
    try {
      const response = await this.client.get(`/entries/${entryId}`);
      return response.data.data;
    } catch (error: any) {
      throw new Error(`Failed to get audit entry: ${error.message}`);
    }
  }
}

/**
 * Convenience functions for common audit operations
 */
export class AuditLogHelper {
  constructor(private client: AuditLogClient) {}

  /**
   * Log incentive operations
   */
  async logIncentiveCreate(incentiveId: string, incentiveData: any, options?: any): Promise<any> {
    return this.client.createAuditEntry(
      CriticalOperation.INCENTIVE_CREATE,
      EntityType.INCENTIVE,
      incentiveId,
      AuditAction.CREATE,
      null,
      incentiveData,
      options
    );
  }

  async logIncentiveUpdate(incentiveId: string, previousData: any, newData: any, options?: any): Promise<any> {
    return this.client.createAuditEntry(
      CriticalOperation.INCENTIVE_UPDATE,
      EntityType.INCENTIVE,
      incentiveId,
      AuditAction.UPDATE,
      previousData,
      newData,
      options
    );
  }

  async logIncentiveApprove(incentiveId: string, approvalData: any, options?: any): Promise<any> {
    return this.client.createAuditEntry(
      CriticalOperation.INCENTIVE_APPROVE,
      EntityType.INCENTIVE,
      incentiveId,
      AuditAction.APPROVE,
      null,
      approvalData,
      options
    );
  }

  async logIncentiveDelete(incentiveId: string, deletedData: any, options?: any): Promise<any> {
    return this.client.createAuditEntry(
      CriticalOperation.INCENTIVE_DELETE,
      EntityType.INCENTIVE,
      incentiveId,
      AuditAction.DELETE,
      deletedData,
      null,
      options
    );
  }

  /**
   * Log payment operations
   */
  async logPaymentApprove(paymentId: string, approvalData: any, options?: any): Promise<any> {
    return this.client.createAuditEntry(
      CriticalOperation.PAYMENT_APPROVE,
      EntityType.PAYMENT,
      paymentId,
      AuditAction.APPROVE,
      null,
      approvalData,
      options
    );
  }

  async logPaymentReject(paymentId: string, rejectionData: any, options?: any): Promise<any> {
    return this.client.createAuditEntry(
      CriticalOperation.PAYMENT_REJECT,
      EntityType.PAYMENT,
      paymentId,
      AuditAction.REJECT,
      null,
      rejectionData,
      options
    );
  }

  async logPaymentOverride(paymentId: string, previousData: any, overrideData: any, options?: any): Promise<any> {
    return this.client.createAuditEntry(
      CriticalOperation.PAYMENT_OVERRIDE,
      EntityType.PAYMENT,
      paymentId,
      AuditAction.OVERRIDE,
      previousData,
      overrideData,
      options
    );
  }

  /**
   * Log write-off operations
   */
  async logWriteOffCreate(writeOffId: string, writeOffData: any, options?: any): Promise<any> {
    return this.client.createAuditEntry(
      CriticalOperation.WRITE_OFF_CREATE,
      EntityType.WRITE_OFF,
      writeOffId,
      AuditAction.CREATE,
      null,
      writeOffData,
      options
    );
  }

  async logWriteOffApprove(writeOffId: string, approvalData: any, options?: any): Promise<any> {
    return this.client.createAuditEntry(
      CriticalOperation.WRITE_OFF_APPROVE,
      EntityType.WRITE_OFF,
      writeOffId,
      AuditAction.APPROVE,
      null,
      approvalData,
      options
    );
  }

  async logWriteOffReject(writeOffId: string, rejectionData: any, options?: any): Promise<any> {
    return this.client.createAuditEntry(
      CriticalOperation.WRITE_OFF_REJECT,
      EntityType.WRITE_OFF,
      writeOffId,
      AuditAction.REJECT,
      null,
      rejectionData,
      options
    );
  }

  /**
   * Log system overrides
   */
  async logSystemOverride(
    entityType: EntityType,
    entityId: string,
    previousData: any,
    newData: any,
    reason: string,
    options?: any
  ): Promise<any> {
    return this.client.createAuditEntry(
      CriticalOperation.SYSTEM_OVERRIDE,
      entityType,
      entityId,
      AuditAction.OVERRIDE,
      previousData,
      newData,
      { ...options, reason }
    );
  }

  /**
   * Log configuration changes
   */
  async logConfigChange(configKey: string, previousValue: any, newValue: any, options?: any): Promise<any> {
    return this.client.createAuditEntry(
      CriticalOperation.CONFIG_CHANGE,
      EntityType.CONFIGURATION,
      configKey,
      AuditAction.UPDATE,
      previousValue,
      newValue,
      options
    );
  }

  /**
   * Log data export operations
   */
  async logDataExport(exportType: string, recordCount: number, criteria: any, options?: any): Promise<any> {
    const exportData = {
      exportType,
      recordCount,
      criteria,
      timestamp: new Date().toISOString()
    };

    return this.client.createAuditEntry(
      CriticalOperation.DATA_EXPORT,
      EntityType.SYSTEM,
      `export_${exportType}_${Date.now()}`,
      AuditAction.EXPORT,
      null,
      exportData,
      options
    );
  }

  /**
   * Log bulk operations
   */
  async logBulkOperation(
    operationType: string,
    entityType: EntityType,
    affectedIds: string[],
    summary: any,
    options?: any
  ): Promise<any> {
    const bulkData = {
      operationType,
      affectedCount: affectedIds.length,
      entityIds: affectedIds,
      summary,
      timestamp: new Date().toISOString()
    };

    return this.client.createAuditEntry(
      CriticalOperation.BULK_OPERATION,
      entityType,
      `bulk_${operationType}_${Date.now()}`,
      AuditAction.BULK_UPDATE,
      null,
      bulkData,
      options
    );
  }
}

/**
 * Create configured audit client instance
 */
export function createAuditClient(auditServiceUrl: string, defaultHeaders?: Record<string, string>): {
  client: AuditLogClient;
  helper: AuditLogHelper;
} {
  const client = new AuditLogClient(auditServiceUrl, defaultHeaders);
  const helper = new AuditLogHelper(client);
  
  return { client, helper };
}
