// ============================================================================
// AUTHENTICATION ROUTES - OVERWRITE
// ============================================================================

import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { getAuthService } from '../services/auth';
import { getRBACService, SystemPermissions } from '../services/rbac';
import { 
  authenticate, 
  optionalAuthenticate,
  requirePermission,
  requireAnyRole,
  auditLog,
  createUserRateLimit 
} from '../middleware/auth';
import { AuthRequest } from '../middleware/auth';
import { logger } from '@apent/common';

const router = Router();
const authService = getAuthService();
const rbacService = getRBACService();

// Rate limiting for auth routes
const loginRateLimit = createUserRateLimit(15 * 60 * 1000, 5); // 5 attempts per 15 minutes
const registerRateLimit = createUserRateLimit(60 * 60 * 1000, 3); // 3 attempts per hour

interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  errors?: string[];
  timestamp: string;
  requestId?: string;
}

/**
 * Send success response
 */
const sendSuccess = <T = any>(
  res: Response, 
  message: string, 
  data?: T, 
  status: number = 200
): void => {
  const response: ApiResponse<T> = {
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  };
  res.status(status).json(response);
};

/**
 * Send error response
 */
const sendError = (
  res: Response, 
  message: string, 
  status: number = 400, 
  errors?: string[]
): void => {
  const response: ApiResponse = {
    success: false,
    message,
    errors,
    timestamp: new Date().toISOString()
  };
  res.status(status).json(response);
};

/**
 * Handle validation errors
 */
const handleValidationErrors = (req: Request, res: Response): boolean => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    sendError(res, 'Validation failed', 400, 
      errors.array().map(error => error.msg)
    );
    return true;
  }
  return false;
};

// ============================================================================
// AUTHENTICATION ENDPOINTS
// ============================================================================

/**
 * POST /auth/register - Register new user
 */
router.post('/register',
  registerRateLimit,
  [
    body('email')
      .isEmail()
      .withMessage('Valid email is required')
      .normalizeEmail(),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
      .withMessage('Password must contain uppercase, lowercase, number and special character'),
    body('firstName')
      .trim()
      .isLength({ min: 1 })
      .withMessage('First name is required'),
    body('lastName')
      .trim()
      .isLength({ min: 1 })
      .withMessage('Last name is required')
  ],
  auditLog('user_register_attempt'),
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const { email, password, firstName, lastName, phone } = req.body;

      const result = await authService.register({
        email,
        password,
        firstName,
        lastName,
        phone
      });

      logger.info('User registered successfully', { 
        userId: result.user.id, 
        email: result.user.email 
      });

      sendSuccess(res, 'Registration successful', {
        user: {
          id: result.user.id,
          email: result.user.email,
          firstName: result.user.firstName,
          lastName: result.user.lastName,
          isActive: result.user.isActive,
          createdAt: result.user.createdAt
        },
        accessToken: result.accessToken,
        refreshToken: result.refreshToken
      }, 201);

    } catch (error) {
      logger.error('Registration failed', {
        email: req.body.email,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      
      if (error instanceof Error && error.message.includes('already exists')) {
        sendError(res, 'Email already registered', 409);
      } else {
        sendError(res, 'Registration failed', 500);
      }
    }
  }
);

/**
 * POST /auth/login - User login
 */
router.post('/login',
  loginRateLimit,
  [
    body('email')
      .isEmail()
      .withMessage('Valid email is required')
      .normalizeEmail(),
    body('password')
      .isLength({ min: 1 })
      .withMessage('Password is required')
  ],
  auditLog('user_login_attempt'),
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const { email, password } = req.body;

      const result = await authService.login(email, password);

      logger.info('User logged in successfully', { 
        userId: result.user.id, 
        email: result.user.email 
      });

      sendSuccess(res, 'Login successful', {
        user: {
          id: result.user.id,
          email: result.user.email,
          firstName: result.user.firstName,
          lastName: result.user.lastName,
          isActive: result.user.isActive,
          roles: result.user.roles.map((role: any) => ({
            id: role.id,
            name: role.name,
            displayName: role.displayName
          }))
        },
        accessToken: result.accessToken,
        refreshToken: result.refreshToken
      });

    } catch (error) {
      logger.warn('Login failed', {
        email: req.body.email,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      
      sendError(res, 'Invalid credentials', 401);
    }
  }
);

/**
 * POST /auth/refresh - Refresh access token
 */
router.post('/refresh',
  [
    body('refreshToken')
      .isLength({ min: 1 })
      .withMessage('Refresh token is required')
  ],
  async (req: Request, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const { refreshToken } = req.body;

      const result = await authService.refreshToken(refreshToken);

      sendSuccess(res, 'Token refreshed successfully', {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken
      });

    } catch (error) {
      logger.warn('Token refresh failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        ip: req.ip
      });
      
      sendError(res, 'Invalid refresh token', 401);
    }
  }
);

/**
 * POST /auth/logout - User logout
 */
router.post('/logout',
  authenticate,
  auditLog('user_logout'),
  async (req: AuthRequest, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.startsWith('Bearer ') 
        ? authHeader.substring(7) 
        : null;

      if (token) {
        await authService.logout(token);
      }

      logger.info('User logged out successfully', { 
        userId: req.user?.id, 
        email: req.user?.email 
      });

      sendSuccess(res, 'Logout successful');

    } catch (error) {
      logger.error('Logout failed', {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      
      sendError(res, 'Logout failed', 500);
    }
  }
);

/**
 * GET /auth/me - Get current user profile
 */
router.get('/me',
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const user = await authService.getUserById(req.user!.id);
      
      if (!user) {
        sendError(res, 'User not found', 404);
        return;
      }

      sendSuccess(res, 'User profile retrieved', {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        isActive: user.isActive,
        roles: user.roles.map((role: any) => ({
          id: role.id,
          name: role.name,
          displayName: role.displayName
        })),
        permissions: req.user!.permissions,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      });

    } catch (error) {
      logger.error('Get profile failed', {
        userId: req.user?.id,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      
      sendError(res, 'Failed to get profile', 500);
    }
  }
);

/**
 * PUT /auth/change-password - Change user password
 */
router.put('/change-password',
  authenticate,
  [
    body('currentPassword')
      .isLength({ min: 1 })
      .withMessage('Current password is required'),
    body('newPassword')
      .isLength({ min: 8 })
      .withMessage('New password must be at least 8 characters')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
      .withMessage('New password must contain uppercase, lowercase, number and special character')
  ],
  auditLog('password_change'),
  async (req: AuthRequest, res: Response) => {
    try {
      if (handleValidationErrors(req, res)) return;

      const { currentPassword, newPassword } = req.body;

      await authService.changePassword(req.user!.id, currentPassword, newPassword);

      logger.info('Password changed successfully', { 
        userId: req.user!.id, 
        email: req.user!.email 
      });

      sendSuccess(res, 'Password changed successfully');

    } catch (error) {
      logger.warn('Password change failed', {
        userId: req.user?.id,
        email: req.user?.email,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      
      if (error instanceof Error && error.message.includes('Invalid current password')) {
        sendError(res, 'Invalid current password', 400);
      } else {
        sendError(res, 'Password change failed', 500);
      }
    }
  }
);

/**
 * GET /auth/health - Health check
 */
router.get('/health',
  optionalAuthenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const isAuthenticated = !!req.user;
      
      sendSuccess(res, 'Authentication service is healthy', {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        authenticated: isAuthenticated,
        user: isAuthenticated ? {
          id: req.user!.id,
          email: req.user!.email
        } : null
      });
    } catch (error) {
      sendError(res, 'Authentication service unhealthy', 503);
    }
  }
);

export default router;
