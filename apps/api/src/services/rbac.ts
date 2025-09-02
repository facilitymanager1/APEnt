// ============================================================================
// ROLE-BASED ACCESS CONTROL (RBAC) SERVICE
// ============================================================================

import { getDatabase } from './database';
import { logger } from '@apent/common';

export interface Permission {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  resource: string;
  action: string;
  isSystemPermission: boolean;
  createdAt: Date;
}

export interface Role {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  permissions: Permission[];
  isSystemRole: boolean;
  isActive: boolean;
  userCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateRoleRequest {
  name: string;
  displayName: string;
  description?: string;
  permissions: string[];
}

export interface UpdateRoleRequest {
  displayName?: string;
  description?: string;
  permissions?: string[];
  isActive?: boolean;
}

export interface AssignRoleRequest {
  userId: string;
  roleIds: string[];
}

// System permissions enum
export enum SystemPermissions {
  // User management
  USER_CREATE = 'user:create',
  USER_READ = 'user:read',
  USER_UPDATE = 'user:update',
  USER_DELETE = 'user:delete',
  
  // Role management
  ROLE_CREATE = 'role:create',
  ROLE_READ = 'role:read',
  ROLE_UPDATE = 'role:update',
  ROLE_DELETE = 'role:delete',
  
  // Procurement
  PROCUREMENT_CREATE = 'procurement:create',
  PROCUREMENT_READ = 'procurement:read',
  PROCUREMENT_UPDATE = 'procurement:update',
  PROCUREMENT_DELETE = 'procurement:delete',
  PROCUREMENT_APPROVE = 'procurement:approve',
  
  // Finance
  FINANCE_CREATE = 'finance:create',
  FINANCE_READ = 'finance:read',
  FINANCE_UPDATE = 'finance:update',
  FINANCE_DELETE = 'finance:delete',
  FINANCE_APPROVE = 'finance:approve',
  
  // CRM
  CRM_CREATE = 'crm:create',
  CRM_READ = 'crm:read',
  CRM_UPDATE = 'crm:update',
  CRM_DELETE = 'crm:delete',
  
  // Incentives
  INCENTIVE_CREATE = 'incentive:create',
  INCENTIVE_READ = 'incentive:read',
  INCENTIVE_UPDATE = 'incentive:update',
  INCENTIVE_DELETE = 'incentive:delete',
  INCENTIVE_APPROVE = 'incentive:approve',
  
  // Audit
  AUDIT_CREATE = 'audit:create',
  AUDIT_READ = 'audit:read',
  AUDIT_UPDATE = 'audit:update',
  AUDIT_DELETE = 'audit:delete',
  
  // System administration
  SYSTEM_ADMIN = 'system:admin',
  SYSTEM_MONITOR = 'system:monitor',
  SYSTEM_BACKUP = 'system:backup'
}

export class RBACService {
  private readonly db = getDatabase();

  /**
   * Initialize RBAC system with default permissions and roles
   */
  async initializeRBAC(): Promise<void> {
    try {
      logger.info('Initializing RBAC system...');
      
      await this.db.transaction(async (client) => {
        // Create system permissions
        await this.createSystemPermissions(client);
        
        // Create default roles
        await this.createDefaultRoles(client);
        
        logger.info('RBAC system initialized successfully');
      });
    } catch (error) {
      logger.error('Failed to initialize RBAC system', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Create system permissions
   */
  private async createSystemPermissions(client: any): Promise<void> {
    const permissions = [
      // User management
      { name: SystemPermissions.USER_CREATE, displayName: 'Create Users', resource: 'user', action: 'create' },
      { name: SystemPermissions.USER_READ, displayName: 'Read Users', resource: 'user', action: 'read' },
      { name: SystemPermissions.USER_UPDATE, displayName: 'Update Users', resource: 'user', action: 'update' },
      { name: SystemPermissions.USER_DELETE, displayName: 'Delete Users', resource: 'user', action: 'delete' },
      
      // Role management
      { name: SystemPermissions.ROLE_CREATE, displayName: 'Create Roles', resource: 'role', action: 'create' },
      { name: SystemPermissions.ROLE_READ, displayName: 'Read Roles', resource: 'role', action: 'read' },
      { name: SystemPermissions.ROLE_UPDATE, displayName: 'Update Roles', resource: 'role', action: 'update' },
      { name: SystemPermissions.ROLE_DELETE, displayName: 'Delete Roles', resource: 'role', action: 'delete' },
      
      // Procurement
      { name: SystemPermissions.PROCUREMENT_CREATE, displayName: 'Create Procurement', resource: 'procurement', action: 'create' },
      { name: SystemPermissions.PROCUREMENT_READ, displayName: 'Read Procurement', resource: 'procurement', action: 'read' },
      { name: SystemPermissions.PROCUREMENT_UPDATE, displayName: 'Update Procurement', resource: 'procurement', action: 'update' },
      { name: SystemPermissions.PROCUREMENT_DELETE, displayName: 'Delete Procurement', resource: 'procurement', action: 'delete' },
      { name: SystemPermissions.PROCUREMENT_APPROVE, displayName: 'Approve Procurement', resource: 'procurement', action: 'approve' },
      
      // Finance
      { name: SystemPermissions.FINANCE_CREATE, displayName: 'Create Finance Records', resource: 'finance', action: 'create' },
      { name: SystemPermissions.FINANCE_READ, displayName: 'Read Finance Records', resource: 'finance', action: 'read' },
      { name: SystemPermissions.FINANCE_UPDATE, displayName: 'Update Finance Records', resource: 'finance', action: 'update' },
      { name: SystemPermissions.FINANCE_DELETE, displayName: 'Delete Finance Records', resource: 'finance', action: 'delete' },
      { name: SystemPermissions.FINANCE_APPROVE, displayName: 'Approve Finance Records', resource: 'finance', action: 'approve' },
      
      // CRM
      { name: SystemPermissions.CRM_CREATE, displayName: 'Create CRM Records', resource: 'crm', action: 'create' },
      { name: SystemPermissions.CRM_READ, displayName: 'Read CRM Records', resource: 'crm', action: 'read' },
      { name: SystemPermissions.CRM_UPDATE, displayName: 'Update CRM Records', resource: 'crm', action: 'update' },
      { name: SystemPermissions.CRM_DELETE, displayName: 'Delete CRM Records', resource: 'crm', action: 'delete' },
      
      // Incentives
      { name: SystemPermissions.INCENTIVE_CREATE, displayName: 'Create Incentives', resource: 'incentive', action: 'create' },
      { name: SystemPermissions.INCENTIVE_READ, displayName: 'Read Incentives', resource: 'incentive', action: 'read' },
      { name: SystemPermissions.INCENTIVE_UPDATE, displayName: 'Update Incentives', resource: 'incentive', action: 'update' },
      { name: SystemPermissions.INCENTIVE_DELETE, displayName: 'Delete Incentives', resource: 'incentive', action: 'delete' },
      { name: SystemPermissions.INCENTIVE_APPROVE, displayName: 'Approve Incentives', resource: 'incentive', action: 'approve' },
      
      // Audit
      { name: SystemPermissions.AUDIT_CREATE, displayName: 'Create Audit Records', resource: 'audit', action: 'create' },
      { name: SystemPermissions.AUDIT_READ, displayName: 'Read Audit Records', resource: 'audit', action: 'read' },
      { name: SystemPermissions.AUDIT_UPDATE, displayName: 'Update Audit Records', resource: 'audit', action: 'update' },
      { name: SystemPermissions.AUDIT_DELETE, displayName: 'Delete Audit Records', resource: 'audit', action: 'delete' },
      
      // System
      { name: SystemPermissions.SYSTEM_ADMIN, displayName: 'System Administration', resource: 'system', action: 'admin' },
      { name: SystemPermissions.SYSTEM_MONITOR, displayName: 'System Monitoring', resource: 'system', action: 'monitor' },
      { name: SystemPermissions.SYSTEM_BACKUP, displayName: 'System Backup', resource: 'system', action: 'backup' }
    ];

    for (const perm of permissions) {
      await client.query(`
        INSERT INTO permissions (name, display_name, description, resource, action, is_system_permission)
        VALUES ($1, $2, $3, $4, $5, true)
        ON CONFLICT (name) DO NOTHING
      `, [perm.name, perm.displayName, perm.displayName, perm.resource, perm.action]);
    }
  }

  /**
   * Create default roles
   */
  private async createDefaultRoles(client: any): Promise<void> {
    const roles = [
      {
        name: 'super_admin',
        displayName: 'Super Administrator',
        description: 'Full system access',
        permissions: Object.values(SystemPermissions)
      },
      {
        name: 'admin',
        displayName: 'Administrator',
        description: 'Administrative access to most features',
        permissions: [
          SystemPermissions.USER_READ,
          SystemPermissions.USER_UPDATE,
          SystemPermissions.ROLE_READ,
          SystemPermissions.PROCUREMENT_READ,
          SystemPermissions.PROCUREMENT_CREATE,
          SystemPermissions.PROCUREMENT_UPDATE,
          SystemPermissions.FINANCE_READ,
          SystemPermissions.FINANCE_CREATE,
          SystemPermissions.FINANCE_UPDATE,
          SystemPermissions.CRM_READ,
          SystemPermissions.CRM_CREATE,
          SystemPermissions.CRM_UPDATE,
          SystemPermissions.INCENTIVE_READ,
          SystemPermissions.INCENTIVE_CREATE,
          SystemPermissions.INCENTIVE_UPDATE,
          SystemPermissions.AUDIT_READ,
          SystemPermissions.SYSTEM_MONITOR
        ]
      },
      {
        name: 'manager',
        displayName: 'Manager',
        description: 'Management level access',
        permissions: [
          SystemPermissions.PROCUREMENT_READ,
          SystemPermissions.PROCUREMENT_CREATE,
          SystemPermissions.PROCUREMENT_UPDATE,
          SystemPermissions.PROCUREMENT_APPROVE,
          SystemPermissions.FINANCE_READ,
          SystemPermissions.FINANCE_APPROVE,
          SystemPermissions.CRM_READ,
          SystemPermissions.CRM_CREATE,
          SystemPermissions.CRM_UPDATE,
          SystemPermissions.INCENTIVE_READ,
          SystemPermissions.INCENTIVE_APPROVE,
          SystemPermissions.AUDIT_READ
        ]
      },
      {
        name: 'employee',
        displayName: 'Employee',
        description: 'Standard employee access',
        permissions: [
          SystemPermissions.PROCUREMENT_READ,
          SystemPermissions.PROCUREMENT_CREATE,
          SystemPermissions.FINANCE_READ,
          SystemPermissions.CRM_READ,
          SystemPermissions.CRM_CREATE,
          SystemPermissions.INCENTIVE_READ
        ]
      },
      {
        name: 'user',
        displayName: 'User',
        description: 'Basic user access',
        permissions: [
          SystemPermissions.PROCUREMENT_READ,
          SystemPermissions.CRM_READ,
          SystemPermissions.INCENTIVE_READ
        ]
      },
      {
        name: 'auditor',
        displayName: 'Auditor',
        description: 'Audit-focused access',
        permissions: [
          SystemPermissions.AUDIT_READ,
          SystemPermissions.AUDIT_CREATE,
          SystemPermissions.AUDIT_UPDATE,
          SystemPermissions.FINANCE_READ,
          SystemPermissions.PROCUREMENT_READ,
          SystemPermissions.CRM_READ,
          SystemPermissions.INCENTIVE_READ
        ]
      }
    ];

    for (const role of roles) {
      // Create role
      await client.query(`
        INSERT INTO roles (name, display_name, description, permissions, is_system_role)
        VALUES ($1, $2, $3, $4, true)
        ON CONFLICT (name) DO NOTHING
      `, [role.name, role.displayName, role.description, JSON.stringify(role.permissions)]);
    }
  }

  /**
   * Check if user has permission
   */
  async hasPermission(userId: string, permission: string): Promise<boolean> {
    try {
      const result = await this.db.queryOne(`
        SELECT 1 FROM users u
        JOIN user_roles ur ON u.id = ur.user_id
        JOIN roles r ON ur.role_id = r.id
        WHERE u.id = $1 AND u.is_active = true AND r.is_active = true
        AND r.permissions::jsonb ? $2
      `, [userId, permission]);

      return !!result;
    } catch (error) {
      logger.error('Error checking permission', {
        userId,
        permission,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  }

  /**
   * Check if user has any of the provided permissions
   */
  async hasAnyPermission(userId: string, permissions: string[]): Promise<boolean> {
    try {
      for (const permission of permissions) {
        if (await this.hasPermission(userId, permission)) {
          return true;
        }
      }
      return false;
    } catch (error) {
      logger.error('Error checking permissions', {
        userId,
        permissions,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  }

  /**
   * Check if user has all provided permissions
   */
  async hasAllPermissions(userId: string, permissions: string[]): Promise<boolean> {
    try {
      for (const permission of permissions) {
        if (!(await this.hasPermission(userId, permission))) {
          return false;
        }
      }
      return true;
    } catch (error) {
      logger.error('Error checking permissions', {
        userId,
        permissions,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  }

  /**
   * Get all permissions for a user
   */
  async getUserPermissions(userId: string): Promise<string[]> {
    try {
      const result = await this.db.query(`
        SELECT DISTINCT jsonb_array_elements_text(r.permissions) as permission
        FROM users u
        JOIN user_roles ur ON u.id = ur.user_id
        JOIN roles r ON ur.role_id = r.id
        WHERE u.id = $1 AND u.is_active = true AND r.is_active = true
      `, [userId]);

      return result.map(row => row.permission);
    } catch (error) {
      logger.error('Error getting user permissions', {
        userId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return [];
    }
  }

  /**
   * Create a new role
   */
  async createRole(data: CreateRoleRequest, createdBy: string): Promise<Role> {
    try {
      // Validate permissions exist
      const validPermissions = await this.validatePermissions(data.permissions);
      if (!validPermissions) {
        throw new Error('One or more permissions are invalid');
      }

      const role = await this.db.queryOne(`
        INSERT INTO roles (name, display_name, description, permissions, created_by)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `, [data.name, data.displayName, data.description, JSON.stringify(data.permissions), createdBy]);

      logger.info('Role created successfully', { roleId: role.id, roleName: role.name });

      return await this.getRoleById(role.id);
    } catch (error) {
      logger.error('Failed to create role', {
        roleName: data.name,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Update an existing role
   */
  async updateRole(roleId: string, data: UpdateRoleRequest, updatedBy: string): Promise<Role> {
    try {
      if (data.permissions) {
        const validPermissions = await this.validatePermissions(data.permissions);
        if (!validPermissions) {
          throw new Error('One or more permissions are invalid');
        }
      }

      const updateFields: string[] = [];
      const updateValues: any[] = [];
      let paramCount = 1;

      if (data.displayName !== undefined) {
        updateFields.push(`display_name = $${paramCount++}`);
        updateValues.push(data.displayName);
      }

      if (data.description !== undefined) {
        updateFields.push(`description = $${paramCount++}`);
        updateValues.push(data.description);
      }

      if (data.permissions !== undefined) {
        updateFields.push(`permissions = $${paramCount++}`);
        updateValues.push(JSON.stringify(data.permissions));
      }

      if (data.isActive !== undefined) {
        updateFields.push(`is_active = $${paramCount++}`);
        updateValues.push(data.isActive);
      }

      updateFields.push(`updated_at = NOW()`);
      updateFields.push(`updated_by = $${paramCount++}`);
      updateValues.push(updatedBy);
      updateValues.push(roleId);

      await this.db.query(`
        UPDATE roles SET ${updateFields.join(', ')}
        WHERE id = $${paramCount}
      `, updateValues);

      logger.info('Role updated successfully', { roleId });

      return await this.getRoleById(roleId);
    } catch (error) {
      logger.error('Failed to update role', {
        roleId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Get role by ID
   */
  async getRoleById(roleId: string): Promise<Role> {
    const role = await this.db.queryOne(`
      SELECT r.*, 
             (SELECT COUNT(*) FROM user_roles ur WHERE ur.role_id = r.id) as user_count
      FROM roles r 
      WHERE r.id = $1
    `, [roleId]);

    if (!role) {
      throw new Error('Role not found');
    }

    // Get permissions details
    const permissions = await this.getPermissionsByNames(role.permissions || []);

    return {
      id: role.id,
      name: role.name,
      displayName: role.display_name,
      description: role.description,
      permissions,
      isSystemRole: role.is_system_role,
      isActive: role.is_active,
      userCount: parseInt(role.user_count),
      createdAt: role.created_at,
      updatedAt: role.updated_at
    };
  }

  /**
   * Get all roles with pagination
   */
  async getRoles(page: number = 1, limit: number = 50): Promise<{ roles: Role[]; total: number }> {
    const offset = (page - 1) * limit;

    const [roles, countResult] = await Promise.all([
      this.db.query(`
        SELECT r.*, 
               (SELECT COUNT(*) FROM user_roles ur WHERE ur.role_id = r.id) as user_count
        FROM roles r 
        ORDER BY r.created_at DESC
        LIMIT $1 OFFSET $2
      `, [limit, offset]),
      
      this.db.queryOne('SELECT COUNT(*) as total FROM roles')
    ]);

    const rolesWithPermissions = await Promise.all(
      roles.map(async (role) => {
        const permissions = await this.getPermissionsByNames(role.permissions || []);
        
        return {
          id: role.id,
          name: role.name,
          displayName: role.display_name,
          description: role.description,
          permissions,
          isSystemRole: role.is_system_role,
          isActive: role.is_active,
          userCount: parseInt(role.user_count),
          createdAt: role.created_at,
          updatedAt: role.updated_at
        };
      })
    );

    return {
      roles: rolesWithPermissions,
      total: parseInt(countResult?.total || '0')
    };
  }

  /**
   * Assign roles to user
   */
  async assignRolesToUser(data: AssignRoleRequest, assignedBy: string): Promise<void> {
    try {
      await this.db.transaction(async (client) => {
        // Remove existing roles
        await client.query('DELETE FROM user_roles WHERE user_id = $1', [data.userId]);

        // Assign new roles
        for (const roleId of data.roleIds) {
          await client.query(`
            INSERT INTO user_roles (user_id, role_id, assigned_by)
            VALUES ($1, $2, $3)
          `, [data.userId, roleId, assignedBy]);
        }
      });

      logger.info('Roles assigned to user successfully', { 
        userId: data.userId, 
        roleIds: data.roleIds 
      });
    } catch (error) {
      logger.error('Failed to assign roles to user', {
        userId: data.userId,
        roleIds: data.roleIds,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Get permissions by names
   */
  private async getPermissionsByNames(permissionNames: string[]): Promise<Permission[]> {
    if (permissionNames.length === 0) return [];

    const permissions = await this.db.query(`
      SELECT * FROM permissions 
      WHERE name = ANY($1)
      ORDER BY name
    `, [permissionNames]);

    return permissions.map(perm => ({
      id: perm.id,
      name: perm.name,
      displayName: perm.display_name,
      description: perm.description,
      resource: perm.resource,
      action: perm.action,
      isSystemPermission: perm.is_system_permission,
      createdAt: perm.created_at
    }));
  }

  /**
   * Validate that permissions exist
   */
  private async validatePermissions(permissionNames: string[]): Promise<boolean> {
    if (permissionNames.length === 0) return true;

    const result = await this.db.queryOne(`
      SELECT COUNT(*) as count FROM permissions 
      WHERE name = ANY($1)
    `, [permissionNames]);

    return parseInt(result?.count || '0') === permissionNames.length;
  }

  /**
   * Get all available permissions
   */
  async getAllPermissions(): Promise<Permission[]> {
    const permissions = await this.db.query(`
      SELECT * FROM permissions 
      ORDER BY resource, action
    `);

    return permissions.map(perm => ({
      id: perm.id,
      name: perm.name,
      displayName: perm.display_name,
      description: perm.description,
      resource: perm.resource,
      action: perm.action,
      isSystemPermission: perm.is_system_permission,
      createdAt: perm.created_at
    }));
  }

  /**
   * Delete role (soft delete)
   */
  async deleteRole(roleId: string, deletedBy: string): Promise<void> {
    // Check if it's a system role
    const role = await this.db.queryOne(
      'SELECT is_system_role FROM roles WHERE id = $1',
      [roleId]
    );

    if (!role) {
      throw new Error('Role not found');
    }

    if (role.is_system_role) {
      throw new Error('Cannot delete system role');
    }

    // Check if role has users
    const userCount = await this.db.queryOne(
      'SELECT COUNT(*) as count FROM user_roles WHERE role_id = $1',
      [roleId]
    );

    if (parseInt(userCount?.count || '0') > 0) {
      throw new Error('Cannot delete role that has users assigned');
    }

    await this.db.query(`
      UPDATE roles 
      SET is_active = false, updated_at = NOW(), updated_by = $1
      WHERE id = $2
    `, [deletedBy, roleId]);

    logger.info('Role deleted successfully', { roleId });
  }
}

// Singleton instance
let rbacService: RBACService | null = null;

export const getRBACService = (): RBACService => {
  if (!rbacService) {
    rbacService = new RBACService();
  }
  return rbacService;
};

export default RBACService;
