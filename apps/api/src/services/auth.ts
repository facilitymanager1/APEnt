// ============================================================================
// AUTHENTICATION SERVICE
// ============================================================================

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { getDatabase } from './database';
import { logger } from '@apent/common';

export interface User {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  phone?: string;
  employeeId?: string;
  department?: string;
  managerId?: string;
  isActive: boolean;
  emailVerified: boolean;
  lastLoginAt?: Date;
  roles: Role[];
  permissions: string[];
  profile: Record<string, any>;
  preferences: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface Role {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  permissions: string[];
  isSystemRole: boolean;
  isActive: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  employeeId?: string;
  department?: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResult {
  user: User;
  tokens: TokenPair;
}


/**
 * AuthenticationService
 *
 * Enforces secure secret management: JWT secrets must be set in environment variables.
 * Throws error and prevents app start if secrets are missing.
 *
 * Rationale: Prevents use of insecure fallback defaults, mitigating critical security risk.
 * Time Complexity: O(1) for secret validation at startup.
 */
export class AuthenticationService {
  private readonly db = getDatabase();
  private readonly JWT_SECRET: string;
  private readonly JWT_REFRESH_SECRET: string;
  private readonly ACCESS_TOKEN_EXPIRY = '15m';
  private readonly REFRESH_TOKEN_EXPIRY = '7d';
  private readonly SALT_ROUNDS = 12;

  constructor() {
    this.JWT_SECRET = process.env.JWT_SECRET || '';
    this.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || '';
    if (!this.JWT_SECRET || this.JWT_SECRET === 'your-secret-key') {
      throw new Error('FATAL: JWT_SECRET environment variable must be set and not use the default value.');
    }
    if (!this.JWT_REFRESH_SECRET || this.JWT_REFRESH_SECRET === 'your-refresh-secret') {
      throw new Error('FATAL: JWT_REFRESH_SECRET environment variable must be set and not use the default value.');
    }
  }

  /**
   * Register a new user
   */
  async register(data: RegisterRequest): Promise<AuthResult> {
    try {
      // Check if user already exists
      const existingUser = await this.db.queryOne(
        'SELECT id FROM users WHERE email = $1 OR username = $2',
        [data.email, data.username]
      );

      if (existingUser) {
        throw new Error('User already exists with this email or username');
      }

      // Hash password
      const passwordHash = await bcrypt.hash(data.password, this.SALT_ROUNDS);

      // Create user in transaction
      const user = await this.db.transaction(async (client) => {
        // Insert user
        const userResult = await client.query(`
          INSERT INTO users (
            email, username, password_hash, first_name, last_name, 
            phone, employee_id, department, email_verified
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          RETURNING *
        `, [
          data.email,
          data.username,
          passwordHash,
          data.firstName,
          data.lastName,
          data.phone,
          data.employeeId,
          data.department,
          false
        ]);

        const userId = userResult.rows[0].id;

        // Assign default role (user)
        const defaultRole = await client.query(
          'SELECT id FROM roles WHERE name = $1 AND is_active = true',
          ['user']
        );

        if (defaultRole.rows.length > 0) {
          await client.query(
            'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)',
            [userId, defaultRole.rows[0].id]
          );
        }

        return userResult.rows[0];
      });

      // Get full user data with roles
      const fullUser = await this.getUserById(user.id);
      if (!fullUser) {
        throw new Error('Failed to retrieve created user');
      }

      // Generate tokens
      const tokens = await this.generateTokens(fullUser);

      // Update last login
      await this.updateLastLogin(fullUser.id);

      logger.info('User registered successfully', { 
        userId: fullUser.id, 
        email: fullUser.email 
      });

      return { user: fullUser, tokens };
    } catch (error) {
      logger.error('User registration failed', {
        email: data.email,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Login user with email and password
   */
  async login(data: LoginRequest): Promise<AuthResult> {
    try {
      // Get user with password hash
      const userRow = await this.db.queryOne(`
        SELECT u.*, array_agg(r.name) as role_names
        FROM users u
        LEFT JOIN user_roles ur ON u.id = ur.user_id
        LEFT JOIN roles r ON ur.role_id = r.id AND r.is_active = true
        WHERE u.email = $1 AND u.is_active = true
        GROUP BY u.id
      `, [data.email]);

      if (!userRow) {
        throw new Error('Invalid email or password');
      }

      // Verify password
      const isValidPassword = await bcrypt.compare(data.password, userRow.password_hash);
      if (!isValidPassword) {
        throw new Error('Invalid email or password');
      }

      // Get full user data
      const user = await this.getUserById(userRow.id);
      if (!user) {
        throw new Error('User not found');
      }

      // Generate tokens
      const tokens = await this.generateTokens(user, data.rememberMe);

      // Update last login
      await this.updateLastLogin(user.id);

      logger.info('User logged in successfully', { 
        userId: user.id, 
        email: user.email 
      });

      return { user, tokens };
    } catch (error) {
      logger.error('User login failed', {
        email: data.email,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(refreshToken: string): Promise<TokenPair> {
    try {
      // Verify refresh token
      const decoded = jwt.verify(refreshToken, this.JWT_REFRESH_SECRET) as any;
      
      // Get user
      const user = await this.getUserById(decoded.userId);
      if (!user || !user.isActive) {
        throw new Error('Invalid refresh token');
      }

      // Generate new tokens
      return await this.generateTokens(user);
    } catch (error) {
      logger.error('Token refresh failed', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw new Error('Invalid refresh token');
    }
  }

  /**
   * Logout user (invalidate refresh token)
   */
  async logout(userId: string, refreshToken: string): Promise<void> {
    try {
      // Add refresh token to blacklist
      await this.db.query(`
        INSERT INTO token_blacklist (token, user_id, created_at)
        VALUES ($1, $2, NOW())
      `, [refreshToken, userId]);

      logger.info('User logged out successfully', { userId });
    } catch (error) {
      logger.error('Logout failed', {
        userId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Verify access token
   */
  async verifyAccessToken(token: string): Promise<User | null> {
    try {
      const decoded = jwt.verify(token, this.JWT_SECRET) as any;
      const user = await this.getUserById(decoded.userId);
      
      return user && user.isActive ? user : null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Get user by ID with roles and permissions
   */
  async getUserById(userId: string): Promise<User | null> {
    try {
      const userRow = await this.db.queryOne(`
        SELECT 
          u.*,
          array_agg(DISTINCT r.id) FILTER (WHERE r.id IS NOT NULL) as role_ids,
          array_agg(DISTINCT r.name) FILTER (WHERE r.name IS NOT NULL) as role_names,
          array_agg(DISTINCT r.display_name) FILTER (WHERE r.display_name IS NOT NULL) as role_display_names,
          array_agg(DISTINCT jsonb_array_elements_text(r.permissions)) FILTER (WHERE r.permissions IS NOT NULL) as all_permissions
        FROM users u
        LEFT JOIN user_roles ur ON u.id = ur.user_id
        LEFT JOIN roles r ON ur.role_id = r.id AND r.is_active = true
        WHERE u.id = $1
        GROUP BY u.id
      `, [userId]);

      if (!userRow) {
        return null;
      }

      // Get roles
      const roles: Role[] = [];
      if (userRow.role_ids && userRow.role_names) {
        for (let i = 0; i < userRow.role_ids.length; i++) {
          if (userRow.role_ids[i]) {
            const roleDetails = await this.db.queryOne(
              'SELECT * FROM roles WHERE id = $1',
              [userRow.role_ids[i]]
            );
            
            if (roleDetails) {
              roles.push({
                id: roleDetails.id,
                name: roleDetails.name,
                displayName: roleDetails.display_name,
                description: roleDetails.description,
                permissions: roleDetails.permissions || [],
                isSystemRole: roleDetails.is_system_role,
                isActive: roleDetails.is_active
              });
            }
          }
        }
      }

  // Flatten permissions and ensure type string[]
  const permissions = [...new Set((userRow.all_permissions || []).map((p: unknown) => String(p)))] as string[];

      return {
        id: userRow.id,
        email: userRow.email,
        username: userRow.username,
        firstName: userRow.first_name,
        lastName: userRow.last_name,
        phone: userRow.phone,
        employeeId: userRow.employee_id,
        department: userRow.department,
        managerId: userRow.manager_id,
        isActive: userRow.is_active,
        emailVerified: userRow.email_verified,
        lastLoginAt: userRow.last_login_at,
        roles,
        permissions,
        profile: userRow.profile || {},
        preferences: userRow.preferences || {},
        createdAt: userRow.created_at,
        updatedAt: userRow.updated_at
      };
    } catch (error) {
      logger.error('Failed to get user by ID', {
        userId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return null;
    }
  }

  /**
   * Generate access and refresh tokens
   */
  private async generateTokens(user: User, rememberMe: boolean = false): Promise<TokenPair> {
    const accessTokenExpiry = rememberMe ? '1d' : this.ACCESS_TOKEN_EXPIRY;
    const refreshTokenExpiry = rememberMe ? '30d' : this.REFRESH_TOKEN_EXPIRY;

    const accessToken = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        permissions: user.permissions,
        roles: user.roles.map(r => r.name)
      },
      this.JWT_SECRET,
      { expiresIn: accessTokenExpiry }
    );

    const refreshToken = jwt.sign(
      { userId: user.id },
      this.JWT_REFRESH_SECRET,
      { expiresIn: refreshTokenExpiry }
    );

    return {
      accessToken,
      refreshToken,
      expiresIn: rememberMe ? 86400 : 900 // 1 day or 15 minutes in seconds
    };
  }

  /**
   * Update user's last login timestamp
   */
  private async updateLastLogin(userId: string): Promise<void> {
    await this.db.query(
      'UPDATE users SET last_login_at = NOW() WHERE id = $1',
      [userId]
    );
  }

  /**
   * Change user password
   */
  async changePassword(userId: string, oldPassword: string, newPassword: string): Promise<void> {
    const user = await this.db.queryOne(
      'SELECT password_hash FROM users WHERE id = $1',
      [userId]
    );

    if (!user) {
      throw new Error('User not found');
    }

    const isValidOldPassword = await bcrypt.compare(oldPassword, user.password_hash);
    if (!isValidOldPassword) {
      throw new Error('Invalid current password');
    }

    const newPasswordHash = await bcrypt.hash(newPassword, this.SALT_ROUNDS);
    
    await this.db.query(`
      UPDATE users 
      SET password_hash = $1, password_changed_at = NOW(), updated_at = NOW()
      WHERE id = $2
    `, [newPasswordHash, userId]);

    logger.info('Password changed successfully', { userId });
  }

  /**
   * Reset password with token
   */
  async resetPassword(email: string): Promise<string> {
    const user = await this.db.queryOne(
      'SELECT id FROM users WHERE email = $1 AND is_active = true',
      [email]
    );

    if (!user) {
      throw new Error('User not found');
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 3600000); // 1 hour

    await this.db.query(`
      INSERT INTO password_reset_tokens (user_id, token, expires_at)
      VALUES ($1, $2, $3)
      ON CONFLICT (user_id) 
      DO UPDATE SET token = $2, expires_at = $3, created_at = NOW()
    `, [user.id, resetToken, expiresAt]);

    return resetToken;
  }

  /**
   * Confirm password reset
   */
  async confirmPasswordReset(token: string, newPassword: string): Promise<void> {
    const resetRecord = await this.db.queryOne(`
      SELECT user_id FROM password_reset_tokens 
      WHERE token = $1 AND expires_at > NOW()
    `, [token]);

    if (!resetRecord) {
      throw new Error('Invalid or expired reset token');
    }

    const newPasswordHash = await bcrypt.hash(newPassword, this.SALT_ROUNDS);

    await this.db.transaction(async (client) => {
      // Update password
      await client.query(`
        UPDATE users 
        SET password_hash = $1, password_changed_at = NOW(), updated_at = NOW()
        WHERE id = $2
      `, [newPasswordHash, resetRecord.user_id]);

      // Delete reset token
      await client.query(
        'DELETE FROM password_reset_tokens WHERE user_id = $1',
        [resetRecord.user_id]
      );
    });

    logger.info('Password reset successfully', { userId: resetRecord.user_id });
  }
}

// Singleton instance
let authService: AuthenticationService | null = null;

export const getAuthService = (): AuthenticationService => {
  if (!authService) {
    authService = new AuthenticationService();
  }
  return authService;
};

export default AuthenticationService;
