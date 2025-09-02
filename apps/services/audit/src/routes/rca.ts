import express from 'express';
import { RCAController } from '../controllers/RCAController';
import { authenticateToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = express.Router();
const rcaController = new RCAController();

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Failure recording
router.post('/failures', validateRequest({
  type: { required: true },
  description: { required: true },
  category: { required: false },
  severity: { required: false },
  affectedSystems: { required: false, type: 'array' },
  metadata: { required: false, type: 'object' },
  rootCauses: { required: false, type: 'array' }
}), rcaController.recordFailure.bind(rcaController));

// Analysis endpoints
router.get('/analysis', rcaController.getAnalysisResult.bind(rcaController));
router.get('/failures', rcaController.getFailurePoints.bind(rcaController));
router.get('/trends', rcaController.getTrends.bind(rcaController));
router.get('/recommendations', rcaController.getRecommendations.bind(rcaController));
router.get('/alerts', rcaController.getAlerts.bind(rcaController));

// Alert management
router.post('/alerts/:alertId/acknowledge', rcaController.acknowledgeAlert.bind(rcaController));
router.post('/alerts/:alertId/resolve', rcaController.resolveAlert.bind(rcaController));

// Recommendation management
router.patch('/recommendations/:recommendationId/status', validateRequest({
  status: { required: true }
}), rcaController.updateRecommendationStatus.bind(rcaController));

// Dashboard and insights
router.get('/dashboard', rcaController.getDashboard.bind(rcaController));
router.get('/health', rcaController.getSystemHealth.bind(rcaController));
router.get('/insights', rcaController.getTopInsights.bind(rcaController));

export default router;
