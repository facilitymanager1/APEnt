import { Response } from 'express';
import { logger } from '@apent/common';
import { ApiResponse } from '../types';

export class ErrorHandler {
  static handleError(
    error: any,
    res: Response,
    context: string,
    metadata?: Record<string, any>
  ): void {
    const errorMessage = error.message || 'An unexpected error occurred';
    
    logger.error(`${context} failed`, {
      error: errorMessage,
      stack: error.stack,
      ...metadata
    });
    
    const response: ApiResponse<never> = {
      success: false,
      error: errorMessage,
      timestamp: new Date(),
      requestId: res.getHeader('x-request-id') as string
    };
    
    const statusCode = this.getStatusCode(errorMessage);
    res.status(statusCode).json(response);
  }
  
  static handleSuccess<T>(
    data: T,
    res: Response,
    statusCode: number = 200,
    requestId?: string
  ): void {
    const response: ApiResponse<T> = {
      success: true,
      data,
      timestamp: new Date(),
      requestId
    };
    
    res.status(statusCode).json(response);
  }
  
  static handleNotFound(
    res: Response,
    message: string = 'Resource not found',
    requestId?: string
  ): void {
    const response: ApiResponse<never> = {
      success: false,
      error: message,
      timestamp: new Date(),
      requestId
    };
    
    res.status(404).json(response);
  }

  /**
   * Handle validation errors
   */
  public static handleValidationError(res: Response, message: string): void {
    res.status(400).json(this.createErrorResponse(
      message,
      'VALIDATION_ERROR',
      400
    ));
  }

  /**
   * Handle not found errors  
   */
  public static handleNotFoundError(res: Response, message: string): void {
    res.status(404).json(this.createErrorResponse(
      message,
      'NOT_FOUND',
      404
    ));
  }

  /**
   * Create standardized error response
   */
  private static createErrorResponse(
    message: string,
    code: string,
    status: number
  ): ApiResponse<never> {
    return {
      success: false,
      error: message,
      code,
      timestamp: new Date(),
      requestId: undefined // Can be set by middleware
    };
  }
  
  private static getStatusCode(errorMessage: string): number {
    if (errorMessage.includes('not found')) return 404;
    if (errorMessage.includes('permission') || errorMessage.includes('access')) return 403;
    if (errorMessage.includes('unauthorized')) return 401;
    if (errorMessage.includes('validation') || errorMessage.includes('invalid')) return 400;
    return 500;
  }
}
