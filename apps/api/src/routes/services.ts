import { Router, Request, Response } from 'express';
import { authenticate, requirePermission } from '../middleware/auth';
import { ServiceRequest, ServiceName } from '../types';

const router = Router();

// Apply authentication to all service routes
router.use(authenticate as any);

// Procurement service routes



import { APITokenUser } from '../types';

// @ts-expect-error Express/TS limitation with custom req.user
router.post('/procurement/*', requirePermission('procurement:write'), (req, res) => {
  const user = req.user as APITokenUser;
  res.json({
    success: true,
    message: 'Procurement service called',
    service: 'procurement',
    data: req.body,
  });
});

// @ts-expect-error Express/TS limitation with custom req.user
router.get('/procurement/*', requirePermission('procurement:read'), (req, res) => {
  const user = req.user as APITokenUser;
  res.json({
    success: true,
    message: 'Procurement data retrieved',
    service: 'procurement',
    data: { example: 'procurement data' },
  });
});

// Finance service routes
// @ts-expect-error Express/TS limitation with custom req.user
router.post('/finance/*', requirePermission('finance:write'), (req, res) => {
  const user = req.user as APITokenUser;
  res.json({
    success: true,
    message: 'Finance service called',
    service: 'finance',
    data: req.body,
  });
});

// @ts-expect-error Express/TS limitation with custom req.user
router.get('/finance/*', requirePermission('finance:read'), (req, res) => {
  const user = req.user as APITokenUser;
  res.json({
    success: true,
    message: 'Finance data retrieved',
    service: 'finance',
    data: { example: 'finance data' },
  });
});

// CRM service routes
// @ts-expect-error Express/TS limitation with custom req.user
router.post('/crm/*', requirePermission('crm:write'), (req, res) => {
  const user = req.user as APITokenUser;
  res.json({
    success: true,
    message: 'CRM service called',
    service: 'crm',
    data: req.body,
  });
});

// @ts-expect-error Express/TS limitation with custom req.user
router.get('/crm/*', requirePermission('crm:read'), (req, res) => {
  const user = req.user as APITokenUser;
  res.json({
    success: true,
    message: 'CRM data retrieved',
    service: 'crm',
    data: { example: 'crm data' },
  });
});

// Incentive service routes
// @ts-expect-error Express/TS limitation with custom req.user
router.post('/incentive/*', requirePermission('incentive:write'), (req, res) => {
  const user = req.user as APITokenUser;
  res.json({
    success: true,
    message: 'Incentive service called',
    service: 'incentive',
    data: req.body,
  });
});

// @ts-expect-error Express/TS limitation with custom req.user
router.get('/incentive/*', requirePermission('incentive:read'), (req, res) => {
  const user = req.user as APITokenUser;
  res.json({
    success: true,
    message: 'Incentive data retrieved',
    service: 'incentive',
    data: { example: 'incentive data' },
  });
});

// Audit service routes
// @ts-expect-error Express/TS limitation with custom req.user
router.post('/audit/*', requirePermission('audit:write'), (req, res) => {
  const user = req.user as APITokenUser;
  res.json({
    success: true,
    message: 'Audit service called',
    service: 'audit',
    data: req.body,
  });
});

// @ts-expect-error Express/TS limitation with custom req.user
router.get('/audit/*', requirePermission('audit:read'), (req, res) => {
  const user = req.user as APITokenUser;
  res.json({
    success: true,
    message: 'Audit data retrieved',
    service: 'audit',
    data: { example: 'audit data' },
  });
});

// Generic service proxy
import { RequestHandler } from 'express';

const genericServiceHandler: RequestHandler = (req, res) => {
  const { service } = req.params;
  res.json({
    success: true,
    message: `${service} service endpoint`,
    service,
    method: req.method,
    path: req.path,
    data: req.body,
  });
};
router.all('/:service/*', genericServiceHandler);

export { router as serviceRoutes };
