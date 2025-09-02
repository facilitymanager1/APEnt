import { v4 as uuidv4 } from 'uuid';
import {
  COIMonitoring,
  PotentialConflict,
  MonitoringType,
  MonitoringStatus,
  ConflictType,
  ConflictSeverity,
  ConflictStatus,
  ConflictEvidence,
  EvidenceType,
  ConflictResolution,
  ResolutionType,
  COIDeclaration,
  DeclarationStatus
} from '../types/coi';
import { COIDeclarationService } from './coiDeclarationService';

/**
 * COI Detection and Monitoring Service
 * Automatically detects potential conflicts of interest
 */
export class COIDetectionService {
  private monitoringConfigs: Map<string, COIMonitoring> = new Map();
  private potentialConflicts: Map<string, PotentialConflict> = new Map();
  private declarationService: COIDeclarationService;

  // Entity watchlists and pattern databases
  private vendorDatabase: Set<string> = new Set();
  private customerDatabase: Set<string> = new Set();
  private competitorDatabase: Set<string> = new Set();
  private suspiciousPatterns: RegExp[] = [];

  constructor(declarationService: COIDeclarationService) {
    this.declarationService = declarationService;
    this.initializeWatchlists();
    this.initializePatterns();
  }

  /**
   * Create monitoring configuration for a user
   */
  async createMonitoring(
    userId: string,
    monitoringType: MonitoringType = MonitoringType.COMPREHENSIVE
  ): Promise<COIMonitoring> {
    const monitoring: COIMonitoring = {
      id: uuidv4(),
      userId,
      monitoringType,
      status: MonitoringStatus.ACTIVE,
      
      entityWatchlist: [],
      keywordWatchlist: this.getDefaultKeywords(),
      transactionThreshold: this.getDefaultThreshold(monitoringType),
      
      potentialConflicts: [],
      lastScanDate: new Date(),
      nextScanDate: this.calculateNextScanDate(monitoringType),
      
      alertsEnabled: true,
      alertRecipients: [userId, 'compliance-officer'],
      
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.monitoringConfigs.set(userId, monitoring);
    return monitoring;
  }

  /**
   * Scan for potential conflicts for a specific user
   */
  async scanForConflicts(userId: string): Promise<PotentialConflict[]> {
    const monitoring = this.monitoringConfigs.get(userId);
    if (!monitoring || monitoring.status !== MonitoringStatus.ACTIVE) {
      return [];
    }

    const conflicts: PotentialConflict[] = [];

    try {
      // Get user's existing declarations
      const userDeclarations = await this.declarationService.getUserDeclarations(userId);
      
      // Scan different sources
      const transactionConflicts = await this.scanTransactions(userId, monitoring);
      const relationshipConflicts = await this.scanRelationships(userId, monitoring);
      const entityConflicts = await this.scanEntityInteractions(userId, monitoring);
      const behaviorConflicts = await this.scanUserBehavior(userId, monitoring);

      conflicts.push(...transactionConflicts);
      conflicts.push(...relationshipConflicts);
      conflicts.push(...entityConflicts);
      conflicts.push(...behaviorConflicts);

      // Cross-reference with existing declarations
      const undisclosedConflicts = await this.identifyUndisclosedConflicts(
        conflicts, 
        userDeclarations
      );

      // Store potential conflicts
      for (const conflict of undisclosedConflicts) {
        this.potentialConflicts.set(conflict.id, conflict);
        // Store conflict IDs in monitoring config
        if (!monitoring.potentialConflicts.some(pc => typeof pc === 'string' ? pc === conflict.id : pc.id === conflict.id)) {
          monitoring.potentialConflicts.push(conflict.id as any);
        }
      }

      // Update monitoring status
      monitoring.lastScanDate = new Date();
      monitoring.nextScanDate = this.calculateNextScanDate(monitoring.monitoringType);
      monitoring.updatedAt = new Date();
      this.monitoringConfigs.set(userId, monitoring);

      return undisclosedConflicts;

    } catch (error) {
      monitoring.status = MonitoringStatus.ERROR;
      monitoring.updatedAt = new Date();
      this.monitoringConfigs.set(userId, monitoring);
      throw error;
    }
  }

  /**
   * Scan all active users for potential conflicts
   */
  async scanAllUsers(): Promise<Map<string, PotentialConflict[]>> {
    const results = new Map<string, PotentialConflict[]>();
    
    for (const [userId, monitoring] of this.monitoringConfigs) {
      if (monitoring.status === MonitoringStatus.ACTIVE) {
        try {
          const conflicts = await this.scanForConflicts(userId);
          if (conflicts.length > 0) {
            results.set(userId, conflicts);
          }
        } catch (error) {
          console.error(`Error scanning user ${userId}:`, error);
        }
      }
    }

    return results;
  }

  /**
   * Analyze a specific transaction for conflicts
   */
  async analyzeTransaction(
    userId: string,
    transactionData: {
      entityName: string;
      amount: number;
      type: string;
      date: Date;
      description?: string;
    }
  ): Promise<PotentialConflict[]> {
    const conflicts: PotentialConflict[] = [];
    const monitoring = this.monitoringConfigs.get(userId);

    // Check against vendor database
    if (this.vendorDatabase.has(transactionData.entityName.toLowerCase())) {
      conflicts.push(await this.createVendorConflict(userId, transactionData));
    }

    // Check against customer database
    if (this.customerDatabase.has(transactionData.entityName.toLowerCase())) {
      conflicts.push(await this.createCustomerConflict(userId, transactionData));
    }

    // Check transaction amount threshold
    if (monitoring && transactionData.amount > monitoring.transactionThreshold) {
      conflicts.push(await this.createThresholdConflict(userId, transactionData));
    }

    // Pattern analysis
    const patternConflicts = await this.analyzeTransactionPatterns(userId, transactionData);
    conflicts.push(...patternConflicts);

    return conflicts.filter(Boolean);
  }

  /**
   * Get potential conflict by ID
   */
  async getPotentialConflict(conflictId: string): Promise<PotentialConflict | null> {
    return this.potentialConflicts.get(conflictId) || null;
  }

  /**
   * Get all potential conflicts for a user
   */
  async getUserPotentialConflicts(userId: string): Promise<PotentialConflict[]> {
    return Array.from(this.potentialConflicts.values()).filter(
      conflict => conflict.userId === userId
    );
  }

  /**
   * Get unresolved potential conflicts
   */
  async getUnresolvedConflicts(): Promise<PotentialConflict[]> {
    return Array.from(this.potentialConflicts.values()).filter(
      conflict => conflict.status === ConflictStatus.DETECTED ||
                 conflict.status === ConflictStatus.UNDER_INVESTIGATION
    );
  }

  /**
   * Investigate a potential conflict
   */
  async investigateConflict(
    conflictId: string,
    investigatorId: string,
    findings: string
  ): Promise<PotentialConflict> {
    const conflict = this.potentialConflicts.get(conflictId);
    if (!conflict) {
      throw new Error(`Conflict ${conflictId} not found`);
    }

    conflict.status = ConflictStatus.UNDER_INVESTIGATION;
    conflict.investigatedBy = investigatorId;
    conflict.investigationDate = new Date();

    // Add investigation evidence
    conflict.evidence.push({
      id: uuidv4(),
      type: EvidenceType.USER_BEHAVIOR,
      description: findings,
      source: 'manual_investigation',
      data: { investigator: investigatorId, findings },
      confidence: 90,
      createdAt: new Date()
    });

    conflict.updatedAt = new Date();
    this.potentialConflicts.set(conflictId, conflict);
    return conflict;
  }

  /**
   * Resolve a potential conflict
   */
  async resolveConflict(
    conflictId: string,
    resolutionType: ResolutionType,
    description: string,
    resolvedBy: string,
    actionTaken: string
  ): Promise<PotentialConflict> {
    const conflict = this.potentialConflicts.get(conflictId);
    if (!conflict) {
      throw new Error(`Conflict ${conflictId} not found`);
    }

    const resolution: ConflictResolution = {
      type: resolutionType,
      description,
      actionTaken,
      resolvedBy,
      resolvedDate: new Date(),
      followUpRequired: this.requiresFollowUp(resolutionType),
      followUpDate: this.requiresFollowUp(resolutionType) ? 
        this.addDays(new Date(), 30) : undefined
    };

    conflict.status = ConflictStatus.RESOLVED;
    conflict.resolution = resolution;
    conflict.updatedAt = new Date();

    this.potentialConflicts.set(conflictId, conflict);
    return conflict;
  }

  /**
   * Mark conflict as false positive
   */
  async markAsFalsePositive(
    conflictId: string,
    userId: string,
    reason: string
  ): Promise<PotentialConflict> {
    const conflict = this.potentialConflicts.get(conflictId);
    if (!conflict) {
      throw new Error(`Conflict ${conflictId} not found`);
    }

    conflict.status = ConflictStatus.FALSE_POSITIVE;
    conflict.resolution = {
      type: ResolutionType.NO_ACTION_REQUIRED,
      description: reason,
      actionTaken: 'Marked as false positive',
      resolvedBy: userId,
      resolvedDate: new Date(),
      followUpRequired: false
    };

    conflict.updatedAt = new Date();
    this.potentialConflicts.set(conflictId, conflict);
    return conflict;
  }

  /**
   * Update watchlist for entity monitoring
   */
  async updateEntityWatchlist(
    entityType: 'vendor' | 'customer' | 'competitor',
    entities: string[]
  ): Promise<void> {
    const database = this.getDatabaseForEntityType(entityType);
    database.clear();
    entities.forEach(entity => database.add(entity.toLowerCase()));
  }

  /**
   * Add entity to watchlist
   */
  async addToWatchlist(
    entityType: 'vendor' | 'customer' | 'competitor',
    entityName: string
  ): Promise<void> {
    const database = this.getDatabaseForEntityType(entityType);
    database.add(entityName.toLowerCase());
  }

  /**
   * Remove entity from watchlist
   */
  async removeFromWatchlist(
    entityType: 'vendor' | 'customer' | 'competitor',
    entityName: string
  ): Promise<void> {
    const database = this.getDatabaseForEntityType(entityType);
    database.delete(entityName.toLowerCase());
  }

  /**
   * Get detection statistics
   */
  async getDetectionStatistics(): Promise<{
    totalConflicts: number;
    unresolvedConflicts: number;
    falsePositives: number;
    resolvedConflicts: number;
    averageResolutionTime: number;
    conflictsByType: Record<ConflictType, number>;
    conflictsBySeverity: Record<ConflictSeverity, number>;
  }> {
    const conflicts = Array.from(this.potentialConflicts.values());
    const resolvedConflicts = conflicts.filter(c => c.status === ConflictStatus.RESOLVED);
    
    const totalResolutionTime = resolvedConflicts.reduce((total, conflict) => {
      if (conflict.resolution?.resolvedDate) {
        return total + (conflict.resolution.resolvedDate.getTime() - conflict.detectedDate.getTime());
      }
      return total;
    }, 0);

    const conflictsByType: Record<ConflictType, number> = {} as any;
    const conflictsBySeverity: Record<ConflictSeverity, number> = {} as any;

    conflicts.forEach(conflict => {
      conflictsByType[conflict.conflictType] = (conflictsByType[conflict.conflictType] || 0) + 1;
      conflictsBySeverity[conflict.severity] = (conflictsBySeverity[conflict.severity] || 0) + 1;
    });

    return {
      totalConflicts: conflicts.length,
      unresolvedConflicts: conflicts.filter(c => 
        c.status === ConflictStatus.DETECTED || 
        c.status === ConflictStatus.UNDER_INVESTIGATION
      ).length,
      falsePositives: conflicts.filter(c => c.status === ConflictStatus.FALSE_POSITIVE).length,
      resolvedConflicts: resolvedConflicts.length,
      averageResolutionTime: resolvedConflicts.length > 0 ? 
        totalResolutionTime / resolvedConflicts.length / (1000 * 60 * 60) : 0, // in hours
      conflictsByType,
      conflictsBySeverity
    };
  }

  // Private helper methods

  private initializeWatchlists(): void {
    // Sample vendor database
    this.vendorDatabase.add('acme corp');
    this.vendorDatabase.add('global supplies inc');
    this.vendorDatabase.add('tech solutions ltd');

    // Sample customer database
    this.customerDatabase.add('big client co');
    this.customerDatabase.add('enterprise solutions');
    this.customerDatabase.add('major customer inc');

    // Sample competitor database
    this.competitorDatabase.add('competitor corp');
    this.competitorDatabase.add('rival company');
    this.competitorDatabase.add('competing firm');
  }

  private initializePatterns(): void {
    this.suspiciousPatterns = [
      /\b(payment|consulting|advisory|board)\b/i,
      /\b(investment|equity|shares|ownership)\b/i,
      /\b(family|spouse|relative|brother|sister)\b/i,
      /\b(conflict|interest|disclosure)\b/i
    ];
  }

  private getDefaultKeywords(): string[] {
    return [
      'investment', 'equity', 'shares', 'ownership', 'board', 'director',
      'consulting', 'advisory', 'payment', 'compensation', 'vendor',
      'supplier', 'customer', 'client', 'competitor', 'family', 'spouse'
    ];
  }

  private getDefaultThreshold(monitoringType: MonitoringType): number {
    switch (monitoringType) {
      case MonitoringType.FINANCIAL_MONITORING:
        return 5000;
      case MonitoringType.TRANSACTION_MONITORING:
        return 10000;
      case MonitoringType.COMPREHENSIVE:
        return 1000;
      default:
        return 5000;
    }
  }

  private calculateNextScanDate(monitoringType: MonitoringType): Date {
    const days = {
      [MonitoringType.TRANSACTION_MONITORING]: 1,
      [MonitoringType.ENTITY_MONITORING]: 7,
      [MonitoringType.RELATIONSHIP_MONITORING]: 3,
      [MonitoringType.FINANCIAL_MONITORING]: 1,
      [MonitoringType.COMPREHENSIVE]: 1
    };

    return this.addDays(new Date(), days[monitoringType] || 1);
  }

  private async scanTransactions(
    userId: string,
    monitoring: COIMonitoring
  ): Promise<PotentialConflict[]> {
    // This would integrate with transaction systems
    // For demo, return empty array
    return [];
  }

  private async scanRelationships(
    userId: string,
    monitoring: COIMonitoring
  ): Promise<PotentialConflict[]> {
    // This would integrate with HR/organizational systems
    // For demo, return empty array
    return [];
  }

  private async scanEntityInteractions(
    userId: string,
    monitoring: COIMonitoring
  ): Promise<PotentialConflict[]> {
    const conflicts: PotentialConflict[] = [];
    
    // Check for interactions with watchlisted entities
    // This would typically integrate with email, calendar, CRM systems
    
    return conflicts;
  }

  private async scanUserBehavior(
    userId: string,
    monitoring: COIMonitoring
  ): Promise<PotentialConflict[]> {
    // This would analyze user behavior patterns
    // For demo, return empty array
    return [];
  }

  private async identifyUndisclosedConflicts(
    potentialConflicts: PotentialConflict[],
    existingDeclarations: COIDeclaration[]
  ): Promise<PotentialConflict[]> {
    const activeDeclarations = existingDeclarations.filter(
      d => d.status === DeclarationStatus.APPROVED
    );

    return potentialConflicts.filter(conflict => {
      // Check if this conflict is already disclosed
      const disclosed = activeDeclarations.some(declaration => 
        declaration.entityName.toLowerCase() === conflict.detectedEntity.toLowerCase()
      );
      
      return !disclosed;
    });
  }

  private async createVendorConflict(
    userId: string,
    transactionData: any
  ): Promise<PotentialConflict> {
    return {
      id: uuidv4(),
      userId,
      conflictType: ConflictType.VENDOR_CONFLICT,
      severity: this.calculateSeverity(transactionData.amount),
      
      detectedEntity: transactionData.entityName,
      detectedRelationship: 'vendor_transaction',
      detectionMethod: 'vendor_database_match',
      confidence: 85,
      
      evidence: [{
        id: uuidv4(),
        type: EvidenceType.TRANSACTION_DATA,
        description: `Transaction with vendor ${transactionData.entityName}`,
        source: 'transaction_system',
        data: transactionData,
        confidence: 85,
        createdAt: new Date()
      }],
      
      status: ConflictStatus.DETECTED,
      
      detectedDate: new Date(),
      firstOccurrenceDate: transactionData.date,
      lastOccurrenceDate: transactionData.date,
      
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  private async createCustomerConflict(
    userId: string,
    transactionData: any
  ): Promise<PotentialConflict> {
    return {
      id: uuidv4(),
      userId,
      conflictType: ConflictType.CUSTOMER_CONFLICT,
      severity: this.calculateSeverity(transactionData.amount),
      
      detectedEntity: transactionData.entityName,
      detectedRelationship: 'customer_transaction',
      detectionMethod: 'customer_database_match',
      confidence: 85,
      
      evidence: [{
        id: uuidv4(),
        type: EvidenceType.TRANSACTION_DATA,
        description: `Transaction with customer ${transactionData.entityName}`,
        source: 'transaction_system',
        data: transactionData,
        confidence: 85,
        createdAt: new Date()
      }],
      
      status: ConflictStatus.DETECTED,
      
      detectedDate: new Date(),
      firstOccurrenceDate: transactionData.date,
      lastOccurrenceDate: transactionData.date,
      
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  private async createThresholdConflict(
    userId: string,
    transactionData: any
  ): Promise<PotentialConflict> {
    return {
      id: uuidv4(),
      userId,
      conflictType: ConflictType.TRANSACTION_ANOMALY,
      severity: ConflictSeverity.MEDIUM,
      
      detectedEntity: transactionData.entityName,
      detectedRelationship: 'high_value_transaction',
      detectionMethod: 'threshold_analysis',
      confidence: 75,
      
      evidence: [{
        id: uuidv4(),
        type: EvidenceType.TRANSACTION_DATA,
        description: `High-value transaction exceeding threshold`,
        source: 'transaction_system',
        data: transactionData,
        confidence: 75,
        createdAt: new Date()
      }],
      
      status: ConflictStatus.DETECTED,
      
      detectedDate: new Date(),
      firstOccurrenceDate: transactionData.date,
      lastOccurrenceDate: transactionData.date,
      
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  private async analyzeTransactionPatterns(
    userId: string,
    transactionData: any
  ): Promise<PotentialConflict[]> {
    const conflicts: PotentialConflict[] = [];
    
    // Pattern analysis would go here
    // For demo, return empty array
    
    return conflicts;
  }

  private calculateSeverity(amount: number): ConflictSeverity {
    if (amount > 100000) return ConflictSeverity.CRITICAL;
    if (amount > 50000) return ConflictSeverity.HIGH;
    if (amount > 10000) return ConflictSeverity.MEDIUM;
    return ConflictSeverity.LOW;
  }

  private requiresFollowUp(resolutionType: ResolutionType): boolean {
    return [
      ResolutionType.DECLARATION_REQUIRED,
      ResolutionType.TRAINING_REQUIRED,
      ResolutionType.POLICY_UPDATE
    ].includes(resolutionType);
  }

  private getDatabaseForEntityType(entityType: string): Set<string> {
    switch (entityType) {
      case 'vendor': return this.vendorDatabase;
      case 'customer': return this.customerDatabase;
      case 'competitor': return this.competitorDatabase;
      default: throw new Error(`Unknown entity type: ${entityType}`);
    }
  }

  private addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }
}
