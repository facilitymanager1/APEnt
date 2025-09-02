import { logger } from '../lib/common';

// Mock logger to prevent console spam during tests
jest.mock('../lib/common', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
  http: {
    createApiResponse: jest.fn(),
    handleError: jest.fn(),
  },
  config: {
    port: 3006,
    nodeEnv: 'test',
    logLevel: 'error'
  }
}));

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';

// Global test timeout
jest.setTimeout(30000);

// Clean up after each test
afterEach(() => {
  jest.clearAllMocks();
});

// Global test utilities
declare global {
  var testHeaders: {
    'X-User-Id': string;
    'X-User-Email': string;
    'Content-Type': string;
  };
}

global.testHeaders = {
  'X-User-Id': 'test-user-123',
  'X-User-Email': 'test@apent.com',
  'Content-Type': 'application/json',
};

// Mock external dependencies
jest.mock('node-cron', () => ({
  schedule: jest.fn(),
  destroy: jest.fn(),
}));
