import { v4 as uuidv4 } from 'uuid';
import * as cron from 'node-cron';
import { logger } from '@apent/common';
import { hasPermission } from '@apent/auth';
import { TemplateManager } from '../templates/TemplateManager';
import {
  ReportTemplate,
  ReportSchedule,
  ReportExecution,
  ReportResult,
  ReportArchive,
  ReportPreview,
  CreateReportTemplateRequest,
  UpdateReportTemplateRequest,
  CreateScheduleRequest,
  ExecuteReportRequest,
  PreviewReportRequest,
  ArchiveReportRequest,
  ExecutionStatus,
  ReportMetrics,
  OutputFormat,
  DeliveryChannel
} from '../types';
import { ReportTemplateRepository } from '../repositories/ReportTemplateRepository';
import { ReportScheduleRepository } from '../repositories/ReportScheduleRepository';
import { ReportExecutionRepository } from '../repositories/ReportExecutionRepository';
import { ReportArchiveRepository } from '../repositories/ReportArchiveRepository';
import { DataSourceService } from './DataSourceService';
import { ReportGeneratorService } from './ReportGeneratorService';
import { DeliveryService } from './DeliveryService';
import { ArchiveService } from './ArchiveService';

export class ReportService {
  private static instance: ReportService;
  private scheduledJobs: Map<string, cron.ScheduledTask> = new Map();
  
  constructor(
    private templateRepository: ReportTemplateRepository,
    private scheduleRepository: ReportScheduleRepository,
    private executionRepository: ReportExecutionRepository,
    private archiveRepository: ReportArchiveRepository,
    private dataSourceService: DataSourceService,
    private generatorService: ReportGeneratorService,
    private deliveryService: DeliveryService,
    private archiveService: ArchiveService
  ) {
    this.templateManager = TemplateManager.getInstance();
    this.initializeScheduler();
  }

  static getInstance(): ReportService {
    if (!ReportService.instance) {
      throw new Error('ReportService not initialized. Call initialize() first.');
    }
    return ReportService.instance;
  }

  static initialize(
    templateRepository: ReportTemplateRepository,
    scheduleRepository: ReportScheduleRepository,
    executionRepository: ReportExecutionRepository,
    archiveRepository: ReportArchiveRepository,
    dataSourceService: DataSourceService,
    generatorService: ReportGeneratorService,
    deliveryService: DeliveryService,
    archiveService: ArchiveService
  ): ReportService {
    ReportService.instance = new ReportService(
      templateRepository,
      scheduleRepository,
      executionRepository,
      archiveRepository,
      dataSourceService,
      generatorService,
      deliveryService,
      archiveService
    );
    return ReportService.instance;
  }

  // Template Management
  async createTemplate(request: CreateReportTemplateRequest, userId: string): Promise<ReportTemplate> {
    logger.info(`Creating report template: ${request.name}`, { userId });

    // Validate permissions
    if (!hasPermission(userId, 'reports:create')) {
      throw new Error('Insufficient permissions to create report templates');
    }

    const template: ReportTemplate = {
      id: uuidv4(),
      name: request.name,
      description: request.description,
      category: request.category,
      createdBy: userId,
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: true,
      permissions: request.permissions,
      fields: request.fields.map((field, index) => ({ ...field, id: uuidv4(), order: index })),
      filters: request.filters.map((filter, index) => ({ ...filter, id: uuidv4(), order: index })),
      grouping: request.grouping,
      sorting: request.sorting,
      formatting: request.formatting,
      metadata: request.metadata || {}
    };

    // Validate template structure
    await this.validateTemplate(template);

    const savedTemplate = await this.templateRepository.create(template);
    
    logger.info(`Report template created: ${savedTemplate.id}`, { templateId: savedTemplate.id, userId });
    return savedTemplate;
  }

  async updateTemplate(
    templateId: string, 
    request: UpdateReportTemplateRequest, 
    userId: string
  ): Promise<ReportTemplate> {
    logger.info(`Updating report template: ${templateId}`, { templateId, userId });

    const existingTemplate = await this.templateRepository.findById(templateId);
    if (!existingTemplate) {
      throw new Error('Report template not found');
    }

    // Check permissions
    if (!hasPermission(userId, 'reports:update') && existingTemplate.createdBy !== userId) {
      throw new Error('Insufficient permissions to update this report template');
    }

    const updatedTemplate: ReportTemplate = {
      ...existingTemplate,
      ...request,
      updatedAt: new Date(),
      fields: request.fields ? request.fields.map((field, index) => ({ 
        ...field, 
        id: field.id || uuidv4(), 
        order: index 
      })) : existingTemplate.fields,
      filters: request.filters ? request.filters.map((filter, index) => ({ 
        ...filter, 
        id: filter.id || uuidv4(), 
        order: index 
      })) : existingTemplate.filters
    };

    await this.validateTemplate(updatedTemplate);
    const savedTemplate = await this.templateRepository.update(templateId, updatedTemplate);

    logger.info(`Report template updated: ${templateId}`, { templateId, userId });
    return savedTemplate;
  }

  async getTemplate(templateId: string, userId: string): Promise<ReportTemplate | null> {
    const template = await this.templateRepository.findById(templateId);
    if (!template) {
      return null;
    }

    // Check role-based visibility
    if (!this.canAccessTemplate(template, userId)) {
      return null;
    }

    return template;
  }

  async getTemplates(
    userId: string, 
    category?: string, 
    isActive?: boolean,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{ templates: ReportTemplate[]; total: number }> {
    const filters: any = {};
    
    if (category) {
      filters.category = category;
    }
    
    if (isActive !== undefined) {
      filters.isActive = isActive;
    }

    const { templates, total } = await this.templateRepository.findMany(filters, page, pageSize);
    
    // Filter based on role-based visibility
    const accessibleTemplates = templates.filter(template => 
      this.canAccessTemplate(template, userId)
    );

    return { templates: accessibleTemplates, total };
  }

  async deleteTemplate(templateId: string, userId: string): Promise<void> {
    const template = await this.templateRepository.findById(templateId);
    if (!template) {
      throw new Error('Report template not found');
    }

    if (!hasPermission(userId, 'reports:delete') && template.createdBy !== userId) {
      throw new Error('Insufficient permissions to delete this report template');
    }

    // Check if template has active schedules
    const activeSchedules = await this.scheduleRepository.findByTemplateId(templateId, true);
    if (activeSchedules.length > 0) {
      throw new Error('Cannot delete template with active schedules. Disable schedules first.');
    }

    await this.templateRepository.delete(templateId);
    logger.info(`Report template deleted: ${templateId}`, { templateId, userId });
  }

  // Schedule Management
  async createSchedule(request: CreateScheduleRequest, userId: string): Promise<ReportSchedule> {
    logger.info(`Creating report schedule: ${request.name}`, { templateId: request.templateId, userId });

    if (!hasPermission(userId, 'reports:schedule')) {
      throw new Error('Insufficient permissions to create report schedules');
    }

    const template = await this.templateRepository.findById(request.templateId);
    if (!template) {
      throw new Error('Report template not found');
    }

    if (!this.canAccessTemplate(template, userId)) {
      throw new Error('Access denied to report template');
    }

    const schedule: ReportSchedule = {
      id: uuidv4(),
      templateId: request.templateId,
      name: request.name,
      description: request.description,
      frequency: request.frequency,
      cronExpression: request.cronExpression,
      timezone: request.timezone,
      parameters: request.parameters,
      outputFormats: request.outputFormats,
      deliveryChannels: request.deliveryChannels,
      isActive: true,
      nextRun: this.calculateNextRun(request.frequency, request.cronExpression, request.timezone),
      createdBy: userId,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const savedSchedule = await this.scheduleRepository.create(schedule);
    
    // Add to scheduler
    this.addToScheduler(savedSchedule);
    
    logger.info(`Report schedule created: ${savedSchedule.id}`, { scheduleId: savedSchedule.id, userId });
    return savedSchedule;
  }

  async updateSchedule(
    scheduleId: string, 
    request: Partial<CreateScheduleRequest>, 
    userId: string
  ): Promise<ReportSchedule> {
    const existingSchedule = await this.scheduleRepository.findById(scheduleId);
    if (!existingSchedule) {
      throw new Error('Report schedule not found');
    }

    if (!hasPermission(userId, 'reports:schedule') && existingSchedule.createdBy !== userId) {
      throw new Error('Insufficient permissions to update this report schedule');
    }

    const updatedSchedule: ReportSchedule = {
      ...existingSchedule,
      ...request,
      updatedAt: new Date(),
      nextRun: request.frequency || request.cronExpression ? 
        this.calculateNextRun(
          request.frequency || existingSchedule.frequency, 
          request.cronExpression || existingSchedule.cronExpression, 
          request.timezone || existingSchedule.timezone
        ) : existingSchedule.nextRun
    };

    const savedSchedule = await this.scheduleRepository.update(scheduleId, updatedSchedule);
    
    // Update scheduler
    this.removeFromScheduler(scheduleId);
    if (savedSchedule.isActive) {
      this.addToScheduler(savedSchedule);
    }

    logger.info(`Report schedule updated: ${scheduleId}`, { scheduleId, userId });
    return savedSchedule;
  }

  async getSchedule(scheduleId: string, userId: string): Promise<ReportSchedule | null> {
    const schedule = await this.scheduleRepository.findById(scheduleId);
    if (!schedule) {
      return null;
    }

    // Check template access
    const template = await this.templateRepository.findById(schedule.templateId);
    if (!template || !this.canAccessTemplate(template, userId)) {
      return null;
    }

    return schedule;
  }

  async getSchedules(
    userId: string,
    templateId?: string,
    isActive?: boolean,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{ schedules: ReportSchedule[]; total: number }> {
    const filters: any = {};
    
    if (templateId) {
      filters.templateId = templateId;
    }
    
    if (isActive !== undefined) {
      filters.isActive = isActive;
    }

    const { schedules, total } = await this.scheduleRepository.findMany(filters, page, pageSize);
    
    // Filter based on template access
    const accessibleSchedules = [];
    for (const schedule of schedules) {
      const template = await this.templateRepository.findById(schedule.templateId);
      if (template && this.canAccessTemplate(template, userId)) {
        accessibleSchedules.push(schedule);
      }
    }

    return { schedules: accessibleSchedules, total };
  }

  async toggleSchedule(scheduleId: string, isActive: boolean, userId: string): Promise<ReportSchedule> {
    const schedule = await this.scheduleRepository.findById(scheduleId);
    if (!schedule) {
      throw new Error('Report schedule not found');
    }

    if (!hasPermission(userId, 'reports:schedule') && schedule.createdBy !== userId) {
      throw new Error('Insufficient permissions to modify this report schedule');
    }

    const updatedSchedule = await this.scheduleRepository.update(scheduleId, {
      ...schedule,
      isActive,
      updatedAt: new Date()
    });

    // Update scheduler
    if (isActive) {
      this.addToScheduler(updatedSchedule);
    } else {
      this.removeFromScheduler(scheduleId);
    }

    logger.info(`Report schedule ${isActive ? 'activated' : 'deactivated'}: ${scheduleId}`, { scheduleId, userId });
    return updatedSchedule;
  }

  async deleteSchedule(scheduleId: string, userId: string): Promise<void> {
    const schedule = await this.scheduleRepository.findById(scheduleId);
    if (!schedule) {
      throw new Error('Report schedule not found');
    }

    if (!hasPermission(userId, 'reports:schedule') && schedule.createdBy !== userId) {
      throw new Error('Insufficient permissions to delete this report schedule');
    }

    await this.scheduleRepository.delete(scheduleId);
    this.removeFromScheduler(scheduleId);
    
    logger.info(`Report schedule deleted: ${scheduleId}`, { scheduleId, userId });
  }

  // Report Execution
  async executeReport(request: ExecuteReportRequest, userId: string): Promise<ReportExecution> {
    logger.info(`Executing report: ${request.templateId}`, { templateId: request.templateId, userId });

    const template = await this.templateRepository.findById(request.templateId);
    if (!template) {
      throw new Error('Report template not found');
    }

    if (!this.canAccessTemplate(template, userId)) {
      throw new Error('Access denied to report template');
    }

    if (!hasPermission(userId, 'reports:execute')) {
      throw new Error('Insufficient permissions to execute reports');
    }

    const execution: ReportExecution = {
      id: uuidv4(),
      templateId: request.templateId,
      executedBy: userId,
      startTime: new Date(),
      status: 'pending' as ExecutionStatus,
      parameters: request.parameters,
      outputFormats: request.outputFormats,
      deliveryChannels: request.deliveryChannels || [],
      results: [],
      metadata: {
        priority: request.priority || 'normal'
      }
    };

    const savedExecution = await this.executionRepository.create(execution);
    
    // Execute asynchronously
    this.performExecution(savedExecution.id, template);
    
    logger.info(`Report execution started: ${savedExecution.id}`, { executionId: savedExecution.id, userId });
    return savedExecution;
  }

  async getExecution(executionId: string, userId: string): Promise<ReportExecution | null> {
    const execution = await this.executionRepository.findById(executionId);
    if (!execution) {
      return null;
    }

    // Check template access
    const template = await this.templateRepository.findById(execution.templateId);
    if (!template || !this.canAccessTemplate(template, userId)) {
      return null;
    }

    return execution;
  }

  async getExecutions(
    userId: string,
    templateId?: string,
    status?: ExecutionStatus,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{ executions: ReportExecution[]; total: number }> {
    const filters: any = {};
    
    if (templateId) {
      filters.templateId = templateId;
    }
    
    if (status) {
      filters.status = status;
    }

    const { executions, total } = await this.executionRepository.findMany(filters, page, pageSize);
    
    // Filter based on template access
    const accessibleExecutions = [];
    for (const execution of executions) {
      const template = await this.templateRepository.findById(execution.templateId);
      if (template && this.canAccessTemplate(template, userId)) {
        accessibleExecutions.push(execution);
      }
    }

    return { executions: accessibleExecutions, total };
  }

  async cancelExecution(executionId: string, userId: string): Promise<void> {
    const execution = await this.executionRepository.findById(executionId);
    if (!execution) {
      throw new Error('Report execution not found');
    }

    if (execution.executedBy !== userId && !hasPermission(userId, 'reports:manage')) {
      throw new Error('Insufficient permissions to cancel this execution');
    }

    if (!['pending', 'running'].includes(execution.status)) {
      throw new Error('Cannot cancel completed execution');
    }

    await this.executionRepository.update(executionId, {
      ...execution,
      status: 'cancelled' as ExecutionStatus,
      endTime: new Date()
    });

    logger.info(`Report execution cancelled: ${executionId}`, { executionId, userId });
  }

  // Preview
  async previewReport(request: PreviewReportRequest, userId: string): Promise<ReportPreview> {
    logger.info(`Generating report preview: ${request.templateId}`, { templateId: request.templateId, userId });

    const template = await this.templateRepository.findById(request.templateId);
    if (!template) {
      throw new Error('Report template not found');
    }

    if (!this.canAccessTemplate(template, userId)) {
      throw new Error('Access denied to report template');
    }

    if (!hasPermission(userId, 'reports:preview')) {
      throw new Error('Insufficient permissions to preview reports');
    }

    // Get sample data
    const sampleData = await this.dataSourceService.getSampleData(
      template,
      request.parameters,
      request.limit || 50
    );

    const preview: ReportPreview = {
      templateId: request.templateId,
      parameters: request.parameters,
      sampleData: sampleData.data,
      totalRows: sampleData.totalRows,
      columns: template.fields.map(field => ({
        field: field.name,
        displayName: field.displayName,
        dataType: field.dataType,
        sampleValues: sampleData.data.slice(0, 5).map(row => row[field.name])
      })),
      generatedAt: new Date()
    };

    logger.info(`Report preview generated: ${request.templateId}`, { templateId: request.templateId, userId });
    return preview;
  }

  // Archive Management
  async archiveReport(request: ArchiveReportRequest, userId: string): Promise<ReportArchive> {
    logger.info(`Archiving report: ${request.executionId}`, { executionId: request.executionId, userId });

    const execution = await this.executionRepository.findById(request.executionId);
    if (!execution) {
      throw new Error('Report execution not found');
    }

    if (!hasPermission(userId, 'reports:archive')) {
      throw new Error('Insufficient permissions to archive reports');
    }

    const archive = await this.archiveService.archiveExecution(execution, request.retentionPeriod);
    
    logger.info(`Report archived: ${archive.id}`, { archiveId: archive.id, userId });
    return archive;
  }

  async getMetrics(userId: string): Promise<ReportMetrics> {
    if (!hasPermission(userId, 'reports:metrics')) {
      throw new Error('Insufficient permissions to view report metrics');
    }

    return await this.executionRepository.getMetrics();
  }

  // Private methods
  private async validateTemplate(template: ReportTemplate): Promise<void> {
    // Validate fields
    if (!template.fields || template.fields.length === 0) {
      throw new Error('Report template must have at least one field');
    }

    // Validate data sources
    for (const field of template.fields) {
      if (field.source) {
        await this.dataSourceService.validateDataSource(field.source);
      }
    }

    // Validate filters
    for (const filter of template.filters) {
      const field = template.fields.find(f => f.name === filter.field);
      if (!field) {
        throw new Error(`Filter references non-existent field: ${filter.field}`);
      }
    }

    // Validate grouping
    for (const group of template.grouping) {
      const field = template.fields.find(f => f.name === group.field);
      if (!field) {
        throw new Error(`Grouping references non-existent field: ${group.field}`);
      }
    }

    // Validate sorting
    for (const sort of template.sorting) {
      const field = template.fields.find(f => f.name === sort.field);
      if (!field) {
        throw new Error(`Sorting references non-existent field: ${sort.field}`);
      }
    }
  }

  private canAccessTemplate(template: ReportTemplate, userId: string): boolean {
    // Check if user has required permissions
    if (template.permissions && template.permissions.length > 0) {
      return template.permissions.some(permission => hasPermission(userId, permission));
    }

    // If no specific permissions, allow access to creator and users with general reports access
    return template.createdBy === userId || hasPermission(userId, 'reports:read');
  }

  private async performExecution(executionId: string, template: ReportTemplate): Promise<void> {
    try {
      // Update status to running
      await this.executionRepository.update(executionId, {
        status: 'running' as ExecutionStatus
      });

      const execution = await this.executionRepository.findById(executionId);
      if (!execution) {
        throw new Error('Execution not found');
      }

      // Get data
      const data = await this.dataSourceService.getData(template, execution.parameters);

      // Generate reports in requested formats
      const results: ReportResult[] = [];
      for (const format of execution.outputFormats) {
        try {
          const result = await this.generatorService.generateReport(
            template,
            data,
            format,
            execution.parameters
          );
          results.push(result);
        } catch (error) {
          logger.error(`Failed to generate ${format} report: ${error.message}`, { 
            executionId,
            format,
            error: error.message 
          });
        }
      }

      // Deliver reports
      if (execution.deliveryChannels && execution.deliveryChannels.length > 0) {
        for (const result of results) {
          for (const channel of execution.deliveryChannels) {
            try {
              await this.deliveryService.deliver(result, channel);
              result.deliveryStatus = 'delivered';
            } catch (error) {
              logger.error(`Failed to deliver report: ${error.message}`, { 
                executionId,
                resultId: result.id,
                channel: channel.type,
                error: error.message 
              });
              result.deliveryStatus = 'failed';
            }
          }
        }
      }

      // Update execution with results
      await this.executionRepository.update(executionId, {
        status: 'completed' as ExecutionStatus,
        endTime: new Date(),
        results
      });

      logger.info(`Report execution completed: ${executionId}`, { executionId });

    } catch (error) {
      logger.error(`Report execution failed: ${error.message}`, { executionId, error: error.message });
      
      await this.executionRepository.update(executionId, {
        status: 'failed' as ExecutionStatus,
        endTime: new Date(),
        errorMessage: error.message
      });
    }
  }

  private initializeScheduler(): void {
    // Load and schedule all active schedules on startup
    this.loadActiveSchedules();
    
    // Schedule cleanup job for archived reports
    cron.schedule('0 2 * * *', () => {
      this.cleanupArchivedReports();
    });
  }

  private async loadActiveSchedules(): Promise<void> {
    try {
      const { schedules } = await this.scheduleRepository.findMany({ isActive: true });
      for (const schedule of schedules) {
        this.addToScheduler(schedule);
      }
      logger.info(`Loaded ${schedules.length} active report schedules`);
    } catch (error) {
      logger.error(`Failed to load active schedules: ${error.message}`);
    }
  }

  private addToScheduler(schedule: ReportSchedule): void {
    if (this.scheduledJobs.has(schedule.id)) {
      this.removeFromScheduler(schedule.id);
    }

    let cronExpression: string;
    if (schedule.cronExpression) {
      cronExpression = schedule.cronExpression;
    } else {
      cronExpression = this.frequencyToCron(schedule.frequency);
    }

    const task = cron.schedule(cronExpression, async () => {
      await this.executeScheduledReport(schedule.id);
    }, {
      scheduled: true,
      timezone: schedule.timezone
    });

    this.scheduledJobs.set(schedule.id, task);
    logger.info(`Added report schedule to scheduler: ${schedule.id}`, { 
      scheduleId: schedule.id, 
      cronExpression 
    });
  }

  private removeFromScheduler(scheduleId: string): void {
    const task = this.scheduledJobs.get(scheduleId);
    if (task) {
      task.stop();
      task.destroy();
      this.scheduledJobs.delete(scheduleId);
      logger.info(`Removed report schedule from scheduler: ${scheduleId}`, { scheduleId });
    }
  }

  private async executeScheduledReport(scheduleId: string): Promise<void> {
    try {
      const schedule = await this.scheduleRepository.findById(scheduleId);
      if (!schedule || !schedule.isActive) {
        logger.warn(`Scheduled report not found or inactive: ${scheduleId}`);
        return;
      }

      const template = await this.templateRepository.findById(schedule.templateId);
      if (!template) {
        logger.error(`Template not found for scheduled report: ${schedule.templateId}`);
        return;
      }

      // Create execution record
      const execution: ReportExecution = {
        id: uuidv4(),
        templateId: schedule.templateId,
        scheduleId: schedule.id,
        executedBy: schedule.createdBy,
        startTime: new Date(),
        status: 'pending' as ExecutionStatus,
        parameters: schedule.parameters,
        outputFormats: schedule.outputFormats,
        deliveryChannels: schedule.deliveryChannels,
        results: [],
        metadata: { scheduled: true }
      };

      const savedExecution = await this.executionRepository.create(execution);
      
      // Update schedule's last run and next run
      await this.scheduleRepository.update(scheduleId, {
        ...schedule,
        lastRun: new Date(),
        nextRun: this.calculateNextRun(schedule.frequency, schedule.cronExpression, schedule.timezone)
      });

      // Execute the report
      await this.performExecution(savedExecution.id, template);

      logger.info(`Scheduled report executed: ${scheduleId}`, { 
        scheduleId, 
        executionId: savedExecution.id 
      });

    } catch (error) {
      logger.error(`Failed to execute scheduled report: ${error.message}`, { 
        scheduleId, 
        error: error.message 
      });
    }
  }

  private calculateNextRun(frequency: string, cronExpression?: string, timezone?: string): Date {
    // Implementation for calculating next run time based on frequency or cron expression
    const now = new Date();
    
    if (cronExpression) {
      // Use cron-parser or similar library to calculate next run
      // For now, return a simple calculation
      return new Date(now.getTime() + 24 * 60 * 60 * 1000); // Tomorrow
    }

    switch (frequency) {
      case 'daily':
        return new Date(now.getTime() + 24 * 60 * 60 * 1000);
      case 'weekly':
        return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      case 'monthly':
        return new Date(now.getFullYear(), now.getMonth() + 1, now.getDate());
      case 'quarterly':
        return new Date(now.getFullYear(), now.getMonth() + 3, now.getDate());
      case 'yearly':
        return new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
      default:
        return new Date(now.getTime() + 24 * 60 * 60 * 1000);
    }
  }

  private frequencyToCron(frequency: string): string {
    switch (frequency) {
      case 'daily':
        return '0 9 * * *'; // 9 AM daily
      case 'weekly':
        return '0 9 * * 1'; // 9 AM every Monday
      case 'monthly':
        return '0 9 1 * *'; // 9 AM on 1st of each month
      case 'quarterly':
        return '0 9 1 */3 *'; // 9 AM on 1st of every 3rd month
      case 'yearly':
        return '0 9 1 1 *'; // 9 AM on January 1st
      default:
        return '0 9 * * *'; // Default to daily
    }
  }

  private async cleanupArchivedReports(): Promise<void> {
    try {
      const expiredArchives = await this.archiveRepository.findExpired();
      for (const archive of expiredArchives) {
        await this.archiveService.deleteArchive(archive.id);
      }
      logger.info(`Cleaned up ${expiredArchives.length} expired archived reports`);
    } catch (error) {
      logger.error(`Failed to cleanup archived reports: ${error.message}`);
    }
  }
}
