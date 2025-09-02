import { createServiceLogger } from '@apent/common';
import { 
  PaymentSchedule,
  Invoice,
  Payment
} from '@apent/shared';
import { BusinessLogicError } from '../middleware/errorHandler';
import { BankOfBarodaService } from './bankOfBarodaService';
import { v4 as uuidv4 } from 'uuid';

const logger = createServiceLogger('payment-scheduling-service');

// Simple cron-like interface
interface ScheduledTask {
  start(): void;
  stop(): void;
}

class SimpleScheduledTask implements ScheduledTask {
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;

  constructor(
    private cronExpression: string,
    private task: () => Promise<void>,
    private options: { scheduled: boolean; timezone?: string }
  ) {}

  start(): void {
    if (this.isRunning) return;
    
    // Simple implementation - run every hour for demo purposes
    this.intervalId = setInterval(async () => {
      try {
        await this.task();
      } catch (error) {
        logger.error('Scheduled task failed', { error });
      }
    }, 60 * 60 * 1000); // 1 hour
    
    this.isRunning = true;
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
  }
}

// Simple cron scheduler replacement
const simpleCron = {
  schedule: (expression: string, task: () => Promise<void>, options: { scheduled: boolean; timezone?: string }): ScheduledTask => {
    return new SimpleScheduledTask(expression, task, options);
  }
};

export interface PaymentScheduleRequest {
  invoiceId: string;
  installmentCount: number;
  firstInstallmentDate: Date;
  installmentFrequency: 'weekly' | 'monthly' | 'quarterly';
  lateFeePercent?: number;
  autoPayEnabled?: boolean;
  bankAccountId?: string;
}

export interface BulkPaymentSchedule {
  invoiceIds: string[];
  paymentDate: Date;
  bankAccountId?: string;
  paymentMethod?: string;
  notes?: string;
}

export class PaymentSchedulingService {
  private static instance: PaymentSchedulingService;
  private bankService: BankOfBarodaService;
  private scheduledJobs: Map<string, ScheduledTask> = new Map();
  private isRunning: boolean = false;

  private constructor() {
    this.bankService = BankOfBarodaService.getInstance();
  }

  public static getInstance(): PaymentSchedulingService {
    if (!PaymentSchedulingService.instance) {
      PaymentSchedulingService.instance = new PaymentSchedulingService();
    }
    return PaymentSchedulingService.instance;
  }

  /**
   * Start the payment scheduling service
   */
  public async start(): Promise<void> {
    try {
      logger.info('Starting Payment Scheduling Service...');

      // Schedule daily payment processing
      const dailyTask = simpleCron.schedule('0 9 * * *', async () => {
        await this.processDuePayments();
      }, {
        scheduled: false,
        timezone: 'Asia/Kolkata'
      });

      // Schedule weekly overdue payment checks
      const weeklyTask = simpleCron.schedule('0 10 * * 1', async () => {
        await this.processOverduePayments();
      }, {
        scheduled: false,
        timezone: 'Asia/Kolkata'
      });

      this.scheduledJobs.set('daily-payment-processing', dailyTask);
      this.scheduledJobs.set('weekly-overdue-check', weeklyTask);

      // Start all scheduled tasks
      this.scheduledJobs.forEach(task => task.start());

      this.isRunning = true;
      logger.info('Payment Scheduling Service started successfully');

    } catch (error) {
      logger.error('Failed to start Payment Scheduling Service', { error });
      throw new BusinessLogicError('Failed to start payment scheduling service');
    }
  }

  /**
   * Stop the payment scheduling service
   */
  public async stop(): Promise<void> {
    try {
      logger.info('Stopping Payment Scheduling Service...');

      // Stop all scheduled tasks
      this.scheduledJobs.forEach(task => task.stop());
      this.scheduledJobs.clear();

      this.isRunning = false;
      logger.info('Payment Scheduling Service stopped successfully');

    } catch (error) {
      logger.error('Error stopping Payment Scheduling Service', { error });
    }
  }

  /**
   * Generate payment schedule for an invoice
   */
  public async generatePaymentSchedule(request: PaymentScheduleRequest): Promise<PaymentSchedule[]> {
    try {
      logger.info('Generating payment schedule', { 
        invoiceId: request.invoiceId,
        installmentCount: request.installmentCount
      });

      // Get invoice details
      const invoice = await this.getInvoiceById(request.invoiceId);
      if (!invoice) {
        throw new BusinessLogicError('Invoice not found');
      }

      if (invoice.status === 'paid' || invoice.status === 'cancelled') {
        throw new BusinessLogicError('Cannot create schedule for paid or cancelled invoice');
      }

      // Calculate installment amount
      const installmentAmount = Math.round((invoice.totalAmount / request.installmentCount) * 100) / 100;
      let remainingAmount = invoice.totalAmount;

      const schedules: PaymentSchedule[] = [];
      let currentDate = new Date(request.firstInstallmentDate);

      for (let i = 1; i <= request.installmentCount; i++) {
        // Adjust last installment for rounding differences
        const amount = i === request.installmentCount ? remainingAmount : installmentAmount;
        remainingAmount -= amount;

        const schedule: PaymentSchedule = {
          id: uuidv4(),
          invoiceId: request.invoiceId,
          installmentNumber: i,
          dueDate: new Date(currentDate),
          amount: amount,
          status: 'pending',
          createdAt: new Date(),
          updatedAt: new Date()
        };

        schedules.push(schedule);

        // Calculate next installment date
        if (i < request.installmentCount) {
          currentDate = this.calculateNextInstallmentDate(currentDate, request.installmentFrequency);
        }
      }

      // Save schedules
      await this.savePaymentSchedules(schedules);

      logger.info('Payment schedule generated successfully', { 
        invoiceId: request.invoiceId,
        scheduleCount: schedules.length,
        totalAmount: invoice.totalAmount
      });

      return schedules;

    } catch (error) {
      logger.error('Failed to generate payment schedule', { error, request });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new BusinessLogicError(`Failed to generate payment schedule: ${errorMessage}`);
    }
  }

  /**
   * Process payments that are due today
   */
  public async processDuePayments(): Promise<void> {
    try {
      logger.info('Processing due payments...');

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Get all payment schedules due today
      const dueSchedules = await this.getDuePaymentSchedules(today);

      let processedCount = 0;
      let failedCount = 0;

      for (const schedule of dueSchedules) {
        try {
          await this.processSinglePayment(schedule);
          processedCount++;
        } catch (error) {
          logger.error('Failed to process payment', { error, scheduleId: schedule.id });
          failedCount++;
        }
      }

      logger.info('Daily payment processing completed', { 
        total: dueSchedules.length,
        processed: processedCount,
        failed: failedCount
      });

    } catch (error) {
      logger.error('Failed to process due payments', { error });
    }
  }

  /**
   * Process overdue payments
   */
  public async processOverduePayments(): Promise<void> {
    try {
      logger.info('Processing overdue payments...');

      const today = new Date();
      const overdueSchedules = await this.getOverduePaymentSchedules(today);

      let processedCount = 0;

      for (const schedule of overdueSchedules) {
        try {
          // Calculate late fees
          const daysPastDue = Math.floor((today.getTime() - schedule.dueDate.getTime()) / (1000 * 60 * 60 * 24));
          const lateFees = this.calculateLateFees(schedule.amount, daysPastDue);

          if (lateFees > 0) {
            schedule.lateFees = (schedule.lateFees || 0) + lateFees;
            schedule.updatedAt = new Date();
            await this.savePaymentSchedule(schedule);
          }

          // Send overdue notifications
          await this.sendOverdueNotification(schedule, daysPastDue);
          processedCount++;

        } catch (error) {
          logger.error('Failed to process overdue payment', { error, scheduleId: schedule.id });
        }
      }

      logger.info('Overdue payment processing completed', { 
        total: overdueSchedules.length,
        processed: processedCount
      });

    } catch (error) {
      logger.error('Failed to process overdue payments', { error });
    }
  }

  /**
   * Execute bulk payment processing
   */
  public async processBulkPayments(bulkRequest: BulkPaymentSchedule): Promise<{
    successful: string[];
    failed: { invoiceId: string; error: string }[];
  }> {
    try {
      logger.info('Processing bulk payments', { 
        invoiceCount: bulkRequest.invoiceIds.length,
        paymentDate: bulkRequest.paymentDate
      });

      const successful: string[] = [];
      const failed: { invoiceId: string; error: string }[] = [];

      for (const invoiceId of bulkRequest.invoiceIds) {
        try {
          // Get pending schedules for this invoice
          const pendingSchedules = await this.getPendingPaymentSchedules(invoiceId);
          
          if (pendingSchedules.length === 0) {
            failed.push({ invoiceId, error: 'No pending payment schedules found' });
            continue;
          }

          // Process the next due payment
          const nextSchedule = pendingSchedules.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())[0];
          
          await this.processSinglePayment(nextSchedule);
          successful.push(invoiceId);

        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          failed.push({ invoiceId, error: errorMessage });
        }
      }

      logger.info('Bulk payment processing completed', { 
        total: bulkRequest.invoiceIds.length,
        successful: successful.length,
        failed: failed.length
      });

      return { successful, failed };

    } catch (error) {
      logger.error('Failed to process bulk payments', { error, bulkRequest });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new BusinessLogicError(`Failed to process bulk payments: ${errorMessage}`);
    }
  }

  /**
   * Process a single payment
   */
  private async processSinglePayment(schedule: PaymentSchedule): Promise<void> {
    try {
      logger.info('Processing single payment', { 
        scheduleId: schedule.id,
        amount: schedule.amount
      });

      // Get invoice details
      const invoice = await this.getInvoiceById(schedule.invoiceId);
      if (!invoice) {
        throw new BusinessLogicError('Invoice not found');
      }

      // Create payment record
      const payment: Payment = {
        id: uuidv4(),
        paymentNumber: await this.generatePaymentNumber(),
        paymentType: 'bank_transfer',
        paymentMethod: 'Auto Payment',
        payerType: 'customer',
        payerId: invoice.customerId || '',
        payeeType: 'vendor',
        payeeId: 'COMPANY',
        amount: schedule.amount + (schedule.lateFees || 0),
        currency: invoice.currency,
        exchangeRate: 1,
        paymentDate: new Date(),
        status: 'processing',
        notes: `Auto payment for installment ${schedule.installmentNumber}`,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // Process payment through bank integration if configured
      try {
        if (this.bankService) {
          const bankResult = await this.bankService.initiatePayment({
            amount: payment.amount,
            currency: payment.currency,
            payeeAccountNumber: 'COMPANY_ACCOUNT', // Company's account
            payeeName: 'Company Name',
            payeeIFSC: 'BARB0SAMPLE',
            purpose: `Payment for Invoice ${invoice.invoiceNumber}`,
            referenceNumber: payment.paymentNumber,
            paymentMode: 'NEFT'
          });

          if (bankResult.status === 'SUCCESS' || bankResult.status === 'PENDING') {
            payment.status = 'completed';
            payment.metadata = { bankTransactionId: bankResult.transactionId };
          } else {
            payment.status = 'failed';
            payment.metadata = { bankError: bankResult.message };
          }
        } else {
          // Mock successful payment
          payment.status = 'completed';
        }
      } catch (bankError) {
        logger.warn('Bank payment failed, marking as failed', { bankError });
        payment.status = 'failed';
        payment.metadata = { bankError: bankError instanceof Error ? bankError.message : 'Bank error' };
      }

      // Update payment schedule
      if (payment.status === 'completed') {
        schedule.status = 'paid';
        schedule.paidAmount = schedule.amount + (schedule.lateFees || 0);
        schedule.paidDate = new Date();
        schedule.paymentId = payment.id;
      } else {
        schedule.status = 'overdue';
      }

      schedule.updatedAt = new Date();

      // Save records
      await this.savePayment(payment);
      await this.savePaymentSchedule(schedule);

      logger.info('Payment processed successfully', { 
        scheduleId: schedule.id,
        paymentId: payment.id,
        status: payment.status
      });

    } catch (error) {
      logger.error('Failed to process single payment', { error, scheduleId: schedule.id });
      throw error;
    }
  }

  /**
   * Calculate next installment date
   */
  private calculateNextInstallmentDate(currentDate: Date, frequency: 'weekly' | 'monthly' | 'quarterly'): Date {
    const nextDate = new Date(currentDate);

    switch (frequency) {
      case 'weekly':
        nextDate.setDate(nextDate.getDate() + 7);
        break;
      case 'monthly':
        nextDate.setMonth(nextDate.getMonth() + 1);
        break;
      case 'quarterly':
        nextDate.setMonth(nextDate.getMonth() + 3);
        break;
    }

    return nextDate;
  }

  /**
   * Calculate late fees
   */
  private calculateLateFees(amount: number, daysPastDue: number): number {
    if (daysPastDue <= 0) return 0;
    
    // 1% per month (0.033% per day) late fee
    const dailyRate = 0.0003;
    const lateFees = amount * dailyRate * daysPastDue;
    
    return Math.round(lateFees * 100) / 100;
  }

  /**
   * Send overdue notification
   */
  private async sendOverdueNotification(schedule: PaymentSchedule, daysPastDue: number): Promise<void> {
    logger.info('Sending overdue notification', { 
      scheduleId: schedule.id,
      daysPastDue
    });

    // In a real implementation, send email/SMS notifications
    // For now, just log the notification
  }

  /**
   * Generate payment number
   */
  private async generatePaymentNumber(): Promise<string> {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const sequence = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    
    return `PAY${year}${month}${sequence}`;
  }

  /**
   * Mock database operations
   */
  private async getInvoiceById(id: string): Promise<Invoice | null> {
    logger.debug('Getting invoice by ID', { id });
    return null; // Mock return
  }

  private async getDuePaymentSchedules(dueDate: Date): Promise<PaymentSchedule[]> {
    logger.debug('Getting due payment schedules', { dueDate });
    return []; // Mock return
  }

  private async getOverduePaymentSchedules(currentDate: Date): Promise<PaymentSchedule[]> {
    logger.debug('Getting overdue payment schedules', { currentDate });
    return []; // Mock return
  }

  private async getPendingPaymentSchedules(invoiceId: string): Promise<PaymentSchedule[]> {
    logger.debug('Getting pending payment schedules', { invoiceId });
    return []; // Mock return
  }

  private async savePaymentSchedules(schedules: PaymentSchedule[]): Promise<void> {
    logger.debug('Saving payment schedules', { count: schedules.length });
  }

  private async savePaymentSchedule(schedule: PaymentSchedule): Promise<void> {
    logger.debug('Saving payment schedule', { scheduleId: schedule.id });
  }

  private async savePayment(payment: Payment): Promise<void> {
    logger.debug('Saving payment', { paymentId: payment.id });
  }
}
