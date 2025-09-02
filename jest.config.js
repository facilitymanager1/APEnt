module.exports = {
  projects: [
    // Apps
    '<rootDir>/apps/api/jest.config.js',
    
    // Packages
    '<rootDir>/packages/communications/jest.config.js',
    {
      displayName: 'shared',
      testMatch: ['<rootDir>/packages/shared/src/**/*.test.ts'],
      preset: 'ts-jest',
      testEnvironment: 'node',
    },
    {
      displayName: 'auth',
      testMatch: ['<rootDir>/packages/auth/src/**/*.test.ts'],
      preset: 'ts-jest',
      testEnvironment: 'node',
    },
    {
      displayName: 'common',
      testMatch: ['<rootDir>/packages/common/src/**/*.test.ts'],
      preset: 'ts-jest',
      testEnvironment: 'node',
    },

    // Services
    '<rootDir>/apps/services/audit/jest.config.js',
    '<rootDir>/apps/services/finance/jest.config.js',
    '<rootDir>/apps/services/procurement/jest.config.js',
    '<rootDir>/apps/services/reports/jest.config.js',
    '<rootDir>/apps/services/tally-sync/jest.config.js',
    '<rootDir>/apps/services/crm/jest.config.js',
    '<rootDir>/apps/services/coi/jest.config.js',
    '<rootDir>/apps/services/incentive/jest.config.js',
    '<rootDir>/apps/services/inventory/jest.config.js',
  ],
  collectCoverageFrom: [
    'apps/**/src/**/*.ts',
    'packages/**/src/**/*.ts',
    '!**/*.d.ts',
    '!**/node_modules/**',
    '!**/dist/**',
    '!**/lib/**'
  ],
  coverageDirectory: '<rootDir>/coverage',
  coverageReporters: ['text', 'lcov', 'html'],
};