/**
 * Application configuration
 */
export interface AppConfig {
  port: number;
  nodeEnv: string;
  logLevel: string;
  apiBaseUrl: string;
  jwtSecret: string;
  jwtRefreshSecret: string;
  jwtExpiresIn: string;
  jwtRefreshExpiresIn: string;
  database: DatabaseConfig;
  redis: RedisConfig;
}

export interface DatabaseConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  ssl?: boolean;
}

export interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  database?: number;
}

/**
 * Load configuration from environment variables
 */
export const loadConfig = (): AppConfig => {
  return {
    port: parseInt(process.env.PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
    logLevel: process.env.LOG_LEVEL || 'info',
    apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:3000',
    jwtSecret: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
    jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    database: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      database: process.env.DB_NAME || 'apent',
      ssl: process.env.DB_SSL === 'true',
    },
    redis: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD,
      database: parseInt(process.env.REDIS_DATABASE || '0', 10),
    },
  };
};

/**
 * Validate required environment variables
 */
export const validateConfig = (config: AppConfig): void => {
  const requiredVars = [
    'JWT_SECRET',
    'JWT_REFRESH_SECRET',
    'DB_HOST',
    'DB_USERNAME',
    'DB_PASSWORD',
    'DB_NAME',
  ];

  const missing = requiredVars.filter(varName => {
    const value = process.env[varName];
    return !value || value.trim() === '';
  });

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
};

/**
 * Get service-specific configuration
 */
export const getServiceConfig = (serviceName: string): Partial<AppConfig> => {
  const baseConfig = loadConfig();
  
  // Service-specific port assignments
  const servicePorts: Record<string, number> = {
    api: 3000,
    procurement: 3001,
    finance: 3002,
    crm: 3003,
    incentive: 3004,
    audit: 3005,
  };

  return {
    ...baseConfig,
    port: servicePorts[serviceName] || baseConfig.port,
  };
};
