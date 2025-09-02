import { isValidEmail } from './utils';
import { PaginationParams } from './types';

/**
 * Validate pagination parameters
 */
export const validatePagination = (params: Partial<PaginationParams>): PaginationParams => {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 10));
  
  return {
    page,
    limit,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder === 'desc' ? 'desc' : 'asc',
  };
};

/**
 * Validate email address
 */
export const validateEmail = (email: string): { valid: boolean; error?: string } => {
  if (!email) {
    return { valid: false, error: 'Email is required' };
  }
  
  if (!isValidEmail(email)) {
    return { valid: false, error: 'Invalid email format' };
  }
  
  return { valid: true };
};

/**
 * Validate password strength
 */
export const validatePassword = (password: string): { valid: boolean; error?: string } => {
  if (!password) {
    return { valid: false, error: 'Password is required' };
  }
  
  if (password.length < 6) {
    return { valid: false, error: 'Password must be at least 6 characters long' };
  }
  
  // Check for at least one uppercase letter, one lowercase letter, and one number
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  
  if (!hasUppercase || !hasLowercase || !hasNumber) {
    return { 
      valid: false, 
      error: 'Password must contain at least one uppercase letter, one lowercase letter, and one number' 
    };
  }
  
  return { valid: true };
};

/**
 * Validate required fields
 */
export const validateRequired = (fields: Record<string, any>): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];
  
  Object.entries(fields).forEach(([key, value]) => {
    if (value === null || value === undefined || value === '') {
      errors.push(`${key} is required`);
    }
  });
  
  return {
    valid: errors.length === 0,
    errors,
  };
};

/**
 * Validate UUID format
 */
export const validateUUID = (id: string): { valid: boolean; error?: string } => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  
  if (!id) {
    return { valid: false, error: 'ID is required' };
  }
  
  if (!uuidRegex.test(id)) {
    return { valid: false, error: 'Invalid ID format' };
  }
  
  return { valid: true };
};

/**
 * Validate numeric range
 */
export const validateRange = (
  value: number, 
  min: number, 
  max: number, 
  fieldName: string = 'Value'
): { valid: boolean; error?: string } => {
  if (typeof value !== 'number' || isNaN(value)) {
    return { valid: false, error: `${fieldName} must be a valid number` };
  }
  
  if (value < min || value > max) {
    return { valid: false, error: `${fieldName} must be between ${min} and ${max}` };
  }
  
  return { valid: true };
};
