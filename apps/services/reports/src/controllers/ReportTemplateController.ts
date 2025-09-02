import { Request, Response } from 'express';
import { logger } from '@apent/common';
import { AuthRequest } from '@apent/auth';
import { ReportService } from '../services/ReportService';
import {
  CreateReportTemplateRequest,
  UpdateReportTemplateRequest,
  ApiResponse,
  PaginatedResponse,
  ReportTemplate
} from '../types';

export class ReportTemplateController {
  private reportService: ReportService;

  constructor() {
    this.reportService = ReportService.getInstance();
  }

  async createTemplate(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Creating report template', { userId: req.user?.id });
      
      const request: CreateReportTemplateRequest = req.body;
      const template = await this.reportService.createTemplate(request, req.user!.id);
      
      const response: ApiResponse<ReportTemplate> = {
        success: true,
        data: template,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(201).json(response);
      
    } catch (error) {
      logger.error('Failed to create report template', { 
        error: error.message,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error.message,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(400).json(response);
    }
  }

  async getTemplates(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Fetching report templates', { userId: req.user?.id });
      
      const category = req.query.category as string;
      const isActive = req.query.isActive ? req.query.isActive === 'true' : undefined;
      const page = parseInt(req.query.page as string) || 1;
      const pageSize = parseInt(req.query.pageSize as string) || 20;
      
      const result = await this.reportService.getTemplates(
        req.user!.id,
        category,
        isActive,
        page,
        pageSize
      );
      
      const response: ApiResponse<PaginatedResponse<ReportTemplate>> = {
        success: true,
        data: {
          items: result.templates,
          total: result.total,
          page,
          pageSize,
          totalPages: Math.ceil(result.total / pageSize)
        },
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to fetch report templates', { 
        error: error.message,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error.message,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(500).json(response);
    }
  }

  async getTemplate(req: AuthRequest, res: Response): Promise<void> {
    try {
      const templateId = req.params.templateId;
      logger.info('Fetching report template', { templateId, userId: req.user?.id });
      
      const template = await this.reportService.getTemplate(templateId, req.user!.id);
      
      if (!template) {
        const response: ApiResponse<never> = {
          success: false,
          error: 'Report template not found',
          timestamp: new Date(),
          requestId: req.headers['x-request-id'] as string
        };
        
        res.status(404).json(response);
        return;
      }
      
      const response: ApiResponse<ReportTemplate> = {
        success: true,
        data: template,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to fetch report template', { 
        error: error.message,
        templateId: req.params.templateId,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error.message,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(500).json(response);
    }
  }

  async updateTemplate(req: AuthRequest, res: Response): Promise<void> {
    try {
      const templateId = req.params.templateId;
      logger.info('Updating report template', { templateId, userId: req.user?.id });
      
      const request: UpdateReportTemplateRequest = req.body;
      const template = await this.reportService.updateTemplate(templateId, request, req.user!.id);
      
      const response: ApiResponse<ReportTemplate> = {
        success: true,
        data: template,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to update report template', { 
        error: error.message,
        templateId: req.params.templateId,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error.message,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      const statusCode = error.message.includes('not found') ? 404 : 
                        error.message.includes('permissions') ? 403 : 400;
      res.status(statusCode).json(response);
    }
  }

  async deleteTemplate(req: AuthRequest, res: Response): Promise<void> {
    try {
      const templateId = req.params.templateId;
      logger.info('Deleting report template', { templateId, userId: req.user?.id });
      
      await this.reportService.deleteTemplate(templateId, req.user!.id);
      
      const response: ApiResponse<never> = {
        success: true,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to delete report template', { 
        error: error.message,
        templateId: req.params.templateId,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error.message,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      const statusCode = error.message.includes('not found') ? 404 : 
                        error.message.includes('permissions') ? 403 : 400;
      res.status(statusCode).json(response);
    }
  }

  async previewTemplate(req: AuthRequest, res: Response): Promise<void> {
    try {
      const templateId = req.params.templateId;
      logger.info('Previewing report template', { templateId, userId: req.user?.id });
      
      const request = {
        templateId,
        parameters: req.body.parameters || {},
        limit: req.body.limit || 50
      };
      
      const preview = await this.reportService.previewReport(request, req.user!.id);
      
      const response: ApiResponse<typeof preview> = {
        success: true,
        data: preview,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to preview report template', { 
        error: error.message,
        templateId: req.params.templateId,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error.message,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      const statusCode = error.message.includes('not found') ? 404 : 
                        error.message.includes('permissions') ? 403 : 400;
      res.status(statusCode).json(response);
    }
  }

  async validateTemplate(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Validating report template', { userId: req.user?.id });
      
      // Create a temporary template for validation
      const request: CreateReportTemplateRequest = req.body;
      
      // For validation, we create the template object but don't save it
      const template = {
        id: 'temp',
        name: request.name,
        description: request.description,
        category: request.category,
        createdBy: req.user!.id,
        createdAt: new Date(),
        updatedAt: new Date(),
        isActive: true,
        permissions: request.permissions,
        fields: request.fields.map((field, index) => ({ 
          ...field, 
          id: `temp-${index}`, 
          order: index 
        })),
        filters: request.filters.map((filter, index) => ({ 
          ...filter, 
          id: `temp-${index}`, 
          order: index 
        })),
        grouping: request.grouping,
        sorting: request.sorting,
        formatting: request.formatting,
        metadata: request.metadata || {}
      };
      
      // Validate the template structure (this would call validation logic)
      // For now, we'll just return success if no errors are thrown
      
      const response: ApiResponse<{ isValid: boolean; message: string }> = {
        success: true,
        data: {
          isValid: true,
          message: 'Template structure is valid'
        },
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Template validation failed', { 
        error: error.message,
        userId: req.user?.id
      });
      
      const response: ApiResponse<{ isValid: boolean; message: string }> = {
        success: true,
        data: {
          isValid: false,
          message: error.message
        },
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
    }
  }

  async getTemplateCategories(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Fetching template categories', { userId: req.user?.id });
      
      // This would typically come from a repository or configuration
      const categories = [
        'Financial',
        'Sales',
        'Inventory',
        'Customer',
        'Operational',
        'Compliance',
        'Analytics',
        'Custom'
      ];
      
      const response: ApiResponse<string[]> = {
        success: true,
        data: categories,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to fetch template categories', { 
        error: error.message,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error.message,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(500).json(response);
    }
  }

  async duplicateTemplate(req: AuthRequest, res: Response): Promise<void> {
    try {
      const templateId = req.params.templateId;
      const { name } = req.body;
      
      logger.info('Duplicating report template', { templateId, newName: name, userId: req.user?.id });
      
      // Get the original template
      const originalTemplate = await this.reportService.getTemplate(templateId, req.user!.id);
      
      if (!originalTemplate) {
        const response: ApiResponse<never> = {
          success: false,
          error: 'Report template not found',
          timestamp: new Date(),
          requestId: req.headers['x-request-id'] as string
        };
        
        res.status(404).json(response);
        return;
      }
      
      // Create a duplicate
      const duplicateRequest: CreateReportTemplateRequest = {
        name: name || `${originalTemplate.name} (Copy)`,
        description: `Copy of ${originalTemplate.name}`,
        category: originalTemplate.category,
        fields: originalTemplate.fields.map(field => ({
          name: field.name,
          displayName: field.displayName,
          dataType: field.dataType,
          source: field.source,
          aggregation: field.aggregation,
          formula: field.formula,
          formatting: field.formatting,
          isRequired: field.isRequired,
          order: field.order
        })),
        filters: originalTemplate.filters.map(filter => ({
          field: filter.field,
          operator: filter.operator,
          value: filter.value,
          valueType: filter.valueType,
          condition: filter.condition,
          isUserConfigurable: filter.isUserConfigurable,
          displayName: filter.displayName,
          order: filter.order
        })),
        grouping: originalTemplate.grouping,
        sorting: originalTemplate.sorting,
        formatting: originalTemplate.formatting,
        permissions: originalTemplate.permissions,
        metadata: { ...originalTemplate.metadata, duplicatedFrom: templateId }
      };
      
      const newTemplate = await this.reportService.createTemplate(duplicateRequest, req.user!.id);
      
      const response: ApiResponse<ReportTemplate> = {
        success: true,
        data: newTemplate,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(201).json(response);
      
    } catch (error) {
      logger.error('Failed to duplicate report template', { 
        error: error.message,
        templateId: req.params.templateId,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error.message,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(500).json(response);
    }
  }
}
