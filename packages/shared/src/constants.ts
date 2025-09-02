// API endpoints
export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/api/auth/login',
    REGISTER: '/api/auth/register',
    PROFILE: '/api/auth/profile',
    REFRESH: '/api/auth/refresh',
  },
  SERVICES: {
    PROCUREMENT: '/api/services/procurement',
    FINANCE: '/api/services/finance',
    CRM: '/api/services/crm',
    INCENTIVE: '/api/services/incentive',
    AUDIT: '/api/services/audit',
  },
} as const;

// HTTP status codes
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_SERVER_ERROR: 500,
} as const;

// Error codes
export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  AUTHENTICATION_FAILED: 'AUTHENTICATION_FAILED',
  AUTHORIZATION_FAILED: 'AUTHORIZATION_FAILED',
  RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
  DUPLICATE_RESOURCE: 'DUPLICATE_RESOURCE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

// Service names
export const SERVICES = {
  PROCUREMENT: 'procurement',
  FINANCE: 'finance',
  CRM: 'crm',
  INCENTIVE: 'incentive',
  AUDIT: 'audit',
} as const;

// User roles
export const USER_ROLES = {
  ADMIN: 'admin',
  USER: 'user',
  MANAGER: 'manager',
  VIEWER: 'viewer',
} as const;

// Permissions
export const PERMISSIONS = {
  PROCUREMENT: {
    READ: 'procurement:read',
    WRITE: 'procurement:write',
    DELETE: 'procurement:delete',
  },
  FINANCE: {
    READ: 'finance:read',
    WRITE: 'finance:write',
    DELETE: 'finance:delete',
  },
  CRM: {
    READ: 'crm:read',
    WRITE: 'crm:write',
    DELETE: 'crm:delete',
  },
  INCENTIVE: {
    READ: 'incentive:read',
    WRITE: 'incentive:write',
    DELETE: 'incentive:delete',
  },
  AUDIT: {
    READ: 'audit:read',
    WRITE: 'audit:write',
    DELETE: 'audit:delete',
  },
} as const;

// Default pagination
export const DEFAULT_PAGINATION = {
  PAGE: 1,
  LIMIT: 10,
  MAX_LIMIT: 100,
} as const;

// Date formats
export const DATE_FORMATS = {
  ISO: 'yyyy-MM-dd',
  DATETIME: 'yyyy-MM-dd HH:mm:ss',
  DISPLAY: 'MMM dd, yyyy',
} as const;

// Currency configuration
export const CURRENCY_CONFIG = {
  DEFAULT: 'INR',
  SYMBOL: '₹',
  CODE: 'INR',
  LOCALE: 'en-IN',
  DECIMALS: 2,
  SUPPORTED: ['INR'] as const
} as const;

export const CURRENCY_SYMBOLS = {
  INR: '₹',
} as const;

// Indian-specific business constants
export const BUSINESS_CONFIG = {
  LOCALE: 'en-IN',
  TIMEZONE: 'Asia/Kolkata',
  DEFAULT_CURRENCY: 'INR',
  TAX_SYSTEM: 'GST',
  COMPLIANCE_REGION: 'INDIA',
  DEFAULT_PAYMENT_TERMS: 30,
} as const;
