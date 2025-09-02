import { CURRENCY_CONFIG } from './constants';

/**
 * Currency utility functions for Indian Rupee (INR) formatting
 * and operations across the APEnt application
 */

export interface CurrencyOptions {
  currency?: string;
  locale?: string;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  showSymbol?: boolean;
  compact?: boolean;
}

/**
 * Format amount as Indian Rupee currency
 */
export function formatCurrency(
  amount: number, 
  options: CurrencyOptions = {}
): string {
  const {
    currency = CURRENCY_CONFIG.DEFAULT,
    locale = CURRENCY_CONFIG.LOCALE,
    minimumFractionDigits = CURRENCY_CONFIG.DECIMALS,
    maximumFractionDigits = CURRENCY_CONFIG.DECIMALS,
    showSymbol = true,
    compact = false
  } = options;

  const formatOptions: Intl.NumberFormatOptions = {
    style: showSymbol ? 'currency' : 'decimal',
    currency,
    minimumFractionDigits,
    maximumFractionDigits,
  };

  if (compact && Math.abs(amount) >= 1000) {
    formatOptions.notation = 'compact';
    formatOptions.compactDisplay = 'short';
  }

  return new Intl.NumberFormat(locale, formatOptions).format(amount);
}

/**
 * Format amount in Indian numbering system (lakhs, crores)
 */
export function formatIndianCurrency(amount: number): string {
  const absAmount = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  
  if (absAmount >= 10000000) { // 1 crore+
    return `${sign}₹${(absAmount / 10000000).toFixed(2)} Cr`;
  } else if (absAmount >= 100000) { // 1 lakh+
    return `${sign}₹${(absAmount / 100000).toFixed(2)} L`;
  } else if (absAmount >= 1000) { // 1 thousand+
    return `${sign}₹${(absAmount / 1000).toFixed(2)} K`;
  } else {
    return `${sign}₹${absAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  }
}

/**
 * Parse currency string to number (removes INR symbols and formatting)
 */
export function parseCurrency(currencyString: string): number {
  if (!currencyString || typeof currencyString !== 'string') {
    return 0;
  }

  // Remove currency symbols, spaces, and commas
  const cleanString = currencyString
    .replace(/[₹$€£¥]/g, '')
    .replace(/[,\s]/g, '')
    .replace(/[LlCcKk]$/, ''); // Remove L/Cr/K suffixes

  const number = parseFloat(cleanString);
  
  // Handle Indian suffixes
  if (currencyString.includes('Cr') || currencyString.includes('cr')) {
    return number * 10000000; // 1 crore
  } else if (currencyString.includes('L') || currencyString.includes('l')) {
    return number * 100000; // 1 lakh
  } else if (currencyString.includes('K') || currencyString.includes('k')) {
    return number * 1000; // 1 thousand
  }

  return isNaN(number) ? 0 : number;
}

/**
 * Convert amount between currencies (for future multi-currency support)
 */
export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  exchangeRate: number = 1
): number {
  if (fromCurrency === toCurrency) {
    return amount;
  }
  
  // Base conversion using exchange rate
  return amount * exchangeRate;
}

/**
 * Validate currency amount
 */
export function isValidCurrencyAmount(amount: any): boolean {
  if (typeof amount === 'string') {
    amount = parseCurrency(amount);
  }
  
  return typeof amount === 'number' && 
         !isNaN(amount) && 
         isFinite(amount) && 
         amount >= 0;
}

/**
 * Format percentage for Indian context
 */
export function formatPercentage(
  value: number,
  options: { decimals?: number; showSymbol?: boolean } = {}
): string {
  const { decimals = 2, showSymbol = true } = options;
  const percentage = value.toFixed(decimals);
  return showSymbol ? `${percentage}%` : percentage;
}

/**
 * Calculate GST amount (Indian tax)
 */
export function calculateGST(
  baseAmount: number,
  gstRate: number = 18
): {
  baseAmount: number;
  gstAmount: number;
  totalAmount: number;
  gstRate: number;
} {
  const gstAmount = (baseAmount * gstRate) / 100;
  const totalAmount = baseAmount + gstAmount;

  return {
    baseAmount: Math.round(baseAmount * 100) / 100,
    gstAmount: Math.round(gstAmount * 100) / 100,
    totalAmount: Math.round(totalAmount * 100) / 100,
    gstRate
  };
}

/**
 * Calculate TDS amount (Indian tax deduction at source)
 */
export function calculateTDS(
  grossAmount: number,
  tdsRate: number = 10
): {
  grossAmount: number;
  tdsAmount: number;
  netAmount: number;
  tdsRate: number;
} {
  const tdsAmount = (grossAmount * tdsRate) / 100;
  const netAmount = grossAmount - tdsAmount;

  return {
    grossAmount: Math.round(grossAmount * 100) / 100,
    tdsAmount: Math.round(tdsAmount * 100) / 100,
    netAmount: Math.round(netAmount * 100) / 100,
    tdsRate
  };
}

/**
 * Indian currency validator (specific rules for INR)
 */
export function validateINRAmount(amount: number): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  
  if (!isValidCurrencyAmount(amount)) {
    errors.push('Invalid currency amount');
  }
  
  if (amount < 0) {
    errors.push('Amount cannot be negative');
  }
  
  // Indian banking limit checks
  if (amount > 200000000) { // 20 crore limit for single transaction
    errors.push('Amount exceeds maximum transaction limit of ₹20 Cr');
  }
  
  // Decimal places check (paise)
  const decimalPlaces = (amount.toString().split('.')[1] || '').length;
  if (decimalPlaces > 2) {
    errors.push('Amount cannot have more than 2 decimal places (paise)');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Generate currency display options for dropdowns/selectors
 */
export function getCurrencyOptions(): Array<{
  code: string;
  symbol: string;
  name: string;
  locale: string;
}> {
  return [
    {
      code: 'INR',
      symbol: '₹',
      name: 'Indian Rupee',
      locale: 'en-IN'
    }
  ];
}

/**
 * Get currency symbol by code
 */
export function getCurrencySymbol(currencyCode: string): string {
  const currencyMap: Record<string, string> = {
    INR: '₹',
    USD: '$',
    EUR: '€',
    GBP: '£',
    JPY: '¥'
  };
  
  return currencyMap[currencyCode.toUpperCase()] || currencyCode;
}

// Export default configuration
export const DEFAULT_CURRENCY_CONFIG = {
  code: 'INR',
  symbol: '₹',
  locale: 'en-IN',
  decimals: 2,
  name: 'Indian Rupee'
};
