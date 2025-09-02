/**
 * Shared Utils Tests
 * Tests for shared utility functions
 */

import { formatCurrency, validateIndianPAN, validateGSTIN } from './utils';

describe('Shared Utils', () => {
  describe('formatCurrency', () => {
    it('should format currency in INR with proper commas', () => {
      expect(formatCurrency(1000)).toBe('₹1,000.00');
      expect(formatCurrency(100000)).toBe('₹1,00,000.00');
      expect(formatCurrency(10000000)).toBe('₹1,00,00,000.00');
    });

    it('should handle decimal values correctly', () => {
      expect(formatCurrency(1234.56)).toBe('₹1,234.56');
      expect(formatCurrency(0.99)).toBe('₹0.99');
    });

    it('should handle zero and negative values', () => {
      expect(formatCurrency(0)).toBe('₹0.00');
      expect(formatCurrency(-1000)).toBe('-₹1,000.00');
    });
  });

  describe('validateIndianPAN', () => {
    it('should validate correct PAN format', () => {
      expect(validateIndianPAN('ABCDE1234F')).toBe(true);
      expect(validateIndianPAN('AAAAA0000A')).toBe(true);
    });

    it('should reject invalid PAN format', () => {
      expect(validateIndianPAN('ABCDE123')).toBe(false); // Too short
      expect(validateIndianPAN('ABCDE12345')).toBe(false); // Too long
      expect(validateIndianPAN('12345ABCDE')).toBe(false); // Wrong format
      expect(validateIndianPAN('ABCDE1234Z')).toBe(false); // Numbers in wrong position
    });

    it('should handle empty and null values', () => {
      expect(validateIndianPAN('')).toBe(false);
      expect(validateIndianPAN(null as any)).toBe(false);
      expect(validateIndianPAN(undefined as any)).toBe(false);
    });
  });

  describe('validateGSTIN', () => {
    it('should validate correct GSTIN format', () => {
      expect(validateGSTIN('22AAAAA0000A1Z5')).toBe(true);
      expect(validateGSTIN('07AABCU9603R1ZM')).toBe(true);
    });

    it('should reject invalid GSTIN format', () => {
      expect(validateGSTIN('22AAAAA0000A1Z')).toBe(false); // Too short
      expect(validateGSTIN('22AAAAA0000A1Z55')).toBe(false); // Too long
      expect(validateGSTIN('AA22AAA0000A1Z5')).toBe(false); // Wrong state code format
      expect(validateGSTIN('22AAAAA0000A1ZZ')).toBe(false); // Wrong check digit format
    });

    it('should handle empty and null values', () => {
      expect(validateGSTIN('')).toBe(false);
      expect(validateGSTIN(null as any)).toBe(false);
      expect(validateGSTIN(undefined as any)).toBe(false);
    });
  });
});