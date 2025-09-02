// Scheduled Report Template - extends ReportTemplate with scheduling capabilities
export interface ScheduledReportTemplate extends ReportTemplate {
 export interface ReportFilter {
  id?: string;
  field: string;
  operator?: FilterOperator;
  value?: any;
  valueType?: FieldDataType;
  condition?: FilterCondition;
  isUserConfigurable?: boolean;
  displayName?: string;
  label?: string; // Add label property for template compatibility
  required?: boolean; // Add missing required property
  defaultValue?: any; // Add default value property
  options?: Array<{ value: any; label: string; }>; // Add options property for select filters
  order?: number;
}duleConfig;
  delivery: DeliveryConfig;
  lastExecuted?: Date | null;
  nextExecution?: Date | null;
  advanced: AdvancedConfig;
  version: string;
}

// Schedule configuration for automated reports
export interface ScheduleConfig {
  type: 'cron' | 'interval' | 'manual';
  expression: string; // Cron expression or interval
  timezone: string;
  enabled: boolean;
  description?: string;
}

// Delivery configuration for automated distribution
export interface DeliveryConfig {
  email?: EmailDeliveryConfig;
  webhook?: WebhookDeliveryConfig;
  ftp?: FTPDeliveryConfig;
}

// Email delivery configuration
export interface EmailDeliveryConfig {
  enabled: boolean;
  recipients: {
    to: EmailRecipient[];
    cc?: EmailRecipient[];
    bcc?: EmailRecipient[];
  };
  subject: string;
  template: string;
  attachments: ReportAttachment[];
  priority: 'low' | 'normal' | 'high';
  deliveryOptions: {
    retryAttempts: number;
    retryDelay: number; // seconds
    failureNotification: {
      enabled: boolean;
      recipients: string[];
    };
  };
}

// Email recipient configuration
export interface EmailRecipient {
  email: string;
  name?: string;
  type: 'primary' | 'executive' | 'compliance' | 'system';
}

// Report attachment configuration
export interface ReportAttachment {
  type: 'report' | 'data' | 'summary';
  format: 'pdf' | 'excel' | 'csv' | 'json';
  filename: string;
  includeData: boolean;
  sheets?: string[]; // For Excel files
}

// Advanced configuration for complex reports
export interface AdvancedConfig {
  timeout: number; // seconds
  maxRows: number;
  accessControl: {
    roles: string[];
    permissions: string[];
  };
  auditLog: {
    enabled: boolean;
    includeUserActions: boolean;
    retentionDays: number;
  };
  validation: {
    required: boolean;
    rules: ValidationRule[];
  };
}

// Validation rule for data quality
export interface ValidationRule {
  field: string;
  rule: 'required' | 'positive' | 'negative' | 'range' | 'format';
  value?: any;
  message: string;
}

// Webhook delivery configuration
export interface WebhookDeliveryConfig {
  enabled: boolean;
  url: string;
  method: 'POST' | 'PUT';
  headers: Record<string, string>;
  authentication?: {
    type: 'bearer' | 'basic' | 'apikey';
    credentials: Record<string, string>;
  };
}

// FTP delivery configuration
export interface FTPDeliveryConfig {
  enabled: boolean;
  host: string;
  port: number;
  username: string;
  password: string;
  directory: string;
  secure: boolean;
}

export interface ReportTemplate {
  id: string;
  name: string;
  description?: string;
  category: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  isActive: boolean;
  permissions: string[];
  fields: ReportField[];
  filters: ReportFilter[];
  grouping: ReportGroupingConfig; // Change to config object instead of array
  sorting: ReportSortingConfig;   // Change to config object instead of array
  formatting: ReportFormatting;
  metadata: Record<string, any>;
  tags?: string[]; // Add missing tags property
  dataSource?: DataSourceConfig; // Add missing dataSource property
}

export interface ReportField {
  id?: string;
  name: string;
  displayName?: string;
  label: string; // Add missing label property
  dataType?: FieldDataType;
  source?: DataSource;
  aggregation?: AggregationType;
  formula?: string;
  formatting?: FieldFormatting;
  isRequired?: boolean;
  required?: boolean; // Add optional required property for compatibility
  order?: number;
  type?: string; // Add type property for template compatibility
  format?: string; // Add format property for currency/date formatting
  precision?: number; // Add precision for decimal numbers
}

export interface ReportFilter {
  id: string;
  field: string;
  operator: FilterOperator;
  value: any;
  valueType: FieldDataType;
  condition: FilterCondition;
  isUserConfigurable: boolean;
  displayName?: string;
  label?: string; // Add label property for template compatibility
  required?: boolean; // Add missing required property
  defaultValue?: any; // Add default value property
  options?: Array<{ value: any; label: string; }>; // Add options property for select filters
  order: number;
}

export interface ReportGrouping {
  id: string;
  field: string;
  level: number;
  sortOrder: 'asc' | 'desc';
  showSubtotals: boolean;
  subtotalFields: string[];
}

export interface ReportSorting {
  field: string;
  order: 'asc' | 'desc';
  priority: number;
}

// New config interfaces to match template usage
export interface ReportGroupingConfig {
  enabled: boolean;
  fields?: string[];
  aggregations?: AggregationConfig[];
}

export interface ReportSortingConfig {
  enabled: boolean;
  defaultSort?: SortConfig[];
}

export interface AggregationConfig {
  field: string;
  function: 'sum' | 'count' | 'avg' | 'min' | 'max';
  label: string;
}

export interface SortConfig {
  field: string;
  direction: 'asc' | 'desc';
}

// Data source configuration
export interface DataSourceConfig {
  type: 'database' | 'api' | 'file' | 'manual';
  config: DatabaseConfig | APIConfig | FileConfig | ManualConfig;
}

// Database configuration
export interface DatabaseConfig {
  type: 'mysql' | 'postgresql' | 'mssql' | 'oracle';
  host?: string;
  port?: number;
  database?: string;
  connectionString?: string;
  query?: string;
  queries?: Record<string, string>; // Multiple named queries
  timeout?: number;
}

// API configuration  
export interface APIConfig {
  url: string;
  method: 'GET' | 'POST';
  headers?: Record<string, string>;
  authentication?: {
    type: 'bearer' | 'basic' | 'apikey';
    credentials: Record<string, string>;
  };
  timeout?: number;
}

// File configuration
export interface FileConfig {
  path: string;
  format: 'csv' | 'excel' | 'json' | 'xml';
  encoding?: string;
  delimiter?: string;
  hasHeader?: boolean;
}

// Manual data configuration
export interface ManualConfig {
  data: any[];
  schema: Record<string, string>;
}

export interface ReportFormatting {
  pageSize: PageSize;
  orientation: 'portrait' | 'landscape';
  margins: PageMargins;
  header: ReportHeader;
  footer: ReportFooter;
  styling: ReportStyling;
}

export interface ReportSchedule {
  id: string;
  templateId: string;
  name: string;
  description?: string;
  frequency: ScheduleFrequency;
  cronExpression?: string;
  timezone: string;
  parameters: ReportParameters;
  outputFormats: OutputFormat[];
  deliveryChannels: DeliveryChannel[];
  isActive: boolean;
  nextRun?: Date;
  lastRun?: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReportExecution {
  id: string;
  templateId: string;
  scheduleId?: string;
  executedBy: string;
  startTime: Date;
  endTime?: Date;
  status: ExecutionStatus;
  parameters: ReportParameters;
  outputFormats: OutputFormat[];
  deliveryChannels: DeliveryChannel[];
  results: ReportResult[];
  errorMessage?: string;
  metadata: Record<string, any>;
}

export interface ReportResult {
  id: string;
  executionId: string;
  format: OutputFormat;
  filePath: string;
  fileName: string;
  fileSize: number;
  generatedAt: Date;
  downloadUrl?: string;
  isArchived: boolean;
  archiveDate?: Date;
  deliveryStatus: DeliveryStatus;
}

export interface ReportArchive {
  id: string;
  templateId: string;
  executionId: string;
  originalPath: string;
  archivePath: string;
  archivedAt: Date;
  retentionPeriod: number;
  deleteAt: Date;
  metadata: Record<string, any>;
}

export interface DataSource {
  type: 'database' | 'api' | 'file' | 'custom';
  connection: string;
  query?: string;
  endpoint?: string;
  transformer?: string;
  parameters?: Record<string, any>;
}

export interface ReportParameters {
  filters: Record<string, any>;
  dateRange?: {
    from: Date;
    to: Date;
  };
  customParameters: Record<string, any>;
}

export interface DeliveryChannel {
  type: DeliveryType;
  configuration: DeliveryConfiguration;
  isActive: boolean;
}

export interface DeliveryConfiguration {
  email?: EmailConfiguration;
  ftp?: FTPConfiguration;
  webhook?: WebhookConfiguration;
  storage?: StorageConfiguration;
}

export interface EmailConfiguration {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  attachments: boolean;
}

export interface FTPConfiguration {
  host: string;
  port: number;
  username: string;
  password: string;
  path: string;
  secure: boolean;
}

export interface WebhookConfiguration {
  url: string;
  method: 'POST' | 'PUT';
  headers: Record<string, string>;
  authentication?: {
    type: 'bearer' | 'basic' | 'api-key';
    credentials: Record<string, string>;
  };
}

export interface StorageConfiguration {
  provider: 'aws-s3' | 'azure-blob' | 'gcp-storage' | 'local';
  bucket: string;
  path: string;
  credentials: Record<string, string>;
}

export interface ReportPreview {
  templateId: string;
  parameters: ReportParameters;
  sampleData: any[];
  totalRows: number;
  columns: PreviewColumn[];
  generatedAt: Date;
}

export interface PreviewColumn {
  field: string;
  displayName: string;
  dataType: FieldDataType;
  sampleValues: any[];
}

// Enums
export type FieldDataType = 'string' | 'number' | 'date' | 'datetime' | 'boolean' | 'currency' | 'percentage';
export type AggregationType = 'sum' | 'avg' | 'count' | 'min' | 'max' | 'first' | 'last' | 'distinct';
export type FilterOperator = 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'starts_with' | 'ends_with' | 
  'greater_than' | 'less_than' | 'greater_equal' | 'less_equal' | 'between' | 'in' | 'not_in' | 'is_null' | 'is_not_null';
export type FilterCondition = 'and' | 'or';
export type ScheduleFrequency = 'once' | 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly' | 'custom';
export type OutputFormat = 'pdf' | 'excel' | 'csv' | 'json' | 'xml' | 'html';
export type ExecutionStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
export type DeliveryStatus = 'pending' | 'sent' | 'delivered' | 'failed' | 'retrying';
export type DeliveryType = 'email' | 'ftp' | 'webhook' | 'storage' | 'download';
export type PageSize = 'A4' | 'A3' | 'Letter' | 'Legal' | 'Tabloid';

export interface PageMargins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface ReportHeader {
  enabled: boolean;
  content: string;
  height: number;
  showPageNumber: boolean;
  showDate: boolean;
  includeDate?: boolean; // Add missing property for template compatibility
}

export interface ReportFooter {
  enabled: boolean;
  content: string;
  height: number;
  showPageNumber: boolean;
  showTotal: boolean;
  includeTimestamp?: boolean; // Add missing property for template compatibility
}

export interface ReportStyling {
  fontFamily: string;
  fontSize: number;
  headerBackgroundColor: string;
  alternatingRowColors: boolean;
  gridLines: boolean;
  primaryColor?: string; // Add missing property for template compatibility
  colors: {
    primary: string;
    secondary: string;
    text: string;
    background: string;
  };
}

export interface FieldFormatting {
  currencySymbol?: string;
  decimalPlaces?: number;
  thousandsSeparator?: boolean;
  dateFormat?: string;
  prefix?: string;
  suffix?: string;
}

// Request/Response DTOs
export interface CreateReportTemplateRequest {
  name: string;
  description?: string;
  category: string;
  fields: Omit<ReportField, 'id'>[];
  filters: Omit<ReportFilter, 'id'>[];
  grouping: ReportGrouping[];
  sorting: ReportSorting[];
  formatting: ReportFormatting;
  permissions: string[];
  metadata?: Record<string, any>;
}

export interface UpdateReportTemplateRequest extends Partial<CreateReportTemplateRequest> {
  isActive?: boolean;
}

export interface CreateScheduleRequest {
  templateId: string;
  name: string;
  description?: string;
  frequency: ScheduleFrequency;
  cronExpression?: string;
  timezone: string;
  parameters: ReportParameters;
  outputFormats: OutputFormat[];
  deliveryChannels: DeliveryChannel[];
}

export interface ExecuteReportRequest {
  templateId: string;
  parameters: ReportParameters;
  outputFormats: OutputFormat[];
  deliveryChannels?: DeliveryChannel[];
  priority?: 'low' | 'normal' | 'high';
}

export interface PreviewReportRequest {
  templateId: string;
  parameters: ReportParameters;
  limit?: number;
}

export interface ArchiveReportRequest {
  executionId: string;
  retentionPeriod: number; // days
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string; // Add optional error code field
  timestamp: Date;
  requestId?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ReportMetrics {
  totalTemplates: number;
  activeSchedules: number;
  executionsToday: number;
  executionsThisMonth: number;
  failureRate: number;
  averageExecutionTime: number;
  storageUsage: number;
  topCategories: Array<{ category: string; count: number }>;
}
