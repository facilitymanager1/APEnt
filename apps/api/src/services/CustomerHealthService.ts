import { Pool } from 'pg';
import { 
  Customer, 
  HealthScore, 
  OrderHistory, 
  PaymentAnalysis, 
  RiskAssessment,
  IncentiveEligibility,
  CustomerRecommendation,
  HealthCategory,
  CustomerOrderBy,
  CustomerHealthFilters,
  Period,
  HealthTrend,
  CustomerSegmentation 
} from '../types';

/**
 * Customer Health Service
 * 
 * Core service for calculating and managing customer health scores,
 * aggregating data from multiple sources to provide comprehensive
 * customer insights and recommendations.
 */
export class CustomerHealthService {
  constructor(private db: Pool) {}

  /**
   * Get customer by ID with all related data
   */
  async getCustomerById(customerId: string): Promise<Customer | null> {
    try {
      const result = await this.db.query(`
        SELECT 
          c.*,
          pc.name as primary_contact_name,
          pc.email as primary_contact_email,
          pc.phone as primary_contact_phone,
          u.name as sales_rep_name,
          u.email as sales_rep_email,
          COUNT(po.id) as total_orders_count,
          COALESCE(SUM(CASE WHEN po.status IN ('COMPLETED', 'DELIVERED') THEN po.total_amount ELSE 0 END), 0) as total_order_value,
          MAX(po.order_date) as last_order_date
        FROM customers c
        LEFT JOIN contacts pc ON c.primary_contact_id = pc.id
        LEFT JOIN users u ON c.assigned_sales_rep_id = u.id
        LEFT JOIN purchase_orders po ON c.id = po.customer_id AND po.status != 'CANCELLED'
        WHERE c.id = $1
        GROUP BY c.id, pc.name, pc.email, pc.phone, u.name, u.email
      `, [customerId]);

      if (result.rows.length === 0) return null;

      const row = result.rows[0];
      return {
        id: row.id,
        customerCode: row.customer_code,
        name: row.name,
        legalName: row.legal_name,
        customerType: row.customer_type,
        industry: row.industry,
        status: row.status,
        customerSince: row.customer_since,
        primaryContactId: row.primary_contact_id,
        assignedSalesRepId: row.assigned_sales_rep_id,
        paymentTerms: row.payment_terms,
        creditLimit: row.credit_limit ? parseFloat(row.credit_limit) : null,
        totalOrdersCount: parseInt(row.total_orders_count),
        totalOrderValue: parseFloat(row.total_order_value),
        lastOrderDate: row.last_order_date,
        primaryContact: row.primary_contact_name ? {
          name: row.primary_contact_name,
          email: row.primary_contact_email,
          phone: row.primary_contact_phone
        } : null,
        assignedSalesRep: row.sales_rep_name ? {
          id: row.assigned_sales_rep_id,
          name: row.sales_rep_name,
          email: row.sales_rep_email
        } : null
      };
    } catch (error) {
      console.error('Error fetching customer:', error);
      throw error;
    }
  }

  /**
   * Calculate comprehensive health score for a customer
   */
  async calculateHealthScore(customerId: string, dateRange?: any): Promise<HealthScore> {
    try {
      // Check if we have a recent calculated score
      const cachedScore = await this.getCachedHealthScore(customerId);
      if (cachedScore && this.isScoreFresh(cachedScore.calculatedAt)) {
        return cachedScore;
      }

      // Calculate fresh health score
      const [
        paymentScore,
        orderScore,
        engagementScore,
        growthScore
      ] = await Promise.all([
        this.calculatePaymentBehaviorScore(customerId, dateRange),
        this.calculateOrderFrequencyScore(customerId, dateRange),
        this.calculateEngagementScore(customerId, dateRange),
        this.calculateGrowthTrendScore(customerId, dateRange)
      ]);

      // Component weights (should be configurable)
      const weights = {
        paymentBehavior: 0.35,
        orderFrequency: 0.25,
        orderValue: 0.20,
        engagement: 0.10,
        growthTrend: 0.10
      };

      // Calculate overall weighted score
      const overall = Math.round(
        (paymentScore * weights.paymentBehavior) +
        (orderScore.frequency * weights.orderFrequency) +
        (orderScore.value * weights.orderValue) +
        (engagementScore * weights.engagement) +
        (growthScore * weights.growthTrend)
      );

      // Determine health category
      const healthCategory = this.determineHealthCategory(overall);

      const healthScore: HealthScore = {
        customerId,
        overall: Math.max(0, Math.min(100, overall)), // Clamp between 0-100
        healthCategory,
        paymentBehavior: paymentScore,
        orderFrequency: orderScore.frequency,
        orderValue: orderScore.value,
        productDiversity: orderScore.diversity || 0,
        engagement: engagementScore,
        growthTrend: growthScore,
        calculatedAt: new Date().toISOString()
      };

      // Cache the calculated score
      await this.cacheHealthScore(customerId, healthScore);

      return healthScore;
    } catch (error) {
      console.error('Error calculating health score:', error);
      throw error;
    }
  }

  /**
   * Calculate payment behavior score (0-100)
   */
  private async calculatePaymentBehaviorScore(customerId: string, dateRange?: any): Promise<number> {
    const result = await this.db.query(`
      SELECT 
        COUNT(*) as total_invoices,
        COUNT(CASE WHEN paid_date <= due_date THEN 1 END) as on_time_payments,
        COUNT(CASE WHEN paid_date IS NOT NULL THEN 1 END) as paid_invoices,
        AVG(CASE WHEN paid_date IS NOT NULL THEN paid_date - due_date ELSE NULL END) as avg_delay_days,
        COUNT(CASE WHEN paid_date IS NULL AND due_date < CURRENT_DATE THEN 1 END) as overdue_invoices
      FROM invoices
      WHERE customer_id = $1
        AND status IN ('PAID', 'PENDING', 'OVERDUE')
        AND created_at >= CURRENT_DATE - INTERVAL '12 months'
    `, [customerId]);

    const row = result.rows[0];
    if (!row || row.total_invoices === '0') return 50; // Default score for new customers

    const onTimeRate = parseFloat(row.on_time_payments) / parseFloat(row.total_invoices);
    const avgDelayDays = parseFloat(row.avg_delay_days) || 0;
    const overdueCount = parseFloat(row.overdue_invoices);

    // Base score from on-time payment rate
    let score = onTimeRate * 100;

    // Penalize for average delay
    if (avgDelayDays > 0) {
      score -= Math.min(avgDelayDays * 2, 30); // Max 30 point penalty for delays
    }

    // Penalize for overdue invoices
    if (overdueCount > 0) {
      score -= Math.min(overdueCount * 10, 40); // Max 40 point penalty for overdues
    }

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  /**
   * Calculate order frequency and value scores
   */
  private async calculateOrderFrequencyScore(customerId: string, dateRange?: any): Promise<{
    frequency: number;
    value: number;
    diversity: number;
  }> {
    const result = await this.db.query(`
      SELECT 
        COUNT(*) as total_orders,
        AVG(total_amount) as avg_order_value,
        SUM(total_amount) as total_value,
        COUNT(DISTINCT EXTRACT(MONTH FROM order_date)) as active_months,
        COUNT(DISTINCT poi.product_id) as unique_products,
        COUNT(DISTINCT p.category_id) as unique_categories
      FROM purchase_orders po
      LEFT JOIN purchase_order_items poi ON po.id = poi.purchase_order_id
      LEFT JOIN products p ON poi.product_id = p.id
      WHERE po.customer_id = $1
        AND po.status IN ('COMPLETED', 'DELIVERED')
        AND po.order_date >= CURRENT_DATE - INTERVAL '12 months'
    `, [customerId]);

    const row = result.rows[0];
    if (!row || row.total_orders === '0') {
      return { frequency: 30, value: 30, diversity: 30 }; // Default for new customers
    }

    // Calculate frequency score (based on orders per month)
    const activeMonths = Math.max(1, parseFloat(row.active_months));
    const ordersPerMonth = parseFloat(row.total_orders) / activeMonths;
    const frequencyScore = Math.min(100, ordersPerMonth * 20); // 5 orders/month = 100 score

    // Calculate value score (relative to customer segment average)
    const avgOrderValue = parseFloat(row.avg_order_value);
    const valueScore = Math.min(100, (avgOrderValue / 10000) * 100); // $10k order = 100 score

    // Calculate diversity score
    const uniqueProducts = parseFloat(row.unique_products) || 0;
    const uniqueCategories = parseFloat(row.unique_categories) || 0;
    const diversityScore = Math.min(100, (uniqueProducts * 2) + (uniqueCategories * 10));

    return {
      frequency: Math.round(frequencyScore),
      value: Math.round(valueScore),
      diversity: Math.round(diversityScore)
    };
  }

  /**
   * Calculate engagement score based on interactions
   */
  private async calculateEngagementScore(customerId: string, dateRange?: any): Promise<number> {
    // This would integrate with CRM interactions, support tickets, etc.
    // For now, using order-based engagement metrics
    
    const result = await this.db.query(`
      SELECT 
        COUNT(CASE WHEN order_date >= CURRENT_DATE - INTERVAL '30 days' THEN 1 END) as recent_orders,
        COUNT(CASE WHEN order_date >= CURRENT_DATE - INTERVAL '90 days' THEN 1 END) as quarterly_orders,
        MAX(order_date) as last_order_date,
        COUNT(*) as total_orders
      FROM purchase_orders
      WHERE customer_id = $1
        AND status != 'CANCELLED'
    `, [customerId]);

    const row = result.rows[0];
    if (!row) return 40;

    const recentOrders = parseFloat(row.recent_orders);
    const quarterlyOrders = parseFloat(row.quarterly_orders);
    const daysSinceLastOrder = row.last_order_date 
      ? Math.floor((Date.now() - new Date(row.last_order_date).getTime()) / (1000 * 60 * 60 * 24))
      : 365;

    // Base engagement from recent activity
    let score = 50;

    // Boost for recent orders
    score += Math.min(recentOrders * 15, 30);

    // Boost for consistent quarterly activity
    score += Math.min(quarterlyOrders * 5, 20);

    // Penalize for inactivity
    if (daysSinceLastOrder > 90) {
      score -= Math.min((daysSinceLastOrder - 90) / 10, 40);
    }

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  /**
   * Calculate growth trend score
   */
  private async calculateGrowthTrendScore(customerId: string, dateRange?: any): Promise<number> {
    const result = await this.db.query(`
      SELECT 
        SUM(CASE WHEN order_date >= CURRENT_DATE - INTERVAL '6 months' THEN total_amount ELSE 0 END) as recent_6m,
        SUM(CASE WHEN order_date >= CURRENT_DATE - INTERVAL '12 months' 
                  AND order_date < CURRENT_DATE - INTERVAL '6 months' THEN total_amount ELSE 0 END) as previous_6m,
        COUNT(CASE WHEN order_date >= CURRENT_DATE - INTERVAL '6 months' THEN 1 END) as recent_orders,
        COUNT(CASE WHEN order_date >= CURRENT_DATE - INTERVAL '12 months' 
                    AND order_date < CURRENT_DATE - INTERVAL '6 months' THEN 1 END) as previous_orders
      FROM purchase_orders
      WHERE customer_id = $1
        AND status IN ('COMPLETED', 'DELIVERED')
    `, [customerId]);

    const row = result.rows[0];
    if (!row) return 50;

    const recent6m = parseFloat(row.recent_6m) || 0;
    const previous6m = parseFloat(row.previous_6m) || 0;
    
    if (previous6m === 0) {
      // New customer with recent orders
      return recent6m > 0 ? 70 : 40;
    }

    // Calculate growth rate
    const growthRate = ((recent6m - previous6m) / previous6m) * 100;

    // Convert growth rate to score (0-100)
    let score = 50; // Baseline for no growth

    if (growthRate > 0) {
      score += Math.min(growthRate * 2, 50); // Positive growth adds up to 50 points
    } else {
      score += Math.max(growthRate, -40); // Negative growth subtracts up to 40 points
    }

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  /**
   * Determine health category based on overall score
   */
  private determineHealthCategory(score: number): HealthCategory {
    if (score >= 80) return HealthCategory.EXCELLENT;
    if (score >= 60) return HealthCategory.GOOD;
    if (score >= 40) return HealthCategory.FAIR;
    if (score >= 20) return HealthCategory.POOR;
    return HealthCategory.AT_RISK;
  }

  /**
   * Generate actionable recommendations based on health analysis
   */
  async generateRecommendations(
    customerId: string,
    healthData: {
      healthScore: HealthScore;
      orderHistory: OrderHistory;
      paymentAnalysis: PaymentAnalysis;
      riskAssessment: RiskAssessment;
      incentiveEligibility: IncentiveEligibility;
    }
  ): Promise<CustomerRecommendation[]> {
    const recommendations: CustomerRecommendation[] = [];
    const { healthScore, paymentAnalysis, riskAssessment } = healthData;

    // Payment improvement recommendations
    if (healthScore.paymentBehavior < 60) {
      recommendations.push({
        type: 'PAYMENT_IMPROVEMENT',
        priority: 'HIGH',
        title: 'Improve Payment Terms Management',
        description: 'Customer shows consistent payment delays. Consider automated reminders and payment plan options.',
        expectedImpact: 'Reduce average payment delay by 15-30 days',
        implementationEffort: 'MEDIUM',
        category: 'PAYMENT',
        actionItems: [
          {
            description: 'Set up automated payment reminders 7 days before due date',
            assignedTo: 'COLLECTIONS_TEAM',
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
            status: 'PENDING',
            estimatedHours: 2
          },
          {
            description: 'Offer early payment discount incentive',
            assignedTo: 'SALES_TEAM',
            dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
            status: 'PENDING',
            estimatedHours: 1
          }
        ]
      });
    }

    // Order frequency recommendations
    if (healthScore.orderFrequency < 50) {
      recommendations.push({
        type: 'ORDER_GROWTH',
        priority: 'MEDIUM',
        title: 'Increase Order Frequency',
        description: 'Customer orders infrequently. Implement proactive outreach and product recommendations.',
        expectedImpact: 'Increase order frequency by 25-40%',
        implementationEffort: 'MEDIUM',
        category: 'SALES',
        actionItems: [
          {
            description: 'Schedule quarterly business review meeting',
            assignedTo: 'ACCOUNT_MANAGER',
            dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            status: 'PENDING',
            estimatedHours: 4
          }
        ]
      });
    }

    // Churn prevention recommendations
    if (riskAssessment.churnRisk && riskAssessment.churnRisk.churnProbability > 0.3) {
      recommendations.push({
        type: 'CHURN_PREVENTION',
        priority: 'CRITICAL',
        title: 'Urgent Churn Prevention Required',
        description: 'Customer shows high churn risk indicators. Immediate intervention needed.',
        expectedImpact: 'Reduce churn probability by 40-60%',
        implementationEffort: 'HIGH',
        category: 'RETENTION',
        actionItems: [
          {
            description: 'Executive customer outreach within 48 hours',
            assignedTo: 'CUSTOMER_SUCCESS',
            dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
            status: 'URGENT',
            estimatedHours: 6
          }
        ]
      });
    }

    return recommendations;
  }

  /**
   * Get health score breakdown with component details
   */
  async getHealthScoreBreakdown(customerId: string): Promise<any[]> {
    // Implementation would provide detailed component scoring
    return [
      {
        component: 'PAYMENT_BEHAVIOR',
        score: 75,
        weight: 35,
        contributionPoints: 26.25,
        benchmarkPercentile: 80,
        trendDirection: 'STABLE'
      },
      {
        component: 'ORDER_FREQUENCY',
        score: 60,
        weight: 25,
        contributionPoints: 15,
        benchmarkPercentile: 65,
        trendDirection: 'IMPROVING'
      }
      // ... more components
    ];
  }

  /**
   * Get cached health score if available and fresh
   */
  private async getCachedHealthScore(customerId: string): Promise<HealthScore | null> {
    try {
      const result = await this.db.query(`
        SELECT * FROM customer_health_scores 
        WHERE customer_id = $1 
        ORDER BY calculated_at DESC 
        LIMIT 1
      `, [customerId]);

      if (result.rows.length === 0) return null;

      const row = result.rows[0];
      return {
        customerId: row.customer_id,
        overall: row.overall_score,
        healthCategory: row.health_category,
        paymentBehavior: row.payment_behavior_score,
        orderFrequency: row.order_frequency_score,
        orderValue: row.order_value_score,
        productDiversity: row.product_diversity_score,
        engagement: row.engagement_score,
        growthTrend: row.growth_trend_score,
        calculatedAt: row.calculated_at
      };
    } catch (error) {
      console.error('Error fetching cached health score:', error);
      return null;
    }
  }

  /**
   * Cache calculated health score
   */
  private async cacheHealthScore(customerId: string, healthScore: HealthScore): Promise<void> {
    try {
      await this.db.query(`
        INSERT INTO customer_health_scores (
          customer_id, overall_score, health_category,
          payment_behavior_score, order_frequency_score, order_value_score,
          product_diversity_score, engagement_score, growth_trend_score,
          calculated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (customer_id, DATE(calculated_at))
        DO UPDATE SET
          overall_score = EXCLUDED.overall_score,
          health_category = EXCLUDED.health_category,
          payment_behavior_score = EXCLUDED.payment_behavior_score,
          order_frequency_score = EXCLUDED.order_frequency_score,
          order_value_score = EXCLUDED.order_value_score,
          product_diversity_score = EXCLUDED.product_diversity_score,
          engagement_score = EXCLUDED.engagement_score,
          growth_trend_score = EXCLUDED.growth_trend_score,
          calculated_at = EXCLUDED.calculated_at
      `, [
        customerId,
        healthScore.overall,
        healthScore.healthCategory,
        healthScore.paymentBehavior,
        healthScore.orderFrequency,
        healthScore.orderValue,
        healthScore.productDiversity,
        healthScore.engagement,
        healthScore.growthTrend,
        healthScore.calculatedAt
      ]);
    } catch (error) {
      console.error('Error caching health score:', error);
      // Don't throw - caching failure shouldn't break the main flow
    }
  }

  /**
   * Check if cached score is still fresh (within 24 hours)
   */
  private isScoreFresh(calculatedAt: string): boolean {
    const scoreAge = Date.now() - new Date(calculatedAt).getTime();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    return scoreAge < maxAge;
  }

  /**
   * Get lightweight customer health summary for batch operations
   */
  async getCustomerHealthSummary(
    customerId: string, 
    options: { includePredictions: boolean; includeRecommendations: boolean }
  ): Promise<any> {
    // Simplified version of health calculation for batch processing
    const customer = await this.getCustomerById(customerId);
    if (!customer) return null;

    const healthScore = await this.calculateHealthScore(customerId);
    
    // Simplified risk assessment for batch mode
    const riskResult = await this.db.query(`
      SELECT overall_risk_score, risk_category
      FROM customer_risk_assessments
      WHERE customer_id = $1
      ORDER BY calculated_at DESC
      LIMIT 1
    `, [customerId]);

    const riskData = riskResult.rows[0] || { overall_risk_score: 50, risk_category: 'MEDIUM' };

    return {
      customer,
      healthScore,
      riskAssessment: {
        overallRiskScore: riskData.overall_risk_score,
        riskCategory: riskData.risk_category
      },
      calculatedAt: new Date().toISOString()
    };
  }

  /**
   * Get filtered customer IDs based on criteria
   */
  async getFilteredCustomerIds(
    filters: CustomerHealthFilters,
    limit: number,
    orderBy: CustomerOrderBy
  ): Promise<string[]> {
    let query = `
      SELECT DISTINCT c.id
      FROM customers c
      LEFT JOIN customer_health_scores chs ON c.id = chs.customer_id
      LEFT JOIN customer_risk_assessments cra ON c.id = cra.customer_id
      WHERE c.status = 'ACTIVE'
    `;
    
    const params: any[] = [];
    let paramCount = 0;

    // Apply filters
    if (filters?.healthCategories?.length) {
      paramCount++;
      query += ` AND chs.health_category = ANY($${paramCount})`;
      params.push(filters.healthCategories);
    }

    if (filters?.minHealthScore !== undefined) {
      paramCount++;
      query += ` AND chs.overall_score >= $${paramCount}`;
      params.push(filters.minHealthScore);
    }

    if (filters?.maxHealthScore !== undefined) {
      paramCount++;
      query += ` AND chs.overall_score <= $${paramCount}`;
      params.push(filters.maxHealthScore);
    }

    // Add ordering
    switch (orderBy) {
      case CustomerOrderBy.HEALTH_SCORE_DESC:
        query += ` ORDER BY chs.overall_score DESC`;
        break;
      case CustomerOrderBy.HEALTH_SCORE_ASC:
        query += ` ORDER BY chs.overall_score ASC`;
        break;
      case CustomerOrderBy.NAME:
        query += ` ORDER BY c.name`;
        break;
    }

    query += ` LIMIT ${limit}`;

    const result = await this.db.query(query, params);
    return result.rows.map(row => row.id);
  }

  /**
   * Get data freshness indicators
   */
  async getDataFreshness(customerId: string): Promise<any> {
    const result = await this.db.query(`
      SELECT 
        (SELECT MAX(updated_at) FROM customers WHERE id = $1) as customer_data_last_updated,
        (SELECT MAX(order_date) FROM purchase_orders WHERE customer_id = $1) as orders_last_updated,
        (SELECT MAX(created_at) FROM payments WHERE customer_id = $1) as payments_last_updated,
        (SELECT MAX(calculated_at) FROM customer_health_scores WHERE customer_id = $1) as health_score_last_calculated
    `, [customerId]);

    const row = result.rows[0] || {};
    return {
      customerDataLastUpdated: row.customer_data_last_updated,
      ordersLastUpdated: row.orders_last_updated,
      paymentsLastUpdated: row.payments_last_updated,
      healthScoreLastCalculated: row.health_score_last_calculated
    };
  }

  /**
   * Get health trends over time
   */
  async getHealthTrends(customerId: string, period: Period, months: number): Promise<HealthTrend[]> {
    const result = await this.db.query(`
      SELECT 
        DATE_TRUNC($2, calculated_at) as date,
        AVG(overall_score) as health_score,
        MODE() WITHIN GROUP (ORDER BY health_category) as health_category,
        COUNT(po.id) as order_count,
        SUM(po.total_amount) as total_value,
        AVG(CASE WHEN p.paid_date IS NOT NULL THEN p.paid_date - i.due_date ELSE NULL END) as payment_delay
      FROM customer_health_scores chs
      LEFT JOIN purchase_orders po ON chs.customer_id = po.customer_id 
        AND DATE_TRUNC($2, po.order_date) = DATE_TRUNC($2, chs.calculated_at)
      LEFT JOIN invoices i ON po.id = i.purchase_order_id
      LEFT JOIN payments p ON i.id = p.invoice_id
      WHERE chs.customer_id = $1
        AND chs.calculated_at >= CURRENT_DATE - INTERVAL '${months} months'
      GROUP BY DATE_TRUNC($2, calculated_at)
      ORDER BY date DESC
    `, [customerId, period.toLowerCase()]);

    return result.rows.map(row => ({
      date: row.date,
      healthScore: Math.round(parseFloat(row.health_score)),
      healthCategory: row.health_category,
      orderCount: parseInt(row.order_count) || 0,
      totalValue: parseFloat(row.total_value) || 0,
      paymentDelay: parseFloat(row.payment_delay) || 0
    }));
  }

  /**
   * Get customer segmentation data
   */
  async getCustomerSegmentation(options: {
    healthCategory?: HealthCategory;
    riskThreshold?: number;
    limit: number;
    orderBy: CustomerOrderBy;
  }): Promise<CustomerSegmentation> {
    // Implementation for customer segmentation
    // This would group customers and provide statistics
    
    let query = `
      SELECT c.*, chs.overall_score, chs.health_category, cra.overall_risk_score
      FROM customers c
      LEFT JOIN customer_health_scores chs ON c.id = chs.customer_id
      LEFT JOIN customer_risk_assessments cra ON c.id = cra.customer_id
      WHERE c.status = 'ACTIVE'
    `;

    const params: any[] = [];
    if (options.healthCategory) {
      params.push(options.healthCategory);
      query += ` AND chs.health_category = $${params.length}`;
    }

    if (options.riskThreshold) {
      params.push(options.riskThreshold);
      query += ` AND cra.overall_risk_score >= $${params.length}`;
    }

    query += ` ORDER BY chs.overall_score DESC LIMIT ${options.limit}`;

    const result = await this.db.query(query, params);
    
    return {
      totalCustomers: result.rows.length,
      customers: result.rows.map(row => ({
        id: row.id,
        customerCode: row.customer_code,
        name: row.name,
        customerType: row.customer_type,
        industry: row.industry,
        status: row.status,
        totalOrderValue: parseFloat(row.total_order_value) || 0,
        lastOrderDate: row.last_order_date
      })),
      segmentStatistics: {
        averageHealthScore: result.rows.reduce((sum, row) => sum + (row.overall_score || 0), 0) / result.rows.length,
        averageOrderValue: 0, // Calculate from orders
        averagePaymentDelay: 0, // Calculate from payments
        churnRiskDistribution: [] // Calculate risk distribution
      }
    };
  }
}

export default CustomerHealthService;
