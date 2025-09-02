import { v4 as uuidv4 } from 'uuid';

// Simple logger for this service
const createServiceLogger = (service: string) => ({
  info: (message: string, meta?: any) => console.log(`[${service}] INFO:`, message, meta || ''),
  error: (message: string, meta?: any) => console.error(`[${service}] ERROR:`, message, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[${service}] WARN:`, message, meta || '')
});

const logger = createServiceLogger('crm-segmentation');

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  updatedBy?: string;
}

export interface LocationCriteria {
  countries?: string[];
  states?: string[];
  cities?: string[];
  zipCodes?: string[];
  excludeCountries?: string[];
  excludeStates?: string[];
  excludeCities?: string[];
}

export interface RecencyCriteria {
  lastPurchaseWithinDays?: number;
  lastActivityWithinDays?: number;
  registeredWithinDays?: number;
  lastEngagementWithinDays?: number;
  dormantForDays?: number; // For identifying dormant customers
}

export interface OrderHistoryCriteria {
  minTotalOrders?: number;
  maxTotalOrders?: number;
  minOrdersInPeriod?: {
    count: number;
    periodDays: number;
  };
  hasOrdersInCategories?: string[];
  excludeOrdersInCategories?: string[];
  minTotalRevenue?: number;
  maxTotalRevenue?: number;
  firstPurchaseAfter?: Date;
  firstPurchaseBefore?: Date;
}

export interface AverageOrderValueCriteria {
  minAOV?: number;
  maxAOV?: number;
  aovIncreasedByPercent?: number; // Percentage increase from first order
  aovDecreasedByPercent?: number; // Percentage decrease from peak
  comparisonPeriodDays?: number; // Period to compare AOV trends
}

export interface DormancyCriteria {
  dormantForDays?: number;
  noPurchaseForDays?: number;
  noActivityForDays?: number;
  noEngagementForDays?: number;
  wasActiveInPeriod?: {
    startDaysAgo: number;
    endDaysAgo: number;
  };
}

export interface CustomerSegmentCriteria {
  name: string;
  description?: string;
  location?: LocationCriteria;
  recency?: RecencyCriteria;
  orderHistory?: OrderHistoryCriteria;
  averageOrderValue?: AverageOrderValueCriteria;
  dormancy?: DormancyCriteria;
  customFields?: Record<string, any>; // Additional custom criteria
  tags?: {
    include?: string[];
    exclude?: string[];
  };
  customerType?: string[];
  lifecycleStage?: string[];
  churnRisk?: string[];
  healthScoreRange?: {
    min?: number;
    max?: number;
  };
}

export interface CustomerSegment extends BaseEntity {
  criteria: CustomerSegmentCriteria;
  isActive: boolean;
  matchingCustomerCount?: number;
  lastCalculated?: Date;
  tags?: string[];
}

export interface CustomerSegmentMatch {
  customerId: string;
  segmentId: string;
  matchedCriteria: string[];
  matchScore: number; // 0-100, percentage of criteria matched
  matchedAt: Date;
}

export interface SegmentAnalytics {
  segmentId: string;
  totalCustomers: number;
  averageOrderValue: number;
  totalRevenue: number;
  averageHealthScore: number;
  churnRiskDistribution: Record<string, number>;
  lifeCycleStageDistribution: Record<string, number>;
  geographicDistribution: Record<string, number>;
  recentActivityRate: number;
  conversionMetrics: {
    fromStage: string;
    toStage: string;
    rate: number;
  }[];
}

// Mock customer data structure (should match your actual customer interface)
export interface Customer {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  company?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  tags?: string[];
  customerType?: string;
  lifecycleStage?: string;
  createdAt: Date;
  updatedAt: Date;
  lastActivityDate?: Date;
  lastPurchaseDate?: Date;
  firstPurchaseDate?: Date;
  totalOrders?: number;
  totalRevenue?: number;
  averageOrderValue?: number;
  healthScore?: number;
  churnRisk?: string;
  customFields?: Record<string, any>;
}

// ============================================================================
// CUSTOMER SEGMENTATION SERVICE
// ============================================================================

export class CustomerSegmentationService {
  private static instance: CustomerSegmentationService;
  private segments: Map<string, CustomerSegment> = new Map();
  private segmentMatches: Map<string, CustomerSegmentMatch[]> = new Map(); // customerId -> matches
  private customers: Map<string, Customer> = new Map(); // Mock customer data

  public static getInstance(): CustomerSegmentationService {
    if (!CustomerSegmentationService.instance) {
      CustomerSegmentationService.instance = new CustomerSegmentationService();
    }
    return CustomerSegmentationService.instance;
  }

  private constructor() {
    this.initializeSampleData();
    logger.info('Customer Segmentation Service initialized');
  }

  /**
   * Initialize with sample segments and customers for demonstration
   */
  private initializeSampleData(): void {
    // Sample customers
    const sampleCustomers: Customer[] = [
      {
        id: '1',
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
        company: 'Tech Corp',
        address: {
          city: 'Mumbai',
          state: 'Maharashtra',
          country: 'India',
          zipCode: '400001'
        },
        customerType: 'enterprise',
        lifecycleStage: 'customer',
        tags: ['vip', 'tech'],
        createdAt: new Date('2024-01-15'),
        updatedAt: new Date('2025-08-01'),
        lastActivityDate: new Date('2025-08-03'),
        lastPurchaseDate: new Date('2025-07-15'),
        firstPurchaseDate: new Date('2024-02-01'),
        totalOrders: 15,
        totalRevenue: 250000,
        averageOrderValue: 16667,
        healthScore: 85,
        churnRisk: 'low'
      },
      {
        id: '2',
        email: 'jane.smith@retail.com',
        firstName: 'Jane',
        lastName: 'Smith',
        company: 'Retail Solutions',
        address: {
          city: 'Delhi',
          state: 'Delhi',
          country: 'India',
          zipCode: '110001'
        },
        customerType: 'small_business',
        lifecycleStage: 'customer',
        tags: ['retail'],
        createdAt: new Date('2024-06-10'),
        updatedAt: new Date('2025-06-01'),
        lastActivityDate: new Date('2025-06-01'),
        lastPurchaseDate: new Date('2025-05-20'),
        firstPurchaseDate: new Date('2024-07-01'),
        totalOrders: 8,
        totalRevenue: 45000,
        averageOrderValue: 5625,
        healthScore: 60,
        churnRisk: 'medium'
      },
      {
        id: '3',
        email: 'dormant.customer@old.com',
        firstName: 'Dormant',
        lastName: 'Customer',
        company: 'Old Corp',
        address: {
          city: 'Bangalore',
          state: 'Karnataka',
          country: 'India',
          zipCode: '560001'
        },
        customerType: 'enterprise',
        lifecycleStage: 'customer',
        tags: ['legacy'],
        createdAt: new Date('2023-03-01'),
        updatedAt: new Date('2024-12-01'),
        lastActivityDate: new Date('2024-12-01'),
        lastPurchaseDate: new Date('2024-10-15'),
        firstPurchaseDate: new Date('2023-04-01'),
        totalOrders: 25,
        totalRevenue: 180000,
        averageOrderValue: 7200,
        healthScore: 35,
        churnRisk: 'high'
      }
    ];

    sampleCustomers.forEach(customer => {
      this.customers.set(customer.id, customer);
    });

    // Sample segments
    const sampleSegments: CustomerSegment[] = [
      {
        id: uuidv4(),
        createdAt: new Date(),
        updatedAt: new Date(),
        isActive: true,
        criteria: {
          name: 'High-Value Mumbai Customers',
          description: 'Enterprise customers in Mumbai with high AOV',
          location: {
            cities: ['Mumbai'],
            countries: ['India']
          },
          orderHistory: {
            minTotalRevenue: 100000
          },
          averageOrderValue: {
            minAOV: 10000
          },
          customerType: ['enterprise']
        }
      },
      {
        id: uuidv4(),
        createdAt: new Date(),
        updatedAt: new Date(),
        isActive: true,
        criteria: {
          name: 'At-Risk Customers',
          description: 'Customers with high churn risk who haven\'t purchased recently',
          recency: {
            lastPurchaseWithinDays: 90
          },
          churnRisk: ['high', 'critical'],
          healthScoreRange: {
            max: 50
          }
        }
      },
      {
        id: uuidv4(),
        createdAt: new Date(),
        updatedAt: new Date(),
        isActive: true,
        criteria: {
          name: 'Dormant High-Value Customers',
          description: 'Previously valuable customers who have become dormant',
          dormancy: {
            dormantForDays: 180,
            wasActiveInPeriod: {
              startDaysAgo: 365,
              endDaysAgo: 180
            }
          },
          orderHistory: {
            minTotalRevenue: 50000
          }
        }
      },
      {
        id: uuidv4(),
        createdAt: new Date(),
        updatedAt: new Date(),
        isActive: true,
        criteria: {
          name: 'VIP Tech Customers',
          description: 'VIP customers in technology sector',
          tags: {
            include: ['vip', 'tech']
          },
          customerType: ['enterprise'],
          healthScoreRange: {
            min: 80
          }
        }
      }
    ];

    sampleSegments.forEach(segment => {
      this.segments.set(segment.id, segment);
    });

    // Calculate initial matches
    this.recalculateAllSegments();
  }

  /**
   * Create a new customer segment
   */
  async createSegment(criteria: CustomerSegmentCriteria): Promise<CustomerSegment> {
    try {
      const segmentId = uuidv4();
      const now = new Date();

      const segment: CustomerSegment = {
        id: segmentId,
        criteria,
        isActive: true,
        createdAt: now,
        updatedAt: now
      };

      this.segments.set(segmentId, segment);

      // Calculate matching customers
      await this.calculateSegmentMatches(segmentId);

      logger.info('Created new customer segment', {
        segmentId,
        name: criteria.name,
        matchingCustomers: segment.matchingCustomerCount
      });

      return segment;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to create segment', { error: errorMessage });
      throw new Error(`Failed to create segment: ${errorMessage}`);
    }
  }

  /**
   * Get all customer segments
   */
  async getAllSegments(): Promise<CustomerSegment[]> {
    return Array.from(this.segments.values());
  }

  /**
   * Get segment by ID
   */
  async getSegmentById(segmentId: string): Promise<CustomerSegment | null> {
    return this.segments.get(segmentId) || null;
  }

  /**
   * Update segment criteria
   */
  async updateSegment(segmentId: string, criteria: Partial<CustomerSegmentCriteria>): Promise<CustomerSegment> {
    const segment = this.segments.get(segmentId);
    if (!segment) {
      throw new Error('Segment not found');
    }

    segment.criteria = { ...segment.criteria, ...criteria };
    segment.updatedAt = new Date();

    this.segments.set(segmentId, segment);

    // Recalculate matches
    await this.calculateSegmentMatches(segmentId);

    logger.info('Updated segment', { segmentId, name: segment.criteria.name });
    return segment;
  }

  /**
   * Delete a segment
   */
  async deleteSegment(segmentId: string): Promise<boolean> {
    const segment = this.segments.get(segmentId);
    if (!segment) {
      return false;
    }

    this.segments.delete(segmentId);

    // Remove all matches for this segment
    for (const [customerId, matches] of this.segmentMatches.entries()) {
      const filteredMatches = matches.filter(match => match.segmentId !== segmentId);
      this.segmentMatches.set(customerId, filteredMatches);
    }

    logger.info('Deleted segment', { segmentId, name: segment.criteria.name });
    return true;
  }

  /**
   * Get customers matching a specific segment
   */
  async getSegmentCustomers(segmentId: string): Promise<{ customer: Customer; match: CustomerSegmentMatch }[]> {
    const segment = this.segments.get(segmentId);
    if (!segment) {
      throw new Error('Segment not found');
    }

    const results: { customer: Customer; match: CustomerSegmentMatch }[] = [];

    for (const [customerId, matches] of this.segmentMatches.entries()) {
      const segmentMatch = matches.find(match => match.segmentId === segmentId);
      if (segmentMatch) {
        const customer = this.customers.get(customerId);
        if (customer) {
          results.push({ customer, match: segmentMatch });
        }
      }
    }

    return results.sort((a, b) => b.match.matchScore - a.match.matchScore);
  }

  /**
   * Get all segments that a customer belongs to
   */
  async getCustomerSegments(customerId: string): Promise<{ segment: CustomerSegment; match: CustomerSegmentMatch }[]> {
    const matches = this.segmentMatches.get(customerId) || [];
    const results: { segment: CustomerSegment; match: CustomerSegmentMatch }[] = [];

    for (const match of matches) {
      const segment = this.segments.get(match.segmentId);
      if (segment) {
        results.push({ segment, match });
      }
    }

    return results.sort((a, b) => b.match.matchScore - a.match.matchScore);
  }

  /**
   * Calculate segment analytics
   */
  async getSegmentAnalytics(segmentId: string): Promise<SegmentAnalytics> {
    const segmentCustomers = await this.getSegmentCustomers(segmentId);
    const customers = segmentCustomers.map(sc => sc.customer);

    if (customers.length === 0) {
      return {
        segmentId,
        totalCustomers: 0,
        averageOrderValue: 0,
        totalRevenue: 0,
        averageHealthScore: 0,
        churnRiskDistribution: {},
        lifeCycleStageDistribution: {},
        geographicDistribution: {},
        recentActivityRate: 0,
        conversionMetrics: []
      };
    }

    const totalRevenue = customers.reduce((sum, c) => sum + (c.totalRevenue || 0), 0);
    const totalOrders = customers.reduce((sum, c) => sum + (c.totalOrders || 0), 0);
    const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    const averageHealthScore = customers.reduce((sum, c) => sum + (c.healthScore || 0), 0) / customers.length;

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentlyActiveCustomers = customers.filter(c => 
      c.lastActivityDate && c.lastActivityDate > thirtyDaysAgo
    ).length;
    const recentActivityRate = recentlyActiveCustomers / customers.length;

    const churnRiskDistribution: Record<string, number> = {};
    const lifeCycleStageDistribution: Record<string, number> = {};
    const geographicDistribution: Record<string, number> = {};

    customers.forEach(customer => {
      if (customer.churnRisk) {
        churnRiskDistribution[customer.churnRisk] = (churnRiskDistribution[customer.churnRisk] || 0) + 1;
      }
      if (customer.lifecycleStage) {
        lifeCycleStageDistribution[customer.lifecycleStage] = (lifeCycleStageDistribution[customer.lifecycleStage] || 0) + 1;
      }
      if (customer.address?.city) {
        geographicDistribution[customer.address.city] = (geographicDistribution[customer.address.city] || 0) + 1;
      }
    });

    return {
      segmentId,
      totalCustomers: customers.length,
      averageOrderValue,
      totalRevenue,
      averageHealthScore,
      churnRiskDistribution,
      lifeCycleStageDistribution,
      geographicDistribution,
      recentActivityRate,
      conversionMetrics: [] // Would require historical data to calculate
    };
  }

  /**
   * Recalculate all segment matches
   */
  async recalculateAllSegments(): Promise<void> {
    logger.info('Recalculating all segment matches');
    
    for (const segmentId of this.segments.keys()) {
      await this.calculateSegmentMatches(segmentId);
    }

    logger.info('Completed recalculation of all segments');
  }

  /**
   * Calculate which customers match a specific segment
   */
  private async calculateSegmentMatches(segmentId: string): Promise<void> {
    const segment = this.segments.get(segmentId);
    if (!segment) {
      return;
    }

    const matchingCustomers: CustomerSegmentMatch[] = [];

    for (const customer of this.customers.values()) {
      const matchResult = this.evaluateCustomerAgainstCriteria(customer, segment.criteria);
      
      if (matchResult.matches) {
        const match: CustomerSegmentMatch = {
          customerId: customer.id,
          segmentId,
          matchedCriteria: matchResult.matchedCriteria,
          matchScore: matchResult.matchScore,
          matchedAt: new Date()
        };

        matchingCustomers.push(match);

        // Add to customer's segment matches
        const existingMatches = this.segmentMatches.get(customer.id) || [];
        const filteredMatches = existingMatches.filter(m => m.segmentId !== segmentId);
        filteredMatches.push(match);
        this.segmentMatches.set(customer.id, filteredMatches);
      } else {
        // Remove from customer's matches if no longer matching
        const existingMatches = this.segmentMatches.get(customer.id) || [];
        const filteredMatches = existingMatches.filter(m => m.segmentId !== segmentId);
        this.segmentMatches.set(customer.id, filteredMatches);
      }
    }

    // Update segment with matching customer count
    segment.matchingCustomerCount = matchingCustomers.length;
    segment.lastCalculated = new Date();
    this.segments.set(segmentId, segment);

    logger.info('Calculated segment matches', {
      segmentId,
      name: segment.criteria.name,
      matchingCustomers: matchingCustomers.length
    });
  }

  /**
   * Evaluate if a customer matches the segment criteria
   */
  private evaluateCustomerAgainstCriteria(
    customer: Customer, 
    criteria: CustomerSegmentCriteria
  ): { matches: boolean; matchedCriteria: string[]; matchScore: number } {
    const matchedCriteria: string[] = [];
    let totalCriteria = 0;

    // Location criteria
    if (criteria.location) {
      totalCriteria++;
      if (this.evaluateLocationCriteria(customer, criteria.location)) {
        matchedCriteria.push('location');
      }
    }

    // Recency criteria
    if (criteria.recency) {
      totalCriteria++;
      if (this.evaluateRecencyCriteria(customer, criteria.recency)) {
        matchedCriteria.push('recency');
      }
    }

    // Order history criteria
    if (criteria.orderHistory) {
      totalCriteria++;
      if (this.evaluateOrderHistoryCriteria(customer, criteria.orderHistory)) {
        matchedCriteria.push('orderHistory');
      }
    }

    // Average order value criteria
    if (criteria.averageOrderValue) {
      totalCriteria++;
      if (this.evaluateAOVCriteria(customer, criteria.averageOrderValue)) {
        matchedCriteria.push('averageOrderValue');
      }
    }

    // Dormancy criteria
    if (criteria.dormancy) {
      totalCriteria++;
      if (this.evaluateDormancyCriteria(customer, criteria.dormancy)) {
        matchedCriteria.push('dormancy');
      }
    }

    // Tags criteria
    if (criteria.tags) {
      totalCriteria++;
      if (this.evaluateTagsCriteria(customer, criteria.tags)) {
        matchedCriteria.push('tags');
      }
    }

    // Customer type criteria
    if (criteria.customerType && criteria.customerType.length > 0) {
      totalCriteria++;
      if (criteria.customerType.includes(customer.customerType || '')) {
        matchedCriteria.push('customerType');
      }
    }

    // Lifecycle stage criteria
    if (criteria.lifecycleStage && criteria.lifecycleStage.length > 0) {
      totalCriteria++;
      if (criteria.lifecycleStage.includes(customer.lifecycleStage || '')) {
        matchedCriteria.push('lifecycleStage');
      }
    }

    // Churn risk criteria
    if (criteria.churnRisk && criteria.churnRisk.length > 0) {
      totalCriteria++;
      if (criteria.churnRisk.includes(customer.churnRisk || '')) {
        matchedCriteria.push('churnRisk');
      }
    }

    // Health score range criteria
    if (criteria.healthScoreRange) {
      totalCriteria++;
      if (this.evaluateHealthScoreRange(customer, criteria.healthScoreRange)) {
        matchedCriteria.push('healthScoreRange');
      }
    }

    // Calculate match score
    const matchScore = totalCriteria > 0 ? (matchedCriteria.length / totalCriteria) * 100 : 0;
    const matches = matchedCriteria.length === totalCriteria; // All criteria must match

    return { matches, matchedCriteria, matchScore };
  }

  private evaluateLocationCriteria(customer: Customer, criteria: LocationCriteria): boolean {
    const address = customer.address;
    if (!address) return false;

    // Check included countries
    if (criteria.countries && criteria.countries.length > 0) {
      if (!criteria.countries.includes(address.country || '')) return false;
    }

    // Check excluded countries
    if (criteria.excludeCountries && criteria.excludeCountries.length > 0) {
      if (criteria.excludeCountries.includes(address.country || '')) return false;
    }

    // Check included states
    if (criteria.states && criteria.states.length > 0) {
      if (!criteria.states.includes(address.state || '')) return false;
    }

    // Check excluded states
    if (criteria.excludeStates && criteria.excludeStates.length > 0) {
      if (criteria.excludeStates.includes(address.state || '')) return false;
    }

    // Check included cities
    if (criteria.cities && criteria.cities.length > 0) {
      if (!criteria.cities.includes(address.city || '')) return false;
    }

    // Check excluded cities
    if (criteria.excludeCities && criteria.excludeCities.length > 0) {
      if (criteria.excludeCities.includes(address.city || '')) return false;
    }

    // Check zip codes
    if (criteria.zipCodes && criteria.zipCodes.length > 0) {
      if (!criteria.zipCodes.includes(address.zipCode || '')) return false;
    }

    return true;
  }

  private evaluateRecencyCriteria(customer: Customer, criteria: RecencyCriteria): boolean {
    const now = new Date();

    if (criteria.lastPurchaseWithinDays !== undefined) {
      if (!customer.lastPurchaseDate) return false;
      const daysSinceLastPurchase = Math.floor((now.getTime() - customer.lastPurchaseDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSinceLastPurchase > criteria.lastPurchaseWithinDays) return false;
    }

    if (criteria.lastActivityWithinDays !== undefined) {
      if (!customer.lastActivityDate) return false;
      const daysSinceLastActivity = Math.floor((now.getTime() - customer.lastActivityDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSinceLastActivity > criteria.lastActivityWithinDays) return false;
    }

    if (criteria.registeredWithinDays !== undefined) {
      const daysSinceRegistration = Math.floor((now.getTime() - customer.createdAt.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSinceRegistration > criteria.registeredWithinDays) return false;
    }

    if (criteria.dormantForDays !== undefined) {
      if (!customer.lastActivityDate) return true; // No activity = dormant
      const daysSinceLastActivity = Math.floor((now.getTime() - customer.lastActivityDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSinceLastActivity < criteria.dormantForDays) return false;
    }

    return true;
  }

  private evaluateOrderHistoryCriteria(customer: Customer, criteria: OrderHistoryCriteria): boolean {
    if (criteria.minTotalOrders !== undefined && (customer.totalOrders || 0) < criteria.minTotalOrders) {
      return false;
    }

    if (criteria.maxTotalOrders !== undefined && (customer.totalOrders || 0) > criteria.maxTotalOrders) {
      return false;
    }

    if (criteria.minTotalRevenue !== undefined && (customer.totalRevenue || 0) < criteria.minTotalRevenue) {
      return false;
    }

    if (criteria.maxTotalRevenue !== undefined && (customer.totalRevenue || 0) > criteria.maxTotalRevenue) {
      return false;
    }

    if (criteria.firstPurchaseAfter && customer.firstPurchaseDate) {
      if (customer.firstPurchaseDate < criteria.firstPurchaseAfter) return false;
    }

    if (criteria.firstPurchaseBefore && customer.firstPurchaseDate) {
      if (customer.firstPurchaseDate > criteria.firstPurchaseBefore) return false;
    }

    return true;
  }

  private evaluateAOVCriteria(customer: Customer, criteria: AverageOrderValueCriteria): boolean {
    const aov = customer.averageOrderValue || 0;

    if (criteria.minAOV !== undefined && aov < criteria.minAOV) {
      return false;
    }

    if (criteria.maxAOV !== undefined && aov > criteria.maxAOV) {
      return false;
    }

    return true;
  }

  private evaluateDormancyCriteria(customer: Customer, criteria: DormancyCriteria): boolean {
    const now = new Date();

    if (criteria.dormantForDays !== undefined) {
      if (!customer.lastActivityDate) return true; // No activity = dormant
      const daysSinceLastActivity = Math.floor((now.getTime() - customer.lastActivityDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSinceLastActivity < criteria.dormantForDays) return false;
    }

    if (criteria.noPurchaseForDays !== undefined) {
      if (!customer.lastPurchaseDate) return true; // No purchases = dormant
      const daysSinceLastPurchase = Math.floor((now.getTime() - customer.lastPurchaseDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSinceLastPurchase < criteria.noPurchaseForDays) return false;
    }

    if (criteria.noActivityForDays !== undefined) {
      if (!customer.lastActivityDate) return true; // No activity = dormant
      const daysSinceLastActivity = Math.floor((now.getTime() - customer.lastActivityDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSinceLastActivity < criteria.noActivityForDays) return false;
    }

    return true;
  }

  private evaluateTagsCriteria(customer: Customer, criteria: { include?: string[]; exclude?: string[] }): boolean {
    const customerTags = customer.tags || [];

    if (criteria.include && criteria.include.length > 0) {
      const hasRequiredTags = criteria.include.every(tag => customerTags.includes(tag));
      if (!hasRequiredTags) return false;
    }

    if (criteria.exclude && criteria.exclude.length > 0) {
      const hasExcludedTags = criteria.exclude.some(tag => customerTags.includes(tag));
      if (hasExcludedTags) return false;
    }

    return true;
  }

  private evaluateHealthScoreRange(customer: Customer, criteria: { min?: number; max?: number }): boolean {
    const healthScore = customer.healthScore || 0;

    if (criteria.min !== undefined && healthScore < criteria.min) {
      return false;
    }

    if (criteria.max !== undefined && healthScore > criteria.max) {
      return false;
    }

    return true;
  }

  /**
   * Add a customer to the system (for testing)
   */
  async addCustomer(customer: Customer): Promise<void> {
    this.customers.set(customer.id, customer);
    
    // Recalculate segments for this customer
    await this.recalculateCustomerSegments(customer.id);
  }

  /**
   * Recalculate segments for a specific customer
   */
  private async recalculateCustomerSegments(customerId: string): Promise<void> {
    const customer = this.customers.get(customerId);
    if (!customer) return;

    const customerMatches: CustomerSegmentMatch[] = [];

    for (const segment of this.segments.values()) {
      if (!segment.isActive) continue;

      const matchResult = this.evaluateCustomerAgainstCriteria(customer, segment.criteria);
      
      if (matchResult.matches) {
        const match: CustomerSegmentMatch = {
          customerId,
          segmentId: segment.id,
          matchedCriteria: matchResult.matchedCriteria,
          matchScore: matchResult.matchScore,
          matchedAt: new Date()
        };
        customerMatches.push(match);
      }
    }

    this.segmentMatches.set(customerId, customerMatches);
  }
}
