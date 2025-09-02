import express from 'express';
import Joi from 'joi';
import { createServiceLogger } from '@apent/common';
import { validateRequest } from '../middleware/validation';
import { 
  Invoice, 
  InvoiceStatus,
  WriteOffType,
  TDSSection 
} from '@apent/shared';
import { InvoiceService, CreateInvoiceRequest, InvoiceRevisionRequest, WriteOffRequest } from '../services/invoiceService';
import { TaxCalculationService } from '../services/taxCalculationService';

const router = express.Router();
const logger = createServiceLogger('finance-invoices');
const invoiceService = InvoiceService.getInstance();
const taxService = TaxCalculationService.getInstance();

// Validation schemas
const createInvoiceSchema = Joi.object({
  invoiceNumber: Joi.string().optional(),
  invoiceDate: Joi.date().required(),
  invoiceType: Joi.string().valid('sales', 'purchase', 'credit_note', 'debit_note').required(),
  customerId: Joi.string().uuid().optional(),
  vendorId: Joi.string().uuid().optional(),
  purchaseOrderId: Joi.string().uuid().optional(),
  referenceInvoiceId: Joi.string().uuid().optional(),
  paymentTerms: Joi.number().integer().min(0).max(365).required(),
  currency: Joi.string().length(3).default('INR'),
  billingAddress: Joi.object().optional(),
  shippingAddress: Joi.object().optional(),
  notes: Joi.string().max(1000).optional(),
  termsAndConditions: Joi.string().max(2000).optional(),
  items: Joi.array().items(
    Joi.object({
      productId: Joi.string().uuid().optional(),
      description: Joi.string().required(),
      quantity: Joi.number().positive().required(),
      unitPrice: Joi.number().positive().required(),
      discountPercent: Joi.number().min(0).max(100).default(0),
      taxPercent: Joi.number().min(0).max(50).default(0),
      hsnsacCode: Joi.string().optional()
    })
  ).min(1).required()
});

const invoiceQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string().valid(...Object.values(InvoiceStatus)).optional(),
  invoiceType: Joi.string().valid('sales', 'purchase', 'credit_note', 'debit_note').optional(),
  customerId: Joi.string().uuid().optional(),
  vendorId: Joi.string().uuid().optional(),
  fromDate: Joi.date().optional(),
  toDate: Joi.date().optional(),
  minAmount: Joi.number().min(0).optional(),
  maxAmount: Joi.number().min(0).optional(),
  sortBy: Joi.string().valid('invoiceDate', 'totalAmount', 'dueDate', 'createdAt').default('createdAt'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc')
});

const revisionSchema = Joi.object({
  revisionType: Joi.string().valid('correction', 'cancellation', 'credit_note', 'debit_note').required(),
  revisionReason: Joi.string().min(10).max(500).required(),
  revisionAmount: Joi.number().positive().optional(),
  effectiveDate: Joi.date().required(),
  itemAdjustments: Joi.array().items(
    Joi.object({
      lineNumber: Joi.number().integer().positive().required(),
      newQuantity: Joi.number().positive().optional(),
      newUnitPrice: Joi.number().positive().optional(),
      newDiscountPercent: Joi.number().min(0).max(100).optional(),
      newDescription: Joi.string().optional()
    })
  ).optional()
});

const writeOffSchema = Joi.object({
  writeOffAmount: Joi.number().positive().required(),
  writeOffDate: Joi.date().required(),
  writeOffReason: Joi.string().min(10).max(500).required(),
  writeOffType: Joi.string().valid(...Object.values(WriteOffType)).required(),
  approvalRequired: Joi.boolean().default(true)
});

/**
 * POST /api/v1/invoices
 * Create new invoice
 */
router.post('/', validateRequest({ body: createInvoiceSchema }), async (req, res, next) => {
  try {
    logger.info('Creating new invoice', { invoiceType: req.body.invoiceType });

    const invoiceRequest: CreateInvoiceRequest = req.body;
    const invoice = await invoiceService.createInvoice(invoiceRequest);

    logger.info('Invoice created successfully', { 
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      totalAmount: invoice.totalAmount
    });

    res.status(201).json({
      success: true,
      data: invoice,
      message: 'Invoice created successfully'
    });

  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/invoices
 * Get invoices with filtering and pagination
 */
router.get('/', validateRequest({ query: invoiceQuerySchema }), async (req, res, next) => {
  try {
    logger.info('Fetching invoices', { query: req.query });

    // Mock implementation - replace with actual database query
    const mockInvoices: Invoice[] = [
      {
        id: '123e4567-e89b-12d3-a456-426614174000',
        invoiceNumber: 'SI202408001',
        invoiceDate: new Date('2024-08-01'),
        invoiceType: 'sales',
        customerId: '987fcdeb-51f2-4a6d-8e4f-123456789abc',
        subtotal: 10000,
        taxAmount: 1800,
        discountAmount: 0,
        shippingAmount: 0,
        totalAmount: 11800,
        currency: 'INR',
        exchangeRate: 1,
        paymentTerms: 30,
        dueDate: new Date('2024-08-31'),
        status: InvoiceStatus.SENT,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    const response = {
      data: mockInvoices,
      pagination: {
        page,
        limit,
        total: mockInvoices.length,
        totalPages: Math.ceil(mockInvoices.length / limit)
      }
    };

    res.json({
      success: true,
      ...response,
      message: 'Invoices retrieved successfully'
    });

  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/invoices/:id
 * Get invoice by ID
 */
router.get('/:id', async (req, res, next) => {
  try {
    const invoiceId = req.params.id;
    logger.info('Fetching invoice by ID', { invoiceId });

    // Mock implementation
    const invoice: Invoice = {
      id: invoiceId,
      invoiceNumber: 'SI202408001',
      invoiceDate: new Date('2024-08-01'),
      invoiceType: 'sales',
      customerId: '987fcdeb-51f2-4a6d-8e4f-123456789abc',
      subtotal: 10000,
      taxAmount: 1800,
      discountAmount: 0,
      shippingAmount: 0,
      totalAmount: 11800,
      currency: 'INR',
      exchangeRate: 1,
      paymentTerms: 30,
      dueDate: new Date('2024-08-31'),
      status: InvoiceStatus.SENT,
      createdAt: new Date(),
      updatedAt: new Date(),
      items: [
        {
          id: 'item1',
          invoiceId: invoiceId,
          invoiceDate: new Date('2024-08-01'),
          lineNumber: 1,
          description: 'Software License',
          quantity: 1,
          unitPrice: 10000,
          discountPercent: 0,
          discountAmount: 0,
          taxPercent: 18,
          taxAmount: 1800,
          lineTotal: 11800,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ]
    };

    res.json({
      success: true,
      data: invoice,
      message: 'Invoice retrieved successfully'
    });

  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/v1/invoices/:id
 * Update invoice
 */
router.put('/:id', validateRequest({ body: createInvoiceSchema }), async (req, res, next) => {
  try {
    const invoiceId = req.params.id;
    logger.info('Updating invoice', { invoiceId });

    // Mock implementation
    const updatedInvoice = { ...req.body, id: invoiceId, updatedAt: new Date() };

    res.json({
      success: true,
      data: updatedInvoice,
      message: 'Invoice updated successfully'
    });

  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/invoices/:id/revise
 * Create invoice revision
 */
router.post('/:id/revise', validateRequest({ body: revisionSchema }), async (req, res, next) => {
  try {
    const invoiceId = req.params.id;
    logger.info('Creating invoice revision', { invoiceId, revisionType: req.body.revisionType });

    const revisionRequest: InvoiceRevisionRequest = req.body;
    const result = await invoiceService.reviseInvoice(invoiceId, revisionRequest);

    logger.info('Invoice revision created', { 
      revisionId: result.revisionRecord.id,
      invoiceId,
      newInvoiceId: result.newInvoice?.id
    });

    res.status(201).json({
      success: true,
      data: result,
      message: 'Invoice revision created successfully'
    });

  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/invoices/:id/writeoff
 * Write off invoice amount
 */
router.post('/:id/writeoff', validateRequest({ body: writeOffSchema }), async (req, res, next) => {
  try {
    const invoiceId = req.params.id;
    logger.info('Creating invoice write-off', { invoiceId, amount: req.body.writeOffAmount });

    const writeOffRequest: WriteOffRequest = req.body;
    const result = await invoiceService.writeOffInvoice(invoiceId, writeOffRequest);

    logger.info('Invoice write-off created', { 
      writeOffId: result.writeOffRecord.id,
      invoiceId,
      amount: writeOffRequest.writeOffAmount
    });

    res.status(201).json({
      success: true,
      data: result,
      message: 'Invoice write-off processed successfully'
    });

  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/invoices/:id/calculate-taxes
 * Calculate taxes for invoice
 */
router.post('/:id/calculate-taxes', async (req, res, next) => {
  try {
    const invoiceId = req.params.id;
    const { taxType, buyerState, sellerState, hsnsacCode, section, panNumber } = req.body;

    logger.info('Calculating taxes for invoice', { invoiceId, taxType });

    let taxCalculation;

    if (taxType === 'GST') {
      taxCalculation = taxService.calculateGST({
        taxableAmount: req.body.taxableAmount,
        hsnsacCode,
        buyerState,
        sellerState,
        gstinBuyer: req.body.gstinBuyer,
        gstinSeller: req.body.gstinSeller
      });
    } else if (taxType === 'TDS') {
      taxCalculation = taxService.calculateTDS({
        grossAmount: req.body.grossAmount,
        section: section as TDSSection,
        panNumber,
        isLowerDeduction: req.body.isLowerDeduction,
        certificateNumber: req.body.certificateNumber
      });
    }

    res.json({
      success: true,
      data: taxCalculation,
      message: `${taxType} calculation completed successfully`
    });

  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/invoices/:id/history
 * Get invoice revision history
 */
router.get('/:id/history', async (req, res, next) => {
  try {
    const invoiceId = req.params.id;
    logger.info('Fetching invoice history', { invoiceId });

    // Mock implementation
    const history = [
      {
        id: 'rev1',
        originalInvoiceId: invoiceId,
        revisionNumber: 1,
        revisionType: 'correction',
        revisionReason: 'Price correction',
        revisionAmount: 500,
        effectiveDate: new Date(),
        approvalStatus: 'approved',
        createdAt: new Date()
      }
    ];

    res.json({
      success: true,
      data: history,
      message: 'Invoice history retrieved successfully'
    });

  } catch (error) {
    next(error);
  }
});

export default router;
