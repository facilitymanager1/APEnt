// ============================================================================
// TEMPLATE INDEX - ALL COMMUNICATION TEMPLATES
// ============================================================================

// Email templates
export * from './email';
export { emailTemplates } from './email';

// WhatsApp templates  
export * from './whatsapp';
export { whatsappTemplates } from './whatsapp';

// Combined template registry for template engine
export const templateRegistry = {
  email: {
    paymentReminder: require('./email/paymentReminder').default,
    referralRewardApproval: require('./email/referralRewardApproval').default,
    incentiveReversal: require('./email/incentiveReversal').default,
    dormantCustomerReactivation: require('./email/dormantCustomerReactivation').default,
  },
  whatsapp: {
    paymentReminder: require('./whatsapp/index').paymentReminderWhatsAppTemplate,
    referralRewardApproval: require('./whatsapp/index').referralRewardWhatsAppTemplate,
    incentiveReversal: require('./whatsapp/index').incentiveReversalWhatsAppTemplate,
    dormantCustomerReactivation: require('./whatsapp/index').dormantCustomerReactivationWhatsAppTemplate,
  }
};

// Template types for TypeScript
export interface TemplateData {
  // Common fields
  customerName: string;
  companyName: string;
  senderName: string;
  senderTitle?: string;
  supportPhone: string;
  supportEmail: string;
  whatsappNumber: string;
  currentYear: number;
  
  // Payment reminder specific
  orderNumber?: string;
  amount?: number;
  dueDate?: string;
  overdueDays?: number;
  urgencyLevel?: 'low' | 'medium' | 'high';
  urgencyMessage?: string;
  urgencyClass?: string;
  urgencyText?: string;
  paymentLink?: string;
  lateFee?: number;
  
  // Referral reward specific
  rewardAmount?: number;
  rewardType?: string;
  referralId?: string;
  referredCustomerName?: string;
  referralDate?: string;
  approvalDate?: string;
  totalReferrals?: number;
  totalEarned?: number;
  successRate?: number;
  referralCode?: string;
  maxRewardPerReferral?: number;
  
  // Incentive reversal specific
  referenceNumber?: string;
  reversalAmount?: number;
  reversalReason?: string;
  reversalType?: string;
  effectiveDate?: string;
  originalAmount?: number;
  originalIncentiveDate?: string;
  previousBalance?: number;
  newBalance?: number;
  actionRequired?: boolean;
  actionRequiredText?: string;
  disputeTimeLimit?: string;
  disputeLink?: string;
  
  // Dormant customer specific
  daysSinceLastActivity?: number;
  totalOrders?: number;
  totalSpent?: number;
  loyaltyPoints?: number;
  lastActivityDate?: string;
  lastActivity?: string;
  offerTitle?: string;
  offerDescription?: string;
  discountText?: string;
  offerCode?: string;
  offerExpiry?: string;
  welcomeBackLink?: string;
  newFeatures?: Array<{ title: string; description: string }>;
  recommendations?: Array<{ name: string; description: string; price?: number }>;
}
