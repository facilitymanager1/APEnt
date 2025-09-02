/**
 * BoB Payment Test Flow Service
 * 
 * This service provides comprehensive testing capabilities for the Bank of Baroda
 * payment integration, including sandbox testing, payment simulation, and
 * reconciliation validation.
 */

import { BoBPaymentAdapter, PaymentRequest, PaymentResponse, BankTransaction } from './bob-payment-adapter';
import { DatabaseService } from './database';
import { logger } from '@apent/common';
import { EventEmitter } from 'events';

// ================================
// TEST FLOW TYPES
// ================================

export interface TestPaymentScenario {
  id: string;
  name: string;
  description: string;
  paymentRequest: PaymentRequest;
  expectedOutcome: 'SUCCESS' | 'FAILURE';
  expectedStatus: string;
  testType: 'POSITIVE' | 'NEGATIVE' | 'EDGE_CASE';
  category: 'BASIC' | 'RECONCILIATION' | 'ERROR_HANDLING' | 'PERFORMANCE';
}

export interface TestResult {
  scenarioId: string;
  scenarioName: string;
  status: 'PASSED' | 'FAILED' | 'SKIPPED';
  startTime: string;
  endTime: string;
  duration: number;
  actualResponse?: PaymentResponse;
  expectedResponse: any;
  errorMessage?: string;
  logs: string[];
  metadata: Record<string, any>;
}

export interface TestSuite {
  id: string;
  name: string;
  description: string;
  scenarios: TestPaymentScenario[];
}

export interface TestExecution {
  suiteId: string;
  executionId: string;
  startTime: string;
  endTime?: string;
  status: 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  totalScenarios: number;
  passedScenarios: number;
  failedScenarios: number;
  skippedScenarios: number;
  results: TestResult[];
  summary: TestExecutionSummary;
}

export interface TestExecutionSummary {
  overallStatus: 'PASSED' | 'FAILED';
  successRate: number;
  totalDuration: number;
  averageResponseTime: number;
  errorCategories: Record<string, number>;
  recommendations: string[];
}

// ================================
// BOB PAYMENT TEST FLOW SERVICE
// ================================

export class BoBPaymentTestFlowService extends EventEmitter {
  private bobAdapter: BoBPaymentAdapter;
  private db: DatabaseService;
  private testExecutions: Map<string, TestExecution> = new Map();

  constructor(bobAdapter: BoBPaymentAdapter, db: DatabaseService) {
    super();
    this.bobAdapter = bobAdapter;
    this.db = db;
  }

  /**
   * Initialize the test service
   */
  async initialize(): Promise<void> {
    logger.info('Initializing BoB Payment Test Flow Service');
    
    // Ensure BoB adapter is initialized
    if (!this.bobAdapter.getStatus().isInitialized) {
      await this.bobAdapter.initialize();
    }
    
    // Create test data tables if needed
    await this.createTestTables();
    
    logger.info('BoB Payment Test Flow Service initialized');
  }

  /**
   * Create database tables for test data
   */
  private async createTestTables(): Promise<void> {
    const sql = `
      CREATE TABLE IF NOT EXISTS bob_test_executions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        suite_id VARCHAR(100) NOT NULL,
        execution_id VARCHAR(100) UNIQUE NOT NULL,
        status VARCHAR(20) NOT NULL,
        start_time TIMESTAMP NOT NULL,
        end_time TIMESTAMP,
        total_scenarios INTEGER NOT NULL,
        passed_scenarios INTEGER DEFAULT 0,
        failed_scenarios INTEGER DEFAULT 0,
        skipped_scenarios INTEGER DEFAULT 0,
        results JSONB DEFAULT '[]',
        summary JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS bob_test_payments (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        execution_id VARCHAR(100) NOT NULL,
        scenario_id VARCHAR(100) NOT NULL,
        payment_id VARCHAR(100) NOT NULL,
        transaction_id VARCHAR(100),
        status VARCHAR(30) NOT NULL,
        amount DECIMAL(15, 2) NOT NULL,
        from_account VARCHAR(50) NOT NULL,
        to_account VARCHAR(50) NOT NULL,
        response_data JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_bob_test_executions_suite_id ON bob_test_executions(suite_id);
      CREATE INDEX IF NOT EXISTS idx_bob_test_payments_execution_id ON bob_test_payments(execution_id);
      CREATE INDEX IF NOT EXISTS idx_bob_test_payments_payment_id ON bob_test_payments(payment_id);
    `;
    
    await this.db.query(sql);
  }

  /**
   * Get predefined test suites
   */
  getTestSuites(): TestSuite[] {
    return [
      {
        id: 'BASIC_PAYMENTS',
        name: 'Basic Payment Operations',
        description: 'Test basic payment initiation, status checking, and completion flows',
        scenarios: this.getBasicPaymentScenarios()
      },
      {
        id: 'ERROR_HANDLING',
        name: 'Error Handling Tests',
        description: 'Test various error conditions and recovery scenarios',
        scenarios: this.getErrorHandlingScenarios()
      },
      {
        id: 'RECONCILIATION',
        name: 'Reconciliation Tests',
        description: 'Test payment reconciliation and matching logic',
        scenarios: this.getReconciliationScenarios()
      },
      {
        id: 'PERFORMANCE',
        name: 'Performance Tests',
        description: 'Test payment processing under load and stress conditions',
        scenarios: this.getPerformanceScenarios()
      }
    ];
  }

  /**
   * Execute a test suite
   */
  async executeTestSuite(suiteId: string, options: {
    parallel?: boolean;
    timeout?: number;
    continueOnFailure?: boolean;
  } = {}): Promise<TestExecution> {
    const suite = this.getTestSuites().find(s => s.id === suiteId);
    if (!suite) {
      throw new Error(`Test suite not found: ${suiteId}`);
    }

    const executionId = `${suiteId}_${Date.now()}`;
    const execution: TestExecution = {
      suiteId,
      executionId,
      startTime: new Date().toISOString(),
      status: 'RUNNING',
      totalScenarios: suite.scenarios.length,
      passedScenarios: 0,
      failedScenarios: 0,
      skippedScenarios: 0,
      results: [],
      summary: {
        overallStatus: 'PASSED',
        successRate: 0,
        totalDuration: 0,
        averageResponseTime: 0,
        errorCategories: {},
        recommendations: []
      }
    };

    this.testExecutions.set(executionId, execution);
    this.emit('testSuiteStarted', execution);

    try {
      logger.info('Starting test suite execution', {
        suiteId,
        executionId,
        scenarioCount: suite.scenarios.length,
        parallel: options.parallel
      });

      // Save execution to database
      await this.saveTestExecution(execution);

      // Execute scenarios
      if (options.parallel) {
        await this.executeScenariosBatch(execution, suite.scenarios, options);
      } else {
        await this.executeScenariosSequential(execution, suite.scenarios, options);
      }

      // Finalize execution
      execution.endTime = new Date().toISOString();
      execution.status = 'COMPLETED';
      execution.summary = this.calculateExecutionSummary(execution);

      await this.saveTestExecution(execution);
      this.emit('testSuiteCompleted', execution);

      logger.info('Test suite execution completed', {
        executionId,
        successRate: execution.summary.successRate,
        duration: execution.summary.totalDuration
      });

      return execution;
    } catch (error) {
      execution.status = 'FAILED';
      execution.endTime = new Date().toISOString();
      
      logger.error('Test suite execution failed', {
        executionId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      
      this.emit('testSuiteFailed', { execution, error });
      throw error;
    }
  }

  /**
   * Execute scenarios sequentially
   */
  private async executeScenariosSequential(
    execution: TestExecution,
    scenarios: TestPaymentScenario[],
    options: any
  ): Promise<void> {
    for (const scenario of scenarios) {
      try {
        const result = await this.executeScenario(execution.executionId, scenario, options.timeout);
        execution.results.push(result);
        
        if (result.status === 'PASSED') {
          execution.passedScenarios++;
        } else if (result.status === 'FAILED') {
          execution.failedScenarios++;
          if (!options.continueOnFailure) {
            break;
          }
        } else {
          execution.skippedScenarios++;
        }

        this.emit('scenarioCompleted', { execution, result });
      } catch (error) {
        logger.error('Scenario execution error', {
          scenarioId: scenario.id,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        
        if (!options.continueOnFailure) {
          throw error;
        }
      }
    }
  }

  /**
   * Execute scenarios in parallel batches
   */
  private async executeScenariosBatch(
    execution: TestExecution,
    scenarios: TestPaymentScenario[],
    options: any
  ): Promise<void> {
    const batchSize = 5; // Limit concurrent executions
    const batches = [];
    
    for (let i = 0; i < scenarios.length; i += batchSize) {
      batches.push(scenarios.slice(i, i + batchSize));
    }

    for (const batch of batches) {
      const promises = batch.map(scenario => 
        this.executeScenario(execution.executionId, scenario, options.timeout)
          .catch(error => ({
            scenarioId: scenario.id,
            scenarioName: scenario.name,
            status: 'FAILED' as const,
            startTime: new Date().toISOString(),
            endTime: new Date().toISOString(),
            duration: 0,
            expectedResponse: {},
            errorMessage: error instanceof Error ? error.message : 'Unknown error',
            logs: [],
            metadata: {}
          }))
      );

      const batchResults = await Promise.all(promises);
      execution.results.push(...batchResults);
      
      // Update counters
      batchResults.forEach(result => {
        if (result.status === 'PASSED') {
          execution.passedScenarios++;
        } else if (result.status === 'FAILED') {
          execution.failedScenarios++;
        } else {
          execution.skippedScenarios++;
        }
      });
    }
  }

  /**
   * Execute a single test scenario
   */
  private async executeScenario(
    executionId: string,
    scenario: TestPaymentScenario,
    timeout = 30000
  ): Promise<TestResult> {
    const startTime = new Date();
    const logs: string[] = [];
    
    logger.info('Executing test scenario', {
      executionId,
      scenarioId: scenario.id,
      scenarioName: scenario.name
    });

    try {
      logs.push(`Starting scenario: ${scenario.name}`);
      
      // Execute the payment request
      const response = await Promise.race([
        this.bobAdapter.initiatePayment(scenario.paymentRequest),
        new Promise<never>((_, reject) => 
          setTimeout(() => reject(new Error('Scenario timeout')), timeout)
        )
      ]);

      logs.push(`Payment initiated: ${response.transactionId}`);
      
      // Save test payment record
      await this.saveTestPayment(executionId, scenario, response);

      // Wait for payment completion (for applicable scenarios)
      if (scenario.expectedOutcome === 'SUCCESS' && scenario.testType === 'POSITIVE') {
        await this.waitForPaymentCompletion(response.transactionId, logs);
      }

      // Validate response
      const validationResult = this.validateScenarioResponse(scenario, response);
      logs.push(`Validation result: ${validationResult.valid ? 'PASSED' : 'FAILED'}`);

      const endTime = new Date();
      const result: TestResult = {
        scenarioId: scenario.id,
        scenarioName: scenario.name,
        status: validationResult.valid ? 'PASSED' : 'FAILED',
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        duration: endTime.getTime() - startTime.getTime(),
        actualResponse: response,
        expectedResponse: {
          expectedOutcome: scenario.expectedOutcome,
          expectedStatus: scenario.expectedStatus
        },
        errorMessage: validationResult.error,
        logs,
        metadata: {
          testType: scenario.testType,
          category: scenario.category,
          paymentAmount: scenario.paymentRequest.amount
        }
      };

      return result;
    } catch (error) {
      const endTime = new Date();
      logs.push(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      
      return {
        scenarioId: scenario.id,
        scenarioName: scenario.name,
        status: 'FAILED',
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        duration: endTime.getTime() - startTime.getTime(),
        expectedResponse: {
          expectedOutcome: scenario.expectedOutcome,
          expectedStatus: scenario.expectedStatus
        },
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
        logs,
        metadata: {
          testType: scenario.testType,
          category: scenario.category,
          paymentAmount: scenario.paymentRequest.amount
        }
      };
    }
  }

  /**
   * Wait for payment completion
   */
  private async waitForPaymentCompletion(
    transactionId: string,
    logs: string[],
    maxWaitTime = 60000
  ): Promise<void> {
    const startWait = Date.now();
    
    while (Date.now() - startWait < maxWaitTime) {
      try {
        const status = await this.bobAdapter.getPaymentStatus(transactionId);
        if (status) {
          logs.push(`Payment status: ${status.status}`);
          
          if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(status.status)) {
            return;
          }
        }
        
        await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
      } catch (error) {
        logs.push(`Status check error: ${error instanceof Error ? error.message : 'Unknown error'}`);
        break;
      }
    }
    
    logs.push('Payment completion wait timeout');
  }

  /**
   * Validate scenario response
   */
  private validateScenarioResponse(
    scenario: TestPaymentScenario,
    response: PaymentResponse
  ): { valid: boolean; error?: string } {
    // Basic validation
    if (!response.transactionId) {
      return { valid: false, error: 'Missing transaction ID' };
    }

    // Expected outcome validation
    if (scenario.expectedOutcome === 'SUCCESS' && response.status === 'FAILED') {
      return { valid: false, error: 'Expected success but got failure' };
    }

    if (scenario.expectedOutcome === 'FAILURE' && response.status === 'COMPLETED') {
      return { valid: false, error: 'Expected failure but got success' };
    }

    // Status validation (if specified)
    if (scenario.expectedStatus && response.status !== scenario.expectedStatus) {
      return { 
        valid: false, 
        error: `Expected status ${scenario.expectedStatus} but got ${response.status}` 
      };
    }

    return { valid: true };
  }

  /**
   * Save test execution to database
   */
  private async saveTestExecution(execution: TestExecution): Promise<void> {
    const sql = `
      INSERT INTO bob_test_executions (
        suite_id, execution_id, status, start_time, end_time,
        total_scenarios, passed_scenarios, failed_scenarios, skipped_scenarios,
        results, summary
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (execution_id) DO UPDATE SET
        status = EXCLUDED.status,
        end_time = EXCLUDED.end_time,
        passed_scenarios = EXCLUDED.passed_scenarios,
        failed_scenarios = EXCLUDED.failed_scenarios,
        skipped_scenarios = EXCLUDED.skipped_scenarios,
        results = EXCLUDED.results,
        summary = EXCLUDED.summary
    `;

    await this.db.query(sql, [
      execution.suiteId,
      execution.executionId,
      execution.status,
      execution.startTime,
      execution.endTime,
      execution.totalScenarios,
      execution.passedScenarios,
      execution.failedScenarios,
      execution.skippedScenarios,
      JSON.stringify(execution.results),
      JSON.stringify(execution.summary)
    ]);
  }

  /**
   * Save test payment record
   */
  private async saveTestPayment(
    executionId: string,
    scenario: TestPaymentScenario,
    response: PaymentResponse
  ): Promise<void> {
    const sql = `
      INSERT INTO bob_test_payments (
        execution_id, scenario_id, payment_id, transaction_id, status,
        amount, from_account, to_account, response_data
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `;

    await this.db.query(sql, [
      executionId,
      scenario.id,
      scenario.paymentRequest.id,
      response.transactionId,
      response.status,
      scenario.paymentRequest.amount,
      scenario.paymentRequest.fromAccount,
      scenario.paymentRequest.toAccount,
      JSON.stringify(response)
    ]);
  }

  /**
   * Calculate execution summary
   */
  private calculateExecutionSummary(execution: TestExecution): TestExecutionSummary {
    const totalDuration = execution.results.reduce((sum, result) => sum + result.duration, 0);
    const successRate = execution.totalScenarios > 0 
      ? (execution.passedScenarios / execution.totalScenarios) * 100 
      : 0;
    
    const averageResponseTime = execution.results.length > 0
      ? totalDuration / execution.results.length
      : 0;

    const errorCategories: Record<string, number> = {};
    execution.results
      .filter(r => r.status === 'FAILED')
      .forEach(r => {
        const category = r.metadata.category as string;
        errorCategories[category] = (errorCategories[category] || 0) + 1;
      });

    const recommendations: string[] = [];
    if (successRate < 100) {
      recommendations.push(`${execution.failedScenarios} scenarios failed - review error messages`);
    }
    if (averageResponseTime > 5000) {
      recommendations.push('High response times detected - check network/service performance');
    }
    if (errorCategories['ERROR_HANDLING'] > 0) {
      recommendations.push('Error handling scenarios failed - review error responses');
    }

    return {
      overallStatus: successRate === 100 ? 'PASSED' : 'FAILED',
      successRate,
      totalDuration,
      averageResponseTime,
      errorCategories,
      recommendations
    };
  }

  /**
   * Get basic payment test scenarios
   */
  private getBasicPaymentScenarios(): TestPaymentScenario[] {
    return [
      {
        id: 'BASIC_SUCCESS_PAYMENT',
        name: 'Basic Successful Payment',
        description: 'Test a standard payment that should complete successfully',
        paymentRequest: {
          id: `TEST_PAY_${Date.now()}_1`,
          fromAccount: '1234567890',
          toAccount: '9876543210',
          toIFSC: 'BARB0TESTXX',
          amount: 1000.00,
          currency: 'INR',
          purpose: 'Testing',
          beneficiaryName: 'Test Beneficiary',
          remarks: 'Basic test payment',
          priority: 'NORMAL'
        },
        expectedOutcome: 'SUCCESS',
        expectedStatus: 'COMPLETED',
        testType: 'POSITIVE',
        category: 'BASIC'
      },
      {
        id: 'SMALL_AMOUNT_PAYMENT',
        name: 'Small Amount Payment',
        description: 'Test payment with minimum amount',
        paymentRequest: {
          id: `TEST_PAY_${Date.now()}_2`,
          fromAccount: '1234567890',
          toAccount: '9876543210',
          toIFSC: 'BARB0TESTXX',
          amount: 1.00,
          currency: 'INR',
          purpose: 'Testing',
          beneficiaryName: 'Test Beneficiary',
          remarks: 'Minimum amount test',
          priority: 'NORMAL'
        },
        expectedOutcome: 'SUCCESS',
        expectedStatus: 'COMPLETED',
        testType: 'EDGE_CASE',
        category: 'BASIC'
      },
      {
        id: 'LARGE_AMOUNT_PAYMENT',
        name: 'Large Amount Payment',
        description: 'Test payment with large amount',
        paymentRequest: {
          id: `TEST_PAY_${Date.now()}_3`,
          fromAccount: '1234567890',
          toAccount: '9876543210',
          toIFSC: 'BARB0TESTXX',
          amount: 500000.00,
          currency: 'INR',
          purpose: 'Testing',
          beneficiaryName: 'Test Beneficiary',
          remarks: 'Large amount test',
          priority: 'HIGH'
        },
        expectedOutcome: 'SUCCESS',
        expectedStatus: 'PENDING_APPROVAL',
        testType: 'EDGE_CASE',
        category: 'BASIC'
      }
    ];
  }

  /**
   * Get error handling test scenarios
   */
  private getErrorHandlingScenarios(): TestPaymentScenario[] {
    return [
      {
        id: 'INVALID_ACCOUNT_PAYMENT',
        name: 'Invalid Account Payment',
        description: 'Test payment to invalid account number',
        paymentRequest: {
          id: `TEST_PAY_${Date.now()}_E1`,
          fromAccount: '1234567890',
          toAccount: '0000000000',
          toIFSC: 'BARB0TESTXX',
          amount: 1000.00,
          currency: 'INR',
          purpose: 'Testing',
          beneficiaryName: 'Invalid Account Test',
          remarks: 'Invalid account test',
          priority: 'NORMAL'
        },
        expectedOutcome: 'FAILURE',
        expectedStatus: 'FAILED',
        testType: 'NEGATIVE',
        category: 'ERROR_HANDLING'
      },
      {
        id: 'INSUFFICIENT_BALANCE',
        name: 'Insufficient Balance Payment',
        description: 'Test payment with insufficient balance',
        paymentRequest: {
          id: `TEST_PAY_${Date.now()}_E2`,
          fromAccount: '1234567890',
          toAccount: '9876543210',
          toIFSC: 'BARB0TESTXX',
          amount: 999999999.00,
          currency: 'INR',
          purpose: 'Testing',
          beneficiaryName: 'Insufficient Balance Test',
          remarks: 'Insufficient balance test',
          priority: 'NORMAL'
        },
        expectedOutcome: 'FAILURE',
        expectedStatus: 'FAILED',
        testType: 'NEGATIVE',
        category: 'ERROR_HANDLING'
      }
    ];
  }

  /**
   * Get reconciliation test scenarios
   */
  private getReconciliationScenarios(): TestPaymentScenario[] {
    return [
      {
        id: 'RECONCILIATION_TEST',
        name: 'Reconciliation Test Payment',
        description: 'Test payment for reconciliation matching',
        paymentRequest: {
          id: `TEST_RECON_${Date.now()}`,
          fromAccount: '1234567890',
          toAccount: '9876543210',
          toIFSC: 'BARB0TESTXX',
          amount: 12345.67,
          currency: 'INR',
          purpose: 'Testing',
          beneficiaryName: 'Reconciliation Test',
          remarks: 'Reconciliation test payment',
          priority: 'NORMAL'
        },
        expectedOutcome: 'SUCCESS',
        expectedStatus: 'COMPLETED',
        testType: 'POSITIVE',
        category: 'RECONCILIATION'
      }
    ];
  }

  /**
   * Get performance test scenarios
   */
  private getPerformanceScenarios(): TestPaymentScenario[] {
    return [
      {
        id: 'PERFORMANCE_BULK_PAYMENT',
        name: 'Performance Bulk Payment',
        description: 'Test payment processing performance',
        paymentRequest: {
          id: `TEST_PERF_${Date.now()}`,
          fromAccount: '1234567890',
          toAccount: '9876543210',
          toIFSC: 'BARB0TESTXX',
          amount: 5000.00,
          currency: 'INR',
          purpose: 'Testing',
          beneficiaryName: 'Performance Test',
          remarks: 'Performance test payment',
          priority: 'NORMAL'
        },
        expectedOutcome: 'SUCCESS',
        expectedStatus: 'COMPLETED',
        testType: 'POSITIVE',
        category: 'PERFORMANCE'
      }
    ];
  }

  /**
   * Get test execution by ID
   */
  async getTestExecution(executionId: string): Promise<TestExecution | null> {
    const cached = this.testExecutions.get(executionId);
    if (cached) {
      return cached;
    }

    const sql = `
      SELECT * FROM bob_test_executions WHERE execution_id = $1
    `;
    
    const result = await this.db.query(sql, [executionId]);
    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      suiteId: row.suite_id,
      executionId: row.execution_id,
      startTime: row.start_time,
      endTime: row.end_time,
      status: row.status,
      totalScenarios: row.total_scenarios,
      passedScenarios: row.passed_scenarios,
      failedScenarios: row.failed_scenarios,
      skippedScenarios: row.skipped_scenarios,
      results: JSON.parse(row.results || '[]'),
      summary: JSON.parse(row.summary || '{}')
    };
  }

  /**
   * Get recent test executions
   */
  async getRecentTestExecutions(limit = 10): Promise<TestExecution[]> {
    const sql = `
      SELECT * FROM bob_test_executions 
      ORDER BY start_time DESC 
      LIMIT $1
    `;
    
    const result = await this.db.query(sql, [limit]);
    return result.rows.map(row => ({
      suiteId: row.suite_id,
      executionId: row.execution_id,
      startTime: row.start_time,
      endTime: row.end_time,
      status: row.status,
      totalScenarios: row.total_scenarios,
      passedScenarios: row.passed_scenarios,
      failedScenarios: row.failed_scenarios,
      skippedScenarios: row.skipped_scenarios,
      results: JSON.parse(row.results || '[]'),
      summary: JSON.parse(row.summary || '{}')
    }));
  }
}

export default BoBPaymentTestFlowService;
