import { Request, Response } from 'express';
import { logger } from '@apent/common';
import { AuthRequest } from '@apent/auth';
import { ReportService } from '../services/ReportService';
import {
  CreateScheduleRequest,
  ApiResponse,
  PaginatedResponse,
  ReportSchedule,
  ExecuteReportRequest,
  ReportExecution,
  ReportMetrics
} from '../types';

export class ReportExecutionController {
  private reportService: ReportService;

  constructor() {
    this.reportService = ReportService.getInstance();
  }

  async executeReport(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Executing report', { 
        templateId: req.body.templateId,
        userId: req.user?.id 
      });
      
      const request: ExecuteReportRequest = {
        templateId: req.body.templateId,
        parameters: req.body.parameters || {},
        outputFormats: req.body.outputFormats || ['pdf'],
        deliveryChannels: req.body.deliveryChannels || [],
        priority: req.body.priority || 'normal'
      };
      
      const execution = await this.reportService.executeReport(request, req.user!.id);
      
      const response: ApiResponse<ReportExecution> = {
        success: true,
        data: execution,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(202).json(response); // 202 Accepted for async processing
      
    } catch (error) {
      logger.error('Failed to execute report', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        templateId: req.body.templateId,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      const statusCode = (error instanceof Error ? error.message : '').includes('not found') ? 404 : 
                        (error instanceof Error ? error.message : '').includes('permissions') ? 403 : 400;
      res.status(statusCode).json(response);
    }
  }

  async getExecutions(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Fetching report executions', { userId: req.user?.id });
      
      const templateId = req.query.templateId as string;
      const status = req.query.status as any;
      const page = parseInt(req.query.page as string) || 1;
      const pageSize = parseInt(req.query.pageSize as string) || 20;
      
      const result = await this.reportService.getExecutions(
        req.user!.id,
        templateId,
        status,
        page,
        pageSize
      );
      
      const response: ApiResponse<PaginatedResponse<ReportExecution>> = {
        success: true,
        data: {
          items: result.executions,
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
      logger.error('Failed to fetch report executions', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(500).json(response);
    }
  }

  async getExecution(req: AuthRequest, res: Response): Promise<void> {
    try {
      const executionId = req.params.executionId;
      logger.info('Fetching report execution', { executionId, userId: req.user?.id });
      
      const execution = await this.reportService.getExecution(executionId, req.user!.id);
      
      if (!execution) {
        const response: ApiResponse<never> = {
          success: false,
          error: 'Report execution not found',
          timestamp: new Date(),
          requestId: req.headers['x-request-id'] as string
        };
        
        res.status(404).json(response);
        return;
      }
      
      const response: ApiResponse<ReportExecution> = {
        success: true,
        data: execution,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to fetch report execution', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        executionId: req.params.executionId,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(500).json(response);
    }
  }

  async cancelExecution(req: AuthRequest, res: Response): Promise<void> {
    try {
      const executionId = req.params.executionId;
      logger.info('Cancelling report execution', { executionId, userId: req.user?.id });
      
      await this.reportService.cancelExecution(executionId, req.user!.id);
      
      const response: ApiResponse<never> = {
        success: true,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to cancel report execution', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        executionId: req.params.executionId,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      const statusCode = (error instanceof Error ? error.message : '').includes('not found') ? 404 : 
                        (error instanceof Error ? error.message : '').includes('permissions') ? 403 : 400;
      res.status(statusCode).json(response);
    }
  }

  async downloadReport(req: AuthRequest, res: Response): Promise<void> {
    try {
      const resultId = req.params.resultId;
      logger.info('Downloading report', { resultId, userId: req.user?.id });
      
      // This would need to fetch the result and validate access
      // For now, we'll implement a basic version
      
      // Get execution that contains this result
      // Validate user has access to the execution
      // Stream the file
      
      const response: ApiResponse<never> = {
        success: false,
        error: 'Download functionality not yet implemented',
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(501).json(response);
      
    } catch (error) {
      logger.error('Failed to download report', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        resultId: req.params.resultId,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(500).json(response);
    }
  }

  async getMetrics(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Fetching report metrics', { userId: req.user?.id });
      
      const metrics = await this.reportService.getMetrics(req.user!.id);
      
      const response: ApiResponse<ReportMetrics> = {
        success: true,
        data: metrics,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to fetch report metrics', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      const statusCode = (error instanceof Error ? error.message : '').includes('permissions') ? 403 : 500;
      res.status(statusCode).json(response);
    }
  }

  async getExecutionHistory(req: AuthRequest, res: Response): Promise<void> {
    try {
      const templateId = req.params.templateId;
      logger.info('Fetching execution history', { templateId, userId: req.user?.id });
      
      const page = parseInt(req.query.page as string) || 1;
      const pageSize = parseInt(req.query.pageSize as string) || 20;
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : undefined;
      const endDate = req.query.endDate ? new Date(req.query.endDate as string) : undefined;
      
      const result = await this.reportService.getExecutions(
        req.user!.id,
        templateId,
        undefined,
        page,
        pageSize
      );
      
      // Filter by date range if provided
      let filteredExecutions = result.executions;
      if (startDate || endDate) {
        filteredExecutions = result.executions.filter(execution => {
          const execDate = execution.startTime;
          return (!startDate || execDate >= startDate) && 
                 (!endDate || execDate <= endDate);
        });
      }
      
      const response: ApiResponse<PaginatedResponse<ReportExecution>> = {
        success: true,
        data: {
          items: filteredExecutions,
          total: filteredExecutions.length,
          page,
          pageSize,
          totalPages: Math.ceil(filteredExecutions.length / pageSize)
        },
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.json(response);
      
    } catch (error) {
      logger.error('Failed to fetch execution history', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        templateId: req.params.templateId,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(500).json(response);
    }
  }

  async retryExecution(req: AuthRequest, res: Response): Promise<void> {
    try {
      const executionId = req.params.executionId;
      logger.info('Retrying report execution', { executionId, userId: req.user?.id });
      
      // Get the original execution
      const originalExecution = await this.reportService.getExecution(executionId, req.user!.id);
      
      if (!originalExecution) {
        const response: ApiResponse<never> = {
          success: false,
          error: 'Original execution not found',
          timestamp: new Date(),
          requestId: req.headers['x-request-id'] as string
        };
        
        res.status(404).json(response);
        return;
      }
      
      if (originalExecution.status !== 'failed') {
        const response: ApiResponse<never> = {
          success: false,
          error: 'Can only retry failed executions',
          timestamp: new Date(),
          requestId: req.headers['x-request-id'] as string
        };
        
        res.status(400).json(response);
        return;
      }
      
      // Create a new execution with the same parameters
      const retryRequest: ExecuteReportRequest = {
        templateId: originalExecution.templateId,
        parameters: originalExecution.parameters,
        outputFormats: originalExecution.outputFormats,
        deliveryChannels: originalExecution.deliveryChannels,
        priority: 'high' // Give retries higher priority
      };
      
      const newExecution = await this.reportService.executeReport(retryRequest, req.user!.id);
      
      const response: ApiResponse<ReportExecution> = {
        success: true,
        data: newExecution,
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(202).json(response);
      
    } catch (error) {
      logger.error('Failed to retry report execution', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        executionId: req.params.executionId,
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(500).json(response);
    }
  }

  async bulkExecute(req: AuthRequest, res: Response): Promise<void> {
    try {
      logger.info('Bulk executing reports', { 
        count: req.body.executions?.length,
        userId: req.user?.id 
      });
      
      const executions = req.body.executions as ExecuteReportRequest[];
      
      if (!executions || !Array.isArray(executions) || executions.length === 0) {
        const response: ApiResponse<never> = {
          success: false,
          error: 'Executions array is required and must not be empty',
          timestamp: new Date(),
          requestId: req.headers['x-request-id'] as string
        };
        
        res.status(400).json(response);
        return;
      }
      
      if (executions.length > 10) {
        const response: ApiResponse<never> = {
          success: false,
          error: 'Maximum 10 executions allowed per bulk request',
          timestamp: new Date(),
          requestId: req.headers['x-request-id'] as string
        };
        
        res.status(400).json(response);
        return;
      }
      
      const results: ReportExecution[] = [];
      const errors: Array<{ index: number; error: string }> = [];
      
      for (let i = 0; i < executions.length; i++) {
        try {
          const execution = await this.reportService.executeReport(executions[i], req.user!.id);
          results.push(execution);
        } catch (error) {
          errors.push({ index: i, error: error instanceof Error ? error.message : 'Unknown error' });
        }
      }
      
      const response: ApiResponse<{
        successful: ReportExecution[];
        failed: Array<{ index: number; error: string }>;
        totalRequested: number;
        successCount: number;
        failureCount: number;
      }> = {
        success: true,
        data: {
          successful: results,
          failed: errors,
          totalRequested: executions.length,
          successCount: results.length,
          failureCount: errors.length
        },
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(202).json(response);
      
    } catch (error) {
      logger.error('Failed to bulk execute reports', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id
      });
      
      const response: ApiResponse<never> = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
        requestId: req.headers['x-request-id'] as string
      };
      
      res.status(500).json(response);
    }
  }
}
