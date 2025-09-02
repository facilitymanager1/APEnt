/**
 * Report Scheduler Service
 * Handles automatic execution and delivery of scheduled reports
 */

import cron from 'node-cron';
import { ScheduledReportTemplate, ReportExecutionResult } from '../types';
import { ReportGeneratorService } from './ReportGeneratorService';
import { CommunicationsService } from '@apent/communications';
import { logger } from '@apent/common';

interface ScheduledJob {
  id: string;
  template: ScheduledReportTemplate;
  job: cron.ScheduledTask;
  nextRun: Date;
  lastRun?: Date;
  status: 'active' | 'paused' | 'failed';
}

export class ReportSchedulerService {
  private scheduledJobs: Map<string, ScheduledJob> = new Map();
  private reportGenerator: ReportGeneratorService;
  private communicationsService: CommunicationsService;

  constructor(
    reportGenerator: ReportGeneratorService,
    communicationsService: CommunicationsService
  ) {
    this.reportGenerator = reportGenerator;
    this.communicationsService = communicationsService;
    this.initializeScheduler();
  }

  /**
   * Initialize the scheduler and load existing scheduled reports
   */
  private async initializeScheduler(): Promise<void> {
    try {
      logger.info('Initializing Report Scheduler Service');
      
      // Load scheduled templates from database
      const scheduledTemplates = await this.loadScheduledTemplates();
      
      // Register each template with the scheduler
      for (const template of scheduledTemplates) {
        await this.scheduleReport(template);
      }
      
      logger.info(`Report Scheduler initialized with ${scheduledTemplates.length} scheduled reports`);
    } catch (error) {
      logger.error('Failed to initialize Report Scheduler', error);
    }
  }

  /**
   * Schedule a report for automatic execution
   */
  async scheduleReport(template: ScheduledReportTemplate): Promise<void> {
    try {
      // Validate cron expression
      if (!cron.validate(template.schedule.expression)) {
        throw new Error(`Invalid cron expression: ${template.schedule.expression}`);
      }

      // Remove existing job if it exists
      if (this.scheduledJobs.has(template.id)) {
        await this.unscheduleReport(template.id);
      }

      // Create new cron job
      const job = cron.schedule(
        template.schedule.expression,
        async () => {
          await this.executeScheduledReport(template);
        },
        {
          scheduled: template.schedule.enabled,
          timezone: template.schedule.timezone
        }
      );

      // Calculate next run time
      const nextRun = this.getNextRunTime(template.schedule.expression, template.schedule.timezone);

      // Store job information
      const scheduledJob: ScheduledJob = {
        id: template.id,
        template,
        job,
        nextRun,
        status: template.schedule.enabled ? 'active' : 'paused'
      };

      this.scheduledJobs.set(template.id, scheduledJob);

      logger.info(`Scheduled report "${template.name}" (${template.id})`, {
        schedule: template.schedule.expression,
        nextRun: nextRun.toISOString(),
        enabled: template.schedule.enabled
      });

    } catch (error) {
      logger.error(`Failed to schedule report "${template.name}"`, error);
      throw error;
    }
  }

  /**
   * Execute a scheduled report
   */
  private async executeScheduledReport(template: ScheduledReportTemplate): Promise<void> {
    const jobId = `${template.id}-${Date.now()}`;
    
    try {
      logger.info(`Starting execution of scheduled report "${template.name}" (${template.id})`);

      // Update job status
      const job = this.scheduledJobs.get(template.id);
      if (job) {
        job.lastRun = new Date();
        job.status = 'active';
      }

      // Generate the report
      const executionResult = await this.reportGenerator.generateReport({
        templateId: template.id,
        parameters: this.buildParameters(template),
        format: ['pdf', 'excel'], // Generate both formats for email
        userId: 'system-scheduler',
        metadata: {
          executionType: 'scheduled',
          jobId,
          timestamp: new Date().toISOString()
        }
      });

      // Send email if delivery is configured
      if (template.delivery.email?.enabled) {
        await this.sendReportEmail(template, executionResult);
      }

      // Send webhook if configured
      if (template.delivery.webhook?.enabled) {
        await this.sendWebhookNotification(template, executionResult);
      }

      // Log successful execution
      logger.info(`Successfully executed scheduled report "${template.name}"`, {
        templateId: template.id,
        jobId,
        executionTime: executionResult.executionTimeMs,
        recordCount: executionResult.recordCount
      });

      // Update audit log
      await this.logExecution(template, executionResult, 'success');

    } catch (error) {
      logger.error(`Failed to execute scheduled report "${template.name}"`, error);

      // Update job status
      const job = this.scheduledJobs.get(template.id);
      if (job) {
        job.status = 'failed';
      }

      // Send failure notification
      await this.sendFailureNotification(template, error);

      // Log failed execution
      await this.logExecution(template, null, 'failed', error.message);
    }
  }

  /**
   * Send report via email
   */
  private async sendReportEmail(
    template: ScheduledReportTemplate,
    executionResult: ReportExecutionResult
  ): Promise<void> {
    try {
      const emailConfig = template.delivery.email!;
      const period = this.getCurrentPeriod();
      
      // Prepare email data
      const emailData = {
        ...this.extractEmailVariables(executionResult),
        period,
        generation_timestamp: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        next_report_date: this.getNextRunTime(template.schedule.expression, template.schedule.timezone)
          .toLocaleDateString('en-IN')
      };

      // Prepare attachments
      const attachments = emailConfig.attachments.map(attachment => ({
        filename: this.replacePlaceholders(attachment.filename, { period }),
        content: executionResult.files[attachment.format],
        contentType: this.getContentType(attachment.format)
      }));

      // Send email
      await this.communicationsService.sendEmail({
        to: emailConfig.recipients.to.map(r => r.email),
        cc: emailConfig.recipients.cc?.map(r => r.email) || [],
        bcc: emailConfig.recipients.bcc?.map(r => r.email) || [],
        subject: this.replacePlaceholders(emailConfig.subject, emailData),
        template: emailConfig.template,
        templateData: emailData,
        attachments,
        priority: emailConfig.priority
      });

      logger.info(`Email sent successfully for report "${template.name}"`, {
        recipients: emailConfig.recipients.to.length,
        attachments: attachments.length
      });

    } catch (error) {
      logger.error(`Failed to send email for report "${template.name}"`, error);
      
      // Retry if configured
      if (template.delivery.email!.deliveryOptions.retryAttempts > 0) {
        await this.retryEmailDelivery(template, executionResult);
      }
    }
  }

  /**
   * Send webhook notification
   */
  private async sendWebhookNotification(
    template: ScheduledReportTemplate,
    executionResult: ReportExecutionResult
  ): Promise<void> {
    try {
      const webhookConfig = template.delivery.webhook!;
      
      const payload = {
        reportId: template.id,
        reportName: template.name,
        executionId: executionResult.id,
        status: 'completed',
        timestamp: new Date().toISOString(),
        recordCount: executionResult.recordCount,
        executionTimeMs: executionResult.executionTimeMs,
        downloadUrls: executionResult.downloadUrls
      };

      await fetch(webhookConfig.url, {
        method: webhookConfig.method,
        headers: {
          'Content-Type': 'application/json',
          ...webhookConfig.headers
        },
        body: JSON.stringify(payload)
      });

      logger.info(`Webhook notification sent for report "${template.name}"`);

    } catch (error) {
      logger.error(`Failed to send webhook for report "${template.name}"`, error);
    }
  }

  /**
   * Unschedule a report
   */
  async unscheduleReport(templateId: string): Promise<void> {
    const job = this.scheduledJobs.get(templateId);
    if (job) {
      job.job.stop();
      job.job.destroy();
      this.scheduledJobs.delete(templateId);
      logger.info(`Unscheduled report with ID: ${templateId}`);
    }
  }

  /**
   * Get status of all scheduled reports
   */
  getScheduledReports(): ScheduledJob[] {
    return Array.from(this.scheduledJobs.values());
  }

  /**
   * Pause a scheduled report
   */
  async pauseReport(templateId: string): Promise<void> {
    const job = this.scheduledJobs.get(templateId);
    if (job) {
      job.job.stop();
      job.status = 'paused';
      logger.info(`Paused report with ID: ${templateId}`);
    }
  }

  /**
   * Resume a scheduled report
   */
  async resumeReport(templateId: string): Promise<void> {
    const job = this.scheduledJobs.get(templateId);
    if (job) {
      job.job.start();
      job.status = 'active';
      logger.info(`Resumed report with ID: ${templateId}`);
    }
  }

  /**
   * Load scheduled templates from database
   */
  private async loadScheduledTemplates(): Promise<ScheduledReportTemplate[]> {
    // This would typically load from database
    // For now, return the GST summary template
    const { MONTHLY_GST_SUMMARY_TEMPLATE } = await import('../templates/scheduled/MonthlyGSTSummaryTemplate');
    return [MONTHLY_GST_SUMMARY_TEMPLATE];
  }

  /**
   * Build parameters for report execution
   */
  private buildParameters(template: ScheduledReportTemplate): Record<string, any> {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

    return {
      startDate: lastMonth.toISOString().split('T')[0],
      endDate: lastMonthEnd.toISOString().split('T')[0],
      period: lastMonth.toISOString().slice(0, 7), // YYYY-MM format
      companyId: 1 // Default company
    };
  }

  /**
   * Get current period string (YYYY-MM)
   */
  private getCurrentPeriod(): string {
    const lastMonth = new Date();
    lastMonth.setMonth(lastMonth.getMonth() - 1);
    return lastMonth.toISOString().slice(0, 7);
  }

  /**
   * Replace placeholders in strings
   */
  private replacePlaceholders(template: string, data: Record<string, any>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return data[key] || match;
    });
  }

  /**
   * Extract variables for email template
   */
  private extractEmailVariables(executionResult: ReportExecutionResult): Record<string, any> {
    const data = executionResult.data;
    if (!data || data.length === 0) return {};

    const summary = data[0] || {};
    return {
      ...summary,
      // Add percentage calculations
      cgst_percentage: summary.total_cgst && summary.total_tax_collected ? 
        ((summary.total_cgst / summary.total_tax_collected) * 100).toFixed(1) : '0',
      sgst_percentage: summary.total_sgst && summary.total_tax_collected ? 
        ((summary.total_sgst / summary.total_tax_collected) * 100).toFixed(1) : '0',
      igst_percentage: summary.total_igst && summary.total_tax_collected ? 
        ((summary.total_igst / summary.total_tax_collected) * 100).toFixed(1) : '0',
      cess_percentage: summary.total_cess && summary.total_tax_collected ? 
        ((summary.total_cess / summary.total_tax_collected) * 100).toFixed(1) : '0',
      
      // Filing percentages
      gstr1_filing_percentage: summary.gstr1_filed_count && summary.total_invoices ? 
        ((summary.gstr1_filed_count / summary.total_invoices) * 100).toFixed(1) : '0',
      gstr3b_filing_percentage: summary.gstr3b_filed_count && summary.total_invoices ? 
        ((summary.gstr3b_filed_count / summary.total_invoices) * 100).toFixed(1) : '0',

      // Transaction distribution
      intrastate_percentage: summary.intrastate_taxable_amount && summary.total_taxable_amount ? 
        ((summary.intrastate_taxable_amount / summary.total_taxable_amount) * 100).toFixed(1) : '0',
      interstate_percentage: summary.interstate_taxable_amount && summary.total_taxable_amount ? 
        ((summary.interstate_taxable_amount / summary.total_taxable_amount) * 100).toFixed(1) : '0',
      
      // Export percentage
      export_percentage: summary.export_value && summary.total_invoice_value ? 
        ((summary.export_value / summary.total_invoice_value) * 100).toFixed(1) : '0'
    };
  }

  /**
   * Get content type for attachment format
   */
  private getContentType(format: string): string {
    const contentTypes = {
      pdf: 'application/pdf',
      excel: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      csv: 'text/csv',
      json: 'application/json'
    };
    return contentTypes[format] || 'application/octet-stream';
  }

  /**
   * Get next run time for cron expression
   */
  private getNextRunTime(expression: string, timezone: string): Date {
    // This is a simplified implementation
    // In production, use a proper cron parser like 'cron-parser'
    const now = new Date();
    const nextRun = new Date(now);
    nextRun.setMonth(nextRun.getMonth() + 1, 1);
    nextRun.setHours(9, 0, 0, 0);
    return nextRun;
  }

  /**
   * Send failure notification
   */
  private async sendFailureNotification(
    template: ScheduledReportTemplate,
    error: Error
  ): Promise<void> {
    try {
      const recipients = template.delivery.email?.deliveryOptions.failureNotification.recipients || [];
      if (recipients.length === 0) return;

      await this.communicationsService.sendEmail({
        to: recipients,
        subject: `ALERT: Scheduled Report Failed - ${template.name}`,
        template: 'report-failure-notification',
        templateData: {
          reportName: template.name,
          reportId: template.id,
          error: error.message,
          timestamp: new Date().toISOString(),
          nextRetry: 'Manual intervention required'
        },
        priority: 'high'
      });

    } catch (notificationError) {
      logger.error('Failed to send failure notification', notificationError);
    }
  }

  /**
   * Retry email delivery
   */
  private async retryEmailDelivery(
    template: ScheduledReportTemplate,
    executionResult: ReportExecutionResult
  ): Promise<void> {
    const maxRetries = template.delivery.email!.deliveryOptions.retryAttempts;
    const retryDelay = template.delivery.email!.deliveryOptions.retryDelay * 1000;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        await new Promise(resolve => setTimeout(resolve, retryDelay * attempt));
        await this.sendReportEmail(template, executionResult);
        logger.info(`Email delivery succeeded on retry ${attempt}/${maxRetries}`);
        return;
      } catch (error) {
        logger.warn(`Email delivery retry ${attempt}/${maxRetries} failed`, error);
      }
    }

    // All retries failed
    await this.sendFailureNotification(template, new Error('Email delivery failed after all retries'));
  }

  /**
   * Log execution results
   */
  private async logExecution(
    template: ScheduledReportTemplate,
    executionResult: ReportExecutionResult | null,
    status: 'success' | 'failed',
    errorMessage?: string
  ): Promise<void> {
    if (!template.advanced.auditLog.enabled) return;

    try {
      // This would typically save to database
      const logEntry = {
        templateId: template.id,
        templateName: template.name,
        executionTimestamp: new Date(),
        status,
        executionTimeMs: executionResult?.executionTimeMs || 0,
        recordCount: executionResult?.recordCount || 0,
        errorMessage,
        userId: 'system-scheduler'
      };

      logger.info('Execution logged', logEntry);
    } catch (error) {
      logger.error('Failed to log execution', error);
    }
  }

  /**
   * Shutdown scheduler gracefully
   */
  shutdown(): void {
    logger.info('Shutting down Report Scheduler Service');
    for (const job of this.scheduledJobs.values()) {
      job.job.stop();
      job.job.destroy();
    }
    this.scheduledJobs.clear();
  }
}
