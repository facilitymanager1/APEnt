// ============================================================================
// WHATSAPP TEMPLATES
// ============================================================================

// Payment Reminder WhatsApp Template
export const paymentReminderWhatsAppTemplate = {
  // For high urgency (overdue payments)
  urgent: `🚨 *URGENT PAYMENT REMINDER* 🚨

Hi {{customerName}}! 👋

Your payment for order *{{orderNumber}}* is *{{overdueDays}} days overdue*.

💰 *Amount Due:* ₹{{amount}}
📅 *Due Date:* {{dueDate}}
{{#if lateFee}}⚠️ *Late Fee:* ₹{{lateFee}}{{/if}}

*Quick Pay Options:*
💳 Online: {{paymentLink}}
📱 UPI: Pay to {{upiId}}
🏦 Bank: {{bankDetails}}

{{#if urgentAction}}⏰ *Action needed within 24 hours to avoid service interruption*{{/if}}

Need help? Reply to this message or call {{supportPhone}}

Thanks,
{{companyName}} Team`,

  // For medium urgency (due soon)
  reminder: `💳 *Payment Reminder*

Hello {{customerName}}! 

Hope you're doing well. This is a friendly reminder about your pending payment.

📋 *Order:* {{orderNumber}}
💰 *Amount:* ₹{{amount}}
📅 *Due Date:* {{dueDate}}
{{#if daysUntilDue}}⏰ *Due in:* {{daysUntilDue}} days{{/if}}

*Easy Payment Options:*
💳 {{paymentLink}}
📱 UPI: {{upiId}}
🏦 NEFT/RTGS to {{bankAccount}}

If you've already paid, please ignore this message 😊

Questions? Call {{supportPhone}}

Best regards,
{{companyName}}`,

  // For low urgency (gentle reminder)
  gentle: `Hi {{customerName}}! 😊

Just a gentle reminder about your payment for order {{orderNumber}}.

💰 Amount: ₹{{amount}}
📅 Due: {{dueDate}}

Pay easily: {{paymentLink}}

Thanks for choosing {{companyName}}! 🙏`,

  // Follow-up after payment link click
  followUp: `Hi {{customerName}}! 

We noticed you visited the payment page for order {{orderNumber}}. 

Need any help completing your payment of ₹{{amount}}?

Our team is here to assist:
📞 {{supportPhone}}
💬 Reply to this message

We're here to help! 😊

{{companyName}} Team`
};

// Referral Reward Approval WhatsApp Template
export const referralRewardWhatsAppTemplate = {
  // Main approval notification
  approval: `🎉 *CONGRATULATIONS!* 🎉

Hi {{customerName}}! 

Your referral reward has been *APPROVED*! 🚀

💰 *Reward Amount:* ₹{{rewardAmount}}
🎯 *Referral:* {{referredCustomerName}}
📅 *Approved:* {{approvalDate}}

*Your Stats:*
🏆 Total Referrals: {{totalReferrals}}
💵 Total Earned: ₹{{totalEarned}}
📈 Success Rate: {{successRate}}%

{{#if paymentMethod}}
💳 Payment will be credited to {{paymentMethod}} within {{processingTime}}.
{{#if paymentReference}}
Reference: {{paymentReference}}
{{/if}}
{{else}}
⚠️ Please update your payment details to receive the reward.
{{/if}}

*Keep Earning:*
🔗 Your Code: {{referralCode}}
💵 Up to ₹{{maxRewardPerReferral}} per referral
♾️ No limits!

View dashboard: {{dashboardLink}}

Thanks for spreading the word about {{companyName}}! 🌟

{{senderName}}`,

  // Achievement unlock notification
  achievement: `🏆 *ACHIEVEMENT UNLOCKED!* 🏆

{{customerName}}, you're on fire! 🔥

You've just earned the *{{achievementName}}* badge! 

🎊 Reward: ₹{{rewardAmount}}
🏅 Total Badges: {{totalBadges}}
⭐ Status: {{currentTier}}

{{#if nextTierBenefit}}
💎 Next Level: {{nextTier}} ({{pointsToNext}} points away)
Benefits: {{nextTierBenefit}}
{{/if}}

Keep referring and keep earning! 🚀

{{companyName}} Team`,

  // Monthly summary
  monthlySummary: `📊 *Monthly Referral Summary*

Hi {{customerName}}! 

Here's your amazing referral performance for {{month}}:

🎯 *This Month:*
👥 New Referrals: {{monthlyReferrals}}
💰 Rewards Earned: ₹{{monthlyEarnings}}
🏆 Success Rate: {{monthlySuccessRate}}%

📈 *Total Stats:*
👥 All-time Referrals: {{totalReferrals}}
💵 Total Earnings: ₹{{totalEarned}}
🏆 Current Tier: {{currentTier}}

{{#if topReferrer}}
🌟 You're our #{{topReferrerRank}} referrer this month! 🌟
{{/if}}

Refer more: {{referMoreLink}}
Dashboard: {{dashboardLink}}

Thank you for being amazing! 🙏

{{companyName}}`
};

// Incentive Reversal WhatsApp Template
export const incentiveReversalWhatsAppTemplate = {
  // Main reversal notification
  notification: `⚠️ *Important Account Update*

Hi {{customerName}},

We need to inform you about an adjustment to your account.

📋 *Details:*
🔢 Reference: {{referenceNumber}}
💰 Adjustment: -₹{{reversalAmount}}
📅 Effective: {{effectiveDate}}
🔄 Type: {{reversalType}}

*Reason:* {{reversalReason}}

*Account Impact:*
Previous: ₹{{previousBalance}}
Adjustment: -₹{{reversalAmount}}
New Balance: ₹{{newBalance}}

{{#if actionRequired}}
⚡ *Action Required:* {{actionRequiredText}}
Link: {{actionLink}}
{{/if}}

*Have Questions?*
📞 {{supportPhone}}
💬 Reply to this message
📧 {{supportEmail}}

You can dispute this within {{disputeTimeLimit}} days: {{disputeLink}}

We apologize for any inconvenience.

{{senderName}}
{{companyName}}`,

  // Dispute process help
  disputeHelp: `🛡️ *Dispute Process Help*

Hi {{customerName}},

To dispute the incentive reversal ({{referenceNumber}}):

*Step 1:* Visit {{disputeLink}}
*Step 2:* Provide supporting documents
*Step 3:* Submit within {{disputeTimeLimit}} days

*What you need:*
📄 Transaction proofs
📧 Email communications
🧾 Any relevant receipts

*Timeline:*
⏰ Review: 3-5 business days
📧 Response: Via email/SMS
✅ Resolution: 7-10 business days

Need help? Call {{supportPhone}} 📞

We're here to ensure fairness.

{{companyName}} Support`,

  // Resolution notification
  resolution: `✅ *Dispute Resolution Update*

Hi {{customerName}},

Your dispute for reference {{referenceNumber}} has been {{resolution}}.

{{#if approved}}
🎉 *Good news!* Your dispute was approved.
💰 Amount ₹{{reversalAmount}} will be re-credited within 2-3 business days.
📧 Detailed explanation sent to your email.
{{else}}
📋 After careful review, we couldn't approve your dispute.
📧 Detailed explanation with evidence sent to your email.
💬 You can contact {{supportPhone}} for further clarification.
{{/if}}

*Timeline:*
📅 Dispute Filed: {{disputeDate}}
✅ Resolution Date: {{resolutionDate}}
{{#if approved}}💳 Re-credit Expected: {{recreditDate}}{{/if}}

Thank you for your patience.

{{companyName}} Team`
};

// Dormant Customer Reactivation WhatsApp Template
export const dormantCustomerReactivationWhatsAppTemplate = {
  // Main reactivation message
  missYou: `💔 *We Miss You!*

Hi {{customerName}}! 👋

It's been {{daysSinceLastActivity}} days since we last saw you, and honestly, we miss having you around! 😢

*Your Journey So Far:*
📦 Orders: {{totalOrders}}
💰 Spent: ₹{{totalSpent}}
🏆 Points: {{loyaltyPoints}}
📅 Last seen: {{lastActivityDate}}

*Special Comeback Offer Just for You:*
🎁 {{offerTitle}}
💰 {{discountText}}
{{#if offerCode}}🔑 Code: *{{offerCode}}*{{/if}}
⏰ Valid till: {{offerExpiry}}

*What's New Since You Left:*
{{#each newFeatures}}
✨ {{title}}
{{/each}}

Ready to come back? {{welcomeBackLink}}

We can't wait to serve you again! 🌟

{{companyName}} Team`,

  // Exclusive offer follow-up
  exclusiveOffer: `🔥 *EXCLUSIVE OFFER* 🔥

{{customerName}}, this is just for you!

Since you've been away for {{daysSinceLastActivity}} days, we've prepared something special:

🎯 *{{offerTitle}}*
💰 Save {{discountAmount}} ({{discountPercentage}}% OFF)
🛍️ On orders above ₹{{minimumOrder}}
{{#if freeShipping}}🚚 + FREE shipping{{/if}}

{{#if offerCode}}
*Your Personal Code:* {{offerCode}}
{{/if}}

⏰ *Hurry!* Offer expires in {{hoursLeft}} hours.

Shop now: {{shopLink}}

{{#if personalizedRecs}}
*Perfect for you:* {{personalizedRecs}}
{{/if}}

Don't let this slip away! 🏃‍♂️💨

{{companyName}}`,

  // Gentle check-in
  checkIn: `😊 *Just Checking In*

Hi {{customerName}}!

Hope you're doing amazing! 

We noticed you haven't visited us in {{daysSinceLastActivity}} days. Is everything okay?

*Quick reminder of what awaits:*
🏆 Your {{loyaltyPoints}} loyalty points
💎 {{membershipTier}} membership benefits
📱 New features you might love

*Miss us?* {{welcomeBackLink}}
*Need help?* Just reply to this message

We're always here for you! 💜

{{companyName}} Family`,

  // Last attempt
  lastAttempt: `👋 *One Last Hello*

{{customerName}},

We've tried reaching out because we genuinely miss having you as part of our {{companyName}} family.

*This is our final message* - we don't want to spam you! 

But before we say goodbye:
🎁 Here's a *{{finalOfferPercentage}}% discount* - our best offer ever!
💌 Code: *{{finalOfferCode}}*
⏰ Valid for next {{finalOfferDays}} days only

*Your account will remain active* with:
✅ All your {{loyaltyPoints}} points
✅ Order history
✅ Membership benefits

Return anytime: {{returnLink}}
Unsubscribe: {{unsubscribeLink}}

Whatever you choose, thank you for the memories! 🙏

With love,
{{companyName}} Team`,

  // Welcome back (after return)
  welcomeBack: `🎉 *WELCOME BACK!* 🎉

{{customerName}}, YOU'RE BACK! 

We're absolutely thrilled! 😍

*Your welcome-back bonus:*
🎁 {{welcomeBonusPoints}} bonus points added
💰 {{welcomeDiscount}}% off your next order
🚚 FREE shipping on next 3 orders

*What you missed:*
{{#each newFeatures}}
✨ {{title}}
{{/each}}

*Your account status:*
🏆 {{loyaltyPoints}} points ({{bonusPointsAdded}} just added!)
💎 {{membershipTier}} member
🛍️ {{savedItemsCount}} items in wishlist

Ready to explore? {{exploreLink}}

So happy you're back! ❤️

{{companyName}} Team`
};

// Export all WhatsApp templates
export const whatsappTemplates = {
  paymentReminder: paymentReminderWhatsAppTemplate,
  referralRewardApproval: referralRewardWhatsAppTemplate,
  incentiveReversal: incentiveReversalWhatsAppTemplate,
  dormantCustomerReactivation: dormantCustomerReactivationWhatsAppTemplate
};

export default whatsappTemplates;
