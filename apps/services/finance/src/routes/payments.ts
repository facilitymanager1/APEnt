import express from 'express';
import Joi from 'joi';
import { createServiceLogger } from '@apent/common';
import { validateRequest } from '../middleware/validation';
import { 
  Payment, 
  PaymentStatus,
  PaymentType,
  PaymentSchedule
} from '@apent/shared';

const router = express.Router();
const logger = createServiceLogger('finance-payments');

// Validation schemas
const paymentSchema = Joi.object({
  paymentNumber: Joi.string().optional(),
  paymentType: Joi.string().valid(...Object.values(PaymentType)).required(),
  payerType: Joi.string().valid('customer', 'vendor').required(),
  payerId: Joi.string().uuid().required(),
  payeeType: Joi.string().valid('customer', 'vendor').required(),
  payeeId: Joi.string().uuid().required(),
  amount: Joi.number().positive().required(),
  currency: Joi.string().length(3).default('INR'),
  exchangeRate: Joi.number().positive().default(1),
  paymentDate: Joi.date().required(),
  referenceNumber: Joi.string().optional(),
  notes: Joi.string().max(500).optional()
});

const paymentQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string().valid(...Object.values(PaymentStatus)).optional(),
  paymentType: Joi.string().valid(...Object.values(PaymentType)).optional(),
  payerType: Joi.string().valid('customer', 'vendor').optional(),
  payeeType: Joi.string().valid('customer', 'vendor').optional(),
  fromDate: Joi.date().optional(),
  toDate: Joi.date().optional(),
  minAmount: Joi.number().min(0).optional(),
  maxAmount: Joi.number().min(0).optional(),
  sortBy: Joi.string().valid('paymentDate', 'amount', 'createdAt').default('paymentDate'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc')
});

/**
 * POST /api/v1/payments
 * Create new payment
 */
router.post('/', validateRequest({ body: paymentSchema }), async (req, res, next) => {
  try {
    logger.info('Creating new payment', { 
      payerType: req.body.payerType,
      payeeType: req.body.payeeType,
      amount: req.body.amount,
      paymentType: req.body.paymentType
    });

    // Mock implementation
    const payment: Payment = {
      id: 'pay_' + Date.now(),
      paymentNumber: 'PAY' + Date.now(),
      paymentType: req.body.paymentType,
      payerType: req.body.payerType,
      payerId: req.body.payerId,
      payeeType: req.body.payeeType,
      payeeId: req.body.payeeId,
      amount: req.body.amount,
      currency: req.body.currency || 'INR',
      exchangeRate: req.body.exchangeRate || 1,
      paymentDate: new Date(req.body.paymentDate),
      status: 'completed',
      referenceNumber: req.body.referenceNumber,
      notes: req.body.notes,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    logger.info('Payment created successfully', { 
      paymentId: payment.id,
      amount: payment.amount
    });

    res.status(201).json({
      success: true,
      data: payment,
      message: 'Payment created successfully'
    });

  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/payments
 * Get payments with filtering and pagination
 */
router.get('/', validateRequest({ query: paymentQuerySchema }), async (req, res, next) => {
  try {
    logger.info('Fetching payments', { query: req.query });

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    // Mock implementation
    const mockPayments: Payment[] = [
      {
        id: 'pay_123456789',
        paymentNumber: 'PAY202408001',
        paymentType: PaymentType.BANK_TRANSFER,
        payerType: 'customer',
        payerId: 'cust_123',
        payeeType: 'vendor',
        payeeId: 'vendor_456',
        amount: 11800,
        currency: 'INR',
        exchangeRate: 1,
        paymentDate: new Date('2024-08-15'),
        status: 'completed',
        referenceNumber: 'TXN123456',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    const response = {
      data: mockPayments,
      pagination: {
        page,
        limit,
        total: mockPayments.length,
        totalPages: Math.ceil(mockPayments.length / limit)
      }
    };

    res.json({
      success: true,
      ...response,
      message: 'Payments retrieved successfully'
    });

  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/payments/:id
 * Get payment by ID
 */
router.get('/:id', async (req, res, next) => {
  try {
    const paymentId = req.params.id;
    logger.info('Fetching payment by ID', { paymentId });

    // Mock implementation
    const payment: Payment = {
      id: paymentId,
      paymentNumber: 'PAY202408001',
      paymentType: PaymentType.BANK_TRANSFER,
      payerType: 'customer',
      payerId: 'cust_123',
      payeeType: 'vendor',
      payeeId: 'vendor_456',
      amount: 11800,
      currency: 'INR',
      exchangeRate: 1,
      paymentDate: new Date('2024-08-15'),
      status: 'completed',
      referenceNumber: 'TXN123456',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    res.json({
      success: true,
      data: payment,
      message: 'Payment retrieved successfully'
    });

  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/payments/schedules
 * Get payment schedules
 */
router.get('/schedules', async (req, res, next) => {
  try {
    logger.info('Fetching payment schedules');

    // Mock implementation
    const schedules: PaymentSchedule[] = [
      {
        id: 'sched_123',
        invoiceId: '123e4567-e89b-12d3-a456-426614174000',
        installmentNumber: 1,
        dueDate: new Date('2024-09-01'),
        amount: 11800,
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    res.json({
      success: true,
      data: schedules,
      message: 'Payment schedules retrieved successfully'
    });

  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/v1/payments/:id/cancel
 * Cancel payment
 */
router.put('/:id/cancel', async (req, res, next) => {
  try {
    const paymentId = req.params.id;
    const { reason } = req.body;

    logger.info('Cancelling payment', { paymentId, reason });

    // Mock implementation
    const cancelledPayment = {
      id: paymentId,
      status: PaymentStatus.CANCELLED,
      notes: reason,
      updatedAt: new Date()
    };

    res.json({
      success: true,
      data: cancelledPayment,
      message: 'Payment cancelled successfully'
    });

  } catch (error) {
    next(error);
  }
});

export default router;
