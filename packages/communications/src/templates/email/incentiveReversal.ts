// ============================================================================
// EMAIL TEMPLATE: INCENTIVE REVERSAL NOTIFICATION
// ============================================================================

export const incentiveReversalEmailTemplate = {
  subject: '⚠️ Important: Incentive Adjustment - {{referenceNumber}} | {{companyName}}',
  
  html: `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Incentive Reversal Notification</title>
    <style>
        body {
            font-family: 'Arial', sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
            background-color: #fdf6e3;
        }
        .container {
            max-width: 600px;
            margin: 20px auto;
            background: white;
            border-radius: 10px;
            box-shadow: 0 6px 20px rgba(0,0,0,0.1);
            overflow: hidden;
            border-top: 5px solid #ff9800;
        }
        .header {
            background: linear-gradient(135deg, #ff9800 0%, #f57c00 100%);
            color: white;
            padding: 30px 20px;
            text-align: center;
            position: relative;
        }
        .header::before {
            content: '⚠️';
            position: absolute;
            top: -10px;
            right: 20px;
            font-size: 40px;
            opacity: 0.3;
        }
        .header h1 {
            margin: 0;
            font-size: 28px;
            font-weight: bold;
        }
        .header p {
            margin: 10px 0 0;
            opacity: 0.9;
            font-size: 16px;
        }
        .content {
            padding: 30px 20px;
        }
        .greeting {
            font-size: 18px;
            color: #333;
            margin-bottom: 20px;
        }
        .alert-box {
            background: #fff3e0;
            border: 2px solid #ff9800;
            border-radius: 10px;
            padding: 20px;
            margin: 20px 0;
            text-align: center;
        }
        .alert-icon {
            font-size: 48px;
            margin-bottom: 10px;
            display: block;
        }
        .reversal-amount {
            font-size: 36px;
            font-weight: bold;
            color: #d32f2f;
            margin: 15px 0;
        }
        .reason-box {
            background: #ffebee;
            border-left: 4px solid #f44336;
            padding: 20px;
            margin: 20px 0;
            border-radius: 0 8px 8px 0;
        }
        .details-section {
            background: #f8f9fa;
            padding: 25px;
            border-radius: 8px;
            margin: 25px 0;
        }
        .details-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 15px;
            margin: 20px 0;
        }
        .detail-row {
            display: flex;
            justify-content: space-between;
            padding: 12px 0;
            border-bottom: 1px solid #e0e0e0;
        }
        .detail-row:last-child {
            border-bottom: none;
        }
        .detail-label {
            font-weight: bold;
            color: #555;
            flex: 1;
        }
        .detail-value {
            flex: 1;
            text-align: right;
            color: #333;
        }
        .impact-section {
            background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%);
            padding: 25px;
            border-radius: 12px;
            margin: 25px 0;
        }
        .timeline-item {
            display: flex;
            align-items: flex-start;
            margin: 15px 0;
            padding: 15px;
            background: white;
            border-radius: 8px;
            border-left: 4px solid #2196f3;
        }
        .timeline-date {
            background: #2196f3;
            color: white;
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 12px;
            font-weight: bold;
            margin-right: 15px;
            min-width: 80px;
            text-align: center;
        }
        .timeline-content {
            flex: 1;
        }
        .action-required {
            background: #fff3e0;
            border: 2px dashed #ff9800;
            border-radius: 10px;
            padding: 25px;
            margin: 25px 0;
            text-align: center;
        }
        .cta-button {
            display: inline-block;
            background: linear-gradient(135deg, #ff9800 0%, #f57c00 100%);
            color: white !important;
            text-decoration: none;
            padding: 15px 30px;
            border-radius: 25px;
            font-weight: bold;
            font-size: 16px;
            text-align: center;
            margin: 10px 5px;
            transition: all 0.3s ease;
            box-shadow: 0 4px 10px rgba(255, 152, 0, 0.3);
        }
        .cta-button:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 15px rgba(255, 152, 0, 0.4);
        }
        .secondary-button {
            display: inline-block;
            background: transparent;
            color: #ff9800 !important;
            text-decoration: none;
            padding: 15px 30px;
            border: 2px solid #ff9800;
            border-radius: 25px;
            font-weight: bold;
            font-size: 16px;
            text-align: center;
            margin: 10px 5px;
            transition: all 0.3s ease;
        }
        .secondary-button:hover {
            background: #ff9800;
            color: white !important;
        }
        .dispute-section {
            background: #e8f5e8;
            border: 1px solid #4caf50;
            border-radius: 8px;
            padding: 20px;
            margin: 25px 0;
        }
        .contact-info {
            background: #f0f4f8;
            padding: 20px;
            border-radius: 8px;
            margin: 25px 0;
            text-align: center;
        }
        .footer {
            background-color: #f8f9fa;
            padding: 25px 20px;
            text-align: center;
            color: #666;
            font-size: 14px;
            border-top: 1px solid #e0e0e0;
        }
        .warning-badge {
            display: inline-block;
            background: #ff5722;
            color: white;
            padding: 5px 12px;
            border-radius: 15px;
            font-size: 12px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        @media (max-width: 600px) {
            .container {
                margin: 10px;
                border-radius: 0;
            }
            .details-grid {
                grid-template-columns: 1fr;
            }
            .timeline-item {
                flex-direction: column;
            }
            .timeline-date {
                margin-bottom: 10px;
                margin-right: 0;
            }
            .reversal-amount {
                font-size: 28px;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Incentive Adjustment Notice</h1>
            <p>Important account update required</p>
        </div>
        
        <div class="content">
            <div class="greeting">
                Dear {{customerName}},
            </div>
            
            <p>We are writing to inform you of an important adjustment to your account. An incentive that was previously credited has been reviewed and requires reversal.</p>
            
            <div class="alert-box">
                <span class="alert-icon">⚠️</span>
                <div class="warning-badge">{{reversalType}}</div>
                <div class="reversal-amount">- ₹{{reversalAmount}}</div>
                <p style="margin: 0; font-weight: bold; color: #d32f2f;">
                    This amount will be adjusted from your account
                </p>
            </div>
            
            <div class="reason-box">
                <h3 style="margin: 0 0 15px; color: #d32f2f;">📋 Reason for Reversal</h3>
                <p style="margin: 0; font-size: 16px; line-height: 1.6;">
                    {{reversalReason}}
                </p>
                {{#if additionalDetails}}
                <p style="margin: 15px 0 0; font-size: 14px; color: #666;">
                    <strong>Additional Details:</strong> {{additionalDetails}}
                </p>
                {{/if}}
            </div>
            
            <div class="details-section">
                <h3 style="margin: 0 0 20px; color: #333;">📊 Transaction Details</h3>
                
                <div class="detail-row">
                    <span class="detail-label">Reference Number:</span>
                    <span class="detail-value"><strong>{{referenceNumber}}</strong></span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Original Incentive Date:</span>
                    <span class="detail-value">{{originalIncentiveDate}}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Original Amount:</span>
                    <span class="detail-value">₹{{originalAmount}}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Reversal Amount:</span>
                    <span class="detail-value" style="color: #d32f2f; font-weight: bold;">- ₹{{reversalAmount}}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Effective Date:</span>
                    <span class="detail-value">{{effectiveDate}}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Related Order/Transaction:</span>
                    <span class="detail-value">{{relatedTransaction}}</span>
                </div>
                {{#if approvedBy}}
                <div class="detail-row">
                    <span class="detail-label">Approved By:</span>
                    <span class="detail-value">{{approvedBy}}</span>
                </div>
                {{/if}}
            </div>
            
            <div class="impact-section">
                <h3 style="margin: 0 0 20px; color: #1565c0;">💼 Impact on Your Account</h3>
                
                <div class="detail-row">
                    <span class="detail-label">Previous Balance:</span>
                    <span class="detail-value">₹{{previousBalance}}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Adjustment:</span>
                    <span class="detail-value" style="color: #d32f2f;">- ₹{{reversalAmount}}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">New Balance:</span>
                    <span class="detail-value" style="font-weight: bold; font-size: 18px;">₹{{newBalance}}</span>
                </div>
                
                {{#if affectedRewards}}
                <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid #ddd;">
                    <strong>Affected Rewards/Benefits:</strong>
                    <ul style="margin: 10px 0; padding-left: 20px;">
                        {{#each affectedRewards}}
                        <li>{{this}}</li>
                        {{/each}}
                    </ul>
                </div>
                {{/if}}
            </div>
            
            <div style="background: #f0f8ff; padding: 20px; border-radius: 8px; margin: 25px 0;">
                <h3 style="margin: 0 0 15px; color: #1565c0;">⏰ Timeline</h3>
                
                <div class="timeline-item">
                    <div class="timeline-date">{{originalIncentiveDate}}</div>
                    <div class="timeline-content">
                        <strong>Original Incentive Credited</strong><br>
                        ₹{{originalAmount}} added to your account
                    </div>
                </div>
                
                <div class="timeline-item">
                    <div class="timeline-date">{{reviewDate}}</div>
                    <div class="timeline-content">
                        <strong>Review Initiated</strong><br>
                        {{reviewReason}}
                    </div>
                </div>
                
                <div class="timeline-item">
                    <div class="timeline-date">{{effectiveDate}}</div>
                    <div class="timeline-content">
                        <strong>Reversal Effective</strong><br>
                        ₹{{reversalAmount}} adjusted from account
                    </div>
                </div>
            </div>
            
            {{#if actionRequired}}
            <div class="action-required">
                <h3 style="margin: 0 0 15px; color: #f57c00;">⚡ Action Required</h3>
                <p style="margin: 0 0 20px;">{{actionRequiredText}}</p>
                <div style="text-align: center;">
                    <a href="{{actionLink}}" class="cta-button">{{actionButtonText}}</a>
                </div>
            </div>
            {{/if}}
            
            <div class="dispute-section">
                <h3 style="margin: 0 0 15px; color: #2e7d32;">🛡️ Dispute Process</h3>
                <p style="margin: 0 0 15px;">
                    If you believe this reversal is incorrect, you can raise a dispute within <strong>{{disputeTimeLimit}} days</strong> from the effective date.
                </p>
                <div style="text-align: center;">
                    <a href="{{disputeLink}}" class="secondary-button">📝 Raise Dispute</a>
                    <a href="{{viewDetailsLink}}" class="secondary-button">👁️ View Full Details</a>
                </div>
            </div>
            
            <div class="contact-info">
                <h3 style="margin: 0 0 15px; color: #333;">💬 Need Assistance?</h3>
                <p style="margin: 0;">
                    Our customer support team is available to help clarify any questions about this adjustment.
                </p>
                <p style="margin: 15px 0 0; font-weight: bold;">
                    📞 {{supportPhone}} | 📧 {{supportEmail}} | 💬 {{whatsappNumber}}
                </p>
                <p style="margin: 10px 0 0; font-size: 14px; color: #666;">
                    Reference this number when contacting support: <strong>{{referenceNumber}}</strong>
                </p>
            </div>
            
            <p style="margin: 30px 0 0;">We apologize for any inconvenience this adjustment may cause. Our team is committed to maintaining transparent and fair incentive practices.</p>
            
            <p style="margin: 20px 0 0;">
                Thank you for your understanding and continued partnership with {{companyName}}.
            </p>
            
            <p style="margin: 30px 0 0;">
                Sincerely,<br>
                <strong>{{senderName}}</strong><br>
                {{senderTitle}}<br>
                {{companyName}}
            </p>
        </div>
        
        <div class="footer">
            <p><strong>Important:</strong> This is an automated notification. Please retain this email for your records.</p>
            <p>&copy; {{currentYear}} {{companyName}}. All rights reserved.</p>
            <p>{{companyAddress}}</p>
            <p style="font-size: 12px;">
                <a href="{{privacyPolicyLink}}" style="color: #666;">Privacy Policy</a> | 
                <a href="{{termsLink}}" style="color: #666;">Terms of Service</a> |
                <a href="{{contactLink}}" style="color: #666;">Contact Support</a>
            </p>
        </div>
    </div>
</body>
</html>
  `,
  
  text: `
⚠️ INCENTIVE REVERSAL NOTIFICATION ⚠️

Dear {{customerName}},

An incentive previously credited to your account requires adjustment.

REVERSAL DETAILS:
📋 Reference: {{referenceNumber}}
💰 Amount: -₹{{reversalAmount}}
📅 Effective Date: {{effectiveDate}}
🔄 Type: {{reversalType}}

REASON:
{{reversalReason}}
{{#if additionalDetails}}
Additional Details: {{additionalDetails}}
{{/if}}

ACCOUNT IMPACT:
Previous Balance: ₹{{previousBalance}}
Adjustment: -₹{{reversalAmount}}
New Balance: ₹{{newBalance}}

TIMELINE:
📅 {{originalIncentiveDate}}: Original incentive credited (₹{{originalAmount}})
📅 {{reviewDate}}: Review initiated
📅 {{effectiveDate}}: Reversal effective

{{#if actionRequired}}
⚡ ACTION REQUIRED:
{{actionRequiredText}}
Action Link: {{actionLink}}
{{/if}}

DISPUTE PROCESS:
You can raise a dispute within {{disputeTimeLimit}} days.
Dispute Link: {{disputeLink}}
Full Details: {{viewDetailsLink}}

SUPPORT:
📞 {{supportPhone}}
📧 {{supportEmail}}
💬 {{whatsappNumber}}
Reference: {{referenceNumber}}

We apologize for any inconvenience and appreciate your understanding.

Sincerely,
{{senderName}}
{{senderTitle}}
{{companyName}}
  `
};

export default incentiveReversalEmailTemplate;
