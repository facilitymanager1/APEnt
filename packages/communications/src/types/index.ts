import * as Joi from 'joi';

// ============================================================================
// COMMUNICATION CONFIGURATION
// ============================================================================

export interface CommunicationConfig {
  // WhatsApp (Gupshup) Configuration
  whatsapp: {
    enabled: boolean;
    apiUrl: string;
    apiKey: string;
    appName: string;
    source: string;
    rateLimits: {
      perMinute: number;
      perHour: number;
      perDay: number;
    };
  };
  
  // SMS (Twilio) Configuration
  sms: {
    enabled: boolean;
    accountSid: string;
    authToken: string;
    fromNumber: string;
    rateLimits: {
      perMinute: number;
      perHour: number;
      perDay: number;
    };
  };
  
  // Email Configuration
  email: {
    enabled: boolean;
    smtp: {
      host: string;
      port: number;
      secure: boolean;
      auth: {
        user: string;
        pass: string;
      };
    };
    from: {
      name: string;
      address: string;
    };
    rateLimits: {
      perMinute: number;
      perHour: number;
      perDay: number;
    };
  };
  
  // Queue Configuration
  queue: {
    redis: {
      host: string;
      port: number;
      password?: string;
      db: number;
    };
    options: {
      defaultJobOptions: {
        removeOnComplete: number;
        removeOnFail: number;
        attempts: number;
        backoff: string;
      };
    };
  };
  
  // Template Configuration
  templates: {
    basePath: string;
    cacheEnabled: boolean;
    cacheTTL: number;
  };
}

// ============================================================================
// MESSAGE TYPES
// ============================================================================

export type MessageType = 'whatsapp' | 'sms' | 'email';
export type MessagePriority = 'low' | 'normal' | 'high' | 'urgent';
export type MessageStatus = 'pending' | 'queued' | 'sent' | 'delivered' | 'failed' | 'read';

export interface BaseMessage {
  id: string;
  type: MessageType;
  priority: MessagePriority;
  recipient: Recipient;
  content: MessageContent;
  metadata?: Record<string, any>;
  scheduledAt?: Date;
  expiresAt?: Date;
  maxRetries?: number;
  fallbackEnabled?: boolean;
  trackingEnabled?: boolean;
}

export interface Recipient {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  whatsappNumber?: string;
  preferences?: {
    preferredChannel: MessageType;
    allowWhatsApp: boolean;
    allowSMS: boolean;
    allowEmail: boolean;
    timezone: string;
    language: string;
  };
}

export interface MessageContent {
  subject?: string;
  text: string;
  html?: string;
  template?: {
    name: string;
    variables: Record<string, any>;
  };
  attachments?: Attachment[];
  media?: MediaContent[];
}

export interface Attachment {
  filename: string;
  content: Buffer | string;
  contentType: string;
  size: number;
}

export interface MediaContent {
  type: 'image' | 'video' | 'audio' | 'document';
  url: string;
  caption?: string;
  filename?: string;
}

// ============================================================================
// DELIVERY TRACKING
// ============================================================================

export interface DeliveryStatus {
  messageId: string;
  status: MessageStatus;
  timestamp: Date;
  provider: string;
  providerId?: string;
  error?: string;
  metadata?: Record<string, any>;
}

export interface DeliveryReport {
  messageId: string;
  recipient: Recipient;
  attempts: DeliveryAttempt[];
  finalStatus: MessageStatus;
  deliveredAt?: Date;
  readAt?: Date;
  cost?: number;
  provider: string;
}

export interface DeliveryAttempt {
  id: string;
  type: MessageType;
  status: MessageStatus;
  timestamp: Date;
  provider: string;
  providerId?: string;
  error?: string;
  cost?: number;
  responseTime: number;
}

// ============================================================================
// CAMPAIGN TYPES
// ============================================================================

export interface Campaign {
  id: string;
  name: string;
  type: CampaignType;
  status: CampaignStatus;
  template: string;
  recipients: CampaignRecipient[];
  schedule: CampaignSchedule;
  settings: CampaignSettings;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CampaignType = 'marketing' | 'transactional' | 'reminder' | 'notification' | 'alert';
export type CampaignStatus = 'draft' | 'scheduled' | 'running' | 'paused' | 'completed' | 'failed';

export interface CampaignRecipient {
  recipient: Recipient;
  variables: Record<string, any>;
  status: 'pending' | 'sent' | 'failed';
  sentAt?: Date;
  messageId?: string;
}

export interface CampaignSchedule {
  type: 'immediate' | 'scheduled' | 'recurring';
  startAt?: Date;
  endAt?: Date;
  timezone: string;
  recurring?: {
    frequency: 'daily' | 'weekly' | 'monthly';
    interval: number;
    daysOfWeek?: number[];
    dayOfMonth?: number;
  };
}

export interface CampaignSettings {
  preferredChannel: MessageType;
  fallbackEnabled: boolean;
  fallbackDelay: number; // minutes
  batchSize: number;
  rateLimitPerMinute: number;
  trackingEnabled: boolean;
  unsubscribeEnabled: boolean;
}

// ============================================================================
// TEMPLATE TYPES
// ============================================================================

export interface MessageTemplate {
  id: string;
  name: string;
  type: MessageType;
  category: TemplateCategory;
  subject?: string;
  content: TemplateContent;
  variables: TemplateVariable[];
  approval: TemplateApproval;
  versions: TemplateVersion[];
  createdAt: Date;
  updatedAt: Date;
}

export type TemplateCategory = 
  | 'authentication'
  | 'marketing'
  | 'utility'
  | 'transactional'
  | 'reminder'
  | 'notification';

export interface TemplateContent {
  text: string;
  html?: string;
  whatsappBody?: string;
  smsBody?: string;
  emailBody?: string;
  header?: TemplateHeader;
  footer?: string;
  buttons?: TemplateButton[];
}

export interface TemplateHeader {
  type: 'text' | 'image' | 'video' | 'document';
  content: string;
}

export interface TemplateButton {
  type: 'url' | 'phone' | 'quick_reply';
  text: string;
  url?: string;
  phoneNumber?: string;
}

export interface TemplateVariable {
  name: string;
  type: 'text' | 'number' | 'date' | 'currency' | 'url';
  required: boolean;
  defaultValue?: string;
  validation?: string;
  description?: string;
}

export interface TemplateApproval {
  status: 'pending' | 'approved' | 'rejected';
  approvedBy?: string;
  approvedAt?: Date;
  rejectionReason?: string;
  whatsappStatus?: 'pending' | 'approved' | 'rejected';
}

export interface TemplateVersion {
  version: number;
  content: TemplateContent;
  createdAt: Date;
  isActive: boolean;
}

// ============================================================================
// CAMPAIGN TYPES
// ============================================================================

export interface CampaignConfig {
  id: string;
  name: string;
  type: 'marketing' | 'transactional' | 'reminder' | 'notification' | 'alert';
  template: {
    name: string;
    subject?: string;
    content: string;
    variables: Record<string, any>;
  };
  recipients: Recipient[];
  channels: MessageType[];
  scheduledAt?: Date;
  priority?: MessagePriority;
  fallbackEnabled?: boolean;
  trackingEnabled?: boolean;
}

export interface CampaignResult {
  campaignId: string;
  status: 'completed' | 'completed_with_errors' | 'failed' | 'cancelled';
  startTime: Date;
  endTime: Date;
  metrics: {
    totalRecipients: number;
    totalMessages: number;
    sentCount: number;
    failedCount: number;
    deliveryRate: number;
    channelBreakdown: Map<string, number>;
  };
  deliveryResults: Map<string, DeliveryStatus>;
  errors: string[];
}

export interface NotificationConfig {
  recipient: Recipient;
  channels: MessageType[];
  context: Record<string, any>;
}

// ============================================================================
// NOTIFICATION TYPES
// ============================================================================

export interface NotificationRule {
  id: string;
  name: string;
  event: NotificationEvent;
  conditions: NotificationCondition[];
  channels: MessageType[];
  template: string;
  recipients: NotificationRecipient[];
  enabled: boolean;
  priority: MessagePriority;
  rateLimiting: {
    enabled: boolean;
    maxPerHour: number;
    cooldownMinutes: number;
  };
}

export type NotificationEvent = 
  | 'payment_reminder'
  | 'payment_overdue'
  | 'payment_received'
  | 'approval_pending'
  | 'approval_approved'
  | 'approval_rejected'
  | 'order_confirmed'
  | 'order_shipped'
  | 'order_delivered'
  | 'invoice_generated'
  | 'quote_expires_soon'
  | 'low_inventory'
  | 'system_alert';

export interface NotificationCondition {
  field: string;
  operator: 'equals' | 'not_equals' | 'greater_than' | 'less_than' | 'contains' | 'in';
  value: any;
}

export interface NotificationRecipient {
  type: 'user' | 'role' | 'department' | 'custom';
  identifier: string;
  channels: MessageType[];
}

// ============================================================================
// REPORTING TYPES
// ============================================================================

export interface CommunicationReport {
  reportId: string;
  id: string;
  type: ReportType;
  period: ReportPeriod;
  filters: ReportFilters;
  data: ReportData;
  summary: {
    totalMessages: number;
    successfulDeliveries: number;
    failedDeliveries: number;
    deliveryRate: number;
    channelBreakdown: Map<string, number>;
    costBreakdown: Map<string, number>;
  };
  campaignMetrics: any[];
  topRecipients: any[];
  errorAnalysis: {
    commonErrors: any[];
    failuresByChannel: Map<string, number>;
    retryAnalysis: {
      totalRetries: number;
      successfulRetries: number;
      retrySuccessRate: number;
    };
  };
  recommendations: string[];
  generatedAt: Date;
  generatedBy: string;
}

export type ReportType = 
  | 'delivery_summary'
  | 'campaign_performance'
  | 'cost_analysis'
  | 'template_usage'
  | 'failure_analysis'
  | 'recipient_preferences';

export interface ReportPeriod {
  start: Date;
  end: Date;
  timezone?: string; // Add timezone property
  startDate?: Date; // Optional for compatibility
  endDate?: Date; // Optional for compatibility
}
  timezone: string;
}

export interface ReportFilters {
  messageTypes?: MessageType[];
  campaigns?: string[];
  templates?: string[];
  recipients?: string[];
  status?: MessageStatus[];
}

export interface ReportData {
  summary: ReportSummary;
  details: any[];
  charts: ChartData[];
}

export interface ReportSummary {
  totalMessages: number;
  delivered: number;
  failed: number;
  deliveryRate: number;
  totalCost: number;
  averageCost: number;
  averageDeliveryTime: number;
}

export interface ChartData {
  type: 'line' | 'bar' | 'pie' | 'doughnut';
  title: string;
  labels: string[];
  datasets: ChartDataset[];
}

export interface ChartDataset {
  label: string;
  data: number[];
  backgroundColor?: string[];
  borderColor?: string;
}

// ============================================================================
// ERROR TYPES
// ============================================================================

export interface CommunicationError extends Error {
  code: string;
  type: MessageType;
  provider: string;
  messageId?: string;
  retryable: boolean;
  originalError?: any;
}

// ============================================================================
// VALIDATION SCHEMAS
// ============================================================================

export const RecipientSchema = Joi.object({
  id: Joi.string().required(),
  name: Joi.string().required(),
  phone: Joi.string().pattern(/^\+[1-9]\d{1,14}$/),
  email: Joi.string().email(),
  whatsappNumber: Joi.string().pattern(/^\+[1-9]\d{1,14}$/),
  preferences: Joi.object({
    preferredChannel: Joi.string().valid('whatsapp', 'sms', 'email'),
    allowWhatsApp: Joi.boolean(),
    allowSMS: Joi.boolean(),
    allowEmail: Joi.boolean(),
    timezone: Joi.string(),
    language: Joi.string()
  })
});

export const MessageContentSchema = Joi.object({
  subject: Joi.string(),
  text: Joi.string().required(),
  html: Joi.string(),
  template: Joi.object({
    name: Joi.string().required(),
    variables: Joi.object()
  }),
  attachments: Joi.array().items(Joi.object({
    filename: Joi.string().required(),
    content: Joi.any().required(),
    contentType: Joi.string().required(),
    size: Joi.number().positive()
  })),
  media: Joi.array().items(Joi.object({
    type: Joi.string().valid('image', 'video', 'audio', 'document').required(),
    url: Joi.string().uri().required(),
    caption: Joi.string(),
    filename: Joi.string()
  }))
});

export const BaseMessageSchema = Joi.object({
  id: Joi.string().required(),
  type: Joi.string().valid('whatsapp', 'sms', 'email').required(),
  priority: Joi.string().valid('low', 'normal', 'high', 'urgent').default('normal'),
  recipient: RecipientSchema.required(),
  content: MessageContentSchema.required(),
  metadata: Joi.object(),
  scheduledAt: Joi.date(),
  expiresAt: Joi.date(),
  maxRetries: Joi.number().integer().min(0).max(10).default(3),
  fallbackEnabled: Joi.boolean().default(true),
  trackingEnabled: Joi.boolean().default(true)
});

export const CampaignSchema = Joi.object({
  id: Joi.string().required(),
  name: Joi.string().required(),
  type: Joi.string().valid('marketing', 'transactional', 'reminder', 'notification', 'alert').required(),
  template: Joi.string().required(),
  recipients: Joi.array().items(Joi.object({
    recipient: RecipientSchema.required(),
    variables: Joi.object()
  })).min(1).required(),
  schedule: Joi.object({
    type: Joi.string().valid('immediate', 'scheduled', 'recurring').required(),
    startAt: Joi.date(),
    endAt: Joi.date(),
    timezone: Joi.string().required()
  }).required(),
  settings: Joi.object({
    preferredChannel: Joi.string().valid('whatsapp', 'sms', 'email').required(),
    fallbackEnabled: Joi.boolean().default(true),
    fallbackDelay: Joi.number().integer().min(1).max(1440).default(5),
    batchSize: Joi.number().integer().min(1).max(1000).default(100),
    rateLimitPerMinute: Joi.number().integer().min(1).max(100).default(10),
    trackingEnabled: Joi.boolean().default(true),
    unsubscribeEnabled: Joi.boolean().default(true)
  }).required()
});
