# Tally Sync Agent - Usage Guide

This guide demonstrates how to use the Enhanced Tally Sync Agent for importing sales invoices and performing ledger reconciliation.

## Quick Start

### 1. Start the Enhanced Service

```bash
# Set environment for enhanced mode
export TALLY_RUN_MODE=enhanced

# Start the service
npm start
```

Expected output:
```
[INFO] Tally Sync Service starting... {"runMode": "enhanced"}
[INFO] Starting Enhanced Tally Sync API Server...
[INFO] Enhanced Tally Sync API Server started successfully {
  "mode": "ENHANCED",
  "apiUrl": "http://localhost:3004",
  "features": [
    "Sales Invoice Import (JSON/XML)",
    "Bulk Import Operations",
    "Ledger Balance Reconciliation", 
    "Real-time Sync Monitoring",
    "Advanced Error Handling"
  ]
}
```

### 2. Test Connection

```bash
curl http://localhost:3004/api/system/test-connection
```

Expected response:
```json
{
  "success": true,
  "connection": {
    "xmlGateway": "Connected",
    "odbcConnection": "Connected", 
    "company": "MyCompany",
    "tallyVersion": "9.0.0.1"
  }
}
```

## Sales Invoice Import Examples

### Example 1: Simple Invoice Import

```bash
curl -X POST http://localhost:3004/api/invoices/import \
  -H "Content-Type: application/json" \
  -d '{
    "invoiceNumber": "SI-2024-001",
    "date": "2024-01-15",
    "partyName": "ABC Corporation",
    "partyAddress": "123 Business Street, Mumbai 400001",
    "items": [
      {
        "name": "Product A",
        "quantity": 10,
        "rate": 500.00,
        "amount": 5000.00,
        "taxRate": 18
      }
    ],
    "totalAmount": 5900.00,
    "taxAmount": 900.00,
    "narration": "Sale of products to ABC Corporation"
  }'
```

**Success Response:**
```json
{
  "success": true,
  "voucherNumber": "SI-2024-001",
  "tallyId": "abc123def456",
  "status": "IMPORTED",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

### Example 2: Multi-Item Invoice with Services

```bash
curl -X POST http://localhost:3004/api/invoices/import \
  -H "Content-Type: application/json" \
  -d '{
    "invoiceNumber": "SI-2024-002", 
    "date": "2024-01-16",
    "partyName": "XYZ Services Ltd",
    "partyAddress": "456 Service Road, Delhi 110001",
    "items": [
      {
        "name": "Consulting Hours",
        "quantity": 40,
        "rate": 2000.00,
        "amount": 80000.00,
        "taxRate": 18
      },
      {
        "name": "Software License",
        "quantity": 1,
        "rate": 25000.00,
        "amount": 25000.00,
        "taxRate": 18
      },
      {
        "name": "Setup Fee",
        "quantity": 1,
        "rate": 5000.00,
        "amount": 5000.00,
        "taxRate": 18
      }
    ],
    "totalAmount": 129800.00,
    "taxAmount": 19800.00,
    "narration": "Professional services and software license"
  }'
```

### Example 3: Bulk Invoice Import

```bash
curl -X POST http://localhost:3004/api/invoices/bulk-import \
  -H "Content-Type: application/json" \
  -d '{
    "invoices": [
      {
        "invoiceNumber": "SI-2024-010",
        "date": "2024-01-20",
        "partyName": "Customer One",
        "items": [{"name": "Product X", "quantity": 5, "rate": 100, "amount": 500}],
        "totalAmount": 590.00,
        "taxAmount": 90.00
      },
      {
        "invoiceNumber": "SI-2024-011", 
        "date": "2024-01-20",
        "partyName": "Customer Two",
        "items": [{"name": "Product Y", "quantity": 3, "rate": 200, "amount": 600}],
        "totalAmount": 708.00,
        "taxAmount": 108.00
      }
    ],
    "options": {
      "batchSize": 10,
      "validateFirst": true,
      "stopOnError": false
    }
  }'
```

**Bulk Import Response:**
```json
{
  "success": true,
  "batchId": "batch_abc123",
  "totalInvoices": 2,
  "status": "PROCESSING",
  "estimatedTime": "30 seconds"
}
```

**Check Bulk Import Status:**
```bash
curl http://localhost:3004/api/invoices/bulk-status/batch_abc123
```

**Status Response:**
```json
{
  "batchId": "batch_abc123",
  "status": "COMPLETED",
  "progress": {
    "total": 2,
    "processed": 2,
    "successful": 2,
    "failed": 0
  },
  "results": [
    {
      "invoiceNumber": "SI-2024-010",
      "status": "SUCCESS",
      "tallyId": "xyz789"
    },
    {
      "invoiceNumber": "SI-2024-011", 
      "status": "SUCCESS",
      "tallyId": "xyz790"
    }
  ]
}
```

## Ledger Reconciliation Examples

### Example 1: Simple Ledger Reconciliation

```bash
curl -X POST http://localhost:3004/api/reconciliation/ledger \
  -H "Content-Type: application/json" \
  -d '{
    "ledgerName": "Sales Account",
    "expectedBalance": 125000.00,
    "fromDate": "2024-01-01",
    "toDate": "2024-01-31",
    "tolerance": 0.01
  }'
```

**Reconciliation Response:**
```json
{
  "success": true,
  "reconciliationId": "rec_20240115_001",
  "ledgerName": "Sales Account",
  "period": {
    "fromDate": "2024-01-01",
    "toDate": "2024-01-31"
  },
  "balances": {
    "expected": 125000.00,
    "actual": 124999.50,
    "difference": -0.50
  },
  "status": "MATCHED",
  "withinTolerance": true,
  "analysis": {
    "transactionCount": 45,
    "averageTransaction": 2777.78,
    "largestTransaction": 25000.00,
    "smallestTransaction": 100.00
  }
}
```

### Example 2: Detailed Reconciliation with Transaction Analysis

```bash
curl -X POST http://localhost:3004/api/reconciliation/ledger \
  -H "Content-Type: application/json" \
  -d '{
    "ledgerName": "Cash Account",
    "expectedBalance": 50000.00,
    "fromDate": "2024-01-01", 
    "toDate": "2024-01-31",
    "tolerance": 1.00,
    "includeTransactions": true,
    "analyzeDiscrepancies": true
  }'
```

**Detailed Response:**
```json
{
  "success": true,
  "reconciliationId": "rec_20240115_002",
  "ledgerName": "Cash Account",
  "status": "DISCREPANCY_FOUND",
  "balances": {
    "expected": 50000.00,
    "actual": 49850.00,
    "difference": -150.00
  },
  "withinTolerance": false,
  "discrepancies": [
    {
      "type": "MISSING_TRANSACTION",
      "description": "Payment voucher PY-2024-005 not found in Tally",
      "amount": 100.00,
      "date": "2024-01-15"
    },
    {
      "type": "AMOUNT_MISMATCH", 
      "description": "Receipt voucher RY-2024-012 amount differs",
      "expectedAmount": 2500.00,
      "actualAmount": 2450.00,
      "difference": -50.00,
      "voucherId": "tally_voucher_789"
    }
  ],
  "recommendations": [
    "Check if payment PY-2024-005 was recorded in Tally",
    "Verify amount for receipt RY-2024-012",
    "Consider running data validation report"
  ]
}
```

### Example 3: Multi-Ledger Reconciliation

```bash
curl -X POST http://localhost:3004/api/reconciliation/multi-ledger \
  -H "Content-Type: application/json" \
  -d '{
    "reconciliations": [
      {
        "ledgerName": "Sales Account",
        "expectedBalance": 150000.00
      },
      {
        "ledgerName": "Cash Account", 
        "expectedBalance": 75000.00
      },
      {
        "ledgerName": "Bank Account",
        "expectedBalance": 200000.00
      }
    ],
    "fromDate": "2024-01-01",
    "toDate": "2024-01-31",
    "tolerance": 0.01
  }'
```

## XML Format Import

For systems that generate Tally XML format, you can import directly:

```bash
curl -X POST http://localhost:3004/api/invoices/import-xml \
  -H "Content-Type: application/xml" \
  -d '<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Sales" ACTION="Create">
            <VOUCHERNUMBER>SI-2024-003</VOUCHERNUMBER>
            <DATE>20240117</DATE>
            <PARTYLEDGERNAME>Sample Customer</PARTYLEDGERNAME>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Sample Customer</LEDGERNAME>
              <AMOUNT>11800</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLINVENTORYENTRIES.LIST>
              <STOCKITEMNAME>Sample Product</STOCKITEMNAME>
              <ACTUALQTY>10</ACTUALQTY>
              <RATE>1000</RATE>
              <AMOUNT>10000</AMOUNT>
            </ALLINVENTORYENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>'
```

## Error Handling Examples

### Validation Error Example

```bash
curl -X POST http://localhost:3004/api/invoices/import \
  -H "Content-Type: application/json" \
  -d '{
    "invoiceNumber": "",
    "date": "invalid-date",
    "totalAmount": -100
  }'
```

**Error Response:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid invoice data",
    "details": [
      "Field 'invoiceNumber' cannot be empty",
      "Field 'date' must be in YYYY-MM-DD format", 
      "Field 'partyName' is required",
      "Field 'totalAmount' must be positive",
      "Field 'items' is required and cannot be empty"
    ],
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

### Tally Connection Error

```json
{
  "success": false,
  "error": {
    "code": "TALLY_CONNECTION_ERROR",
    "message": "Cannot connect to Tally server",
    "details": [
      "Connection refused on localhost:9000",
      "Ensure Tally is running and XML Gateway is enabled"
    ],
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

### Duplicate Voucher Error

```json
{
  "success": false,
  "error": {
    "code": "DUPLICATE_VOUCHER",
    "message": "Voucher number already exists",
    "details": [
      "Voucher SI-2024-001 already exists in Tally",
      "Use a different voucher number or update existing voucher"
    ],
    "existingVoucherId": "tally_voucher_123",
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

## Monitoring and Status

### System Status

```bash
curl http://localhost:3004/api/system/status
```

**Response:**
```json
{
  "status": "HEALTHY",
  "uptime": "02:15:30",
  "connections": {
    "xmlGateway": {
      "status": "CONNECTED",
      "responseTime": 45,
      "lastCheck": "2024-01-15T10:29:45Z"
    },
    "odbcConnection": {
      "status": "CONNECTED", 
      "responseTime": 12,
      "lastCheck": "2024-01-15T10:29:45Z"
    }
  },
  "statistics": {
    "totalInvoicesImported": 1247,
    "successfulImports": 1239,
    "failedImports": 8,
    "reconciliationsPerformed": 156,
    "averageImportTime": 340
  }
}
```

### Health Check

```bash
curl http://localhost:3004/api/health
```

**Healthy Response:**
```json
{
  "status": "UP",
  "timestamp": "2024-01-15T10:30:00Z",
  "checks": {
    "tallyConnection": "PASS",
    "database": "PASS", 
    "memoryUsage": "PASS",
    "diskSpace": "PASS"
  }
}
```

## Performance Optimization

### Batch Processing Configuration

For high-volume imports, optimize batch settings:

```bash
# Set larger batch size for bulk operations
export TALLY_BATCH_SIZE=50

# Increase connection pool
export TALLY_CONNECTION_POOL_SIZE=10

# Adjust timeouts
export TALLY_XML_TIMEOUT=60000
export TALLY_ODBC_TIMEOUT=30000
```

### Monitoring Performance

```bash
# Get performance metrics
curl http://localhost:3004/api/system/metrics
```

**Response:**
```json
{
  "performance": {
    "averageImportTime": 340,
    "averageReconciliationTime": 1250,
    "throughput": {
      "invoicesPerMinute": 45,
      "reconciliationsPerHour": 120
    },
    "errorRates": {
      "importErrors": 0.6,
      "reconciliationErrors": 2.1
    }
  },
  "resources": {
    "cpuUsage": 15.2,
    "memoryUsage": 234.5,
    "connectionPoolUsage": 60
  }
}
```

## Troubleshooting Common Issues

### Issue 1: Slow Import Performance

**Problem:** Invoice imports taking too long

**Solution:**
```bash
# Reduce batch size
export TALLY_BATCH_SIZE=25

# Check Tally server resources
curl http://localhost:3004/api/system/tally-health

# Monitor connection pool
curl http://localhost:3004/api/system/status | jq '.connections'
```

### Issue 2: Reconciliation Discrepancies

**Problem:** Frequent reconciliation mismatches

**Solutions:**
```bash
# Run detailed analysis
curl -X POST http://localhost:3004/api/reconciliation/analyze \
  -d '{"ledgerName": "Sales Account", "analyzeTransactions": true}'

# Check date range alignment
curl -X POST http://localhost:3004/api/reconciliation/date-check \
  -d '{"fromDate": "2024-01-01", "toDate": "2024-01-31"}'

# Validate party names
curl http://localhost:3004/api/system/validate-parties
```

### Issue 3: Connection Timeouts

**Problem:** Frequent connection timeouts

**Solution:**
```bash
# Increase timeouts
export TALLY_XML_TIMEOUT=90000
export TALLY_CONNECTION_TIMEOUT=60000

# Test connection stability
curl http://localhost:3004/api/system/connection-test?duration=300
```

## Integration Examples

### Express.js Integration

```javascript
const express = require('express');
const axios = require('axios');

const app = express();
const TALLY_API = 'http://localhost:3004';

// Middleware for order processing
app.post('/orders/:orderId/process', async (req, res) => {
  try {
    const order = req.body;
    
    // Create invoice for Tally
    const invoice = {
      invoiceNumber: `ORD-${req.params.orderId}`,
      date: new Date().toISOString().split('T')[0],
      partyName: order.customerName,
      partyAddress: order.customerAddress,
      items: order.items.map(item => ({
        name: item.productName,
        quantity: item.quantity,
        rate: item.unitPrice,
        amount: item.quantity * item.unitPrice,
        taxRate: item.taxRate || 18
      })),
      totalAmount: order.total,
      taxAmount: order.tax,
      narration: `Order processing for ${order.customerName}`
    };

    // Import to Tally
    const tallyResponse = await axios.post(
      `${TALLY_API}/api/invoices/import`,
      invoice
    );

    // Update order with Tally reference
    await updateOrder(req.params.orderId, {
      tallyVoucherNumber: tallyResponse.data.voucherNumber,
      tallyId: tallyResponse.data.tallyId
    });

    res.json({
      success: true,
      orderId: req.params.orderId,
      tallyReference: tallyResponse.data.voucherNumber
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});
```

### Scheduled Reconciliation

```javascript
const cron = require('node-cron');
const axios = require('axios');

// Daily reconciliation at 9 AM
cron.schedule('0 9 * * *', async () => {
  console.log('Starting daily reconciliation...');
  
  const ledgers = ['Sales Account', 'Cash Account', 'Bank Account'];
  
  for (const ledger of ledgers) {
    try {
      const response = await axios.post(
        'http://localhost:3004/api/reconciliation/ledger',
        {
          ledgerName: ledger,
          expectedBalance: await getExpectedBalance(ledger),
          fromDate: getPreviousDay(),
          toDate: getPreviousDay(),
          includeTransactions: true
        }
      );
      
      if (!response.data.withinTolerance) {
        await sendAlert({
          type: 'RECONCILIATION_MISMATCH',
          ledger: ledger,
          difference: response.data.balances.difference
        });
      }
      
    } catch (error) {
      console.error(`Reconciliation failed for ${ledger}:`, error.message);
    }
  }
});
```

This comprehensive usage guide demonstrates all the key features of the Enhanced Tally Sync Agent, including practical examples, error handling, and integration patterns.
