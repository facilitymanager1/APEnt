/**
 * Jest setup file for Procurement Service
 * Configures testing environment and mocks
 */

import { jest } from '@jest/globals';

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';

// Mock external dependencies
jest.mock('@apent/common', () => ({
  createServiceLogger: jest.fn(() => ({
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
    child: jest.fn(() => ({
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    })),
  })),
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
    child: jest.fn(() => ({
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    })),
  },
}));

// Mock auth middleware
jest.mock('@apent/auth', () => ({
  authenticateToken: jest.fn((req, res, next) => {
    req.user = {
      id: 'test-user-id',
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      role: {
        id: 'role_user',
        name: 'user',
        description: 'Test user role',
        isSystemRole: false,
        riskLevel: 'medium',
        permissions: [],
      },
      permissions: [],
      isActive: true,
      isBiometricEnabled: false,
      registeredDevices: [],
      failedLoginAttempts: 0,
      mfaEnabled: false,
      lastLoginAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    next();
  }),
  requirePermission: jest.fn(() => (req, res, next) => next()),
  requirePermissions: jest.fn(() => (req, res, next) => next()),
}));

// Mock database connections
jest.mock('pg', () => ({
  Client: jest.fn(() => ({
    connect: jest.fn(),
    query: jest.fn(),
    end: jest.fn(),
  })),
  Pool: jest.fn(() => ({
    connect: jest.fn(),
    query: jest.fn(),
    end: jest.fn(),
  })),
}));

// Mock vendor and inventory services
jest.mock('../services/vendorService', () => ({
  VendorService: {
    getVendor: jest.fn(),
    createVendor: jest.fn(),
    updateVendor: jest.fn(),
    deleteVendor: jest.fn(),
  },
}));

jest.mock('../services/inventoryService', () => ({
  InventoryService: {
    getItem: jest.fn(),
    updateStock: jest.fn(),
    checkStockAvailability: jest.fn(),
    reserveStock: jest.fn(),
  },
}));

jest.mock('../services/notificationService', () => ({
  NotificationService: {
    sendNotification: jest.fn(),
    sendEmail: jest.fn(),
    notifyApprovalRequired: jest.fn(),
  },
}));

// Global test timeout
jest.setTimeout(30000);

// Clean up after each test
afterEach(() => {
  jest.clearAllMocks();
});

// Global error handler
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection during test:', reason);
});

export {};