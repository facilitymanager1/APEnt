# Customer Health Analysis GraphQL API - Complete Implementation Guide

## 🎯 **Overview**

This comprehensive GraphQL API provides advanced customer health analysis capabilities for the APEnt enterprise system. It enables 360-degree customer insights, risk assessment, payment behavior analysis, order pattern recognition, and incentive eligibility evaluation.

---

## 🏗️ **System Architecture**

### Core Components

1. **GraphQL Schema** (`apps/api/src/graphql/schema.graphql`)
   - Comprehensive type system for customer health analysis
   - Support for complex queries with filtering and pagination
   - Predictive analytics and recommendation capabilities

2. **Resolvers** (`apps/api/src/graphql/resolvers.ts`)
   - Implementation of GraphQL query resolution logic
   - Service orchestration and data aggregation
   - Error handling and performance monitoring

3. **Service Layer** (`apps/api/src/services/`)
   - `CustomerHealthService.ts` - Core health scoring and analysis
   - `OrderAnalyticsService.ts` - Order pattern analysis
   - `PaymentAnalyticsService.ts` - Payment behavior analysis
   - `IncentiveService.ts` - Incentive eligibility calculations
   - `RiskAssessmentService.ts` - Risk scoring and prediction

4. **Type Definitions** (`apps/api/src/types/index.ts`)
   - TypeScript interfaces for type safety
   - Enum definitions for standardized values
   - Complex type relationships and mappings

---

## 📊 **Health Scoring Algorithm**

### Scoring Components (0-100 scale)

#### 1. **Payment Behavior Score (35% weight)**
- **On-time Payment Rate**: Base score from percentage of payments made by due date
- **Average Payment Delay**: Penalty for late payments (2 points per day delay, max 30 penalty)
- **Overdue Count**: Penalty for outstanding overdue invoices (10 points per overdue, max 40 penalty)

#### 2. **Order Frequency Score (25% weight)**
- **Orders per Month**: Linear scoring up to 100 (5 orders/month = full score)
- **Seasonal Consistency**: Bonus for consistent ordering patterns
- **Activity Recency**: Penalty for long gaps between orders

#### 3. **Order Value Score (20% weight)**
- **Average Order Value**: Relative to segment benchmarks ($10k = 100 score)
- **Value Trend**: Growth/decline impact on scoring
- **Large Order Frequency**: Bonus for bulk purchasing patterns

#### 4. **Product Diversity Score (10% weight)**
- **Unique Products**: Points for variety in purchasing (2 points per unique product)
- **Category Penetration**: Points for cross-category purchases (10 points per category)
- **New Product Adoption**: Bonus for trying new products

#### 5. **Engagement Score (10% weight)**
- **Recent Activity**: Boost for orders in last 30 days (15 points per order, max 30)
- **Quarterly Activity**: Boost for consistent 90-day activity (5 points per order, max 20)
- **Inactivity Penalty**: Reduction for gaps > 90 days (progressive penalty)

### Health Categories
- **EXCELLENT** (80-100): Top-tier customers with optimal behavior
- **GOOD** (60-79): Solid customers with minor improvement opportunities
- **FAIR** (40-59): Average customers requiring attention
- **POOR** (20-39): Problematic customers needing intervention
- **AT_RISK** (0-19): Critical customers at high churn risk

---

## 🎛️ **API Usage Examples**

### 1. **Comprehensive Health Analysis**
```graphql
query CustomerHealthDashboard($customerId: UUID!) {
  customerHealth(customerId: $customerId, includeRecommendations: true) {
    customer {
      name
      customerCode
      totalOrderValue
    }
    healthScore {
      overall
      healthCategory
      paymentBehavior
      orderFrequency
      scoreTrend
    }
    riskAssessment {
      overallRiskScore
      churnRisk {
        churnProbability
        timeToLikelyChurn
      }
    }
    recommendations {
      type
      priority
      title
      description
      actionItems {
        description
        assignedTo
        dueDate
      }
    }
  }
}
```

### 2. **Payment Risk Analysis**
```graphql
query PaymentRiskDashboard {
  customerHealthBatch(
    filters: {
      paymentDelayThreshold: 30
      healthCategories: [POOR, AT_RISK]
    }
    limit: 20
  ) {
    customer {
      name
      customerCode
      creditLimit
    }
    paymentAnalysis {
      paymentTimeliness {
        averagePaymentDelay
        latePaymentRate
      }
      paymentRiskIndicators {
        paymentRiskScore
        warningSignals {
          signal
          severity
          frequency
        }
      }
    }
  }
}
```

### 3. **Sales Growth Opportunities**
```graphql
query GrowthOpportunities {
  customerSegmentation(
    healthCategory: GOOD
    limit: 50
  ) {
    customers {
      name
      industry
      totalOrderValue
    }
    segmentStatistics {
      averageHealthScore
      averageOrderValue
    }
  }
}
```

---

## 🔧 **Implementation Details**

### Database Integration

The system integrates with existing APEnt PostgreSQL tables:

#### Core Tables Used:
- **customers** - Basic customer information
- **purchase_orders** - Order history and patterns
- **invoices** - Payment tracking and analysis
- **payments** - Payment method and timing analysis
- **incentive_schemes** - Incentive program definitions
- **customer_health_scores** - Cached health calculations

#### Performance Optimizations:
- **Health Score Caching**: Daily calculation caching to reduce computational overhead
- **Batch Processing**: Optimized queries for multiple customer analysis
- **Indexed Lookups**: Strategic database indexing for common query patterns
- **Aggregate Pre-calculation**: Key metrics stored for rapid retrieval

### Service Architecture

#### CustomerHealthService
```typescript
// Core health calculation
async calculateHealthScore(customerId: string): Promise<HealthScore> {
  const [paymentScore, orderScore, engagementScore] = await Promise.all([
    this.calculatePaymentBehaviorScore(customerId),
    this.calculateOrderFrequencyScore(customerId),
    this.calculateEngagementScore(customerId)
  ]);
  
  // Weighted combination with configurable weights
  const overall = this.combineScores(scores, weights);
  return { overall, ...componentScores };
}
```

#### Risk Assessment Integration
```typescript
// Predictive risk modeling
async assessCustomerRisk(customerId: string): Promise<RiskAssessment> {
  const [churnRisk, paymentRisk, creditRisk] = await Promise.all([
    this.calculateChurnProbability(customerId),
    this.assessPaymentRisk(customerId),
    this.evaluateCreditRisk(customerId)
  ]);
  
  return this.aggregateRiskScores(churnRisk, paymentRisk, creditRisk);
}
```

---

## 📈 **Business Intelligence Features**

### 1. **Predictive Analytics**
- **Churn Prediction**: ML-based probability scoring for customer retention
- **Payment Risk Forecasting**: Early warning system for payment issues
- **Growth Opportunity Identification**: AI-powered expansion recommendations

### 2. **Automated Recommendations**
- **Payment Improvement**: Automated suggestions for collections optimization
- **Order Growth**: Personalized upselling and cross-selling recommendations
- **Risk Mitigation**: Proactive strategies for high-risk customers
- **Retention Actions**: Targeted interventions for at-risk customers

### 3. **Advanced Segmentation**
- **Health-Based Segmentation**: Dynamic customer grouping by health scores
- **Risk-Based Classification**: Tiered risk management strategies
- **Industry Benchmarking**: Comparative analysis within industry segments
- **Value-Based Prioritization**: Resource allocation based on customer value

---

## 🎯 **Key Use Cases**

### Sales Team Dashboard
```javascript
// Identify customers needing attention
const salesQuery = gql`
  query SalesTeamDashboard($repId: UUID!) {
    customerHealthBatch(
      filters: { 
        assignedSalesRepId: $repId
        healthCategories: [FAIR, POOR, AT_RISK]
      }
    ) {
      customer { name, totalOrderValue }
      healthScore { overall, scoreTrend }
      recommendations(type: ORDER_GROWTH) {
        title
        expectedImpact
        actionItems { description, dueDate }
      }
    }
  }
`;
```

### Finance Team Risk Monitor
```javascript
// Monitor payment risks
const financeQuery = gql`
  query PaymentRiskMonitor {
    customerHealthBatch(
      filters: { paymentDelayThreshold: 30 }
    ) {
      customer { name, creditLimit }
      paymentAnalysis {
        paymentRiskIndicators {
          paymentRiskScore
          collectionsHistory {
            activeCollectionsCases
            collectionSuccessRate
          }
        }
      }
    }
  }
`;
```

### Customer Success Retention
```javascript
// Prevent churn proactively
const retentionQuery = gql`
  query ChurnPreventionDashboard {
    customerSegmentation(riskThreshold: 70) {
      customers { name, totalOrderValue }
    }
  }
  
  # Follow-up with detailed analysis
  query ChurnRiskDetail($customerId: UUID!) {
    customerHealth(customerId: $customerId) {
      riskAssessment {
        churnRisk {
          churnProbability
          churnIndicators { indicator, strength }
          retentionRecommendations {
            strategy
            estimatedEffectiveness
          }
        }
      }
    }
  }
`;
```

---

## ⚡ **Performance & Scalability**

### Optimization Strategies

#### 1. **Query Optimization**
- Field-level caching for expensive calculations
- Batch data loading to minimize database round-trips
- Intelligent query planning with cost-based optimization

#### 2. **Caching Strategy**
```typescript
// Multi-tier caching approach
const cacheStrategy = {
  healthScores: '24 hours',        // Daily recalculation
  recommendations: '4 hours',      // More frequent updates
  riskAssessment: '12 hours',      // Twice daily refresh
  customerData: '1 hour'           // Real-time business data
};
```

#### 3. **Horizontal Scaling**
- Database read replicas for heavy analytical queries
- Redis cluster for distributed caching
- Background job processing for expensive calculations
- GraphQL federation for microservice architecture

### Monitoring & Observability

#### Performance Metrics
- Query execution time tracking
- Database query optimization monitoring
- Memory usage and garbage collection analysis
- Error rate and success rate tracking

#### Business Metrics
- Health score distribution analysis
- Risk prediction accuracy monitoring
- Recommendation effectiveness tracking
- User adoption and feature utilization

---

## 🔐 **Security & Compliance**

### Authentication & Authorization
```typescript
// Role-based access control
const permissions = {
  'customers:read': ['SALES', 'CUSTOMER_SUCCESS', 'FINANCE'],
  'customers:health': ['SALES_MANAGER', 'CUSTOMER_SUCCESS', 'FINANCE'],
  'customers:risk': ['FINANCE', 'CREDIT_TEAM', 'EXECUTIVE'],
  'customers:recommendations': ['SALES', 'CUSTOMER_SUCCESS']
};
```

### Data Privacy
- GDPR compliance for customer data handling
- PII data masking in non-production environments
- Audit logging for all customer data access
- Encryption at rest and in transit

---

## 🚀 **Deployment & Integration**

### Development Setup
```bash
# Install dependencies
npm install graphql apollo-server-express pg

# Configure environment
cp .env.example .env
# Update DATABASE_URL and other configurations

# Start development server
npm run dev:graphql
```

### Production Deployment
```yaml
# Docker configuration
services:
  graphql-api:
    build: ./apps/api
    environment:
      - DATABASE_URL=postgresql://user:pass@db:5432/apent
      - REDIS_URL=redis://redis:6379
      - HEALTH_CALC_VERSION=2.1.0
    depends_on:
      - postgres
      - redis
```

### Integration Points
- **CRM Integration**: Sync with customer relationship data
- **ERP Integration**: Real-time order and invoice updates
- **Business Intelligence**: Export to data warehouses
- **Notification Systems**: Alert triggers for risk events

---

## 📋 **API Documentation**

### GraphQL Introspection
The API supports full GraphQL introspection for development tools and documentation generation.

### Query Complexity Analysis
Automatic query complexity scoring prevents expensive operations:
```typescript
const maxComplexity = 1000;  // Configurable threshold
const complexityAnalyzer = createComplexityLimitRule(maxComplexity);
```

### Rate Limiting
```typescript
const rateLimits = {
  customerHealth: { max: 100, window: '15m' },
  customerHealthBatch: { max: 10, window: '5m' },
  customerSegmentation: { max: 5, window: '5m' }
};
```

---

## 🎉 **Conclusion**

This GraphQL implementation provides enterprise-grade customer health analysis with:

✅ **Comprehensive Health Scoring** - Multi-dimensional customer evaluation
✅ **Predictive Analytics** - ML-powered risk and churn prediction  
✅ **Actionable Recommendations** - Automated business intelligence
✅ **Performance Optimized** - Scalable architecture with caching
✅ **Type-Safe Implementation** - Full TypeScript integration
✅ **Production Ready** - Security, monitoring, and deployment configured

The system enables data-driven customer relationship management, proactive risk mitigation, and strategic business growth through advanced analytics and personalized recommendations.

---

*For technical support or feature requests, contact the APEnt development team.*
