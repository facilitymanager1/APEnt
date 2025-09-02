import { createServiceLogger } from '@apent/common';
import { 
  Invoice, 
  InvoiceItem,
  InvoiceRevision,
  WriteOffRecord,
  InvoiceStatus,
  WriteOffType,
  GSTCalculation,
  TDSCalculation
} from '@apent/shared';
import { InvoiceError } from '../middleware/errorHandler';
import { TaxCalculationService } from './taxCalculationService';
import { JournalEntryService } from './journalEntryService';
import { v4 as uuidv4 } from 'uuid';

const logger = createServiceLogger('invoice-service');

export interface CreateInvoiceRequest {
  invoiceNumber?: string;
  invoiceDate: Date;
  invoiceType: 'sales' | 'purchase' | 'credit_note' | 'debit_note';
  customerId?: string;
  vendorId?: string;
  purchaseOrderId?: string;
  referenceInvoiceId?: string;
  paymentTerms: number;
  currency?: string;
  billingAddress?: any;
  shippingAddress?: any;
  notes?: string;
  termsAndConditions?: string;
  items: CreateInvoiceItemRequest[];
}

export interface CreateInvoiceItemRequest {
  productId?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
  taxPercent?: number;
  hsnsacCode?: string;
}

export interface InvoiceRevisionRequest {
  revisionType: 'correction' | 'cancellation' | 'credit_note' | 'debit_note';
  revisionReason: string;
  revisionAmount?: number;
  effectiveDate: Date;
  itemAdjustments?: InvoiceItemRevisionRequest[];
}

export interface InvoiceItemRevisionRequest {
  lineNumber: number;
  newQuantity?: number;
  newUnitPrice?: number;
  newDiscountPercent?: number;
  newDescription?: string;
}

export interface WriteOffRequest {
  writeOffAmount: number;
  writeOffDate: Date;
  writeOffReason: string;
  writeOffType: WriteOffType;
  approvalRequired?: boolean;
}

export class InvoiceService {
  private static instance: InvoiceService;
  private taxService: TaxCalculationService;
  private journalService: JournalEntryService;

  private constructor() {
    this.taxService = TaxCalculationService.getInstance();
    this.journalService = JournalEntryService.getInstance();
  }

  public static getInstance(): InvoiceService {
    if (!InvoiceService.instance) {
      InvoiceService.instance = new InvoiceService();
    }
    return InvoiceService.instance;
  }

  /**
   * Create new invoice with automatic tax calculations
   */
  public async createInvoice(request: CreateInvoiceRequest): Promise<Invoice> {
    try {
      logger.info('Creating new invoice', { 
        invoiceType: request.invoiceType,
        itemCount: request.items.length
      });

      // Generate invoice number if not provided
      const invoiceNumber = request.invoiceNumber || await this.generateInvoiceNumber(request.invoiceType);

      // Calculate due date
      const dueDate = new Date(request.invoiceDate);
      dueDate.setDate(dueDate.getDate() + request.paymentTerms);

      // Create base invoice
      const invoice: Invoice = {
        id: uuidv4(),
        invoiceNumber,
        invoiceDate: request.invoiceDate,
        invoiceType: request.invoiceType,
        customerId: request.customerId,
        vendorId: request.vendorId,
        purchaseOrderId: request.purchaseOrderId,
        referenceInvoiceId: request.referenceInvoiceId,
        subtotal: 0,
        taxAmount: 0,
        discountAmount: 0,
        shippingAmount: 0,
        totalAmount: 0,
        currency: request.currency || 'INR',
        exchangeRate: 1,
        paymentTerms: request.paymentTerms,
        dueDate,
        status: InvoiceStatus.DRAFT,
        billingAddress: request.billingAddress,
        shippingAddress: request.shippingAddress,
        notes: request.notes,
        termsAndConditions: request.termsAndConditions,
        items: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // Process invoice items
      invoice.items = await this.processInvoiceItems(invoice, request.items);

      // Calculate totals
      this.calculateInvoiceTotals(invoice);

      // Validate invoice
      this.validateInvoice(invoice);

      // Save invoice
      await this.saveInvoice(invoice);

      // Create journal entry for accounting
      if (invoice.status !== InvoiceStatus.DRAFT) {
        await this.journalService.createInvoiceJournalEntry(invoice);
      }

      logger.info('Invoice created successfully', { 
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        totalAmount: invoice.totalAmount
      });

      return invoice;

    } catch (error) {
      logger.error('Failed to create invoice', { error, request });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new InvoiceError(`Failed to create invoice: ${errorMessage}`);
    }
  }

  /**
   * Revise invoice with approval workflow
   */
  public async reviseInvoice(invoiceId: string, revision: InvoiceRevisionRequest): Promise<{
    originalInvoice: Invoice;
    revisionRecord: InvoiceRevision;
    newInvoice?: Invoice;
  }> {
    try {
      logger.info('Revising invoice', { invoiceId, revisionType: revision.revisionType });

      // Get original invoice
      const originalInvoice = await this.getInvoiceById(invoiceId);
      if (!originalInvoice) {
        throw new InvoiceError('Invoice not found');
      }

      // Validate revision
      this.validateInvoiceRevision(originalInvoice, revision);

      // Create revision record
      const revisionRecord: InvoiceRevision = {
        id: uuidv4(),
        originalInvoiceId: invoiceId,
        revisionNumber: await this.getNextRevisionNumber(invoiceId),
        revisionType: revision.revisionType,
        revisionReason: revision.revisionReason,
        revisionAmount: revision.revisionAmount || 0,
        approvalRequired: this.isApprovalRequired(revision),
        approvalStatus: this.isApprovalRequired(revision) ? 'pending' : 'approved',
        effectiveDate: revision.effectiveDate,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      let newInvoice: Invoice | undefined;

      if (revision.revisionType === 'correction') {
        // Create corrected invoice
        newInvoice = await this.createCorrectedInvoice(originalInvoice, revision);
        revisionRecord.newInvoiceId = newInvoice.id;
        
        // Update original invoice status
        originalInvoice.status = InvoiceStatus.CANCELLED;
        await this.saveInvoice(originalInvoice);

      } else if (revision.revisionType === 'credit_note' || revision.revisionType === 'debit_note') {
        // Create credit/debit note
        newInvoice = await this.createAdjustmentNote(originalInvoice, revision);
        revisionRecord.newInvoiceId = newInvoice.id;
        
      } else if (revision.revisionType === 'cancellation') {
        // Cancel original invoice
        originalInvoice.status = InvoiceStatus.CANCELLED;
        await this.saveInvoice(originalInvoice);
      }

      // Save revision record
      await this.saveInvoiceRevision(revisionRecord);

      // Create journal entries if approved
      if (revisionRecord.approvalStatus === 'approved' && newInvoice) {
        await this.journalService.createInvoiceJournalEntry(newInvoice);
      }

      logger.info('Invoice revision created', { 
        revisionId: revisionRecord.id,
        invoiceId,
        revisionType: revision.revisionType,
        newInvoiceId: newInvoice?.id
      });

      return {
        originalInvoice,
        revisionRecord,
        newInvoice
      };

    } catch (error) {
      logger.error('Failed to revise invoice', { error, invoiceId, revision });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new InvoiceError(`Failed to revise invoice: ${errorMessage}`);
    }
  }

  /**
   * Write off invoice amount
   */
  public async writeOffInvoice(invoiceId: string, writeOffRequest: WriteOffRequest): Promise<{
    invoice: Invoice;
    writeOffRecord: WriteOffRecord;
  }> {
    try {
      logger.info('Writing off invoice amount', { 
        invoiceId, 
        writeOffAmount: writeOffRequest.writeOffAmount 
      });

      // Get invoice
      const invoice = await this.getInvoiceById(invoiceId);
      if (!invoice) {
        throw new InvoiceError('Invoice not found');
      }

      // Validate write-off
      this.validateWriteOff(invoice, writeOffRequest);

      // Create write-off record
      const writeOffRecord: WriteOffRecord = {
        id: uuidv4(),
        invoiceId,
        writeOffAmount: writeOffRequest.writeOffAmount,
        writeOffDate: writeOffRequest.writeOffDate,
        writeOffReason: writeOffRequest.writeOffReason,
        writeOffType: writeOffRequest.writeOffType,
        approvalRequired: writeOffRequest.approvalRequired ?? this.isWriteOffApprovalRequired(writeOffRequest),
        approvalStatus: writeOffRequest.approvalRequired ? 'pending' : 'approved',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // Update invoice status and metadata
      const remainingAmount = invoice.totalAmount - writeOffRequest.writeOffAmount;
      
      if (remainingAmount <= 0.01) {
        invoice.status = InvoiceStatus.WRITTEN_OFF;
      } else {
        invoice.status = InvoiceStatus.PARTIALLY_PAID;
      }

      if (!invoice.metadata) {
        invoice.metadata = {};
      }
      invoice.metadata.writeOffAmount = (invoice.metadata.writeOffAmount || 0) + writeOffRequest.writeOffAmount;
      invoice.metadata.lastWriteOffDate = writeOffRequest.writeOffDate;

      // Save records
      await this.saveInvoice(invoice);
      await this.saveWriteOffRecord(writeOffRecord);

      // Create journal entry for write-off if approved
      if (writeOffRecord.approvalStatus === 'approved') {
        const journalEntry = await this.journalService.createWriteOffJournalEntry(writeOffRecord, invoice);
        writeOffRecord.journalEntryId = journalEntry.id;
        await this.saveWriteOffRecord(writeOffRecord);
      }

      logger.info('Invoice write-off completed', { 
        writeOffId: writeOffRecord.id,
        invoiceId,
        writeOffAmount: writeOffRequest.writeOffAmount,
        newStatus: invoice.status
      });

      return {
        invoice,
        writeOffRecord
      };

    } catch (error) {
      logger.error('Failed to write off invoice', { error, invoiceId, writeOffRequest });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new InvoiceError(`Failed to write off invoice: ${errorMessage}`);
    }
  }

  /**
   * Process invoice items with tax calculations
   */
  private async processInvoiceItems(invoice: Invoice, itemRequests: CreateInvoiceItemRequest[]): Promise<InvoiceItem[]> {
    const items: InvoiceItem[] = [];

    for (let i = 0; i < itemRequests.length; i++) {
      const itemRequest = itemRequests[i];
      
      const item: InvoiceItem = {
        id: uuidv4(),
        invoiceId: invoice.id,
        invoiceDate: invoice.invoiceDate,
        productId: itemRequest.productId,
        lineNumber: i + 1,
        description: itemRequest.description,
        quantity: itemRequest.quantity,
        unitPrice: itemRequest.unitPrice,
        discountPercent: itemRequest.discountPercent || 0,
        discountAmount: 0,
        taxPercent: itemRequest.taxPercent || 0,
        taxAmount: 0,
        lineTotal: 0,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // Calculate line amounts
      const grossAmount = item.quantity * item.unitPrice;
      item.discountAmount = (grossAmount * item.discountPercent) / 100;
      const netAmount = grossAmount - item.discountAmount;
      
      // Calculate tax if applicable
      if (item.taxPercent > 0 && itemRequest.hsnsacCode) {
        try {
          const gstCalc = this.taxService.calculateGST({
            taxableAmount: netAmount,
            hsnsacCode: itemRequest.hsnsacCode,
            buyerState: 'MH', // Default to Maharashtra
            sellerState: 'MH'
          });
          item.taxAmount = gstCalc.totalGstAmount;
        } catch (error) {
          logger.warn('Failed to calculate GST for item', { error, lineNumber: item.lineNumber });
          item.taxAmount = (netAmount * item.taxPercent) / 100;
        }
      } else {
        item.taxAmount = (netAmount * item.taxPercent) / 100;
      }

      item.lineTotal = netAmount + item.taxAmount;
      items.push(item);
    }

    return items;
  }

  /**
   * Calculate invoice totals
   */
  private calculateInvoiceTotals(invoice: Invoice): void {
    if (!invoice.items) return;

    invoice.subtotal = invoice.items.reduce((sum, item) => 
      sum + (item.quantity * item.unitPrice) - item.discountAmount, 0);
    
    invoice.discountAmount = invoice.items.reduce((sum, item) => sum + item.discountAmount, 0);
    invoice.taxAmount = invoice.items.reduce((sum, item) => sum + item.taxAmount, 0);
    invoice.totalAmount = invoice.subtotal + invoice.taxAmount + invoice.shippingAmount;

    // Round to 2 decimal places
    invoice.subtotal = Math.round(invoice.subtotal * 100) / 100;
    invoice.taxAmount = Math.round(invoice.taxAmount * 100) / 100;
    invoice.totalAmount = Math.round(invoice.totalAmount * 100) / 100;
  }

  /**
   * Validate invoice
   */
  private validateInvoice(invoice: Invoice): void {
    if (!invoice.invoiceNumber) {
      throw new InvoiceError('Invoice number is required');
    }

    if (!invoice.items || invoice.items.length === 0) {
      throw new InvoiceError('Invoice must have at least one item');
    }

    if (invoice.totalAmount <= 0) {
      throw new InvoiceError('Invoice total amount must be greater than zero');
    }

    if (invoice.invoiceType === 'sales' && !invoice.customerId) {
      throw new InvoiceError('Customer is required for sales invoice');
    }

    if (invoice.invoiceType === 'purchase' && !invoice.vendorId) {
      throw new InvoiceError('Vendor is required for purchase invoice');
    }
  }

  /**
   * Validate invoice revision
   */
  private validateInvoiceRevision(invoice: Invoice, revision: InvoiceRevisionRequest): void {
    if (invoice.status === InvoiceStatus.CANCELLED) {
      throw new InvoiceError('Cannot revise cancelled invoice');
    }

    if (invoice.status === InvoiceStatus.WRITTEN_OFF) {
      throw new InvoiceError('Cannot revise written-off invoice');
    }

    if (revision.revisionAmount && revision.revisionAmount > invoice.totalAmount) {
      throw new InvoiceError('Revision amount cannot exceed invoice total');
    }
  }

  /**
   * Validate write-off
   */
  private validateWriteOff(invoice: Invoice, writeOff: WriteOffRequest): void {
    if (invoice.status === InvoiceStatus.CANCELLED) {
      throw new InvoiceError('Cannot write-off cancelled invoice');
    }

    if (writeOff.writeOffAmount <= 0) {
      throw new InvoiceError('Write-off amount must be greater than zero');
    }

    if (writeOff.writeOffAmount > invoice.totalAmount) {
      throw new InvoiceError('Write-off amount cannot exceed invoice total');
    }

    const existingWriteOffs = invoice.metadata?.writeOffAmount || 0;
    if (writeOff.writeOffAmount + existingWriteOffs > invoice.totalAmount) {
      throw new InvoiceError('Total write-offs cannot exceed invoice amount');
    }
  }

  /**
   * Check if approval is required for revision
   */
  private isApprovalRequired(revision: InvoiceRevisionRequest): boolean {
    // Define business rules for when approval is required
    if (revision.revisionType === 'cancellation') return true;
    if (revision.revisionAmount && revision.revisionAmount > 10000) return true;
    return false;
  }

  /**
   * Check if approval is required for write-off
   */
  private isWriteOffApprovalRequired(writeOff: WriteOffRequest): boolean {
    // Define business rules for when approval is required
    if (writeOff.writeOffAmount > 5000) return true;
    if (writeOff.writeOffType === WriteOffType.BAD_DEBT) return true;
    return false;
  }

  /**
   * Generate invoice number
   */
  private async generateInvoiceNumber(invoiceType: string): Promise<string> {
    // In a real implementation, get next sequence from database
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const sequence = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    
    const prefix = invoiceType === 'sales' ? 'SI' :
                   invoiceType === 'purchase' ? 'PI' :
                   invoiceType === 'credit_note' ? 'CN' : 'DN';
    
    return `${prefix}${year}${month}${sequence}`;
  }

  /**
   * Get next revision number
   */
  private async getNextRevisionNumber(invoiceId: string): Promise<number> {
    // In a real implementation, get from database
    return 1; // Mock
  }

  /**
   * Create corrected invoice
   */
  private async createCorrectedInvoice(originalInvoice: Invoice, revision: InvoiceRevisionRequest): Promise<Invoice> {
    // Create a copy of the original invoice with corrections
    const correctedInvoice: Invoice = {
      ...originalInvoice,
      id: uuidv4(),
      invoiceNumber: await this.generateInvoiceNumber(originalInvoice.invoiceType),
      status: InvoiceStatus.DRAFT,
      referenceInvoiceId: originalInvoice.id,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Apply item adjustments if provided
    if (revision.itemAdjustments && correctedInvoice.items) {
      revision.itemAdjustments.forEach(adjustment => {
        const item = correctedInvoice.items!.find(i => i.lineNumber === adjustment.lineNumber);
        if (item) {
          if (adjustment.newQuantity !== undefined) item.quantity = adjustment.newQuantity;
          if (adjustment.newUnitPrice !== undefined) item.unitPrice = adjustment.newUnitPrice;
          if (adjustment.newDiscountPercent !== undefined) item.discountPercent = adjustment.newDiscountPercent;
          if (adjustment.newDescription !== undefined) item.description = adjustment.newDescription;
        }
      });
    }

    // Recalculate totals
    this.calculateInvoiceTotals(correctedInvoice);

    return correctedInvoice;
  }

  /**
   * Create adjustment note (credit/debit note)
   */
  private async createAdjustmentNote(originalInvoice: Invoice, revision: InvoiceRevisionRequest): Promise<Invoice> {
    const invoiceType = revision.revisionType === 'credit_note' ? 'credit_note' : 'debit_note';
    
    const adjustmentInvoice: Invoice = {
      ...originalInvoice,
      id: uuidv4(),
      invoiceNumber: await this.generateInvoiceNumber(invoiceType),
      invoiceType: invoiceType,
      status: InvoiceStatus.DRAFT,
      referenceInvoiceId: originalInvoice.id,
      totalAmount: revision.revisionAmount || 0,
      subtotal: revision.revisionAmount || 0,
      taxAmount: 0,
      discountAmount: 0,
      shippingAmount: 0,
      items: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    return adjustmentInvoice;
  }

  /**
   * Mock database operations
   */
  private async saveInvoice(invoice: Invoice): Promise<void> {
    logger.debug('Saving invoice', { invoiceId: invoice.id });
  }

  private async saveInvoiceRevision(revision: InvoiceRevision): Promise<void> {
    logger.debug('Saving invoice revision', { revisionId: revision.id });
  }

  private async saveWriteOffRecord(writeOff: WriteOffRecord): Promise<void> {
    logger.debug('Saving write-off record', { writeOffId: writeOff.id });
  }

  private async getInvoiceById(id: string): Promise<Invoice | null> {
    logger.debug('Getting invoice by ID', { id });
    return null; // Mock return
  }
}
