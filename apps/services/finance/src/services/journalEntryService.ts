import { createServiceLogger } from '@apent/common';
import { 
  JournalEntry, 
  JournalEntryLine, 
  JournalEntryType,
  AccountType,
  Invoice,
  Payment,
  WriteOffRecord
} from '@apent/shared';
import { JournalEntryError } from '../middleware/errorHandler';
import { v4 as uuidv4 } from 'uuid';

const logger = createServiceLogger('journal-entry-service');

export class JournalEntryService {
  private static instance: JournalEntryService;
  private chartOfAccounts: Map<string, any> = new Map();

  private constructor() {}

  public static getInstance(): JournalEntryService {
    if (!JournalEntryService.instance) {
      JournalEntryService.instance = new JournalEntryService();
    }
    return JournalEntryService.instance;
  }

  /**
   * Initialize service and load chart of accounts
   */
  public async initialize(): Promise<void> {
    try {
      logger.info('Initializing Journal Entry Service...');
      await this.loadChartOfAccounts();
      logger.info('Journal Entry Service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Journal Entry Service', { error });
      throw new JournalEntryError('Failed to initialize journal entry service');
    }
  }

  /**
   * Create journal entry for invoice
   */
  public async createInvoiceJournalEntry(invoice: Invoice): Promise<JournalEntry> {
    try {
      logger.info('Creating journal entry for invoice', { invoiceId: invoice.id });

      const journalEntry: JournalEntry = {
        id: uuidv4(),
        journalNumber: await this.generateJournalNumber('INV'),
        journalDate: invoice.invoiceDate,
        journalType: JournalEntryType.STANDARD,
        referenceType: 'invoice',
        referenceId: invoice.id,
        referenceNumber: invoice.invoiceNumber,
        description: `Invoice ${invoice.invoiceNumber} - ${invoice.invoiceType}`,
        totalDebit: 0,
        totalCredit: 0,
        status: 'draft',
        lines: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };

      if (invoice.invoiceType === 'sales') {
        // Sales Invoice: Dr. Accounts Receivable, Cr. Sales Revenue & Tax Payable
        const lines: JournalEntryLine[] = [
          {
            id: uuidv4(),
            journalEntryId: journalEntry.id,
            lineNumber: 1,
            accountCode: '1200', // Accounts Receivable
            accountName: 'Accounts Receivable',
            description: `Sales to customer - Invoice ${invoice.invoiceNumber}`,
            debitAmount: invoice.totalAmount,
            creditAmount: 0
          },
          {
            id: uuidv4(),
            journalEntryId: journalEntry.id,
            lineNumber: 2,
            accountCode: '4000', // Sales Revenue
            accountName: 'Sales Revenue',
            description: `Sales revenue - Invoice ${invoice.invoiceNumber}`,
            debitAmount: 0,
            creditAmount: invoice.subtotal
          }
        ];

        // Add tax liability entry if there's tax
        if (invoice.taxAmount > 0) {
          lines.push({
            id: uuidv4(),
            journalEntryId: journalEntry.id,
            lineNumber: 3,
            accountCode: '2400', // Tax Payable
            accountName: 'GST/Tax Payable',
            description: `Tax liability - Invoice ${invoice.invoiceNumber}`,
            debitAmount: 0,
            creditAmount: invoice.taxAmount
          });
        }

        journalEntry.lines = lines;

      } else if (invoice.invoiceType === 'purchase') {
        // Purchase Invoice: Dr. Expenses/Inventory, Tax Receivable, Cr. Accounts Payable
        const lines: JournalEntryLine[] = [
          {
            id: uuidv4(),
            journalEntryId: journalEntry.id,
            lineNumber: 1,
            accountCode: '5000', // Purchases/Expenses
            accountName: 'Purchases',
            description: `Purchase from vendor - Invoice ${invoice.invoiceNumber}`,
            debitAmount: invoice.subtotal,
            creditAmount: 0
          },
          {
            id: uuidv4(),
            journalEntryId: journalEntry.id,
            lineNumber: 2,
            accountCode: '2000', // Accounts Payable
            accountName: 'Accounts Payable',
            description: `Amount due to vendor - Invoice ${invoice.invoiceNumber}`,
            debitAmount: 0,
            creditAmount: invoice.totalAmount
          }
        ];

        // Add tax receivable entry if there's tax
        if (invoice.taxAmount > 0) {
          lines.push({
            id: uuidv4(),
            journalEntryId: journalEntry.id,
            lineNumber: 3,
            accountCode: '1300', // Tax Receivable
            accountName: 'GST/Tax Receivable',
            description: `Tax input credit - Invoice ${invoice.invoiceNumber}`,
            debitAmount: invoice.taxAmount,
            creditAmount: 0
          });
        }

        journalEntry.lines = lines;
      }

      // Calculate totals
      journalEntry.totalDebit = journalEntry.lines.reduce((sum, line) => sum + line.debitAmount, 0);
      journalEntry.totalCredit = journalEntry.lines.reduce((sum, line) => sum + line.creditAmount, 0);

      // Validate balanced entry
      if (Math.abs(journalEntry.totalDebit - journalEntry.totalCredit) > 0.01) {
        throw new JournalEntryError('Journal entry is not balanced');
      }

      // In a real implementation, save to database
      await this.saveJournalEntry(journalEntry);

      logger.info('Journal entry created for invoice', { 
        journalEntryId: journalEntry.id,
        invoiceId: invoice.id,
        totalDebit: journalEntry.totalDebit,
        totalCredit: journalEntry.totalCredit
      });

      return journalEntry;

    } catch (error) {
      logger.error('Failed to create invoice journal entry', { error, invoiceId: invoice.id });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new JournalEntryError(`Failed to create invoice journal entry: ${errorMessage}`);
    }
  }

  /**
   * Create journal entry for payment
   */
  public async createPaymentJournalEntry(payment: Payment): Promise<JournalEntry> {
    try {
      logger.info('Creating journal entry for payment', { paymentId: payment.id });

      const journalEntry: JournalEntry = {
        id: uuidv4(),
        journalNumber: await this.generateJournalNumber('PAY'),
        journalDate: payment.paymentDate,
        journalType: JournalEntryType.STANDARD,
        referenceType: 'payment',
        referenceId: payment.id,
        referenceNumber: payment.paymentNumber,
        description: `Payment ${payment.paymentNumber} - ${payment.paymentType}`,
        totalDebit: 0,
        totalCredit: 0,
        status: 'draft',
        lines: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const lines: JournalEntryLine[] = [];

      if (payment.payerType === 'customer') {
        // Customer Payment: Dr. Cash/Bank, Cr. Accounts Receivable
        lines.push(
          {
            id: uuidv4(),
            journalEntryId: journalEntry.id,
            lineNumber: 1,
            accountCode: this.getBankAccountCode(payment.paymentType),
            accountName: this.getBankAccountName(payment.paymentType),
            description: `Payment received from customer - ${payment.paymentNumber}`,
            debitAmount: payment.amount,
            creditAmount: 0
          },
          {
            id: uuidv4(),
            journalEntryId: journalEntry.id,
            lineNumber: 2,
            accountCode: '1200', // Accounts Receivable
            accountName: 'Accounts Receivable',
            description: `Payment against customer invoice - ${payment.paymentNumber}`,
            debitAmount: 0,
            creditAmount: payment.amount
          }
        );

      } else if (payment.payerType === 'vendor') {
        // Vendor Payment: Dr. Accounts Payable, Cr. Cash/Bank
        lines.push(
          {
            id: uuidv4(),
            journalEntryId: journalEntry.id,
            lineNumber: 1,
            accountCode: '2000', // Accounts Payable
            accountName: 'Accounts Payable',
            description: `Payment to vendor - ${payment.paymentNumber}`,
            debitAmount: payment.amount,
            creditAmount: 0
          },
          {
            id: uuidv4(),
            journalEntryId: journalEntry.id,
            lineNumber: 2,
            accountCode: this.getBankAccountCode(payment.paymentType),
            accountName: this.getBankAccountName(payment.paymentType),
            description: `Payment made to vendor - ${payment.paymentNumber}`,
            debitAmount: 0,
            creditAmount: payment.amount
          }
        );
      }

      journalEntry.lines = lines;

      // Calculate totals
      journalEntry.totalDebit = journalEntry.lines.reduce((sum, line) => sum + line.debitAmount, 0);
      journalEntry.totalCredit = journalEntry.lines.reduce((sum, line) => sum + line.creditAmount, 0);

      // Validate balanced entry
      if (Math.abs(journalEntry.totalDebit - journalEntry.totalCredit) > 0.01) {
        throw new JournalEntryError('Journal entry is not balanced');
      }

      // In a real implementation, save to database
      await this.saveJournalEntry(journalEntry);

      logger.info('Journal entry created for payment', { 
        journalEntryId: journalEntry.id,
        paymentId: payment.id,
        totalDebit: journalEntry.totalDebit,
        totalCredit: journalEntry.totalCredit
      });

      return journalEntry;

    } catch (error) {
      logger.error('Failed to create payment journal entry', { error, paymentId: payment.id });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new JournalEntryError(`Failed to create payment journal entry: ${errorMessage}`);
    }
  }

  /**
   * Create journal entry for write-off
   */
  public async createWriteOffJournalEntry(writeOff: WriteOffRecord, invoice: Invoice): Promise<JournalEntry> {
    try {
      logger.info('Creating journal entry for write-off', { writeOffId: writeOff.id });

      const journalEntry: JournalEntry = {
        id: uuidv4(),
        journalNumber: await this.generateJournalNumber('WO'),
        journalDate: writeOff.writeOffDate,
        journalType: JournalEntryType.ADJUSTING,
        referenceType: 'writeoff',
        referenceId: writeOff.id,
        referenceNumber: invoice.invoiceNumber,
        description: `Write-off for Invoice ${invoice.invoiceNumber} - ${writeOff.writeOffReason}`,
        totalDebit: 0,
        totalCredit: 0,
        status: 'draft',
        lines: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const lines: JournalEntryLine[] = [
        {
          id: uuidv4(),
          journalEntryId: journalEntry.id,
          lineNumber: 1,
          accountCode: this.getWriteOffAccountCode(writeOff.writeOffType),
          accountName: this.getWriteOffAccountName(writeOff.writeOffType),
          description: `Write-off expense - ${writeOff.writeOffReason}`,
          debitAmount: writeOff.writeOffAmount,
          creditAmount: 0
        },
        {
          id: uuidv4(),
          journalEntryId: journalEntry.id,
          lineNumber: 2,
          accountCode: '1200', // Accounts Receivable
          accountName: 'Accounts Receivable',
          description: `Write-off against receivable - Invoice ${invoice.invoiceNumber}`,
          debitAmount: 0,
          creditAmount: writeOff.writeOffAmount
        }
      ];

      journalEntry.lines = lines;

      // Calculate totals
      journalEntry.totalDebit = journalEntry.lines.reduce((sum, line) => sum + line.debitAmount, 0);
      journalEntry.totalCredit = journalEntry.lines.reduce((sum, line) => sum + line.creditAmount, 0);

      // Validate balanced entry
      if (Math.abs(journalEntry.totalDebit - journalEntry.totalCredit) > 0.01) {
        throw new JournalEntryError('Journal entry is not balanced');
      }

      // In a real implementation, save to database
      await this.saveJournalEntry(journalEntry);

      logger.info('Journal entry created for write-off', { 
        journalEntryId: journalEntry.id,
        writeOffId: writeOff.id,
        totalDebit: journalEntry.totalDebit,
        totalCredit: journalEntry.totalCredit
      });

      return journalEntry;

    } catch (error) {
      logger.error('Failed to create write-off journal entry', { error, writeOffId: writeOff.id });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new JournalEntryError(`Failed to create write-off journal entry: ${errorMessage}`);
    }
  }

  /**
   * Post journal entry (change status from draft to posted)
   */
  public async postJournalEntry(journalEntryId: string): Promise<JournalEntry> {
    try {
      // In a real implementation, update database
      logger.info('Posting journal entry', { journalEntryId });
      
      // Mock journal entry update
      const journalEntry = await this.getJournalEntryById(journalEntryId);
      if (!journalEntry) {
        throw new JournalEntryError('Journal entry not found');
      }

      if (journalEntry.status === 'posted') {
        throw new JournalEntryError('Journal entry is already posted');
      }

      journalEntry.status = 'posted';
      journalEntry.postedDate = new Date();
      journalEntry.updatedAt = new Date();

      await this.saveJournalEntry(journalEntry);

      logger.info('Journal entry posted successfully', { journalEntryId });
      return journalEntry;

    } catch (error) {
      logger.error('Failed to post journal entry', { error, journalEntryId });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new JournalEntryError(`Failed to post journal entry: ${errorMessage}`);
    }
  }

  /**
   * Load chart of accounts
   */
  private async loadChartOfAccounts(): Promise<void> {
    // In a real implementation, load from database
    // For now, initialize with basic accounts
    const accounts = [
      { code: '1000', name: 'Cash', type: AccountType.ASSET },
      { code: '1100', name: 'Bank Account - Current', type: AccountType.ASSET },
      { code: '1101', name: 'Bank Account - Savings', type: AccountType.ASSET },
      { code: '1102', name: 'Bank Account - BOB Current', type: AccountType.ASSET },
      { code: '1200', name: 'Accounts Receivable', type: AccountType.ASSET },
      { code: '1300', name: 'GST/Tax Receivable', type: AccountType.ASSET },
      { code: '2000', name: 'Accounts Payable', type: AccountType.LIABILITY },
      { code: '2400', name: 'GST/Tax Payable', type: AccountType.LIABILITY },
      { code: '4000', name: 'Sales Revenue', type: AccountType.REVENUE },
      { code: '5000', name: 'Purchases', type: AccountType.EXPENSE },
      { code: '6000', name: 'Bad Debt Expense', type: AccountType.EXPENSE },
      { code: '6100', name: 'Discount Allowed', type: AccountType.EXPENSE },
      { code: '6200', name: 'Write-off Expense', type: AccountType.EXPENSE }
    ];

    accounts.forEach(account => {
      this.chartOfAccounts.set(account.code, account);
    });
  }

  /**
   * Generate journal number
   */
  private async generateJournalNumber(prefix: string): Promise<string> {
    // In a real implementation, get next sequence from database
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const sequence = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    
    return `JE${prefix}${year}${month}${sequence}`;
  }

  /**
   * Get bank account code based on payment type
   */
  private getBankAccountCode(paymentType: string): string {
    const mapping: Record<string, string> = {
      'cash': '1000',
      'bank_transfer': '1100',
      'upi': '1100',
      'neft': '1100',
      'rtgs': '1100',
      'check': '1100',
      'credit_card': '1101',
      'online': '1101'
    };
    
    return mapping[paymentType] || '1100';
  }

  /**
   * Get bank account name based on payment type
   */
  private getBankAccountName(paymentType: string): string {
    const mapping: Record<string, string> = {
      'cash': 'Cash',
      'bank_transfer': 'Bank Account - Current',
      'upi': 'Bank Account - Current',
      'neft': 'Bank Account - Current',
      'rtgs': 'Bank Account - Current',
      'check': 'Bank Account - Current',
      'credit_card': 'Bank Account - Savings',
      'online': 'Bank Account - Savings'
    };
    
    return mapping[paymentType] || 'Bank Account - Current';
  }

  /**
   * Get write-off account code based on write-off type
   */
  private getWriteOffAccountCode(writeOffType: string): string {
    const mapping: Record<string, string> = {
      'bad_debt': '6000',
      'discount': '6100',
      'settlement': '6200',
      'other': '6200'
    };
    
    return mapping[writeOffType] || '6200';
  }

  /**
   * Get write-off account name based on write-off type
   */
  private getWriteOffAccountName(writeOffType: string): string {
    const mapping: Record<string, string> = {
      'bad_debt': 'Bad Debt Expense',
      'discount': 'Discount Allowed',
      'settlement': 'Write-off Expense',
      'other': 'Write-off Expense'
    };
    
    return mapping[writeOffType] || 'Write-off Expense';
  }

  /**
   * Save journal entry (mock implementation)
   */
  private async saveJournalEntry(journalEntry: JournalEntry): Promise<void> {
    // In a real implementation, save to database
    logger.debug('Journal entry saved', { journalEntryId: journalEntry.id });
  }

  /**
   * Get journal entry by ID (mock implementation)
   */
  private async getJournalEntryById(id: string): Promise<JournalEntry | null> {
    // In a real implementation, fetch from database
    logger.debug('Fetching journal entry', { id });
    return null; // Mock return
  }
}
