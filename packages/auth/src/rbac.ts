import { User, Permission, Role, SecurityContext } from './types';
import { calculateBiometricRiskScore, requiresBiometricAuth } from './biometric';

/**
 * Enhanced permission check with risk assessment
 */
export const hasPermission = (
  user: User, 
  resource: string, 
  action: string,
  context?: SecurityContext,
  metadata?: any
): { 
  allowed: boolean; 
  requiresBiometric?: boolean; 
  riskScore?: number;
  reason?: string;
} => {
  // Admin users have elevated access but still subject to risk assessment
  const isAdmin = user.role.name === 'admin';
  
  // Check if user has the permission
  const hasDirectPermission = user.permissions.some(
    (permission: Permission) => 
      permission.resource === resource && permission.action === action
  );
  
  const hasRolePermission = user.role.permissions.some(
    (permission: Permission) => 
      permission.resource === resource && permission.action === action
  );
  
  const hasWildcardPermission = user.permissions.some(
    (permission: Permission) => 
      (permission.resource === resource && permission.action === '*') ||
      (permission.resource === '*' && permission.action === '*')
  );
  
  if (!hasDirectPermission && !hasRolePermission && !hasWildcardPermission && !isAdmin) {
    return { 
      allowed: false, 
      reason: 'Insufficient permissions' 
    };
  }
  
  // Check if account is active
  if (!user.isActive) {
    return { 
      allowed: false, 
      reason: 'Account is inactive' 
    };
  }
  
  // Risk-based assessment
  if (context) {
    const riskScore = calculateBiometricRiskScore(context, resource, action, metadata);
    const needsBiometric = requiresBiometricAuth(resource, action, metadata?.amount);
    
    // Find the specific permission to check its requirements
    const permission = user.permissions.find(p => 
      p.resource === resource && p.action === action
    ) || user.role.permissions.find(p => 
      p.resource === resource && p.action === action
    );
    
    if (permission) {
      // Check if permission explicitly requires biometric
      if (permission.requiresBiometric || needsBiometric) {
        if (!context.biometricVerified) {
          return {
            allowed: false,
            requiresBiometric: true,
            riskScore,
            reason: 'Biometric verification required'
          };
        }
      }
      
      // Check if permission requires approval
      if (permission.requiresApproval && riskScore > 80) {
        return {
          allowed: false,
          riskScore,
          reason: 'Administrative approval required for high-risk action'
        };
      }
    }
    
    // High risk score requires additional verification even for admins
    if (riskScore > 90 && !context.biometricVerified) {
      return {
        allowed: false,
        requiresBiometric: true,
        riskScore,
        reason: 'High risk score requires biometric verification'
      };
    }
  }
  
  return { 
    allowed: true,
    riskScore: context ? calculateBiometricRiskScore(context, resource, action, metadata) : 0
  };
};

/**
 * Check if user has any of the specified permissions
 */
export const hasAnyPermission = (
  user: User, 
  permissions: string[],
  context?: SecurityContext
): boolean => {
  return permissions.some(permission => {
    const [resource, action] = permission.split(':');
    return hasPermission(user, resource, action, context).allowed;
  });
};

/**
 * Check if user has all specified permissions
 */
export const hasAllPermissions = (
  user: User, 
  permissions: string[],
  context?: SecurityContext
): boolean => {
  return permissions.every(permission => {
    const [resource, action] = permission.split(':');
    return hasPermission(user, resource, action, context).allowed;
  });
};

/**
 * Check if user has specific role
 */
export const hasRole = (user: User, role: string): boolean => {
  return user.role.name === role;
};

/**
 * Check if user has any of the specified roles
 */
export const hasAnyRole = (user: User, roles: string[]): boolean => {
  return roles.includes(user.role.name);
};

/**
 * Get all user permissions (direct + role-based)
 */
export const getUserPermissions = (user: User): Permission[] => {
  const allPermissions = [...user.permissions, ...user.role.permissions];
  
  // Remove duplicates based on resource and action
  const uniquePermissions = allPermissions.filter((permission, index, self) => 
    index === self.findIndex(p => 
      p.resource === permission.resource && p.action === permission.action
    )
  );
  
  return uniquePermissions;
};

/**
 * Check if user can access resource with any action
 */
export const canAccessResource = (
  user: User, 
  resource: string,
  context?: SecurityContext
): boolean => {
  return hasAnyPermission(user, [
    `${resource}:read`,
    `${resource}:write`,
    `${resource}:delete`,
  ], context);
};

/**
 * Enhanced role permissions mapping with risk levels
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, Array<{
  permission: string;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  requiresBiometric?: boolean;
  requiresApproval?: boolean;
}>> = {
  admin: [
    { permission: 'procurement:read', riskLevel: 'low' },
    { permission: 'procurement:write', riskLevel: 'medium' },
    { permission: 'procurement:delete', riskLevel: 'critical', requiresBiometric: true },
    { permission: 'finance:read', riskLevel: 'low' },
    { permission: 'finance:write', riskLevel: 'high', requiresBiometric: true },
    { permission: 'finance:delete', riskLevel: 'critical', requiresBiometric: true },
    { permission: 'crm:read', riskLevel: 'low' },
    { permission: 'crm:write', riskLevel: 'medium' },
    { permission: 'crm:delete', riskLevel: 'high', requiresBiometric: true },
    { permission: 'incentive:read', riskLevel: 'low' },
    { permission: 'incentive:write', riskLevel: 'high' },
    { permission: 'incentive:delete', riskLevel: 'critical', requiresBiometric: true },
    { permission: 'audit:read', riskLevel: 'medium' },
    { permission: 'audit:write', riskLevel: 'critical', requiresBiometric: true, requiresApproval: true },
    { permission: 'audit:delete', riskLevel: 'critical', requiresBiometric: true, requiresApproval: true },
    { permission: 'users:read', riskLevel: 'medium' },
    { permission: 'users:write', riskLevel: 'high', requiresBiometric: true },
    { permission: 'users:delete', riskLevel: 'critical', requiresBiometric: true },
  ],
  manager: [
    { permission: 'procurement:read', riskLevel: 'low' },
    { permission: 'procurement:write', riskLevel: 'medium' },
    { permission: 'finance:read', riskLevel: 'low' },
    { permission: 'finance:write', riskLevel: 'high', requiresBiometric: true },
    { permission: 'crm:read', riskLevel: 'low' },
    { permission: 'crm:write', riskLevel: 'medium' },
    { permission: 'incentive:read', riskLevel: 'low' },
    { permission: 'incentive:write', riskLevel: 'medium' },
    { permission: 'audit:read', riskLevel: 'medium' },
  ],
  user: [
    { permission: 'procurement:read', riskLevel: 'low' },
    { permission: 'finance:read', riskLevel: 'low' },
    { permission: 'crm:read', riskLevel: 'low' },
    { permission: 'incentive:read', riskLevel: 'low' },
    { permission: 'audit:read', riskLevel: 'low' },
  ],
  viewer: [
    { permission: 'procurement:read', riskLevel: 'low' },
    { permission: 'finance:read', riskLevel: 'low' },
    { permission: 'crm:read', riskLevel: 'low' },
    { permission: 'incentive:read', riskLevel: 'low' },
    { permission: 'audit:read', riskLevel: 'low' },
  ],
};

/**
 * Create role with enhanced permissions
 */
export const createRoleWithPermissions = (roleName: string): Role => {
  const rolePermissions = DEFAULT_ROLE_PERMISSIONS[roleName] || [];
  
  return {
    id: `role_${roleName}`,
    name: roleName,
    description: `${roleName.charAt(0).toUpperCase() + roleName.slice(1)} role`,
    isSystemRole: ['admin', 'manager'].includes(roleName),
    riskLevel: roleName === 'admin' ? 'critical' : 
               roleName === 'manager' ? 'high' : 
               'medium',
    permissions: rolePermissions.map(rp => {
      const [resource, action] = rp.permission.split(':');
      return {
        id: `perm_${rp.permission.replace(':', '_')}`,
        name: rp.permission,
        resource,
        action,
        description: `${action.charAt(0).toUpperCase() + action.slice(1)} access to ${resource}`,
        riskLevel: rp.riskLevel,
        requiresBiometric: rp.requiresBiometric,
        requiresApproval: rp.requiresApproval,
      };
    }),
  };
};

/**
 * Validate permission request with context
 */
export const validatePermissionRequest = (
  user: User,
  resource: string,
  action: string,
  context: SecurityContext,
  metadata?: any
): {
  allowed: boolean;
  requiresBiometric: boolean;
  requiresApproval: boolean;
  riskScore: number;
  reason?: string;
  challengeId?: string;
} => {
  const result = hasPermission(user, resource, action, context, metadata);
  
  return {
    allowed: result.allowed,
    requiresBiometric: result.requiresBiometric || false,
    requiresApproval: false, // This would be determined by business rules
    riskScore: result.riskScore || 0,
    reason: result.reason,
  };
};

/**
 * Get user's effective permissions considering context
 */
export const getEffectivePermissions = (
  user: User,
  context?: SecurityContext
): Array<Permission & { effectiveRiskLevel: number }> => {
  const permissions = getUserPermissions(user);
  
  return permissions.map(permission => {
    const riskScore = context ? 
      calculateBiometricRiskScore(context, permission.resource, permission.action) : 0;
    
    return {
      ...permission,
      effectiveRiskLevel: riskScore,
    };
  });
};
