import { Resolvers } from 'generated-types';
import { Context } from '../context';
import { 
  CustomerHealthService, 
  OrderAnalyticsService, 
  PaymentAnalyticsService, 
  IncentiveService, 
  RiskAssessmentService 
} from '../services';
import { 
  CustomerHealth, 
  HealthScore, 
  OrderHistory, 
  PaymentAnalysis, 
  IncentiveEligibility, 
  RiskAssessment, 
  CustomerRecommendation,
  HealthCategory,
  RiskCategory,
  CustomerOrderBy
} from '../types';

/**
 * GraphQL Resolvers for Customer Health Analysis
 * 
 * This resolver implementation demonstrates how to fetch and aggregate
 * customer health data from multiple services while maintaining performance
 * and data consistency.
 */
export const customerHealthResolvers: Resolvers = {
  Query: {
    /**
     * Main customer health query resolver
     * Aggregates data from multiple services to provide comprehensive health analysis
     */
    customerHealth: async (
      _parent,
      { customerId, dateRange, includeRecommendations = true, includePredictions = true },
      { dataSources, user }: Context
    ): Promise<CustomerHealth> => {
      try {
        // Verify user has permission to view customer data
        if (!user || !user.permissions.includes('customers:read')) {
          throw new Error('Insufficient permissions to view customer data');
        }

        // Initialize services
        const customerHealthService = new CustomerHealthService(dataSources.db);
        const orderAnalyticsService = new OrderAnalyticsService(dataSources.db);
        const paymentAnalyticsService = new PaymentAnalyticsService(dataSources.db);
        const incentiveService = new IncentiveService(dataSources.db);
        const riskAssessmentService = new RiskAssessmentService(dataSources.db);

        // Fetch customer basic info
        const customer = await customerHealthService.getCustomerById(customerId);
        if (!customer) {
          throw new Error(`Customer with ID ${customerId} not found`);
        }

        // Fetch health score (core calculation)
        const healthScore = await customerHealthService.calculateHealthScore(
          customerId, 
          dateRange
        );

        // Fetch order history and analytics
        const orderHistory = await orderAnalyticsService.getOrderAnalysis(
          customerId, 
          dateRange
        );

        // Fetch payment analysis
        const paymentAnalysis = await paymentAnalyticsService.getPaymentAnalysis(
          customerId, 
          dateRange
        );

        // Fetch incentive eligibility
        const incentiveEligibility = await incentiveService.getIncentiveEligibility(
          customerId
        );

        // Calculate risk assessment
        const riskAssessment = await riskAssessmentService.assessCustomerRisk(
          customerId,
          {
            healthScore: healthScore.overall,
            orderData: orderHistory,
            paymentData: paymentAnalysis,
            includePredictions
          }
        );

        // Generate recommendations if requested
        let recommendations: CustomerRecommendation[] = [];
        if (includeRecommendations) {
          recommendations = await customerHealthService.generateRecommendations(
            customerId,
            {
              healthScore,
              orderHistory,
              paymentAnalysis,
              riskAssessment,
              incentiveEligibility
            }
          );
        }

        // Get data freshness indicators
        const dataFreshness = await customerHealthService.getDataFreshness(customerId);

        return {
          customer,
          healthScore,
          orderHistory,
          paymentAnalysis,
          incentiveEligibility,
          riskAssessment,
          recommendations,
          calculatedAt: new Date().toISOString(),
          calculationVersion: process.env.HEALTH_CALC_VERSION || '1.0.0',
          dataFreshness
        };

      } catch (error) {
        console.error('Error fetching customer health:', error);
        throw new Error(`Failed to fetch customer health: ${error.message}`);
      }
    },

    /**
     * Batch customer health query resolver
     * Optimized for fetching multiple customers with reduced data overhead
     */
    customerHealthBatch: async (
      _parent,
      { customerIds = [], filters, limit = 50, orderBy = CustomerOrderBy.HEALTH_SCORE_DESC },
      { dataSources, user }: Context
    ): Promise<CustomerHealth[]> => {
      try {
        if (!user || !user.permissions.includes('customers:read')) {
          throw new Error('Insufficient permissions to view customer data');
        }

        const customerHealthService = new CustomerHealthService(dataSources.db);
        
        // If no specific customer IDs provided, get filtered list
        let targetCustomerIds = customerIds;
        if (targetCustomerIds.length === 0) {
          targetCustomerIds = await customerHealthService.getFilteredCustomerIds(
            filters,
            limit,
            orderBy
          );
        } else {
          // Apply limit to provided IDs
          targetCustomerIds = targetCustomerIds.slice(0, limit);
        }

        // Batch fetch customer health data
        const customerHealthBatch = await Promise.all(
          targetCustomerIds.map(async (customerId) => {
            try {
              // Use lightweight health calculation for batch operations
              return await customerHealthService.getCustomerHealthSummary(
                customerId,
                { includePredictions: false, includeRecommendations: false }
              );
            } catch (error) {
              console.error(`Error fetching health for customer ${customerId}:`, error);
              return null; // Skip failed customers rather than failing entire batch
            }
          })
        );

        // Filter out any null results from failed individual fetches
        return customerHealthBatch.filter(health => health !== null);

      } catch (error) {
        console.error('Error in batch customer health fetch:', error);
        throw new Error(`Failed to fetch batch customer health: ${error.message}`);
      }
    },

    /**
     * Customer health trends resolver
     * Provides historical health score trends over time
     */
    customerHealthTrends: async (
      _parent,
      { customerId, period, months = 12 },
      { dataSources, user }: Context
    ) => {
      try {
        if (!user || !user.permissions.includes('customers:read')) {
          throw new Error('Insufficient permissions to view customer data');
        }

        const customerHealthService = new CustomerHealthService(dataSources.db);
        
        return await customerHealthService.getHealthTrends(
          customerId,
          period,
          months
        );

      } catch (error) {
        console.error('Error fetching customer health trends:', error);
        throw new Error(`Failed to fetch health trends: ${error.message}`);
      }
    },

    /**
     * Customer segmentation resolver
     * Groups customers by health categories and risk levels
     */
    customerSegmentation: async (
      _parent,
      { healthCategory, riskThreshold, limit = 100, orderBy = CustomerOrderBy.HEALTH_SCORE_DESC },
      { dataSources, user }: Context
    ) => {
      try {
        if (!user || !user.permissions.includes('customers:read')) {
          throw new Error('Insufficient permissions to view customer data');
        }

        const customerHealthService = new CustomerHealthService(dataSources.db);
        
        return await customerHealthService.getCustomerSegmentation({
          healthCategory,
          riskThreshold,
          limit,
          orderBy
        });

      } catch (error) {
        console.error('Error in customer segmentation:', error);
        throw new Error(`Failed to segment customers: ${error.message}`);
      }
    }
  },

  /**
   * Customer field resolvers
   * Handles nested data fetching for customer-related fields
   */
  Customer: {
    primaryContact: async (customer, _args, { dataSources }: Context) => {
      if (!customer.primaryContactId) return null;
      
      try {
        return await dataSources.db.contacts.findById(customer.primaryContactId);
      } catch (error) {
        console.error('Error fetching primary contact:', error);
        return null;
      }
    },

    assignedSalesRep: async (customer, _args, { dataSources }: Context) => {
      if (!customer.assignedSalesRepId) return null;
      
      try {
        return await dataSources.db.users.findById(customer.assignedSalesRepId);
      } catch (error) {
        console.error('Error fetching assigned sales rep:', error);
        return null;
      }
    },

    totalOrdersCount: async (customer, _args, { dataSources }: Context) => {
      try {
        const result = await dataSources.db.query(`
          SELECT COUNT(*) as count 
          FROM purchase_orders 
          WHERE customer_id = $1 AND status != 'CANCELLED'
        `, [customer.id]);
        
        return parseInt(result.rows[0].count);
      } catch (error) {
        console.error('Error fetching total orders count:', error);
        return 0;
      }
    },

    totalOrderValue: async (customer, _args, { dataSources }: Context) => {
      try {
        const result = await dataSources.db.query(`
          SELECT COALESCE(SUM(total_amount), 0) as total 
          FROM purchase_orders 
          WHERE customer_id = $1 AND status IN ('COMPLETED', 'DELIVERED')
        `, [customer.id]);
        
        return parseFloat(result.rows[0].total);
      } catch (error) {
        console.error('Error fetching total order value:', error);
        return 0;
      }
    },

    lastOrderDate: async (customer, _args, { dataSources }: Context) => {
      try {
        const result = await dataSources.db.query(`
          SELECT MAX(order_date) as last_order_date 
          FROM purchase_orders 
          WHERE customer_id = $1 AND status != 'CANCELLED'
        `, [customer.id]);
        
        return result.rows[0].last_order_date;
      } catch (error) {
        console.error('Error fetching last order date:', error);
        return null;
      }
    }
  },

  /**
   * Health Score resolvers
   * Calculates detailed health score components and trends
   */
  HealthScore: {
    scoreBreakdown: async (healthScore, _args, { dataSources }: Context) => {
      try {
        const customerHealthService = new CustomerHealthService(dataSources.db);
        return await customerHealthService.getHealthScoreBreakdown(
          healthScore.customerId || healthScore.id
        );
      } catch (error) {
        console.error('Error fetching score breakdown:', error);
        return [];
      }
    },

    previousScore: async (healthScore, _args, { dataSources }: Context) => {
      try {
        const customerHealthService = new CustomerHealthService(dataSources.db);
        return await customerHealthService.getPreviousHealthScore(
          healthScore.customerId || healthScore.id
        );
      } catch (error) {
        console.error('Error fetching previous score:', error);
        return null;
      }
    },

    scoreChange: (healthScore) => {
      if (healthScore.previousScore && healthScore.overall) {
        return healthScore.overall - healthScore.previousScore;
      }
      return 0;
    },

    scoreTrend: (healthScore) => {
      const change = healthScore.scoreChange || 0;
      if (change > 5) return 'IMPROVING';
      if (change < -5) return 'DECLINING';
      return 'STABLE';
    }
  },

  /**
   * Order History resolvers
   * Provides detailed order analytics and patterns
   */
  OrderHistory: {
    recentOrders: async (orderHistory, { limit = 10 }, { dataSources }: Context) => {
      try {
        const result = await dataSources.db.query(`
          SELECT 
            id,
            order_number,
            order_date,
            total_amount,
            status,
            (SELECT COUNT(*) FROM purchase_order_items WHERE purchase_order_id = po.id) as item_count,
            (SELECT COUNT(DISTINCT product_id) FROM purchase_order_items WHERE purchase_order_id = po.id) as unique_product_count,
            CASE WHEN total_amount > 50000 THEN true ELSE false END as is_large_order,
            CASE WHEN is_rush_order = true THEN true ELSE false END as is_rush_order,
            profit_margin
          FROM purchase_orders po
          WHERE customer_id = $1 
            AND status != 'CANCELLED'
          ORDER BY order_date DESC
          LIMIT $2
        `, [orderHistory.customerId, limit]);
        
        return result.rows.map(row => ({
          id: row.id,
          orderNumber: row.order_number,
          orderDate: row.order_date,
          totalAmount: parseFloat(row.total_amount),
          status: row.status,
          itemCount: parseInt(row.item_count),
          uniqueProductCount: parseInt(row.unique_product_count),
          isLargeOrder: row.is_large_order,
          isRushOrder: row.is_rush_order,
          profitMargin: row.profit_margin ? parseFloat(row.profit_margin) : null
        }));
      } catch (error) {
        console.error('Error fetching recent orders:', error);
        return [];
      }
    },

    seasonalTrends: async (orderHistory, _args, { dataSources }: Context) => {
      try {
        const result = await dataSources.db.query(`
          SELECT 
            EXTRACT(MONTH FROM order_date) as month,
            EXTRACT(YEAR FROM order_date) as year,
            COUNT(*) as order_count,
            SUM(total_amount) as total_value,
            AVG(total_amount) as average_value
          FROM purchase_orders
          WHERE customer_id = $1 
            AND status IN ('COMPLETED', 'DELIVERED')
            AND order_date >= CURRENT_DATE - INTERVAL '24 months'
          GROUP BY EXTRACT(YEAR FROM order_date), EXTRACT(MONTH FROM order_date)
          ORDER BY year DESC, month DESC
        `, [orderHistory.customerId]);
        
        return result.rows.map(row => {
          // Calculate seasonal index (comparison to customer's average)
          const customerAvg = orderHistory.summary?.averageOrderValue || 0;
          const seasonalIndex = customerAvg > 0 
            ? (parseFloat(row.average_value) / customerAvg) * 100 
            : 100;
          
          return {
            month: parseInt(row.month),
            year: parseInt(row.year),
            orderCount: parseInt(row.order_count),
            totalValue: parseFloat(row.total_value),
            averageValue: parseFloat(row.average_value),
            seasonalIndex: parseFloat(seasonalIndex.toFixed(2))
          };
        });
      } catch (error) {
        console.error('Error fetching seasonal trends:', error);
        return [];
      }
    }
  },

  /**
   * Payment Analysis resolvers
   * Handles complex payment behavior analysis
   */
  PaymentAnalysis: {
    paymentMethods: async (paymentAnalysis, _args, { dataSources }: Context) => {
      try {
        const result = await dataSources.db.query(`
          SELECT 
            payment_method as method,
            COUNT(*) as usage_count,
            SUM(allocated_amount) as total_amount,
            AVG(allocated_amount) as average_amount,
            RANK() OVER (ORDER BY COUNT(*) DESC) as preference_rank
          FROM payments
          WHERE customer_id = $1
            AND status = 'COMPLETED'
          GROUP BY payment_method
          ORDER BY usage_count DESC
        `, [paymentAnalysis.customerId]);
        
        return result.rows.map(row => ({
          method: row.method,
          usageCount: parseInt(row.usage_count),
          totalAmount: parseFloat(row.total_amount),
          averageAmount: parseFloat(row.average_amount),
          preferenceRank: parseInt(row.preference_rank)
        }));
      } catch (error) {
        console.error('Error fetching payment methods:', error);
        return [];
      }
    }
  },

  /**
   * Risk Assessment resolvers
   * Provides detailed risk analysis and predictive indicators
   */
  RiskAssessment: {
    monitoringAlerts: async (riskAssessment, _args, { dataSources }: Context) => {
      try {
        const result = await dataSources.db.query(`
          SELECT 
            alert_type,
            severity,
            message,
            triggered_at,
            acknowledged,
            action_required
          FROM customer_risk_alerts
          WHERE customer_id = $1
            AND resolved_at IS NULL
          ORDER BY triggered_at DESC
        `, [riskAssessment.customerId]);
        
        return result.rows.map(row => ({
          alertType: row.alert_type,
          severity: row.severity,
          message: row.message,
          triggeredAt: row.triggered_at,
          acknowledged: row.acknowledged,
          actionRequired: row.action_required
        }));
      } catch (error) {
        console.error('Error fetching monitoring alerts:', error);
        return [];
      }
    }
  },

  /**
   * Incentive Eligibility resolvers
   * Handles complex incentive scheme evaluations
   */
  IncentiveEligibility: {
    availableSchemes: async (incentiveEligibility, _args, { dataSources }: Context) => {
      try {
        const incentiveService = new IncentiveService(dataSources.db);
        return await incentiveService.getAvailableSchemes(
          incentiveEligibility.customerId
        );
      } catch (error) {
        console.error('Error fetching available schemes:', error);
        return [];
      }
    }
  }
};

/**
 * Error handling middleware for GraphQL resolvers
 * Provides consistent error formatting and logging
 */
export const errorHandler = (error: any, req: any, res: any, next: any) => {
  console.error('GraphQL Resolver Error:', {
    message: error.message,
    stack: error.stack,
    operation: req.body?.operationName,
    variables: req.body?.variables,
    user: req.user?.id,
    timestamp: new Date().toISOString()
  });

  // Don't expose internal errors to clients
  if (error.message.includes('database') || error.message.includes('internal')) {
    error.message = 'An internal error occurred. Please try again later.';
  }

  next(error);
};

/**
 * Performance monitoring for resolver execution
 * Tracks query performance and identifies optimization opportunities
 */
export const performanceMonitor = {
  trackResolverPerformance: (resolverName: string, executionTime: number) => {
    console.log(`GraphQL Resolver Performance: ${resolverName} took ${executionTime}ms`);
    
    // Log slow queries for optimization
    if (executionTime > 1000) {
      console.warn(`Slow GraphQL Resolver: ${resolverName} (${executionTime}ms)`);
    }
  }
};

export default customerHealthResolvers;
