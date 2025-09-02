# Customer Segmentation Engine

This document provides examples of how to use the customer segmentation engine to create and manage customer segments based on various criteria.

## Sample Segment Configurations

### 1. High-Value Mumbai Customers

Target enterprise customers in Mumbai with high average order value.

```json
{
  "name": "High-Value Mumbai Customers",
  "description": "Enterprise customers in Mumbai with high AOV",
  "location": {
    "cities": ["Mumbai"],
    "countries": ["India"]
  },
  "orderHistory": {
    "minTotalRevenue": 100000
  },
  "averageOrderValue": {
    "minAOV": 10000
  },
  "customerType": ["enterprise"]
}
```

### 2. At-Risk Customers

Identify customers with high churn risk who haven't purchased recently.

```json
{
  "name": "At-Risk Customers",
  "description": "Customers with high churn risk who haven't purchased recently",
  "recency": {
    "lastPurchaseWithinDays": 90
  },
  "churnRisk": ["high", "critical"],
  "healthScoreRange": {
    "max": 50
  }
}
```

### 3. Dormant High-Value Customers

Previously valuable customers who have become dormant.

```json
{
  "name": "Dormant High-Value Customers", 
  "description": "Previously valuable customers who have become dormant",
  "dormancy": {
    "dormantForDays": 180,
    "wasActiveInPeriod": {
      "startDaysAgo": 365,
      "endDaysAgo": 180
    }
  },
  "orderHistory": {
    "minTotalRevenue": 50000
  }
}
```

### 4. VIP Tech Customers

VIP customers in the technology sector.

```json
{
  "name": "VIP Tech Customers",
  "description": "VIP customers in technology sector",
  "tags": {
    "include": ["vip", "tech"]
  },
  "customerType": ["enterprise"],
  "healthScoreRange": {
    "min": 80
  }
}
```

### 5. New High-Potential Customers

Recently registered customers with promising early indicators.

```json
{
  "name": "New High-Potential Customers",
  "description": "Recently registered customers with promising indicators",
  "recency": {
    "registeredWithinDays": 30
  },
  "orderHistory": {
    "minTotalOrders": 2,
    "minTotalRevenue": 10000
  },
  "averageOrderValue": {
    "minAOV": 5000
  }
}
```

### 6. Geographic Expansion Targets

Customers in specific regions for expansion efforts.

```json
{
  "name": "South India Expansion Targets",
  "description": "Customers in South India for expansion initiatives",
  "location": {
    "states": ["Karnataka", "Tamil Nadu", "Andhra Pradesh", "Telangana", "Kerala"],
    "countries": ["India"]
  },
  "customerType": ["small_business", "enterprise"],
  "healthScoreRange": {
    "min": 60
  }
}
```

### 7. Win-Back Campaign Targets

Customers who were active but have become dormant.

```json
{
  "name": "Win-Back Campaign Targets",
  "description": "Customers for win-back campaigns",
  "dormancy": {
    "dormantForDays": 120,
    "noPurchaseForDays": 90
  },
  "orderHistory": {
    "minTotalOrders": 5,
    "minTotalRevenue": 25000
  },
  "churnRisk": ["medium", "high"]
}
```

### 8. Loyalty Program Candidates

High-value, loyal customers for special programs.

```json
{
  "name": "Loyalty Program Candidates",
  "description": "High-value loyal customers for premium programs",
  "orderHistory": {
    "minTotalOrders": 10,
    "minTotalRevenue": 100000
  },
  "recency": {
    "lastPurchaseWithinDays": 60,
    "lastActivityWithinDays": 30
  },
  "healthScoreRange": {
    "min": 75
  },
  "churnRisk": ["low"]
}
```

## API Usage Examples

### Creating a Segment

```bash
curl -X POST http://localhost:3003/api/segmentation/segments \
  -H "Content-Type: application/json" \
  -d '{
    "criteria": {
      "name": "High-Value Mumbai Customers",
      "description": "Enterprise customers in Mumbai with high AOV",
      "location": {
        "cities": ["Mumbai"],
        "countries": ["India"]
      },
      "orderHistory": {
        "minTotalRevenue": 100000
      },
      "averageOrderValue": {
        "minAOV": 10000
      },
      "customerType": ["enterprise"]
    }
  }'
```

### Getting All Segments

```bash
curl -X GET http://localhost:3003/api/segmentation/segments
```

### Getting Customers in a Segment

```bash
curl -X GET "http://localhost:3003/api/segmentation/segments/{segmentId}/customers?limit=20&offset=0"
```

### Getting Segment Analytics

```bash
curl -X GET http://localhost:3003/api/segmentation/segments/{segmentId}/analytics
```

### Getting Customer's Segments

```bash
curl -X GET http://localhost:3003/api/segmentation/customers/{customerId}/segments
```

### Recalculating All Segments

```bash
curl -X POST http://localhost:3003/api/segmentation/recalculate
```

## Advanced Criteria Examples

### Complex Location Targeting

```json
{
  "location": {
    "countries": ["India"],
    "states": ["Maharashtra", "Karnataka", "Tamil Nadu"],
    "excludeCities": ["Pune", "Chennai"],
    "zipCodes": ["400001", "560001", "600001"]
  }
}
```

### Time-Based Recency Criteria

```json
{
  "recency": {
    "lastPurchaseWithinDays": 60,
    "lastActivityWithinDays": 30,
    "registeredWithinDays": 365,
    "lastEngagementWithinDays": 14
  }
}
```

### Advanced Order History Filters

```json
{
  "orderHistory": {
    "minTotalOrders": 5,
    "maxTotalOrders": 50,
    "minOrdersInPeriod": {
      "count": 3,
      "periodDays": 90
    },
    "hasOrdersInCategories": ["software", "consulting"],
    "excludeOrdersInCategories": ["hardware"],
    "minTotalRevenue": 25000,
    "maxTotalRevenue": 500000,
    "firstPurchaseAfter": "2024-01-01T00:00:00Z",
    "firstPurchaseBefore": "2024-12-31T23:59:59Z"
  }
}
```

### AOV Trend Analysis

```json
{
  "averageOrderValue": {
    "minAOV": 5000,
    "maxAOV": 50000,
    "aovIncreasedByPercent": 20,
    "comparisonPeriodDays": 90
  }
}
```

### Complex Dormancy Rules

```json
{
  "dormancy": {
    "dormantForDays": 180,
    "noPurchaseForDays": 120,
    "noActivityForDays": 90,
    "noEngagementForDays": 60,
    "wasActiveInPeriod": {
      "startDaysAgo": 365,
      "endDaysAgo": 180
    }
  }
}
```

### Tag-Based Segmentation

```json
{
  "tags": {
    "include": ["premium", "enterprise"],
    "exclude": ["churned", "inactive"]
  }
}
```

### Multi-Criteria Segment

Combining multiple criteria for precise targeting:

```json
{
  "name": "Premium Tech Enterprise Customers",
  "description": "High-value technology enterprise customers",
  "location": {
    "countries": ["India"],
    "states": ["Maharashtra", "Karnataka", "Delhi"]
  },
  "customerType": ["enterprise"],
  "tags": {
    "include": ["tech", "premium"],
    "exclude": ["churned"]
  },
  "orderHistory": {
    "minTotalOrders": 10,
    "minTotalRevenue": 200000
  },
  "averageOrderValue": {
    "minAOV": 15000
  },
  "recency": {
    "lastPurchaseWithinDays": 120,
    "lastActivityWithinDays": 60
  },
  "healthScoreRange": {
    "min": 70
  },
  "churnRisk": ["low", "medium"]
}
```

## Response Examples

### Segment List Response

```json
{
  "success": true,
  "segments": [
    {
      "id": "seg_123",
      "criteria": {
        "name": "High-Value Mumbai Customers",
        "description": "Enterprise customers in Mumbai with high AOV"
      },
      "isActive": true,
      "matchingCustomerCount": 25,
      "lastCalculated": "2025-08-04T10:30:00Z",
      "createdAt": "2025-08-01T09:00:00Z",
      "updatedAt": "2025-08-04T10:30:00Z"
    }
  ],
  "total": 1
}
```

### Segment Customers Response

```json
{
  "success": true,
  "customers": [
    {
      "customer": {
        "id": "cust_456",
        "email": "john.doe@example.com",
        "firstName": "John",
        "lastName": "Doe",
        "company": "Tech Corp",
        "totalRevenue": 250000,
        "healthScore": 85
      },
      "match": {
        "customerId": "cust_456",
        "segmentId": "seg_123",
        "matchedCriteria": ["location", "orderHistory", "averageOrderValue", "customerType"],
        "matchScore": 100,
        "matchedAt": "2025-08-04T10:30:00Z"
      }
    }
  ],
  "total": 25,
  "pagination": {
    "limit": 50,
    "offset": 0,
    "hasMore": false
  }
}
```

### Segment Analytics Response

```json
{
  "success": true,
  "analytics": {
    "segmentId": "seg_123",
    "totalCustomers": 25,
    "averageOrderValue": 16667,
    "totalRevenue": 6250000,
    "averageHealthScore": 78.5,
    "churnRiskDistribution": {
      "low": 15,
      "medium": 8,
      "high": 2
    },
    "lifeCycleStageDistribution": {
      "customer": 20,
      "opportunity": 5
    },
    "geographicDistribution": {
      "Mumbai": 25
    },
    "recentActivityRate": 0.84,
    "conversionMetrics": []
  }
}
```

## Integration with Marketing Automation

The segmentation engine can be integrated with marketing automation platforms:

1. **Email Campaigns**: Use segments to target specific customer groups
2. **Personalization**: Customize product recommendations based on segment membership
3. **Retention Campaigns**: Target at-risk segments with special offers
4. **Expansion**: Focus sales efforts on high-potential segments
5. **Customer Success**: Prioritize support for high-value segments

## Best Practices

1. **Regular Recalculation**: Schedule automatic recalculation of segments
2. **Monitor Performance**: Track segment analytics to measure effectiveness
3. **A/B Testing**: Test different criteria combinations
4. **Data Quality**: Ensure customer data is accurate and up-to-date
5. **Privacy Compliance**: Respect customer privacy and consent preferences
