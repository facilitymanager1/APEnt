import { Router } from 'express';

const router = Router();

router.get('/', (req, res) => {
  res.json({ success: true, message: 'Reports endpoint - coming soon' });
});

export { router as reportRoutes };
