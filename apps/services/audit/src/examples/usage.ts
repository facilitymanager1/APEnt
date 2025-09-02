import { rcaIntegration } from '../services/RCAIntegration';

/**
 * Example usage of RCA Integration Service
 * These examples show how other microservices can record failures
 * to the RCA Engine for analysis and pattern detection.
 */

// Example 1: Finance Service - Record Invoice Revision
async function handleInvoiceRevision() {
  try {
    // When an invoice needs revision in the finance service
    const failureId = await rcaIntegration.recordInvoiceRevision({
      invoiceId: 'INV-2024-001234',
      originalAmount: 118000,
      revisedAmount: 135000,
      revisionReason: 'Incorrect GST calculation - updated tax rate not applied',
      errorDetails: {
        originalGST: 18000,
        revisedGST: 35000,
        taxRateUsed: 15.25,
        correctTaxRate: 18.0,
        productCategory: 'Electronics',
        customerState: 'Maharashtra'
      }
    });
    
    console.log(`Invoice revision failure recorded: ${failureId}`);
  } catch (error) {
    console.error('Failed to record invoice revision:', error);
  }
}

// Example 2: Incentive Service - Record Incentive Reversal
async function handleIncentiveReversal() {
  try {
    // When an incentive payment needs to be reversed
    const failureId = await rcaIntegration.recordIncentiveReversal({
      incentiveId: 'INC-REF-2024-5678',
      programType: 'referral',
      originalAmount: 25000,
      reversalReason: 'Duplicate referral processing - customer already referred by another agent',
      affectedUser: 'agent-12345',
      calculationError: {
        duplicateReferralId: 'REF-2024-001',
        originalProcessingDate: '2024-01-15',
        duplicateProcessingDate: '2024-01-20',
        systemFlag: 'DUPLICATE_CUSTOMER_CHECK_FAILED'
      }
    });
    
    console.log(`Incentive reversal failure recorded: ${failureId}`);
  } catch (error) {
    console.error('Failed to record incentive reversal:', error);
  }
}

// Example 3: Payment Service - Record Payment Failure
async function handlePaymentFailure() {
  try {
    // When a payment processing fails
    const failureId = await rcaIntegration.recordPaymentFailure({
      paymentId: 'PAY-2024-789012',
      amount: 75000,
      paymentMethod: 'UPI',
      errorCode: 'INSUFFICIENT_FUNDS',
      errorMessage: 'Transaction declined due to insufficient funds in customer account',
      customerId: 'CUST-12345'
    });
    
    console.log(`Payment failure recorded: ${failureId}`);
  } catch (error) {
    console.error('Failed to record payment failure:', error);
  }
}

// Example 4: Workflow Service - Record Approval Timeout
async function handleApprovalTimeout() {
  try {
    // When an approval request times out
    const submittedAt = new Date('2024-01-15T09:00:00Z');
    
    const failureId = await rcaIntegration.recordApprovalTimeout({
      requestId: 'REQ-PROC-2024-001',
      requestType: 'procurement',
      submittedAt: submittedAt,
      expectedApprovalTime: 48, // 48 hours
      currentApprover: 'manager-finance-001',
      approvalLevel: 2
    });
    
    console.log(`Approval timeout failure recorded: ${failureId}`);
  } catch (error) {
    console.error('Failed to record approval timeout:', error);
  }
}

// Example 5: Data Entry Service - Record Validation Error
async function handleValidationError() {
  try {
    // When data validation fails
    const failureId = await rcaIntegration.recordValidationError({
      entityType: 'customer',
      entityId: 'CUST-NEW-2024-001',
      validationRules: [
        'email_format',
        'phone_number_format',
        'pan_number_format',
        'gst_number_format',
        'address_mandatory'
      ],
      failedValidations: [
        'email_format',
        'pan_number_format'
      ],
      inputData: {
        email: 'invalid-email-format',
        panNumber: 'INVALID-PAN',
        phoneNumber: '+91-9876543210',
        gstNumber: '27ABCDE1234F1Z5',
        address: '123 Business District, Mumbai'
      }
    });
    
    console.log(`Validation error failure recorded: ${failureId}`);
  } catch (error) {
    console.error('Failed to record validation error:', error);
  }
}

// Example 6: Any Service - Record System Error
async function handleSystemError() {
  try {
    // When a system error occurs
    const failureId = await rcaIntegration.recordSystemError({
      service: 'crm-service',
      operation: 'createCustomer',
      errorType: 'DATABASE_CONNECTION',
      errorMessage: 'Unable to establish database connection after 3 retry attempts',
      stackTrace: `
        at DatabaseConnection.connect (database.ts:45)
        at CustomerService.create (customer.ts:123)
        at CustomerController.createCustomer (controller.ts:67)
      `,
      userId: 'user-12345'
    });
    
    console.log(`System error failure recorded: ${failureId}`);
  } catch (error) {
    console.error('Failed to record system error:', error);
  }
}

// Example 7: Express.js Middleware for Automatic Error Recording
import { Request, Response, NextFunction } from 'express';

export const rcaErrorMiddleware = (error: any, req: Request, res: Response, next: NextFunction) => {
  // Automatically record system errors
  rcaIntegration.recordSystemError({
    service: 'api-gateway',
    operation: req.route?.path || req.path,
    errorType: error.name || 'UNKNOWN_ERROR',
    errorMessage: error.message,
    stackTrace: error.stack,
    userId: req.header('X-User-Id')
  }).catch(rcaError => {
    console.error('Failed to record error in RCA:', rcaError);
  });
  
  next(error);
};

// Example 8: Scheduled Job for Proactive Monitoring
export async function proactiveMonitoring() {
  try {
    // Check for potential issues and record them proactively
    
    // Example: Monitor database connection pool
    const dbPoolSize = await checkDatabasePoolSize();
    if (dbPoolSize > 80) { // 80% of max pool size
      await rcaIntegration.recordSystemError({
        service: 'database-monitor',
        operation: 'pool_monitoring',
        errorType: 'HIGH_CONNECTION_USAGE',
        errorMessage: `Database connection pool at ${dbPoolSize}% capacity`,
        userId: 'system-monitor'
      });
    }
    
    // Example: Monitor API response times
    const avgResponseTime = await checkAverageResponseTime();
    if (avgResponseTime > 5000) { // 5 seconds
      await rcaIntegration.recordSystemError({
        service: 'performance-monitor',
        operation: 'response_time_monitoring',
        errorType: 'PERFORMANCE_DEGRADATION',
        errorMessage: `Average API response time exceeded threshold: ${avgResponseTime}ms`,
        userId: 'system-monitor'
      });
    }
    
    // Example: Monitor queue sizes
    const queueSize = await checkProcessingQueueSize();
    if (queueSize > 1000) {
      await rcaIntegration.recordSystemError({
        service: 'queue-monitor',
        operation: 'queue_monitoring',
        errorType: 'QUEUE_BACKLOG',
        errorMessage: `Processing queue backlog: ${queueSize} items`,
        userId: 'system-monitor'
      });
    }
    
  } catch (error) {
    console.error('Proactive monitoring failed:', error);
  }
}

// Mock functions for demonstration
async function checkDatabasePoolSize(): Promise<number> {
  return Math.random() * 100;
}

async function checkAverageResponseTime(): Promise<number> {
  return Math.random() * 8000;
}

async function checkProcessingQueueSize(): Promise<number> {
  return Math.floor(Math.random() * 2000);
}

// Example 9: Batch Processing Error Handler
export async function processBatchWithRCA<T>(
  items: T[],
  processor: (item: T) => Promise<void>,
  batchName: string
): Promise<void> {
  let successCount = 0;
  let failureCount = 0;
  const errors: Array<{ item: T; error: Error }> = [];
  
  for (const item of items) {
    try {
      await processor(item);
      successCount++;
    } catch (error) {
      failureCount++;
      const err = error as Error;
      errors.push({ item, error: err });
      
      // Record each failure
      await rcaIntegration.recordSystemError({
        service: 'batch-processor',
        operation: batchName,
        errorType: 'BATCH_ITEM_PROCESSING_ERROR',
        errorMessage: `Failed to process item in batch ${batchName}: ${err.message}`,
        stackTrace: err.stack,
        userId: 'batch-system'
      });
    }
  }
  
  // Record overall batch metrics if failure rate is high
  const failureRate = (failureCount / items.length) * 100;
  if (failureRate > 10) { // More than 10% failure rate
    await rcaIntegration.recordSystemError({
      service: 'batch-processor',
      operation: batchName,
      errorType: 'HIGH_BATCH_FAILURE_RATE',
      errorMessage: `Batch ${batchName} had ${failureRate.toFixed(2)}% failure rate (${failureCount}/${items.length})`,
      userId: 'batch-system'
    });
  }
  
  console.log(`Batch ${batchName} completed: ${successCount} success, ${failureCount} failures`);
}

// Usage examples
if (require.main === module) {
  // Run example functions
  Promise.all([
    handleInvoiceRevision(),
    handleIncentiveReversal(),
    handlePaymentFailure(),
    handleApprovalTimeout(),
    handleValidationError(),
    handleSystemError()
  ]).then(() => {
    console.log('All example failures recorded successfully!');
  }).catch(error => {
    console.error('Some examples failed:', error);
  });
}
