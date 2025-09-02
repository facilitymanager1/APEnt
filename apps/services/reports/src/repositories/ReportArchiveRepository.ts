import { logger } from '@apent/common';
import { ReportArchive } from '../types';

export class ReportArchiveRepository {
  private archives: Map<string, ReportArchive> = new Map();

  async create(archive: ReportArchive): Promise<ReportArchive> {
    logger.info(`Creating archive: ${archive.id}`, { archiveId: archive.id });
    this.archives.set(archive.id, archive);
    return archive;
  }

  async findById(id: string): Promise<ReportArchive | null> {
    return this.archives.get(id) || null;
  }

  async findMany(
    filters: any, 
    page: number = 1, 
    pageSize: number = 20
  ): Promise<{ archives: ReportArchive[]; total: number }> {
    let filteredArchives = Array.from(this.archives.values());
    
    // Apply filters
    if (filters.templateId) {
      filteredArchives = filteredArchives.filter(a => a.templateId === filters.templateId);
    }
    
    if (filters.executionId) {
      filteredArchives = filteredArchives.filter(a => a.executionId === filters.executionId);
    }
    
    // Sort by archived date (newest first)
    filteredArchives.sort((a, b) => b.archivedAt.getTime() - a.archivedAt.getTime());
    
    const total = filteredArchives.length;
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const archives = filteredArchives.slice(startIndex, endIndex);
    
    return { archives, total };
  }

  async update(id: string, updates: Partial<ReportArchive>): Promise<ReportArchive> {
    const existing = this.archives.get(id);
    if (!existing) {
      throw new Error('Archive not found');
    }
    
    const updated = { ...existing, ...updates };
    this.archives.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    if (!this.archives.has(id)) {
      throw new Error('Archive not found');
    }
    
    this.archives.delete(id);
    logger.info(`Archive deleted: ${id}`, { archiveId: id });
  }

  async findByTemplateId(templateId: string): Promise<ReportArchive[]> {
    return Array.from(this.archives.values())
      .filter(a => a.templateId === templateId)
      .sort((a, b) => b.archivedAt.getTime() - a.archivedAt.getTime());
  }

  async findByExecutionId(executionId: string): Promise<ReportArchive[]> {
    return Array.from(this.archives.values())
      .filter(a => a.executionId === executionId);
  }

  async findExpired(): Promise<ReportArchive[]> {
    const now = new Date();
    return Array.from(this.archives.values())
      .filter(a => a.deleteAt <= now);
  }

  async findByDateRange(startDate: Date, endDate: Date): Promise<ReportArchive[]> {
    return Array.from(this.archives.values())
      .filter(a => a.archivedAt >= startDate && a.archivedAt <= endDate)
      .sort((a, b) => b.archivedAt.getTime() - a.archivedAt.getTime());
  }

  async getTotalStorageUsage(): Promise<number> {
    // In a real implementation, this would calculate actual file sizes
    // For now, return a mock value
    return Array.from(this.archives.values()).length * 1024 * 1024; // 1MB per archive
  }

  async cleanup(): Promise<number> {
    const expired = await this.findExpired();
    expired.forEach(a => this.archives.delete(a.id));
    
    logger.info(`Cleaned up ${expired.length} expired archives`, { 
      cleanedCount: expired.length 
    });
    
    return expired.length;
  }
}
