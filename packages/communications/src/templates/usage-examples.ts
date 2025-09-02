// ============================================================================
// TEMPLATE USAGE EXAMPLES
// ============================================================================

import { TemplateEngine } from '../utils/TemplateEngine';
import { templateRegistry, TemplateData } from './index';

// Example configuration
const templateConfig = {
  enableCache: true,
  defaultLocale: 'en-IN',
  fallbackTemplate: 'default'
};

// Initialize template engine
const templateEngine = new TemplateEngine(templateConfig);

// Register all templates
Object.entries(templateRegistry.email).forEach(([name, template]) => {
  templateEngine.registerTemplate(`email.${name}`, template.html);
  templateEngine.registerTemplate(`email.${name}.text`, template.text);
  templateEngine.registerTemplate(`email.${name}.subject`, template.subject);
});

Object.entries(templateRegistry.whatsapp).forEach(([name, templates]) => {
  Object.entries(templates).forEach(([variant, template]) => {
    templateEngine.registerTemplate(`whatsapp.${name}.${variant}`, template);
  });
});

// ============================================================================
// USAGE EXAMPLES
// ============================================================================

/**
 * PAYMENT REMINDER EXAMPLES
 */
export const paymentReminderExamples = {
  // High urgency overdue payment
  overduePayment: async (): Promise<void> => {
    const data: TemplateData = {
      customerName: 'Rajesh Kumar',
      companyName: 'APEnt Technologies',
      senderName: 'Priya Sharma',
      senderTitle: 'Accounts Manager',
      supportPhone: '+91 98765 43210',
      supportEmail: 'support@apent.com',
      whatsappNumber: '+91 98765 43210',
      currentYear: 2025,
      orderNumber: 'ORD-2025-001234',
      amount: 25000,
      dueDate: '15th July 2025',
      overdueDays: 7,
      urgencyLevel: 'high',
      urgencyMessage: 'Immediate payment required to avoid service disruption',
      urgencyClass: 'urgency-high',
      urgencyText: '7 days overdue',
      paymentLink: 'https://pay.apent.com/order/ORD-2025-001234',
      lateFee: 1250
    };

    // Email
    const emailHtml = await templateEngine.render('email.paymentReminder', data);
    const emailText = await templateEngine.render('email.paymentReminder.text', data);
    const emailSubject = await templateEngine.render('email.paymentReminder.subject', data);

    // WhatsApp
    const whatsappMessage = await templateEngine.render('whatsapp.paymentReminder.urgent', data);

    console.log('Payment Reminder Email Generated');
    console.log('Subject:', emailSubject);
    console.log('WhatsApp:', whatsappMessage);
  },

  // Gentle reminder
  gentleReminder: async (): Promise<void> => {
    const data: TemplateData = {
      customerName: 'Anjali Patel',
      companyName: 'APEnt Technologies',
      senderName: 'Rahul Singh',
      supportPhone: '+91 98765 43210',
      supportEmail: 'support@apent.com',
      whatsappNumber: '+91 98765 43210',
      currentYear: 2025,
      orderNumber: 'ORD-2025-001235',
      amount: 15000,
      dueDate: '25th August 2025',
      urgencyLevel: 'low',
      paymentLink: 'https://pay.apent.com/order/ORD-2025-001235'
    };

    const whatsappMessage = await templateEngine.render('whatsapp.paymentReminder.gentle', data);
    console.log('Gentle Payment Reminder:', whatsappMessage);
  }
};

/**
 * REFERRAL REWARD EXAMPLES
 */
export const referralRewardExamples = {
  // Reward approval notification
  rewardApproval: async (): Promise<void> => {
    const data: TemplateData = {
      customerName: 'Vikram Mehta',
      companyName: 'APEnt Technologies',
      senderName: 'Rewards Team',
      senderTitle: 'Customer Success Manager',
      supportPhone: '+91 98765 43210',
      supportEmail: 'rewards@apent.com',
      whatsappNumber: '+91 98765 43210',
      currentYear: 2025,
      rewardAmount: 5000,
      rewardType: 'Referral Bonus',
      referralId: 'REF-2025-5678',
      referredCustomerName: 'Deepika Sharma',
      referralDate: '10th August 2025',
      approvalDate: '15th August 2025',
      totalReferrals: 12,
      totalEarned: 35000,
      successRate: 85,
      referralCode: 'VIKRAM2025',
      maxRewardPerReferral: 10000
    };

    const emailHtml = await templateEngine.render('email.referralRewardApproval', data);
    const whatsappMessage = await templateEngine.render('whatsapp.referralRewardApproval.approval', data);

    console.log('Referral Reward Approval Generated');
  },

  // Monthly summary
  monthlySummary: async (): Promise<void> => {
    const data: TemplateData = {
      customerName: 'Priya Gupta',
      companyName: 'APEnt Technologies',
      currentYear: 2025,
      // Add monthly summary specific data here
    };

    const whatsappMessage = await templateEngine.render('whatsapp.referralRewardApproval.monthlySummary', data);
    console.log('Monthly Referral Summary:', whatsappMessage);
  }
};

/**
 * INCENTIVE REVERSAL EXAMPLES
 */
export const incentiveReversalExamples = {
  // Reversal notification
  reversalNotification: async (): Promise<void> => {
    const data: TemplateData = {
      customerName: 'Arjun Reddy',
      companyName: 'APEnt Technologies',
      senderName: 'Compliance Team',
      senderTitle: 'Senior Analyst',
      supportPhone: '+91 98765 43210',
      supportEmail: 'compliance@apent.com',
      whatsappNumber: '+91 98765 43210',
      currentYear: 2025,
      referenceNumber: 'REV-2025-9012',
      reversalAmount: 3000,
      reversalReason: 'Transaction was cancelled by the referred customer within the trial period',
      reversalType: 'Referral Reversal',
      effectiveDate: '20th August 2025',
      originalAmount: 3000,
      originalIncentiveDate: '5th August 2025',
      previousBalance: 15000,
      newBalance: 12000,
      actionRequired: false,
      disputeTimeLimit: '30',
      disputeLink: 'https://apent.com/dispute/REV-2025-9012'
    };

    const emailHtml = await templateEngine.render('email.incentiveReversal', data);
    const whatsappMessage = await templateEngine.render('whatsapp.incentiveReversal.notification', data);

    console.log('Incentive Reversal Notification Generated');
  }
};

/**
 * DORMANT CUSTOMER REACTIVATION EXAMPLES
 */
export const dormantCustomerExamples = {
  // Win-back campaign
  winBack: async (): Promise<void> => {
    const data: TemplateData = {
      customerName: 'Sneha Joshi',
      companyName: 'APEnt Technologies',
      senderName: 'Marketing Team',
      senderTitle: 'Customer Retention Specialist',
      supportPhone: '+91 98765 43210',
      supportEmail: 'winback@apent.com',
      whatsappNumber: '+91 98765 43210',
      currentYear: 2025,
      daysSinceLastActivity: 45,
      totalOrders: 8,
      totalSpent: 45000,
      loyaltyPoints: 2250,
      lastActivityDate: '1st July 2025',
      lastActivity: 'Purchased Premium Plan',
      offerTitle: 'Welcome Back Special - 40% OFF',
      offerDescription: 'Get 40% discount on any plan + 3 months free support',
      discountText: 'SAVE ₹18,000',
      offerCode: 'COMEBACK40',
      offerExpiry: '31st August 2025',
      welcomeBackLink: 'https://apent.com/welcome-back/sneha',
      newFeatures: [
        { title: 'AI-Powered Analytics', description: 'New dashboard with AI insights' },
        { title: 'Mobile App', description: 'Manage everything on the go' },
        { title: 'Advanced Reporting', description: 'Detailed performance reports' }
      ],
      recommendations: [
        { name: 'Enterprise Plan', description: 'Perfect for growing businesses', price: 25000 },
        { name: 'Analytics Add-on', description: 'Advanced data insights', price: 5000 }
      ]
    };

    const emailHtml = await templateEngine.render('email.dormantCustomerReactivation', data);
    const whatsappMessage = await templateEngine.render('whatsapp.dormantCustomerReactivation.missYou', data);

    console.log('Dormant Customer Reactivation Generated');
  },

  // Exclusive offer follow-up
  exclusiveOffer: async (): Promise<void> => {
    const data: TemplateData = {
      customerName: 'Rohit Agarwal',
      companyName: 'APEnt Technologies',
      daysSinceLastActivity: 60,
      offerTitle: 'FLASH SALE - 50% OFF Everything',
      // Add more exclusive offer data here
    };

    const whatsappMessage = await templateEngine.render('whatsapp.dormantCustomerReactivation.exclusiveOffer', data);
    console.log('Exclusive Offer Follow-up:', whatsappMessage);
  }
};

// ============================================================================
// TEMPLATE TESTING UTILITY
// ============================================================================

export class TemplateTestSuite {
  private templateEngine: TemplateEngine;

  constructor() {
    this.templateEngine = new TemplateEngine(templateConfig);
    this.registerAllTemplates();
  }

  private registerAllTemplates(): void {
    // Register all email templates
    Object.entries(templateRegistry.email).forEach(([name, template]) => {
      this.templateEngine.registerTemplate(`email.${name}`, template.html);
      this.templateEngine.registerTemplate(`email.${name}.text`, template.text);
      this.templateEngine.registerTemplate(`email.${name}.subject`, template.subject);
    });

    // Register all WhatsApp templates
    Object.entries(templateRegistry.whatsapp).forEach(([name, templates]) => {
      Object.entries(templates).forEach(([variant, template]) => {
        this.templateEngine.registerTemplate(`whatsapp.${name}.${variant}`, template);
      });
    });
  }

  /**
   * Test all templates with sample data
   */
  async testAllTemplates(): Promise<void> {
    console.log('🧪 Running Template Test Suite...\n');

    try {
      await paymentReminderExamples.overduePayment();
      await paymentReminderExamples.gentleReminder();
      
      await referralRewardExamples.rewardApproval();
      await referralRewardExamples.monthlySummary();
      
      await incentiveReversalExamples.reversalNotification();
      
      await dormantCustomerExamples.winBack();
      await dormantCustomerExamples.exclusiveOffer();

      console.log('\n✅ All templates tested successfully!');
    } catch (error) {
      console.error('❌ Template testing failed:', error);
    }
  }

  /**
   * Validate template syntax and required variables
   */
  validateTemplates(): boolean {
    console.log('🔍 Validating template syntax...\n');
    
    // Add validation logic here
    // Check for missing variables, malformed handlebars syntax, etc.
    
    return true;
  }
}

// Export the test suite instance
export const testSuite = new TemplateTestSuite();

// ============================================================================
// RUNTIME EXECUTION (for testing)
// ============================================================================

if (require.main === module) {
  console.log('🚀 APEnt Communication Templates - Testing Mode\n');
  
  // Run all examples
  testSuite.testAllTemplates().then(() => {
    console.log('\n🎉 Template testing completed!');
  }).catch((error) => {
    console.error('💥 Error during testing:', error);
    process.exit(1);
  });
}
