import { Request, Response } from 'express';
import { logger } from '@apent/common';
import { AuthRequest } from '../types/auth';
import { ReportService } from '../services/ReportService';
import {
  CreateScheduleRequest,
  ApiResponse,
  PaginatedResponse,
  ReportSchedule
} from '../types';

export class ReportScheduleController {
  private reportService: ReportService;

  constructor() {
    this.reportService = ReportService.getInstance();
  }

  async createSchedule(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Creating report schedule', { 
        templateId: req.body.templateId,
        userId: req.user?.id 
      });
      
      const request: CreateScheduleRequest = req.body;
      const schedule = await this.reportService.createSchedule(request, req.user!.id);
      
      const response: ApiResponse<ReportSchedule> = {
        success: true,
        data: schedule,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(201).json(response);
      
    } catch (error: any) {
      logger.error('Failed to create report schedule', { 
        error: error.message,
        templateId: req.body.templateId,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error.message,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      const statusCode = error.message?.includes('not found') ? 404 : 
                        error.message?.includes('permissions') ? 403 : 400;
      res.status(statusCode).json(response);
    }
  }

  async getSchedules(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Fetching report schedules', { userId: req.user?.id });
      
      const templateId = req.query.templateId as string;
      const isActive = req.query.isActive ? req.query.isActive === 'true' : undefined;
      const page = parseInt(req.query.page as string) || 1;
      const pageSize = parseInt(req.query.pageSize as string) || 20;
      
      const result = await this.reportService.getSchedules(
        req.user!.id,
        templateId,
        isActive,
        page,
        pageSize
      );
      
      const response: ApiResponse<PaginatedResponse<ReportSchedule>> = {
        success: true,
        data: {
          items: result.schedules,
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
      logger.error('Failed to fetch report schedules', { 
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

  async getSchedule(req: AuthRequest, res: Response): Promise<void> {
    try {
      const scheduleId = req.params.scheduleId;
      logger.info('Fetching report schedule', { scheduleId, userId: req.user?.id });
      
      const schedule = await this.reportService.getSchedule(scheduleId, req.user!.id);
      
      if (!schedule) {
        const response: ApiResponse<never> = {
          success: false,
          error: 'Report schedule not found',
          timestamp: new Date(),
          requestId: req.headers['x-request-id'] as string
        };
        
        res.status(404).json(response);
        return;
      }
      
      const response: ApiResponse<ReportSchedule> = {
        success: true,
        data: schedule,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to fetch report schedule', { 
        error: error.message,
        scheduleId: req.params.scheduleId,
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

  async updateSchedule(req: AuthRequest, res: Response): Promise<void> {
    try {
      const scheduleId = req.params.scheduleId;
      logger.info('Updating report schedule', { scheduleId, userId: req.user?.id });
      
      const request: Partial<CreateScheduleRequest> = req.body;
      const schedule = await this.reportService.updateSchedule(scheduleId, request, req.user!.id);
      
      const response: ApiResponse<ReportSchedule> = {
        success: true,
        data: schedule,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to update report schedule', { 
        error: error.message,
        scheduleId: req.params.scheduleId,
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

  async toggleSchedule(req: AuthRequest, res: Response): Promise<void> {
    try {
      const scheduleId = req.params.scheduleId;
      const { isActive } = req.body;
      
      logger.info(`${isActive ? 'Activating' : 'Deactivating'} report schedule`, { 
        scheduleId, 
        isActive, 
        userId: req.user?.id 
      });
      
      if (typeof isActive !== 'boolean') {
        const response: ApiResponse<never> = {
          success: false,
          error: 'isActive must be a boolean value',
          timestamp: new Date(),
          requestId: req.headers['x-request-id'] as string
        };
        
        res.status(400).json(response);
        return;
      }
      
      const schedule = await this.reportService.toggleSchedule(scheduleId, isActive, req.user!.id);
      
      const response: ApiResponse<ReportSchedule> = {
        success: true,
        data: schedule,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to toggle report schedule', { 
        error: error.message,
        scheduleId: req.params.scheduleId,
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

  async deleteSchedule(req: AuthRequest, res: Response): Promise<void> {
    try {
      const scheduleId = req.params.scheduleId;
      logger.info('Deleting report schedule', { scheduleId, userId: req.user?.id });
      
      await this.reportService.deleteSchedule(scheduleId, req.user!.id);
      
      const response: ApiResponse<never> = {
        success: true,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to delete report schedule', { 
        error: error.message,
        scheduleId: req.params.scheduleId,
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

  async getUpcomingSchedules(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Fetching upcoming report schedules', { userId: req.user?.id });
      
      const hours = parseInt(req.query.hours as string) || 24;
      const limit = parseInt(req.query.limit as string) || 50;
      
      const result = await this.reportService.getSchedules(
        req.user!.id,
        undefined,
        true, // Only active schedules
        1,
        limit
      );
      
      // Filter schedules that will run in the next specified hours
      const now = new Date();
      const futureTime = new Date(now.getTime() + (hours * 60 * 60 * 1000));
      
      const upcomingSchedules = result.schedules.filter(schedule => 
        schedule.nextRun && 
        schedule.nextRun >= now && 
        schedule.nextRun <= futureTime
      );
      
      // Sort by next run time
      upcomingSchedules.sort((a, b) => 
        (a.nextRun?.getTime() || 0) - (b.nextRun?.getTime() || 0)
      );
      
      const response: ApiResponse<{
        schedules: ReportSchedule[];
        count: number;
        timeWindow: { from: Date; to: Date };
      }> = {
        success: true,
        data: {
          schedules: upcomingSchedules,
          count: upcomingSchedules.length,
          timeWindow: {
            from: now,
            to: futureTime
          }
        },
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to fetch upcoming report schedules', { 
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

  async runScheduleNow(req: AuthRequest, res: Response): Promise<void> {
    try {
      const scheduleId = req.params.scheduleId;
      logger.info('Running report schedule immediately', { scheduleId, userId: req.user?.id });
      
      const schedule = await this.reportService.getSchedule(scheduleId, req.user!.id);
      
      if (!schedule) {
        const response: ApiResponse<never> = {
          success: false,
          error: 'Report schedule not found',
          timestamp: new Date(),
          requestId: req.headers['x-request-id'] as string
        };
        
        res.status(404).json(response);
        return;
      }
      
      if (!schedule.isActive) {
        const response: ApiResponse<never> = {
          success: false,
          error: 'Cannot run inactive schedule',
          timestamp: new Date(),
          requestId: req.headers['x-request-id'] as string
        };
        
        res.status(400).json(response);
        return;
      }
      
      // Execute the report with schedule parameters
      const executeRequest = {
        templateId: schedule.templateId,
        parameters: schedule.parameters,
        outputFormats: schedule.outputFormats,
        deliveryChannels: schedule.deliveryChannels,
        priority: 'high' as const
      };
      
      const execution = await this.reportService.executeReport(executeRequest, req.user!.id);
      
      const response: ApiResponse<{
        execution: typeof execution;
        message: string;
      }> = {
        success: true,
        data: {
          execution,
          message: 'Schedule executed successfully'
        },
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(202).json(response);
      
    } catch (error) {
      logger.error('Failed to run report schedule', { 
        error: error.message,
        scheduleId: req.params.scheduleId,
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

  async getScheduleHistory(req: AuthRequest, res: Response): Promise<void> {
    try {
      const scheduleId = req.params.scheduleId;
      logger.info('Fetching schedule execution history', { scheduleId, userId: req.user?.id });
      
      const page = parseInt(req.query.page as string) || 1;
      const pageSize = parseInt(req.query.pageSize as string) || 20;
      
      // Get executions for this specific schedule
      const result = await this.reportService.getExecutions(
        req.user!.id,
        undefined,
        undefined,
        page,
        pageSize
      );
      
      // Filter executions by schedule ID
      const scheduleExecutions = result.executions.filter(execution => 
        execution.scheduleId === scheduleId
      );
      
      const response: ApiResponse<PaginatedResponse<typeof scheduleExecutions[0]>> = {
        success: true,
        data: {
          items: scheduleExecutions,
          total: scheduleExecutions.length,
          page,
          pageSize,
          totalPages: Math.ceil(scheduleExecutions.length / pageSize)
        },
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to fetch schedule history', { 
        error: error.message,
        scheduleId: req.params.scheduleId,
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

  async validateCronExpression(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { cronExpression, timezone } = req.body;
      
      if (!cronExpression) {
        const response: ApiResponse<never> = {
          success: false,
          error: 'cronExpression is required',
          timestamp: new Date(),
          requestId: req.headers['x-request-id'] as string
        };
        
        res.status(400).json(response);
        return;
      }
      
      logger.info('Validating cron expression', { 
        cronExpression, 
        timezone,
        userId: req.user?.id 
      });
      
      // Validate cron expression
      // This would use a cron parser library like 'node-cron' or 'cron-parser'
      let isValid = true;
      let error = '';
      let nextRuns: Date[] = [];
      
      try {
        // Basic validation - in production, use proper cron parser
        const parts = cronExpression.split(' ');
        if (parts.length < 5 || parts.length > 6) {
          throw new Error('Cron expression must have 5 or 6 parts');
        }
        
        // Calculate next few runs (simplified)
        const now = new Date();
        for (let i = 0; i < 5; i++) {
          nextRuns.push(new Date(now.getTime() + (i + 1) * 24 * 60 * 60 * 1000));
        }
        
      } catch (err) {
        isValid = false;
        error = err.message;
      }
      
      const response: ApiResponse<{
        isValid: boolean;
        error?: string;
        nextRuns: Date[];
        timezone: string;
      }> = {
        success: true,
        data: {
          isValid,
          error: error || undefined,
          nextRuns,
          timezone: timezone || 'UTC'
        },
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to validate cron expression', { 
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
}
