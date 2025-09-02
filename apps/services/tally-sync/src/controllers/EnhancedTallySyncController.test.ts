/**
 * Enhanced Tally Sync Controller Tests
 * Tests for Tally sync API endpoints
 */

import { Request, Response } from 'express';
import { EnhancedTallySyncController } from './EnhancedTallySyncController';
import { TallyConfig } from '../types';

describe('EnhancedTallySyncController', () => {
  let controller: EnhancedTallySyncController;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;

  const mockConfig: TallyConfig = {
    host: 'localhost',
    port: 9000,
    companyName: 'Test Company',
    username: 'test',
    password: 'test',
  };

  beforeEach(() => {
    controller = new EnhancedTallySyncController(mockConfig);
    
    mockRequest = {
      body: {},
      params: {},
      query: {},
      user: {
        id: 'test-user',
        email: 'test@example.com',
      },
    };

    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    jest.clearAllMocks();
  });

  describe('Controller Initialization', () => {
    it('should initialize controller with config', () => {
      expect(controller).toBeDefined();
      expect(controller.getRouter()).toBeDefined();
    });

    it('should have router with proper routes', () => {
      const router = controller.getRouter();
      expect(router.stack).toBeDefined();
      expect(router.stack.length).toBeGreaterThan(0);
    });
  });

  describe('Status Endpoints', () => {
    it('should get status successfully', async () => {
      // Mock the agent status method
      const mockStatus = {
        isConnected: true,
        lastSync: new Date(),
        companyName: 'Test Company',
      };

      jest.spyOn(controller['agent'], 'getStatus').mockResolvedValue(mockStatus);

      // Create a bound method reference
      const getStatusMethod = controller['getStatus'].bind(controller);
      
      await getStatusMethod(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: expect.objectContaining({
          isConnected: true,
          companyName: 'Test Company',
          uptime: expect.any(Number),
          timestamp: expect.any(String),
        }),
      });
    });

    it('should handle status error gracefully', async () => {
      jest.spyOn(controller['agent'], 'getStatus').mockRejectedValue(new Error('Connection failed'));

      const getStatusMethod = controller['getStatus'].bind(controller);
      
      await getStatusMethod(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Failed to get status',
        message: 'Connection failed',
      });
    });
  });

  describe('Health Check', () => {
    it('should return healthy when connected', async () => {
      const mockStatus = { isConnected: true };
      jest.spyOn(controller['agent'], 'getStatus').mockResolvedValue(mockStatus);

      const healthCheckMethod = controller['healthCheck'].bind(controller);
      
      await healthCheckMethod(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        status: 'healthy',
        message: 'Tally Sync Agent is running and connected',
      });
    });

    it('should return unhealthy when not connected', async () => {
      const mockStatus = { isConnected: false };
      jest.spyOn(controller['agent'], 'getStatus').mockResolvedValue(mockStatus);

      const healthCheckMethod = controller['healthCheck'].bind(controller);
      
      await healthCheckMethod(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(503);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        status: 'unhealthy',
        message: 'Tally Sync Agent is not connected',
      });
    });
  });

  describe('Invoice Import', () => {
    it('should validate required fields for invoice import', async () => {
      mockRequest.body = {}; // Empty body

      // Mock validation errors
      const { validationResult } = require('express-validator');
      const mockValidationResult = {
        isEmpty: () => false,
        array: () => [
          { msg: 'Invoice number is required', param: 'invoiceNumber' },
        ],
      };

      jest.doMock('express-validator', () => ({
        validationResult: jest.fn(() => mockValidationResult),
        body: jest.fn(() => ({
          notEmpty: jest.fn().mockReturnThis(),
          withMessage: jest.fn().mockReturnThis(),
          isArray: jest.fn().mockReturnThis(),
          isFloat: jest.fn().mockReturnThis(),
        })),
      }));

      const importMethod = controller['importSalesInvoice'].bind(controller);
      
      await importMethod(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Validation failed',
        details: expect.any(Array),
      });
    });
  });
});