import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { JWTPayload, AuthTokens, SecurityContext, AuthSession, DeviceInfo } from './types';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key';
const SESSION_SECRET = process.env.SESSION_SECRET || 'your-session-secret';

// In-memory session store (replace with Redis in production)
const sessionStore = new Map<string, AuthSession>();
const deviceStore = new Map<string, DeviceInfo>();

/**
 * Generate device fingerprint
 */
export const generateDeviceFingerprint = (userAgent: string, ipAddress: string): string => {
  const data = `${userAgent}:${ipAddress}:${Date.now()}`;
  return crypto.createHash('sha256').update(data).digest('hex');
};

/**
 * Calculate risk score based on various factors
 */
export const calculateRiskScore = (context: {
  isNewDevice: boolean;
  isUnknownLocation: boolean;
  offHours: boolean;
  failedAttempts: number;
  permissions: string[];
}): number => {
  let score = 0;
  
  if (context.isNewDevice) score += 30;
  if (context.isUnknownLocation) score += 25;
  if (context.offHours) score += 15;
  if (context.failedAttempts > 0) score += context.failedAttempts * 10;
  
  // High-risk permissions increase score
  const highRiskPerms = context.permissions.filter(p => 
    p.includes('admin') || p.includes('delete') || p.includes('finance')
  );
  score += highRiskPerms.length * 5;
  
  return Math.min(score, 100);
};

/**
 * Generate enhanced JWT tokens with device binding
 */
export const generateTokens = (
  payload: Omit<JWTPayload, 'iat' | 'exp' | 'sessionId'>,
  deviceFingerprint: string,
  ipAddress: string,
  userAgent: string
): AuthTokens => {
  const sessionId = crypto.randomUUID();
  const deviceId = payload.deviceId || generateDeviceFingerprint(userAgent, ipAddress);
  
  const enhancedPayload: Omit<JWTPayload, 'iat' | 'exp'> = {
    ...payload,
    sessionId,
    deviceId,
  };
  
  const accessToken = jwt.sign(enhancedPayload, JWT_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign(
    { userId: payload.userId, sessionId, deviceId }, 
    JWT_REFRESH_SECRET, 
    { expiresIn: '7d' }
  );
  
  // Store session
  const session: AuthSession = {
    id: sessionId,
    userId: payload.userId,
    deviceId,
    accessToken,
    refreshToken,
    isActive: true,
    biometricVerified: payload.biometricVerified || false,
    riskScore: payload.riskScore,
    ipAddress,
    userAgent,
    createdAt: new Date(),
    lastActiveAt: new Date(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
  };
  
  sessionStore.set(sessionId, session);
  
  return {
    accessToken,
    refreshToken,
    expiresIn: 900, // 15 minutes
    refreshExpiresIn: 604800, // 7 days
    tokenType: 'Bearer',
    deviceId,
    sessionId,
    requiresBiometric: payload.requiresBiometric,
  };
};

/**
 * Verify JWT access token with session validation
 */
export const verifyAccessToken = (token: string): JWTPayload => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
    
    // Validate session
    const session = sessionStore.get(decoded.sessionId);
    if (!session || !session.isActive || session.expiresAt < new Date()) {
      throw new Error('Session expired or invalid');
    }
    
    // Update last active time
    session.lastActiveAt = new Date();
    sessionStore.set(decoded.sessionId, session);
    
    return decoded;
  } catch (error) {
    throw new Error('Invalid or expired access token');
  }
};

/**
 * Verify JWT refresh token
 */
export const verifyRefreshToken = (token: string): { userId: string; sessionId: string; deviceId: string } => {
  try {
    const decoded = jwt.verify(token, JWT_REFRESH_SECRET) as any;
    
    // Validate session
    const session = sessionStore.get(decoded.sessionId);
    if (!session || !session.isActive || session.expiresAt < new Date()) {
      throw new Error('Session expired or invalid');
    }
    
    return decoded;
  } catch (error) {
    throw new Error('Invalid or expired refresh token');
  }
};

/**
 * Refresh access token with enhanced security
 */
export const refreshAccessToken = (
  refreshToken: string, 
  ipAddress: string, 
  userAgent: string
): AuthTokens => {
  const decoded = verifyRefreshToken(refreshToken);
  const session = sessionStore.get(decoded.sessionId);
  
  if (!session) {
    throw new Error('Session not found');
  }
  
  // Verify device consistency
  if (session.deviceId !== decoded.deviceId) {
    throw new Error('Device mismatch');
  }
  
  // Check for suspicious activity (IP/User-Agent changes)
  if (session.ipAddress !== ipAddress || session.userAgent !== userAgent) {
    session.riskScore = Math.min(session.riskScore + 20, 100);
  }
  
  // Re-generate tokens (token rotation)
  const newPayload = {
    userId: decoded.userId,
    email: session.userId, // This should come from user data
    role: 'user', // This should come from user data
    permissions: [], // This should come from user data
    deviceId: decoded.deviceId,
    riskScore: session.riskScore,
    biometricVerified: session.biometricVerified,
    requiresBiometric: session.riskScore > 50,
  };
  
  return generateTokens(newPayload, session.deviceId, ipAddress, userAgent);
};

/**
 * Invalidate session (logout)
 */
export const invalidateSession = (sessionId: string): boolean => {
  const session = sessionStore.get(sessionId);
  if (session) {
    session.isActive = false;
    sessionStore.set(sessionId, session);
    return true;
  }
  return false;
};

/**
 * Invalidate all sessions for a user
 */
export const invalidateAllUserSessions = (userId: string): number => {
  let count = 0;
  for (const [sessionId, session] of sessionStore.entries()) {
    if (session.userId === userId && session.isActive) {
      session.isActive = false;
      sessionStore.set(sessionId, session);
      count++;
    }
  }
  return count;
};

/**
 * Get active sessions for user
 */
export const getUserActiveSessions = (userId: string): AuthSession[] => {
  const sessions: AuthSession[] = [];
  for (const session of sessionStore.values()) {
    if (session.userId === userId && session.isActive && session.expiresAt > new Date()) {
      sessions.push(session);
    }
  }
  return sessions;
};

/**
 * Verify device trust
 */
export const verifyDeviceTrust = (deviceId: string, userId: string): boolean => {
  const device = deviceStore.get(deviceId);
  return device ? device.isTrusted && device.isVerified : false;
};

/**
 * Register new device
 */
export const registerDevice = (
  userId: string,
  deviceFingerprint: string,
  deviceInfo: Omit<DeviceInfo, 'id' | 'fingerprint' | 'isVerified' | 'isTrusted' | 'registeredAt' | 'lastUsedAt'>
): DeviceInfo => {
  const device: DeviceInfo = {
    id: crypto.randomUUID(),
    fingerprint: deviceFingerprint,
    isVerified: false,
    isTrusted: false,
    registeredAt: new Date(),
    lastUsedAt: new Date(),
    ...deviceInfo,
  };
  
  deviceStore.set(device.id, device);
  return device;
};

/**
 * Create security context from token
 */
export const createSecurityContext = (token: JWTPayload, ipAddress: string, userAgent: string): SecurityContext => {
  const session = sessionStore.get(token.sessionId);
  
  return {
    userId: token.userId,
    sessionId: token.sessionId,
    deviceId: token.deviceId || '',
    ipAddress,
    userAgent,
    riskScore: token.riskScore || 0,
    biometricRequired: token.requiresBiometric || false,
    biometricVerified: token.biometricVerified || false,
    permissions: token.permissions,
    roleRiskLevel: 'medium', // This should come from role data
  };
};

/**
 * Extract token from Authorization header
 */
export const extractTokenFromHeader = (authHeader: string | undefined): string | null => {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  
  return authHeader.substring(7);
};

/**
 * Decode JWT token without verification (for debugging)
 */
export const decodeToken = (token: string): JWTPayload | null => {
  try {
    return jwt.decode(token) as JWTPayload;
  } catch (error) {
    return null;
  }
};

/**
 * Clean expired sessions (should be run periodically)
 */
export const cleanExpiredSessions = (): number => {
  let cleaned = 0;
  const now = new Date();
  
  for (const [sessionId, session] of sessionStore.entries()) {
    if (session.expiresAt < now) {
      sessionStore.delete(sessionId);
      cleaned++;
    }
  }
  
  return cleaned;
};
