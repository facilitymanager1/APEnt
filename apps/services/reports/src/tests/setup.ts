/**
 * Jest setup file for Reports Service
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
  AuthRequest: jest.fn(),
  authenticateToken: jest.fn((req, res, next) => {
    req.user = {
      id: 'test-user-id',
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      role: {
        id: 'role_admin',
        name: 'admin',
        description: 'Test admin role',
        isSystemRole: true,
        riskLevel: 'high',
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
    query: jest.fn().mockResolvedValue({ rows: [] }),
    end: jest.fn(),
  })),
  Pool: jest.fn(() => ({
    connect: jest.fn(),
    query: jest.fn().mockResolvedValue({ rows: [] }),
    end: jest.fn(),
  })),
}));

// Mock report generation dependencies
jest.mock('puppeteer', () => ({
  launch: jest.fn(() => ({
    newPage: jest.fn(() => ({
      setContent: jest.fn(),
      pdf: jest.fn().mockResolvedValue(Buffer.from('mock-pdf')),
      close: jest.fn(),
    })),
    close: jest.fn(),
  })),
}));

jest.mock('excel4node', () => ({
  Workbook: jest.fn(() => ({
    addWorksheet: jest.fn(() => ({
      cell: jest.fn(() => ({
        string: jest.fn(),
        number: jest.fn(),
      })),
    })),
    write: jest.fn((path, callback) => callback()),
  })),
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