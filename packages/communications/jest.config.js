module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
  ],
  coverageDirectory: 'coverage',
  testTimeout: 10000,
  moduleNameMapper: {
    '^@apent/shared': '<rootDir>/../shared/src',
    '^@apent/common': '<rootDir>/../common/src',
  },
  setupFilesAfterEnv: ['<rootDir>/src/tests/setup.ts'],
};