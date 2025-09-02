export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  permissions: Permission[];
  isActive: boolean;
  isBiometricEnabled: boolean;
  registeredDevices: DeviceInfo[];
  lastLoginAt?: Date;
  failedLoginAttempts: number;
  accountLockedUntil?: Date;
  mfaEnabled: boolean;
  mfaSecret?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
  isSystemRole: boolean;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
}

export interface Permission {
  id: string;
  name: string;
  resource: string;
  action: string;
  description: string;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  requiresBiometric?: boolean;
  requiresApproval?: boolean;
}

export interface DeviceInfo {
  id: string;
  fingerprint: string;
  name: string;
  type: 'desktop' | 'mobile' | 'tablet';
  os: string;
  browser: string;
  ipAddress: string;
  isVerified: boolean;
  isTrusted: boolean;
  registeredAt: Date;
  lastUsedAt: Date;
  location?: {
    country: string;
    city: string;
    coordinates?: [number, number];
  };
}

export interface JWTPayload {
  userId: string;
  email: string;
  role: string;
  permissions: string[];
  deviceId?: string;
  sessionId: string;
  requiresBiometric?: boolean;
  biometricVerified?: boolean;
  riskScore: number;
  iat: number;
  exp: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresIn: number;
  tokenType: 'Bearer';
  deviceId: string;
  sessionId: string;
  requiresMfa?: boolean;
  requiresBiometric?: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
  deviceFingerprint?: string;
  rememberDevice?: boolean;
  mfaToken?: string;
}

export interface BiometricChallenge {
  challengeId: string;
  action: string;
  resource: string;
  riskScore: number;
  expiresAt: Date;
  completed: boolean;
}

export interface AuthSession {
  id: string;
  userId: string;
  deviceId: string;
  accessToken: string;
  refreshToken: string;
  isActive: boolean;
  biometricVerified: boolean;
  riskScore: number;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
  lastActiveAt: Date;
  expiresAt: Date;
}

export interface SecurityContext {
  userId: string;
  sessionId: string;
  deviceId: string;
  ipAddress: string;
  userAgent: string;
  riskScore: number;
  biometricRequired: boolean;
  biometricVerified: boolean;
  permissions: string[];
  roleRiskLevel: 'low' | 'medium' | 'high' | 'critical';
}

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role?: string;
  deviceFingerprint?: string;
}

export interface PasswordResetRequest {
  email: string;
}

export interface PasswordReset {
  token: string;
  password: string;
}
