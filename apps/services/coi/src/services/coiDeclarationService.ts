import { v4 as uuidv4 } from 'uuid';
import {
  COIDeclaration,
  DeclarationType,
  DeclarationStatus,
  RelationshipType,
  EntityType,
  RiskLevel,
  FinancialInterest,
  DocumentAttachment,
  COIQuery,
  COIQueryResult
} from '../types/coi';

/**
 * Core COI Declaration Management Service
 * Handles creation, updates, and retrieval of conflict of interest declarations
 */
export class COIDeclarationService {
  private declarations: Map<string, COIDeclaration> = new Map();
  private userDeclarations: Map<string, string[]> = new Map();

  /**
   * Create a new COI declaration
   */
  async createDeclaration(
    userId: string,
    userRole: string,
    declarationData: Partial<COIDeclaration>
  ): Promise<COIDeclaration> {
    const declaration: COIDeclaration = {
      id: uuidv4(),
      userId,
      userRole,
      declarationType: declarationData.declarationType || DeclarationType.OTHER,
      status: DeclarationStatus.DRAFT,
      
      // Declaration Details
      relationshipType: declarationData.relationshipType || RelationshipType.DIRECT,
      entityName: declarationData.entityName || '',
      entityType: declarationData.entityType || EntityType.COMPANY,
      relationship: declarationData.relationship || '',
      description: declarationData.description || '',
      
      // Financial Information
      financialInterest: declarationData.financialInterest,
      estimatedValue: declarationData.estimatedValue || 0,
      currency: declarationData.currency || 'USD',
      
      // Dates
      relationshipStartDate: declarationData.relationshipStartDate || new Date(),
      relationshipEndDate: declarationData.relationshipEndDate,
      declarationDate: new Date(),
      lastUpdatedDate: new Date(),
      
      // Approval Workflow
      approvalRequired: this.determineApprovalRequired(declarationData),
      
      // Risk Assessment
      riskLevel: RiskLevel.LOW,
      riskScore: 0,
      riskFactors: [],
      
      // Compliance
      complianceFlags: [],
      reviewRequired: false,
      
      // Supporting Documentation
      attachments: declarationData.attachments || [],
      evidenceProvided: (declarationData.attachments?.length || 0) > 0,
      
      // Automated Detection
      detectedAutomatically: declarationData.detectedAutomatically || false,
      detectionMethod: declarationData.detectionMethod,
      detectionScore: declarationData.detectionScore,
      
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Calculate risk assessment
    await this.assessRisk(declaration);

    // Store declaration
    this.declarations.set(declaration.id, declaration);
    
    // Update user index
    const userDeclList = this.userDeclarations.get(userId) || [];
    userDeclList.push(declaration.id);
    this.userDeclarations.set(userId, userDeclList);

    return declaration;
  }

  /**
   * Update an existing declaration
   */
  async updateDeclaration(
    declarationId: string,
    userId: string,
    updates: Partial<COIDeclaration>
  ): Promise<COIDeclaration> {
    const declaration = this.declarations.get(declarationId);
    if (!declaration) {
      throw new Error(`Declaration ${declarationId} not found`);
    }

    if (declaration.userId !== userId) {
      throw new Error('Unauthorized: Cannot update declaration of another user');
    }

    if (declaration.status === DeclarationStatus.APPROVED || 
        declaration.status === DeclarationStatus.ARCHIVED) {
      throw new Error('Cannot update approved or archived declarations');
    }

    // Apply updates
    const updatedDeclaration: COIDeclaration = {
      ...declaration,
      ...updates,
      id: declaration.id, // Prevent ID changes
      userId: declaration.userId, // Prevent user changes
      lastUpdatedDate: new Date(),
      updatedAt: new Date()
    };

    // Recalculate risk if relevant fields changed
    if (this.shouldRecalculateRisk(declaration, updates)) {
      await this.assessRisk(updatedDeclaration);
    }

    this.declarations.set(declarationId, updatedDeclaration);
    return updatedDeclaration;
  }

  /**
   * Submit declaration for approval
   */
  async submitDeclaration(declarationId: string, userId: string): Promise<COIDeclaration> {
    const declaration = this.declarations.get(declarationId);
    if (!declaration) {
      throw new Error(`Declaration ${declarationId} not found`);
    }

    if (declaration.userId !== userId) {
      throw new Error('Unauthorized: Cannot submit declaration of another user');
    }

    if (declaration.status !== DeclarationStatus.DRAFT) {
      throw new Error('Only draft declarations can be submitted');
    }

    // Validate required fields
    this.validateDeclaration(declaration);

    const updatedDeclaration: COIDeclaration = {
      ...declaration,
      status: declaration.approvalRequired ? 
        DeclarationStatus.SUBMITTED : 
        DeclarationStatus.APPROVED,
      lastUpdatedDate: new Date(),
      updatedAt: new Date()
    };

    if (!declaration.approvalRequired) {
      updatedDeclaration.approvedDate = new Date();
    }

    this.declarations.set(declarationId, updatedDeclaration);
    return updatedDeclaration;
  }

  /**
   * Get declaration by ID
   */
  async getDeclaration(declarationId: string): Promise<COIDeclaration | null> {
    return this.declarations.get(declarationId) || null;
  }

  /**
   * Get declarations for a specific user
   */
  async getUserDeclarations(userId: string): Promise<COIDeclaration[]> {
    const declarationIds = this.userDeclarations.get(userId) || [];
    return declarationIds
      .map(id => this.declarations.get(id))
      .filter(Boolean) as COIDeclaration[];
  }

  /**
   * Query declarations with filters
   */
  async queryDeclarations(query: COIQuery): Promise<COIQueryResult> {
    let declarations = Array.from(this.declarations.values());

    // Apply filters
    if (query.userId) {
      declarations = declarations.filter(d => d.userId === query.userId);
    }

    if (query.status && query.status.length > 0) {
      declarations = declarations.filter(d => query.status!.includes(d.status));
    }

    if (query.declarationType && query.declarationType.length > 0) {
      declarations = declarations.filter(d => query.declarationType!.includes(d.declarationType));
    }

    if (query.riskLevel && query.riskLevel.length > 0) {
      declarations = declarations.filter(d => query.riskLevel!.includes(d.riskLevel));
    }

    if (query.entityName) {
      const searchTerm = query.entityName.toLowerCase();
      declarations = declarations.filter(d => 
        d.entityName.toLowerCase().includes(searchTerm)
      );
    }

    if (query.relationshipType && query.relationshipType.length > 0) {
      declarations = declarations.filter(d => 
        query.relationshipType!.includes(d.relationshipType)
      );
    }

    if (query.dateRange) {
      const start = new Date(query.dateRange.start);
      const end = new Date(query.dateRange.end);
      declarations = declarations.filter(d => 
        d.declarationDate >= start && d.declarationDate <= end
      );
    }

    if (query.valueRange) {
      declarations = declarations.filter(d => {
        if (!d.estimatedValue) return false;
        return d.estimatedValue >= query.valueRange!.min && 
               d.estimatedValue <= query.valueRange!.max;
      });
    }

    if (query.approvalRequired !== undefined) {
      declarations = declarations.filter(d => d.approvalRequired === query.approvalRequired);
    }

    if (query.reviewRequired !== undefined) {
      declarations = declarations.filter(d => d.reviewRequired === query.reviewRequired);
    }

    if (query.searchTerm) {
      const searchTerm = query.searchTerm.toLowerCase();
      declarations = declarations.filter(d => 
        d.entityName.toLowerCase().includes(searchTerm) ||
        d.description.toLowerCase().includes(searchTerm) ||
        d.relationship.toLowerCase().includes(searchTerm)
      );
    }

    // Apply sorting
    if (query.sortBy) {
      declarations.sort((a, b) => {
        const aValue = this.getNestedValue(a, query.sortBy!);
        const bValue = this.getNestedValue(b, query.sortBy!);
        
        if (query.sortOrder === 'desc') {
          return bValue > aValue ? 1 : -1;
        }
        return aValue > bValue ? 1 : -1;
      });
    }

    // Apply pagination
    const page = query.page || 1;
    const limit = query.limit || 50;
    const totalCount = declarations.length;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedDeclarations = declarations.slice(startIndex, endIndex);

    return {
      declarations: paginatedDeclarations,
      totalCount,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
      hasNext: endIndex < totalCount,
      hasPrevious: page > 1
    };
  }

  /**
   * Add attachment to declaration
   */
  async addAttachment(
    declarationId: string,
    userId: string,
    attachment: DocumentAttachment
  ): Promise<COIDeclaration> {
    const declaration = this.declarations.get(declarationId);
    if (!declaration) {
      throw new Error(`Declaration ${declarationId} not found`);
    }

    if (declaration.userId !== userId) {
      throw new Error('Unauthorized: Cannot modify declaration of another user');
    }

    const updatedDeclaration: COIDeclaration = {
      ...declaration,
      attachments: [...declaration.attachments, attachment],
      evidenceProvided: true,
      lastUpdatedDate: new Date(),
      updatedAt: new Date()
    };

    this.declarations.set(declarationId, updatedDeclaration);
    return updatedDeclaration;
  }

  /**
   * Remove attachment from declaration
   */
  async removeAttachment(
    declarationId: string,
    userId: string,
    attachmentId: string
  ): Promise<COIDeclaration> {
    const declaration = this.declarations.get(declarationId);
    if (!declaration) {
      throw new Error(`Declaration ${declarationId} not found`);
    }

    if (declaration.userId !== userId) {
      throw new Error('Unauthorized: Cannot modify declaration of another user');
    }

    const updatedDeclaration: COIDeclaration = {
      ...declaration,
      attachments: declaration.attachments.filter(att => att.id !== attachmentId),
      lastUpdatedDate: new Date(),
      updatedAt: new Date()
    };

    updatedDeclaration.evidenceProvided = updatedDeclaration.attachments.length > 0;

    this.declarations.set(declarationId, updatedDeclaration);
    return updatedDeclaration;
  }

  /**
   * Get all declarations pending approval
   */
  async getPendingApprovals(): Promise<COIDeclaration[]> {
    return Array.from(this.declarations.values()).filter(d => 
      d.status === DeclarationStatus.SUBMITTED || 
      d.status === DeclarationStatus.UNDER_REVIEW
    );
  }

  /**
   * Get declarations by entity name (for conflict detection)
   */
  async getDeclarationsByEntity(entityName: string): Promise<COIDeclaration[]> {
    return Array.from(this.declarations.values()).filter(d => 
      d.entityName.toLowerCase().includes(entityName.toLowerCase()) &&
      d.status === DeclarationStatus.APPROVED
    );
  }

  /**
   * Get expired declarations
   */
  async getExpiredDeclarations(): Promise<COIDeclaration[]> {
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

    return Array.from(this.declarations.values()).filter(d => 
      d.declarationDate < oneYearAgo &&
      d.status === DeclarationStatus.APPROVED
    );
  }

  // Private helper methods

  private determineApprovalRequired(declarationData: Partial<COIDeclaration>): boolean {
    // High-value financial interests require approval
    if (declarationData.estimatedValue && declarationData.estimatedValue > 10000) {
      return true;
    }

    // Board memberships require approval
    if (declarationData.declarationType === DeclarationType.BOARD_MEMBERSHIP) {
      return true;
    }

    // Direct vendor/customer relationships require approval
    if (declarationData.relationshipType === RelationshipType.VENDOR ||
        declarationData.relationshipType === RelationshipType.CUSTOMER) {
      return true;
    }

    return false;
  }

  private async assessRisk(declaration: COIDeclaration): Promise<void> {
    let riskScore = 0;
    const riskFactors: string[] = [];

    // Financial value risk
    if (declaration.estimatedValue) {
      if (declaration.estimatedValue > 100000) {
        riskScore += 30;
        riskFactors.push('High financial value');
      } else if (declaration.estimatedValue > 50000) {
        riskScore += 20;
        riskFactors.push('Significant financial value');
      } else if (declaration.estimatedValue > 10000) {
        riskScore += 10;
        riskFactors.push('Moderate financial value');
      }
    }

    // Relationship type risk
    switch (declaration.relationshipType) {
      case RelationshipType.DIRECT:
        riskScore += 25;
        riskFactors.push('Direct relationship');
        break;
      case RelationshipType.VENDOR:
        riskScore += 20;
        riskFactors.push('Vendor relationship');
        break;
      case RelationshipType.CUSTOMER:
        riskScore += 20;
        riskFactors.push('Customer relationship');
        break;
      case RelationshipType.COMPETITOR:
        riskScore += 30;
        riskFactors.push('Competitor relationship');
        break;
    }

    // Declaration type risk
    switch (declaration.declarationType) {
      case DeclarationType.FINANCIAL_INTEREST:
        riskScore += 15;
        riskFactors.push('Financial interest');
        break;
      case DeclarationType.BOARD_MEMBERSHIP:
        riskScore += 25;
        riskFactors.push('Board membership');
        break;
      case DeclarationType.EMPLOYMENT:
        riskScore += 20;
        riskFactors.push('Employment relationship');
        break;
    }

    // Entity type risk
    if (declaration.entityType === EntityType.COMPETITOR) {
      riskScore += 25;
      riskFactors.push('Competitor entity');
    }

    // Lack of documentation risk
    if (!declaration.evidenceProvided) {
      riskScore += 10;
      riskFactors.push('No supporting documentation');
    }

    // Determine risk level
    let riskLevel: RiskLevel;
    if (riskScore >= 70) {
      riskLevel = RiskLevel.CRITICAL;
      declaration.reviewRequired = true;
    } else if (riskScore >= 50) {
      riskLevel = RiskLevel.HIGH;
      declaration.reviewRequired = true;
    } else if (riskScore >= 30) {
      riskLevel = RiskLevel.MEDIUM;
    } else {
      riskLevel = RiskLevel.LOW;
    }

    declaration.riskLevel = riskLevel;
    declaration.riskScore = riskScore;
    declaration.riskFactors = riskFactors;

    // Set compliance flags
    if (riskLevel === RiskLevel.CRITICAL || riskLevel === RiskLevel.HIGH) {
      declaration.complianceFlags = ['high-risk-relationship'];
    }
  }

  private validateDeclaration(declaration: COIDeclaration): void {
    const errors: string[] = [];

    if (!declaration.entityName.trim()) {
      errors.push('Entity name is required');
    }

    if (!declaration.relationship.trim()) {
      errors.push('Relationship description is required');
    }

    if (!declaration.description.trim()) {
      errors.push('Declaration description is required');
    }

    if (declaration.financialInterest && !declaration.estimatedValue) {
      errors.push('Estimated value is required for financial interests');
    }

    if (declaration.relationshipEndDate && 
        declaration.relationshipEndDate <= declaration.relationshipStartDate) {
      errors.push('Relationship end date must be after start date');
    }

    if (errors.length > 0) {
      throw new Error(`Validation errors: ${errors.join(', ')}`);
    }
  }

  private shouldRecalculateRisk(
    original: COIDeclaration, 
    updates: Partial<COIDeclaration>
  ): boolean {
    const riskFields = [
      'estimatedValue', 'relationshipType', 'declarationType', 
      'entityType', 'attachments'
    ];
    
    return riskFields.some(field => 
      updates.hasOwnProperty(field) && 
      (updates as any)[field] !== (original as any)[field]
    );
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }
}
