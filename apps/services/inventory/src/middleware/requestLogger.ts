import { Request, Response, NextFunction } from 'express';
import { createServiceLogger } from '@apent/common';

const logger = createServiceLogger('inventory');

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    username: string;
    email: string;
    roles: string[];
    permissions: string[];
  };
}

export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
  const startTime = Date.now();
  
  // Log request details
  logger.info('Request received', {
    method: req.method,
    path: req.path,
    query: req.query,
    userAgent: req.get('User-Agent'),
    ip: req.ip,
    contentLength: req.get('Content-Length'),
    userId: (req as AuthenticatedRequest).user?.id
  });

  // Log response when finished
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    logger.info('Request completed', {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      userId: (req as AuthenticatedRequest).user?.id
    });
  });

  next();
};

export const validateInventoryPermission = (permission: string) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const user = req.user;
    
    if (!user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required'
        }
      });
      return;
    }

    if (!user.permissions.includes(permission) && !user.permissions.includes('inventory:admin')) {
      logger.warn('Permission denied', {
        userId: user.id,
        requiredPermission: permission,
        userPermissions: user.permissions,
        path: req.path,
        method: req.method
      });
      
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Insufficient permissions. Required: ${permission}`
        }
      });
      return;
    }

    next();
  };
};

// Simulate authentication middleware (replace with actual auth)
export const simulateAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  // Simulate user from headers (replace with actual JWT validation)
  const userId = req.header('X-User-ID') || 'user-123';
  const userRole = req.header('X-User-Role') || 'inventory_manager';
  
  req.user = {
    id: userId,
    username: `user_${userId}`,
    email: `${userId}@apent.com`,
    roles: [userRole],
    permissions: getPermissionsForRole(userRole)
  };
  
  next();
};

function getPermissionsForRole(role: string): string[] {
  const rolePermissions: Record<string, string[]> = {
    admin: ['inventory:admin'],
    inventory_manager: [
      'inventory:read',
      'inventory:write',
      'inventory:grn_create',
      'inventory:grn_complete',
      'inventory:adjustment_create',
      'inventory:adjustment_approve',
      'inventory:movement_create',
      'inventory:batch_manage',
      'inventory:cycle_count'
    ],
    warehouse_operator: [
      'inventory:read',
      'inventory:grn_create',
      'inventory:movement_create',
      'inventory:cycle_count'
    ],
    viewer: ['inventory:read']
  };
  
  return rolePermissions[role] || ['inventory:read'];
}
