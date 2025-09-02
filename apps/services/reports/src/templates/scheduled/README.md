# Monthly GST Summary Report Template

## Overview

The **Monthly GST Summary Report Template** is the first scheduled report in the APEnt system, designed specifically for Chartered Accountants (CAs) to automate monthly GST compliance reporting with automatic email delivery.

## Features

### 📊 Comprehensive GST Analysis
- **Complete Tax Breakdown**: CGST, SGST, IGST, and CESS calculations
- **Transaction Analysis**: Intra-state vs Inter-state transaction distribution
- **HSN Code Analysis**: Product category-wise tax breakdown
- **Customer Analysis**: Top 25 customers by value with risk assessment
- **Export Analysis**: Export transaction values and percentages
- **Compliance Tracking**: GSTR-1 and GSTR-3B filing status monitoring

### ⏰ Automated Scheduling
- **Cron-based Execution**: Runs automatically on the 1st of every month at 9:00 AM IST
- **Timezone Support**: Configured for Asia/Kolkata timezone
- **Error Handling**: Automatic retry logic with exponential backoff
- **Failure Notifications**: Alert system for failed executions

### 📧 Professional Email Delivery
- **Multi-format Reports**: PDF (formatted) and Excel (detailed data)
- **Rich HTML Email**: Professional template with charts and insights
- **Multiple Recipients**: TO, CC, and BCC recipient support
- **Role-based Distribution**: Primary CAs, executives, compliance team, system notifications

### 🔒 Security & Compliance
- **Access Control**: Role-based permissions (admin, finance-manager, ca, accountant)
- **Audit Logging**: Complete execution history with 7-year retention
- **Data Validation**: Built-in validation rules for data quality
- **Confidentiality**: Marked as confidential with appropriate handling instructions

## Technical Architecture

### Template Structure
```typescript
interface ScheduledReportTemplate {
  // Core Configuration
  id: 'monthly-gst-summary-ca'
  name: 'Monthly GST Summary for CA'
  schedule: CronSchedule        // '0 9 1 * *' - 1st day, 9:00 AM
  
  // Data Sources
  dataSource: {
    queries: {
      mainSummary: string      // Primary GST summary
      hsnSummary: string       // HSN-wise breakdown
      stateSummary: string     // State-wise distribution
      topCustomers: string     // Top customer analysis
      complianceStatus: string // Filing status
    }
  }
  
  // Email Delivery
  delivery: {
    email: EmailDeliveryConfig
    attachments: ReportAttachment[]
  }
}
```

### Database Queries

#### Main Summary Query
Extracts comprehensive GST data including:
- Invoice counts and customer statistics
- Taxable amounts by transaction type
- Tax amounts (CGST, SGST, IGST, CESS)
- Filing status tracking
- Export and reverse charge values

#### HSN Summary Query  
Analyzes product categories:
- HSN code-wise tax breakdown
- Quantity and rate analysis
- Effective tax rate calculations
- Top 50 HSN codes by value

#### State Summary Query
Geographic distribution analysis:
- State-wise transaction volumes
- Tax collection by state
- Percentage contribution analysis

#### Top Customers Query
Customer risk assessment:
- Top 25 customers by value
- Transaction volume analysis
- Customer categorization (High Volume, High Value, Low Activity)

#### Compliance Status Query
Filing status monitoring:
- GSTR-1 filing percentages
- GSTR-3B filing percentages
- Pending transaction counts

## Email Template Features

### 📱 Responsive Design
- Mobile-optimized layout
- Progressive enhancement
- Cross-email client compatibility

### 🎨 Professional Styling
- Corporate color scheme (#1f4e79, #4472c4)
- Clear typography hierarchy
- Visual indicators and progress bars
- Interactive elements (hover effects)

### 📊 Data Visualization
- Summary cards with key metrics
- Tax breakdown tables
- Compliance progress bars
- Business insights highlights

### 📎 Attachment Management
- PDF: Formatted report for filing
- Excel: Multi-sheet detailed analysis
  - Summary sheet
  - HSN Analysis sheet
  - State-wise sheet
  - Top Customers sheet  
  - Compliance Status sheet

## Configuration

### Environment Variables
```bash
# SMTP Configuration
SMTP_HOST=smtp.company.com
SMTP_PORT=587
SMTP_SECURE=true
SMTP_USER=reports@company.com
SMTP_PASS=secure_password

# Database Configuration  
DB_HOST=localhost
DB_PORT=3306
DB_NAME=apent_gst
DB_USER=reports_user
DB_PASS=secure_password

# Service Configuration
REPORTS_SERVICE_PORT=3006
NODE_ENV=production
```

### Recipients Configuration
```typescript
recipients: {
  to: [
    { email: 'ca@company.com', name: 'Chief Accountant', type: 'primary' },
    { email: 'finance.head@company.com', name: 'Finance Head', type: 'primary' }
  ],
  cc: [
    { email: 'cfo@company.com', name: 'Chief Financial Officer', type: 'executive' },
    { email: 'compliance@company.com', name: 'Compliance Team', type: 'compliance' }
  ],
  bcc: [
    { email: 'reports@company.com', name: 'Reports System', type: 'system' }
  ]
}
```

## Usage

### Automatic Execution
The report runs automatically based on the configured schedule:
- **Frequency**: Monthly
- **Day**: 1st of every month
- **Time**: 9:00 AM IST
- **Data Period**: Previous month's transactions

### Manual Execution
```typescript
// Execute via API
POST /api/reports/execute
{
  "templateId": "monthly-gst-summary-ca",
  "parameters": {
    "period": "2024-07"
  }
}

// Execute via service
await schedulerService.executeScheduledReport(template);
```

### Monitoring
```typescript
// Get scheduled reports status
const reports = schedulerService.getScheduledReports();

// Pause/Resume reports
await schedulerService.pauseReport('monthly-gst-summary-ca');
await schedulerService.resumeReport('monthly-gst-summary-ca');
```

## Data Security

### Classification
- **Level**: Confidential
- **Retention**: 7 years (tax compliance requirement)
- **Access**: Restricted to authorized finance personnel

### Audit Trail
- Complete execution logging
- User action tracking
- Data access monitoring
- Error incident recording

### Data Protection
- Encrypted data transmission
- Secure attachment handling
- Role-based access controls
- Compliance with data protection regulations

## Performance Metrics

### Execution Time
- **Target**: < 5 minutes
- **Timeout**: 10 minutes
- **Typical**: 2-3 minutes

### Data Volume
- **Max Records**: 100,000 transactions
- **Typical**: 5,000-15,000 transactions
- **File Sizes**: PDF (~2MB), Excel (~5MB)

### Reliability
- **Target Uptime**: 99.9%
- **Retry Attempts**: 3 with exponential backoff
- **Failure Rate**: < 0.1%

## Troubleshooting

### Common Issues

#### 1. Email Delivery Failures
```bash
# Check SMTP configuration
curl -v telnet://smtp.company.com:587

# Verify authentication
# Check logs for SMTP errors
# Test with simplified recipient list
```

#### 2. Database Query Timeouts
```sql
-- Check query execution times
EXPLAIN SELECT ... FROM gst_transactions ...;

-- Verify indexes exist
SHOW INDEX FROM gst_transactions;

-- Check table statistics
ANALYZE TABLE gst_transactions;
```

#### 3. Template Rendering Issues
```typescript
// Validate template data
console.log('Template data:', templateData);

// Check for missing variables
const missingVars = template.variables.filter(v => !templateData[v]);

// Test with minimal data set
```

### Monitoring Commands
```bash
# Check service status
curl http://localhost:3006/health

# View scheduled reports
curl http://localhost:3006/api/scheduler/reports

# Check execution logs
tail -f /var/log/apent/reports.log | grep "monthly-gst-summary"
```

## Future Enhancements

### Phase 2 Features
- **Interactive Dashboards**: Web-based drill-down reports
- **Advanced Analytics**: Trend analysis and forecasting  
- **Multi-period Comparison**: Year-over-year comparisons
- **Custom Filters**: User-configurable report parameters

### Phase 3 Features
- **ML-based Insights**: Anomaly detection and risk scoring
- **API Integration**: Direct GSTN portal integration
- **Mobile App**: Dedicated mobile reporting interface
- **Real-time Monitoring**: Live tax collection tracking

## Support

### Contact Information
- **Development Team**: dev-reports@company.com
- **Finance Team**: finance@company.com  
- **IT Support**: it-support@company.com

### Documentation
- **API Reference**: `/docs/api/reports`
- **Database Schema**: `/docs/database/gst-schema`
- **Deployment Guide**: `/docs/deployment/reports-service`

### Issue Reporting
- **Bug Reports**: Create issue in project repository
- **Feature Requests**: Email dev-reports@company.com
- **Urgent Issues**: Call IT support hotline

---

*This document is maintained by the APEnt Development Team and updated with each release.*
