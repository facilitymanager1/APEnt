// ============================================================================
// AUTHENTICATION ROUTES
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
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Validation schemas
const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  deviceFingerprint: Joi.string().optional(),
  rememberDevice: Joi.boolean().default(false),
  mfaToken: Joi.string().optional(),
});

const registerSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).required(),
  firstName: Joi.string().min(2).required(),
  lastName: Joi.string().min(2).required(),
  role: Joi.string().default('user'),
  deviceFingerprint: Joi.string().optional(),
});

const biometricVerificationSchema = Joi.object({
  challengeId: Joi.string().required(),
  biometricData: Joi.string().required(),
  deviceId: Joi.string().optional(),
});

const tokenRefreshSchema = Joi.object({
  refreshToken: Joi.string().required(),
  deviceFingerprint: Joi.string().optional(),
});

// Mock user database (replace with real database)
const users: Array<User & { password: string }> = [
  {
    id: '1',
    email: 'admin@apent.com',
    password: '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', // secret
    firstName: 'Admin',
    lastName: 'User',
    role: {
      id: '1',
      name: 'admin',
      description: 'System Administrator',
      permissions: [],
      isSystemRole: true,
      riskLevel: 'critical'
    },
    permissions: [],
    isActive: true,
    isBiometricEnabled: true,
    registeredDevices: [],
    failedLoginAttempts: 0,
    mfaEnabled: false,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date(),
  },
];

/**
 * Enhanced login endpoint with device binding and risk assessment
 */
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { error, value } = loginSchema.validate(req.body);
    
    if (error) {
      res.status(400).json({
        success: false,
        message: 'Validation error',
        error: error.details[0].message,
      } as ApiResponse);
      return;
    }

    const { email, password, deviceFingerprint, rememberDevice, mfaToken } = value as LoginRequest;

    // Find user
    const user = users.find(u => u.email === email);
    if (!user || !bcrypt.compareSync(password, user.password)) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        code: 'INVALID_CREDENTIALS'
      } as ApiResponse);
      return;
    }

    // Check if account is locked
    if (user.accountLockedUntil && user.accountLockedUntil > new Date()) {
      res.status(423).json({
        success: false,
        message: 'Account temporarily locked due to failed login attempts',
        code: 'ACCOUNT_LOCKED'
      } as ApiResponse);
      return;
    }

    // Check if account is active
    if (!user.isActive) {
      res.status(403).json({
        success: false,
        message: 'Account is inactive',
        code: 'ACCOUNT_INACTIVE'
      } as ApiResponse);
      return;
    }

    const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';

    // Generate or use provided device fingerprint
    const finalDeviceFingerprint = deviceFingerprint || generateDeviceFingerprint(userAgent, ipAddress);
    
    // Check device trust
    const isKnownDevice = user.registeredDevices?.some(d => d.fingerprint === finalDeviceFingerprint) || false;
    const isNewDevice = !isKnownDevice;

    // Calculate risk score
    const riskScore = calculateRiskScore({
      isNewDevice,
      isUnknownLocation: false, // Would check against known locations
      offHours: new Date().getHours() < 6 || new Date().getHours() > 22,
      failedAttempts: user.failedLoginAttempts || 0,
      permissions: user.permissions.map(p => p.name)
    });

    // Register new device if needed
    if (isNewDevice && rememberDevice) {
      registerDevice(user.id, finalDeviceFingerprint, {
        name: `${userAgent.split(' ')[0]} on ${ipAddress}`,
        type: /Mobile|Android|iPhone|iPad/.test(userAgent) ? 'mobile' : 'desktop',
        os: userAgent.includes('Windows') ? 'Windows' : 
            userAgent.includes('Mac') ? 'macOS' : 
            userAgent.includes('Linux') ? 'Linux' : 'Unknown',
        browser: userAgent.split(' ')[0] || 'Unknown',
        ipAddress
      });
    }

    // Generate tokens
    const tokens = generateTokens(
      {
        userId: user.id,
        email: user.email,
        role: user.role.name,
        permissions: user.permissions.map(p => p.name),
        deviceId: finalDeviceFingerprint,
        riskScore,
        biometricVerified: false,
        requiresBiometric: riskScore > 70 || user.role.riskLevel === 'critical'
      },
      finalDeviceFingerprint,
      ipAddress,
      userAgent
    );

    // Reset failed login attempts
    user.failedLoginAttempts = 0;
    user.accountLockedUntil = undefined;
    user.lastLoginAt = new Date();

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
        },
        tokens,
        riskScore,
        isNewDevice,
        requiresBiometric: tokens.requiresBiometric,
        biometricCapability: checkBiometricCapability(userAgent)
      }
    } as ApiResponse<any>);

  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message,
    } as ApiResponse);
  }
});

/**
 * Biometric verification endpoint
 */
router.post('/verify-biometric', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { error, value } = biometricVerificationSchema.validate(req.body);
    
    if (error) {
      res.status(400).json({
        success: false,
        message: 'Validation error',
        error: error.details[0].message,
      } as ApiResponse);
      return;
    }

    const { challengeId, biometricData, deviceId } = value as BiometricVerificationRequest;

    // Verify biometric challenge
    const isValid = verifyBiometricChallenge(challengeId, biometricData);

    if (!isValid) {
      res.status(403).json({
        success: false,
        message: 'Biometric verification failed',
        code: 'BIOMETRIC_FAILED'
      } as ApiResponse);
      return;
    }

    // Update session with biometric verification
    if (req.securityContext) {
      req.securityContext.biometricVerified = true;
      req.securityContext.riskScore = Math.max(0, req.securityContext.riskScore - 30);
    }

    res.status(200).json({
      success: true,
      message: 'Biometric verification successful',
      data: {
        verified: true,
        newRiskScore: req.securityContext?.riskScore || 0
      }
    } as ApiResponse);

  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Biometric verification failed',
      error: error.message,
    } as ApiResponse);
  }
});

/**
 * Create biometric challenge endpoint
 */
router.post('/create-biometric-challenge', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { resource, action, metadata } = req.body;

    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required',
      } as ApiResponse);
      return;
    }

    const challenge = createBiometricChallenge(req.user.id, resource, action, metadata);

    res.status(200).json({
      success: true,
      message: 'Biometric challenge created',
      data: challenge
    } as ApiResponse);

  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Failed to create biometric challenge',
      error: error.message,
    } as ApiResponse);
  }
});

/**
 * Enhanced token refresh endpoint
 */
router.post('/refresh', async (req: Request, res: Response): Promise<void> => {
  try {
    const { error, value } = tokenRefreshSchema.validate(req.body);
    
    if (error) {
      res.status(400).json({
        success: false,
        message: 'Validation error',
        error: error.details[0].message,
      } as ApiResponse);
      return;
    }

    const { refreshToken, deviceFingerprint } = value as TokenRefreshRequest;
    const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';

    const newTokens = refreshAccessToken(refreshToken, ipAddress, userAgent);

    res.status(200).json({
      success: true,
      message: 'Token refreshed successfully',
      data: newTokens
    } as ApiResponse<AuthTokens>);

  } catch (error: any) {
    res.status(401).json({
      success: false,
      message: 'Token refresh failed',
      error: error.message,
      code: 'REFRESH_FAILED'
    } as ApiResponse);
  }
});

/**
 * Enhanced logout endpoint
 */
router.post('/logout', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.sessionId) {
      invalidateSession(req.sessionId);
    }

    res.status(200).json({
      success: true,
      message: 'Logout successful'
    } as ApiResponse);

  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Logout failed',
      error: error.message,
    } as ApiResponse);
  }
});

/**
 * Logout from all devices
 */
router.post('/logout-all', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required',
      } as ApiResponse);
      return;
    }

    const sessionsInvalidated = invalidateAllUserSessions(req.user.id);

    res.status(200).json({
      success: true,
      message: 'Logged out from all devices',
      data: { sessionsInvalidated }
    } as ApiResponse);

  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Logout from all devices failed',
      error: error.message,
    } as ApiResponse);
  }
});

/**
 * Get active sessions
 */
router.get('/sessions', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required',
      } as ApiResponse);
      return;
    }

    const sessions = getUserActiveSessions(req.user.id);

    res.status(200).json({
      success: true,
      message: 'Active sessions retrieved',
      data: sessions.map(session => ({
        id: session.id,
        deviceId: session.deviceId,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        createdAt: session.createdAt,
        lastActiveAt: session.lastActiveAt,
        biometricVerified: session.biometricVerified,
        riskScore: session.riskScore
      }))
    } as ApiResponse);

  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve sessions',
      error: error.message,
    } as ApiResponse);
  }
});

/**
 * Get user profile with security information
 */
router.get('/profile', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user || !req.securityContext) {
      res.status(401).json({
        success: false,
        message: 'Authentication required',
      } as ApiResponse);
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Profile retrieved',
      data: {
        user: {
          id: req.user.id,
          email: req.user.email,
          firstName: req.user.firstName,
          lastName: req.user.lastName,
          role: req.user.role,
          isActive: req.user.isActive,
          isBiometricEnabled: req.user.isBiometricEnabled,
          mfaEnabled: req.user.mfaEnabled,
          lastLoginAt: req.user.lastLoginAt,
        },
        securityContext: {
          riskScore: req.securityContext.riskScore,
          biometricVerified: req.securityContext.biometricVerified,
          deviceId: req.securityContext.deviceId,
          sessionId: req.securityContext.sessionId
        },
        permissions: req.user.permissions.map(p => p.name)
      }
    } as ApiResponse);

  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve profile',
      error: error.message,
    } as ApiResponse);
  }
});

export default router;
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        error: error.details[0].message,
      });
    }

    const { email, password }: LoginRequest = value;

    // Find user (replace with database query)
    const user = users.find(u => u.email === email);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          firstName: user.firstName,
          lastName: user.lastName,
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Register endpoint
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { error, value } = registerSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        error: error.details[0].message,
      });
    }

    const { email, password, firstName, lastName, role }: RegisterRequest = value;

    // Check if user exists
    const existingUser = users.find(u => u.email === email);
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'User already exists',
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user (replace with database insert)
    const newUser = {
      id: String(users.length + 1),
      email,
      password: hashedPassword,
      firstName,
      lastName,
      role: role || 'user',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    users.push(newUser);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: {
          id: newUser.id,
          email: newUser.email,
          firstName: newUser.firstName,
          lastName: newUser.lastName,
          role: newUser.role,
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Get current user profile
router.get('/profile', (req: Request, res: Response) => {
  // This would be protected by authentication middleware
  res.json({
    success: true,
    message: 'Profile retrieved successfully',
    data: {
      user: {
        id: '1',
        email: 'user@example.com',
        role: 'user',
      },
    },
  });
});

export { router as authRoutes };
