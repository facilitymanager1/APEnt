// ============================================================================
// MAIN EXPORTS
// ============================================================================

export { CommunicationsService } from './services/CommunicationsService';
export { WhatsAppService } from './services/WhatsAppService';
export { SMSService } from './services/SMSService';
export { EmailService } from './services/EmailService';

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export * from './types';

// ============================================================================
// UTILITY EXPORTS
// ============================================================================

export { TemplateEngine } from './utils/TemplateEngine';

// ============================================================================
// TEMPLATE EXPORTS
// ============================================================================

export * from './templates';
export { templateRegistry, TemplateData } from './templates';
export { QueueManager } from './utils/QueueManager';
export { ConfigValidator } from './utils/ConfigValidator';

// ============================================================================
// DEFAULT EXPORT
// ============================================================================

export { CommunicationsService as default } from './services/CommunicationsService';
