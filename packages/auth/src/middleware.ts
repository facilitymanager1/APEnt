import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, extractTokenFromHeader, createSecurityContext } from './jwt';
import { hasPermission, hasAnyPermission } from './rbac';
import { User, JWTPayload } from './types';

// Extend Express Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: User;
      token?: JWTPayload;
      securityContext?: any;
    }
  }
}

// Auth request interface for compatibility
export interface AuthRequest extends Request {
  user?: User;
  token?: JWTPayload;
  securityContext?: any;
}

/**
 * Middleware to authenticate JWT token
 */
export const authenticateToken = (req: Request, res: Response, next: NextFunction): void => {
  try {
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);
    
    if (!token) {
      res.status(401).json({ 
        success: false, 
        error: 'Access token required',
        code: 'MISSING_TOKEN'
      });
      return;
    }

    const decoded = verifyAccessToken(token);
    const securityContext = createSecurityContext(
      decoded, 
      req.ip || req.connection.remoteAddress || 'unknown',
      req.get('User-Agent') || 'unknown'
    );

    // Create a mock user object based on token data
    // In production, this should fetch from database
    const user: User = {
      id: decoded.userId,
      email: decoded.email || 'user@example.com',
      firstName: 'User',
      lastName: 'Name',
      isActive: true,
      role: {
        id: 'role_user',
        name: decoded.role || 'user',
        description: 'User role',
        isSystemRole: false,
        riskLevel: 'medium',
        permissions: []
      },
      permissions: (decoded.permissions || []).map((perm: any) => 
        typeof perm === 'string' ? {
          id: `perm_${perm.replace(':', '_')}`,
          name: perm,
          resource: perm.split(':')[0] || 'unknown',
          action: perm.split(':')[1] || 'unknown',
          description: `Permission for ${perm}`,
          riskLevel: 'medium' as const
        } : perm
      ),
      isBiometricEnabled: false,
      registeredDevices: [],
      failedLoginAttempts: 0,
      mfaEnabled: false,
      lastLoginAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    req.user = user;
    req.token = decoded;
    req.securityContext = securityContext;
    
    next();
  } catch (error: any) {
    res.status(401).json({ 
      success: false, 
      error: 'Invalid or expired token',
      code: 'INVALID_TOKEN',
      message: error.message 
    });
  }
};

/**
 * Middleware to require specific permission
 */
export const requirePermission = (resource: string, action: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !req.securityContext) {
      res.status(401).json({ 
        success: false, 
        error: 'Authentication required',
        code: 'NOT_AUTHENTICATED'
      });
      return;
    }

    const permissionResult = hasPermission(
      req.user, 
      resource, 
      action, 
      req.securityContext
    );

    if (!permissionResult.allowed) {
      res.status(403).json({ 
        success: false, 
        error: 'Insufficient permissions',
        code: 'FORBIDDEN',
        reason: permissionResult.reason,
        requiresBiometric: permissionResult.requiresBiometric
      });
      return;
    }

    next();
  };
};

/**
 * Middleware to require any of the specified permissions
 */
export const requirePermissions = (permissions: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !req.securityContext) {
      res.status(401).json({ 
        success: false, 
        error: 'Authentication required',
        code: 'NOT_AUTHENTICATED'
      });
      return;
    }

    const hasAnyPerm = hasAnyPermission(req.user, permissions, req.securityContext);

    if (!hasAnyPerm) {
      res.status(403).json({ 
        success: false, 
        error: 'Insufficient permissions',
        code: 'FORBIDDEN',
        requiredPermissions: permissions
      });
      return;
    }

    next();
  };
};

/**
 * Middleware to require specific role
 */
export const requireRole = (role: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ 
        success: false, 
        error: 'Authentication required',
        code: 'NOT_AUTHENTICATED'
      });
      return;
    }

    if (req.user.role.name !== role) {
      res.status(403).json({ 
        success: false, 
        error: 'Insufficient role permissions',
        code: 'FORBIDDEN',
        requiredRole: role,
        userRole: req.user.role.name
      });
      return;
    }

    next();
  };
};

/**
 * Optional authentication middleware (doesn't fail if no token)
 */
export const optionalAuth = (req: Request, res: Response, next: NextFunction): void => {
  try {
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);
    
    if (token) {
      const decoded = verifyAccessToken(token);
      const securityContext = createSecurityContext(
        decoded, 
        req.ip || req.connection.remoteAddress || 'unknown',
        req.get('User-Agent') || 'unknown'
      );

      // Create a mock user object based on token data
      const user: User = {
        id: decoded.userId,
        email: decoded.email || 'user@example.com',
        firstName: 'User',
        lastName: 'Name',
        isActive: true,
        role: {
          id: 'role_user',
          name: decoded.role || 'user',
          description: 'User role',
          isSystemRole: false,
          riskLevel: 'medium',
          permissions: []
        },
        permissions: (decoded.permissions || []).map((perm: any) => 
        typeof perm === 'string' ? {
          id: `perm_${perm.replace(':', '_')}`,
          name: perm,
          resource: perm.split(':')[0] || 'unknown',
          action: perm.split(':')[1] || 'unknown',
          description: `Permission for ${perm}`,
          riskLevel: 'medium' as const
        } : perm
      ),
        isBiometricEnabled: false,
      registeredDevices: [],
      failedLoginAttempts: 0,
      mfaEnabled: false,
        lastLoginAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      req.user = user;
      req.token = decoded;
      req.securityContext = securityContext;
    }
    
    next();
  } catch (error) {
    // For optional auth, we continue even if token is invalid
    next();
  }
};