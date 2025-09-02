import { CommunicationConfig } from './types';

/**
 * Example configuration for the Communications service
 * This demonstrates how to configure WhatsApp, SMS, and Email services
 */
export const exampleConfig: CommunicationConfig = {
  // WhatsApp Configuration (Gupshup)
  whatsapp: {
    enabled: true,
    apiUrl: 'https://api.gupshup.io/sm/api/v1',
    apiKey: process.env.GUPSHUP_API_KEY || 'your-gupshup-api-key',
    appName: process.env.GUPSHUP_APP_NAME || 'your-app-name',
    source: process.env.GUPSHUP_SOURCE || '917834811114', // Your WhatsApp Business number
    rateLimits: {
      perMinute: 10,
      perHour: 500,
      perDay: 5000
    }
  },

  // SMS Configuration (Twilio)
  sms: {
    enabled: true,
    accountSid: process.env.TWILIO_ACCOUNT_SID || 'your-twilio-account-sid',
    authToken: process.env.TWILIO_AUTH_TOKEN || 'your-twilio-auth-token',
    fromNumber: process.env.TWILIO_FROM_NUMBER || '+1234567890',
    rateLimits: {
      perMinute: 20,
      perHour: 1000,
      perDay: 10000
    }
  },

  // Email Configuration (SMTP)
  email: {
    enabled: true,
    smtp: {
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USER || 'your-email@gmail.com',
        pass: process.env.SMTP_PASS || 'your-app-password'
      }
    },
    from: {
      name: process.env.FROM_NAME || 'APEnt System',
      address: process.env.FROM_EMAIL || 'noreply@apent.com'
    },
    rateLimits: {
      perMinute: 30,
      perHour: 1000,
      perDay: 5000
    }
  },

  // Queue Configuration (Redis)
  queue: {
    redis: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      db: parseInt(process.env.REDIS_DB || '0')
    },
    options: {
      defaultJobOptions: {
        removeOnComplete: 100,
        removeOnFail: 50,
        attempts: 3,
        backoff: 'exponential'
      }
    }
  },

  // Template Configuration
  templates: {
    basePath: './templates',
    cacheEnabled: true,
    cacheTTL: 3600 // 1 hour
  }
};

/**
 * Development configuration with mock services
 */
export const devConfig: CommunicationConfig = {
  ...exampleConfig,
  whatsapp: {
    ...exampleConfig.whatsapp,
    enabled: false // Disable in development
  },
  sms: {
    ...exampleConfig.sms,
    enabled: false // Disable in development
  },
  email: {
    ...exampleConfig.email,
    enabled: true, // Keep email enabled for testing
    smtp: {
      host: 'localhost',
      port: 1025, // MailHog or similar local SMTP server
      secure: false,
      auth: {
        user: '',
        pass: ''
      }
    }
  }
};

/**
 * Test configuration for unit tests
 */
export const testConfig: CommunicationConfig = {
  whatsapp: {
    enabled: false,
    apiUrl: 'http://localhost:3000/mock-gupshup',
    apiKey: 'test-api-key',
    appName: 'test-app',
    source: '1234567890',
    rateLimits: { perMinute: 100, perHour: 1000, perDay: 10000 }
  },
  sms: {
    enabled: false,
    accountSid: 'test-account-sid',
    authToken: 'test-auth-token',
    fromNumber: '+1234567890',
    rateLimits: { perMinute: 100, perHour: 1000, perDay: 10000 }
  },
  email: {
    enabled: false,
    smtp: {
      host: 'localhost',
      port: 587,
      secure: false,
      auth: { user: 'test', pass: 'test' }
    },
    from: { name: 'Test System', address: 'test@example.com' },
    rateLimits: { perMinute: 100, perHour: 1000, perDay: 10000 }
  },
  queue: {
    redis: {
      host: 'localhost',
      port: 6379,
      db: 15 // Use different DB for tests
    },
    options: {
      defaultJobOptions: {
        removeOnComplete: 10,
        removeOnFail: 10,
        attempts: 1,
        backoff: 'fixed'
      }
    }
  },
  templates: {
    basePath: './test-templates',
    cacheEnabled: false,
    cacheTTL: 0
  }
};
