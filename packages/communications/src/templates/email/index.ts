// ============================================================================
// EMAIL TEMPLATES INDEX
// ============================================================================

export { default as paymentReminderEmailTemplate } from './paymentReminder';
export { default as referralRewardApprovalEmailTemplate } from './referralRewardApproval';
export { default as incentiveReversalEmailTemplate } from './incentiveReversal';
export { default as dormantCustomerReactivationEmailTemplate } from './dormantCustomerReactivation';

// Combined export for easier usage
export const emailTemplates = {
  paymentReminder: require('./paymentReminder').default,
  referralRewardApproval: require('./referralRewardApproval').default,
  incentiveReversal: require('./incentiveReversal').default,
  dormantCustomerReactivation: require('./dormantCustomerReactivation').default,
};
