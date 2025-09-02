import { createServiceLogger } from '@apent/common';
import { 
  FIFOConsumption, 
  FIFOAllocation, 
  InventoryBatch, 
  Product,
  InventoryAlert
} from '@apent/shared';
import { InsufficientStockError, BatchExpiredError } from '../middleware/errorHandler';

const logger = createServiceLogger('inventory-fifo');

export interface AllocationRequest {
  productId: string;
  requestedQuantity: number;
  locationCode?: string;
  preferredBatches?: string[];
  maxBatches?: number;
  excludeExpiredBatches?: boolean;
  minShelfLifeDays?: number;
  reservationId?: string;
}

export interface BatchAvailability {
  batchId: string;
  batchNumber: string;
  availableQuantity: number;
  unitCost: number;
  expiryDate?: Date;
  daysToExpiry?: number;
  locationCode: string;
  receivedDate: Date;
  qualityGrade?: string;
  status: string;
}

export class FIFOAllocationService {
  
  /**
   * Allocate stock using FIFO (First In, First Out) logic
   */
  async allocateStock(request: AllocationRequest): Promise<FIFOConsumption> {
    logger.info('Starting FIFO stock allocation', { 
      productId: request.productId, 
      requestedQuantity: request.requestedQuantity 
    });

    try {
      // Get available batches for the product
      const availableBatches = await this.getAvailableBatches(request);
      
      if (availableBatches.length === 0) {
        throw new InsufficientStockError(
          `No available batches found for product ${request.productId}`,
          { productId: request.productId, requestedQuantity: request.requestedQuantity }
        );
      }

      // Calculate total available quantity
      const totalAvailable = availableBatches.reduce((sum, batch) => sum + batch.availableQuantity, 0);
      
      if (totalAvailable < request.requestedQuantity) {
        throw new InsufficientStockError(
          `Insufficient stock available. Requested: ${request.requestedQuantity}, Available: ${totalAvailable}`,
          { 
            productId: request.productId,
            requestedQuantity: request.requestedQuantity,
            availableQuantity: totalAvailable,
            shortfall: request.requestedQuantity - totalAvailable
          }
        );
      }

      // Sort batches for FIFO allocation
      const sortedBatches = this.sortBatchesForFIFO(availableBatches, request);
      
      // Allocate quantities using FIFO logic
      const allocations = this.performFIFOAllocation(sortedBatches, request.requestedQuantity, request.maxBatches);
      
      // Generate warnings for expiry and other issues
      const warnings = this.generateAllocationWarnings(allocations, request);
      
      const consumption: FIFOConsumption = {
        productId: request.productId,
        requestedQuantity: request.requestedQuantity,
        allocations,
        totalAllocated: allocations.reduce((sum, alloc) => sum + alloc.allocatedQuantity, 0),
        shortfall: 0,
        estimatedCost: allocations.reduce((sum, alloc) => sum + alloc.totalCost, 0),
        currency: 'INR', // Should come from configuration
        warnings
      };

      logger.info('FIFO allocation completed successfully', {
        productId: request.productId,
        requestedQuantity: request.requestedQuantity,
        totalAllocated: consumption.totalAllocated,
        batchCount: allocations.length,
        estimatedCost: consumption.estimatedCost
      });

      return consumption;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      logger.error('Failed to allocate stock using FIFO', {
        productId: request.productId,
        requestedQuantity: request.requestedQuantity,
        error: errorMessage
      });
      throw error;
    }
  }

  /**
   * Get available batches for a product based on filters
   */
  private async getAvailableBatches(request: AllocationRequest): Promise<BatchAvailability[]> {
    // Mock implementation - replace with actual database query
    const mockBatches: BatchAvailability[] = [
      {
        batchId: 'batch-001',
        batchNumber: 'B2024-001',
        availableQuantity: 100,
        unitCost: 10.50,
        expiryDate: new Date('2025-12-31'),
        daysToExpiry: this.calculateDaysToExpiry(new Date('2025-12-31')),
        locationCode: 'A-01-01',
        receivedDate: new Date('2024-01-15'),
        qualityGrade: 'A',
        status: 'active'
      },
      {
        batchId: 'batch-002',
        batchNumber: 'B2024-002',
        availableQuantity: 75,
        unitCost: 10.25,
        expiryDate: new Date('2025-06-30'),
        daysToExpiry: this.calculateDaysToExpiry(new Date('2025-06-30')),
        locationCode: 'A-01-02',
        receivedDate: new Date('2024-02-01'),
        qualityGrade: 'A',
        status: 'active'
      },
      {
        batchId: 'batch-003',
        batchNumber: 'B2024-003',
        availableQuantity: 50,
        unitCost: 10.75,
        expiryDate: new Date('2025-03-31'),
        daysToExpiry: this.calculateDaysToExpiry(new Date('2025-03-31')),
        locationCode: 'A-02-01',
        receivedDate: new Date('2024-03-01'),
        qualityGrade: 'B',
        status: 'active'
      }
    ];

    // Apply filters
    let filteredBatches = mockBatches.filter(batch => batch.status === 'active');

    // Filter by location if specified
    if (request.locationCode) {
      filteredBatches = filteredBatches.filter(batch => 
        batch.locationCode.startsWith(request.locationCode!)
      );
    }

    // Filter expired batches if required
    if (request.excludeExpiredBatches !== false) {
      const now = new Date();
      filteredBatches = filteredBatches.filter(batch => 
        !batch.expiryDate || batch.expiryDate > now
      );
    }

    // Filter by minimum shelf life
    if (request.minShelfLifeDays) {
      filteredBatches = filteredBatches.filter(batch => 
        !batch.daysToExpiry || batch.daysToExpiry >= request.minShelfLifeDays!
      );
    }

    // Filter by preferred batches
    if (request.preferredBatches && request.preferredBatches.length > 0) {
      const preferredSet = new Set(request.preferredBatches);
      filteredBatches = filteredBatches.filter(batch => 
        preferredSet.has(batch.batchId)
      );
    }

    return filteredBatches;
  }

  /**
   * Sort batches for FIFO allocation
   */
  private sortBatchesForFIFO(batches: BatchAvailability[], request: AllocationRequest): BatchAvailability[] {
    return batches.sort((a, b) => {
      // Primary sort: Received date (FIFO - earliest first)
      const dateCompare = a.receivedDate.getTime() - b.receivedDate.getTime();
      if (dateCompare !== 0) return dateCompare;
      
      // Secondary sort: Expiry date (nearest expiry first to avoid waste)
      if (a.expiryDate && b.expiryDate) {
        const expiryCompare = a.expiryDate.getTime() - b.expiryDate.getTime();
        if (expiryCompare !== 0) return expiryCompare;
      }
      
      // Tertiary sort: Quality grade (A > B > C)
      const qualityOrder = { 'A': 1, 'B': 2, 'C': 3 };
      const aQuality = qualityOrder[a.qualityGrade as keyof typeof qualityOrder] || 4;
      const bQuality = qualityOrder[b.qualityGrade as keyof typeof qualityOrder] || 4;
      
      return aQuality - bQuality;
    });
  }

  /**
   * Perform the actual FIFO allocation
   */
  private performFIFOAllocation(
    sortedBatches: BatchAvailability[], 
    requestedQuantity: number, 
    maxBatches?: number
  ): FIFOAllocation[] {
    const allocations: FIFOAllocation[] = [];
    let remainingQuantity = requestedQuantity;
    let batchCount = 0;

    for (const batch of sortedBatches) {
      if (remainingQuantity <= 0) break;
      if (maxBatches && batchCount >= maxBatches) break;

      const allocatedQuantity = Math.min(remainingQuantity, batch.availableQuantity);
      
      allocations.push({
        batchId: batch.batchId,
        batchNumber: batch.batchNumber,
        allocatedQuantity,
        unitCost: batch.unitCost,
        totalCost: allocatedQuantity * batch.unitCost,
        expiryDate: batch.expiryDate,
        daysToExpiry: batch.daysToExpiry,
        locationCode: batch.locationCode,
        receivedDate: batch.receivedDate,
        qualityGrade: batch.qualityGrade
      });

      remainingQuantity -= allocatedQuantity;
      batchCount++;
    }

    return allocations;
  }

  /**
   * Generate warnings for the allocation
   */
  private generateAllocationWarnings(allocations: FIFOAllocation[], request: AllocationRequest): string[] {
    const warnings: string[] = [];

    // Check for expiring batches
    const nearExpiryThreshold = 30; // days
    const expiringAllocations = allocations.filter(alloc => 
      alloc.daysToExpiry && alloc.daysToExpiry <= nearExpiryThreshold
    );

    if (expiringAllocations.length > 0) {
      const totalExpiringQuantity = expiringAllocations.reduce((sum, alloc) => sum + alloc.allocatedQuantity, 0);
      warnings.push(
        `${totalExpiringQuantity} units from ${expiringAllocations.length} batch(es) will expire within ${nearExpiryThreshold} days`
      );
    }

    // Check for multiple quality grades
    const qualityGrades = new Set(allocations.map(alloc => alloc.qualityGrade).filter(Boolean));
    if (qualityGrades.size > 1) {
      warnings.push(`Allocation includes multiple quality grades: ${Array.from(qualityGrades).join(', ')}`);
    }

    // Check for large number of batches
    if (allocations.length > 5) {
      warnings.push(`Allocation spans ${allocations.length} batches, which may complicate handling`);
    }

    // Check for cost variance
    const costs = allocations.map(alloc => alloc.unitCost);
    const minCost = Math.min(...costs);
    const maxCost = Math.max(...costs);
    const costVariance = ((maxCost - minCost) / minCost) * 100;
    
    if (costVariance > 10) { // 10% variance threshold
      warnings.push(`Unit cost varies by ${costVariance.toFixed(1)}% across batches ($${minCost.toFixed(2)} - $${maxCost.toFixed(2)})`);
    }

    return warnings;
  }

  /**
   * Calculate days to expiry
   */
  private calculateDaysToExpiry(expiryDate: Date): number {
    const now = new Date();
    const diffTime = expiryDate.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  /**
   * Reserve stock for future allocation
   */
  async reserveStock(request: AllocationRequest & { reservationReference: string }): Promise<string> {
    logger.info('Reserving stock', {
      productId: request.productId,
      quantity: request.requestedQuantity,
      reference: request.reservationReference
    });

    // Check availability first
    const consumption = await this.allocateStock(request);
    
    if (consumption.shortfall > 0) {
      throw new InsufficientStockError(
        `Cannot reserve ${request.requestedQuantity} units. Shortfall: ${consumption.shortfall}`,
        { productId: request.productId, shortfall: consumption.shortfall }
      );
    }

    // Mock reservation - replace with actual database logic
    const reservationId = `RES-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    logger.info('Stock reserved successfully', {
      reservationId,
      productId: request.productId,
      quantity: request.requestedQuantity,
      allocations: consumption.allocations.length
    });

    return reservationId;
  }

  /**
   * Release reserved stock
   */
  async releaseReservation(reservationId: string, quantity?: number, reason?: string): Promise<void> {
    logger.info('Releasing stock reservation', {
      reservationId,
      quantity,
      reason
    });

    // Mock implementation - replace with actual database logic
    // This would update the reservation status and make stock available again
    
    logger.info('Stock reservation released successfully', { reservationId });
  }

  /**
   * Get batch consumption recommendations for efficient stock usage
   */
  async getBatchConsumptionRecommendations(productId: string): Promise<{
    productId: string;
    recommendations: Array<{
      batchId: string;
      batchNumber: string;
      recommendedAction: 'consume_first' | 'monitor' | 'extend_life' | 'quality_check';
      priority: 'high' | 'medium' | 'low';
      reason: string;
      quantity: number;
      daysToExpiry?: number;
    }>;
  }> {
    const availableBatches = await this.getAvailableBatches({ 
      productId, 
      requestedQuantity: 1, 
      excludeExpiredBatches: false 
    });

    const recommendations = availableBatches.map(batch => {
      let recommendedAction: 'consume_first' | 'monitor' | 'extend_life' | 'quality_check' = 'monitor';
      let priority: 'high' | 'medium' | 'low' = 'low';
      let reason = '';

      const daysToExpiry = batch.daysToExpiry || 0;

      if (daysToExpiry <= 0) {
        recommendedAction = 'quality_check';
        priority = 'high';
        reason = 'Batch has expired and requires quality check before disposal';
      } else if (daysToExpiry <= 7) {
        recommendedAction = 'consume_first';
        priority = 'high';
        reason = `Expires in ${daysToExpiry} days - consume immediately`;
      } else if (daysToExpiry <= 30) {
        recommendedAction = 'consume_first';
        priority = 'medium';
        reason = `Expires in ${daysToExpiry} days - prioritize for consumption`;
      } else if (batch.qualityGrade === 'C') {
        recommendedAction = 'consume_first';
        priority = 'medium';
        reason = 'Lower quality grade - consume before higher grades';
      }

      return {
        batchId: batch.batchId,
        batchNumber: batch.batchNumber,
        recommendedAction,
        priority,
        reason,
        quantity: batch.availableQuantity,
        daysToExpiry
      };
    });

    // Sort by priority and days to expiry
    recommendations.sort((a, b) => {
      const priorityOrder = { 'high': 1, 'medium': 2, 'low': 3 };
      const priorityCompare = priorityOrder[a.priority] - priorityOrder[b.priority];
      if (priorityCompare !== 0) return priorityCompare;
      
      return (a.daysToExpiry || Infinity) - (b.daysToExpiry || Infinity);
    });

    return {
      productId,
      recommendations
    };
  }
}
