/**
 * Jest setup file for Finance Service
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
  authenticateToken: jest.fn((req: any, res: any, next: any) => {
    req.user = {
      id: 'test-user-id',
      email: 'test@example.com',
      firstName: 'Finance',
      lastName: 'User',
      role: {
        id: 'role_finance',
        name: 'finance',
        description: 'Finance user role',
        isSystemRole: false,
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
  requirePermission: jest.fn(() => (req: any, res: any, next: any) => next()),
  requirePermissions: jest.fn(() => (req: any, res: any, next: any) => next()),
}));

// Mock database connections
jest.mock('pg', () => ({
  Client: jest.fn(() => ({
    connect: jest.fn(),
    query: jest.fn(() => Promise.resolve({ rows: [] })),
    end: jest.fn(),
  })),
  Pool: jest.fn(() => ({
    connect: jest.fn(),
    query: jest.fn(() => Promise.resolve({ rows: [] })),
    end: jest.fn(),
  })),
}));

// Mock banking adapters
jest.mock('../adapters/bankOfBaroda/BankOfBarodaAdapter', () => ({
  BankOfBarodaAdapter: jest.fn(() => ({
    initiatePayment: jest.fn(() => Promise.resolve({ success: true })),
    getPaymentStatus: jest.fn(() => Promise.resolve({ status: 'SUCCESS' })),
    getAccountBalance: jest.fn(() => Promise.resolve({ balance: 100000 })),
  })),
}));

// Mock crypto for secure operations
jest.mock('crypto', () => {
  const actual = jest.requireActual('crypto') as any;
  return {
    ...actual,
    randomUUID: jest.fn(() => 'test-uuid-123'),
    createHash: jest.fn(() => ({
      update: jest.fn().mockReturnThis(),
      digest: jest.fn(() => 'test-hash'),
    })),
  };
});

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