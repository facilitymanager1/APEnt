import { CommunicationConfig } from '../types';

// Temporary logger implementation until @apent/common is available
const logger = {
  info: (message: string, meta?: any) => console.log(`[INFO] ${message}`, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[DEBUG] ${message}`, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[WARN] ${message}`, meta || ''),
  error: (message: string, meta?: any) => console.error(`[ERROR] ${message}`, meta || '')
};

/**
 * Simple Template Engine for rendering dynamic content
 * Uses basic string interpolation for now (can be upgraded to Handlebars later)
 */
export class TemplateEngine {
  private templates: Map<string, string> = new Map();
  private config: CommunicationConfig['templates'];

  constructor(config: CommunicationConfig['templates']) {
    this.config = config;
  }

  // ============================================================================
  // TEMPLATE REGISTRATION
  // ============================================================================

  /**
   * Register a template with the engine
   */
  registerTemplate(name: string, source: string): void {
    try {
      this.templates.set(name, source);
      logger.debug('Template registered', { name });
    } catch (error) {
      logger.error('Failed to register template', { name, error });
      throw new Error(`Template registration failed for ${name}: ${error}`);
    }
  }

  /**
   * Register multiple templates at once
   */
  registerTemplates(templates: Record<string, string>): void {
    for (const [name, source] of Object.entries(templates)) {
      this.registerTemplate(name, source);
    }
  }

  // ============================================================================
  // TEMPLATE RENDERING
  // ============================================================================

  /**
   * Render a template with variables using simple string interpolation
   */
  render(templateName: string, variables: Record<string, any>): string {
    const template = this.templates.get(templateName);
    
    if (!template) {
      throw new Error(`Template not found: ${templateName}`);
    }

    try {
      // Add common variables
      const context = {
        ...variables,
        timestamp: new Date().toISOString(),
        date: new Date().toLocaleDateString(),
        time: new Date().toLocaleTimeString()
      };

      return this.interpolateString(template, context);
    } catch (error) {
      logger.error('Template rendering failed', { templateName, error });
      throw new Error(`Template rendering failed for ${templateName}: ${error}`);
    }
  }

  /**
   * Simple string interpolation
   */
  private interpolateString(template: string, variables: Record<string, any>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
      const value = variables[varName];
      
      if (value === undefined || value === null) {
        return match; // Keep placeholder if variable not found
      }
      
      // Format based on type
      if (typeof value === 'number' && varName.toLowerCase().includes('amount')) {
        return this.formatCurrency(value);
      }
      
      if (value instanceof Date) {
        return value.toLocaleDateString();
      }
      
      return String(value);
    });
  }

  /**
   * Render template for specific channel
   */
  renderForChannel(
    templateName: string, 
    channel: 'whatsapp' | 'sms' | 'email',
    variables: Record<string, any>
  ): { subject?: string; content: string } {
    const channelTemplate = `${templateName}_${channel}`;
    
    // Try channel-specific template first
    if (this.templates.has(channelTemplate)) {
      return {
        content: this.render(channelTemplate, variables)
      };
    }

    // Fall back to general template
    const content = this.render(templateName, variables);
    
    // For email, try to extract subject from content
    if (channel === 'email') {
      const lines = content.split('\n');
      const subjectLine = lines.find(line => line.startsWith('Subject:'));
      
      if (subjectLine) {
        return {
          subject: subjectLine.replace('Subject:', '').trim(),
          content: lines.filter(line => !line.startsWith('Subject:')).join('\n').trim()
        };
      }
    }

    return { content };
  }

  // ============================================================================
  // TEMPLATE VALIDATION
  // ============================================================================

  /**
   * Validate template syntax
   */
  validateTemplate(source: string): { valid: boolean; error?: string } {
    try {
      // Check for balanced braces
      const openBraces = (source.match(/\{\{/g) || []).length;
      const closeBraces = (source.match(/\}\}/g) || []).length;
      
      if (openBraces !== closeBraces) {
        return { valid: false, error: 'Mismatched template braces' };
      }
      
      return { valid: true };
    } catch (error) {
      return { 
        valid: false, 
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * Extract variables from template
   */
  extractVariables(source: string): string[] {
    const variablePattern = /\{\{(\w+)\}\}/g;
    const variables = new Set<string>();
    let match;

    while ((match = variablePattern.exec(source)) !== null) {
      variables.add(match[1]);
    }

    return Array.from(variables);
  }

  // ============================================================================
  // TEMPLATE MANAGEMENT
  // ============================================================================

  /**
   * Get list of registered templates
   */
  getTemplateNames(): string[] {
    return Array.from(this.templates.keys());
  }

  /**
   * Check if template exists
   */
  hasTemplate(name: string): boolean {
    return this.templates.has(name);
  }

  /**
   * Remove template
   */
  removeTemplate(name: string): boolean {
    return this.templates.delete(name);
  }

  /**
   * Clear all templates
   */
  clearTemplates(): void {
    this.templates.clear();
  }

  // ============================================================================
  // HELPER FUNCTIONS
  // ============================================================================

  /**
   * Format currency values
   */
  private formatCurrency(amount: number, currency = 'INR'): string {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency
    }).format(amount);
  }

  // ============================================================================
  // PRECOMPILED TEMPLATES
  // ============================================================================

  /**
   * Load common templates
   */
  loadCommonTemplates(): void {
    const commonTemplates = {
      // Payment reminder templates
      payment_reminder_whatsapp: `🔔 *Payment Reminder*

Dear {{name}},

Your payment of *₹{{amount}}* is due on *{{dueDate}}*.

Invoice: {{invoiceNumber}}
Due Amount: ₹{{amount}}

Please make the payment to avoid any late fees.

Thank you!`,

      payment_reminder_sms: `Payment Reminder: Dear {{name}}, your payment of Rs.{{amount}} for invoice {{invoiceNumber}} is due on {{dueDate}}. Please pay to avoid late fees.`,

      payment_reminder_email: `Subject: Payment Reminder - Invoice {{invoiceNumber}}

Dear {{name}},

This is a friendly reminder that your payment of ₹{{amount}} is due on {{dueDate}}.

Invoice Details:
- Invoice Number: {{invoiceNumber}}
- Due Date: {{dueDate}}
- Amount Due: ₹{{amount}}

If you have already made the payment, please ignore this reminder.

Thank you for your business!

Best regards,
{{companyName}}`,

      // Approval notification templates
      approval_required_whatsapp: `⚠️ *Approval Required*

Dear {{name}},

A {{requestType}} requires your approval.

Request ID: {{requestId}}
Submitted by: {{submittedBy}}
Amount: ₹{{amount}}

Description: {{description}}

Please review and approve at your earliest convenience.`,

      approval_required_sms: `Approval Required: {{requestType}} ({{requestId}}) needs your approval. Amount: Rs.{{amount}}. Please review in the system.`,

      approval_required_email: `Subject: Approval Required - {{requestType}} {{requestId}}

Dear {{name}},

A {{requestType}} has been submitted and requires your approval.

Request Details:
- Request ID: {{requestId}}
- Type: {{requestType}}
- Submitted By: {{submittedBy}}
- Submitted On: {{submittedAt}}
- Amount: ₹{{amount}}

Description:
{{description}}

Please review this request at your earliest convenience.

Best regards,
System Administrator`
    };

    this.registerTemplates(commonTemplates);
    logger.info('Common templates loaded', { count: Object.keys(commonTemplates).length });
  }
}
