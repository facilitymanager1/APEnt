/**
 * Monthly GST Summary Report Template for CAs
 * Comprehensive GST analysis with automatic email delivery
 * Generated on the 1st of every month for the previous month's data
 */

import { ReportTemplate, ScheduledReportTemplate, EmailDeliveryConfig } from '../../types';
import { calculateGST } from '@apent/shared';

export const MONTHLY_GST_SUMMARY_TEMPLATE: ScheduledReportTemplate = {
  // Core template properties
  id: 'monthly-gst-summary-ca',
  name: 'Monthly GST Summary for CA',
  description: 'Comprehensive monthly GST summary report with GSTR-1, GSTR-3B reconciliation, tax liability analysis, and compliance status for Chartered Accountants',
  category: 'tax-compliance',
  tags: ['gst', 'monthly', 'ca', 'compliance', 'tax-returns', 'scheduled'],
  isActive: true,
  version: '1.0.0',

  // Scheduling configuration
  schedule: {
    type: 'cron',
    expression: '0 9 1 * *', // Every 1st day of month at 9:00 AM
    timezone: 'Asia/Kolkata',
    enabled: true,
    description: 'Monthly on 1st at 9:00 AM IST'
  },

  // Data source with comprehensive GST queries
  dataSource: {
    type: 'database',
    config: {
      type: 'mysql',
      queries: {
        // Main GST transaction summary
        mainSummary: `
          SELECT 
            DATE_FORMAT(gst.invoice_date, '%Y-%m') as period,
            COUNT(DISTINCT gst.invoice_number) as total_invoices,
            COUNT(DISTINCT gst.customer_gstin) as unique_customers,
            
            -- Taxable amounts by transaction type
            SUM(CASE WHEN gst.place_of_supply = company.state_code 
                THEN gst.taxable_amount ELSE 0 END) as intrastate_taxable_amount,
            SUM(CASE WHEN gst.place_of_supply != company.state_code 
                THEN gst.taxable_amount ELSE 0 END) as interstate_taxable_amount,
            SUM(gst.taxable_amount) as total_taxable_amount,
            
            -- Tax amounts
            SUM(gst.cgst_amount) as total_cgst,
            SUM(gst.sgst_amount) as total_sgst,
            SUM(gst.igst_amount) as total_igst,
            SUM(gst.cess_amount) as total_cess,
            SUM(gst.total_tax_amount) as total_tax_collected,
            
            -- Invoice values
            SUM(gst.invoice_value) as total_invoice_value,
            AVG(gst.invoice_value) as avg_invoice_value,
            MAX(gst.invoice_value) as max_invoice_value,
            MIN(gst.invoice_value) as min_invoice_value,
            
            -- Filing status
            COUNT(CASE WHEN gst.gstr1_filed = 1 THEN 1 END) as gstr1_filed_count,
            COUNT(CASE WHEN gst.gstr3b_filed = 1 THEN 1 END) as gstr3b_filed_count,
            
            -- HSN analysis
            COUNT(DISTINCT gst.hsn_code) as unique_hsn_codes,
            
            -- Export data
            SUM(CASE WHEN gst.transaction_nature = 'export' 
                THEN gst.invoice_value ELSE 0 END) as export_value,
            
            -- Reverse charge
            SUM(CASE WHEN gst.reverse_charge = 1 
                THEN gst.invoice_value ELSE 0 END) as reverse_charge_value
                
          FROM gst_transactions gst
          JOIN company_settings company ON company.id = 1
          WHERE gst.invoice_date BETWEEN DATE_FORMAT(DATE_SUB(NOW(), INTERVAL 1 MONTH), '%Y-%m-01') 
                                   AND LAST_DAY(DATE_SUB(NOW(), INTERVAL 1 MONTH))
            AND gst.transaction_status = 'active'
          GROUP BY DATE_FORMAT(gst.invoice_date, '%Y-%m')
        `,

        // HSN-wise summary
        hsnSummary: `
          SELECT 
            gst.hsn_code,
            hsn.description as hsn_description,
            COUNT(DISTINCT gst.invoice_number) as invoice_count,
            SUM(gst.quantity) as total_quantity,
            gst.uom,
            AVG(gst.rate) as avg_rate,
            SUM(gst.taxable_amount) as hsn_taxable_amount,
            
            -- Tax rates
            gst.gst_rate,
            SUM(gst.cgst_amount) as hsn_cgst,
            SUM(gst.sgst_amount) as hsn_sgst,
            SUM(gst.igst_amount) as hsn_igst,
            SUM(gst.total_tax_amount) as hsn_total_tax,
            
            -- Calculate tax percentage
            ROUND((SUM(gst.total_tax_amount) / SUM(gst.taxable_amount)) * 100, 2) as effective_tax_rate
            
          FROM gst_transactions gst
          LEFT JOIN hsn_master hsn ON gst.hsn_code = hsn.hsn_code
          WHERE gst.invoice_date BETWEEN DATE_FORMAT(DATE_SUB(NOW(), INTERVAL 1 MONTH), '%Y-%m-01') 
                                   AND LAST_DAY(DATE_SUB(NOW(), INTERVAL 1 MONTH))
            AND gst.transaction_status = 'active'
          GROUP BY gst.hsn_code, gst.gst_rate
          ORDER BY hsn_taxable_amount DESC
          LIMIT 50
        `,

        // State-wise distribution
        stateSummary: `
          SELECT 
            gst.place_of_supply as state_code,
            sm.state_name,
            COUNT(DISTINCT gst.invoice_number) as state_invoice_count,
            COUNT(DISTINCT gst.customer_gstin) as state_customer_count,
            SUM(gst.taxable_amount) as state_taxable_amount,
            SUM(gst.total_tax_amount) as state_tax_amount,
            SUM(gst.invoice_value) as state_invoice_value,
            
            -- Percentage of total business
            ROUND((SUM(gst.invoice_value) / (
              SELECT SUM(invoice_value) FROM gst_transactions 
              WHERE invoice_date BETWEEN DATE_FORMAT(DATE_SUB(NOW(), INTERVAL 1 MONTH), '%Y-%m-01') 
                                   AND LAST_DAY(DATE_SUB(NOW(), INTERVAL 1 MONTH))
            )) * 100, 2) as percentage_of_total
            
          FROM gst_transactions gst
          LEFT JOIN state_master sm ON gst.place_of_supply = sm.state_code
          WHERE gst.invoice_date BETWEEN DATE_FORMAT(DATE_SUB(NOW(), INTERVAL 1 MONTH), '%Y-%m-01') 
                                   AND LAST_DAY(DATE_SUB(NOW(), INTERVAL 1 MONTH))
            AND gst.transaction_status = 'active'
          GROUP BY gst.place_of_supply
          ORDER BY state_invoice_value DESC
        `,

        // Top customers analysis
        topCustomers: `
          SELECT 
            gst.customer_gstin,
            c.customer_name,
            c.customer_category,
            c.state as customer_state,
            COUNT(DISTINCT gst.invoice_number) as customer_invoice_count,
            SUM(gst.taxable_amount) as customer_taxable_amount,
            SUM(gst.total_tax_amount) as customer_tax_amount,
            SUM(gst.invoice_value) as customer_total_value,
            AVG(gst.invoice_value) as customer_avg_invoice,
            MAX(gst.invoice_date) as last_transaction_date,
            
            -- Customer risk assessment
            CASE 
              WHEN COUNT(DISTINCT gst.invoice_number) > 50 THEN 'High Volume'
              WHEN SUM(gst.invoice_value) > 1000000 THEN 'High Value'
              WHEN COUNT(DISTINCT gst.invoice_number) < 5 THEN 'Low Activity'
              ELSE 'Regular'
            END as customer_category_analysis
            
          FROM gst_transactions gst
          LEFT JOIN customers c ON gst.customer_gstin = c.gstin
          WHERE gst.invoice_date BETWEEN DATE_FORMAT(DATE_SUB(NOW(), INTERVAL 1 MONTH), '%Y-%m-01') 
                                   AND LAST_DAY(DATE_SUB(NOW(), INTERVAL 1 MONTH))
            AND gst.transaction_status = 'active'
          GROUP BY gst.customer_gstin
          ORDER BY customer_total_value DESC
          LIMIT 25
        `,

        // Compliance status
        complianceStatus: `
          SELECT 
            'GSTR-1' as return_type,
            COUNT(DISTINCT gst.invoice_number) as total_transactions,
            COUNT(CASE WHEN gst.gstr1_filed = 1 THEN 1 END) as filed_transactions,
            COUNT(CASE WHEN gst.gstr1_filed = 0 THEN 1 END) as pending_transactions,
            ROUND((COUNT(CASE WHEN gst.gstr1_filed = 1 THEN 1 END) / COUNT(*)) * 100, 2) as filing_percentage,
            DATE_FORMAT(DATE_SUB(NOW(), INTERVAL 1 MONTH), '%Y-%m') as period
          FROM gst_transactions gst
          WHERE gst.invoice_date BETWEEN DATE_FORMAT(DATE_SUB(NOW(), INTERVAL 1 MONTH), '%Y-%m-01') 
                                   AND LAST_DAY(DATE_SUB(NOW(), INTERVAL 1 MONTH))
            AND gst.transaction_status = 'active'
          
          UNION ALL
          
          SELECT 
            'GSTR-3B' as return_type,
            COUNT(DISTINCT gst.invoice_number) as total_transactions,
            COUNT(CASE WHEN gst.gstr3b_filed = 1 THEN 1 END) as filed_transactions,
            COUNT(CASE WHEN gst.gstr3b_filed = 0 THEN 1 END) as pending_transactions,
            ROUND((COUNT(CASE WHEN gst.gstr3b_filed = 1 THEN 1 END) / COUNT(*)) * 100, 2) as filing_percentage,
            DATE_FORMAT(DATE_SUB(NOW(), INTERVAL 1 MONTH), '%Y-%m') as period
          FROM gst_transactions gst
          WHERE gst.invoice_date BETWEEN DATE_FORMAT(DATE_SUB(NOW(), INTERVAL 1 MONTH), '%Y-%m-01') 
                                   AND LAST_DAY(DATE_SUB(NOW(), INTERVAL 1 MONTH))
            AND gst.transaction_status = 'active'
        `
      }
    }
  },

  // Report fields configuration
  fields: [
    // Summary fields
    { name: 'period', label: 'Reporting Period', type: 'string', required: true },
    { name: 'total_invoices', label: 'Total Invoices', type: 'number', format: 'integer' },
    { name: 'unique_customers', label: 'Unique Customers', type: 'number', format: 'integer' },
    { name: 'total_taxable_amount', label: 'Total Taxable Amount', type: 'currency', format: 'INR' },
    { name: 'total_tax_collected', label: 'Total Tax Collected', type: 'currency', format: 'INR' },
    { name: 'total_invoice_value', label: 'Total Invoice Value', type: 'currency', format: 'INR' },
    
    // Tax breakdown fields
    { name: 'total_cgst', label: 'Total CGST', type: 'currency', format: 'INR' },
    { name: 'total_sgst', label: 'Total SGST', type: 'currency', format: 'INR' },
    { name: 'total_igst', label: 'Total IGST', type: 'currency', format: 'INR' },
    { name: 'total_cess', label: 'Total CESS', type: 'currency', format: 'INR' },
    
    // Transaction type breakdown
    { name: 'intrastate_taxable_amount', label: 'Intra-State Taxable Amount', type: 'currency', format: 'INR' },
    { name: 'interstate_taxable_amount', label: 'Inter-State Taxable Amount', type: 'currency', format: 'INR' },
    
    // Compliance fields
    { name: 'gstr1_filed_count', label: 'GSTR-1 Filed Count', type: 'number', format: 'integer' },
    { name: 'gstr3b_filed_count', label: 'GSTR-3B Filed Count', type: 'number', format: 'integer' },
    
    // Analysis fields
    { name: 'avg_invoice_value', label: 'Average Invoice Value', type: 'currency', format: 'INR' },
    { name: 'unique_hsn_codes', label: 'Unique HSN Codes', type: 'number', format: 'integer' },
    { name: 'export_value', label: 'Export Value', type: 'currency', format: 'INR' },
    { name: 'reverse_charge_value', label: 'Reverse Charge Value', type: 'currency', format: 'INR' }
  ],

  // No runtime filters for scheduled reports - period is auto-calculated
  filters: [],

  // Grouping and aggregation
  grouping: {
    enabled: true,
    fields: ['period'],
    aggregations: [
      { field: 'total_taxable_amount', function: 'sum', label: 'Total Taxable Amount' },
      { field: 'total_tax_collected', function: 'sum', label: 'Total Tax Collected' },
      { field: 'total_invoice_value', function: 'sum', label: 'Total Business Value' }
    ]
  },

  // Sorting configuration
  sorting: {
    enabled: true,
    defaultSort: [
      { field: 'total_invoice_value', direction: 'desc' }
    ]
  },

  // Report formatting with CA-specific styling
  formatting: {
    title: 'Monthly GST Summary Report',
    subtitle: 'Comprehensive tax compliance analysis for Chartered Accountants',
    dateFormat: 'DD/MM/YYYY',
    numberFormat: '₹#,##,##0.00',
    pageSize: 'A4',
    orientation: 'portrait',
    margins: { top: 20, right: 15, bottom: 20, left: 15 },
    
    header: {
      includeDate: true,
      includePageNumbers: true,
      customText: 'GST COMPLIANCE REPORT - CONFIDENTIAL',
      logo: {
        enabled: true,
        position: 'left',
        width: 120,
        height: 40
      }
    },
    
    footer: {
      includeTimestamp: true,
      customText: 'Generated by APEnt Tax Compliance System | This report contains sensitive tax information',
      disclaimer: 'This report is generated for internal compliance purposes and should be reviewed by a qualified CA before submission to tax authorities.'
    },
    
    styling: {
      primaryColor: '#1f4e79',
      secondaryColor: '#4472c4',
      accentColor: '#ff6b35',
      fontFamily: 'Arial',
      fontSize: 10,
      headerFontSize: 14,
      titleFontSize: 16
    }
  },

  // Email delivery configuration
  delivery: {
    email: {
      enabled: true,
      recipients: {
        to: [
          // Primary recipients (CAs and finance team)
          { email: 'ca@company.com', name: 'Chief Accountant', type: 'primary' },
          { email: 'finance.head@company.com', name: 'Finance Head', type: 'primary' }
        ],
        cc: [
          // Secondary recipients for awareness
          { email: 'cfo@company.com', name: 'Chief Financial Officer', type: 'executive' },
          { email: 'compliance@company.com', name: 'Compliance Team', type: 'compliance' }
        ],
        bcc: [
          // System notifications
          { email: 'reports@company.com', name: 'Reports System', type: 'system' }
        ]
      },
      
      subject: 'Monthly GST Summary Report - {{period}} | GST Compliance Analysis',
      
      template: 'monthly-gst-summary-email',
      
      attachments: [
        {
          type: 'report',
          format: 'pdf',
          filename: 'Monthly_GST_Summary_{{period}}.pdf',
          includeData: true
        },
        {
          type: 'report',
          format: 'excel',
          filename: 'GST_Data_{{period}}.xlsx',
          includeData: true,
          sheets: ['Summary', 'HSN_Analysis', 'State_Wise', 'Top_Customers', 'Compliance_Status']
        }
      ],
      
      priority: 'high',
      deliveryOptions: {
        retryAttempts: 3,
        retryDelay: 300, // 5 minutes
        failureNotification: {
          enabled: true,
          recipients: ['admin@company.com', 'it-support@company.com']
        }
      }
    }
  },

  // Advanced configuration
  advanced: {
    // Performance settings
    timeout: 600, // 10 minutes
    maxRows: 100000,
    
    // Security settings
    accessControl: {
      roles: ['admin', 'finance-manager', 'ca', 'accountant'],
      permissions: ['reports:view', 'tax:read', 'gst:access']
    },
    
    // Audit settings
    auditLog: {
      enabled: true,
      includeUserActions: true,
      retentionDays: 2555 // 7 years for tax records
    },
    
    // Data validation
    validation: {
      required: true,
      rules: [
        {
          field: 'total_taxable_amount',
          rule: 'positive',
          message: 'Taxable amount must be positive'
        },
        {
          field: 'total_tax_collected',
          rule: 'positive',
          message: 'Tax collected must be positive'
        }
      ]
    }
  },

  // Metadata
  createdBy: 'system-scheduler',
  createdAt: new Date('2024-12-01'),
  updatedAt: new Date('2024-12-01'),
  lastExecuted: null,
  nextExecution: null, // Will be calculated by scheduler
  
  // Template tags for organization
  metadata: {
    businessFunction: 'tax-compliance',
    frequency: 'monthly',
    criticality: 'high',
    dataSource: 'gst-transactions',
    outputFormats: ['pdf', 'excel'],
    estimatedExecutionTime: '5-10 minutes',
    dataRetentionYears: 7,
    regulatoryRequirement: true,
    approvalRequired: false
  }
};

// Email template content for GST summary
export const GST_SUMMARY_EMAIL_TEMPLATE = {
  id: 'monthly-gst-summary-email',
  name: 'Monthly GST Summary Email',
  subject: 'Monthly GST Summary Report - {{period}} | Tax Compliance Analysis',
  
  htmlContent: `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Monthly GST Summary Report</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #1f4e79, #4472c4); color: white; padding: 30px; text-align: center; border-radius: 8px; margin-bottom: 30px; }
        .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin: 30px 0; }
        .summary-card { background: #f8f9fa; border: 1px solid #dee2e6; border-radius: 8px; padding: 20px; text-align: center; }
        .summary-card h3 { margin: 0 0 10px 0; color: #1f4e79; font-size: 14px; text-transform: uppercase; }
        .summary-card .value { font-size: 24px; font-weight: bold; color: #4472c4; margin: 5px 0; }
        .summary-card .currency { color: #28a745; }
        .alert { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 6px; margin: 20px 0; }
        .alert.warning { background: #f8d7da; border-color: #f5c6cb; }
        .compliance-status { background: #d4edda; border: 1px solid #c3e6cb; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .footer { background: #f8f9fa; padding: 20px; text-align: center; border-radius: 8px; margin-top: 30px; font-size: 12px; color: #666; }
        .highlight { background: #e7f3ff; padding: 3px 6px; border-radius: 4px; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; }
        th { background: #f8f9fa; font-weight: bold; }
        .text-right { text-align: right; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>📊 Monthly GST Summary Report</h1>
        <p><strong>Reporting Period:</strong> {{period}}</p>
        <p>Comprehensive Tax Compliance Analysis</p>
      </div>

      <div class="alert">
        <strong>⚠️ Important:</strong> This automated report contains sensitive tax information. Please review carefully before taking any compliance actions.
      </div>

      <div class="summary-grid">
        <div class="summary-card">
          <h3>Total Business Value</h3>
          <div class="value currency">₹{{total_invoice_value}}</div>
          <small>Invoice Value for {{period}}</small>
        </div>
        <div class="summary-card">
          <h3>Total Tax Collected</h3>
          <div class="value currency">₹{{total_tax_collected}}</div>
          <small>GST Amount Collected</small>
        </div>
        <div class="summary-card">
          <h3>Total Invoices</h3>
          <div class="value">{{total_invoices}}</div>
          <small>Number of Transactions</small>
        </div>
        <div class="summary-card">
          <h3>Unique Customers</h3>
          <div class="value">{{unique_customers}}</div>
          <small>Customer Base</small>
        </div>
      </div>

      <h2>🏛️ Tax Breakdown Analysis</h2>
      <table>
        <thead>
          <tr>
            <th>Tax Component</th>
            <th class="text-right">Amount (₹)</th>
            <th class="text-right">Percentage</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>CGST (Central GST)</strong></td>
            <td class="text-right">{{total_cgst}}</td>
            <td class="text-right">{{cgst_percentage}}%</td>
          </tr>
          <tr>
            <td><strong>SGST (State GST)</strong></td>
            <td class="text-right">{{total_sgst}}</td>
            <td class="text-right">{{sgst_percentage}}%</td>
          </tr>
          <tr>
            <td><strong>IGST (Integrated GST)</strong></td>
            <td class="text-right">{{total_igst}}</td>
            <td class="text-right">{{igst_percentage}}%</td>
          </tr>
          <tr>
            <td><strong>CESS</strong></td>
            <td class="text-right">{{total_cess}}</td>
            <td class="text-right">{{cess_percentage}}%</td>
          </tr>
        </tbody>
      </table>

      <div class="compliance-status">
        <h2>✅ Compliance Status</h2>
        <p><strong>GSTR-1 Filing:</strong> <span class="highlight">{{gstr1_filing_percentage}}% completed</span> ({{gstr1_filed_count}} of {{total_invoices}} transactions)</p>
        <p><strong>GSTR-3B Filing:</strong> <span class="highlight">{{gstr3b_filing_percentage}}% completed</span> ({{gstr3b_filed_count}} of {{total_invoices}} transactions)</p>
        
        {{#if compliance_issues}}
        <div class="alert warning">
          <strong>⚠️ Compliance Issues Detected:</strong>
          <ul>
            {{#each compliance_issues}}
            <li>{{this}}</li>
            {{/each}}
          </ul>
        </div>
        {{/if}}
      </div>

      <h2>📈 Key Business Insights</h2>
      <ul>
        <li><strong>Average Invoice Value:</strong> ₹{{avg_invoice_value}} ({{avg_change}} vs previous month)</li>
        <li><strong>Transaction Distribution:</strong> {{intrastate_percentage}}% Intra-State, {{interstate_percentage}}% Inter-State</li>
        <li><strong>HSN Code Diversity:</strong> {{unique_hsn_codes}} unique product categories</li>
        <li><strong>Export Business:</strong> ₹{{export_value}} ({{export_percentage}}% of total)</li>
        {{#if reverse_charge_value}}
        <li><strong>Reverse Charge Transactions:</strong> ₹{{reverse_charge_value}}</li>
        {{/if}}
      </ul>

      <h2>📋 Next Actions Required</h2>
      <div class="alert">
        <strong>Immediate Actions:</strong>
        <ol>
          <li>Review attached detailed reports (PDF & Excel)</li>
          <li>Verify pending GSTR-1 and GSTR-3B filings</li>
          <li>Reconcile any discrepancies in tax calculations</li>
          <li>Prepare monthly GST return submissions</li>
          <li>Update customer GSTIN records if required</li>
        </ol>
      </div>

      <h2>📎 Attached Reports</h2>
      <p>The following detailed reports are attached to this email:</p>
      <ul>
        <li><strong>Monthly_GST_Summary_{{period}}.pdf</strong> - Formatted report for review and filing</li>
        <li><strong>GST_Data_{{period}}.xlsx</strong> - Detailed Excel data with multiple analysis sheets</li>
      </ul>

      <div class="footer">
        <p><strong>Generated by:</strong> APEnt Tax Compliance System</p>
        <p><strong>Report Generated:</strong> {{generation_timestamp}}</p>
        <p><strong>Next Report:</strong> {{next_report_date}}</p>
        <hr>
        <p><em>This is an automated report. Please contact your IT administrator if you have questions about the data.</em></p>
        <p><strong>⚠️ Confidentiality Notice:</strong> This report contains sensitive financial and tax information. Please handle according to company data security policies.</p>
      </div>
    </body>
    </html>
  `,

  textContent: `
    MONTHLY GST SUMMARY REPORT
    =========================
    
    Reporting Period: {{period}}
    
    EXECUTIVE SUMMARY:
    - Total Business Value: ₹{{total_invoice_value}}
    - Total Tax Collected: ₹{{total_tax_collected}}
    - Total Invoices: {{total_invoices}}
    - Unique Customers: {{unique_customers}}
    
    TAX BREAKDOWN:
    - CGST: ₹{{total_cgst}}
    - SGST: ₹{{total_sgst}}
    - IGST: ₹{{total_igst}}
    - CESS: ₹{{total_cess}}
    
    COMPLIANCE STATUS:
    - GSTR-1 Filing: {{gstr1_filing_percentage}}% completed
    - GSTR-3B Filing: {{gstr3b_filing_percentage}}% completed
    
    NEXT ACTIONS:
    1. Review attached detailed reports
    2. Verify pending filings
    3. Reconcile tax calculations
    4. Prepare GST return submissions
    
    This is an automated report generated by APEnt Tax Compliance System.
    Generated: {{generation_timestamp}}
    Next Report: {{next_report_date}}
  `,

  variables: [
    'period', 'total_invoice_value', 'total_tax_collected', 'total_invoices', 'unique_customers',
    'total_cgst', 'total_sgst', 'total_igst', 'total_cess',
    'gstr1_filing_percentage', 'gstr3b_filing_percentage', 'gstr1_filed_count', 'gstr3b_filed_count',
    'avg_invoice_value', 'unique_hsn_codes', 'export_value', 'reverse_charge_value',
    'generation_timestamp', 'next_report_date'
  ]
};
