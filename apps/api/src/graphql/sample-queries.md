# GraphQL Sample Queries for Customer Health Analysis

## Overview
This document provides comprehensive sample GraphQL queries for analyzing customer health, including order history, payment timeliness, and incentive eligibility. These queries demonstrate the full capabilities of the APEnt customer health GraphQL API.

---

## 🎯 **1. COMPREHENSIVE CUSTOMER HEALTH ANALYSIS**

### Basic Customer Health Query
```graphql
query GetCustomerHealth($customerId: UUID!) {
  customerHealth(
    customerId: $customerId
    includeRecommendations: true
    includePredictions: true
  ) {
    # Customer basic information
    customer {
      id
      customerCode
      name
      legalName
      customerType
      industry
      status
      customerSince
      lastOrderDate
      totalOrdersCount
      totalOrderValue
      
      primaryContact {
        name
        email
        phone
      }
      
      assignedSalesRep {
        id
        name
        email
      }
    }
    
    # Health scoring with detailed breakdown
    healthScore {
      overall
      healthCategory
      paymentBehavior
      orderFrequency
      orderValue
      productDiversity
      engagement
      growthTrend
      
      scoreBreakdown {
        component
        score
        weight
        contributionPoints
        benchmarkPercentile
        trendDirection
      }
      
      previousScore
      scoreChange
      scoreTrend
    }
    
    # Order history analysis
    orderHistory {
      summary {
        last30Days {
          orderCount
          totalValue
          averageValue
          growthRate
        }
        last90Days {
          orderCount
          totalValue
          averageValue
          growthRate
        }
        last365Days {
          orderCount
          totalValue
          averageValue
          growthRate
        }
        lifetimeTotalOrders
        lifetimeTotalValue
        averageOrderValue
        largestOrder
        orderFrequency
        daysSinceLastOrder
      }
      
      recentOrders(limit: 5) {
        id
        orderNumber
        orderDate
        totalAmount
        status
        itemCount
        isLargeOrder
        isRushOrder
        profitMargin
      }
      
      patterns {
        preferredDayOfWeek
        preferredTimeOfMonth
        averageDaysBetweenOrders
        orderValueTrend
        orderValueVolatility
        repeatPurchaseRate
        bulkOrderTendency
        urgencyPattern
      }
      
      productAnalysis {
        totalProductsOrdered
        uniqueCategoriesPurchased
        categoryDiversityIndex
        newProductAdoptionRate
        brandLoyaltyScore
        priceSenesitivityIndex
        
        topProducts(limit: 3) {
          productId
          productName
          orderCount
          totalValue
          lastOrderDate
        }
        
        topCategories(limit: 3) {
          categoryName
          orderCount
          totalValue
          penetrationRate
        }
      }
    }
    
    # Payment analysis
    paymentAnalysis {
      paymentTimeliness {
        averagePaymentDelay
        medianPaymentDelay
        onTimePaymentRate
        earlyPaymentRate
        latePaymentRate
        paymentBehaviorTrend
        improvementScore
        
        last30Days {
          totalInvoices
          paidInvoices
          pendingInvoices
          overdueInvoices
          averageDelayDays
          paymentScore
        }
        
        last90Days {
          totalInvoices
          paidInvoices
          pendingInvoices
          overdueInvoices
          averageDelayDays
          paymentScore
        }
        
        last365Days {
          totalInvoices
          paidInvoices
          pendingInvoices
          overdueInvoices
          averageDelayDays
          paymentScore
        }
      }
      
      paymentMethods {
        method
        usageCount
        totalAmount
        averageAmount
        preferenceRank
      }
      
      paymentPatterns {
        preferredPaymentDay
        paymentCyclePattern
        partialPaymentTendency
        disputeRate
        preferredPaymentMethod
        paymentMethodDiversity
      }
      
      paymentRiskIndicators {
        paymentRiskScore
        creditRiskScore
        
        riskFactors {
          factor
          severity
          description
          contributionScore
          detectedAt
        }
        
        warningSignals {
          signal
          severity
          description
          firstDetected
          frequency
        }
        
        collectionsHistory {
          totalCollectionsCases
          activeCollectionsCases
          averageCollectionTime
          collectionSuccessRate
          lastCollectionDate
        }
      }
      
      creditAnalysis {
        creditScore
        creditLimit
        creditUtilization
        
        creditHistory {
          accountAge
          totalCreditExtended
          totalCreditRepaid
          defaultCount
          restructuredPaymentCount
        }
        
        creditRecommendations {
          type
          description
          suggestedAction
          impact
        }
      }
    }
    
    # Incentive eligibility
    incentiveEligibility {
      overallEligibility
      
      availableSchemes {
        scheme {
          id
          name
          description
          schemeType
          status
          validFrom
          validTo
        }
        
        eligibilityStatus
        eligibilityReasons
        
        qualificationProgress {
          criterion
          currentValue
          requiredValue
          progressPercentage
          onTrack
        }
        
        potentialEarnings {
          minimumEarning
          expectedEarning
          maximumEarning
          earningPeriod
          assumptions
        }
        
        actionsNeeded {
          description
          assignedTo
          dueDate
          status
          estimatedHours
        }
      }
      
      referralOpportunities {
        canMakeReferrals
        activeReferralCode
        totalReferralsMade
        successfulReferrals
        referralConversionRate
        totalReferralEarnings
        pendingReferralEarnings
        
        potentialReferralTargets {
          industry
          companySize
          estimatedValue
          conversionProbability
          referralIncentive
        }
      }
      
      incentiveHistory {
        totalEarned
        totalPaid
        pendingAmount
        
        schemeParticipation {
          scheme {
            id
            name
            schemeType
          }
          participationStart
          participationEnd
          totalEarned
          qualificationRate
        }
        
        recentPayouts(limit: 3) {
          id
          payoutNumber
          scheme {
            name
          }
          amount
          payoutDate
          status
        }
      }
      
      projectedIncentives {
        scheme {
          id
          name
        }
        projectedAmount
        confidence
        projectionPeriod
        assumptionBasis
      }
    }
    
    # Risk assessment
    riskAssessment {
      overallRiskScore
      riskCategory
      
      churnRisk {
        churnProbability
        churnRiskScore
        timeToLikelyChurn
        
        churnIndicators {
          indicator
          strength
          description
          timeSinceDetected
        }
        
        retentionRecommendations {
          strategy
          description
          estimatedEffectiveness
          implementationCost
          timeline
        }
      }
      
      paymentRisk {
        riskScore
        riskTrend
        
        riskFactors {
          factor
          impact
          description
          recommendation
        }
        
        mitigationActions
      }
      
      creditRisk {
        creditRiskScore
        defaultProbability
        exposureAmount
        
        riskMitigants {
          type
          description
          effectivenessScore
        }
      }
      
      riskFactors {
        factor
        severity
        description
        contributionScore
        detectedAt
      }
      
      mitigationStrategies {
        strategy
        description
        priority
        estimatedImpact
        resources
      }
      
      monitoringAlerts {
        alertType
        severity
        message
        triggeredAt
        acknowledged
        actionRequired
      }
    }
    
    # Recommendations
    recommendations {
      type
      priority
      title
      description
      expectedImpact
      implementationEffort
      category
      
      actionItems {
        description
        assignedTo
        dueDate
        status
        estimatedHours
      }
    }
    
    # Metadata
    calculatedAt
    calculationVersion
    dataFreshness {
      ordersLastUpdated
      paymentsLastUpdated
      customerDataLastUpdated
      healthScoreLastCalculated
    }
  }
}
```

### Query Variables:
```json
{
  "customerId": "550e8400-e29b-41d4-a716-446655440000"
}
```

---

## 🔍 **2. PAYMENT-FOCUSED ANALYSIS**

### Deep Payment Behavior Analysis
```graphql
query AnalyzePaymentBehavior($customerId: UUID!, $dateRange: DateRange) {
  customerHealth(customerId: $customerId, dateRange: $dateRange) {
    customer {
      id
      customerCode
      name
      paymentTerms
      creditLimit
    }
    
    paymentAnalysis {
      paymentTimeliness {
        averagePaymentDelay
        medianPaymentDelay
        onTimePaymentRate
        earlyPaymentRate
        latePaymentRate
        paymentBehaviorTrend
        improvementScore
        
        last30Days {
          totalInvoices
          paidInvoices
          pendingInvoices
          overdueInvoices
          averageDelayDays
          worstDelayDays
          paymentScore
        }
        
        last90Days {
          totalInvoices
          paidInvoices
          pendingInvoices
          overdueInvoices
          averageDelayDays
          worstDelayDays
          paymentScore
        }
      }
      
      paymentRiskIndicators {
        paymentRiskScore
        creditRiskScore
        
        riskFactors {
          factor
          severity
          description
          contributionScore
          detectedAt
        }
        
        warningSignals {
          signal
          severity
          description
          firstDetected
          lastOccurrence
          frequency
        }
        
        collectionsHistory {
          totalCollectionsCases
          activeCollectionsCases
          averageCollectionTime
          collectionSuccessRate
        }
      }
      
      creditAnalysis {
        creditScore
        creditLimit
        creditUtilization
        
        creditHistory {
          accountAge
          totalCreditExtended
          totalCreditRepaid
          defaultCount
          restructuredPaymentCount
        }
        
        creditRecommendations {
          type
          description
          suggestedAction
          impact
        }
      }
    }
    
    riskAssessment {
      paymentRisk {
        riskScore
        riskTrend
        mitigationActions
        
        riskFactors {
          factor
          impact
          description
          recommendation
        }
      }
    }
    
    recommendations(type: PAYMENT_IMPROVEMENT) {
      priority
      title
      description
      expectedImpact
      implementationEffort
      
      actionItems {
        description
        estimatedHours
      }
    }
  }
}
```

---

## 📊 **3. ORDER HISTORY AND PATTERNS**

### Comprehensive Order Analysis
```graphql
query AnalyzeOrderHistory($customerId: UUID!) {
  customerHealth(customerId: $customerId) {
    customer {
      id
      customerCode
      name
      totalOrdersCount
      totalOrderValue
    }
    
    orderHistory {
      summary {
        last30Days {
          orderCount
          totalValue
          averageValue
          growthRate
        }
        last90Days {
          orderCount
          totalValue
          averageValue
          growthRate
        }
        last365Days {
          orderCount
          totalValue
          averageValue
          growthRate
        }
        lifetimeTotalOrders
        lifetimeTotalValue
        averageOrderValue
        largestOrder
        orderFrequency
        daysSinceLastOrder
        longestGapBetweenOrders
      }
      
      recentOrders(limit: 10) {
        id
        orderNumber
        orderDate
        totalAmount
        status
        itemCount
        uniqueProductCount
        isLargeOrder
        isRushOrder
        profitMargin
      }
      
      patterns {
        preferredDayOfWeek
        preferredTimeOfMonth
        averageDaysBetweenOrders
        orderValueTrend
        orderValueVolatility
        repeatPurchaseRate
        bulkOrderTendency
        urgencyPattern
      }
      
      productAnalysis {
        totalProductsOrdered
        uniqueCategoriesPurchased
        categoryDiversityIndex
        newProductAdoptionRate
        brandLoyaltyScore
        priceSenesitivityIndex
        
        topProducts(limit: 5) {
          productId
          productName
          orderCount
          totalQuantity
          totalValue
          lastOrderDate
        }
        
        topCategories(limit: 5) {
          categoryName
          orderCount
          totalValue
          productCount
          penetrationRate
        }
      }
      
      seasonalTrends {
        month
        year
        orderCount
        totalValue
        averageValue
        seasonalIndex
      }
    }
    
    healthScore {
      orderFrequency
      orderValue
      productDiversity
      growthTrend
    }
    
    recommendations(type: ORDER_GROWTH) {
      priority
      title
      description
      expectedImpact
      
      actionItems {
        description
        assignedTo
        estimatedHours
      }
    }
  }
}
```

---

## 💰 **4. INCENTIVE ELIGIBILITY ANALYSIS**

### Complete Incentive Assessment
```graphql
query AnalyzeIncentiveEligibility($customerId: UUID!) {
  customerHealth(customerId: $customerId) {
    customer {
      id
      customerCode
      name
      customerType
      industry
      totalOrderValue
    }
    
    incentiveEligibility {
      overallEligibility
      
      availableSchemes {
        scheme {
          id
          name
          description
          schemeType
          status
          validFrom
          validTo
        }
        
        eligibilityStatus
        eligibilityReasons
        
        qualificationProgress {
          criterion
          currentValue
          requiredValue
          progressPercentage
          onTrack
        }
        
        potentialEarnings {
          minimumEarning
          expectedEarning
          maximumEarning
          earningPeriod
          assumptions
        }
        
        actionsNeeded {
          description
          assignedTo
          dueDate
          status
          estimatedHours
        }
      }
      
      referralOpportunities {
        canMakeReferrals
        activeReferralCode
        totalReferralsMade
        successfulReferrals
        referralConversionRate
        totalReferralEarnings
        pendingReferralEarnings
        
        potentialReferralTargets {
          industry
          companySize
          estimatedValue
          conversionProbability
          referralIncentive
        }
      }
      
      incentiveHistory {
        totalEarned
        totalPaid
        pendingAmount
        
        schemeParticipation {
          scheme {
            id
            name
            schemeType
            status
          }
          participationStart
          participationEnd
          totalEarned
          qualificationRate
        }
        
        recentPayouts {
          id
          payoutNumber
          scheme {
            id
            name
          }
          amount
          payoutDate
          status
        }
      }
      
      projectedIncentives {
        scheme {
          id
          name
          schemeType
        }
        projectedAmount
        confidence
        projectionPeriod
        assumptionBasis
      }
    }
    
    recommendations(type: INCENTIVE_OPTIMIZATION) {
      priority
      title
      description
      expectedImpact
      implementationEffort
      category
      
      actionItems {
        description
        assignedTo
        dueDate
        estimatedHours
      }
    }
  }
}
```

---

## 🎛️ **5. BATCH CUSTOMER ANALYSIS**

### Multi-Customer Health Dashboard
```graphql
query CustomerHealthDashboard($customerIds: [UUID!]!, $filters: CustomerHealthFilters) {
  customerHealthBatch(customerIds: $customerIds, filters: $filters, limit: 50) {
    customer {
      id
      customerCode
      name
      customerType
      industry
      totalOrderValue
      lastOrderDate
    }
    
    healthScore {
      overall
      healthCategory
      scoreTrend
      scoreChange
    }
    
    orderHistory {
      summary {
        last90Days {
          orderCount
          totalValue
          growthRate
        }
        daysSinceLastOrder
        orderFrequency
      }
    }
    
    paymentAnalysis {
      paymentTimeliness {
        averagePaymentDelay
        onTimePaymentRate
        paymentBehaviorTrend
      }
      
      paymentRiskIndicators {
        paymentRiskScore
      }
    }
    
    riskAssessment {
      overallRiskScore
      riskCategory
      
      churnRisk {
        churnProbability
        churnRiskScore
      }
    }
    
    incentiveEligibility {
      overallEligibility
      
      referralOpportunities {
        canMakeReferrals
        totalReferralEarnings
        successfulReferrals
      }
    }
    
    recommendations {
      type
      priority
      title
      category
    }
  }
}
```

### Query Variables:
```json
{
  "customerIds": [
    "550e8400-e29b-41d4-a716-446655440000",
    "550e8400-e29b-41d4-a716-446655440001", 
    "550e8400-e29b-41d4-a716-446655440002"
  ],
  "filters": {
    "healthCategories": ["FAIR", "POOR", "AT_RISK"],
    "minHealthScore": 0,
    "maxHealthScore": 70,
    "paymentDelayThreshold": 30,
    "hasOrdersInPeriod": {
      "from": "2024-06-01",
      "to": "2024-08-08"
    }
  }
}
```

---

## 📈 **6. CUSTOMER HEALTH TRENDS**

### Historical Health Analysis
```graphql
query CustomerHealthTrends($customerId: UUID!, $period: Period!, $months: Int!) {
  customerHealthTrends(
    customerId: $customerId
    period: $period
    months: $months
  ) {
    date
    healthScore
    healthCategory
    orderCount
    totalValue
    paymentDelay
  }
  
  customerHealth(customerId: $customerId) {
    customer {
      id
      customerCode
      name
    }
    
    healthScore {
      overall
      healthCategory
      previousScore
      scoreChange
      scoreTrend
      
      scoreBreakdown {
        component
        score
        trendDirection
      }
    }
    
    orderHistory {
      seasonalTrends {
        month
        year
        orderCount
        totalValue
        seasonalIndex
      }
    }
    
    paymentAnalysis {
      paymentTimeliness {
        paymentBehaviorTrend
        improvementScore
      }
    }
    
    riskAssessment {
      churnRisk {
        churnProbability
        timeToLikelyChurn
      }
    }
  }
}
```

---

## 🎯 **7. CUSTOMER SEGMENTATION**

### Risk-Based Customer Segmentation
```graphql
query CustomerSegmentation($healthCategory: HealthCategory, $riskThreshold: Int!, $limit: Int!) {
  customerSegmentation(
    healthCategory: $healthCategory
    riskThreshold: $riskThreshold
    limit: $limit
    orderBy: HEALTH_SCORE_DESC
  ) {
    totalCustomers
    
    customers {
      id
      customerCode
      name
      customerType
      industry
      status
      totalOrderValue
      lastOrderDate
    }
    
    segmentStatistics {
      averageHealthScore
      averageOrderValue
      averagePaymentDelay
      
      churnRiskDistribution {
        category
        count
        percentage
      }
    }
  }
}
```

---

## 🚨 **8. HIGH-RISK CUSTOMER IDENTIFICATION**

### Critical Risk Alert Query
```graphql
query IdentifyHighRiskCustomers {
  customerSegmentation(
    riskThreshold: 80
    limit: 20
    orderBy: HEALTH_SCORE_ASC
  ) {
    customers {
      id
      customerCode
      name
      industry
      totalOrderValue
      lastOrderDate
    }
  }
}

# Get detailed risk analysis for flagged customers
query DetailedRiskAnalysis($customerId: UUID!) {
  customerHealth(customerId: $customerId) {
    customer {
      id
      customerCode
      name
      totalOrderValue
    }
    
    riskAssessment {
      overallRiskScore
      riskCategory
      
      churnRisk {
        churnProbability
        churnRiskScore
        timeToLikelyChurn
        
        churnIndicators {
          indicator
          strength
          description
          timeSinceDetected
        }
        
        retentionRecommendations {
          strategy
          description
          estimatedEffectiveness
          implementationCost
        }
      }
      
      paymentRisk {
        riskScore
        
        riskFactors {
          factor
          impact
          description
          recommendation
        }
      }
      
      riskFactors {
        factor
        severity
        description
        contributionScore
      }
      
      mitigationStrategies {
        strategy
        description
        priority
        estimatedImpact
        resources
      }
      
      monitoringAlerts {
        alertType
        severity
        message
        triggeredAt
        actionRequired
      }
    }
    
    recommendations {
      type
      priority
      title
      description
      expectedImpact
      implementationEffort
      category
      
      actionItems {
        description
        assignedTo
        dueDate
        status
      }
    }
  }
}
```

---

## 💡 **9. PERFORMANCE OPTIMIZATION QUERIES**

### Lightweight Health Summary
```graphql
query CustomerHealthSummary($customerId: UUID!) {
  customerHealth(customerId: $customerId, includeRecommendations: false) {
    customer {
      id
      customerCode
      name
      status
    }
    
    healthScore {
      overall
      healthCategory
      scoreTrend
    }
    
    orderHistory {
      summary {
        last90Days {
          orderCount
          totalValue
        }
        daysSinceLastOrder
      }
    }
    
    paymentAnalysis {
      paymentTimeliness {
        averagePaymentDelay
        onTimePaymentRate
      }
    }
    
    riskAssessment {
      overallRiskScore
      riskCategory
    }
    
    calculatedAt
  }
}
```

### Paginated Customer List with Health Scores
```graphql
query CustomerHealthList(
  $limit: Int!,
  $filters: CustomerHealthFilters,
  $orderBy: CustomerOrderBy!
) {
  customerHealthBatch(
    customerIds: [], # Empty array gets all customers
    limit: $limit,
    filters: $filters
  ) {
    customer {
      id
      customerCode
      name
      industry
      totalOrderValue
      lastOrderDate
    }
    
    healthScore {
      overall
      healthCategory
    }
    
    riskAssessment {
      overallRiskScore
      riskCategory
    }
    
    calculatedAt
  }
}
```

---

## 🎮 **Query Usage Examples**

### Example 1: Sales Team Dashboard
```javascript
// Get health summary for all customers assigned to a sales rep
const SALES_DASHBOARD_QUERY = gql`
  query SalesDashboard($repId: UUID!) {
    customerHealthBatch(
      filters: {
        assignedSalesRepId: $repId
        healthCategories: [FAIR, POOR, AT_RISK]
      }
      limit: 100
    ) {
      customer {
        id
        customerCode
        name
        totalOrderValue
        lastOrderDate
      }
      healthScore {
        overall
        healthCategory
        scoreTrend
      }
      riskAssessment {
        churnRisk {
          churnProbability
        }
      }
      recommendations {
        type
        priority
        title
      }
    }
  }
`;
```

### Example 2: Finance Team Payment Analysis
```javascript
// Identify customers with payment issues
const PAYMENT_RISK_QUERY = gql`
  query PaymentRiskAnalysis {
    customerHealthBatch(
      filters: {
        paymentDelayThreshold: 30
      }
      limit: 50
    ) {
      customer {
        id
        customerCode
        name
        creditLimit
      }
      paymentAnalysis {
        paymentTimeliness {
          averagePaymentDelay
          latePaymentRate
        }
        paymentRiskIndicators {
          paymentRiskScore
          creditRiskScore
        }
      }
      recommendations(type: PAYMENT_IMPROVEMENT) {
        priority
        title
        description
      }
    }
  }
`;
```

### Example 3: Customer Success Retention Focus
```javascript
// Identify customers at risk of churning
const CHURN_PREVENTION_QUERY = gql`
  query ChurnPreventionAnalysis {
    customerSegmentation(
      riskThreshold: 70
      limit: 30
    ) {
      customers {
        id
        customerCode
        name
        totalOrderValue
      }
    }
  }
  
  # Follow-up detailed analysis for each at-risk customer
  query ChurnRiskDetail($customerId: UUID!) {
    customerHealth(customerId: $customerId) {
      riskAssessment {
        churnRisk {
          churnProbability
          timeToLikelyChurn
          churnIndicators {
            indicator
            strength
            description
          }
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

## 🎯 **Best Practices**

### 1. **Query Optimization**
- Use field selection to fetch only needed data
- Leverage batch queries for multiple customers
- Apply appropriate filters to reduce data volume
- Use lightweight summary queries for dashboards

### 2. **Error Handling**
```javascript
try {
  const { data, errors } = await client.query({
    query: CUSTOMER_HEALTH_QUERY,
    variables: { customerId: "customer-uuid" },
    errorPolicy: 'partial' // Return partial data on non-critical errors
  });
  
  if (errors) {
    console.warn('Query completed with warnings:', errors);
  }
  
  // Process data...
} catch (error) {
  console.error('Query failed:', error);
  // Handle error appropriately
}
```

### 3. **Caching Strategy**
```javascript
// Use appropriate cache policies
const { data } = await client.query({
  query: CUSTOMER_HEALTH_QUERY,
  variables: { customerId },
  fetchPolicy: 'cache-first', // Use cache for frequently accessed data
  nextFetchPolicy: 'cache-and-network' // Refresh in background
});
```

### 4. **Performance Monitoring**
- Monitor query execution times
- Track field usage to optimize schema
- Use query complexity analysis
- Implement proper pagination for large datasets

These comprehensive GraphQL queries provide full visibility into customer health across all dimensions - from order patterns and payment behavior to risk assessment and incentive eligibility, enabling data-driven customer relationship management and business intelligence.
