# 📧 APEnt Communication Templates

Comprehensive email and WhatsApp templates for customer communications including payment reminders, referral rewards, incentive reversals, and dormant customer reactivation.

## 🚀 Features

- **✨ Professional Email Templates** - HTML and plain text versions
- **💬 WhatsApp Templates** - Multiple variants for different scenarios
- **🎨 Responsive Design** - Mobile-optimized email layouts
- **🔧 Template Engine Integration** - Works seamlessly with Handlebars
- **📊 Rich Data Support** - Comprehensive variable substitution
- **🌐 Localization Ready** - Support for multiple languages and currencies
- **🧪 Testing Suite** - Built-in template validation and testing

## 📁 Template Structure

```
templates/
├── email/
│   ├── paymentReminder.ts          # Payment reminder emails
│   ├── referralRewardApproval.ts   # Referral reward notifications
│   ├── incentiveReversal.ts        # Incentive reversal notifications
│   ├── dormantCustomerReactivation.ts # Win-back campaigns
│   └── index.ts
├── whatsapp/
│   └── index.ts                    # All WhatsApp message templates
├── index.ts                        # Main template exports
└── usage-examples.ts               # Implementation examples
```

## 🎯 Available Templates

### 💳 Payment Reminder Templates

**Email Features:**
- Urgency-based styling (high/medium/low priority)
- Payment method options and links
- Late fee calculations
- Responsive design with countdown timers
- Professional invoice-style layout

**WhatsApp Variants:**
- `urgent` - For overdue payments
- `reminder` - Standard due date reminders
- `gentle` - Soft reminder for good customers
- `followUp` - After payment link interaction

### 🎉 Referral Reward Approval Templates

**Email Features:**
- Celebration-themed design with animations
- Comprehensive reward breakdown
- Achievement badges and tier progress
- Referral performance statistics
- Social sharing encouragement

**WhatsApp Variants:**
- `approval` - Main reward approval notification
- `achievement` - Special achievement unlocks
- `monthlySummary` - Monthly performance summaries

### ⚠️ Incentive Reversal Notification Templates

**Email Features:**
- Professional warning-style design
- Detailed reversal reasoning
- Timeline of events
- Dispute process guidance
- Account impact calculations

**WhatsApp Variants:**
- `notification` - Main reversal notification
- `disputeHelp` - Dispute process assistance
- `resolution` - Dispute outcome updates

### 💎 Dormant Customer Reactivation Templates

**Email Features:**
- Emotional reconnection messaging
- Personalized account statistics
- Exclusive comeback offers
- What's new since they left
- Progressive reactivation campaigns

**WhatsApp Variants:**
- `missYou` - Main win-back message
- `exclusiveOffer` - Special discount offers
- `checkIn` - Gentle reconnection attempt
- `lastAttempt` - Final outreach message
- `welcomeBack` - Return celebration

## 🛠️ Usage Examples

### Basic Template Rendering

```typescript
import { TemplateEngine, templateRegistry } from '@apent/communications';

// Initialize template engine
const templateEngine = new TemplateEngine({
  enableCache: true,
  defaultLocale: 'en-IN'
});

// Register templates
templateEngine.registerTemplates(templateRegistry.email);

// Render payment reminder
const emailData = {
  customerName: 'John Doe',
  orderNumber: 'ORD-2025-001',
  amount: 25000,
  dueDate: '15th August 2025',
  urgencyLevel: 'high'
};

const emailHtml = await templateEngine.render('paymentReminder', emailData);
```

### WhatsApp Message Generation

```typescript
import { whatsappTemplates } from '@apent/communications';

const messageData = {
  customerName: 'Jane Smith',
  rewardAmount: 5000,
  referralId: 'REF-2025-123',
  totalEarned: 25000
};

const message = await templateEngine.render(
  whatsappTemplates.referralRewardApproval.approval,
  messageData
);
```

### Complete Integration Example

```typescript
import { 
  CommunicationsService,
  templateRegistry,
  TemplateData
} from '@apent/communications';

class NotificationService {
  private comms: CommunicationsService;

  constructor() {
    this.comms = new CommunicationsService({
      // Your configuration
    });
    
    // Register all templates
    this.comms.registerTemplates(templateRegistry);
  }

  async sendPaymentReminder(customer: Customer, order: Order): Promise<void> {
    const data: TemplateData = {
      customerName: customer.name,
      orderNumber: order.id,
      amount: order.amount,
      dueDate: order.dueDate,
      urgencyLevel: this.calculateUrgency(order)
    };

    // Send email
    await this.comms.sendEmail({
      to: customer.email,
      template: 'paymentReminder',
      data
    });

    // Send WhatsApp
    if (customer.whatsappOptIn) {
      await this.comms.sendWhatsApp({
        to: customer.phone,
        template: `whatsapp.paymentReminder.${data.urgencyLevel}`,
        data
      });
    }
  }
}
```

## 🎨 Template Customization

### Email Styling

Each email template includes comprehensive CSS styling:

```css
/* Responsive design */
@media (max-width: 600px) {
  .container {
    margin: 10px;
    border-radius: 0;
  }
}

/* Urgency-based styling */
.urgency-high {
  background-color: #ffebee;
  border: 2px solid #f44336;
}

/* Interactive elements */
.cta-button:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0,0,0,0.2);
}
```

### Variable Substitution

Templates support comprehensive variable substitution:

```handlebars
{{customerName}} <!-- Simple variable -->
{{#if overdueDays}} <!-- Conditional content -->
  Payment is {{overdueDays}} days overdue
{{/if}}
{{#each newFeatures}} <!-- Loop iteration -->
  - {{title}}: {{description}}
{{/each}}
```

## 📊 Template Data Schema

### Core Fields (All Templates)

```typescript
interface TemplateData {
  // Customer information
  customerName: string;
  companyName: string;
  senderName: string;
  senderTitle?: string;
  
  // Contact information
  supportPhone: string;
  supportEmail: string;
  whatsappNumber: string;
  currentYear: number;
}
```

### Payment Reminder Fields

```typescript
interface PaymentReminderData extends TemplateData {
  orderNumber: string;
  amount: number;
  dueDate: string;
  overdueDays?: number;
  urgencyLevel: 'low' | 'medium' | 'high';
  paymentLink: string;
  lateFee?: number;
}
```

### Referral Reward Fields

```typescript
interface ReferralRewardData extends TemplateData {
  rewardAmount: number;
  rewardType: string;
  referralId: string;
  referredCustomerName: string;
  totalReferrals: number;
  totalEarned: number;
  successRate: number;
  referralCode: string;
}
```

## 🧪 Testing

### Running Template Tests

```bash
# Test all templates
npm run test:templates

# Test specific template type
npm run test:templates -- --type=email
npm run test:templates -- --type=whatsapp

# Validate template syntax
npm run validate:templates
```

### Manual Testing

```typescript
import { testSuite } from '@apent/communications/templates/usage-examples';

// Test all templates
await testSuite.testAllTemplates();

// Validate template syntax
testSuite.validateTemplates();
```

## 🌐 Localization Support

Templates are designed for easy localization:

```typescript
// Language-specific templates
const templateEngine = new TemplateEngine({
  defaultLocale: 'en-IN',
  supportedLocales: ['en-IN', 'hi-IN', 'ta-IN']
});

// Currency formatting
const formatCurrency = (amount: number, locale: string) => {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'INR'
  }).format(amount);
};
```

## 🔧 Configuration Options

```typescript
const config = {
  templates: {
    enableCache: true,
    cacheTimeout: 3600000, // 1 hour
    defaultLocale: 'en-IN',
    fallbackTemplate: 'default',
    
    // Email specific
    email: {
      defaultSender: 'noreply@apent.com',
      defaultSenderName: 'APEnt Team',
      trackingEnabled: true,
      unsubscribeLink: 'https://apent.com/unsubscribe',
    },
    
    // WhatsApp specific  
    whatsapp: {
      maxLength: 1600, // Character limit
      enableEmojis: true,
      businessName: 'APEnt Technologies'
    }
  }
};
```

## 📈 Analytics & Tracking

Templates include analytics tracking:

```html
<!-- Email open tracking -->
<img src="{{trackingPixel}}" width="1" height="1" />

<!-- Link tracking -->
<a href="{{trackingLink}}" data-track="cta-payment">Pay Now</a>
```

## 🚀 Performance Optimization

- **Template Caching** - Compiled templates cached in memory
- **Lazy Loading** - Templates loaded on demand
- **Compression** - Minified HTML output
- **CDN Assets** - External assets served from CDN

## 🛡️ Security Features

- **XSS Prevention** - All user input sanitized
- **CSRF Protection** - Secure form tokens
- **Link Validation** - All URLs validated before inclusion
- **Content Security Policy** - Strict CSP headers for emails

## 📋 Best Practices

### Email Templates
1. **Keep it responsive** - Always test on mobile devices
2. **Use inline CSS** - Better email client compatibility
3. **Include plain text** - Fallback for email clients
4. **Test thoroughly** - Different email clients render differently

### WhatsApp Templates
1. **Be concise** - Respect character limits
2. **Use emojis wisely** - Enhance but don't overwhelm
3. **Include clear CTAs** - Make actions obvious
4. **Personalize content** - Use customer data effectively

## 📞 Support

For template-related questions or customizations:

- **Email:** templates@apent.com
- **Documentation:** https://docs.apent.com/templates
- **GitHub Issues:** https://github.com/apent/templates/issues

---

**Built with ❤️ by the APEnt Team**
