#!/usr/bin/env node

/**
 * Tally Sync Agent - Test Script
 * 
 * This script demonstrates the key functionality of the Enhanced Tally Sync Agent
 * by testing sales invoice import and ledger reconciliation features.
 */

const axios = require('axios');
const chalk = require('chalk');

// Configuration
const TALLY_API_BASE = process.env.TALLY_API_URL || 'http://localhost:3004';
const TEST_TIMEOUT = 30000;

// Test data
const sampleInvoices = [
  {
    invoiceNumber: 'TEST-2024-001',
    date: '2024-01-15',
    partyName: 'Test Customer A',
    partyAddress: '123 Test Street, Test City 400001',
    items: [
      {
        name: 'Test Product A',
        quantity: 10,
        rate: 100.00,
        amount: 1000.00,
        taxRate: 18
      }
    ],
    totalAmount: 1180.00,
    taxAmount: 180.00,
    narration: 'Test invoice for demonstration'
  },
  {
    invoiceNumber: 'TEST-2024-002',
    date: '2024-01-16',
    partyName: 'Test Customer B',
    partyAddress: '456 Demo Road, Demo City 110001',
    items: [
      {
        name: 'Test Service',
        quantity: 5,
        rate: 500.00,
        amount: 2500.00,
        taxRate: 18
      },
      {
        name: 'Test Product B',
        quantity: 2,
        rate: 750.00,
        amount: 1500.00,
        taxRate: 18
      }
    ],
    totalAmount: 4720.00,
    taxAmount: 720.00,
    narration: 'Test invoice with multiple items'
  }
];

// Utility functions
const log = {
  info: (msg) => console.log(chalk.blue('ℹ'), msg),
  success: (msg) => console.log(chalk.green('✓'), msg),
  warning: (msg) => console.log(chalk.yellow('⚠'), msg),
  error: (msg) => console.log(chalk.red('✗'), msg),
  header: (msg) => console.log(chalk.bold.cyan('\n' + '='.repeat(60) + '\n' + msg + '\n' + '='.repeat(60)))
};

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Test connection to Tally Sync API
 */
async function testConnection() {
  log.header('Testing API Connection');
  
  try {
    const response = await axios.get(`${TALLY_API_BASE}/api/health`, {
      timeout: TEST_TIMEOUT
    });
    
    if (response.data.status === 'UP') {
      log.success('API is running and accessible');
      return true;
    } else {
      log.warning('API responded but status is not UP');
      return false;
    }
  } catch (error) {
    log.error(`API connection failed: ${error.message}`);
    log.info('Make sure the Tally Sync service is running with:');
    log.info('  TALLY_RUN_MODE=enhanced npm start');
    return false;
  }
}

/**
 * Test Tally connection
 */
async function testTallyConnection() {
  log.header('Testing Tally Connection');
  
  try {
    const response = await axios.get(`${TALLY_API_BASE}/api/system/test-connection`, {
      timeout: TEST_TIMEOUT
    });
    
    if (response.data.success) {
      log.success('Successfully connected to Tally');
      log.info(`Company: ${response.data.connection.company}`);
      log.info(`XML Gateway: ${response.data.connection.xmlGateway}`);
      log.info(`ODBC Connection: ${response.data.connection.odbcConnection}`);
      return true;
    } else {
      log.error('Failed to connect to Tally');
      return false;
    }
  } catch (error) {
    log.error(`Tally connection test failed: ${error.message}`);
    log.info('Make sure Tally ERP is running with XML/ODBC enabled');
    return false;
  }
}

/**
 * Test single invoice import
 */
async function testSingleInvoiceImport() {
  log.header('Testing Single Invoice Import');
  
  const invoice = sampleInvoices[0];
  log.info(`Importing invoice: ${invoice.invoiceNumber}`);
  
  try {
    const response = await axios.post(
      `${TALLY_API_BASE}/api/invoices/import`,
      invoice,
      {
        timeout: TEST_TIMEOUT,
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    
    if (response.data.success) {
      log.success(`Invoice imported successfully`);
      log.info(`Voucher Number: ${response.data.voucherNumber}`);
      log.info(`Tally ID: ${response.data.tallyId}`);
      log.info(`Status: ${response.data.status}`);
      return response.data;
    } else {
      log.error('Invoice import failed');
      return null;
    }
  } catch (error) {
    if (error.response && error.response.data) {
      log.error(`Import failed: ${error.response.data.error?.message || error.message}`);
      if (error.response.data.error?.details) {
        error.response.data.error.details.forEach(detail => {
          log.warning(`  - ${detail}`);
        });
      }
    } else {
      log.error(`Import failed: ${error.message}`);
    }
    return null;
  }
}

/**
 * Test bulk invoice import
 */
async function testBulkInvoiceImport() {
  log.header('Testing Bulk Invoice Import');
  
  log.info(`Importing ${sampleInvoices.length} invoices in bulk`);
  
  try {
    const response = await axios.post(
      `${TALLY_API_BASE}/api/invoices/bulk-import`,
      {
        invoices: sampleInvoices,
        options: {
          batchSize: 10,
          validateFirst: true,
          stopOnError: false
        }
      },
      {
        timeout: TEST_TIMEOUT,
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    
    if (response.data.success) {
      log.success('Bulk import initiated');
      log.info(`Batch ID: ${response.data.batchId}`);
      log.info(`Total Invoices: ${response.data.totalInvoices}`);
      log.info(`Status: ${response.data.status}`);
      
      // Monitor progress
      const batchId = response.data.batchId;
      return await monitorBulkImportProgress(batchId);
    } else {
      log.error('Bulk import failed to start');
      return null;
    }
  } catch (error) {
    if (error.response && error.response.data) {
      log.error(`Bulk import failed: ${error.response.data.error?.message || error.message}`);
    } else {
      log.error(`Bulk import failed: ${error.message}`);
    }
    return null;
  }
}

/**
 * Monitor bulk import progress
 */
async function monitorBulkImportProgress(batchId) {
  log.info('Monitoring bulk import progress...');
  
  let attempts = 0;
  const maxAttempts = 30;
  
  while (attempts < maxAttempts) {
    try {
      const response = await axios.get(`${TALLY_API_BASE}/api/invoices/bulk-status/${batchId}`);
      const status = response.data;
      
      log.info(`Progress: ${status.progress.processed}/${status.progress.total} (${status.status})`);
      
      if (status.status === 'COMPLETED') {
        log.success('Bulk import completed successfully');
        log.info(`Successful: ${status.progress.successful}`);
        log.info(`Failed: ${status.progress.failed}`);
        
        if (status.results) {
          status.results.forEach(result => {
            if (result.status === 'SUCCESS') {
              log.success(`  ✓ ${result.invoiceNumber} -> ${result.tallyId}`);
            } else {
              log.error(`  ✗ ${result.invoiceNumber} -> ${result.error}`);
            }
          });
        }
        return status;
      } else if (status.status === 'FAILED') {
        log.error('Bulk import failed');
        return status;
      }
      
      // Wait before checking again
      await sleep(2000);
      attempts++;
      
    } catch (error) {
      log.error(`Progress check failed: ${error.message}`);
      attempts++;
      await sleep(2000);
    }
  }
  
  log.warning('Progress monitoring timed out');
  return null;
}

/**
 * Test ledger reconciliation
 */
async function testLedgerReconciliation() {
  log.header('Testing Ledger Reconciliation');
  
  const reconciliationRequest = {
    ledgerName: 'Sales Account',
    expectedBalance: 5000.00, // Expected from our test invoices
    fromDate: '2024-01-01',
    toDate: '2024-01-31',
    tolerance: 1.00,
    includeTransactions: true,
    analyzeDiscrepancies: true
  };
  
  log.info(`Reconciling ledger: ${reconciliationRequest.ledgerName}`);
  log.info(`Expected balance: ₹${reconciliationRequest.expectedBalance}`);
  
  try {
    const response = await axios.post(
      `${TALLY_API_BASE}/api/reconciliation/ledger`,
      reconciliationRequest,
      {
        timeout: TEST_TIMEOUT,
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    
    const result = response.data;
    
    if (result.success) {
      log.success('Reconciliation completed');
      log.info(`Reconciliation ID: ${result.reconciliationId}`);
      log.info(`Status: ${result.status}`);
      log.info(`Expected Balance: ₹${result.balances.expected}`);
      log.info(`Actual Balance: ₹${result.balances.actual}`);
      log.info(`Difference: ₹${result.balances.difference}`);
      log.info(`Within Tolerance: ${result.withinTolerance ? 'Yes' : 'No'}`);
      
      if (result.analysis) {
        log.info(`Transaction Count: ${result.analysis.transactionCount}`);
        log.info(`Average Transaction: ₹${result.analysis.averageTransaction}`);
      }
      
      if (result.discrepancies && result.discrepancies.length > 0) {
        log.warning('Discrepancies found:');
        result.discrepancies.forEach(discrepancy => {
          log.warning(`  - ${discrepancy.type}: ${discrepancy.description}`);
        });
      }
      
      if (result.recommendations && result.recommendations.length > 0) {
        log.info('Recommendations:');
        result.recommendations.forEach(recommendation => {
          log.info(`  - ${recommendation}`);
        });
      }
      
      return result;
    } else {
      log.error('Reconciliation failed');
      return null;
    }
  } catch (error) {
    if (error.response && error.response.data) {
      log.error(`Reconciliation failed: ${error.response.data.error?.message || error.message}`);
    } else {
      log.error(`Reconciliation failed: ${error.message}`);
    }
    return null;
  }
}

/**
 * Test system status
 */
async function testSystemStatus() {
  log.header('Testing System Status');
  
  try {
    const response = await axios.get(`${TALLY_API_BASE}/api/system/status`);
    const status = response.data;
    
    log.success('System status retrieved');
    log.info(`Status: ${status.status}`);
    log.info(`Uptime: ${status.uptime}`);
    
    if (status.connections) {
      log.info('Connections:');
      Object.entries(status.connections).forEach(([name, conn]) => {
        log.info(`  ${name}: ${conn.status} (${conn.responseTime}ms)`);
      });
    }
    
    if (status.statistics) {
      log.info('Statistics:');
      log.info(`  Total Invoices Imported: ${status.statistics.totalInvoicesImported}`);
      log.info(`  Successful Imports: ${status.statistics.successfulImports}`);
      log.info(`  Failed Imports: ${status.statistics.failedImports}`);
      log.info(`  Average Import Time: ${status.statistics.averageImportTime}ms`);
    }
    
    return status;
  } catch (error) {
    log.error(`Status check failed: ${error.message}`);
    return null;
  }
}

/**
 * Main test function
 */
async function runTests() {
  console.log(chalk.bold.blue('🚀 Tally Sync Agent - Test Suite\n'));
  
  let testResults = {
    connection: false,
    tallyConnection: false,
    singleImport: false,
    bulkImport: false,
    reconciliation: false,
    systemStatus: false
  };
  
  try {
    // Test 1: API Connection
    testResults.connection = await testConnection();
    if (!testResults.connection) {
      log.error('Cannot proceed without API connection');
      process.exit(1);
    }
    
    // Test 2: Tally Connection
    testResults.tallyConnection = await testTallyConnection();
    if (!testResults.tallyConnection) {
      log.warning('Tally connection failed - some tests will be skipped');
    }
    
    // Test 3: System Status
    testResults.systemStatus = await testSystemStatus() !== null;
    
    // If Tally is connected, run import and reconciliation tests
    if (testResults.tallyConnection) {
      // Test 4: Single Invoice Import
      const singleImportResult = await testSingleInvoiceImport();
      testResults.singleImport = singleImportResult !== null;
      
      // Test 5: Bulk Invoice Import
      const bulkImportResult = await testBulkInvoiceImport();
      testResults.bulkImport = bulkImportResult !== null;
      
      // Test 6: Ledger Reconciliation
      const reconciliationResult = await testLedgerReconciliation();
      testResults.reconciliation = reconciliationResult !== null;
    }
    
  } catch (error) {
    log.error(`Test suite failed: ${error.message}`);
  }
  
  // Summary
  log.header('Test Results Summary');
  
  const tests = [
    { name: 'API Connection', passed: testResults.connection },
    { name: 'Tally Connection', passed: testResults.tallyConnection },
    { name: 'System Status', passed: testResults.systemStatus },
    { name: 'Single Import', passed: testResults.singleImport },
    { name: 'Bulk Import', passed: testResults.bulkImport },
    { name: 'Reconciliation', passed: testResults.reconciliation }
  ];
  
  const totalTests = tests.length;
  const passedTests = tests.filter(t => t.passed).length;
  
  tests.forEach(test => {
    if (test.passed) {
      log.success(`${test.name}: PASSED`);
    } else {
      log.error(`${test.name}: FAILED`);
    }
  });
  
  console.log('');
  if (passedTests === totalTests) {
    log.success(`All tests passed! (${passedTests}/${totalTests})`);
  } else {
    log.warning(`Tests passed: ${passedTests}/${totalTests}`);
  }
  
  if (!testResults.tallyConnection) {
    log.info('\nTo run all tests, ensure:');
    log.info('1. Tally ERP is running');
    log.info('2. XML Gateway is enabled in Tally');
    log.info('3. Company is loaded in Tally');
    log.info('4. ODBC server is running');
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  runTests().catch(error => {
    log.error(`Test suite crashed: ${error.message}`);
    process.exit(1);
  });
}

module.exports = {
  runTests,
  testConnection,
  testTallyConnection,
  testSingleInvoiceImport,
  testBulkInvoiceImport,
  testLedgerReconciliation,
  testSystemStatus
};
