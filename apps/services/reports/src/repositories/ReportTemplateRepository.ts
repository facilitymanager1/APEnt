import { logger } from '@apent/common';
import { ReportTemplate } from '../types';

// This is a placeholder implementation
// In production, this would connect to your actual database
export class ReportTemplateRepository {
  private templates: Map<string, ReportTemplate> = new Map();

  async create(template: ReportTemplate): Promise<ReportTemplate> {
    logger.info(`Creating template: ${template.id}`, { templateId: template.id });
    this.templates.set(template.id, template);
    return template;
  }

  async findById(id: string): Promise<ReportTemplate | null> {
    return this.templates.get(id) || null;
  }

  async findMany(
    filters: any, 
    page: number = 1, 
    pageSize: number = 20
  ): Promise<{ templates: ReportTemplate[]; total: number }> {
    let filteredTemplates = Array.from(this.templates.values());
    
    // Apply filters
    if (filters.category) {
      filteredTemplates = filteredTemplates.filter(t => t.category === filters.category);
    }
    
    if (filters.isActive !== undefined) {
      filteredTemplates = filteredTemplates.filter(t => t.isActive === filters.isActive);
    }
    
    const total = filteredTemplates.length;
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const templates = filteredTemplates.slice(startIndex, endIndex);
    
    return { templates, total };
  }

  async update(id: string, updates: Partial<ReportTemplate>): Promise<ReportTemplate> {
    const existing = this.templates.get(id);
    if (!existing) {
      throw new Error('Template not found');
    }
    
    const updated = { ...existing, ...updates };
    this.templates.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    if (!this.templates.has(id)) {
      throw new Error('Template not found');
    }
    
    this.templates.delete(id);
    logger.info(`Template deleted: ${id}`, { templateId: id });
  }

  // Additional methods for specific queries
  async findByCategory(category: string): Promise<ReportTemplate[]> {
    return Array.from(this.templates.values()).filter(t => t.category === category);
  }

  async findByCreator(createdBy: string): Promise<ReportTemplate[]> {
    return Array.from(this.templates.values()).filter(t => t.createdBy === createdBy);
  }

  async getCategories(): Promise<string[]> {
    const categories = new Set<string>();
    Array.from(this.templates.values()).forEach(t => categories.add(t.category));
    return Array.from(categories);
  }
}
