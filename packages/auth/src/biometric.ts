import crypto from 'crypto';
import { BiometricChallenge, SecurityContext } from './types';

// In-memory challenge store (replace with Redis in production)
const challengeStore = new Map<string, BiometricChallenge>();

/**
 * High-value actions that require biometric authentication
 */
export const HIGH_VALUE_ACTIONS: Record<string, string[]> = {
  'finance': ['write', 'delete', 'approve', 'transfer'],
  'procurement': ['approve', 'delete', 'create_high_value'],
  'admin': ['delete', 'create', 'modify'],
  'audit': ['delete', 'modify'],
  'users': ['delete', 'create', 'modify_roles'],
};

/**
 * Check if action requires biometric authentication
 */
export const requiresBiometricAuth = (resource: string, action: string, amount?: number): boolean => {
  const highValueActions = HIGH_VALUE_ACTIONS[resource] || [];
  
  // Always require for high-value actions
  if (highValueActions.includes(action)) {
    return true;
  }
  
  // Require for high-value financial transactions
  if (resource === 'finance' && amount && amount > 10000) {
    return true;
  }
  
  // Require for bulk operations
  if (action.includes('bulk') || action.includes('batch')) {
    return true;
  }
  
  return false;
};

/**
 * Calculate risk score for biometric requirement
 */
export const calculateBiometricRiskScore = (
  context: SecurityContext,
  resource: string,
  action: string,
  metadata?: { amount?: number; recordCount?: number }
): number => {
  let score = context.riskScore;
  
  // High-risk resources
  if (['admin', 'finance', 'audit'].includes(resource)) {
    score += 20;
  }
  
  // High-risk actions
  if (['delete', 'modify', 'approve', 'transfer'].includes(action)) {
    score += 15;
  }
  
  // Financial amount threshold
  if (metadata?.amount) {
    if (metadata.amount > 50000) score += 30;
    else if (metadata.amount > 10000) score += 20;
    else if (metadata.amount > 1000) score += 10;
  }
  
  // Bulk operations
  if (metadata?.recordCount && metadata.recordCount > 10) {
    score += 15;
  }
  
  // Device and session factors
  if (!context.biometricVerified) score += 25;
  if (context.roleRiskLevel === 'critical') score += 20;
  if (context.roleRiskLevel === 'high') score += 15;
  
  return Math.min(score, 100);
};

/**
 * Create biometric challenge
 */
export const createBiometricChallenge = (
  userId: string,
  resource: string,
  action: string,
  metadata?: any
): BiometricChallenge => {
  const challengeId = crypto.randomUUID();
  const riskScore = calculateBiometricRiskScore(
    { 
      userId, 
      riskScore: 0, 
      biometricVerified: false,
      roleRiskLevel: 'medium'
    } as SecurityContext,
    resource,
    action,
    metadata
  );
  
  const challenge: BiometricChallenge = {
    challengeId,
    action: `${resource}:${action}`,
    resource,
    riskScore,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
    completed: false,
  };
  
  challengeStore.set(challengeId, challenge);
  return challenge;
};

/**
 * Verify biometric challenge
 */
export const verifyBiometricChallenge = (
  challengeId: string,
  biometricData: string
): boolean => {
  const challenge = challengeStore.get(challengeId);
  
  if (!challenge) {
    throw new Error('Challenge not found');
  }
  
  if (challenge.completed) {
    throw new Error('Challenge already completed');
  }
  
  if (challenge.expiresAt < new Date()) {
    challengeStore.delete(challengeId);
    throw new Error('Challenge expired');
  }
  
  // Simulate biometric verification (in production, use actual biometric SDK)
  const isValid = simulateBiometricVerification(biometricData);
  
  if (isValid) {
    challenge.completed = true;
    challengeStore.set(challengeId, challenge);
    
    // Clean up after successful verification
    setTimeout(() => {
      challengeStore.delete(challengeId);
    }, 60000); // Keep for 1 minute for audit
    
    return true;
  }
  
  return false;
};

/**
 * Simulate biometric verification (replace with actual implementation)
 */
const simulateBiometricVerification = (biometricData: string): boolean => {
  // In production, this would:
  // 1. Compare with stored biometric template
  // 2. Check for liveness detection
  // 3. Validate against multiple stored templates
  // 4. Return match confidence score
  
  // For demo, accept any non-empty biometric data
  return !!(biometricData && biometricData.length > 10);
};

/**
 * Get pending challenges for user
 */
export const getPendingChallenges = (userId: string): BiometricChallenge[] => {
  const challenges: BiometricChallenge[] = [];
  const now = new Date();
  
  for (const challenge of challengeStore.values()) {
    if (!challenge.completed && challenge.expiresAt > now) {
      challenges.push(challenge);
    }
  }
  
  return challenges;
};

/**
 * Clean expired challenges
 */
export const cleanExpiredChallenges = (): number => {
  let cleaned = 0;
  const now = new Date();
  
  for (const [challengeId, challenge] of challengeStore.entries()) {
    if (challenge.expiresAt < now) {
      challengeStore.delete(challengeId);
      cleaned++;
    }
  }
  
  return cleaned;
};

/**
 * Check if user has biometric capability
 */
export const checkBiometricCapability = (userAgent: string): {
  supported: boolean;
  types: string[];
  quality: 'high' | 'medium' | 'low';
} => {
  // Simulate capability detection
  const isMobile = /Mobile|Android|iPhone|iPad/.test(userAgent);
  const isModernBrowser = /Chrome|Firefox|Safari|Edge/.test(userAgent);
  
  return {
    supported: isMobile || isModernBrowser,
    types: isMobile ? ['fingerprint', 'face', 'voice'] : ['webauthn', 'camera'],
    quality: isMobile ? 'high' : 'medium',
  };
};

/**
 * Step-up authentication flow
 */
export const initiateStepUpAuth = (
  context: SecurityContext,
  resource: string,
  action: string,
  metadata?: any
): {
  required: boolean;
  challenge?: BiometricChallenge;
  reason: string;
} => {
  const riskScore = calculateBiometricRiskScore(context, resource, action, metadata);
  
  // Always require for critical actions
  if (requiresBiometricAuth(resource, action, metadata?.amount)) {
    const challenge = createBiometricChallenge(context.userId, resource, action, metadata);
    return {
      required: true,
      challenge,
      reason: 'High-value action requires biometric verification',
    };
  }
  
  // Require based on risk score
  if (riskScore > 70) {
    const challenge = createBiometricChallenge(context.userId, resource, action, metadata);
    return {
      required: true,
      challenge,
      reason: `High risk score (${riskScore}) requires additional verification`,
    };
  }
  
  // Already biometrically verified
  if (context.biometricVerified && riskScore < 50) {
    return {
      required: false,
      reason: 'Already verified with low risk score',
    };
  }
  
  return {
    required: false,
    reason: 'Standard authentication sufficient',
  };
};
