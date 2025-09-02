// ============================================================================
// EMAIL TEMPLATE: DORMANT CUSTOMER REACTIVATION
// ============================================================================

export const dormantCustomerReactivationEmailTemplate = {
  subject: '💎 We Miss You! Exclusive comeback offer inside - {{customerName}}',
  
  html: `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>We Miss You - Come Back!</title>
    <style>
        body {
            font-family: 'Arial', sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        }
        .container {
            max-width: 600px;
            margin: 20px auto;
            background: white;
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
            overflow: hidden;
        }
        .header {
            background: linear-gradient(135deg, #ff6b6b 0%, #ee5a24 100%);
            color: white;
            padding: 40px 20px;
            text-align: center;
            position: relative;
            overflow: hidden;
        }
        .header::before {
            content: '';
            position: absolute;
            top: -50px;
            right: -50px;
            width: 100px;
            height: 100px;
            background: rgba(255,255,255,0.1);
            border-radius: 50%;
        }
        .header::after {
            content: '';
            position: absolute;
            bottom: -30px;
            left: -30px;
            width: 60px;
            height: 60px;
            background: rgba(255,255,255,0.1);
            border-radius: 50%;
        }
        .header-content {
            position: relative;
            z-index: 1;
        }
        .miss-you-icon {
            font-size: 60px;
            margin-bottom: 15px;
            animation: heartbeat 2s infinite;
        }
        @keyframes heartbeat {
            0% { transform: scale(1); }
            50% { transform: scale(1.1); }
            100% { transform: scale(1); }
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
            font-size: 22px;
            color: #333;
            margin-bottom: 25px;
            text-align: center;
        }
        .miss-you-message {
            background: linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%);
            padding: 30px;
            border-radius: 15px;
            text-align: center;
            margin: 25px 0;
            border: 3px solid #ff6b6b;
        }
        .last-activity {
            background: #f8f9fa;
            padding: 20px;
            border-radius: 10px;
            margin: 25px 0;
            border-left: 5px solid #6c757d;
        }
        .stats-container {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 15px;
            margin: 30px 0;
        }
        .stat-box {
            background: linear-gradient(135deg, #74b9ff 0%, #0984e3 100%);
            color: white;
            padding: 20px;
            border-radius: 12px;
            text-align: center;
            box-shadow: 0 4px 15px rgba(116, 185, 255, 0.3);
        }
        .stat-number {
            font-size: 28px;
            font-weight: bold;
            margin-bottom: 5px;
            display: block;
        }
        .stat-label {
            font-size: 14px;
            opacity: 0.9;
        }
        .offer-section {
            background: linear-gradient(135deg, #a8e6cf 0%, #dcedc1 100%);
            padding: 35px;
            border-radius: 15px;
            margin: 30px 0;
            text-align: center;
            border: 3px dashed #00b894;
            position: relative;
        }
        .offer-badge {
            position: absolute;
            top: -15px;
            left: 50%;
            transform: translateX(-50%);
            background: #00b894;
            color: white;
            padding: 8px 20px;
            border-radius: 25px;
            font-weight: bold;
            font-size: 14px;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        .offer-title {
            font-size: 28px;
            font-weight: bold;
            color: #00b894;
            margin: 20px 0 15px;
        }
        .offer-details {
            font-size: 18px;
            color: #2d3436;
            margin: 15px 0;
        }
        .countdown {
            background: #2d3436;
            color: white;
            padding: 15px;
            border-radius: 10px;
            margin: 20px 0;
            text-align: center;
        }
        .whats-new {
            background: #fff;
            border: 2px solid #f1c40f;
            border-radius: 12px;
            padding: 25px;
            margin: 30px 0;
        }
        .feature-list {
            list-style: none;
            padding: 0;
            margin: 20px 0;
        }
        .feature-list li {
            padding: 10px 0;
            border-bottom: 1px solid #eee;
            position: relative;
            padding-left: 40px;
        }
        .feature-list li:before {
            content: '✨';
            position: absolute;
            left: 0;
            font-size: 20px;
        }
        .feature-list li:last-child {
            border-bottom: none;
        }
        .testimonial {
            background: #f8f9ff;
            border-left: 4px solid #667eea;
            padding: 20px;
            margin: 25px 0;
            font-style: italic;
            border-radius: 0 8px 8px 0;
        }
        .cta-section {
            text-align: center;
            margin: 40px 0;
            padding: 30px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border-radius: 15px;
            color: white;
        }
        .cta-button {
            display: inline-block;
            background: #fff;
            color: #667eea !important;
            text-decoration: none;
            padding: 18px 40px;
            border-radius: 30px;
            font-weight: bold;
            font-size: 18px;
            margin: 15px 10px;
            transition: all 0.3s ease;
            box-shadow: 0 4px 15px rgba(0,0,0,0.1);
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        .cta-button:hover {
            transform: translateY(-3px);
            box-shadow: 0 6px 20px rgba(0,0,0,0.2);
        }
        .secondary-cta {
            display: inline-block;
            background: transparent;
            color: white !important;
            text-decoration: none;
            padding: 18px 40px;
            border: 2px solid white;
            border-radius: 30px;
            font-weight: bold;
            font-size: 16px;
            margin: 15px 10px;
            transition: all 0.3s ease;
        }
        .secondary-cta:hover {
            background: white;
            color: #667eea !important;
        }
        .personalized-recs {
            background: linear-gradient(135deg, #ffeaa7 0%, #fab1a0 100%);
            padding: 25px;
            border-radius: 12px;
            margin: 30px 0;
        }
        .recs-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin: 20px 0;
        }
        .rec-item {
            background: white;
            padding: 15px;
            border-radius: 8px;
            text-align: center;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
        .social-proof {
            text-align: center;
            margin: 30px 0;
            padding: 20px;
            background: #e8f4f8;
            border-radius: 10px;
        }
        .footer {
            background: linear-gradient(135deg, #2d3436 0%, #636e72 100%);
            color: white;
            padding: 30px 20px;
            text-align: center;
        }
        .footer a {
            color: #74b9ff;
            text-decoration: none;
        }
        .footer a:hover {
            text-decoration: underline;
        }
        .unsubscribe {
            font-size: 12px;
            opacity: 0.7;
            margin-top: 20px;
        }
        @media (max-width: 600px) {
            .container {
                margin: 10px;
                border-radius: 0;
            }
            .content {
                padding: 20px 15px;
            }
            .stats-container {
                grid-template-columns: 1fr;
            }
            .offer-title {
                font-size: 24px;
            }
            .cta-button, .secondary-cta {
                display: block;
                margin: 10px 0;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="header-content">
                <div class="miss-you-icon">💔</div>
                <h1>We Miss You!</h1>
                <p>Your favorite services are waiting for your return</p>
            </div>
        </div>
        
        <div class="content">
            <div class="greeting">
                Hello {{customerName}} 👋
            </div>
            
            <div class="miss-you-message">
                <h2 style="margin: 0 0 15px; color: #d63031;">We Haven't Seen You in a While!</h2>
                <p style="margin: 0; font-size: 18px; color: #2d3436;">
                    It's been {{daysSinceLastActivity}} days since your last activity, and we can't help but wonder how you've been doing. 
                    Your account has been patiently waiting for your return! 🌟
                </p>
            </div>
            
            <div class="last-activity">
                <h3 style="margin: 0 0 15px; color: #2d3436;">📊 Your Account Summary</h3>
                <div class="stats-container">
                    <div class="stat-box">
                        <span class="stat-number">{{totalOrders}}</span>
                        <div class="stat-label">Total Orders</div>
                    </div>
                    <div class="stat-box">
                        <span class="stat-number">₹{{totalSpent}}</span>
                        <div class="stat-label">Total Spent</div>
                    </div>
                    <div class="stat-box">
                        <span class="stat-number">{{loyaltyPoints}}</span>
                        <div class="stat-label">Loyalty Points</div>
                    </div>
                    <div class="stat-box">
                        <span class="stat-number">{{memberSince}}</span>
                        <div class="stat-label">Member Since</div>
                    </div>
                </div>
                
                <p style="margin: 20px 0 0; color: #636e72;">
                    <strong>Last Activity:</strong> {{lastActivityDate}} - {{lastActivity}}
                </p>
            </div>
            
            <div class="offer-section">
                <div class="offer-badge">Exclusive Offer</div>
                <div class="offer-title">{{offerTitle}}</div>
                <div class="offer-details">
                    {{offerDescription}}
                </div>
                <div style="font-size: 24px; font-weight: bold; color: #00b894; margin: 15px 0;">
                    {{discountText}}
                </div>
                {{#if offerCode}}
                <div style="background: white; padding: 15px; border-radius: 8px; margin: 20px 0; border: 2px dashed #00b894;">
                    <strong style="color: #2d3436;">Use Code: <span style="color: #00b894; font-size: 20px; letter-spacing: 2px;">{{offerCode}}</span></strong>
                </div>
                {{/if}}
                <div class="countdown">
                    <strong>⏰ Limited Time: Valid until {{offerExpiry}}</strong>
                </div>
            </div>
            
            <div class="whats-new">
                <h3 style="margin: 0 0 20px; color: #f39c12; text-align: center;">🚀 What's New Since You've Been Away</h3>
                <ul class="feature-list">
                    {{#each newFeatures}}
                    <li><strong>{{title}}</strong> - {{description}}</li>
                    {{/each}}
                </ul>
            </div>
            
            {{#if testimonial}}
            <div class="testimonial">
                <p style="margin: 0 0 15px;">"{{testimonial.text}}"</p>
                <strong>- {{testimonial.author}}, {{testimonial.designation}}</strong>
            </div>
            {{/if}}
            
            <div class="personalized-recs">
                <h3 style="margin: 0 0 20px; color: #2d3436; text-align: center;">🎯 Recommended Just for You</h3>
                <p style="text-align: center; margin-bottom: 20px;">Based on your previous preferences and purchases</p>
                <div class="recs-grid">
                    {{#each recommendations}}
                    <div class="rec-item">
                        <h4 style="margin: 0 0 10px; color: #2d3436;">{{name}}</h4>
                        <p style="margin: 0; font-size: 14px; color: #636e72;">{{description}}</p>
                        {{#if price}}
                        <p style="margin: 10px 0 0; font-weight: bold; color: #00b894;">₹{{price}}</p>
                        {{/if}}
                    </div>
                    {{/each}}
                </div>
            </div>
            
            <div class="social-proof">
                <h3 style="margin: 0 0 15px; color: #2d3436;">🌟 Join {{activeCustomersCount}}+ Happy Customers</h3>
                <p style="margin: 0; color: #636e72;">
                    Over {{newCustomersThisMonth}} new customers joined us this month alone! 
                    Don't miss out on what everyone's talking about.
                </p>
            </div>
            
            <div class="cta-section">
                <h2 style="margin: 0 0 20px;">Ready to Dive Back In? 🏊‍♂️</h2>
                <p style="margin: 0 0 30px; opacity: 0.9;">
                    Your journey with {{companyName}} continues right where you left off. 
                    We've got everything ready for your return!
                </p>
                <a href="{{welcomeBackLink}}" class="cta-button">Welcome Me Back!</a>
                <a href="{{browseProductsLink}}" class="secondary-cta">Browse Products</a>
            </div>
            
            {{#if loyaltyProgram}}
            <div style="background: #fd79a8; color: white; padding: 25px; border-radius: 12px; text-align: center; margin: 30px 0;">
                <h3 style="margin: 0 0 15px;">💎 Your VIP Status Awaits</h3>
                <p style="margin: 0;">
                    You're just {{pointsToNextTier}} points away from {{nextTier}} status! 
                    Unlock exclusive benefits, priority support, and special discounts.
                </p>
            </div>
            {{/if}}
            
            <div style="background: #55a3ff; color: white; padding: 20px; border-radius: 10px; margin: 30px 0;">
                <h3 style="margin: 0 0 15px;">💬 We're Here to Help</h3>
                <p style="margin: 0 0 15px;">
                    Have questions or need assistance getting back into the swing of things? 
                    Our support team is ready to help make your return smooth and enjoyable.
                </p>
                <p style="margin: 0; font-weight: bold;">
                    📞 {{supportPhone}} | 📧 {{supportEmail}} | 💬 {{whatsappNumber}}
                </p>
            </div>
            
            <p style="font-size: 16px; line-height: 1.8; margin: 30px 0;">
                {{customerName}}, we truly value the relationship we've built together. Every customer like you makes {{companyName}} a better place, 
                and we're excited about the possibility of serving you again. 
            </p>
            
            <p style="font-size: 16px; line-height: 1.8; margin: 20px 0;">
                Whether you're looking to explore our latest offerings, take advantage of exclusive deals, or simply reconnect with our community, 
                we're here with open arms (and amazing products! 😊).
            </p>
            
            <p style="text-align: center; font-size: 18px; font-weight: bold; margin: 40px 0; color: #667eea;">
                Welcome back, {{customerName}}! Let's create some amazing moments together. 🎉
            </p>
            
            <p style="margin-top: 40px;">
                With excitement for your return,<br>
                <strong>{{senderName}}</strong><br>
                {{senderTitle}}<br>
                {{companyName}}
            </p>
        </div>
        
        <div class="footer">
            <h3 style="margin: 0 0 15px;">Stay Connected</h3>
            <p>
                <a href="{{facebookLink}}">Facebook</a> | 
                <a href="{{twitterLink}}">Twitter</a> | 
                <a href="{{linkedinLink}}">LinkedIn</a> | 
                <a href="{{instagramLink}}">Instagram</a>
            </p>
            <p>&copy; {{currentYear}} {{companyName}}. All rights reserved.</p>
            <p style="font-size: 14px;">{{companyAddress}}</p>
            
            <div class="unsubscribe">
                <p>
                    If you'd prefer not to receive these emails, you can 
                    <a href="{{unsubscribeLink}}" style="color: #74b9ff;">unsubscribe here</a> or 
                    <a href="{{preferencesLink}}" style="color: #74b9ff;">update your email preferences</a>.
                </p>
            </div>
        </div>
    </div>
</body>
</html>
  `,
  
  text: `
💎 WE MISS YOU! 💎

Hello {{customerName}}! 👋

We haven't seen you in {{daysSinceLastActivity}} days, and we miss having you around!

YOUR ACCOUNT SUMMARY:
📊 Total Orders: {{totalOrders}}
💰 Total Spent: ₹{{totalSpent}}
🏆 Loyalty Points: {{loyaltyPoints}}
📅 Member Since: {{memberSince}}
📝 Last Activity: {{lastActivityDate}} - {{lastActivity}}

🎉 EXCLUSIVE COMEBACK OFFER:
{{offerTitle}}
{{offerDescription}}
{{discountText}}
{{#if offerCode}}
Code: {{offerCode}}
{{/if}}
⏰ Valid until: {{offerExpiry}}

🚀 WHAT'S NEW:
{{#each newFeatures}}
✨ {{title}} - {{description}}
{{/each}}

🎯 RECOMMENDED FOR YOU:
{{#each recommendations}}
• {{name}} - {{description}}{{#if price}} (₹{{price}}){{/if}}
{{/each}}

🌟 JOIN {{activeCustomersCount}}+ HAPPY CUSTOMERS
{{newCustomersThisMonth}} new customers joined this month!

{{#if loyaltyProgram}}
💎 VIP STATUS:
You're {{pointsToNextTier}} points away from {{nextTier}} status!
{{/if}}

READY TO RETURN?
🔗 Welcome Back: {{welcomeBackLink}}
🛍️ Browse Products: {{browseProductsLink}}

NEED HELP?
📞 {{supportPhone}}
📧 {{supportEmail}}
💬 {{whatsappNumber}}

{{customerName}}, we value our relationship and we're excited about serving you again!

Welcome back! Let's create amazing moments together. 🎉

With excitement,
{{senderName}}
{{senderTitle}}
{{companyName}}

---
Update preferences: {{preferencesLink}}
Unsubscribe: {{unsubscribeLink}}
  `
};

export default dormantCustomerReactivationEmailTemplate;
