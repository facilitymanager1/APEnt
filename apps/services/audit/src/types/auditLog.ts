export interface AuditEntry {
  id: string;
  timestamp: Date;
  userId: string;
  userRole: string;
  operation: CriticalOperation;
  entityType: EntityType;
  entityId: string;
  action: AuditAction;
  previousState?: any;
  newState?: any;
  metadata: AuditMetadata;
  hash: string;
  previousHash: string;
  blockIndex: number;
  signature?: string;
}

export enum CriticalOperation {
  INCENTIVE_CREATE = 'incentive_create',
  INCENTIVE_UPDATE = 'incentive_update',
  INCENTIVE_DELETE = 'incentive_delete',
  INCENTIVE_APPROVE = 'incentive_approve',
  INCENTIVE_REJECT = 'incentive_reject',
  PAYMENT_APPROVE = 'payment_approve',
  PAYMENT_REJECT = 'payment_reject',
  PAYMENT_OVERRIDE = 'payment_override',
  WRITE_OFF_CREATE = 'write_off_create',
  WRITE_OFF_APPROVE = 'write_off_approve',
  WRITE_OFF_REJECT = 'write_off_reject',
  SYSTEM_OVERRIDE = 'system_override',
  PERMISSION_GRANT = 'permission_grant',
  PERMISSION_REVOKE = 'permission_revoke',
  CONFIG_CHANGE = 'config_change',
  DATA_EXPORT = 'data_export',
  BULK_OPERATION = 'bulk_operation'
}

export enum EntityType {
  INCENTIVE = 'incentive',
  PAYMENT = 'payment',
  USER = 'user',
  SYSTEM = 'system',
  CONFIGURATION = 'configuration',
  WRITE_OFF = 'write_off',
  APPROVAL_WORKFLOW = 'approval_workflow'
}

export enum AuditAction {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  APPROVE = 'approve',
  REJECT = 'reject',
  OVERRIDE = 'override',
  EXPORT = 'export',
  IMPORT = 'import',
  BULK_UPDATE = 'bulk_update'
}

export interface AuditMetadata {
  source: string;
  ipAddress: string;
  userAgent: string;
  sessionId: string;
  requestId: string;
  reason?: string;
  approver?: string;
  riskScore?: number;
  complianceFlags?: string[];
  businessJustification?: string;
  relatedEntities?: RelatedEntity[];
}

export interface RelatedEntity {
  type: EntityType;
  id: string;
  relationship: string;
}

export interface AuditChainInfo {
  totalEntries: number;
  firstBlockHash: string;
  lastBlockHash: string;
  chainIntegrity: boolean;
  lastVerifiedAt: Date;
  corruptedBlocks?: number[];
}

export interface AuditQuery {
  userId?: string;
  operation?: CriticalOperation | CriticalOperation[];
  entityType?: EntityType | EntityType[];
  entityId?: string;
  dateFrom?: Date;
  dateTo?: Date;
  action?: AuditAction | AuditAction[];
  riskScoreMin?: number;
  riskScoreMax?: number;
  complianceFlag?: string;
  page?: number;
  limit?: number;
  sortBy?: 'timestamp' | 'riskScore' | 'blockIndex';
  sortOrder?: 'asc' | 'desc';
}

export interface AuditQueryResult {
  entries: AuditEntry[];
  totalCount: number;
  page: number;
  limit: number;
  hasMore: boolean;
  chainIntegrity: boolean;
  queryExecutionTime: number;
}

export interface IntegrityCheckResult {
  isValid: boolean;
  totalBlocks: number;
  validBlocks: number;
  corruptedBlocks: AuditEntry[];
  lastValidBlock?: AuditEntry;
  checkTimestamp: Date;
  errors: string[];
}

export interface AuditExportOptions {
  format: 'json' | 'csv' | 'xml';
  query: AuditQuery;
  includeHashes: boolean;
  includeMetadata: boolean;
  signExport: boolean;
}

export interface AuditAlert {
  id: string;
  type: 'integrity_violation' | 'suspicious_activity' | 'compliance_breach';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  relatedEntries: string[];
  timestamp: Date;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
}
