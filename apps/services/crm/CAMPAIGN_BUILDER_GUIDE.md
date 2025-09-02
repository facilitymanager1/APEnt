# Campaign Builder Usage Examples

## Overview
The Campaign Builder service enables you to create sophisticated multi-channel marketing campaigns with A/B testing, drip sequences, and comprehensive analytics tracking.

## API Endpoints

### Campaign Management
- `GET /api/campaigns` - List all campaigns
- `POST /api/campaigns` - Create new campaign
- `GET /api/campaigns/:id` - Get campaign details
- `PUT /api/campaigns/:id` - Update campaign
- `DELETE /api/campaigns/:id` - Delete campaign
- `POST /api/campaigns/:id/launch` - Launch campaign
- `POST /api/campaigns/:id/pause` - Pause campaign

### Analytics & Tracking
- `GET /api/campaigns/:id/analytics` - Campaign performance analytics
- `GET /api/campaigns/:id/interactions` - Campaign interactions (opens, clicks, etc.)

## Usage Examples

### 1. Creating a Welcome Series Campaign

```json
POST /api/campaigns
{
  "name": "Welcome Series - New Enterprise Customers",
  "description": "Multi-channel welcome campaign for new enterprise customers",
  "audience": {
    "segmentIds": ["55517e93-0186-4ebd-b75d-67b44bf532fa"],
    "totalCustomers": 50,
    "includeFilters": {
      "customerTypes": ["enterprise"],
      "minHealthScore": 70
    },
    "excludeFilters": {
      "tags": ["unsubscribed"]
    }
  },
  "schedule": {
    "startDate": "2025-08-05T09:00:00.000Z",
    "endDate": "2025-08-20T18:00:00.000Z",
    "timezone": "Asia/Kolkata",
    "sendHours": {
      "start": 9,
      "end": 18
    },
    "sendDays": [1, 2, 3, 4, 5],
    "maxSendsPerDay": 1000,
    "rateLimitPerHour": 100
  },
  "dripSteps": [
    {
      "id": "welcome-email",
      "stepNumber": 1,
      "name": "Welcome Email",
      "timing": "immediate",
      "channel": "email",
      "messageType": "html",
      "content": {
        "subject": "Welcome to APEnt Technologies - Your Success Starts Here!",
        "body": "Welcome to APEnt Technologies! We're excited to help you streamline your business operations.",
        "htmlBody": "<h1>Welcome to APEnt Technologies!</h1><p>We're excited to help you streamline your business operations.</p>",
        "callToAction": {
          "text": "Get Started",
          "url": "https://apent.com/onboarding",
          "trackingId": "welcome-cta-1"
        }
      },
      "isActive": true
    },
    {
      "id": "whatsapp-followup",
      "stepNumber": 2,
      "name": "WhatsApp Follow-up",
      "timing": "delayed",
      "delayHours": 24,
      "channel": "whatsapp",
      "messageType": "text",
      "content": {
        "body": "Hi {{firstName}}! This is APEnt Technologies. Did you have a chance to explore our platform? Reply HELP if you need assistance.",
        "callToAction": {
          "text": "View Dashboard",
          "url": "https://apent.com/dashboard",
          "trackingId": "whatsapp-cta-2"
        }
      },
      "isActive": true
    }
  ],
  "abTestConfig": {
    "isEnabled": true,
    "variants": [
      {
        "id": "control",
        "name": "Control - Standard Welcome",
        "description": "Standard welcome message",
        "trafficPercentage": 50,
        "isControl": true,
        "content": {
          "subject": "Welcome to APEnt Technologies",
          "body": "Welcome! We're excited to have you on board."
        }
      },
      {
        "id": "variant-a",
        "name": "Variant A - Personalized Welcome",
        "description": "Personalized welcome with customer name and company",
        "trafficPercentage": 50,
        "isControl": false,
        "content": {
          "subject": "Welcome {{firstName}} from {{company}} to APEnt!",
          "body": "Hi {{firstName}}! Welcome to APEnt Technologies. We're excited to help {{company}} achieve its goals."
        }
      }
    ],
    "testMetric": "open_rate",
    "testDurationHours": 48,
    "winnerSelectionCriteria": "automatic",
    "confidenceLevel": 95
  },
  "trackingConfig": {
    "trackOpens": true,
    "trackClicks": true,
    "trackRedemptions": true,
    "utmParameters": {
      "source": "apent",
      "medium": "email",
      "campaign": "welcome-series",
      "content": "enterprise"
    }
  },
  "budget": {
    "maxSpend": 10000,
    "costPerMessage": {
      "email": 0.02,
      "sms": 0.05,
      "whatsapp": 0.03
    },
    "spentAmount": 0
  },
  "tags": ["welcome", "enterprise", "onboarding"],
  "approvalRequired": false
}
```

### 2. Creating a Promotional Campaign

```json
POST /api/campaigns
{
  "name": "Summer Sale Campaign",
  "description": "Promotional campaign for summer products",
  "audience": {
    "segmentIds": ["55517e93-0186-4ebd-b75d-67b44bf532fa"],
    "totalCustomers": 50,
    "includeFilters": {
      "customerTypes": ["retail", "wholesale"]
    }
  },
  "schedule": {
    "startDate": "2025-08-10T10:00:00.000Z",
    "endDate": "2025-08-25T18:00:00.000Z",
    "timezone": "Asia/Kolkata",
    "sendHours": {
      "start": 10,
      "end": 17
    },
    "sendDays": [1, 2, 3, 4, 5]
  },
  "dripSteps": [
    {
      "id": "step-1",
      "stepNumber": 1,
      "name": "Sale Announcement",
      "timing": "immediate",
      "channel": "whatsapp",
      "messageType": "text",
      "content": {
        "body": "🌞 Summer Sale Alert! Get up to 50% off on all products. Limited time offer!"
      },
      "isActive": true
    }
  ],
  "trackingConfig": {
    "trackOpens": true,
    "trackClicks": true,
    "trackRedemptions": true
  }
}
```

### 3. Launching a Campaign

```bash
POST /api/campaigns/{campaignId}/launch
```

Response:
```json
{
  "success": true,
  "message": "Campaign launched successfully",
  "campaign": {
    "id": "campaign-id",
    "status": "running",
    "launchedAt": "2025-08-04T04:39:09.000Z"
  }
}
```

### 4. Getting Campaign Analytics

```bash
GET /api/campaigns/{campaignId}/analytics
```

Response:
```json
{
  "campaignId": "campaign-id",
  "overview": {
    "totalSent": 1,
    "totalDelivered": 1,
    "totalFailed": 0,
    "totalOpened": 1,
    "totalClicked": 1,
    "totalRedemptions": 0,
    "totalCost": 0.02,
    "roi": 0,
    "revenueGenerated": 0
  },
  "rates": {
    "deliveryRate": 100,
    "openRate": 100,
    "clickRate": 100,
    "conversionRate": 0,
    "redemptionRate": 0,
    "unsubscribeRate": 0
  },
  "channelBreakdown": {
    "email": {
      "sent": 1,
      "delivered": 1,
      "opened": 1,
      "clicked": 1
    },
    "sms": {},
    "whatsapp": {}
  },
  "abTestResults": {
    "variants": [
      {
        "id": "control",
        "name": "Control",
        "metrics": {
          "sent": 500,
          "opened": 250,
          "clicked": 50
        }
      }
    ],
    "testStatus": "running"
  }
}
```

### 5. Getting Campaign Interactions

```bash
GET /api/campaigns/{campaignId}/interactions
```

Response:
```json
[
  {
    "id": "interaction-id-1",
    "campaignId": "campaign-id",
    "executionId": "execution-id",
    "customerId": "1",
    "interactionType": "open",
    "timestamp": "2025-08-04T10:15:00.000Z",
    "metadata": {
      "userAgent": "Mozilla/5.0...",
      "ipAddress": "192.168.1.1",
      "location": "Mumbai, India"
    }
  },
  {
    "id": "interaction-id-2",
    "campaignId": "campaign-id",
    "executionId": "execution-id",
    "customerId": "1",
    "interactionType": "click",
    "timestamp": "2025-08-04T10:20:00.000Z",
    "metadata": {
      "clickedUrl": "https://apent.com/onboarding?utm_source=apent&utm_medium=email",
      "userAgent": "Mozilla/5.0...",
      "ipAddress": "192.168.1.1"
    }
  }
]
```

## Integration with Customer Segmentation

The Campaign Builder integrates seamlessly with the Customer Segmentation engine:

1. **Audience Selection**: Use segment IDs from `/api/segmentation/segments` to target specific customer groups
2. **Dynamic Audiences**: Campaigns automatically update audience size based on segment matches
3. **Real-time Filtering**: Apply additional filters on top of segments for precise targeting

### Example: Using Segments for Campaign Targeting

```bash
# First, get available segments
GET /api/segmentation/segments

# Then create campaign with specific segments
POST /api/campaigns
{
  "name": "VIP Customer Retention Campaign",
  "audience": {
    "segmentIds": ["aec76b0b-7bd5-40a3-9c4d-39e0b4e1a280"], // VIP Tech Customers
    "includeFilters": {
      "minHealthScore": 80,
      "customerTypes": ["enterprise", "vip"]
    },
    "excludeFilters": {
      "tags": ["churned", "unsubscribed"]
    }
  }
}
```

## Multi-Channel Support

The Campaign Builder supports three primary channels:

### 1. Email
- Rich HTML content support
- Plain text fallback
- UTM parameter tracking
- Open and click tracking
- Unsubscribe handling

### 2. WhatsApp
- Text messages
- Rich media support
- Interactive buttons
- Quick replies
- Delivery receipts

### 3. SMS
- Text messages up to 160 characters
- Unicode support for international characters
- Delivery confirmation
- Cost optimization

## A/B Testing Features

1. **Traffic Splitting**: Distribute campaign sends across multiple variants
2. **Automatic Winner Selection**: Based on statistical significance
3. **Multiple Test Metrics**: Open rate, click rate, conversion rate
4. **Control Groups**: Always maintain a control variant
5. **Confidence Levels**: 90%, 95%, 99% statistical confidence

## Best Practices

1. **Start Small**: Test campaigns with small segments before scaling
2. **Timing Matters**: Use `sendHours` and `sendDays` for optimal engagement
3. **Personalization**: Use customer data variables like `{{firstName}}`, `{{company}}`
4. **Track Everything**: Enable all tracking options for better insights
5. **Budget Controls**: Set appropriate spending limits for cost management
6. **A/B Test**: Always test different message variants for optimization

## Error Handling

The API returns standardized error responses:

```json
{
  "error": "Failed to create campaign",
  "message": "Validation error: Missing required field 'name'"
}
```

Common error scenarios:
- Missing required fields
- Invalid segment IDs
- Budget exceeded
- Invalid date ranges
- Unsupported message types
