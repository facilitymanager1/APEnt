import { CommunicationsService } from '../services/CommunicationsService';

describe('CommunicationsService', () => {
  let service: CommunicationsService;

  beforeAll(() => {
    // Mock configuration
    const mockConfig = {
      whatsapp: {
        enabled: false,
        apiUrl: 'test',
        apiKey: 'test',
        appName: 'test',
        source: 'test',
        rateLimits: { perMinute: 10, perHour: 100, perDay: 1000 }
      },
      sms: {
        enabled: false,
        accountSid: 'test',
        authToken: 'test',
        fromNumber: 'test',
        rateLimits: { perMinute: 10, perHour: 100, perDay: 1000 }
      },
      email: {
        enabled: false,
        smtp: {
          host: 'test',
          port: 587,
          secure: false,
          auth: { user: 'test', pass: 'test' }
        },
        from: { name: 'test', address: 'test@test.com' },
        rateLimits: { perMinute: 10, perHour: 100, perDay: 1000 }
      },
      templates: {
        basePath: './templates',
        cacheEnabled: false,
        cacheTTL: 0
      }
    };

    service = new CommunicationsService(mockConfig);
  });

  test('should create CommunicationsService instance', () => {
    expect(service).toBeInstanceOf(CommunicationsService);
  });

  test('should generate report', async () => {
    const report = await service.generateReport(
      'delivery_summary',
      new Date('2025-01-01'),
      new Date('2025-01-31')
    );

    expect(report).toBeDefined();
    expect(report.type).toBe('delivery_summary');
    expect(report.summary.totalMessages).toBe(0);
  });
});