import { ReorderSuggestion, Product, Vendor } from '@apent/shared';
import { createServiceLogger } from '@apent/common';
import * as cron from 'node-cron';

const logger = createServiceLogger('procurement:reorderService');

export class ReorderService {
  private isRunning = false;

  /**
   * Start automated reorder check (runs daily at 6 AM)
   */
  startAutomatedReorderCheck(): void {
    // Schedule daily reorder check at 6:00 AM
    cron.schedule('0 6 * * *', async () => {
      logger.info('Starting automated reorder check');
      try {
        await this.generateReorderSuggestions();
      } catch (error) {
        logger.error('Automated reorder check failed', { error });
      }
    });

    logger.info('Automated reorder check scheduled for 6:00 AM daily');
  }

  /**
   * Generate reorder suggestions for all products below threshold
   */
  async generateReorderSuggestions(): Promise<ReorderSuggestion[]> {
    if (this.isRunning) {
      logger.warn('Reorder check already running, skipping');
      return [];
    }

    this.isRunning = true;
    
    try {
      const products = await this.getProductsBelowThreshold();
      const suggestions: ReorderSuggestion[] = [];

      for (const product of products) {
        try {
          const suggestion = await this.createReorderSuggestion(product);
          if (suggestion) {
            suggestions.push(suggestion);
          }
        } catch (error) {
          logger.error('Failed to create reorder suggestion', {
            error,
            productId: product.id
          });
        }
      }

      // Save suggestions to database
      await this.saveReorderSuggestions(suggestions);

      logger.info('Reorder suggestions generated', {
        totalProducts: products.length,
        suggestionsCreated: suggestions.length
      });

      return suggestions;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Get reorder suggestions for a specific product
   */
  async getReorderSuggestionsForProduct(productId: string): Promise<ReorderSuggestion[]> {
    try {
      const product = await this.getProduct(productId);
      if (!product) {
        throw new Error(`Product not found: ${productId}`);
      }

      const suggestion = await this.createReorderSuggestion(product);
      return suggestion ? [suggestion] : [];
    } catch (error) {
      logger.error('Failed to get reorder suggestions for product', {
        error,
        productId
      });
      throw error;
    }
  }

  /**
   * Create reorder suggestion for a product
   */
  private async createReorderSuggestion(product: Product): Promise<ReorderSuggestion | null> {
    const currentStock = product.currentStockLevel || 0;
    const reorderThreshold = product.reorderThreshold || product.minimumStockLevel || 10;
    const reorderQuantity = product.reorderQuantity || 50;

    // Check if reorder is needed
    if (currentStock > reorderThreshold) {
      return null; // No reorder needed
    }

    // Calculate urgency
    const urgency = this.calculateUrgency(currentStock, reorderThreshold, product);
    
    // Get historical usage data
    const historicalUsage = await this.getHistoricalUsage(product.id);
    
    // Calculate suggested quantity based on usage patterns
    const suggestedQuantity = this.calculateSuggestedQuantity(
      product,
      historicalUsage,
      currentStock
    );

    // Get recommended vendor
    const recommendedVendor = await this.getRecommendedVendor(product.id);
    
    // Estimate cost
    const estimatedCost = suggestedQuantity * (product.basePrice || 0);
    
    // Calculate days until stockout
    const daysUntilStockout = this.calculateDaysUntilStockout(
      currentStock,
      historicalUsage
    );

    // Generate reason
    const reason = this.generateReorderReason(
      currentStock,
      reorderThreshold,
      urgency,
      daysUntilStockout
    );

    const suggestion: ReorderSuggestion = {
      id: crypto.randomUUID(),
      productId: product.id,
      product,
      currentStock,
      reorderThreshold,
      suggestedQuantity,
      urgency,
      estimatedCost,
      recommendedVendorId: recommendedVendor?.id,
      recommendedVendor: recommendedVendor || undefined,
      reason,
      daysUntilStockout,
      historicalUsage,
      createdAt: new Date(),
      status: 'pending'
    };

    logger.info('Reorder suggestion created', {
      productId: product.id,
      currentStock,
      suggestedQuantity,
      urgency
    });

    return suggestion;
  }

  /**
   * Calculate urgency level based on stock levels and usage
   */
  private calculateUrgency(
    currentStock: number,
    reorderThreshold: number,
    product: Product
  ): 'low' | 'medium' | 'high' | 'critical' {
    const stockRatio = currentStock / reorderThreshold;

    if (stockRatio <= 0.1) {
      return 'critical'; // Stock critically low (≤10% of threshold)
    } else if (stockRatio <= 0.3) {
      return 'high'; // Stock very low (≤30% of threshold)
    } else if (stockRatio <= 0.5) {
      return 'medium'; // Stock low (≤50% of threshold)
    } else {
      return 'low'; // Stock approaching threshold
    }
  }

  /**
   * Calculate suggested reorder quantity
   */
  private calculateSuggestedQuantity(
    product: Product,
    historicalUsage: number[],
    currentStock: number
  ): number {
    // Base quantity from product settings
    const baseQuantity = product.reorderQuantity || 50;
    
    // Calculate average monthly usage
    const avgMonthlyUsage = historicalUsage.length > 0 
      ? historicalUsage.reduce((sum, usage) => sum + usage, 0) / historicalUsage.length
      : 10; // Default assumption

    // Calculate max monthly usage
    const maxMonthlyUsage = historicalUsage.length > 0
      ? Math.max(...historicalUsage)
      : avgMonthlyUsage * 1.5;

    // Consider lead time (assume 2 months of stock)
    const leadTimeBuffer = Math.ceil(avgMonthlyUsage * 2);
    
    // Consider safety stock (20% of average usage)
    const safetyStock = Math.ceil(avgMonthlyUsage * 0.2);
    
    // Calculate total suggested quantity
    const totalNeeded = leadTimeBuffer + safetyStock - currentStock;
    
    // Use the larger of base quantity or calculated need
    let suggestedQuantity = Math.max(baseQuantity, totalNeeded);
    
    // Round to reasonable batch sizes
    if (suggestedQuantity < 10) {
      suggestedQuantity = Math.ceil(suggestedQuantity / 5) * 5; // Round to 5s
    } else if (suggestedQuantity < 100) {
      suggestedQuantity = Math.ceil(suggestedQuantity / 10) * 10; // Round to 10s
    } else {
      suggestedQuantity = Math.ceil(suggestedQuantity / 25) * 25; // Round to 25s
    }

    return Math.max(1, suggestedQuantity);
  }

  /**
   * Calculate days until stockout
   */
  private calculateDaysUntilStockout(
    currentStock: number,
    historicalUsage: number[]
  ): number | undefined {
    if (historicalUsage.length === 0 || currentStock <= 0) {
      return undefined;
    }

    // Calculate average daily usage from monthly data
    const avgMonthlyUsage = historicalUsage.reduce((sum, usage) => sum + usage, 0) / historicalUsage.length;
    const avgDailyUsage = avgMonthlyUsage / 30;

    if (avgDailyUsage <= 0) {
      return undefined;
    }

    return Math.floor(currentStock / avgDailyUsage);
  }

  /**
   * Generate human-readable reason for reorder
   */
  private generateReorderReason(
    currentStock: number,
    reorderThreshold: number,
    urgency: string,
    daysUntilStockout?: number
  ): string {
    const stockPercentage = Math.round((currentStock / reorderThreshold) * 100);
    
    let reason = `Stock level (${currentStock}) is below reorder threshold (${reorderThreshold})`;
    
    if (daysUntilStockout !== undefined) {
      if (daysUntilStockout <= 7) {
        reason += `. Estimated stockout in ${daysUntilStockout} days`;
      } else if (daysUntilStockout <= 30) {
        reason += `. Estimated stockout in ${daysUntilStockout} days`;
      }
    }

    switch (urgency) {
      case 'critical':
        reason += '. CRITICAL: Immediate action required';
        break;
      case 'high':
        reason += '. HIGH priority: Order soon to avoid stockout';
        break;
      case 'medium':
        reason += '. MEDIUM priority: Plan to reorder within a week';
        break;
      case 'low':
        reason += '. LOW priority: Monitor and plan reorder';
        break;
    }

    return reason;
  }

  /**
   * Get recommended vendor for a product
   */
  private async getRecommendedVendor(productId: string): Promise<Vendor | null> {
    // This would integrate with the vendor comparison service
    const vendors = await this.getVendorsForProduct(productId);
    
    if (vendors.length === 0) {
      return null;
    }

    // Simple recommendation: highest rated active vendor
    const activeVendors = vendors.filter(v => v.status === 'active');
    if (activeVendors.length === 0) {
      return vendors[0];
    }

    return activeVendors.reduce((best, current) => 
      (current.rating || 0) > (best.rating || 0) ? current : best
    );
  }

  /**
   * Approve reorder suggestion and create purchase order
   */
  async approveReorderSuggestion(
    suggestionId: string,
    approverId: string,
    adjustedQuantity?: number
  ): Promise<{ success: boolean; purchaseOrderId?: string }> {
    try {
      const suggestion = await this.getReorderSuggestion(suggestionId);
      if (!suggestion) {
        throw new Error('Reorder suggestion not found');
      }

      if (suggestion.status !== 'pending') {
        throw new Error('Reorder suggestion is not pending');
      }

      const quantity = adjustedQuantity || suggestion.suggestedQuantity;
      
      // Create purchase order (this would integrate with PO service)
      const purchaseOrderId = await this.createPurchaseOrderFromSuggestion(
        suggestion,
        quantity,
        approverId
      );

      // Update suggestion status
      await this.updateReorderSuggestionStatus(suggestionId, 'approved');

      logger.info('Reorder suggestion approved', {
        suggestionId,
        approverId,
        purchaseOrderId,
        quantity
      });

      return {
        success: true,
        purchaseOrderId
      };
    } catch (error) {
      logger.error('Failed to approve reorder suggestion', {
        error,
        suggestionId,
        approverId
      });
      throw error;
    }
  }

  /**
   * Dismiss reorder suggestion
   */
  async dismissReorderSuggestion(
    suggestionId: string,
    userId: string,
    reason?: string
  ): Promise<void> {
    try {
      await this.updateReorderSuggestionStatus(suggestionId, 'dismissed');
      
      logger.info('Reorder suggestion dismissed', {
        suggestionId,
        userId,
        reason
      });
    } catch (error) {
      logger.error('Failed to dismiss reorder suggestion', {
        error,
        suggestionId
      });
      throw error;
    }
  }

  /**
   * Mock database operations
   */
  private async getProductsBelowThreshold(): Promise<Product[]> {
    // Mock implementation - would query database
    return [];
  }

  private async getProduct(productId: string): Promise<Product | null> {
    // Mock implementation
    return null;
  }

  private async getHistoricalUsage(productId: string): Promise<number[]> {
    // Mock implementation - would return last 12 months of usage data
    return [45, 52, 38, 61, 47, 55, 42, 58, 49, 53, 44, 51];
  }

  private async getVendorsForProduct(productId: string): Promise<Vendor[]> {
    // Mock implementation
    return [];
  }

  private async saveReorderSuggestions(suggestions: ReorderSuggestion[]): Promise<void> {
    // Mock implementation
    logger.info('Reorder suggestions saved', { count: suggestions.length });
  }

  private async getReorderSuggestion(suggestionId: string): Promise<ReorderSuggestion | null> {
    // Mock implementation
    return null;
  }

  private async updateReorderSuggestionStatus(
    suggestionId: string,
    status: ReorderSuggestion['status']
  ): Promise<void> {
    // Mock implementation
    logger.info('Reorder suggestion status updated', { suggestionId, status });
  }

  private async createPurchaseOrderFromSuggestion(
    suggestion: ReorderSuggestion,
    quantity: number,
    approverId: string
  ): Promise<string> {
    // Mock implementation - would create actual PO
    const poId = crypto.randomUUID();
    logger.info('Purchase order created from reorder suggestion', {
      poId,
      suggestionId: suggestion.id,
      quantity
    });
    return poId;
  }
}
