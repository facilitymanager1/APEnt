import { createServiceLogger } from '@apent/common';
import { 
  TaxConfiguration, 
  GSTCalculation, 
  TDSCalculation, 
  TaxType, 
  TDSSection 
} from '@apent/shared';
import { TaxCalculationError } from '../middleware/errorHandler';

const logger = createServiceLogger('tax-calculation-service');

export class TaxCalculationService {
  private static instance: TaxCalculationService;
  private taxConfigurations: Map<string, TaxConfiguration> = new Map();
  private gstRates: Map<string, number> = new Map();
  private tdsRates: Map<string, number> = new Map();

  private constructor() {}

  public static getInstance(): TaxCalculationService {
    if (!TaxCalculationService.instance) {
      TaxCalculationService.instance = new TaxCalculationService();
    }
    return TaxCalculationService.instance;
  }

  /**
   * Load tax configurations from database
   */
  public async loadTaxConfigurations(): Promise<void> {
    try {
      logger.info('Loading tax configurations...');
      
      // In a real implementation, fetch from database
      // For now, initialize with common Indian tax rates
      this.initializeDefaultTaxRates();
      
      logger.info('Tax configurations loaded successfully');
    } catch (error) {
      logger.error('Failed to load tax configurations', { error });
      throw new TaxCalculationError('Failed to initialize tax service');
    }
  }

  /**
   * Calculate GST for given amount and HSN/SAC code
   */
  public calculateGST(params: {
    taxableAmount: number;
    hsnsacCode?: string;
    buyerState: string;
    sellerState: string;
    gstinBuyer?: string;
    gstinSeller?: string;
  }): GSTCalculation {
    try {
      const { taxableAmount, hsnsacCode, buyerState, sellerState, gstinBuyer, gstinSeller } = params;
      
      if (taxableAmount <= 0) {
        throw new TaxCalculationError('Taxable amount must be greater than zero');
      }

      // Determine if it's interstate or intrastate
      const isInterstate = buyerState !== sellerState;
      
      // Get GST rate for HSN/SAC code (default 18% if not found)
      const gstRate = this.getGSTRate(hsnsacCode) || 18;
      
      let cgstRate = 0;
      let sgstRate = 0;
      let igstRate = 0;
      let cgstAmount = 0;
      let sgstAmount = 0;
      let igstAmount = 0;

      if (isInterstate) {
        // Interstate transaction - IGST
        igstRate = gstRate;
        igstAmount = this.roundToTwoDecimals((taxableAmount * igstRate) / 100);
      } else {
        // Intrastate transaction - CGST + SGST
        cgstRate = gstRate / 2;
        sgstRate = gstRate / 2;
        cgstAmount = this.roundToTwoDecimals((taxableAmount * cgstRate) / 100);
        sgstAmount = this.roundToTwoDecimals((taxableAmount * sgstRate) / 100);
      }

      const totalGstAmount = cgstAmount + sgstAmount + igstAmount;

      const gstCalculation: GSTCalculation = {
        hsnsacCode,
        taxableAmount,
        cgstRate,
        cgstAmount,
        sgstRate,
        sgstAmount,
        igstRate,
        igstAmount,
        totalGstAmount: this.roundToTwoDecimals(totalGstAmount),
        isInterstate,
        gstinBuyer,
        gstinSeller
      };

      logger.debug('GST calculation completed', { gstCalculation });
      return gstCalculation;

    } catch (error) {
      logger.error('GST calculation failed', { error, params });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new TaxCalculationError(`GST calculation failed: ${errorMessage}`);
    }
  }

  /**
   * Calculate TDS for given amount and section
   */
  public calculateTDS(params: {
    grossAmount: number;
    section: TDSSection;
    panNumber?: string;
    isLowerDeduction?: boolean;
    certificateNumber?: string;
  }): TDSCalculation {
    try {
      const { grossAmount, section, panNumber, isLowerDeduction = false, certificateNumber } = params;
      
      if (grossAmount <= 0) {
        throw new TaxCalculationError('Gross amount must be greater than zero');
      }

      // Get TDS rate for section
      const baseTdsRate = this.getTDSRate(section);
      if (!baseTdsRate) {
        throw new TaxCalculationError(`TDS rate not found for section ${section}`);
      }

      // Apply rate adjustments
      let tdsRate = baseTdsRate;
      
      // Higher rate if PAN not provided
      if (!panNumber && section !== TDSSection.SECTION_192) {
        tdsRate = 20; // 20% if PAN not provided
      }
      
      // Lower deduction rate if certificate provided
      if (isLowerDeduction && certificateNumber) {
        // This would typically come from the certificate
        // For demo, assume 50% of normal rate
        tdsRate = tdsRate * 0.5;
      }

      // Calculate deductible amount (some sections have thresholds)
      const deductibleAmount = this.getDeductibleAmount(grossAmount, section);
      
      // Calculate TDS
      const tdsAmount = this.roundToTwoDecimals((deductibleAmount * tdsRate) / 100);
      
      // Calculate surcharge (if applicable - typically for high amounts)
      let surchargeRate = 0;
      let surchargeAmount = 0;
      if (grossAmount > 5000000) { // 50 Lakhs
        surchargeRate = 10; // 10% surcharge
        surchargeAmount = this.roundToTwoDecimals((tdsAmount * surchargeRate) / 100);
      }

      // Calculate cess (Health & Education Cess - 4% on tax + surcharge)
      const cessRate = 4;
      const cessAmount = this.roundToTwoDecimals(((tdsAmount + surchargeAmount) * cessRate) / 100);
      
      const totalTdsAmount = tdsAmount + surchargeAmount + cessAmount;

      const tdsCalculation: TDSCalculation = {
        section,
        tdsCategory: this.getTDSCategory(section),
        panNumber,
        grossAmount,
        deductibleAmount,
        tdsRate,
        tdsAmount,
        surchargeRate,
        surchargeAmount,
        cessRate,
        cessAmount,
        totalTdsAmount: this.roundToTwoDecimals(totalTdsAmount),
        isLowerDeduction,
        certificateNumber
      };

      logger.debug('TDS calculation completed', { tdsCalculation });
      return tdsCalculation;

    } catch (error) {
      logger.error('TDS calculation failed', { error, params });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new TaxCalculationError(`TDS calculation failed: ${errorMessage}`);
    }
  }

  /**
   * Get GST rate for HSN/SAC code
   */
  private getGSTRate(hsnsacCode?: string): number | undefined {
    if (!hsnsacCode) return 18; // Default rate
    
    // Return rate from configuration or use defaults
    return this.gstRates.get(hsnsacCode) || this.getDefaultGSTRate(hsnsacCode);
  }

  /**
   * Get TDS rate for section
   */
  private getTDSRate(section: TDSSection): number {
    const rate = this.tdsRates.get(section);
    if (!rate) {
      throw new TaxCalculationError(`TDS rate not configured for section ${section}`);
    }
    return rate;
  }

  /**
   * Get deductible amount based on section thresholds
   */
  private getDeductibleAmount(grossAmount: number, section: TDSSection): number {
    // Most sections have thresholds below which TDS is not deducted
    const thresholds: Record<TDSSection, number> = {
      [TDSSection.SECTION_192]: 0, // Salary - no threshold
      [TDSSection.SECTION_193]: 5000, // Interest on securities
      [TDSSection.SECTION_194]: 40000, // Dividend
      [TDSSection.SECTION_194A]: 10000, // Interest other than securities
      [TDSSection.SECTION_194C]: 30000, // Contractor payments
      [TDSSection.SECTION_194H]: 15000, // Commission
      [TDSSection.SECTION_194I]: 240000, // Rent
      [TDSSection.SECTION_194J]: 30000, // Professional fees
      [TDSSection.SECTION_194O]: 50000 // E-commerce
    };

    const threshold = thresholds[section] || 0;
    return grossAmount > threshold ? grossAmount : 0;
  }

  /**
   * Get TDS category description
   */
  private getTDSCategory(section: TDSSection): string {
    const categories: Record<TDSSection, string> = {
      [TDSSection.SECTION_192]: 'Salary',
      [TDSSection.SECTION_193]: 'Interest on Securities',
      [TDSSection.SECTION_194]: 'Dividend',
      [TDSSection.SECTION_194A]: 'Interest other than Securities',
      [TDSSection.SECTION_194C]: 'Contractor Payments',
      [TDSSection.SECTION_194H]: 'Commission',
      [TDSSection.SECTION_194I]: 'Rent',
      [TDSSection.SECTION_194J]: 'Professional Fees',
      [TDSSection.SECTION_194O]: 'E-commerce Transactions'
    };

    return categories[section] || 'Unknown';
  }

  /**
   * Get default GST rate based on HSN/SAC code patterns
   */
  private getDefaultGSTRate(hsnsacCode: string): number {
    // Common HSN/SAC code patterns and their rates
    if (hsnsacCode.startsWith('9982') || hsnsacCode.startsWith('9983')) return 18; // IT services
    if (hsnsacCode.startsWith('8443')) return 18; // Printers
    if (hsnsacCode.startsWith('1701')) return 0; // Sugar (essential commodity)
    if (hsnsacCode.startsWith('1006')) return 0; // Rice (essential commodity)
    if (hsnsacCode.startsWith('2208')) return 28; // Alcohol
    if (hsnsacCode.startsWith('8703')) return 28; // Motor cars
    
    return 18; // Default rate
  }

  /**
   * Initialize default tax rates
   */
  private initializeDefaultTaxRates(): void {
    // Initialize GST rates for common HSN/SAC codes
    this.gstRates.set('9982', 18); // IT services
    this.gstRates.set('9983', 18); // Business support services
    this.gstRates.set('8443', 18); // Printing machinery
    this.gstRates.set('1701', 0);  // Sugar
    this.gstRates.set('1006', 0);  // Rice
    this.gstRates.set('2208', 28); // Alcohol
    this.gstRates.set('8703', 28); // Motor cars

    // Initialize TDS rates
    this.tdsRates.set(TDSSection.SECTION_192, 0); // Variable based on salary slab
    this.tdsRates.set(TDSSection.SECTION_193, 10);
    this.tdsRates.set(TDSSection.SECTION_194, 10);
    this.tdsRates.set(TDSSection.SECTION_194A, 10);
    this.tdsRates.set(TDSSection.SECTION_194C, 1);
    this.tdsRates.set(TDSSection.SECTION_194H, 5);
    this.tdsRates.set(TDSSection.SECTION_194I, 10);
    this.tdsRates.set(TDSSection.SECTION_194J, 10);
    this.tdsRates.set(TDSSection.SECTION_194O, 1);
  }

  /**
   * Round to two decimal places
   */
  private roundToTwoDecimals(value: number): number {
    return Math.round(value * 100) / 100;
  }

  /**
   * Validate GSTIN format
   */
  public validateGSTIN(gstin: string): boolean {
    // GSTIN format: 22AAAAA0000A1Z5
    const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    return gstinRegex.test(gstin);
  }

  /**
   * Validate PAN format
   */
  public validatePAN(pan: string): boolean {
    // PAN format: AAAPL1234C
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    return panRegex.test(pan);
  }
}
