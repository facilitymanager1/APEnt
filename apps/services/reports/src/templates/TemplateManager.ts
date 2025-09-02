/**
 * Template Management Service
 * Handles loading, registration, and management of core report templates
 */

import { logger } from '@apent/common';
import { ReportTemplate } from '../types';
import { CORE_REPORT_TEMPLATES } from './CoreTemplates';
import { ADDITIONAL_CORE_TEMPLATES, ALL_CORE_TEMPLATES } from './AdditionalCoreTemplates';

export class TemplateManager {
  private static instance: TemplateManager;
  private templates: Map<string, ReportTemplate> = new Map();
  private templatesByCategory: Map<string, ReportTemplate[]> = new Map();
  private templatesByTag: Map<string, ReportTemplate[]> = new Map();

  private constructor() {
    this.loadCoreTemplates();
  }

  public static getInstance(): TemplateManager {
    if (!TemplateManager.instance) {
      TemplateManager.instance = new TemplateManager();
    }
    return TemplateManager.instance;
  }

  private loadCoreTemplates(): void {
    try {
      logger.info('Loading core report templates...');

      // Load all core templates
      ALL_CORE_TEMPLATES.forEach(template => {
        this.registerTemplate(template);
      });

      logger.info('Core report templates loaded successfully', {
        totalTemplates: this.templates.size,
        categories: Array.from(this.templatesByCategory.keys()),
        templates: Array.from(this.templates.keys())
      });
    } catch (error) {
      logger.error('Failed to load core templates', error);
      throw error;
    }
  }

  public registerTemplate(template: ReportTemplate): void {
    try {
      // Validate template
      this.validateTemplate(template);

      // Register template
      this.templates.set(template.id, template);

      // Update category index
      if (!this.templatesByCategory.has(template.category)) {
        this.templatesByCategory.set(template.category, []);
      }
      const categoryTemplates = this.templatesByCategory.get(template.category)!;
      const existingIndex = categoryTemplates.findIndex(t => t.id === template.id);
      if (existingIndex >= 0) {
        categoryTemplates[existingIndex] = template;
      } else {
        categoryTemplates.push(template);
      }

      // Update tag index
      if (template.tags) {
        template.tags.forEach(tag => {
          if (!this.templatesByTag.has(tag)) {
            this.templatesByTag.set(tag, []);
          }
          const tagTemplates = this.templatesByTag.get(tag)!;
          const existingIndex = tagTemplates.findIndex(t => t.id === template.id);
          if (existingIndex >= 0) {
            tagTemplates[existingIndex] = template;
          } else {
            tagTemplates.push(template);
          }
        });
      }

      logger.debug('Template registered successfully', { templateId: template.id, category: template.category });
    } catch (error) {
      logger.error('Failed to register template', { templateId: template.id, error });
      throw error;
    }
  }

  private validateTemplate(template: ReportTemplate): void {
    if (!template.id) throw new Error('Template ID is required');
    if (!template.name) throw new Error('Template name is required');
    if (!template.category) throw new Error('Template category is required');
    if (!template.dataSource) throw new Error('Template data source is required');
    if (!template.fields || template.fields.length === 0) {
      throw new Error('Template must have at least one field');
    }

    // Validate data source
    if (!template.dataSource.type) throw new Error('Data source type is required');
    if (!template.dataSource.config) throw new Error('Data source config is required');

    // Validate fields
    template.fields.forEach((field, index) => {
      if (!field.name) throw new Error(`Field ${index} name is required`);
      if (!field.label) throw new Error(`Field ${index} label is required`);
      if (!field.type) throw new Error(`Field ${index} type is required`);
    });

    // Validate filters if present
    if (template.filters) {
      template.filters.forEach((filter, index) => {
        if (!filter.field) throw new Error(`Filter ${index} field is required`);
        if (!filter.operator) throw new Error(`Filter ${index} operator is required`);
      });
    }
  }

  public getTemplate(templateId: string): ReportTemplate | null {
    return this.templates.get(templateId) || null;
  }

  public getAllTemplates(): ReportTemplate[] {
    return Array.from(this.templates.values()).filter(t => t.isActive !== false);
  }

  public getTemplatesByCategory(category: string): ReportTemplate[] {
    return this.templatesByCategory.get(category)?.filter(t => t.isActive !== false) || [];
  }

  public getTemplatesByTag(tag: string): ReportTemplate[] {
    return this.templatesByTag.get(tag)?.filter(t => t.isActive !== false) || [];
  }

  public getCategories(): string[] {
    return Array.from(this.templatesByCategory.keys()).sort();
  }

  public getTags(): string[] {
    return Array.from(this.templatesByTag.keys()).sort();
  }

  public searchTemplates(query: string): ReportTemplate[] {
    const searchTerm = query.toLowerCase();
    return Array.from(this.templates.values()).filter(template => {
      if (template.isActive === false) return false;
      
      return (
        template.name.toLowerCase().includes(searchTerm) ||
        template.description?.toLowerCase().includes(searchTerm) ||
        template.category.toLowerCase().includes(searchTerm) ||
        (template.tags && template.tags.some(tag => tag.toLowerCase().includes(searchTerm)))
      );
    });
  }

  public getTemplateStats(): {
    totalTemplates: number;
    activeTemplates: number;
    categoriesCount: number;
    tagsCount: number;
    templatesByCategory: Record<string, number>;
  } {
    const activeTemplates = this.getAllTemplates();
    const templatesByCategory: Record<string, number> = {};
    
    this.templatesByCategory.forEach((templates, category) => {
      templatesByCategory[category] = templates.filter(t => t.isActive !== false).length;
    });

    return {
      totalTemplates: this.templates.size,
      activeTemplates: activeTemplates.length,
      categoriesCount: this.templatesByCategory.size,
      tagsCount: this.templatesByTag.size,
      templatesByCategory
    };
  }

  public deactivateTemplate(templateId: string): boolean {
    const template = this.templates.get(templateId);
    if (!template) return false;

    template.isActive = false;
    template.updatedAt = new Date();
    this.templates.set(templateId, template);

    logger.info('Template deactivated', { templateId });
    return true;
  }

  public activateTemplate(templateId: string): boolean {
    const template = this.templates.get(templateId);
    if (!template) return false;

    template.isActive = true;
    template.updatedAt = new Date();
    this.templates.set(templateId, template);

    logger.info('Template activated', { templateId });
    return true;
  }

  public removeTemplate(templateId: string): boolean {
    const template = this.templates.get(templateId);
    if (!template) return false;

    // Remove from main map
    this.templates.delete(templateId);

    // Remove from category index
    const categoryTemplates = this.templatesByCategory.get(template.category);
    if (categoryTemplates) {
      const index = categoryTemplates.findIndex(t => t.id === templateId);
      if (index >= 0) {
        categoryTemplates.splice(index, 1);
      }
    }

    // Remove from tag indexes
    if (template.tags) {
      template.tags.forEach(tag => {
        const tagTemplates = this.templatesByTag.get(tag);
        if (tagTemplates) {
          const index = tagTemplates.findIndex(t => t.id === templateId);
          if (index >= 0) {
            tagTemplates.splice(index, 1);
          }
        }
      });
    }

    logger.info('Template removed', { templateId });
    return true;
  }

  // Get templates suitable for specific business functions
  public getGSTTemplates(): ReportTemplate[] {
    return this.getTemplatesByTag('gst');
  }

  public getCustomerAnalysisTemplates(): ReportTemplate[] {
    return this.getTemplatesByTag('customers');
  }

  public getVendorTemplates(): ReportTemplate[] {
    return this.getTemplatesByTag('vendors') || this.getTemplatesByTag('suppliers') || this.getTemplatesByCategory('procurement');
  }

  public getFinancialTemplates(): ReportTemplate[] {
    return this.getTemplatesByCategory('finance');
  }

  public getSalesTemplates(): ReportTemplate[] {
    return this.getTemplatesByCategory('sales');
  }

  public getCRMTemplates(): ReportTemplate[] {
    return this.getTemplatesByCategory('crm');
  }

  // Helper method to get template preview data
  public getTemplatePreview(templateId: string): {
    template: ReportTemplate;
    sampleParameters: Record<string, any>;
    expectedColumns: string[];
  } | null {
    const template = this.getTemplate(templateId);
    if (!template) return null;

    // Generate sample parameters based on filters
    const sampleParameters: Record<string, any> = {};
    if (template.filters) {
      template.filters.forEach(filter => {
        switch (filter.field) {
          case 'invoice_date':
          case 'order_date':
          case 'po_date':
          case 'writeoff_date':
          case 'referral_date':
            sampleParameters[filter.field] = {
              start: '2024-01-01',
              end: '2024-12-31'
            };
            break;
          case 'limit':
            sampleParameters[filter.field] = 50;
            break;
          default:
            if (filter.defaultValue) {
              sampleParameters[filter.field] = filter.defaultValue;
            }
        }
      });
    }

    // Get expected columns from fields
    const expectedColumns = template.fields.map(field => field.label);

    return {
      template,
      sampleParameters,
      expectedColumns
    };
  }
}
