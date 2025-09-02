import { 
  IncentiveScheme, 
  IncentiveSchemeStatus, 
  IncentiveType,
  IncentiveCalculation,
  BaseEntity
} from '@apent/shared';
import { logger } from '@apent/common';

// Type definitions for requests
type CreateSchemeRequest = Omit<IncentiveScheme, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy' | 'schemeNumber' | 'status' | 'isActive'> & {
  createdBy?: string;
};

type UpdateSchemeRequest = Partial<Omit<IncentiveScheme, 'id' | 'createdAt' | 'createdBy' | 'schemeNumber'>> & {
  updatedBy?: string;
};

interface FilterOptions {
  page?: number;
  limit?: number;
  status?: IncentiveSchemeStatus;
  type?: IncentiveType;
  search?: string;
  tags?: string[];
  validFrom?: Date;
  validTo?: Date;
}

interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export class IncentiveSchemeService {
  private readonly logger = logger.child({ service: 'incentive-scheme' });

  /**
   * Create a new incentive scheme
   */
  async createScheme(data: CreateSchemeRequest): Promise<IncentiveScheme> {
    try {
      this.logger.info('Creating new incentive scheme', { schemeName: data.name });

      // Validate scheme data
      this.validateSchemeData(data);

      // Generate scheme number
      const schemeNumber = await this.generateSchemeNumber(data.type);

      const scheme: IncentiveScheme = {
        id: this.generateId(),
        schemeNumber,
        name: data.name,
        description: data.description,
        type: data.type,
        status: IncentiveSchemeStatus.DRAFT,
        validFrom: data.validFrom,
        validTo: data.validTo,
        currency: data.currency || 'INR',
        target: data.target,
        criteria: data.criteria || [],
        calculations: data.calculations || [],
        limits: data.limits || {},
        approvalRules: data.approvalRules || [],
        riskParameters: data.riskParameters || this.getDefaultRiskParameters(),
        payoutSchedule: data.payoutSchedule || this.getDefaultPayoutSchedule(),
        clawbackRules: data.clawbackRules || [],
        tags: data.tags || [],
        isActive: false,
        metadata: data.metadata || {},
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: data.createdBy || 'system',
        updatedBy: data.createdBy || 'system'
      };

      // Validate business rules
      await this.validateBusinessRules(scheme);

      // Calculate risk score for the scheme
      const riskScore = this.calculateSchemeRisk(scheme);
      if (!scheme.metadata) {
        scheme.metadata = {};
      }
      scheme.metadata.riskScore = riskScore;

      this.logger.info('Incentive scheme created successfully', { 
        schemeId: scheme.id,
        schemeNumber: scheme.schemeNumber,
        riskScore 
      });

      return scheme;
    } catch (error: any) {
      this.logger.error('Failed to create incentive scheme', { error: error.message, data });
      throw error;
    }
  }

  /**
   * Update an existing incentive scheme
   */
  async updateScheme(id: string, data: UpdateSchemeRequest): Promise<IncentiveScheme> {
    try {
      this.logger.info('Updating incentive scheme', { schemeId: id });

      // Get existing scheme
      const existingScheme = await this.getScheme(id);
      if (!existingScheme) {
        throw new Error(`Incentive scheme with ID ${id} not found`);
      }

      // Check if scheme can be updated
      if (existingScheme.status === IncentiveSchemeStatus.ACTIVE && 
          (data.criteria || data.calculations || data.limits)) {
        throw new Error('Cannot modify active scheme criteria, calculations, or limits. Create a new version instead.');
      }

      // Merge updates
      const updatedScheme: IncentiveScheme = {
        ...existingScheme,
        ...data,
        id: existingScheme.id, // Preserve ID
        schemeNumber: existingScheme.schemeNumber, // Preserve scheme number
        updatedAt: new Date(),
        updatedBy: data.updatedBy || 'system'
      };

      // Validate updated scheme
      this.validateSchemeData(updatedScheme);
      await this.validateBusinessRules(updatedScheme);

      // Recalculate risk score if relevant fields changed
      if (data.criteria || data.calculations || data.riskParameters) {
        const riskScore = this.calculateSchemeRisk(updatedScheme);
        updatedScheme.metadata = updatedScheme.metadata || {};
        updatedScheme.metadata.riskScore = riskScore;
      }

      this.logger.info('Incentive scheme updated successfully', { 
        schemeId: id,
        changes: Object.keys(data)
      });

      return updatedScheme;
    } catch (error: any) {
      this.logger.error('Failed to update incentive scheme', { error: error.message, schemeId: id, data });
      throw error;
    }
  }

  /**
   * Get incentive scheme by ID
   */
  async getScheme(id: string): Promise<IncentiveScheme | null> {
    try {
      this.logger.debug('Retrieving incentive scheme', { schemeId: id });
      
      // In a real implementation, this would query the database
      // For now, return a mock scheme
      return this.getMockScheme(id);
    } catch (error: any) {
      this.logger.error('Failed to retrieve incentive scheme', { error: error.message, schemeId: id });
      throw error;
    }
  }

  /**
   * Get schemes with filtering and pagination
   */
  async getSchemes(filters: FilterOptions = {}): Promise<PaginatedResponse<IncentiveScheme>> {
    try {
      this.logger.debug('Retrieving incentive schemes with filters', { filters });

      // Apply filters and pagination
      const schemes = await this.querySchemes(filters);
      const total = await this.countSchemes(filters);

      return {
        data: schemes,
        pagination: {
          page: filters.page || 1,
          limit: filters.limit || 10,
          total,
          totalPages: Math.ceil(total / (filters.limit || 10))
        }
      };
    } catch (error: any) {
      this.logger.error('Failed to retrieve incentive schemes', { error: error.message, filters });
      throw error;
    }
  }

  /**
   * Activate an incentive scheme
   */
  async activateScheme(id: string, activatedBy: string): Promise<IncentiveScheme> {
    try {
      this.logger.info('Activating incentive scheme', { schemeId: id, activatedBy });

      const scheme = await this.getScheme(id);
      if (!scheme) {
        throw new Error(`Incentive scheme with ID ${id} not found`);
      }

      if (scheme.status === IncentiveSchemeStatus.ACTIVE) {
        throw new Error('Scheme is already active');
      }

      // Validate scheme can be activated
      await this.validateActivation(scheme);

      const updatedScheme = await this.updateScheme(id, {
        status: IncentiveSchemeStatus.ACTIVE,
        isActive: true,
        updatedBy: activatedBy,
        metadata: {
          ...scheme.metadata,
          activatedAt: new Date(),
          activatedBy
        }
      });

      this.logger.info('Incentive scheme activated successfully', { schemeId: id });

      return updatedScheme;
    } catch (error: any) {
      this.logger.error('Failed to activate incentive scheme', { error: error.message, schemeId: id });
      throw error;
    }
  }

  /**
   * Deactivate an incentive scheme
   */
  async deactivateScheme(id: string, reason: string, deactivatedBy: string): Promise<IncentiveScheme> {
    try {
      this.logger.info('Deactivating incentive scheme', { schemeId: id, reason, deactivatedBy });

      const scheme = await this.getScheme(id);
      if (!scheme) {
        throw new Error(`Incentive scheme with ID ${id} not found`);
      }

      const updatedScheme = await this.updateScheme(id, {
        status: IncentiveSchemeStatus.SUSPENDED,
        isActive: false,
        updatedBy: deactivatedBy,
        metadata: {
          ...scheme.metadata,
          deactivatedAt: new Date(),
          deactivatedBy,
          deactivationReason: reason
        }
      });

      this.logger.info('Incentive scheme deactivated successfully', { schemeId: id });

      return updatedScheme;
    } catch (error: any) {
      this.logger.error('Failed to deactivate incentive scheme', { error: error.message, schemeId: id });
      throw error;
    }
  }

  /**
   * Check if an employee is eligible for a scheme
   */
  async checkEligibility(schemeId: string, employeeId: string): Promise<{
    isEligible: boolean;
    reasons: string[];
    score: number;
  }> {
    try {
      this.logger.debug('Checking employee eligibility', { schemeId, employeeId });

      const scheme = await this.getScheme(schemeId);
      if (!scheme || !scheme.isActive) {
        return {
          isEligible: false,
          reasons: ['Scheme not found or inactive'],
          score: 0
        };
      }

      const eligibilityResult = await this.evaluateEligibility(scheme, employeeId);

      this.logger.debug('Eligibility check completed', { 
        schemeId, 
        employeeId, 
        isEligible: eligibilityResult.isEligible,
        score: eligibilityResult.score
      });

      return eligibilityResult;
    } catch (error: any) {
      this.logger.error('Failed to check eligibility', { error: error.message, schemeId, employeeId });
      throw error;
    }
  }

  // Private helper methods

  private validateSchemeData(data: Partial<IncentiveScheme>): void {
    if (!data.name || data.name.trim().length === 0) {
      throw new Error('Scheme name is required');
    }

    if (!data.type) {
      throw new Error('Scheme type is required');
    }

    if (!data.validFrom) {
      throw new Error('Valid from date is required');
    }

    if (data.validTo && data.validTo <= data.validFrom) {
      throw new Error('Valid to date must be after valid from date');
    }

    if (data.calculations && data.calculations.length === 0) {
      throw new Error('At least one calculation rule is required');
    }

    // Validate calculation rules
    if (data.calculations) {
      data.calculations.forEach((calc: any, index: number) => {
        if (!calc.calculationType) {
          throw new Error(`Calculation rule ${index + 1}: Type is required`);
        }
        
        if (calc.calculationType === 'percentage' && (!calc.value || calc.value <= 0 || calc.value > 100)) {
          throw new Error(`Calculation rule ${index + 1}: Invalid percentage value`);
        }
        
        if (calc.calculationType === 'fixed_amount' && (!calc.value || calc.value <= 0)) {
          throw new Error(`Calculation rule ${index + 1}: Invalid fixed amount`);
        }
      });
    }
  }

  private async validateBusinessRules(scheme: IncentiveScheme): Promise<void> {
    // Check for overlapping schemes
    const overlappingSchemes = await this.findOverlappingSchemes(scheme);
    if (overlappingSchemes.length > 0) {
      this.logger.warn('Found overlapping schemes', { 
        schemeId: scheme.id,
        overlapping: overlappingSchemes.map(s => s.id)
      });
    }

    // Validate budget constraints
    if (scheme.limits.budgetLimit) {
      const projectedSpend = await this.calculateProjectedSpend(scheme);
      if (projectedSpend > scheme.limits.budgetLimit) {
        throw new Error(`Projected spend (${projectedSpend}) exceeds budget limit (${scheme.limits.budgetLimit})`);
      }
    }

    // Validate risk parameters
    if (scheme.riskParameters.selfReferralDetection.threshold < 1 || 
        scheme.riskParameters.selfReferralDetection.threshold > 100) {
      throw new Error('Self-referral detection threshold must be between 1 and 100');
    }
  }

  private async validateActivation(scheme: IncentiveScheme): Promise<void> {
    // Check if scheme has required components
    if (!scheme.calculations || scheme.calculations.length === 0) {
      throw new Error('Scheme must have at least one calculation rule to be activated');
    }

    if (!scheme.criteria || scheme.criteria.length === 0) {
      throw new Error('Scheme must have at least one criteria to be activated');
    }

    // Check budget availability
    if (scheme.limits.budgetLimit) {
      const availableBudget = await this.getAvailableBudget(scheme.currency);
      if (availableBudget < scheme.limits.budgetLimit) {
        throw new Error('Insufficient budget available for scheme activation');
      }
    }

    // Validate date ranges
    if (scheme.validFrom < new Date()) {
      throw new Error('Cannot activate scheme with past valid from date');
    }

    if (scheme.validTo && scheme.validTo <= new Date()) {
      throw new Error('Cannot activate scheme with past valid to date');
    }
  }

  private calculateSchemeRisk(scheme: IncentiveScheme): number {
    let riskScore = 0;

    // Risk based on calculation type and amounts
    scheme.calculations.forEach((calc: any) => {
      if (calc.calculationType === 'percentage' && calc.value && calc.value > 10) {
        riskScore += 20; // High percentage rates are risky
      }
      if (calc.maxAmount && calc.maxAmount > 100000) {
        riskScore += 30; // High max amounts are risky
      }
    });

    // Risk based on eligibility criteria
    if (!scheme.target.eligibilityCriteria || 
        Object.keys(scheme.target.eligibilityCriteria).length === 0) {
      riskScore += 25; // No eligibility criteria is risky
    }

    // Risk based on approval rules
    if (!scheme.approvalRules || scheme.approvalRules.length === 0) {
      riskScore += 15; // No approval rules is risky
    }

    // Risk based on self-referral detection
    if (!scheme.riskParameters.selfReferralDetection.enabled) {
      riskScore += 30; // No fraud detection is very risky
    }

    return Math.min(riskScore, 100); // Cap at 100
  }

  private async generateSchemeNumber(type: IncentiveType): Promise<string> {
    const prefix = this.getSchemePrefix(type);
    const now = new Date();
    const timestamp = now.getFullYear().toString() + 
                     (now.getMonth() + 1).toString().padStart(2, '0') + 
                     now.getDate().toString().padStart(2, '0');
    const sequence = await this.getNextSequence(type, timestamp);
    return `${prefix}-${timestamp}-${sequence.toString().padStart(4, '0')}`;
  }

  private getSchemePrefix(type: IncentiveType): string {
    const prefixes = {
      [IncentiveType.SALES_COMMISSION]: 'SC',
      [IncentiveType.PERFORMANCE_BONUS]: 'PB',
      [IncentiveType.REFERRAL_BONUS]: 'RB',
      [IncentiveType.ACHIEVEMENT_AWARD]: 'AA',
      [IncentiveType.RETENTION_BONUS]: 'RT',
      [IncentiveType.VOLUME_INCENTIVE]: 'VI',
      [IncentiveType.QUALITY_BONUS]: 'QB',
      [IncentiveType.CUSTOM]: 'CS'
    };
    return prefixes[type] || 'IN';
  }

  private async getNextSequence(type: IncentiveType, date: string): Promise<number> {
    // In a real implementation, this would query the database for the next sequence
    return Math.floor(Math.random() * 9999) + 1;
  }

  private getDefaultRiskParameters() {
    return {
      selfReferralDetection: {
        enabled: true,
        checkAddressMatch: true,
        checkPhoneMatch: true,
        checkBankMatch: true,
        checkDeviceMatch: false,
        familyNameMatching: true,
        suspiciousPatternDetection: true,
        threshold: 70
      },
      anomalyThresholds: {
        unusualVolumeMultiplier: 3,
        frequencyThreshold: 10,
        valueThreshold: 50000,
        patternDeviationThreshold: 2
      },
      fraudPatterns: [],
      monitoringPeriod: 30,
      riskScoringWeights: {
        transactionAmount: 0.25,
        frequency: 0.20,
        timePattern: 0.15,
        geolocation: 0.10,
        deviceFingerprint: 0.10,
        relationshipScore: 0.15,
        historicalBehavior: 0.05
      }
    };
  }

  private getDefaultPayoutSchedule() {
    return {
      frequency: 'monthly' as const,
      dayOfMonth: 1,
      cutoffDays: 5,
      minimumAmount: 100,
      batchProcessing: true,
      approvalRequired: true
    };
  }

  private async evaluateEligibility(scheme: IncentiveScheme, employeeId: string): Promise<{
    isEligible: boolean;
    reasons: string[];
    score: number;
  }> {
    const reasons: string[] = [];
    let score = 100;

    // Check target criteria
    if (scheme.target.targetType === 'individual' && 
        scheme.target.targetIds && 
        !scheme.target.targetIds.includes(employeeId)) {
      return {
        isEligible: false,
        reasons: ['Employee not in target list'],
        score: 0
      };
    }

    // Mock eligibility checks - in real implementation, these would query employee data
    const mockEmployee = await this.getMockEmployeeData(employeeId);
    
    if (scheme.target.eligibilityCriteria) {
      const criteria = scheme.target.eligibilityCriteria;
      
      if (criteria.minimumTenure && mockEmployee.tenureMonths < criteria.minimumTenure) {
        reasons.push(`Insufficient tenure: ${mockEmployee.tenureMonths} months, required: ${criteria.minimumTenure}`);
        score -= 30;
      }

      if (criteria.performanceRating && mockEmployee.performanceRating < criteria.performanceRating) {
        reasons.push(`Performance rating below threshold: ${mockEmployee.performanceRating}, required: ${criteria.performanceRating}`);
        score -= 40;
      }

      if (criteria.departments && !criteria.departments.includes(mockEmployee.department)) {
        reasons.push(`Department not eligible: ${mockEmployee.department}`);
        score -= 50;
      }
    }

    // Check exclusions
    if (scheme.target.exclusions && scheme.target.exclusions.includes(employeeId)) {
      return {
        isEligible: false,
        reasons: ['Employee is excluded from this scheme'],
        score: 0
      };
    }

    return {
      isEligible: score >= 50,
      reasons: reasons.length > 0 ? reasons : ['All eligibility criteria met'],
      score: Math.max(score, 0)
    };
  }

  private async getMockEmployeeData(employeeId: string) {
    // Mock employee data - in real implementation, this would come from HR system
    return {
      id: employeeId,
      tenureMonths: 18,
      performanceRating: 4.2,
      department: 'Sales',
      role: 'Senior Sales Executive',
      grade: 'L3'
    };
  }

  private async findOverlappingSchemes(scheme: IncentiveScheme): Promise<IncentiveScheme[]> {
    // Mock implementation - would query database for overlapping schemes
    return [];
  }

  private async calculateProjectedSpend(scheme: IncentiveScheme): Promise<number> {
    // Mock projection calculation
    const baseProjection = 10000; // Mock base projection
    
    scheme.calculations.forEach((calc: any) => {
      if (calc.calculationType === 'percentage' && calc.value) {
        // Add to projection based on percentage
      }
    });
    
    return baseProjection;
  }

  private async getAvailableBudget(currency: string): Promise<number> {
    // Mock budget check
    return 1000000; // 10 lakh available budget
  }

  private async querySchemes(filters: FilterOptions): Promise<IncentiveScheme[]> {
    // Mock implementation - would query database with filters
    return [this.getMockScheme('mock-scheme-1')].filter(Boolean) as IncentiveScheme[];
  }

  private async countSchemes(filters: FilterOptions): Promise<number> {
    // Mock implementation
    return 1;
  }

  private getMockScheme(id: string): IncentiveScheme | null {
    if (id === 'mock-scheme-1') {
      return {
        id: 'mock-scheme-1',
        schemeNumber: 'SC-20241223-0001',
        name: 'Q4 Sales Commission',
        description: 'Sales commission scheme for Q4 2024',
        type: IncentiveType.SALES_COMMISSION,
        status: IncentiveSchemeStatus.DRAFT,
        validFrom: new Date('2024-10-01'),
        validTo: new Date('2024-12-31'),
        currency: 'INR',
        target: {
          targetType: 'department',
          targetIds: ['sales'],
          eligibilityCriteria: {
            minimumTenure: 6,
            performanceRating: 3.5,
            departments: ['Sales']
          }
        },
        criteria: [
          {
            id: '1',
            type: 'order_value',
            operator: 'greater_than',
            value: 50000,
            weight: 1,
            description: 'Order value must be greater than 50,000'
          }
        ],
        calculations: [
          {
            id: '1',
            calculationType: 'percentage',
            value: 2.5,
            currency: 'INR'
          }
        ],
        limits: {
          maxPerTransaction: 5000,
          maxPerPeriod: 50000,
          periodType: 'monthly'
        },
        approvalRules: [
          {
            id: '1',
            triggerCondition: 'amount_threshold',
            threshold: 10000,
            approverLevel: 1,
            approverRole: 'Sales Manager',
            isRequired: true
          }
        ],
        riskParameters: this.getDefaultRiskParameters(),
        payoutSchedule: this.getDefaultPayoutSchedule(),
        clawbackRules: [],
        tags: ['sales', 'commission', 'q4'],
        isActive: false,
        metadata: {
          riskScore: 35
        },
        createdAt: new Date('2024-12-23'),
        updatedAt: new Date('2024-12-23'),
        createdBy: 'admin',
        updatedBy: 'admin'
      };
    }
    return null;
  }

  private generateId(): string {
    return 'scheme_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }
}
