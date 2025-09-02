import { v4 as uuidv4 } from 'uuid';

// Type definitions
interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  updatedBy?: string;
}

export enum CustomerType {
  INDIVIDUAL = 'individual',
  SMALL_BUSINESS = 'small_business',
  ENTERPRISE = 'enterprise',
  NON_PROFIT = 'non_profit',
  GOVERNMENT = 'government'
}

export enum LifecycleStage {
  LEAD = 'lead',
  MARKETING_QUALIFIED_LEAD = 'marketing_qualified_lead',
  SALES_QUALIFIED_LEAD = 'sales_qualified_lead',
  OPPORTUNITY = 'opportunity',
  CUSTOMER = 'customer',
  EVANGELIST = 'evangelist'
}

export enum ChurnRisk {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export interface CustomerHealthMetrics {
  healthScore: number;
  churnRisk: ChurnRisk;
  engagementLevel: number;
  satisfactionScore?: number;
  productUsage?: number;
  supportTicketCount: number;
  lastActivityDate: Date;
  contractValue: number;
  paymentHistory: 'excellent' | 'good' | 'poor' | 'delinquent';
}

export interface LifecycleTransition extends BaseEntity {
  customerId: string;
  fromStage: LifecycleStage;
  toStage: LifecycleStage;
  reason: string;
  triggeredBy: string;
  automatedTransition: boolean;
  notes?: string;
}

export interface Customer extends BaseEntity {
  customerNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company?: string;
  title?: string;
  customerType: CustomerType;
  lifecycleStage: LifecycleStage;
  healthMetrics: CustomerHealthMetrics;
  totalRevenue: number;
  tags: string[];
  assignedTo?: string;
  preferredContactMethod: 'email' | 'phone' | 'sms' | 'mail';
  timezone?: string;
  address?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  socialProfiles?: {
    linkedin?: string;
    twitter?: string;
    facebook?: string;
  };
  customFields?: Record<string, any>;
  notes?: string;
  firstPurchaseDate?: Date;
  lastPurchaseDate?: Date;
  averageOrderValue?: number;
  purchaseFrequency?: number;
}

// Simple logger
const createServiceLogger = (service: string) => ({
  info: (message: string, meta?: any) => console.log(`[${service}] INFO:`, message, meta || ''),
  error: (message: string, meta?: any) => console.error(`[${service}] ERROR:`, message, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[${service}] WARN:`, message, meta || '')
});

const logger = createServiceLogger('crm-customer-service');

export interface CreateCustomerRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company?: string;
  title?: string;
  customerType: CustomerType;
  lifecycleStage?: LifecycleStage;
  tags?: string[];
  assignedTo?: string;
  preferredContactMethod?: 'email' | 'phone' | 'sms' | 'mail';
  timezone?: string;
  address?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  socialProfiles?: {
    linkedin?: string;
    twitter?: string;
    facebook?: string;
  };
  customFields?: Record<string, any>;
  notes?: string;
}

export interface UpdateCustomerRequest extends Partial<CreateCustomerRequest> {
  healthMetrics?: Partial<CustomerHealthMetrics>;
  totalRevenue?: number;
  firstPurchaseDate?: Date;
  lastPurchaseDate?: Date;
  averageOrderValue?: number;
  purchaseFrequency?: number;
}

export interface CustomerSearchFilters {
  customerType?: CustomerType[];
  lifecycleStage?: LifecycleStage[];
  churnRisk?: ChurnRisk[];
  assignedTo?: string;
  tags?: string[];
  createdAfter?: Date;
  createdBefore?: Date;
  minTotalRevenue?: number;
  maxTotalRevenue?: number;
  minHealthScore?: number;
  maxHealthScore?: number;
  hasRecentActivity?: boolean;
  searchTerm?: string;
}

export interface BulkCustomerOperation {
  customerIds: string[];
  operation: 'update_tags' | 'update_stage' | 'update_assignment' | 'update_type';
  data: {
    tags?: string[];
    stage?: LifecycleStage;
    assignedTo?: string;
    customerType?: CustomerType;
  };
}

export class CustomerProfileService {
  private static instance: CustomerProfileService;
  private customers: Map<string, Customer> = new Map();
  private lifecycleTransitions: Map<string, LifecycleTransition[]> = new Map();

  public static getInstance(): CustomerProfileService {
    if (!CustomerProfileService.instance) {
      CustomerProfileService.instance = new CustomerProfileService();
    }
    return CustomerProfileService.instance;
  }

  private constructor() {
    logger.info('Customer Profile Service initialized');
  }

  /**
   * Create a new customer profile
   */
  async createCustomer(request: CreateCustomerRequest): Promise<Customer> {
    try {
      const customerId = uuidv4();
      const customerNumber = this.generateCustomerNumber();
      
      const now = new Date();
      const customer: Customer = {
        id: customerId,
        customerNumber,
        firstName: request.firstName,
        lastName: request.lastName,
        email: request.email,
        phone: request.phone,
        company: request.company,
        title: request.title,
        customerType: request.customerType,
        lifecycleStage: request.lifecycleStage || LifecycleStage.CUSTOMER,
        healthMetrics: this.initializeHealthMetrics(),
        totalRevenue: 0,
        tags: request.tags || [],
        assignedTo: request.assignedTo,
        preferredContactMethod: request.preferredContactMethod || 'email',
        timezone: request.timezone,
        address: request.address,
        socialProfiles: request.socialProfiles,
        customFields: request.customFields,
        notes: request.notes,
        createdAt: now,
        updatedAt: now
      };

      this.customers.set(customerId, customer);

      logger.info('Customer created successfully', {
        customerId,
        customerNumber,
        email: customer.email,
        customerType: customer.customerType
      });

      return customer;
    } catch (error) {
      logger.error('Failed to create customer', { error, request });
      throw error;
    }
  }

  /**
   * Update customer profile
   */
  async updateCustomer(customerId: string, request: UpdateCustomerRequest): Promise<Customer> {
    try {
      const customer = this.customers.get(customerId);
      if (!customer) {
        throw new Error(`Customer not found: ${customerId}`);
      }

      const oldStage = customer.lifecycleStage;

      // Update customer properties
      Object.assign(customer, {
        ...request,
        updatedAt: new Date()
      });

      // Handle health metrics update
      if (request.healthMetrics) {
        customer.healthMetrics = {
          ...customer.healthMetrics,
          ...request.healthMetrics
        };
      }

      // Track lifecycle stage transitions
      if (request.lifecycleStage && request.lifecycleStage !== oldStage) {
        await this.recordLifecycleTransition(
          customerId,
          oldStage,
          request.lifecycleStage,
          'Manual update',
          'system',
          false
        );
      }

      // Recalculate health score if relevant metrics changed
      if (request.healthMetrics || request.totalRevenue || request.lastPurchaseDate) {
        customer.healthMetrics.healthScore = this.calculateHealthScore(customer);
        customer.healthMetrics.churnRisk = this.calculateChurnRisk(customer);
      }

      this.customers.set(customerId, customer);

      logger.info('Customer updated successfully', {
        customerId,
        customerNumber: customer.customerNumber,
        updatedFields: Object.keys(request)
      });

      return customer;
    } catch (error) {
      logger.error('Failed to update customer', { error, customerId, request });
      throw error;
    }
  }

  /**
   * Get customer by ID
   */
  async getCustomerById(customerId: string): Promise<Customer | null> {
    return this.customers.get(customerId) || null;
  }

  /**
   * Search customers with filters
   */
  async searchCustomers(filters: CustomerSearchFilters, page = 1, limit = 20): Promise<{
    customers: Customer[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    try {
      let filteredCustomers = Array.from(this.customers.values());

      // Apply filters
      if (filters.customerType?.length) {
        filteredCustomers = filteredCustomers.filter(customer => 
          filters.customerType!.includes(customer.customerType)
        );
      }

      if (filters.lifecycleStage?.length) {
        filteredCustomers = filteredCustomers.filter(customer => 
          filters.lifecycleStage!.includes(customer.lifecycleStage)
        );
      }

      if (filters.churnRisk?.length) {
        filteredCustomers = filteredCustomers.filter(customer => 
          filters.churnRisk!.includes(customer.healthMetrics.churnRisk)
        );
      }

      if (filters.assignedTo) {
        filteredCustomers = filteredCustomers.filter(customer => 
          customer.assignedTo === filters.assignedTo
        );
      }

      if (filters.tags?.length) {
        filteredCustomers = filteredCustomers.filter(customer => 
          filters.tags!.some(tag => customer.tags.includes(tag))
        );
      }

      if (filters.createdAfter) {
        filteredCustomers = filteredCustomers.filter(customer => 
          customer.createdAt >= filters.createdAfter!
        );
      }

      if (filters.createdBefore) {
        filteredCustomers = filteredCustomers.filter(customer => 
          customer.createdAt <= filters.createdBefore!
        );
      }

      if (filters.minTotalRevenue !== undefined) {
        filteredCustomers = filteredCustomers.filter(customer => 
          customer.totalRevenue >= filters.minTotalRevenue!
        );
      }

      if (filters.maxTotalRevenue !== undefined) {
        filteredCustomers = filteredCustomers.filter(customer => 
          customer.totalRevenue <= filters.maxTotalRevenue!
        );
      }

      if (filters.minHealthScore !== undefined) {
        filteredCustomers = filteredCustomers.filter(customer => 
          customer.healthMetrics.healthScore >= filters.minHealthScore!
        );
      }

      if (filters.maxHealthScore !== undefined) {
        filteredCustomers = filteredCustomers.filter(customer => 
          customer.healthMetrics.healthScore <= filters.maxHealthScore!
        );
      }

      if (filters.hasRecentActivity !== undefined) {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        if (filters.hasRecentActivity) {
          filteredCustomers = filteredCustomers.filter(customer => 
            customer.healthMetrics.lastActivityDate >= thirtyDaysAgo
          );
        } else {
          filteredCustomers = filteredCustomers.filter(customer => 
            customer.healthMetrics.lastActivityDate < thirtyDaysAgo
          );
        }
      }

      if (filters.searchTerm) {
        const searchTerm = filters.searchTerm.toLowerCase();
        filteredCustomers = filteredCustomers.filter(customer =>
          customer.firstName.toLowerCase().includes(searchTerm) ||
          customer.lastName.toLowerCase().includes(searchTerm) ||
          customer.email.toLowerCase().includes(searchTerm) ||
          customer.phone.includes(searchTerm) ||
          (customer.company && customer.company.toLowerCase().includes(searchTerm)) ||
          customer.customerNumber.toLowerCase().includes(searchTerm)
        );
      }

      // Sort by health score (highest first)
      filteredCustomers.sort((a, b) => b.healthMetrics.healthScore - a.healthMetrics.healthScore);

      // Apply pagination
      const total = filteredCustomers.length;
      const totalPages = Math.ceil(total / limit);
      const startIndex = (page - 1) * limit;
      const paginatedCustomers = filteredCustomers.slice(startIndex, startIndex + limit);

      logger.info('Customer search completed', {
        filters,
        total,
        page,
        limit,
        resultCount: paginatedCustomers.length
      });

      return {
        customers: paginatedCustomers,
        total,
        page,
        totalPages
      };
    } catch (error) {
      logger.error('Failed to search customers', { error, filters });
      throw error;
    }
  }

  /**
   * Get customer lifecycle transitions
   */
  async getLifecycleTransitions(customerId: string): Promise<LifecycleTransition[]> {
    return this.lifecycleTransitions.get(customerId) || [];
  }

  /**
   * Record lifecycle stage transition
   */
  async recordLifecycleTransition(
    customerId: string,
    fromStage: LifecycleStage,
    toStage: LifecycleStage,
    reason: string,
    triggeredBy: string,
    automatedTransition: boolean,
    notes?: string
  ): Promise<LifecycleTransition> {
    try {
      const now = new Date();
      const transition: LifecycleTransition = {
        id: uuidv4(),
        customerId,
        fromStage,
        toStage,
        reason,
        triggeredBy,
        automatedTransition,
        notes,
        createdAt: now,
        updatedAt: now
      };

      const existingTransitions = this.lifecycleTransitions.get(customerId) || [];
      existingTransitions.push(transition);
      this.lifecycleTransitions.set(customerId, existingTransitions);

      logger.info('Lifecycle transition recorded', {
        customerId,
        fromStage,
        toStage,
        reason,
        automatedTransition
      });

      return transition;
    } catch (error) {
      logger.error('Failed to record lifecycle transition', { error, customerId });
      throw error;
    }
  }

  /**
   * Bulk operations on customers
   */
  async bulkOperation(operation: BulkCustomerOperation): Promise<{
    updated: Customer[];
    failed: Array<{ customerId: string; error: string }>;
  }> {
    const updated: Customer[] = [];
    const failed: Array<{ customerId: string; error: string }> = [];

    for (const customerId of operation.customerIds) {
      try {
        const customer = this.customers.get(customerId);
        if (!customer) {
          failed.push({
            customerId,
            error: 'Customer not found'
          });
          continue;
        }

        let updateRequest: UpdateCustomerRequest = {};

        switch (operation.operation) {
          case 'update_tags':
            if (operation.data.tags) {
              updateRequest.tags = customer.tags.concat(operation.data.tags.filter(tag => !customer.tags.includes(tag)));
            }
            break;
          case 'update_stage':
            if (operation.data.stage) {
              updateRequest.lifecycleStage = operation.data.stage;
            }
            break;
          case 'update_assignment':
            updateRequest.assignedTo = operation.data.assignedTo;
            break;
          case 'update_type':
            if (operation.data.customerType) {
              updateRequest.customerType = operation.data.customerType;
            }
            break;
        }

        const updatedCustomer = await this.updateCustomer(customerId, updateRequest);
        updated.push(updatedCustomer);
      } catch (error) {
        failed.push({
          customerId,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    logger.info('Bulk customer operation completed', {
      operation: operation.operation,
      totalRequested: operation.customerIds.length,
      updated: updated.length,
      failed: failed.length
    });

    return { updated, failed };
  }

  /**
   * Get customers at risk of churning
   */
  async getChurnRiskCustomers(riskLevel?: ChurnRisk): Promise<Customer[]> {
    let customers = Array.from(this.customers.values());

    if (riskLevel) {
      customers = customers.filter(customer => 
        customer.healthMetrics.churnRisk === riskLevel
      );
    } else {
      customers = customers.filter(customer => 
        customer.healthMetrics.churnRisk === ChurnRisk.HIGH ||
        customer.healthMetrics.churnRisk === ChurnRisk.CRITICAL
      );
    }

    // Sort by churn risk (critical first) and then by health score (lowest first)
    customers.sort((a, b) => {
      const riskOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      const aRisk = riskOrder[a.healthMetrics.churnRisk];
      const bRisk = riskOrder[b.healthMetrics.churnRisk];
      
      if (aRisk !== bRisk) {
        return bRisk - aRisk;
      }
      
      return a.healthMetrics.healthScore - b.healthMetrics.healthScore;
    });

    logger.info('Churn risk customers retrieved', {
      riskLevel,
      count: customers.length
    });

    return customers;
  }

  // Private helper methods

  private generateCustomerNumber(): string {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `CU${timestamp}${random}`;
  }

  private initializeHealthMetrics(): CustomerHealthMetrics {
    return {
      healthScore: 50, // Start with neutral score
      churnRisk: ChurnRisk.LOW,
      engagementLevel: 0,
      supportTicketCount: 0,
      lastActivityDate: new Date(),
      contractValue: 0,
      paymentHistory: 'good'
    };
  }

  private calculateHealthScore(customer: Customer): number {
    let score = 50; // Base score

    // Engagement level (0-30 points)
    score += customer.healthMetrics.engagementLevel * 3;

    // Payment history (0-20 points)
    const paymentScores = { excellent: 20, good: 10, poor: -10, delinquent: -20 };
    score += paymentScores[customer.healthMetrics.paymentHistory];

    // Recent activity (0-15 points)
    const daysSinceActivity = Math.floor(
      (new Date().getTime() - customer.healthMetrics.lastActivityDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (daysSinceActivity <= 7) score += 15;
    else if (daysSinceActivity <= 30) score += 10;
    else if (daysSinceActivity <= 90) score += 5;
    else score -= 10;

    // Support tickets (negative impact)
    score -= customer.healthMetrics.supportTicketCount * 2;

    // Contract value impact (0-10 points)
    if (customer.healthMetrics.contractValue > 100000) score += 10;
    else if (customer.healthMetrics.contractValue > 50000) score += 5;

    // Product usage (0-15 points)
    if (customer.healthMetrics.productUsage !== undefined) {
      score += customer.healthMetrics.productUsage * 15;
    }

    // Satisfaction score (0-10 points)
    if (customer.healthMetrics.satisfactionScore !== undefined) {
      score += customer.healthMetrics.satisfactionScore;
    }

    return Math.min(100, Math.max(0, score));
  }

  private calculateChurnRisk(customer: Customer): ChurnRisk {
    const healthScore = customer.healthMetrics.healthScore;
    
    if (healthScore >= 80) return ChurnRisk.LOW;
    if (healthScore >= 60) return ChurnRisk.MEDIUM;
    if (healthScore >= 40) return ChurnRisk.HIGH;
    return ChurnRisk.CRITICAL;
  }
}
