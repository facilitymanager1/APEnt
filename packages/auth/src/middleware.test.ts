/**
 * Auth Middleware Tests
 * Tests for authentication and authorization middleware
 */

import { Request, Response, NextFunction } from 'express';
import { authenticateToken, requirePermission } from './middleware';
import { verifyAccessToken } from './jwt';
import { hasPermission } from './rbac';

// Mock dependencies
jest.mock('./jwt');
jest.mock('./rbac');

const mockVerifyAccessToken = verifyAccessToken as jest.MockedFunction<typeof verifyAccessToken>;
const mockHasPermission = hasPermission as jest.MockedFunction<typeof hasPermission>;

describe('Auth Middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockRequest = {
      headers: {},
      ip: '127.0.0.1',
      connection: {},
      get: jest.fn(() => 'test-user-agent'),
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    mockNext = jest.fn();
    
    jest.clearAllMocks();
  });

  describe('authenticateToken', () => {
    it('should authenticate valid token and set user', async () => {
      const mockToken = 'Bearer valid-token';
      const mockDecodedToken = {
        userId: 'user-123',
        email: 'test@example.com',
        role: 'user',
        permissions: ['read:profile'],
        sessionId: 'session-123',
        deviceId: 'device-123',
        iat: Date.now(),
        exp: Date.now() + 900000, // 15 minutes
      };

      mockRequest.headers = { authorization: mockToken };
      mockVerifyAccessToken.mockReturnValue(mockDecodedToken);

      authenticateToken(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockVerifyAccessToken).toHaveBeenCalledWith('valid-token');
      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.user?.id).toBe('user-123');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should return 401 for missing token', () => {
      mockRequest.headers = {};

      authenticateToken(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Access token required',
        code: 'MISSING_TOKEN'
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 for invalid token', () => {
      mockRequest.headers = { authorization: 'Bearer invalid-token' };
      mockVerifyAccessToken.mockImplementation(() => {
        throw new Error('Invalid token');
      });

      authenticateToken(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Invalid or expired token',
        code: 'INVALID_TOKEN',
        message: 'Invalid token'
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requirePermission', () => {
    it('should allow access with valid permission', () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
        role: { name: 'user' },
        permissions: [],
        isActive: true,
      };

      mockRequest.user = mockUser as any;
      mockRequest.securityContext = {};
      
      mockHasPermission.mockReturnValue({ allowed: true });

      const middleware = requirePermission('test', 'read');
      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockHasPermission).toHaveBeenCalledWith(
        mockUser,
        'test',
        'read',
        {}
      );
      expect(mockNext).toHaveBeenCalled();
    });

    it('should deny access without permission', () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
        role: { name: 'user' },
        permissions: [],
        isActive: true,
      };

      mockRequest.user = mockUser as any;
      mockRequest.securityContext = {};
      
      mockHasPermission.mockReturnValue({ 
        allowed: false, 
        reason: 'Insufficient permissions' 
      });

      const middleware = requirePermission('test', 'write');
      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Insufficient permissions',
        code: 'FORBIDDEN',
        reason: 'Insufficient permissions',
        requiresBiometric: undefined
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when user not authenticated', () => {
      mockRequest.user = undefined;
      mockRequest.securityContext = undefined;

      const middleware = requirePermission('test', 'read');
      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: 'Authentication required',
        code: 'NOT_AUTHENTICATED'
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });
});