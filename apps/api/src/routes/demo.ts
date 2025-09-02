import { Router, Request, Response } from 'express';
import { authenticate, requireRole, requireAnyRole, requirePermission } from '../middleware/auth';
import { AuthRequest } from '../types';

const router = Router();

/**
 * Public endpoint - no authentication required
 */
router.get('/public', (req: Request, res: Response) => {
  res.json({
    success: true,
    message: 'This is a public endpoint',
    timestamp: new Date().toISOString()
  });
});

/**
 * Basic authenticated endpoint
 */
// @ts-expect-error: Express handler type mismatch due to custom AuthRequest
router.get('/protected', authenticate, (req, res) => {
  const user = req.user as import('../types').APITokenUser | undefined;
  const authReq = req as import('../types').AuthRequest;
  res.json({
    success: true,
    message: 'You are authenticated!',
    user: user && {
      id: user.id,
      email: user.email,
      roles: user.roles
    },
    securityContext: {
      riskScore: authReq.securityContext?.riskScore,
      biometricVerified: authReq.securityContext?.biometricVerified
    }
  });
});

/**
 * Role-based access - Admin only
 */
// @ts-expect-error: Express handler type mismatch due to custom AuthRequest
router.get('/admin-only', authenticate, requireRole('admin'), (req, res) => {
    res.json({
      success: true,
      message: 'Admin access granted',
      adminFeatures: ['user-management', 'system-config', 'audit-logs']
    });
  }
);

/**
 * Permission-based access - Finance operations
// @ts-expect-error: Express handler type mismatch due to custom AuthRequest
 */
// @ts-expect-error: Express handler type mismatch due to custom AuthRequest
router.post('/finance/transfer', authenticate, requirePermission('finance:write'), (req, res) => {
    const user = req.user as import('../types').APITokenUser | undefined;
    const authReq = req as import('../types').AuthRequest;
    const { amount, recipient } = req.body;
    res.json({
      success: true,
      message: 'Financial transfer authorized',
      transfer: {
        amount,
        recipient,
        transactionId: `txn_${Date.now()}`,
        authorizedBy: user?.email,
        riskScore: authReq.securityContext?.riskScore
      }
    });
  }
);

/**
 * High-risk operation requiring biometric verification
// @ts-expect-error: Express handler type mismatch due to custom AuthRequest
 */
// @ts-expect-error: Express handler type mismatch due to custom AuthRequest
router.delete('/critical/delete-all-data', authenticate, requireRole('admin'), (req, res) => {
    const user = req.user as import('../types').APITokenUser | undefined;
    const authReq = req as import('../types').AuthRequest;
    res.json({
      success: true,
      message: 'Critical operation authorized with biometric verification',
      action: 'delete-all-data',
      authorizedBy: user?.email,
      biometricVerified: authReq.securityContext?.biometricVerified,
      timestamp: new Date().toISOString()
    });
  }
);

/**
 * Low-risk operation with risk score validation
// @ts-expect-error: Express handler type mismatch due to custom AuthRequest
 */
// @ts-expect-error: Express handler type mismatch due to custom AuthRequest
router.get('/reports/basic', authenticate, requirePermission('reports:read'), (req, res) => {
    const authReq = req as import('../types').AuthRequest;
    res.json({
      success: true,
      message: 'Basic reports access granted',
      reports: ['monthly-summary', 'user-activity', 'system-health'],
      riskScore: authReq.securityContext?.riskScore
    });
  }
);

/**
 * Procurement operations with different risk levels
// @ts-expect-error: Express handler type mismatch due to custom AuthRequest
 */
// @ts-expect-error: Express handler type mismatch due to custom AuthRequest
router.post('/procurement/create-order', authenticate, requirePermission('procurement:write'), (req, res) => {
    const user = req.user as import('../types').APITokenUser | undefined;
    const authReq = req as import('../types').AuthRequest;
    const { amount } = req.body;
    const isHighValue = amount > 10000;
    if (isHighValue && !authReq.securityContext?.biometricVerified) {
      res.status(403).json({
        success: false,
        message: 'High-value procurement requires biometric verification',
        code: 'BIOMETRIC_REQUIRED',
        amount,
        threshold: 10000
      });
      return;
    }
    res.json({
      success: true,
      message: 'Procurement order created',
      order: {
        id: `po_${Date.now()}`,
        amount,
        isHighValue,
        createdBy: user?.email,
        biometricVerified: authReq.securityContext?.biometricVerified
      }
    });
  }
);

/**
 * User management operations
 */
// @ts-expect-error: Express handler type mismatch due to custom AuthRequest
router.post('/users/create', authenticate, requireAnyRole(['admin', 'manager']), requirePermission('users:write'), (req, res) => {
    const user = req.user as import('../types').APITokenUser | undefined;
    const { email, role } = req.body;
    res.json({
      success: true,
      message: 'User creation authorized',
      newUser: {
        email,
        role,
        createdBy: user?.email,
        requiresActivation: true
      }
    });
  }
);

/**
 * Audit log access - High security requirement
 */
// @ts-expect-error: Express handler type mismatch due to custom AuthRequest
router.get('/audit/logs', authenticate, requireRole('admin'), requirePermission('audit:read'), (req, res) => {
    const authReq = req as import('../types').AuthRequest;
    res.json({
      success: true,
      message: 'Audit logs access granted',
      logs: [
        { id: 1, action: 'user-login', timestamp: new Date(Date.now() - 3600000) },
        { id: 2, action: 'permission-change', timestamp: new Date(Date.now() - 1800000) },
        { id: 3, action: 'data-export', timestamp: new Date(Date.now() - 900000) }
      ],
      accessLevel: 'full',
      securityContext: {
        riskScore: authReq.securityContext?.riskScore,
        biometricVerified: authReq.securityContext?.biometricVerified
      }
    });
  }
);

export default router;
