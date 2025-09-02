import { Router } from 'express';
import { PurchaseOrderController } from '../controllers/purchaseOrderController';
import { validateRequest, schemas } from '../middleware/validation';

const router = Router();
const controller = new PurchaseOrderController();

// Create purchase order
router.post(
  '/',
  validateRequest({ body: schemas.purchaseOrder }),
  (req, res, next) => controller.createPurchaseOrder(req, res, next)
);

// Get all purchase orders
router.get(
  '/',
  validateRequest({ query: schemas.pagination }),
  (req, res, next) => controller.getPurchaseOrders(req, res, next)
);

// Get purchase order by ID
router.get(
  '/:id',
  validateRequest({ params: schemas.uuidParam }),
  (req, res, next) => controller.getPurchaseOrder(req, res, next)
);

// Update purchase order
router.put(
  '/:id',
  validateRequest({ 
    params: schemas.uuidParam,
    body: schemas.purchaseOrder 
  }),
  (req, res, next) => controller.updatePurchaseOrder(req, res, next)
);

// Submit for approval
router.post(
  '/:id/submit',
  validateRequest({ params: schemas.uuidParam }),
  (req, res, next) => controller.submitForApproval(req, res, next)
);

// Cancel purchase order
router.post(
  '/:id/cancel',
  validateRequest({ 
    params: schemas.uuidParam,
    body: schemas.cancelReason
  }),
  (req, res, next) => controller.cancelPurchaseOrder(req, res, next)
);

export default router;
