// ============================================================================
// AUTHENTICATION MIDDLEWARE
// ============================================================================

import { Request, Response, NextFunction } from 'express';
import { APITokenUser, AuthRequest } from '../types';
import { getAuthService } from '../services/auth';
import { getRBACService } from '../services/rbac';
import { logger } from '@apent/common';



export interface ErrorResponse {
  success: false;
  message: string;
  error?: string;
  timestamp: string;
  path: string;
}

/**
 * Extract JWT token from request
 */
const extractToken = (req: Request): string | null => {
  const authHeader = req.headers.authorization;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }
  
  // Also check for token in cookies
  if (req.cookies && req.cookies.access_token) {
    return req.cookies.access_token;
  }
  
  return null;
};

/**
 * Send error response
 */
const sendErrorResponse = (
  res: Response, 
  status: number, 
  message: string, 
  error?: string
): void => {
  const errorResponse: ErrorResponse = {
    success: false,
    message,
    error,
    timestamp: new Date().toISOString(),
    path: res.req.path
  };
  
  res.status(status).json(errorResponse);
};

/**
 * Authentication middleware - validates JWT token and sets user context
 */
export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractToken(req);
    
    if (!token) {
      sendErrorResponse(res, 401, 'Access token required');
      return;
    }

    const authService = getAuthService();
    const tokenData = await authService.validateToken(token);
    
    if (!tokenData) {
      sendErrorResponse(res, 401, 'Invalid or expired token');
      return;
    }

    // Get user details with roles and permissions
    const user = await authService.getUserById(tokenData.userId);
    
    if (!user || !user.isActive) {
      sendErrorResponse(res, 401, 'User not found or inactive');
      return;
    }

    // Get user permissions
    const rbacService = getRBACService();
    const permissions = await rbacService.getUserPermissions(user.id);

    // Set user context
    req.user = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roles: user.roles.map(role => role.name),
      permissions,
      isActive: user.isActive
    };

    next();
  } catch (error) {
    logger.error('Authentication middleware error', {
      path: req.path,
      method: req.method,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    
    sendErrorResponse(res, 401, 'Authentication failed', 
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
};

/**
 * Optional authentication - sets user context if token is present but doesn't fail if missing
 */
export const optionalAuthenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractToken(req);
    
    if (!token) {
      next();
      return;
    }

    const authService = getAuthService();
    const tokenData = await authService.validateToken(token);
    
    if (tokenData) {
      const user = await authService.getUserById(tokenData.userId);
      
      if (user && user.isActive) {
        const rbacService = getRBACService();
        const permissions = await rbacService.getUserPermissions(user.id);

        req.user = {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          roles: user.roles.map((role: any) => role.name),
          permissions,
          isActive: user.isActive
        };
      }
    }

    next();
  } catch (error) {
    // Log error but don't fail the request
    logger.warn('Optional authentication error', {
      path: req.path,
      method: req.method,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    
    next();
  }
};

/**
 * Permission-based authorization middleware
 */
export const requirePermission = (permission: string) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendErrorResponse(res, 401, 'Authentication required');
      return;
    }

    if (!req.user.permissions.includes(permission)) {
      logger.warn('Permission denied', {
        userId: req.user.id,
        userEmail: req.user.email,
        requiredPermission: permission,
        userPermissions: req.user.permissions,
        path: req.path,
        method: req.method
      });
      
      sendErrorResponse(res, 403, 'Insufficient permissions');
      return;
    }

    next();
  };
};

/**
 * Require any of the provided permissions
 */
export const requireAnyPermission = (permissions: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendErrorResponse(res, 401, 'Authentication required');
      return;
    }

    const hasPermission = permissions.some(permission => 
      req.user!.permissions.includes(permission)
    );

    if (!hasPermission) {
      logger.warn('Permission denied - requires any of permissions', {
        userId: req.user.id,
        userEmail: req.user.email,
        requiredPermissions: permissions,
        userPermissions: req.user.permissions,
        path: req.path,
        method: req.method
      });
      
      sendErrorResponse(res, 403, 'Insufficient permissions');
      return;
    }

    next();
  };
};

/**
 * Require all of the provided permissions
 */
export const requireAllPermissions = (permissions: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendErrorResponse(res, 401, 'Authentication required');
      return;
    }

    const hasAllPermissions = permissions.every(permission => 
      req.user!.permissions.includes(permission)
    );

    if (!hasAllPermissions) {
      logger.warn('Permission denied - requires all permissions', {
        userId: req.user.id,
        userEmail: req.user.email,
        requiredPermissions: permissions,
        userPermissions: req.user.permissions,
        path: req.path,
        method: req.method
      });
      
      sendErrorResponse(res, 403, 'Insufficient permissions');
      return;
    }

    next();
  };
};

/**
 * Role-based authorization middleware
 */
export const requireRole = (role: string) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendErrorResponse(res, 401, 'Authentication required');
      return;
    }

    if (!req.user.roles.includes(role)) {
      logger.warn('Role access denied', {
        userId: req.user.id,
        userEmail: req.user.email,
        requiredRole: role,
        userRoles: req.user.roles,
        path: req.path,
        method: req.method
      });
      
      sendErrorResponse(res, 403, 'Insufficient role privileges');
      return;
    }

    next();
  };
};

/**
 * Require any of the provided roles
 */
export const requireAnyRole = (roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendErrorResponse(res, 401, 'Authentication required');
      return;
    }

    const hasRole = roles.some(role => req.user!.roles.includes(role));

    if (!hasRole) {
      logger.warn('Role access denied - requires any of roles', {
        userId: req.user.id,
        userEmail: req.user.email,
        requiredRoles: roles,
        userRoles: req.user.roles,
        path: req.path,
        method: req.method
      });
      
      sendErrorResponse(res, 403, 'Insufficient role privileges');
      return;
    }

    next();
  };
};

/**
 * Admin-only access middleware
 */
export const requireAdmin = requireAnyRole(['super_admin', 'admin']);

/**
 * Super admin-only access middleware  
 */
export const requireSuperAdmin = requireRole('super_admin');

/**
 * Manager-level access middleware
 */
export const requireManager = requireAnyRole(['super_admin', 'admin', 'manager']);

/**
 * Rate limiting middleware with user context
 */
export const createUserRateLimit = (windowMs: number, max: number) => {
  const userRequests = new Map<string, { count: number; resetTime: number }>();

  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const userId = req.user?.id || req.ip;
    const now = Date.now();
    const windowStart = now - windowMs;

    // Clean up old entries
    for (const [key, data] of userRequests.entries()) {
      if (data.resetTime < windowStart) {
        userRequests.delete(key);
      }
    }

    const userRequest = userRequests.get(userId || req.ip);
    
    if (!userRequest) {
      userRequests.set(userId || req.ip, { count: 1, resetTime: now });
      next();
      return;
    }

    if (userRequest.resetTime < windowStart) {
      userRequest.count = 1;
      userRequest.resetTime = now;
      next();
      return;
    }

    if (userRequest.count >= max) {
      logger.warn('Rate limit exceeded', {
        userId: req.user?.id,
        userEmail: req.user?.email,
        path: req.path,
        method: req.method,
        count: userRequest.count,
        max
      });
      
      sendErrorResponse(res, 429, 'Too many requests');
      return;
    }

    userRequest.count++;
    next();
  };
};

/**
 * Audit logging middleware - logs important actions
 */
export const auditLog = (action: string) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    // Store original end function
    const originalEnd = res.end.bind(res);
    
    // Override end function to capture response
    res.end = function(chunk?: any, encoding?: any, cb?: any): any {
      // Log the action
      logger.info('Audit log', {
        action,
        userId: req.user?.id,
        userEmail: req.user?.email,
        method: req.method,
        path: req.path,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        statusCode: res.statusCode,
        timestamp: new Date().toISOString(),
        requestBody: req.method !== 'GET' ? req.body : undefined,
        query: req.query
      });
      
      // Call original end function
      return originalEnd(chunk, encoding, cb);
    };

    next();
  };
};

/**
 * Resource ownership middleware - ensures user can only access their own resources
 */
export const requireOwnership = (userIdField: string = 'userId') => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendErrorResponse(res, 401, 'Authentication required');
      return;
    }

    const resourceUserId = req.params[userIdField] || req.body[userIdField];
    
    if (!resourceUserId) {
      sendErrorResponse(res, 400, `${userIdField} is required`);
      return;
    }

    if (resourceUserId !== req.user.id) {
      // Allow admins to access any resource
      if (!req.user.roles.some(role => ['super_admin', 'admin'].includes(role))) {
        logger.warn('Ownership access denied', {
          userId: req.user.id,
          userEmail: req.user.email,
          resourceUserId,
          path: req.path,
          method: req.method
        });
        
        sendErrorResponse(res, 403, 'Can only access your own resources');
        return;
      }
    }

    next();
  };
};