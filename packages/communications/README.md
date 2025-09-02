# @apent/communications

A comprehensive communication service package that provides unified messaging capabilities across WhatsApp, SMS, and Email channels with fallback mechanisms, template management, and delivery tracking.

## Features

- **Multi-Channel Support**: WhatsApp (Gupshup), SMS (Twilio), and Email (SMTP)
- **Automatic Fallback**: Seamless fallback between channels when primary channel fails
- **Template Engine**: Dynamic message templates with variable substitution
- **Queue Management**: Message queuing with retry logic and rate limiting
- **Delivery Tracking**: Real-time delivery status monitoring and reporting
- **Campaign Management**: Bulk messaging and campaign execution
- **Notification System**: Pre-built notification types for common use cases
- **Type Safety**: Full TypeScript support with comprehensive type definitions
- **Validation**: Input validation and sanitization for security

## Installation

```bash
npm install @apent/communications
```

## Quick Start

```typescript
import { CommunicationsService } from '@apent/communications';

// Initialize the service
const commsService = new CommunicationsService({
  whatsapp: {
    enabled: true,
    apiUrl: 'https://api.gupshup.io/sm/api/v1',
    apiKey: 'your-gupshup-api-key',
    appName: 'your-app-name',
    source: '917834811114',
    rateLimits: { perMinute: 10, perHour: 500, perDay: 5000 }
  },
  sms: {
    enabled: true,
    accountSid: 'your-twilio-account-sid',
    authToken: 'your-twilio-auth-token',
    fromNumber: '+1234567890',
    rateLimits: { perMinute: 20, perHour: 1000, perDay: 10000 }
  },
  email: {
    enabled: true,
    smtp: {
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: { user: 'your-email@gmail.com', pass: 'your-app-password' }
    },
    from: { name: 'Your Company', address: 'noreply@yourcompany.com' },
    rateLimits: { perMinute: 30, perHour: 1000, perDay: 5000 }
  },
  // ... other config
});

// Send a message with automatic fallback
const message = {
  id: 'msg_123',
  type: 'whatsapp' as const,
  priority: 'normal' as const,
  recipient: {
    id: 'user_456',
    name: 'John Doe',
    phone: '+919876543210',
    email: 'john@example.com',
    whatsappNumber: '+919876543210'
  },
  content: {
    text: 'Hello John! Your order has been confirmed.',
    template: {
      name: 'order_confirmation',
      variables: { orderNumber: 'ORD-123', amount: 1500 }
    }
  },
  fallbackEnabled: true
};

const result = await commsService.sendMessage(message);
console.log('Message sent:', result);
```

## Core Services

### WhatsApp Service (Gupshup)

```typescript
import { WhatsAppService } from '@apent/communications';

const whatsappService = new WhatsAppService({
  enabled: true,
  apiUrl: 'https://api.gupshup.io/sm/api/v1',
  apiKey: 'your-api-key',
  appName: 'your-app',
  source: '917834811114',
  rateLimits: { perMinute: 10, perHour: 500, perDay: 5000 }
});

// Send text message
await whatsappService.sendMessage({
  id: 'msg_1',
  type: 'whatsapp',
  recipient: { id: '1', name: 'User', whatsappNumber: '+919876543210' },
  content: { text: 'Hello from WhatsApp!' }
});

// Send template message
await whatsappService.sendMessage({
  id: 'msg_2',
  type: 'whatsapp',
  recipient: { id: '1', name: 'User', whatsappNumber: '+919876543210' },
  content: {
    template: {
      name: 'payment_reminder',
      variables: { name: 'John', amount: 1500, dueDate: '2024-02-15' }
    }
  }
});

// Send media message
await whatsappService.sendMessage({
  id: 'msg_3',
  type: 'whatsapp',
  recipient: { id: '1', name: 'User', whatsappNumber: '+919876543210' },
  content: {
    text: 'Check out this image!',
    media: [{
      type: 'image',
      url: 'https://example.com/image.jpg',
      caption: 'Product image'
    }]
  }
});
```

### SMS Service (Twilio)

```typescript
import { SMSService } from '@apent/communications';

const smsService = new SMSService({
  enabled: true,
  accountSid: 'your-account-sid',
  authToken: 'your-auth-token',
  fromNumber: '+1234567890',
  rateLimits: { perMinute: 20, perHour: 1000, perDay: 10000 }
});

// Send SMS
await smsService.sendMessage({
  id: 'sms_1',
  type: 'sms',
  recipient: { id: '1', name: 'User', phone: '+919876543210' },
  content: { text: 'Your OTP is: 123456' }
});

// Validate phone number
const isValid = await smsService.validatePhoneNumber('+919876543210');
```

### Email Service (SMTP)

```typescript
import { EmailService } from '@apent/communications';

const emailService = new EmailService({
  enabled: true,
  smtp: {
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: { user: 'your-email@gmail.com', pass: 'your-password' }
  },
  from: { name: 'Your Company', address: 'noreply@yourcompany.com' },
  rateLimits: { perMinute: 30, perHour: 1000, perDay: 5000 }
});

// Send email
await emailService.sendMessage({
  id: 'email_1',
  type: 'email',
  recipient: { id: '1', name: 'User', email: 'user@example.com' },
  content: {
    subject: 'Welcome to our service!',
    text: 'Thank you for joining us.',
    html: '<h1>Welcome!</h1><p>Thank you for joining us.</p>'
  }
});

// Send email with attachments
await emailService.sendMessage({
  id: 'email_2',
  type: 'email',
  recipient: { id: '1', name: 'User', email: 'user@example.com' },
  content: {
    subject: 'Invoice attached',
    text: 'Please find your invoice attached.',
    attachments: [{
      filename: 'invoice.pdf',
      content: pdfBuffer,
      contentType: 'application/pdf',
      size: pdfBuffer.length
    }]
  }
});
```

## Template Engine

```typescript
import { TemplateEngine } from '@apent/communications';

const templateEngine = new TemplateEngine({
  basePath: './templates',
  cacheEnabled: true,
  cacheTTL: 3600
});

// Register templates
templateEngine.registerTemplate('welcome', 'Hello {{name}}! Welcome to {{company}}.');

// Render template
const content = templateEngine.render('welcome', { 
  name: 'John', 
  company: 'APEnt' 
});
// Output: "Hello John! Welcome to APEnt."

// Channel-specific templates
templateEngine.registerTemplate('payment_reminder_whatsapp', `
🔔 *Payment Reminder*
Dear {{name}}, your payment of ₹{{amount}} is due on {{dueDate}}.
`);

templateEngine.registerTemplate('payment_reminder_email', `
Subject: Payment Reminder - Invoice {{invoiceNumber}}
Dear {{name}},
This is a reminder that your payment of ₹{{amount}} is due on {{dueDate}}.
`);

// Render for specific channel
const whatsappContent = templateEngine.renderForChannel('payment_reminder', 'whatsapp', {
  name: 'John',
  amount: 1500,
  dueDate: '2024-02-15'
});
```

## Campaign Management

```typescript
// Execute a marketing campaign
const campaignResult = await commsService.executeCampaign({
  id: 'campaign_001',
  name: 'Holiday Sale Announcement',
  type: 'marketing',
  template: {
    name: 'holiday_sale',
    subject: 'Holiday Sale - Up to 50% Off!',
    content: 'Hi {{name}}! Enjoy up to 50% off on all products. Shop now!',
    variables: { discount: '50%' }
  },
  recipients: [
    { id: '1', name: 'John', phone: '+919876543210', email: 'john@example.com' },
    { id: '2', name: 'Jane', phone: '+919876543211', email: 'jane@example.com' }
  ],
  channels: ['whatsapp', 'email'],
  priority: 'normal',
  fallbackEnabled: true,
  trackingEnabled: true
});

console.log('Campaign Results:', {
  status: campaignResult.status,
  deliveryRate: campaignResult.metrics.deliveryRate,
  sentCount: campaignResult.metrics.sentCount,
  failedCount: campaignResult.metrics.failedCount
});
```

## Notification System

```typescript
// Send payment reminder
await commsService.sendPaymentReminder({
  recipient: {
    id: 'user_123',
    name: 'John Doe',
    phone: '+919876543210',
    email: 'john@example.com'
  },
  channels: ['whatsapp', 'sms'],
  context: {
    amount: 2500,
    dueDate: '2024-02-15',
    invoiceNumber: 'INV-001',
    companyName: 'APEnt Solutions'
  }
});

// Send approval notification
await commsService.sendApprovalNotification({
  recipient: {
    id: 'manager_456',
    name: 'Jane Manager',
    email: 'manager@company.com'
  },
  channels: ['email'],
  context: {
    requestType: 'Purchase Order',
    requestId: 'PO-001',
    submittedBy: 'John Doe',
    amount: 15000,
    description: 'Office supplies procurement'
  }
});
```

## Validation and Security

```typescript
import { ConfigValidator } from '@apent/communications';

// Validate configuration
const configValidation = ConfigValidator.validateConfig(config);
if (!configValidation.valid) {
  console.error('Config errors:', configValidation.errors);
}

// Validate message
const messageValidation = ConfigValidator.validateMessage(message);
if (!messageValidation.valid) {
  console.error('Message errors:', messageValidation.errors);
}

// Channel-specific validation
const whatsappValidation = ConfigValidator.validateMessageForChannel(message, 'whatsapp');

// Sanitize message content
const sanitizedMessage = ConfigValidator.sanitizeMessage(message);
```

## Error Handling

```typescript
try {
  const result = await commsService.sendMessage(message);
  console.log('Success:', result);
} catch (error) {
  if (error instanceof CommunicationError) {
    console.error('Communication error:', {
      code: error.code,
      type: error.type,
      provider: error.provider,
      retryable: error.retryable,
      messageId: error.messageId
    });
    
    if (error.retryable) {
      // Retry logic here
    }
  }
}
```

## Environment Variables

Create a `.env` file in your project root:

```env
# Gupshup WhatsApp
GUPSHUP_API_KEY=your-gupshup-api-key
GUPSHUP_APP_NAME=your-app-name
GUPSHUP_SOURCE=917834811114

# Twilio SMS
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_FROM_NUMBER=+1234567890

# SMTP Email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
FROM_NAME=Your Company Name
FROM_EMAIL=noreply@yourcompany.com

# Redis Queue
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=optional-password
REDIS_DB=0
```

## Advanced Features

### Queue Management

```typescript
import { QueueManager } from '@apent/communications';

const queueManager = new QueueManager(config.queue);
await queueManager.initializeQueues();

// Add message to queue
const jobId = await queueManager.addToQueue('whatsapp', message);

// Add delayed message
const delayedJobId = await queueManager.addDelayedMessage('email', message, 3600000); // 1 hour delay

// Get queue statistics
const stats = await queueManager.getAllQueueStats();
console.log('Queue stats:', stats);
```

### Health Monitoring

```typescript
// Check service health
const health = await commsService.checkHealth();
console.log('Service health:', health);
// Output: { whatsapp: true, sms: true, email: true }

// Individual service health checks
const whatsappHealth = await whatsappService.checkHealth();
const smsHealth = await smsService.checkHealth();
const emailHealth = await emailService.checkHealth();
```

### Reporting

```typescript
// Generate communication report
const report = await commsService.generateReport(
  new Date('2024-01-01'),
  new Date('2024-01-31'),
  {
    messageTypes: ['whatsapp', 'sms'],
    recipients: ['user_123', 'user_456']
  }
);

// Send system report via email
await commsService.sendSystemReport(
  report,
  'Monthly Communication Report',
  ['admin@company.com', 'manager@company.com']
);
```

## API Reference

### Types

- `BaseMessage`: Core message structure
- `Recipient`: Recipient information with contact details
- `MessageContent`: Message content with text, HTML, templates, and media
- `DeliveryStatus`: Delivery tracking information
- `CampaignConfig`: Campaign configuration
- `NotificationConfig`: Notification settings
- `CommunicationConfig`: Service configuration

### Classes

- `CommunicationsService`: Main orchestration service
- `WhatsAppService`: Gupshup WhatsApp integration
- `SMSService`: Twilio SMS integration
- `EmailService`: SMTP email integration
- `TemplateEngine`: Template management and rendering
- `QueueManager`: Message queue management
- `ConfigValidator`: Validation and sanitization

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support and questions:
- Create an issue on GitHub
- Contact the development team
- Check the documentation

---

Built with ❤️ by the APEnt Team
