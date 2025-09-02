/**
 * Core Templates Controller
 * Handles pre-built report templates for common business scenarios
 */

import { Request, Response } from 'express';
import { logger } from '@apent/common';
import { AuthRequest } from '@apent/auth';
import { TemplateManager } from '../templates/TemplateManager';
import { ErrorHandler } from '../utils/ErrorHandler';

export class CoreTemplatesController {
  private templateManager = TemplateManager.getInstance();

  /**
   * Get all core templates
   */
  public async getCoreTemplates(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Fetching all core templates', { userId: req.user?.id });

      const templates = this.templateManager.getAllTemplates();
      const stats = this.templateManager.getTemplateStats();

      res.json({
        success: true,
        data: {
          templates,
          stats
        },
        message: `Retrieved ${templates.length} core templates`,
        timestamp: new Date()
      });
    } catch (error) {
      logger.error('Failed to get core templates', error);
      ErrorHandler.handleError(error as Error, res, 'Failed to retrieve core templates');
    }
  }

  /**
   * Get templates by category
   */
  public async getTemplatesByCategory(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { category } = req.params;
      logger.info('Fetching templates by category', { category, userId: req.user?.id });

      if (!category) {
        res.status(400).json({
          success: false,
          error: 'Category parameter is required',
          errorCode: 'VALIDATION_ERROR',
          timestamp: new Date()
        });
        return;
      }

      const templates = this.templateManager.getTemplatesByCategory(category);
      
      res.json({
        success: true,
        data: templates,
        message: `Retrieved ${templates.length} templates in category: ${category}`,
        timestamp: new Date()
      });
    } catch (error) {
      logger.error('Failed to get templates by category', error);
      ErrorHandler.handleError(error as Error, res, 'Failed to retrieve templates by category');
    }
  }

  /**
   * Get all available categories
   */
  public async getCategories(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Fetching template categories', { userId: req.user?.id });

      const categories = this.templateManager.getCategories();
      const stats = this.templateManager.getTemplateStats();

      res.json({
        success: true,
        data: {
          categories,
          categoryStats: stats.templatesByCategory
        },
        message: `Retrieved ${categories.length} categories`,
        timestamp: new Date()
      });
    } catch (error) {
      logger.error('Failed to get categories', error);
      ErrorHandler.handleError(error as Error, res, 'Failed to retrieve categories');
    }
  }

  /**
   * Search templates
   */
  public async searchTemplates(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { q: query, category, tag } = req.query;
      logger.info('Searching templates', { query, category, tag, userId: req.user?.id });

      let templates = [];

      if (query) {
        templates = this.templateManager.searchTemplates(query as string);
      } else if (category) {
        templates = this.templateManager.getTemplatesByCategory(category as string);
      } else if (tag) {
        templates = this.templateManager.getTemplatesByTag(tag as string);
      } else {
        templates = this.templateManager.getAllTemplates();
      }

      res.json({
        success: true,
        data: templates,
        message: `Found ${templates.length} templates`,
        timestamp: new Date()
      });
    } catch (error) {
      logger.error('Failed to search templates', error);
      ErrorHandler.handleError(error as Error, res, 'Failed to search templates');
    }
  }

  /**
   * Get template by ID
   */
  public async getCoreTemplate(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { templateId } = req.params;
      logger.info('Fetching core template', { templateId, userId: req.user?.id });

      const template = this.templateManager.getTemplate(templateId);
      
      if (!template) {
        res.status(404).json({
          success: false,
          error: 'Template not found',
          errorCode: 'NOT_FOUND',
          timestamp: new Date()
        });
        return;
      }

      res.json({
        success: true,
        data: template,
        message: 'Template retrieved successfully',
        timestamp: new Date()
      });
    } catch (error) {
      logger.error('Failed to get core template', error);
      ErrorHandler.handleError(error as Error, res, 'Failed to retrieve template');
    }
  }

  /**
   * Get template preview with sample parameters
   */
  public async getTemplatePreview(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { templateId } = req.params;
      logger.info('Fetching template preview', { templateId, userId: req.user?.id });

      const preview = this.templateManager.getTemplatePreview(templateId);
      
      if (!preview) {
        res.status(404).json({
          success: false,
          error: 'Template not found',
          errorCode: 'NOT_FOUND',
          timestamp: new Date()
        });
        return;
      }

      res.json({
        success: true,
        data: preview,
        message: 'Template preview generated successfully',
        timestamp: new Date()
      });
    } catch (error) {
      logger.error('Failed to get template preview', error);
      ErrorHandler.handleError(error as Error, res, 'Failed to generate template preview');
    }
  }

  /**
   * Get business-specific template collections
   */
  public async getBusinessTemplates(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { type } = req.params;
      logger.info('Fetching business-specific templates', { type, userId: req.user?.id });

      let templates = [];
      let collectionName = '';

      switch (type) {
        case 'gst':
          templates = this.templateManager.getGSTTemplates();
          collectionName = 'GST & Tax Compliance';
          break;
        case 'customers':
          templates = this.templateManager.getCustomerAnalysisTemplates();
          collectionName = 'Customer Analysis';
          break;
        case 'vendors':
          templates = this.templateManager.getVendorTemplates();
          collectionName = 'Vendor & Procurement';
          break;
        case 'financial':
          templates = this.templateManager.getFinancialTemplates();
          collectionName = 'Financial Reports';
          break;
        case 'sales':
          templates = this.templateManager.getSalesTemplates();
          collectionName = 'Sales & Revenue';
          break;
        case 'crm':
          templates = this.templateManager.getCRMTemplates();
          collectionName = 'CRM & Customer Relations';
          break;
        default:
          res.status(400).json({
            success: false,
            error: 'Invalid business type. Supported: gst, customers, vendors, financial, sales, crm',
            errorCode: 'VALIDATION_ERROR',
            timestamp: new Date()
          });
          return;
      }

      res.json({
        success: true,
        data: {
          collectionName,
          type,
          templates,
          count: templates.length
        },
        message: `Retrieved ${templates.length} ${collectionName.toLowerCase()} templates`,
        timestamp: new Date()
      });
    } catch (error) {
      logger.error('Failed to get business templates', error);
      ErrorHandler.handleError(error as Error, res, 'Failed to retrieve business templates');
    }
  }

  /**
   * Get template statistics
   */
  public async getTemplateStats(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Fetching template statistics', { userId: req.user?.id });

      const stats = this.templateManager.getTemplateStats();
      const categories = this.templateManager.getCategories();
      const tags = this.templateManager.getTags();

      const detailedStats = {
        ...stats,
        availableCategories: categories,
        availableTags: tags,
        businessCollections: {
          gst: this.templateManager.getGSTTemplates().length,
          customers: this.templateManager.getCustomerAnalysisTemplates().length,
          vendors: this.templateManager.getVendorTemplates().length,
          financial: this.templateManager.getFinancialTemplates().length,
          sales: this.templateManager.getSalesTemplates().length,
          crm: this.templateManager.getCRMTemplates().length
        }
      };

      res.json({
        success: true,
        data: detailedStats,
        message: 'Template statistics retrieved successfully',
        timestamp: new Date()
      });
    } catch (error) {
      logger.error('Failed to get template stats', error);
      ErrorHandler.handleError(error as Error, res, 'Failed to retrieve template statistics');
    }
  }
}
