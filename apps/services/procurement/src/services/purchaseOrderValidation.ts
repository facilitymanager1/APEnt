import { Pool } from 'pg';
import { logger } from '@apent/common';
import { PurchaseOrder, PurchaseOrderItem, Vendor, Product } from '@apent/shared';

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  metadata?: any;
}

export interface ValidationError {
  code: string;
  message: string;
  field?: string;
  details?: any;
  severity: 'error' | 'critical';
}

export interface ValidationWarning {
  code: string;
  message: string;
  field?: string;
  details?: any;
  severity: 'warning' | 'info';
}

export interface BusinessRules {
  maxOrderAmount: number;
  maxItemsPerOrder: number;
  requireBudgetValidation: boolean;
  requireSecondaryApprovalThreshold: number;
  allowEmergencyOverride: boolean;
  vendorBlacklistCheck: boolean;
  duplicateOrderCheck: boolean;
  inventoryValidation: boolean;
}

export class PurchaseOrderValidationService {
  private db: Pool;
  private businessRules: BusinessRules;

  constructor() {
    this.db = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    this.businessRules = {
      maxOrderAmount: parseFloat(process.env.MAX_PO_AMOUNT || '1000000'),
      maxItemsPerOrder: parseInt(process.env.MAX_PO_ITEMS || '50'),
      requireBudgetValidation: process.env.REQUIRE_BUDGET_VALIDATION === 'true',
      requireSecondaryApprovalThreshold: parseFloat(process.env.SECONDARY_APPROVAL_THRESHOLD || '10000'),
      allowEmergencyOverride: process.env.ALLOW_EMERGENCY_OVERRIDE === 'true',
      vendorBlacklistCheck: process.env.VENDOR_BLACKLIST_CHECK !== 'false',
      duplicateOrderCheck: process.env.DUPLICATE_ORDER_CHECK !== 'false',
      inventoryValidation: process.env.INVENTORY_VALIDATION === 'true'
    };
  }

  /**
   * Comprehensive purchase order validation
   */
  async validatePurchaseOrder(
    orderData: any, 
    userId: string, 
    skipBusinessRules: boolean = false
  ): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const metadata: any = {};

    try {
      logger.info('Starting purchase order validation', {
        userId,
        vendorId: orderData.vendorId,
        itemCount: orderData.items?.length,
        totalAmount: this.calculateTotalAmount(orderData.items || [])
      });

      // Step 1: Schema validation
      const schemaValidation = await this.validateSchema(orderData);
      errors.push(...schemaValidation.errors);
      warnings.push(...schemaValidation.warnings);

      // Step 2: Business rules validation (unless skipped)
      if (!skipBusinessRules) {
        const businessValidation = await this.validateBusinessRules(orderData, userId);
        errors.push(...businessValidation.errors);
        warnings.push(...businessValidation.warnings);
        metadata.businessRules = businessValidation.metadata;
      }

      // Step 3: Vendor validation
      const vendorValidation = await this.validateVendor(orderData.vendorId);
      errors.push(...vendorValidation.errors);
      warnings.push(...vendorValidation.warnings);
      metadata.vendor = vendorValidation.metadata;

      // Step 4: Items validation
      const itemsValidation = await this.validateItems(orderData.items || []);
      errors.push(...itemsValidation.errors);
      warnings.push(...itemsValidation.warnings);
      metadata.items = itemsValidation.metadata;

      // Step 5: Financial validation
      const financialValidation = await this.validateFinancials(orderData, userId);
      errors.push(...financialValidation.errors);
      warnings.push(...financialValidation.warnings);
      metadata.financial = financialValidation.metadata;

      // Step 6: Compliance validation
      const complianceValidation = await this.validateCompliance(orderData, userId);
      errors.push(...complianceValidation.errors);
      warnings.push(...complianceValidation.warnings);
      metadata.compliance = complianceValidation.metadata;

      // Step 7: Cross-field validation
      const crossFieldValidation = await this.validateCrossFields(orderData);
      errors.push(...crossFieldValidation.errors);
      warnings.push(...crossFieldValidation.warnings);

      // Determine overall validation result
      const isValid = errors.filter(e => e.severity === 'critical' || e.severity === 'error').length === 0;

      const result: ValidationResult = {
        isValid,
        errors,
        warnings,
        metadata: {
          ...metadata,
          validationDate: new Date().toISOString(),
          validationDuration: Date.now(),
          criticalErrors: errors.filter(e => e.severity === 'critical').length,
          errors: errors.filter(e => e.severity === 'error').length,
          warnings: warnings.length
        }
      };

      logger.info('Purchase order validation completed', {
        userId,
        isValid,
        errorCount: errors.length,
        warningCount: warnings.length
      });

      return result;

    } catch (error) {
      logger.error('Purchase order validation failed', {
        error: error.message,
        userId,
        stack: error.stack
      });

      return {
        isValid: false,
        errors: [{
          code: 'VALIDATION_SYSTEM_ERROR',
          message: 'Validation system encountered an error',
          severity: 'critical' as const,
          details: { originalError: error.message }
        }],
        warnings: []
      };
    }
  }

  /**
   * Validate schema and data types
   */
  private async validateSchema(orderData: any): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Required fields validation
    if (!orderData.vendorId) {
      errors.push({
        code: 'MISSING_VENDOR_ID',
        message: 'Vendor ID is required',
        field: 'vendorId',
        severity: 'error'
      });
    }

    if (!orderData.items || !Array.isArray(orderData.items) || orderData.items.length === 0) {
      errors.push({
        code: 'MISSING_ITEMS',
        message: 'At least one item is required',
        field: 'items',
        severity: 'error'
      });
    }

    if (!orderData.requestedBy) {
      errors.push({
        code: 'MISSING_REQUESTER',
        message: 'Requester ID is required',
        field: 'requestedBy',
        severity: 'error'
      });
    }

    if (!orderData.department) {
      errors.push({
        code: 'MISSING_DEPARTMENT',
        message: 'Department is required',
        field: 'department',
        severity: 'error'
      });
    }

    // Data type validation
    if (orderData.vendorId && !this.isValidUUID(orderData.vendorId)) {
      errors.push({
        code: 'INVALID_VENDOR_ID_FORMAT',
        message: 'Vendor ID must be a valid UUID',
        field: 'vendorId',
        severity: 'error'
      });
    }

    if (orderData.requiredDate && !this.isValidDate(orderData.requiredDate)) {
      errors.push({
        code: 'INVALID_REQUIRED_DATE',
        message: 'Required date must be a valid date',
        field: 'requiredDate',
        severity: 'error'
      });
    }

    if (orderData.currency && !this.isValidCurrency(orderData.currency)) {
      warnings.push({
        code: 'INVALID_CURRENCY',
        message: 'Currency code is not recognized',
        field: 'currency',
        severity: 'warning'
      });
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  /**
   * Validate business rules
   */
  private async validateBusinessRules(orderData: any, userId: string): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const metadata: any = {};

    // Calculate total amount
    const totalAmount = this.calculateTotalAmount(orderData.items || []);
    metadata.calculatedTotalAmount = totalAmount;

    // Maximum order amount check
    if (totalAmount > this.businessRules.maxOrderAmount) {
      errors.push({
        code: 'EXCEEDS_MAX_ORDER_AMOUNT',
        message: `Order amount ${totalAmount} exceeds maximum allowed ${this.businessRules.maxOrderAmount}`,
        severity: 'error',
        details: {
          orderAmount: totalAmount,
          maxAmount: this.businessRules.maxOrderAmount
        }
      });
    }

    // Maximum items per order check
    if (orderData.items && orderData.items.length > this.businessRules.maxItemsPerOrder) {
      errors.push({
        code: 'EXCEEDS_MAX_ITEMS',
        message: `Order has ${orderData.items.length} items, maximum allowed is ${this.businessRules.maxItemsPerOrder}`,
        field: 'items',
        severity: 'error',
        details: {
          itemCount: orderData.items.length,
          maxItems: this.businessRules.maxItemsPerOrder
        }
      });
    }

    // Secondary approval threshold check
    if (totalAmount >= this.businessRules.requireSecondaryApprovalThreshold) {
      warnings.push({
        code: 'REQUIRES_SECONDARY_APPROVAL',
        message: `Order amount requires secondary approval (threshold: ${this.businessRules.requireSecondaryApprovalThreshold})`,
        severity: 'warning',
        details: {
          orderAmount: totalAmount,
          threshold: this.businessRules.requireSecondaryApprovalThreshold
        }
      });
      metadata.requiresSecondaryApproval = true;
    }

    // User authorization checks
    const userValidation = await this.validateUserAuthorization(userId, totalAmount, orderData.department);
    errors.push(...userValidation.errors);
    warnings.push(...userValidation.warnings);
    metadata.userAuthorization = userValidation.metadata;

    // Duplicate order check
    if (this.businessRules.duplicateOrderCheck) {
      const duplicateValidation = await this.checkDuplicateOrder(orderData, userId);
      errors.push(...duplicateValidation.errors);
      warnings.push(...duplicateValidation.warnings);
      metadata.duplicateCheck = duplicateValidation.metadata;
    }

    return { isValid: errors.length === 0, errors, warnings, metadata };
  }

  /**
   * Validate vendor
   */
  private async validateVendor(vendorId: string): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const metadata: any = {};

    try {
      const result = await this.db.query(`
        SELECT 
          id, name, status, rating, credit_limit, currency, 
          payment_terms, compliance_status, last_order_date,
          outstanding_balance, risk_score
        FROM vendors 
        WHERE id = $1
      `, [vendorId]);

      if (result.rows.length === 0) {
        errors.push({
          code: 'VENDOR_NOT_FOUND',
          message: 'Vendor not found',
          severity: 'critical'
        });
        return { isValid: false, errors, warnings };
      }

      const vendor = result.rows[0];
      metadata.vendor = {
        id: vendor.id,
        name: vendor.name,
        status: vendor.status,
        rating: vendor.rating,
        riskScore: vendor.risk_score
      };

      // Vendor status validation
      switch (vendor.status) {
        case 'suspended':
          errors.push({
            code: 'VENDOR_SUSPENDED',
            message: `Vendor ${vendor.name} is suspended`,
            severity: 'critical',
            details: { vendorStatus: vendor.status }
          });
          break;
        case 'blacklisted':
          errors.push({
            code: 'VENDOR_BLACKLISTED',
            message: `Vendor ${vendor.name} is blacklisted`,
            severity: 'critical',
            details: { vendorStatus: vendor.status }
          });
          break;
        case 'inactive':
          warnings.push({
            code: 'VENDOR_INACTIVE',
            message: `Vendor ${vendor.name} is inactive`,
            severity: 'warning',
            details: { vendorStatus: vendor.status }
          });
          break;
      }

      // Vendor rating check
      if (vendor.rating !== null && vendor.rating < 2) {
        warnings.push({
          code: 'LOW_VENDOR_RATING',
          message: `Vendor has low rating: ${vendor.rating}/5`,
          severity: 'warning',
          details: { vendorRating: vendor.rating }
        });
      }

      // Credit limit check
      if (vendor.credit_limit && vendor.outstanding_balance >= vendor.credit_limit) {
        errors.push({
          code: 'VENDOR_CREDIT_EXCEEDED',
          message: `Vendor has exceeded credit limit`,
          severity: 'error',
          details: {
            creditLimit: vendor.credit_limit,
            outstandingBalance: vendor.outstanding_balance
          }
        });
      }

      // Risk assessment
      if (vendor.risk_score && vendor.risk_score > 70) {
        warnings.push({
          code: 'HIGH_VENDOR_RISK',
          message: `Vendor has high risk score: ${vendor.risk_score}`,
          severity: 'warning',
          details: { riskScore: vendor.risk_score }
        });
      }

      // Compliance check
      if (vendor.compliance_status && vendor.compliance_status !== 'compliant') {
        warnings.push({
          code: 'VENDOR_COMPLIANCE_ISSUE',
          message: `Vendor compliance status: ${vendor.compliance_status}`,
          severity: 'warning',
          details: { complianceStatus: vendor.compliance_status }
        });
      }

    } catch (error) {
      logger.error('Vendor validation failed', { error: error.message, vendorId });
      errors.push({
        code: 'VENDOR_VALIDATION_ERROR',
        message: 'Failed to validate vendor',
        severity: 'error'
      });
    }

    return { isValid: errors.length === 0, errors, warnings, metadata };
  }

  /**
   * Validate purchase order items
   */
  private async validateItems(items: any[]): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const metadata: any = { validatedItems: [] };

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const itemMetadata: any = { lineNumber: i + 1 };

      // Product validation
      if (!item.productId) {
        errors.push({
          code: 'MISSING_PRODUCT_ID',
          message: `Item ${i + 1}: Product ID is required`,
          field: `items[${i}].productId`,
          severity: 'error'
        });
        continue;
      }

      // Validate product exists and is available
      const productValidation = await this.validateProduct(item.productId, item, i + 1);
      errors.push(...productValidation.errors);
      warnings.push(...productValidation.warnings);
      itemMetadata.product = productValidation.metadata;

      // Quantity validation
      if (!item.quantityOrdered || item.quantityOrdered <= 0) {
        errors.push({
          code: 'INVALID_QUANTITY',
          message: `Item ${i + 1}: Quantity must be positive`,
          field: `items[${i}].quantityOrdered`,
          severity: 'error'
        });
      }

      // Price validation
      if (!item.unitPrice || item.unitPrice < 0) {
        errors.push({
          code: 'INVALID_UNIT_PRICE',
          message: `Item ${i + 1}: Unit price must be non-negative`,
          field: `items[${i}].unitPrice`,
          severity: 'error'
        });
      }

      // Discount validation
      if (item.discountPercent < 0 || item.discountPercent > 100) {
        errors.push({
          code: 'INVALID_DISCOUNT',
          message: `Item ${i + 1}: Discount percent must be between 0 and 100`,
          field: `items[${i}].discountPercent`,
          severity: 'error'
        });
      }

      // Line total validation
      const expectedLineTotal = this.calculateLineTotal(
        item.quantityOrdered, 
        item.unitPrice, 
        item.discountPercent || 0
      );
      
      if (item.lineTotal && Math.abs(item.lineTotal - expectedLineTotal) > 0.01) {
        warnings.push({
          code: 'LINE_TOTAL_MISMATCH',
          message: `Item ${i + 1}: Line total doesn't match calculation`,
          field: `items[${i}].lineTotal`,
          severity: 'warning',
          details: {
            providedTotal: item.lineTotal,
            calculatedTotal: expectedLineTotal
          }
        });
      }

      metadata.validatedItems.push(itemMetadata);
    }

    // Check for duplicate products
    const productIds = items.map(item => item.productId).filter(Boolean);
    const duplicateProducts = productIds.filter((id, index) => productIds.indexOf(id) !== index);
    if (duplicateProducts.length > 0) {
      warnings.push({
        code: 'DUPLICATE_PRODUCTS',
        message: 'Purchase order contains duplicate products',
        severity: 'warning',
        details: { duplicateProductIds: [...new Set(duplicateProducts)] }
      });
    }

    return { isValid: errors.length === 0, errors, warnings, metadata };
  }

  /**
   * Validate individual product
   */
  private async validateProduct(productId: string, itemData: any, lineNumber: number): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const metadata: any = {};

    try {
      const result = await this.db.query(`
        SELECT 
          id, sku, name, status, base_price, minimum_order_quantity,
          maximum_order_quantity, current_stock_level, is_trackable,
          lead_time_days, category, supplier_id
        FROM products 
        WHERE id = $1
      `, [productId]);

      if (result.rows.length === 0) {
        errors.push({
          code: 'PRODUCT_NOT_FOUND',
          message: `Item ${lineNumber}: Product not found`,
          severity: 'error'
        });
        return { isValid: false, errors, warnings };
      }

      const product = result.rows[0];
      metadata.product = {
        id: product.id,
        sku: product.sku,
        name: product.name,
        status: product.status
      };

      // Product status validation
      if (product.status !== 'active') {
        errors.push({
          code: 'PRODUCT_INACTIVE',
          message: `Item ${lineNumber}: Product ${product.name} is ${product.status}`,
          severity: 'error',
          details: { productStatus: product.status }
        });
      }

      // Minimum order quantity validation
      if (product.minimum_order_quantity && itemData.quantityOrdered < product.minimum_order_quantity) {
        errors.push({
          code: 'BELOW_MINIMUM_QUANTITY',
          message: `Item ${lineNumber}: Quantity ${itemData.quantityOrdered} is below minimum ${product.minimum_order_quantity}`,
          severity: 'error',
          details: {
            orderedQuantity: itemData.quantityOrdered,
            minimumQuantity: product.minimum_order_quantity
          }
        });
      }

      // Maximum order quantity validation
      if (product.maximum_order_quantity && itemData.quantityOrdered > product.maximum_order_quantity) {
        warnings.push({
          code: 'ABOVE_MAXIMUM_QUANTITY',
          message: `Item ${lineNumber}: Quantity ${itemData.quantityOrdered} exceeds maximum ${product.maximum_order_quantity}`,
          severity: 'warning',
          details: {
            orderedQuantity: itemData.quantityOrdered,
            maximumQuantity: product.maximum_order_quantity
          }
        });
      }

      // Stock level validation (if trackable)
      if (this.businessRules.inventoryValidation && product.is_trackable && product.current_stock_level !== null) {
        if (product.current_stock_level < itemData.quantityOrdered) {
          warnings.push({
            code: 'INSUFFICIENT_STOCK',
            message: `Item ${lineNumber}: Requested quantity ${itemData.quantityOrdered} exceeds available stock ${product.current_stock_level}`,
            severity: 'warning',
            details: {
              requestedQuantity: itemData.quantityOrdered,
              availableStock: product.current_stock_level
            }
          });
        }
      }

      // Price validation against base price
      if (product.base_price && itemData.unitPrice) {
        const priceDifference = Math.abs(itemData.unitPrice - product.base_price) / product.base_price;
        if (priceDifference > 0.2) { // 20% variance threshold
          warnings.push({
            code: 'PRICE_VARIANCE',
            message: `Item ${lineNumber}: Unit price varies significantly from base price`,
            severity: 'warning',
            details: {
              unitPrice: itemData.unitPrice,
              basePrice: product.base_price,
              variancePercent: Math.round(priceDifference * 100)
            }
          });
        }
      }

      // Lead time warning
      if (product.lead_time_days && itemData.requiredDate) {
        const requiredDate = new Date(itemData.requiredDate);
        const earliestDelivery = new Date();
        earliestDelivery.setDate(earliestDelivery.getDate() + product.lead_time_days);
        
        if (requiredDate < earliestDelivery) {
          warnings.push({
            code: 'TIGHT_DELIVERY_SCHEDULE',
            message: `Item ${lineNumber}: Required date may not be achievable given lead time`,
            severity: 'warning',
            details: {
              requiredDate: itemData.requiredDate,
              leadTimeDays: product.lead_time_days,
              earliestDelivery: earliestDelivery.toISOString()
            }
          });
        }
      }

    } catch (error) {
      logger.error('Product validation failed', { 
        error: error.message, 
        productId, 
        lineNumber 
      });
      
      errors.push({
        code: 'PRODUCT_VALIDATION_ERROR',
        message: `Item ${lineNumber}: Failed to validate product`,
        severity: 'error'
      });
    }

    return { isValid: errors.length === 0, errors, warnings, metadata };
  }

  /**
   * Validate financial aspects
   */
  private async validateFinancials(orderData: any, userId: string): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const metadata: any = {};

    // Budget validation
    if (this.businessRules.requireBudgetValidation && orderData.budgetValidation) {
      const budgetValidation = await this.validateBudget(orderData.budgetValidation, orderData.items, userId);
      errors.push(...budgetValidation.errors);
      warnings.push(...budgetValidation.warnings);
      metadata.budget = budgetValidation.metadata;
    }

    // Currency consistency
    const currencies = new Set();
    if (orderData.currency) currencies.add(orderData.currency);
    
    // Check vendor's preferred currency
    if (orderData.vendorId) {
      const vendorCurrency = await this.getVendorCurrency(orderData.vendorId);
      if (vendorCurrency && vendorCurrency !== orderData.currency) {
        warnings.push({
          code: 'CURRENCY_MISMATCH',
          message: `Order currency ${orderData.currency} differs from vendor's preferred currency ${vendorCurrency}`,
          severity: 'warning',
          details: {
            orderCurrency: orderData.currency,
            vendorCurrency
          }
        });
      }
    }

    // Exchange rate validation (if multi-currency)
    if (orderData.currency && orderData.currency !== 'USD') {
      const exchangeRate = await this.getExchangeRate(orderData.currency, 'USD');
      if (!exchangeRate) {
        warnings.push({
          code: 'EXCHANGE_RATE_UNAVAILABLE',
          message: `Exchange rate not available for ${orderData.currency}`,
          severity: 'warning'
        });
      } else {
        metadata.exchangeRate = exchangeRate;
      }
    }

    // Tax calculation validation
    const taxValidation = await this.validateTaxCalculation(orderData);
    warnings.push(...taxValidation.warnings);
    metadata.tax = taxValidation.metadata;

    return { isValid: errors.length === 0, errors, warnings, metadata };
  }

  /**
   * Validate compliance requirements
   */
  private async validateCompliance(orderData: any, userId: string): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const metadata: any = {};

    // Regulatory compliance checks
    const complianceChecks = await this.performComplianceChecks(orderData, userId);
    errors.push(...complianceChecks.errors);
    warnings.push(...complianceChecks.warnings);
    metadata.compliance = complianceChecks.metadata;

    // Segregation of duties
    const segregationValidation = await this.validateSegregationOfDuties(orderData, userId);
    errors.push(...segregationValidation.errors);
    warnings.push(...segregationValidation.warnings);

    // Approval authority validation
    const authorityValidation = await this.validateApprovalAuthority(orderData, userId);
    errors.push(...authorityValidation.errors);
    warnings.push(...authorityValidation.warnings);
    metadata.authority = authorityValidation.metadata;

    return { isValid: errors.length === 0, errors, warnings, metadata };
  }

  /**
   * Cross-field validation
   */
  private async validateCrossFields(orderData: any): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Date consistency
    if (orderData.requiredDate) {
      const requiredDate = new Date(orderData.requiredDate);
      const today = new Date();
      
      if (requiredDate <= today) {
        warnings.push({
          code: 'PAST_REQUIRED_DATE',
          message: 'Required date is in the past or today',
          field: 'requiredDate',
          severity: 'warning'
        });
      }
    }

    // Address validation
    if (orderData.shippingAddress && orderData.billingAddress) {
      if (JSON.stringify(orderData.shippingAddress) === JSON.stringify(orderData.billingAddress)) {
        warnings.push({
          code: 'IDENTICAL_ADDRESSES',
          message: 'Shipping and billing addresses are identical',
          severity: 'info'
        });
      }
    }

    // Total amount consistency
    const calculatedTotal = this.calculateTotalAmount(orderData.items || []);
    if (orderData.totalAmount && Math.abs(orderData.totalAmount - calculatedTotal) > 0.01) {
      errors.push({
        code: 'TOTAL_AMOUNT_MISMATCH',
        message: 'Provided total amount does not match calculated total',
        field: 'totalAmount',
        severity: 'error',
        details: {
          providedTotal: orderData.totalAmount,
          calculatedTotal
        }
      });
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  // Utility methods

  private calculateTotalAmount(items: any[]): number {
    return items.reduce((total, item) => {
      const lineTotal = this.calculateLineTotal(
        item.quantityOrdered || 0,
        item.unitPrice || 0,
        item.discountPercent || 0
      );
      return total + lineTotal;
    }, 0);
  }

  private calculateLineTotal(quantity: number, unitPrice: number, discountPercent: number): number {
    const subtotal = quantity * unitPrice;
    const discount = (subtotal * discountPercent) / 100;
    return Math.round((subtotal - discount) * 100) / 100;
  }

  private isValidUUID(uuid: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
  }

  private isValidDate(date: string): boolean {
    const parsedDate = new Date(date);
    return parsedDate instanceof Date && !isNaN(parsedDate.getTime());
  }

  private isValidCurrency(currency: string): boolean {
    const validCurrencies = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'CNY', 'INR'];
    return validCurrencies.includes(currency);
  }

  // Placeholder methods for complex validations (would be implemented based on specific business requirements)

  private async validateUserAuthorization(userId: string, amount: number, department: string): Promise<ValidationResult> {
    // Implementation would check user's authorization levels
    return { isValid: true, errors: [], warnings: [], metadata: {} };
  }

  private async checkDuplicateOrder(orderData: any, userId: string): Promise<ValidationResult> {
    // Implementation would check for similar recent orders
    return { isValid: true, errors: [], warnings: [], metadata: {} };
  }

  private async validateBudget(budgetValidation: any, items: any[], userId: string): Promise<ValidationResult> {
    // Implementation would validate budget availability
    return { isValid: true, errors: [], warnings: [], metadata: {} };
  }

  private async getVendorCurrency(vendorId: string): Promise<string | null> {
    try {
      const result = await this.db.query('SELECT currency FROM vendors WHERE id = $1', [vendorId]);
      return result.rows[0]?.currency || null;
    } catch {
      return null;
    }
  }

  private async getExchangeRate(fromCurrency: string, toCurrency: string): Promise<number | null> {
    // Implementation would fetch current exchange rate
    return 1.0; // Simplified
  }

  private async validateTaxCalculation(orderData: any): Promise<ValidationResult> {
    // Implementation would validate tax calculations
    return { isValid: true, errors: [], warnings: [], metadata: {} };
  }

  private async performComplianceChecks(orderData: any, userId: string): Promise<ValidationResult> {
    // Implementation would perform regulatory compliance checks
    return { isValid: true, errors: [], warnings: [], metadata: {} };
  }

  private async validateSegregationOfDuties(orderData: any, userId: string): Promise<ValidationResult> {
    // Implementation would check segregation of duties
    return { isValid: true, errors: [], warnings: [], metadata: {} };
  }

  private async validateApprovalAuthority(orderData: any, userId: string): Promise<ValidationResult> {
    // Implementation would validate user's approval authority
    return { isValid: true, errors: [], warnings: [], metadata: {} };
  }
}

export default PurchaseOrderValidationService;
