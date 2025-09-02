import { VendorComparison, VendorQuote, Vendor, Product } from '@apent/shared';
import { createServiceLogger } from '@apent/common';

const logger = createServiceLogger('procurement:vendorComparison');

export class VendorComparisonService {
  /**
   * Compare vendors for a specific product
   */
  async compareVendorsForProduct(
    productId: string,
    quantity: number = 1,
    requiredDate?: Date
  ): Promise<VendorComparison> {
    try {
      const product = await this.getProduct(productId);
      if (!product) {
        throw new Error(`Product not found: ${productId}`);
      }

      const vendors = await this.getVendorsForProduct(productId);
      const vendorQuotes: VendorQuote[] = [];

      for (const vendor of vendors) {
        const quote = await this.getVendorQuote(vendor, product, quantity, requiredDate);
        if (quote) {
          vendorQuotes.push(quote);
        }
      }

      // Sort by total score (descending)
      vendorQuotes.sort((a, b) => b.totalScore - a.totalScore);

      const comparison: VendorComparison = {
        productId,
        product,
        vendors: vendorQuotes,
        recommendedVendorId: vendorQuotes.length > 0 ? vendorQuotes[0].vendorId : undefined,
        recommendationReason: this.generateRecommendationReason(vendorQuotes),
        comparisonDate: new Date()
      };

      logger.info('Vendor comparison completed', {
        productId,
        vendorCount: vendorQuotes.length,
        recommendedVendor: comparison.recommendedVendorId
      });

      return comparison;
    } catch (error) {
      logger.error('Vendor comparison failed', { error, productId });
      throw error;
    }
  }

  /**
   * Compare multiple vendors for a list of products
   */
  async compareVendorsForProducts(
    productRequests: Array<{ productId: string; quantity: number; requiredDate?: Date }>
  ): Promise<VendorComparison[]> {
    const comparisons: VendorComparison[] = [];

    for (const request of productRequests) {
      try {
        const comparison = await this.compareVendorsForProduct(
          request.productId,
          request.quantity,
          request.requiredDate
        );
        comparisons.push(comparison);
      } catch (error) {
        logger.error('Failed to compare vendors for product', {
          error,
          productId: request.productId
        });
      }
    }

    return comparisons;
  }

  /**
   * Get vendor quote with scoring
   */
  private async getVendorQuote(
    vendor: Vendor,
    product: Product,
    quantity: number,
    requiredDate?: Date
  ): Promise<VendorQuote | null> {
    try {
      // Simulate quote retrieval (in real implementation, this might call vendor APIs)
      const basePrice = product.basePrice || 0;
      const vendorMultiplier = this.getVendorPriceMultiplier(vendor);
      const unitPrice = basePrice * vendorMultiplier;
      
      // Calculate minimum quantity based on vendor
      const minimumQuantity = this.getMinimumQuantity(vendor, product);
      
      // Calculate lead time
      const leadTimeDays = this.calculateLeadTime(vendor, product, quantity);
      
      // Check if vendor can meet required date
      const canMeetDate = !requiredDate || 
        new Date(Date.now() + leadTimeDays * 24 * 60 * 60 * 1000) <= requiredDate;

      if (!canMeetDate) {
        return null; // Vendor cannot meet requirement
      }

      // Calculate scores
      const scores = this.calculateVendorScores(vendor, unitPrice, leadTimeDays, basePrice);
      const totalScore = this.calculateTotalScore(scores);

      const quote: VendorQuote = {
        vendorId: vendor.id,
        vendor,
        unitPrice,
        minimumQuantity,
        leadTimeDays,
        paymentTerms: vendor.paymentTerms || 30,
        totalScore,
        scores,
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        notes: this.generateQuoteNotes(vendor, scores)
      };

      return quote;
    } catch (error) {
      logger.error('Failed to get vendor quote', {
        error,
        vendorId: vendor.id,
        productId: product.id
      });
      return null;
    }
  }

  /**
   * Calculate vendor scores across multiple criteria
   */
  private calculateVendorScores(
    vendor: Vendor,
    unitPrice: number,
    leadTimeDays: number,
    basePrice: number
  ): VendorQuote['scores'] {
    // Price score (lower price = higher score)
    const priceRatio = basePrice > 0 ? basePrice / unitPrice : 1;
    const priceScore = Math.min(100, Math.max(0, priceRatio * 50));

    // Quality score based on vendor rating
    const qualityScore = (vendor.rating || 3) * 20; // Convert 0-5 rating to 0-100

    // Delivery score (shorter lead time = higher score)
    const deliveryScore = Math.min(100, Math.max(0, 100 - leadTimeDays * 5));

    // Service score based on vendor type and status
    let serviceScore = 70; // Base score
    if (vendor.status === 'active') serviceScore += 20;
    if (vendor.vendorType === 'supplier') serviceScore += 10;

    // Compliance score based on certifications
    const certificationCount = Array.isArray(vendor.certifications) ? vendor.certifications.length : 0;
    const complianceScore = Math.min(100, 60 + certificationCount * 10);

    return {
      price: Math.round(priceScore),
      quality: Math.round(qualityScore),
      delivery: Math.round(deliveryScore),
      service: Math.round(serviceScore),
      compliance: Math.round(complianceScore)
    };
  }

  /**
   * Calculate total weighted score
   */
  private calculateTotalScore(scores: VendorQuote['scores']): number {
    const weights = {
      price: 0.30,      // 30% weight
      quality: 0.25,    // 25% weight
      delivery: 0.20,   // 20% weight
      service: 0.15,    // 15% weight
      compliance: 0.10  // 10% weight
    };

    const totalScore = 
      scores.price * weights.price +
      scores.quality * weights.quality +
      scores.delivery * weights.delivery +
      scores.service * weights.service +
      scores.compliance * weights.compliance;

    return Math.round(totalScore);
  }

  /**
   * Get vendor price multiplier based on vendor characteristics
   */
  private getVendorPriceMultiplier(vendor: Vendor): number {
    let multiplier = 1.0;

    // Adjust based on vendor type
    switch (vendor.vendorType) {
      case 'manufacturer':
        multiplier *= 0.9; // 10% discount for manufacturers
        break;
      case 'contractor':
        multiplier *= 1.1; // 10% premium for contractors
        break;
      case 'service_provider':
        multiplier *= 1.05; // 5% premium for service providers
        break;
    }

    // Adjust based on vendor rating
    if (vendor.rating) {
      if (vendor.rating >= 4.5) multiplier *= 1.05; // Premium for excellent vendors
      else if (vendor.rating <= 2.5) multiplier *= 0.95; // Discount for poor vendors
    }

    // Random variation to simulate market dynamics
    multiplier *= (0.95 + Math.random() * 0.1); // ±5% variation

    return multiplier;
  }

  /**
   * Calculate minimum quantity for vendor
   */
  private getMinimumQuantity(vendor: Vendor, product: Product): number {
    // Base minimum quantity
    let minQty = 1;

    // Adjust based on vendor type
    switch (vendor.vendorType) {
      case 'manufacturer':
        minQty = 10; // Manufacturers prefer larger orders
        break;
      case 'contractor':
        minQty = 1; // Contractors more flexible
        break;
    }

    // Consider product characteristics
    if (product.unitOfMeasure === 'case' || product.unitOfMeasure === 'box') {
      minQty = Math.max(minQty, 5);
    }

    return minQty;
  }

  /**
   * Calculate lead time in days
   */
  private calculateLeadTime(vendor: Vendor, product: Product, quantity: number): number {
    let leadTime = product.leadTimeDays || 7; // Default 7 days

    // Adjust based on vendor type
    switch (vendor.vendorType) {
      case 'manufacturer':
        leadTime += 3; // Manufacturers need more time
        break;
      case 'contractor':
        leadTime += 5; // Contractors need even more time
        break;
    }

    // Adjust based on quantity
    if (quantity > 100) leadTime += 2;
    if (quantity > 1000) leadTime += 5;

    // Add some randomness
    leadTime += Math.floor(Math.random() * 3); // 0-2 days variation

    return Math.max(1, leadTime);
  }

  /**
   * Generate recommendation reason
   */
  private generateRecommendationReason(quotes: VendorQuote[]): string {
    if (quotes.length === 0) {
      return 'No vendors available';
    }

    const topQuote = quotes[0];
    const reasons: string[] = [];

    if (topQuote.scores.price >= 80) {
      reasons.push('best price');
    }
    if (topQuote.scores.quality >= 80) {
      reasons.push('high quality rating');
    }
    if (topQuote.scores.delivery >= 80) {
      reasons.push('fast delivery');
    }
    if (topQuote.scores.service >= 80) {
      reasons.push('excellent service');
    }

    if (reasons.length === 0) {
      reasons.push('best overall score');
    }

    return `Recommended based on ${reasons.join(', ')}`;
  }

  /**
   * Generate quote notes
   */
  private generateQuoteNotes(vendor: Vendor, scores: VendorQuote['scores']): string {
    const notes: string[] = [];

    if (scores.price < 50) {
      notes.push('Higher than average pricing');
    }
    if (scores.delivery < 60) {
      notes.push('Longer lead times');
    }
    if (scores.quality >= 90) {
      notes.push('Premium quality vendor');
    }
    if (vendor.status === 'active' && vendor.rating && vendor.rating >= 4) {
      notes.push('Highly rated vendor');
    }

    return notes.join('. ');
  }

  /**
   * Mock data access methods
   */
  private async getProduct(productId: string): Promise<Product | null> {
    // Mock implementation - would query database
    return {
      id: productId,
      sku: 'PROD-001',
      name: 'Sample Product',
      productType: 'physical',
      status: 'active',
      basePrice: 100,
      unitOfMeasure: 'each',
      isTrackable: true,
      leadTimeDays: 7,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  private async getVendorsForProduct(productId: string): Promise<Vendor[]> {
    // Mock implementation - would query database for vendors who supply this product
    return [
      {
        id: 'vendor-001',
        vendorCode: 'VEN001',
        name: 'Premium Supplier Co.',
        vendorType: 'supplier',
        status: 'active',
        rating: 4.5,
        paymentTerms: 30,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'vendor-002',
        vendorCode: 'VEN002',
        name: 'Budget Manufacturing',
        vendorType: 'manufacturer',
        status: 'active',
        rating: 3.8,
        paymentTerms: 45,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'vendor-003',
        vendorCode: 'VEN003',
        name: 'Quality Service Provider',
        vendorType: 'service_provider',
        status: 'active',
        rating: 4.2,
        paymentTerms: 15,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];
  }
}
