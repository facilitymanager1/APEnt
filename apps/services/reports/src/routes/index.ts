import express from 'express';
import { logger } from '@apent/common';

// Import controllers
import { ReportTemplateController } from '../controllers/ReportTemplateController';
import { ReportExecutionController } from '../controllers/ReportExecutionController';
import { ReportScheduleController } from '../controllers/ReportScheduleController';
import { CoreTemplatesController } from '../controllers/CoreTemplatesController';

// Mock authentication middleware (replace with actual implementation)
const authenticateToken = (req: any, res: any, next: any) => {
  // This is a placeholder - implement actual JWT authentication
  req.user = {
    id: req.headers['x-user-id'] || 'user-123',
    email: req.headers['x-user-email'] || 'user@example.com',
    permissions: ['reports:read', 'reports:create', 'reports:update', 'reports:delete', 'reports:execute', 'reports:schedule', 'reports:preview', 'reports:archive', 'reports:metrics', 'reports:manage']
  };
  next();
};

export function setupRoutes(app: express.Application): void {
  const templateController = new ReportTemplateController();
  const executionController = new ReportExecutionController();
  const scheduleController = new ReportScheduleController();
  const coreTemplatesController = new CoreTemplatesController();

  // API prefix
  const apiPrefix = '/api/reports';

  // Template routes
  app.post(`${apiPrefix}/templates`, authenticateToken, templateController.createTemplate.bind(templateController));
  app.get(`${apiPrefix}/templates`, authenticateToken, templateController.getTemplates.bind(templateController));
  app.get(`${apiPrefix}/templates/categories`, authenticateToken, templateController.getTemplateCategories.bind(templateController));
  app.get(`${apiPrefix}/templates/:templateId`, authenticateToken, templateController.getTemplate.bind(templateController));
  app.put(`${apiPrefix}/templates/:templateId`, authenticateToken, templateController.updateTemplate.bind(templateController));
  app.delete(`${apiPrefix}/templates/:templateId`, authenticateToken, templateController.deleteTemplate.bind(templateController));
  app.post(`${apiPrefix}/templates/:templateId/preview`, authenticateToken, templateController.previewTemplate.bind(templateController));
  app.post(`${apiPrefix}/templates/:templateId/duplicate`, authenticateToken, templateController.duplicateTemplate.bind(templateController));
  app.post(`${apiPrefix}/templates/validate`, authenticateToken, templateController.validateTemplate.bind(templateController));

  // Execution routes
  app.post(`${apiPrefix}/execute`, authenticateToken, executionController.executeReport.bind(executionController));
  app.post(`${apiPrefix}/execute/bulk`, authenticateToken, executionController.bulkExecute.bind(executionController));
  app.get(`${apiPrefix}/executions`, authenticateToken, executionController.getExecutions.bind(executionController));
  app.get(`${apiPrefix}/executions/:executionId`, authenticateToken, executionController.getExecution.bind(executionController));
  app.post(`${apiPrefix}/executions/:executionId/cancel`, authenticateToken, executionController.cancelExecution.bind(executionController));
  app.post(`${apiPrefix}/executions/:executionId/retry`, authenticateToken, executionController.retryExecution.bind(executionController));
  app.get(`${apiPrefix}/templates/:templateId/executions`, authenticateToken, executionController.getExecutionHistory.bind(executionController));
  app.get(`${apiPrefix}/download/:resultId`, authenticateToken, executionController.downloadReport.bind(executionController));

  // Schedule routes
  app.post(`${apiPrefix}/schedules`, authenticateToken, scheduleController.createSchedule.bind(scheduleController));
  app.get(`${apiPrefix}/schedules`, authenticateToken, scheduleController.getSchedules.bind(scheduleController));
  app.get(`${apiPrefix}/schedules/upcoming`, authenticateToken, scheduleController.getUpcomingSchedules.bind(scheduleController));
  app.get(`${apiPrefix}/schedules/:scheduleId`, authenticateToken, scheduleController.getSchedule.bind(scheduleController));
  app.put(`${apiPrefix}/schedules/:scheduleId`, authenticateToken, scheduleController.updateSchedule.bind(scheduleController));
  app.post(`${apiPrefix}/schedules/:scheduleId/toggle`, authenticateToken, scheduleController.toggleSchedule.bind(scheduleController));
  app.post(`${apiPrefix}/schedules/:scheduleId/run`, authenticateToken, scheduleController.runScheduleNow.bind(scheduleController));
  app.get(`${apiPrefix}/schedules/:scheduleId/history`, authenticateToken, scheduleController.getScheduleHistory.bind(scheduleController));
  app.delete(`${apiPrefix}/schedules/:scheduleId`, authenticateToken, scheduleController.deleteSchedule.bind(scheduleController));
  app.post(`${apiPrefix}/schedules/validate-cron`, authenticateToken, scheduleController.validateCronExpression.bind(scheduleController));

  // Core Templates routes
  app.get(`${apiPrefix}/core-templates`, authenticateToken, coreTemplatesController.getCoreTemplates.bind(coreTemplatesController));
  app.get(`${apiPrefix}/core-templates/stats`, authenticateToken, coreTemplatesController.getTemplateStats.bind(coreTemplatesController));
  app.get(`${apiPrefix}/core-templates/categories`, authenticateToken, coreTemplatesController.getCategories.bind(coreTemplatesController));
  app.get(`${apiPrefix}/core-templates/search`, authenticateToken, coreTemplatesController.searchTemplates.bind(coreTemplatesController));
  app.get(`${apiPrefix}/core-templates/business/:type`, authenticateToken, coreTemplatesController.getBusinessTemplates.bind(coreTemplatesController));
  app.get(`${apiPrefix}/core-templates/category/:category`, authenticateToken, coreTemplatesController.getTemplatesByCategory.bind(coreTemplatesController));
  app.get(`${apiPrefix}/core-templates/:templateId`, authenticateToken, coreTemplatesController.getCoreTemplate.bind(coreTemplatesController));
  app.get(`${apiPrefix}/core-templates/:templateId/preview`, authenticateToken, coreTemplatesController.getTemplatePreview.bind(coreTemplatesController));

  // Metrics routes
  app.get(`${apiPrefix}/metrics`, authenticateToken, executionController.getMetrics.bind(executionController));

  // Archive routes (placeholder - would need ArchiveController)
  app.get(`${apiPrefix}/archives`, authenticateToken, (req, res) => {
    res.json({ success: true, data: [], message: 'Archive functionality available' });
  });

  // Catch all for unknown routes
  app.all(`${apiPrefix}/*`, (req, res) => {
    res.status(404).json({
      success: false,
      error: `Route not found: ${req.method} ${req.url}`,
      timestamp: new Date(),
      requestId: req.headers['x-request-id']
    });
  });

  logger.info('Routes setup completed', {
    templateRoutes: 9,
    executionRoutes: 8,
    scheduleRoutes: 10,
    coreTemplateRoutes: 8,
    totalRoutes: 35
  });
}
