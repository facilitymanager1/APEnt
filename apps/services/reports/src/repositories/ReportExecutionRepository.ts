import { logger } from '@apent/common';
import { ReportExecution, ExecutionStatus, ReportMetrics } from '../types';

export class ReportExecutionRepository {
  private executions: Map<string, ReportExecution> = new Map();

  async create(execution: ReportExecution): Promise<ReportExecution> {
    logger.info(`Creating execution: ${execution.id}`, { executionId: execution.id });
    this.executions.set(execution.id, execution);
    return execution;
  }

  async findById(id: string): Promise<ReportExecution | null> {
    return this.executions.get(id) || null;
  }

  async findMany(
    filters: any, 
    page: number = 1, 
    pageSize: number = 20
  ): Promise<{ executions: ReportExecution[]; total: number }> {
    let filteredExecutions = Array.from(this.executions.values());
    
    // Apply filters
    if (filters.templateId) {
      filteredExecutions = filteredExecutions.filter(e => e.templateId === filters.templateId);
    }
    
    if (filters.status) {
      filteredExecutions = filteredExecutions.filter(e => e.status === filters.status);
    }
    
    if (filters.scheduleId) {
      filteredExecutions = filteredExecutions.filter(e => e.scheduleId === filters.scheduleId);
    }
    
    // Sort by start time (newest first)
    filteredExecutions.sort((a, b) => b.startTime.getTime() - a.startTime.getTime());
    
    const total = filteredExecutions.length;
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const executions = filteredExecutions.slice(startIndex, endIndex);
    
    return { executions, total };
  }

  async update(id: string, updates: Partial<ReportExecution>): Promise<ReportExecution> {
    const existing = this.executions.get(id);
    if (!existing) {
      throw new Error('Execution not found');
    }
    
    const updated = { ...existing, ...updates };
    this.executions.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    if (!this.executions.has(id)) {
      throw new Error('Execution not found');
    }
    
    this.executions.delete(id);
    logger.info(`Execution deleted: ${id}`, { executionId: id });
  }

  async findByTemplateId(templateId: string): Promise<ReportExecution[]> {
    return Array.from(this.executions.values())
      .filter(e => e.templateId === templateId)
      .sort((a, b) => b.startTime.getTime() - a.startTime.getTime());
  }

  async findByScheduleId(scheduleId: string): Promise<ReportExecution[]> {
    return Array.from(this.executions.values())
      .filter(e => e.scheduleId === scheduleId)
      .sort((a, b) => b.startTime.getTime() - a.startTime.getTime());
  }

  async findByStatus(status: ExecutionStatus): Promise<ReportExecution[]> {
    return Array.from(this.executions.values()).filter(e => e.status === status);
  }

  async findByDateRange(startDate: Date, endDate: Date): Promise<ReportExecution[]> {
    return Array.from(this.executions.values())
      .filter(e => e.startTime >= startDate && e.startTime <= endDate)
      .sort((a, b) => b.startTime.getTime() - a.startTime.getTime());
  }

  async getMetrics(): Promise<ReportMetrics> {
    const executions = Array.from(this.executions.values());
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    
    // Calculate metrics
    const executionsToday = executions.filter(e => e.startTime >= todayStart).length;
    const executionsThisMonth = executions.filter(e => e.startTime >= monthStart).length;
    
    const completedExecutions = executions.filter(e => e.status === 'completed');
    const failedExecutions = executions.filter(e => e.status === 'failed');
    const failureRate = executions.length > 0 ? failedExecutions.length / executions.length : 0;
    
    // Calculate average execution time
    const completedWithDuration = completedExecutions.filter(e => e.endTime);
    const totalDuration = completedWithDuration.reduce((sum, e) => {
      return sum + (e.endTime!.getTime() - e.startTime.getTime());
    }, 0);
    const averageExecutionTime = completedWithDuration.length > 0 ? 
      totalDuration / completedWithDuration.length : 0;
    
    // Get template categories (this would need template data in real implementation)
    const topCategories = [
      { category: 'Financial', count: 0 },
      { category: 'Sales', count: 0 },
      { category: 'Inventory', count: 0 }
    ];
    
    return {
      totalTemplates: 0, // This would come from template repository
      activeSchedules: 0, // This would come from schedule repository
      executionsToday,
      executionsThisMonth,
      failureRate,
      averageExecutionTime,
      storageUsage: 0, // This would be calculated from file sizes
      topCategories
    };
  }

  async cleanup(olderThanDays: number): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
    
    const toDelete = Array.from(this.executions.values())
      .filter(e => e.startTime < cutoffDate && e.status === 'completed');
    
    toDelete.forEach(e => this.executions.delete(e.id));
    
    logger.info(`Cleaned up ${toDelete.length} old executions`, { 
      cleanedCount: toDelete.length,
      cutoffDate 
    });
    
    return toDelete.length;
  }
}
