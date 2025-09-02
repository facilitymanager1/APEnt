// ============================================================================
// EMAIL TEMPLATE: PAYMENT REMINDER
// ============================================================================

export const paymentReminderEmailTemplate = {
  subject: '💳 Payment Reminder - {{orderNumber}} | {{companyName}}',
  
  html: `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Payment Reminder</title>
    <style>
        body {
            font-family: 'Arial', sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
            background-color: #f4f4f4;
        }
        .container {
            max-width: 600px;
            margin: 20px auto;
            background: white;
            border-radius: 8px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            overflow: hidden;
        }
        .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 30px 20px;
            text-align: center;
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
        .highlight-box {
            background: #f8f9ff;
            border-left: 4px solid #667eea;
            padding: 20px;
            margin: 20px 0;
            border-radius: 4px;
        }
        .amount {
            font-size: 32px;
            font-weight: bold;
            color: #e74c3c;
            text-align: center;
            margin: 10px 0;
        }
        .details-table {
            width: 100%;
            border-collapse: collapse;
            margin: 20px 0;
        }
        .details-table th,
        .details-table td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #e0e0e0;
        }
        .details-table th {
            background-color: #f5f5f5;
            font-weight: bold;
            color: #555;
        }
        .urgency-high {
            background-color: #ffebee;
            border: 2px solid #f44336;
            border-radius: 8px;
            padding: 15px;
            margin: 20px 0;
            text-align: center;
        }
        .urgency-medium {
            background-color: #fff3e0;
            border: 2px solid #ff9800;
            border-radius: 8px;
            padding: 15px;
            margin: 20px 0;
            text-align: center;
        }
        .urgency-low {
            background-color: #e8f5e8;
            border: 2px solid #4caf50;
            border-radius: 8px;
            padding: 15px;
            margin: 20px 0;
            text-align: center;
        }
        .cta-button {
            display: inline-block;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white !important;
            text-decoration: none;
            padding: 15px 30px;
            border-radius: 25px;
            font-weight: bold;
            font-size: 16px;
            text-align: center;
            margin: 10px 5px;
            transition: transform 0.2s ease;
        }
        .cta-button:hover {
            transform: translateY(-2px);
        }
        .secondary-button {
            display: inline-block;
            background: transparent;
            color: #667eea !important;
            text-decoration: none;
            padding: 15px 30px;
            border: 2px solid #667eea;
            border-radius: 25px;
            font-weight: bold;
            font-size: 16px;
            text-align: center;
            margin: 10px 5px;
            transition: all 0.2s ease;
        }
        .secondary-button:hover {
            background: #667eea;
            color: white !important;
        }
        .payment-methods {
            display: flex;
            justify-content: space-around;
            margin: 20px 0;
            flex-wrap: wrap;
        }
        .payment-method {
            text-align: center;
            padding: 10px;
            margin: 5px;
            background: #f8f9fa;
            border-radius: 8px;
            flex: 1;
            min-width: 100px;
        }
        .footer {
            background-color: #f8f9fa;
            padding: 20px;
            text-align: center;
            color: #666;
            font-size: 14px;
            border-top: 1px solid #e0e0e0;
        }
        .contact-info {
            margin: 20px 0;
            padding: 15px;
            background: #f8f9ff;
            border-radius: 8px;
        }
        @media (max-width: 600px) {
            .container {
                margin: 10px;
                border-radius: 0;
            }
            .content {
                padding: 20px 15px;
            }
            .amount {
                font-size: 24px;
            }
            .payment-methods {
                flex-direction: column;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>💳 Payment Reminder</h1>
            <p>Your payment is {{urgencyText}}</p>
        </div>
        
        <div class="content">
            <div class="greeting">
                Hello {{customerName}},
            </div>
            
            <p>We hope this message finds you well. This is a {{urgencyLevel}} reminder regarding your pending payment for order <strong>{{orderNumber}}</strong>.</p>
            
            <div class="{{urgencyClass}}">
                <strong>{{urgencyMessage}}</strong>
            </div>
            
            <div class="highlight-box">
                <div class="amount">₹{{amount}}</div>
                <p style="text-align: center; margin: 0; font-size: 16px;">
                    <strong>Due Date:</strong> {{dueDate}}
                    {{#if overdueDays}}
                    <br><span style="color: #e74c3c;">{{overdueDays}} days overdue</span>
                    {{/if}}
                </p>
            </div>
            
            <table class="details-table">
                <tr>
                    <th>Order Number</th>
                    <td>{{orderNumber}}</td>
                </tr>
                <tr>
                    <th>Order Date</th>
                    <td>{{orderDate}}</td>
                </tr>
                <tr>
                    <th>Description</th>
                    <td>{{orderDescription}}</td>
                </tr>
                <tr>
                    <th>Amount</th>
                    <td><strong>₹{{amount}}</strong></td>
                </tr>
                <tr>
                    <th>Due Date</th>
                    <td>{{dueDate}}</td>
                </tr>
                {{#if lateFee}}
                <tr style="color: #e74c3c;">
                    <th>Late Fee</th>
                    <td><strong>₹{{lateFee}}</strong></td>
                </tr>
                {{/if}}
            </table>
            
            <div style="text-align: center; margin: 30px 0;">
                <a href="{{paymentLink}}" class="cta-button">💳 Pay Now</a>
                <a href="{{downloadInvoiceLink}}" class="secondary-button">📄 Download Invoice</a>
            </div>
            
            <div class="payment-methods">
                <div class="payment-method">
                    <strong>💳 Online Payment</strong><br>
                    Quick & Secure
                </div>
                <div class="payment-method">
                    <strong>🏦 Bank Transfer</strong><br>
                    NEFT/RTGS/UPI
                </div>
                <div class="payment-method">
                    <strong>📱 Mobile Payment</strong><br>
                    GPay/PhonePe/Paytm
                </div>
            </div>
            
            {{#if urgencyLevel == 'high'}}
            <div style="background: #ffebee; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3 style="color: #d32f2f; margin: 0 0 10px;">⚠️ Immediate Action Required</h3>
                <p style="margin: 0;">To avoid service disruption or additional charges, please clear this payment immediately. Our accounts team is standing by to assist you.</p>
            </div>
            {{/if}}
            
            <div class="contact-info">
                <h3 style="margin: 0 0 10px; color: #333;">💬 Need Help?</h3>
                <p style="margin: 0;">
                    <strong>Phone:</strong> {{supportPhone}}<br>
                    <strong>Email:</strong> {{supportEmail}}<br>
                    <strong>WhatsApp:</strong> {{whatsappNumber}}
                </p>
            </div>
            
            <p style="margin-top: 30px;">If you have already made this payment, please disregard this reminder and accept our apologies for any inconvenience.</p>
            
            <p>Thank you for choosing {{companyName}}. We value your business and look forward to serving you.</p>
            
            <p style="margin-top: 30px;">
                Best regards,<br>
                <strong>{{senderName}}</strong><br>
                {{senderTitle}}<br>
                {{companyName}}
            </p>
        </div>
        
        <div class="footer">
            <p>&copy; {{currentYear}} {{companyName}}. All rights reserved.</p>
            <p>{{companyAddress}}</p>
            <p>
                <a href="{{unsubscribeLink}}" style="color: #666;">Unsubscribe</a> | 
                <a href="{{privacyPolicyLink}}" style="color: #666;">Privacy Policy</a> | 
                <a href="{{termsLink}}" style="color: #666;">Terms of Service</a>
            </p>
        </div>
    </div>
</body>
</html>
  `,
  
  text: `
💳 PAYMENT REMINDER - {{orderNumber}}

Hello {{customerName}},

This is a {{urgencyLevel}} reminder regarding your pending payment.

PAYMENT DETAILS:
- Order Number: {{orderNumber}}
- Amount: ₹{{amount}}
- Due Date: {{dueDate}}
{{#if overdueDays}}
- Status: {{overdueDays}} days overdue
{{/if}}

{{urgencyMessage}}

QUICK PAYMENT OPTIONS:
💳 Online: {{paymentLink}}
🏦 Bank Transfer: Contact {{supportPhone}}
📱 Mobile: GPay/PhonePe/Paytm

Need help? 
📞 {{supportPhone}}
📧 {{supportEmail}}
💬 {{whatsappNumber}}

If you've already paid, please ignore this message.

Thank you,
{{senderName}}
{{companyName}}
  `
};

export default paymentReminderEmailTemplate;
