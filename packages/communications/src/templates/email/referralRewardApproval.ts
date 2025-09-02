// ============================================================================
// EMAIL TEMPLATE: REFERRAL REWARD APPROVAL
// ============================================================================

export const referralRewardApprovalEmailTemplate = {
  subject: '🎉 Congratulations! Your referral reward of ₹{{rewardAmount}} has been approved',
  
  html: `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Referral Reward Approved</title>
    <style>
        body {
            font-family: 'Arial', sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
            background-color: #f0f8ff;
        }
        .container {
            max-width: 600px;
            margin: 20px auto;
            background: white;
            border-radius: 12px;
            box-shadow: 0 8px 25px rgba(0,0,0,0.1);
            overflow: hidden;
        }
        .header {
            background: linear-gradient(135deg, #4CAF50 0%, #45a049 100%);
            color: white;
            padding: 40px 20px;
            text-align: center;
            position: relative;
        }
        .header::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 100" fill="rgba(255,255,255,0.1)"><polygon points="0,0 1000,0 1000,60 0,100"/></svg>') no-repeat;
            background-size: cover;
        }
        .header-content {
            position: relative;
            z-index: 1;
        }
        .celebration-icon {
            font-size: 60px;
            margin-bottom: 10px;
            animation: bounce 2s infinite;
        }
        @keyframes bounce {
            0%, 20%, 50%, 80%, 100% { transform: translateY(0); }
            40% { transform: translateY(-10px); }
            60% { transform: translateY(-5px); }
        }
        .header h1 {
            margin: 0;
            font-size: 32px;
            font-weight: bold;
        }
        .header p {
            margin: 10px 0 0;
            opacity: 0.9;
            font-size: 18px;
        }
        .content {
            padding: 40px 20px;
        }
        .greeting {
            font-size: 20px;
            color: #333;
            margin-bottom: 25px;
        }
        .reward-highlight {
            background: linear-gradient(135deg, #FFD700 0%, #FFA500 100%);
            color: #333;
            padding: 30px;
            margin: 25px 0;
            border-radius: 15px;
            text-align: center;
            box-shadow: 0 4px 15px rgba(255, 215, 0, 0.3);
        }
        .reward-amount {
            font-size: 48px;
            font-weight: bold;
            margin: 10px 0;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.1);
        }
        .reward-details {
            background: #f8fff8;
            border: 2px solid #4CAF50;
            border-radius: 12px;
            padding: 25px;
            margin: 25px 0;
        }
        .details-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 15px;
            margin: 20px 0;
        }
        .detail-item {
            background: white;
            padding: 15px;
            border-radius: 8px;
            border-left: 4px solid #4CAF50;
            box-shadow: 0 2px 5px rgba(0,0,0,0.05);
        }
        .detail-label {
            font-size: 12px;
            color: #666;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 5px;
        }
        .detail-value {
            font-size: 16px;
            font-weight: bold;
            color: #333;
        }
        .referral-summary {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 25px;
            border-radius: 12px;
            margin: 25px 0;
        }
        .referral-stats {
            display: flex;
            justify-content: space-around;
            text-align: center;
            margin: 20px 0;
        }
        .stat-item {
            flex: 1;
            padding: 10px;
        }
        .stat-number {
            font-size: 32px;
            font-weight: bold;
            display: block;
        }
        .stat-label {
            font-size: 14px;
            opacity: 0.8;
            margin-top: 5px;
        }
        .cta-section {
            text-align: center;
            margin: 40px 0;
        }
        .cta-button {
            display: inline-block;
            background: linear-gradient(135deg, #4CAF50 0%, #45a049 100%);
            color: white !important;
            text-decoration: none;
            padding: 18px 35px;
            border-radius: 30px;
            font-weight: bold;
            font-size: 18px;
            margin: 10px;
            transition: all 0.3s ease;
            box-shadow: 0 4px 15px rgba(76, 175, 80, 0.3);
        }
        .cta-button:hover {
            transform: translateY(-3px);
            box-shadow: 0 6px 20px rgba(76, 175, 80, 0.4);
        }
        .secondary-button {
            display: inline-block;
            background: transparent;
            color: #4CAF50 !important;
            text-decoration: none;
            padding: 18px 35px;
            border: 2px solid #4CAF50;
            border-radius: 30px;
            font-weight: bold;
            font-size: 16px;
            margin: 10px;
            transition: all 0.3s ease;
        }
        .secondary-button:hover {
            background: #4CAF50;
            color: white !important;
        }
        .achievement-badges {
            display: flex;
            justify-content: center;
            flex-wrap: wrap;
            margin: 30px 0;
        }
        .badge {
            background: linear-gradient(135deg, #FF6B6B 0%, #ee5a24 100%);
            color: white;
            padding: 10px 20px;
            border-radius: 25px;
            margin: 5px;
            font-size: 14px;
            font-weight: bold;
            text-align: center;
        }
        .badge.gold {
            background: linear-gradient(135deg, #FFD700 0%, #FFA500 100%);
            color: #333;
        }
        .badge.silver {
            background: linear-gradient(135deg, #C0C0C0 0%, #A9A9A9 100%);
            color: #333;
        }
        .next-steps {
            background: #f0f8ff;
            padding: 25px;
            border-radius: 12px;
            border-left: 5px solid #2196F3;
            margin: 25px 0;
        }
        .footer {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 30px 20px;
            text-align: center;
        }
        .social-links {
            margin: 20px 0;
        }
        .social-links a {
            display: inline-block;
            margin: 0 10px;
            color: white;
            text-decoration: none;
            padding: 10px;
            border-radius: 50%;
            background: rgba(255,255,255,0.2);
            width: 40px;
            height: 40px;
            line-height: 20px;
            text-align: center;
            transition: all 0.3s ease;
        }
        .social-links a:hover {
            background: rgba(255,255,255,0.3);
            transform: translateY(-2px);
        }
        @media (max-width: 600px) {
            .container {
                margin: 10px;
                border-radius: 0;
            }
            .details-grid {
                grid-template-columns: 1fr;
            }
            .referral-stats {
                flex-direction: column;
            }
            .stat-item {
                margin: 10px 0;
            }
            .reward-amount {
                font-size: 36px;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="header-content">
                <div class="celebration-icon">🎉</div>
                <h1>Reward Approved!</h1>
                <p>Your referral has been successful</p>
            </div>
        </div>
        
        <div class="content">
            <div class="greeting">
                Congratulations {{customerName}}! 🎊
            </div>
            
            <p>We're thrilled to inform you that your referral reward has been approved and processed! Your commitment to sharing {{companyName}} with others is truly appreciated.</p>
            
            <div class="reward-highlight">
                <h2 style="margin: 0; font-size: 24px;">Your Reward</h2>
                <div class="reward-amount">₹{{rewardAmount}}</div>
                <p style="margin: 0; font-size: 16px; font-weight: bold;">{{rewardType}}</p>
            </div>
            
            <div class="reward-details">
                <h3 style="color: #4CAF50; margin: 0 0 20px; text-align: center;">📋 Reward Details</h3>
                
                <div class="details-grid">
                    <div class="detail-item">
                        <div class="detail-label">Referral ID</div>
                        <div class="detail-value">{{referralId}}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">Referred Customer</div>
                        <div class="detail-value">{{referredCustomerName}}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">Referral Date</div>
                        <div class="detail-value">{{referralDate}}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">Approval Date</div>
                        <div class="detail-value">{{approvalDate}}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">Transaction Value</div>
                        <div class="detail-value">₹{{transactionValue}}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">Reward Rate</div>
                        <div class="detail-value">{{rewardRate}}%</div>
                    </div>
                </div>
            </div>
            
            <div class="referral-summary">
                <h3 style="margin: 0 0 20px; text-align: center;">🏆 Your Referral Journey</h3>
                <div class="referral-stats">
                    <div class="stat-item">
                        <span class="stat-number">{{totalReferrals}}</span>
                        <div class="stat-label">Total Referrals</div>
                    </div>
                    <div class="stat-item">
                        <span class="stat-number">₹{{totalEarned}}</span>
                        <div class="stat-label">Total Earned</div>
                    </div>
                    <div class="stat-item">
                        <span class="stat-number">{{successRate}}%</span>
                        <div class="stat-label">Success Rate</div>
                    </div>
                </div>
            </div>
            
            {{#if achievements}}
            <div class="achievement-badges">
                {{#each achievements}}
                <div class="badge {{level}}">{{name}}</div>
                {{/each}}
            </div>
            {{/if}}
            
            <div class="next-steps">
                <h3 style="color: #2196F3; margin: 0 0 15px;">💰 Payment Processing</h3>
                <p style="margin: 0;">
                    {{#if paymentMethod}}
                    Your reward will be credited to your {{paymentMethod}} within {{processingTime}}. 
                    {{else}}
                    Please update your payment preferences to receive your reward.
                    {{/if}}
                </p>
                {{#if paymentReference}}
                <p style="margin: 10px 0 0;"><strong>Payment Reference:</strong> {{paymentReference}}</p>
                {{/if}}
            </div>
            
            <div class="cta-section">
                <a href="{{dashboardLink}}" class="cta-button">🏠 View Dashboard</a>
                <a href="{{referMoreLink}}" class="secondary-button">👥 Refer More Friends</a>
            </div>
            
            <div style="background: #fff3cd; border: 1px solid #ffc107; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h4 style="color: #856404; margin: 0 0 10px;">💡 Maximize Your Earnings</h4>
                <ul style="color: #856404; margin: 0; padding-left: 20px;">
                    <li>Share your unique referral code: <strong>{{referralCode}}</strong></li>
                    <li>Earn up to ₹{{maxRewardPerReferral}} per successful referral</li>
                    <li>No limit on the number of referrals</li>
                    <li>Get bonus rewards for multiple referrals in a month</li>
                </ul>
            </div>
            
            <p>Keep sharing and earning! Every referral you make not only helps your friends discover our amazing services but also adds to your growing rewards.</p>
            
            <p style="margin-top: 30px;">
                Thank you for being an incredible brand ambassador for {{companyName}}!
            </p>
            
            <p style="margin-top: 30px;">
                Best regards,<br>
                <strong>{{senderName}}</strong><br>
                {{senderTitle}}<br>
                {{companyName}}
            </p>
        </div>
        
        <div class="footer">
            <h3 style="margin: 0 0 15px;">Stay Connected</h3>
            <div class="social-links">
                <a href="{{facebookLink}}" title="Facebook">📘</a>
                <a href="{{twitterLink}}" title="Twitter">🐦</a>
                <a href="{{linkedinLink}}" title="LinkedIn">💼</a>
                <a href="{{instagramLink}}" title="Instagram">📸</a>
            </div>
            <p>&copy; {{currentYear}} {{companyName}}. All rights reserved.</p>
            <p style="font-size: 12px; opacity: 0.8;">
                <a href="{{unsubscribeLink}}" style="color: rgba(255,255,255,0.8);">Unsubscribe</a> | 
                <a href="{{privacyPolicyLink}}" style="color: rgba(255,255,255,0.8);">Privacy Policy</a>
            </p>
        </div>
    </div>
</body>
</html>
  `,
  
  text: `
🎉 REFERRAL REWARD APPROVED! 🎉

Congratulations {{customerName}}!

Your referral reward has been approved:
💰 Amount: ₹{{rewardAmount}}
🎯 Type: {{rewardType}}

REFERRAL DETAILS:
📋 Referral ID: {{referralId}}
👤 Referred Customer: {{referredCustomerName}}
📅 Referral Date: {{referralDate}}
✅ Approval Date: {{approvalDate}}
💵 Transaction Value: ₹{{transactionValue}}
📊 Reward Rate: {{rewardRate}}%

YOUR REFERRAL STATS:
🏆 Total Referrals: {{totalReferrals}}
💰 Total Earned: ₹{{totalEarned}}
📈 Success Rate: {{successRate}}%

PAYMENT INFO:
{{#if paymentMethod}}
💳 Method: {{paymentMethod}}
⏱️ Processing Time: {{processingTime}}
{{#if paymentReference}}
🔢 Reference: {{paymentReference}}
{{/if}}
{{else}}
⚠️ Please update payment preferences to receive reward
{{/if}}

KEEP EARNING:
🔗 Your Referral Code: {{referralCode}}
💵 Max Reward: ₹{{maxRewardPerReferral}} per referral
♾️ No referral limits!

Dashboard: {{dashboardLink}}
Refer More: {{referMoreLink}}

Thank you for being our brand ambassador!

Best regards,
{{senderName}}
{{companyName}}
  `
};

export default referralRewardApprovalEmailTemplate;
