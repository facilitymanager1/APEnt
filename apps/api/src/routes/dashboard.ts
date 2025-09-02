import { Router } from 'express';
import { DashboardController } from '../controllers/DashboardController';
import { authenticate } from '../middleware/auth';
import { validateDashboardRequest } from '../middleware/validation';

const router = Router();
const dashboardController = new DashboardController();

// Apply authentication to all dashboard routes
router.use(authenticate);

/**
 * @route GET /api/dashboard
 * @desc Get comprehensive dashboard with all KPIs
 * @access Private
 * @queryparams timeframe (1h|24h|7d|30d|90d), includeAlerts (true|false), includeHealth (true|false)
 */
router.get('/', dashboardController.getDashboard.bind(dashboardController));

/**
 * @route GET /api/dashboard/sales-velocity
 * @desc Get sales velocity KPIs
 * @access Private
 * @queryparams timeframe (1h|24h|7d|30d|90d)
 */
router.get('/sales-velocity', dashboardController.getSalesVelocity.bind(dashboardController));

/**
 * @route GET /api/dashboard/liquidity-position
 * @desc Get liquidity position KPIs
 * @access Private
 * @queryparams timeframe (1h|24h|7d|30d|90d)
 */
router.get('/liquidity-position', dashboardController.getLiquidityPosition.bind(dashboardController));

/**
 * @route GET /api/dashboard/campaign-effectiveness
 * @desc Get campaign effectiveness KPIs
 * @access Private
 * @queryparams timeframe (1h|24h|7d|30d|90d)
 */
router.get('/campaign-effectiveness', dashboardController.getCampaignEffectiveness.bind(dashboardController));

/**
 * @route GET /api/dashboard/audit-risk-score
 * @desc Get audit risk score KPIs
 * @access Private
 * @queryparams timeframe (1h|24h|7d|30d|90d)
 */
router.get('/audit-risk-score', dashboardController.getAuditRiskScore.bind(dashboardController));

/**
 * @route GET /api/dashboard/customer-health
 * @desc Get customer health KPIs
 * @access Private
 * @queryparams timeframe (1h|24h|7d|30d|90d)
 */
router.get('/customer-health', dashboardController.getCustomerHealth.bind(dashboardController));

/**
 * @route GET /api/dashboard/trends
 * @desc Get KPI trends for charts and analytics
 * @access Private
 * @queryparams kpi (required), timeframe (1h|24h|7d|30d|90d), granularity (1m|5m|15m|1h|1d)
 */
router.get('/trends', 
  validateDashboardRequest,
  dashboardController.getKPITrends.bind(dashboardController)
);

/**
 * @route GET /api/dashboard/alerts
 * @desc Get real-time alerts summary
 * @access Private
 */
router.get('/alerts', dashboardController.getAlerts.bind(dashboardController));

/**
 * @route GET /api/dashboard/system-health
 * @desc Get system health status
 * @access Private
 */
router.get('/system-health', dashboardController.getSystemHealthStatus.bind(dashboardController));

export { router as dashboardRoutes };
