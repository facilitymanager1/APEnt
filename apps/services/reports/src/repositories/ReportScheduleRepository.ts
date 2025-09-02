import { logger } from '@apent/common';
import { ReportSchedule } from '../types';

export class ReportScheduleRepository {
  private schedules: Map<string, ReportSchedule> = new Map();

  async create(schedule: ReportSchedule): Promise<ReportSchedule> {
    logger.info(`Creating schedule: ${schedule.id}`, { scheduleId: schedule.id });
    this.schedules.set(schedule.id, schedule);
    return schedule;
  }

  async findById(id: string): Promise<ReportSchedule | null> {
    return this.schedules.get(id) || null;
  }

  async findMany(
    filters: any, 
    page: number = 1, 
    pageSize: number = 20
  ): Promise<{ schedules: ReportSchedule[]; total: number }> {
    let filteredSchedules = Array.from(this.schedules.values());
    
    // Apply filters
    if (filters.templateId) {
      filteredSchedules = filteredSchedules.filter(s => s.templateId === filters.templateId);
    }
    
    if (filters.isActive !== undefined) {
      filteredSchedules = filteredSchedules.filter(s => s.isActive === filters.isActive);
    }
    
    const total = filteredSchedules.length;
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const schedules = filteredSchedules.slice(startIndex, endIndex);
    
    return { schedules, total };
  }

  async update(id: string, updates: Partial<ReportSchedule>): Promise<ReportSchedule> {
    const existing = this.schedules.get(id);
    if (!existing) {
      throw new Error('Schedule not found');
    }
    
    const updated = { ...existing, ...updates };
    this.schedules.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    if (!this.schedules.has(id)) {
      throw new Error('Schedule not found');
    }
    
    this.schedules.delete(id);
    logger.info(`Schedule deleted: ${id}`, { scheduleId: id });
  }

  async findByTemplateId(templateId: string, isActive?: boolean): Promise<ReportSchedule[]> {
    let schedules = Array.from(this.schedules.values()).filter(s => s.templateId === templateId);
    
    if (isActive !== undefined) {
      schedules = schedules.filter(s => s.isActive === isActive);
    }
    
    return schedules;
  }

  async findActiveSchedules(): Promise<ReportSchedule[]> {
    return Array.from(this.schedules.values()).filter(s => s.isActive);
  }

  async findUpcoming(hours: number): Promise<ReportSchedule[]> {
    const now = new Date();
    const futureTime = new Date(now.getTime() + (hours * 60 * 60 * 1000));
    
    return Array.from(this.schedules.values()).filter(s => 
      s.isActive && 
      s.nextRun && 
      s.nextRun >= now && 
      s.nextRun <= futureTime
    );
  }
}
