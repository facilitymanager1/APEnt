# Lead Scoring Pipeline Guide

## Overview
The Lead Scoring Pipeline is an AI-powered system that analyzes multiple factors to produce a comprehensive composite score for leads, helping sales teams prioritize their efforts on the most promising prospects.

## Scoring Algorithm

### Features Analyzed (100-point scale each)

#### 1. **Frequency Score (20% weight)**
- **Interaction Count**: More interactions = higher score
- **Recency**: Recent interactions boost score significantly
- **Trend**: Increasing interaction pattern adds bonus points

**Calculation:**
- Interaction count: Up to 40 points (2 points per interaction)
- Recency bonus: 30 points (≤7 days), 20 points (≤14 days), 10 points (≤30 days)
- Trend bonus: 30 points (increasing), 15 points (stable), -10 points (decreasing)

#### 2. **Order Value Score (25% weight)**
- **Total Order Value**: Historical spending power
- **Average Order Value**: Transaction size consistency
- **Order Frequency**: Purchase behavior pattern
- **Recent Trend**: Growing vs declining spend

**Calculation:**
- Total value: Up to 40 points based on thresholds
- Average value: Up to 30 points based on AOV tiers
- Order frequency: Up to 30 points (3 points per order)
- Trend adjustment: +20 (increasing), +10 (stable), -10 (decreasing)

#### 3. **Payment Timeliness Score (15% weight)**
- **On-time Payment Rate**: Reliability indicator
- **Average Payment Days**: Speed of payment
- **Credit Rating**: External credit assessment
- **Late Payment History**: Risk factor

**Calculation:**
- On-time rate: 0.5 points per percentage point
- Payment speed: Tiered bonuses for faster payments
- Credit rating: 20 points (excellent) to -10 points (poor)
- Late payment penalty: -5 points per late payment

#### 4. **Engagement Score (20% weight)**
- **Email Metrics**: Open rates, click rates
- **Website Activity**: Visits, document downloads
- **Response Rate**: Communication engagement
- **Social Engagement**: Social media interactions

**Calculation:**
- Email engagement: Combined open + click rates (weighted)
- Website activity: Visits and downloads (capped)
- Response rate: Direct conversion to points
- Social engagement: Bonus points for social activity

#### 5. **Demographic Score (10% weight)**
- **Company Size**: Enterprise > Large > Medium > Small > Startup
- **Decision Maker Level**: C-level > Executive > Director > Manager > Individual
- **Budget Level**: Enterprise > High > Medium > Low
- **Industry Fit**: Contextual scoring based on target sectors

#### 6. **Behavioral Score (10% weight)**
- **Page View Depth**: Content consumption intensity
- **Session Duration**: Engagement quality
- **Feature Usage**: Product adoption indicators
- **Support Engagement**: Help-seeking behavior
- **Referral Activity**: Advocacy indicators

## Composite Score Calculation

**Formula:**
```
Composite Score = (Frequency × 0.20) + (Order Value × 0.25) + 
                 (Payment Timeliness × 0.15) + (Engagement × 0.20) + 
                 (Demographic × 0.10) + (Behavioral × 0.10)
```

## Score Grading System

| Grade | Score Range | Description | Conversion Probability |
|-------|-------------|-------------|----------------------|
| A+ | 90-100 | Exceptional prospects | 95%+ |
| A | 80-89 | High-priority leads | 85-94% |
| B+ | 70-79 | Qualified prospects | 65-84% |
| B | 60-69 | Moderate potential | 45-64% |
| C+ | 50-59 | Nurture candidates | 25-44% |
| C | 40-49 | Long-term prospects | 10-24% |
| D | 0-39 | Low priority | <10% |

## API Endpoints

### 1. Service Overview
```http
GET /api/lead-scoring
```

**Response:**
```json
{
  "message": "Lead Scoring Pipeline - AI-powered lead qualification",
  "features": [
    "Multi-factor scoring algorithm",
    "Real-time score calculation",
    "Top potential leads identification",
    "Conversion probability estimation",
    "Actionable insights and recommendations"
  ],
  "endpoints": [...]
}
```

### 2. Calculate Lead Score
```http
POST /api/lead-scoring/calculate
```

**Request Body:**
```json
{
  "leadId": "lead-enterprise-tech-001",
  "features": {
    "frequency": {
      "interactionCount": 18,
      "daysSinceLastInteraction": 3,
      "interactionTrend": "increasing"
    },
    "orderValue": {
      "totalOrderValue": 125000,
      "averageOrderValue": 25000,
      "orderCount": 5,
      "largestOrderValue": 45000,
      "recentOrderTrend": "increasing"
    },
    "paymentTimeliness": {
      "averagePaymentDays": 12,
      "onTimePaymentRate": 95,
      "latePaymentCount": 0,
      "creditRating": "excellent"
    },
    "engagement": {
      "emailOpenRate": 78,
      "emailClickRate": 42,
      "websiteVisits": 32,
      "documentDownloads": 12,
      "responseRate": 85,
      "socialEngagement": 8
    },
    "demographic": {
      "companySize": "enterprise",
      "industry": "Technology",
      "decisionMakerLevel": "c-level",
      "budget": "enterprise"
    },
    "behavioral": {
      "pageViewDepth": 22,
      "sessionDuration": 35,
      "featureUsage": 12,
      "supportTickets": 1,
      "referralCount": 2
    }
  }
}
```

**Response:**
```json
{
  "leadId": "lead-enterprise-tech-001",
  "compositeScore": 93,
  "confidence": 100,
  "scoreBreakdown": {
    "frequency": {
      "score": 96,
      "weight": 0.2,
      "contribution": 19.2
    },
    "orderValue": {
      "score": 100,
      "weight": 0.25,
      "contribution": 25
    }
    // ... other breakdowns
  },
  "riskFactors": [],
  "opportunities": [
    "Growing engagement - prime for upselling",
    "Direct access to decision makers"
  ],
  "recommendedActions": [
    "Priority follow-up within 24 hours",
    "Schedule executive meeting",
    "Prepare detailed proposal"
  ]
}
```

### 3. Get Top Potential Leads
```http
GET /api/lead-scoring/top-potential?limit=20&minScore=70
```

**Response:**
```json
{
  "topLeads": [
    {
      "leadId": "lead-enterprise-tech-001",
      "name": "Sarah Johnson",
      "company": "Global Solutions Ltd",
      "email": "sarah.johnson@globalsolutionsltd.com",
      "compositeScore": 93,
      "scoreGrade": "A+",
      "potentialValue": 69750,
      "conversionProbability": 95,
      "timeToConversion": 4,
      "primaryStrengths": [
        "High order value",
        "Strong engagement",
        "Reliable payments"
      ],
      "keyRisks": [],
      "nextBestAction": "Schedule immediate sales call",
      "assignedTo": "Bob Smith",
      "lastContact": "2025-08-04T08:05:27.775Z"
    }
  ],
  "metadata": {
    "totalCount": 1,
    "averageScore": 93,
    "scoreRange": {
      "highest": 93,
      "lowest": 93
    }
  }
}
```

### 4. Get Scoring Analytics
```http
GET /api/lead-scoring/analytics
```

**Response:**
```json
{
  "totalLeadsScored": 2,
  "averageScore": 91,
  "scoreDistribution": {
    "A+": 1,
    "A": 1,
    "B+": 0,
    "B": 0,
    "C+": 0,
    "C": 0,
    "D": 0
  },
  "topPerformingFeatures": ["orderValue", "frequency", "engagement"],
  "conversionRateByScore": [
    {
      "grade": "A+",
      "conversionRate": 85,
      "sampleSize": 20
    }
  ],
  "trendsOverTime": [
    {
      "date": "2025-08-04",
      "averageScore": 91,
      "totalScored": 2
    }
  ]
}
```

### 5. Get Specific Lead Score
```http
GET /api/lead-scoring/scores/{leadId}
```

### 6. Recalculate All Scores
```http
POST /api/lead-scoring/recalculate
```

### 7. Update Scoring Weights
```http
PUT /api/lead-scoring/weights
```

**Request Body:**
```json
{
  "frequency": 0.25,
  "orderValue": 0.30,
  "paymentTimeliness": 0.15,
  "engagement": 0.15,
  "demographic": 0.10,
  "behavioral": 0.05
}
```

## Recommended Actions by Score

### A+ Grade (90-100)
- **Immediate Actions**: Priority follow-up within 24 hours
- **Sales Strategy**: Schedule executive meeting, prepare detailed proposal
- **Resource Allocation**: Assign senior sales rep, involve solution architects
- **Timeline**: Fast-track through sales process

### A Grade (80-89)
- **Immediate Actions**: Follow-up within 3 days
- **Sales Strategy**: Personalized demos, case study sharing
- **Resource Allocation**: Dedicated account management
- **Timeline**: Accelerated sales cycle

### B+ Grade (70-79)
- **Immediate Actions**: Regular follow-up, qualification calls
- **Sales Strategy**: Product demonstrations, feature highlights
- **Resource Allocation**: Standard sales process
- **Timeline**: Normal sales cycle

### B Grade (60-69)
- **Immediate Actions**: Nurture with valuable content
- **Sales Strategy**: Educational approach, build trust
- **Resource Allocation**: Marketing-qualified lead process
- **Timeline**: Extended nurture period

### C+ Grade (50-59)
- **Immediate Actions**: Add to nurture campaigns
- **Sales Strategy**: Long-term relationship building
- **Resource Allocation**: Automated marketing sequences
- **Timeline**: 6-12 month nurture cycle

### C Grade (40-49)
- **Immediate Actions**: Minimal engagement, monitor signals
- **Sales Strategy**: Re-qualification when engagement increases
- **Resource Allocation**: Low-touch automated campaigns
- **Timeline**: Annual review cycle

### D Grade (0-39)
- **Immediate Actions**: Remove from active pipeline
- **Sales Strategy**: Archive unless significant change in circumstances
- **Resource Allocation**: No active sales resources
- **Timeline**: Periodic re-evaluation

## Integration with Other Systems

### Customer Segmentation
- Lead scores can be used as criteria for customer segments
- High-scoring leads automatically qualify for premium segments
- Score changes trigger segment re-evaluation

### Campaign Builder
- Target campaigns based on score ranges
- Personalize messaging based on score breakdown
- A/B test different approaches for different score grades

### Sales Automation
- Auto-assign leads based on score and sales rep capacity
- Trigger workflows based on score thresholds
- Generate alerts for score changes

## Best Practices

### Data Collection
1. **Ensure Complete Data**: Higher confidence scores require complete feature data
2. **Regular Updates**: Refresh lead data regularly for accurate scoring
3. **Quality Over Quantity**: Focus on meaningful interactions rather than volume

### Score Interpretation
1. **Consider Confidence Levels**: Low confidence scores require more data
2. **Review Score Breakdown**: Understand which factors drive the score
3. **Monitor Trends**: Track score changes over time

### Sales Process
1. **Prioritize by Score**: Focus on A+ and A grade leads first
2. **Customize Approach**: Use recommended actions as starting points
3. **Feedback Loop**: Track conversion rates to validate scoring accuracy

### Optimization
1. **Adjust Weights**: Fine-tune weights based on actual conversion data
2. **Feature Engineering**: Add new features that correlate with conversions
3. **Threshold Tuning**: Optimize score thresholds for different actions

## Performance Metrics

### Accuracy Metrics
- **Conversion Correlation**: How well scores predict actual conversions
- **Grade Distribution**: Balanced distribution across score grades
- **Confidence Levels**: Average confidence scores across all leads

### Business Impact
- **Sales Efficiency**: Reduction in time spent on low-value leads
- **Conversion Rates**: Improvement in overall conversion rates
- **Revenue Attribution**: Revenue tied to high-scoring leads

### Usage Metrics
- **Adoption Rate**: Percentage of sales team using scores
- **API Usage**: Frequency of score calculations and retrievals
- **Feature Utilization**: Which scoring features are most predictive

## Troubleshooting

### Low Confidence Scores
- **Cause**: Insufficient data for reliable scoring
- **Solution**: Collect more interaction and transaction data

### Unexpected Score Changes
- **Cause**: Significant changes in lead behavior or data
- **Solution**: Review score breakdown and recent activity

### Poor Conversion Correlation
- **Cause**: Weights may need adjustment or missing features
- **Solution**: Analyze conversion data and adjust scoring weights

## Future Enhancements

### Machine Learning Integration
- **Predictive Models**: Use ML to optimize scoring weights automatically
- **Pattern Recognition**: Identify new behavioral patterns that predict conversion
- **Dynamic Scoring**: Adjust scoring in real-time based on market conditions

### Advanced Features
- **Industry-Specific Scoring**: Customize scoring for different industries
- **Competitive Intelligence**: Factor in competitive activity
- **Market Timing**: Consider seasonal and market timing factors

### Integration Expansions
- **CRM Integration**: Direct integration with popular CRM systems
- **Marketing Automation**: Deeper integration with marketing platforms
- **Sales Intelligence**: Integration with sales intelligence tools
