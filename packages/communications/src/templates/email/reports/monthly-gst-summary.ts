/**
 * Monthly GST Summary Email Template
 * Professional email template for CA report delivery
 */

import { EmailTemplate } from '@apent/communications';

export const monthlyGSTSummaryEmailTemplate: EmailTemplate = {
  id: 'monthly-gst-summary-email',
  name: 'Monthly GST Summary Email',
  description: 'Professional email template for monthly GST summary reports delivered to CAs',
  category: 'reports',
  tags: ['gst', 'monthly', 'ca', 'tax-compliance'],

  subject: 'Monthly GST Summary Report - {{period}} | Tax Compliance Analysis',
  
  htmlContent: `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Monthly GST Summary Report</title>
      <style>
        /* Base Styles */
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, Arial, sans-serif; 
          line-height: 1.6; 
          color: #333; 
          background-color: #f8f9fa;
        }
        .container { 
          max-width: 800px; 
          margin: 0 auto; 
          background: white;
          box-shadow: 0 0 20px rgba(0,0,0,0.1);
        }
        
        /* Header Styles */
        .header { 
          background: linear-gradient(135deg, #1f4e79 0%, #4472c4 100%); 
          color: white; 
          padding: 40px 30px; 
          text-align: center;
        }
        .header h1 { 
          font-size: 28px; 
          font-weight: 700; 
          margin-bottom: 10px;
          text-shadow: 0 1px 3px rgba(0,0,0,0.3);
        }
        .header .period { 
          font-size: 18px; 
          font-weight: 300;
          opacity: 0.9;
          margin-bottom: 5px;
        }
        .header .subtitle { 
          font-size: 14px; 
          opacity: 0.8;
        }
        
        /* Content Styles */
        .content { padding: 30px; }
        
        /* Alert Styles */
        .alert { 
          background: #fff3cd; 
          border: 1px solid #ffeaa7; 
          border-radius: 8px;
          padding: 20px; 
          margin: 25px 0;
          border-left: 4px solid #f39c12;
        }
        .alert.warning { 
          background: #f8d7da; 
          border-color: #f5c6cb;
          border-left-color: #e74c3c;
        }
        .alert .icon { 
          display: inline-block; 
          margin-right: 8px; 
          font-size: 16px;
        }
        
        /* Summary Grid */
        .summary-grid { 
          display: grid; 
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); 
          gap: 20px; 
          margin: 30px 0;
        }
        .summary-card { 
          background: #f8f9fa; 
          border: 1px solid #e9ecef; 
          border-radius: 12px; 
          padding: 24px; 
          text-align: center;
          transition: transform 0.2s ease;
        }
        .summary-card:hover { 
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }
        .summary-card .label { 
          font-size: 13px; 
          font-weight: 600;
          color: #6c757d; 
          text-transform: uppercase; 
          letter-spacing: 0.5px;
          margin-bottom: 8px;
        }
        .summary-card .value { 
          font-size: 26px; 
          font-weight: 700; 
          color: #1f4e79; 
          margin: 8px 0;
        }
        .summary-card .value.currency { 
          color: #28a745; 
        }
        .summary-card .description { 
          font-size: 12px; 
          color: #6c757d;
        }
        
        /* Section Styles */
        .section { margin: 35px 0; }
        .section-title { 
          font-size: 20px; 
          font-weight: 600; 
          color: #1f4e79; 
          margin-bottom: 20px;
          padding-bottom: 10px;
          border-bottom: 2px solid #e9ecef;
        }
        .section-title .emoji { 
          margin-right: 8px; 
        }
        
        /* Table Styles */
        .table-container { 
          overflow-x: auto; 
          border-radius: 8px;
          border: 1px solid #e9ecef;
          margin: 20px 0;
        }
        table { 
          width: 100%; 
          border-collapse: collapse; 
          background: white;
        }
        th { 
          background: #f8f9fa; 
          color: #495057;
          font-weight: 600; 
          padding: 15px 12px; 
          text-align: left;
          font-size: 13px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        td { 
          padding: 12px; 
          border-bottom: 1px solid #e9ecef;
        }
        tr:hover { 
          background: #f8f9fa; 
        }
        .text-right { 
          text-align: right; 
        }
        .text-center { 
          text-align: center; 
        }
        
        /* Compliance Status */
        .compliance-section { 
          background: #d4edda; 
          border: 1px solid #c3e6cb; 
          border-radius: 12px;
          padding: 25px; 
          margin: 25px 0;
        }
        .compliance-item { 
          display: flex; 
          justify-content: space-between; 
          align-items: center; 
          margin: 12px 0;
        }
        .compliance-item .label { 
          font-weight: 600; 
        }
        .compliance-progress { 
          flex: 1; 
          margin: 0 15px;
        }
        .progress-bar { 
          height: 8px; 
          background: #e9ecef; 
          border-radius: 4px; 
          overflow: hidden;
        }
        .progress-fill { 
          height: 100%; 
          background: #28a745; 
          transition: width 0.3s ease;
        }
        .percentage { 
          font-weight: 600; 
          color: #28a745;
          min-width: 50px;
        }
        
        /* Insights List */
        .insights-list { 
          background: #e7f3ff; 
          border-radius: 8px; 
          padding: 20px;
        }
        .insights-list ul { 
          list-style: none; 
          padding: 0;
        }
        .insights-list li { 
          margin: 12px 0; 
          padding-left: 20px; 
          position: relative;
        }
        .insights-list li::before { 
          content: '💡'; 
          position: absolute; 
          left: 0;
        }
        
        /* Action Items */
        .action-section { 
          background: #fff8e1; 
          border: 1px solid #ffe082; 
          border-radius: 8px;
          padding: 20px;
        }
        .action-section ol { 
          padding-left: 20px;
        }
        .action-section li { 
          margin: 8px 0; 
          font-weight: 500;
        }
        
        /* Attachments */
        .attachments-section { 
          background: #f0f8ff; 
          border-radius: 8px; 
          padding: 20px;
        }
        .attachment-item { 
          display: flex; 
          align-items: center; 
          margin: 10px 0;
          padding: 10px;
          background: white;
          border-radius: 6px;
          border: 1px solid #e1ecf4;
        }
        .attachment-icon { 
          margin-right: 12px; 
          font-size: 20px;
        }
        .attachment-info { 
          flex: 1;
        }
        .attachment-name { 
          font-weight: 600; 
          color: #1f4e79;
        }
        .attachment-description { 
          font-size: 12px; 
          color: #6c757d;
        }
        
        /* Footer */
        .footer { 
          background: #f8f9fa; 
          border-top: 1px solid #e9ecef;
          padding: 30px; 
          text-align: center;
        }
        .footer-title { 
          font-weight: 600; 
          margin-bottom: 10px;
          color: #495057;
        }
        .footer-info { 
          font-size: 13px; 
          color: #6c757d; 
          margin: 5px 0;
        }
        .footer-divider { 
          height: 1px; 
          background: #dee2e6; 
          margin: 20px 0;
        }
        .footer-disclaimer { 
          font-size: 11px; 
          color: #868e96; 
          font-style: italic; 
          line-height: 1.5;
        }
        .confidentiality-notice { 
          background: #e74c3c; 
          color: white; 
          padding: 15px; 
          border-radius: 8px; 
          margin-top: 20px;
          text-align: center;
          font-weight: 600;
        }
        
        /* Responsive Design */
        @media (max-width: 600px) {
          .container { margin: 0; }
          .header, .content, .footer { padding: 20px; }
          .summary-grid { grid-template-columns: 1fr; }
          .summary-card { padding: 20px; }
          .section-title { font-size: 18px; }
          table { font-size: 12px; }
          th, td { padding: 8px 6px; }
        }
        
        /* Utility Classes */
        .highlight { 
          background: #e7f3ff; 
          padding: 4px 8px; 
          border-radius: 4px;
          font-weight: 600;
        }
        .text-bold { font-weight: 600; }
        .text-muted { color: #6c757d; }
        .mb-10 { margin-bottom: 10px; }
        .mb-20 { margin-bottom: 20px; }
      </style>
    </head>
    <body>
      <div class="container">
        <!-- Header -->
        <div class="header">
          <h1>📊 Monthly GST Summary Report</h1>
          <div class="period">Reporting Period: {{period}}</div>
          <div class="subtitle">Comprehensive Tax Compliance Analysis</div>
        </div>

        <div class="content">
          <!-- Important Alert -->
          <div class="alert">
            <span class="icon">⚠️</span>
            <strong>Important:</strong> This automated report contains sensitive tax information. Please review carefully before taking any compliance actions.
          </div>

          <!-- Executive Summary -->
          <div class="summary-grid">
            <div class="summary-card">
              <div class="label">Total Business Value</div>
              <div class="value currency">₹{{total_invoice_value}}</div>
              <div class="description">Invoice Value for {{period}}</div>
            </div>
            <div class="summary-card">
              <div class="label">Total Tax Collected</div>
              <div class="value currency">₹{{total_tax_collected}}</div>
              <div class="description">GST Amount Collected</div>
            </div>
            <div class="summary-card">
              <div class="label">Total Invoices</div>
              <div class="value">{{total_invoices}}</div>
              <div class="description">Number of Transactions</div>
            </div>
            <div class="summary-card">
              <div class="label">Unique Customers</div>
              <div class="value">{{unique_customers}}</div>
              <div class="description">Customer Base</div>
            </div>
          </div>

          <!-- Tax Breakdown Analysis -->
          <div class="section">
            <h2 class="section-title"><span class="emoji">🏛️</span>Tax Breakdown Analysis</h2>
            <div class="table-container">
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
                    <td class="text-bold">CGST (Central GST)</td>
                    <td class="text-right">{{total_cgst}}</td>
                    <td class="text-right">{{cgst_percentage}}%</td>
                  </tr>
                  <tr>
                    <td class="text-bold">SGST (State GST)</td>
                    <td class="text-right">{{total_sgst}}</td>
                    <td class="text-right">{{sgst_percentage}}%</td>
                  </tr>
                  <tr>
                    <td class="text-bold">IGST (Integrated GST)</td>
                    <td class="text-right">{{total_igst}}</td>
                    <td class="text-right">{{igst_percentage}}%</td>
                  </tr>
                  <tr>
                    <td class="text-bold">CESS</td>
                    <td class="text-right">{{total_cess}}</td>
                    <td class="text-right">{{cess_percentage}}%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Compliance Status -->
          <div class="section">
            <h2 class="section-title"><span class="emoji">✅</span>Compliance Status</h2>
            <div class="compliance-section">
              <div class="compliance-item">
                <div class="label">GSTR-1 Filing Progress:</div>
                <div class="compliance-progress">
                  <div class="progress-bar">
                    <div class="progress-fill" style="width: {{gstr1_filing_percentage}}%"></div>
                  </div>
                </div>
                <div class="percentage">{{gstr1_filing_percentage}}%</div>
              </div>
              <div class="mb-10 text-muted">{{gstr1_filed_count}} of {{total_invoices}} transactions filed</div>
              
              <div class="compliance-item">
                <div class="label">GSTR-3B Filing Progress:</div>
                <div class="compliance-progress">
                  <div class="progress-bar">
                    <div class="progress-fill" style="width: {{gstr3b_filing_percentage}}%"></div>
                  </div>
                </div>
                <div class="percentage">{{gstr3b_filing_percentage}}%</div>
              </div>
              <div class="text-muted">{{gstr3b_filed_count}} of {{total_invoices}} transactions filed</div>
            </div>
          </div>

          <!-- Key Business Insights -->
          <div class="section">
            <h2 class="section-title"><span class="emoji">📈</span>Key Business Insights</h2>
            <div class="insights-list">
              <ul>
                <li><strong>Average Invoice Value:</strong> ₹{{avg_invoice_value}}</li>
                <li><strong>Transaction Distribution:</strong> {{intrastate_percentage}}% Intra-State, {{interstate_percentage}}% Inter-State</li>
                <li><strong>HSN Code Diversity:</strong> {{unique_hsn_codes}} unique product categories</li>
                <li><strong>Export Business:</strong> ₹{{export_value}} ({{export_percentage}}% of total)</li>
                {{#if reverse_charge_value}}
                <li><strong>Reverse Charge Transactions:</strong> ₹{{reverse_charge_value}}</li>
                {{/if}}
              </ul>
            </div>
          </div>

          <!-- Next Actions Required -->
          <div class="section">
            <h2 class="section-title"><span class="emoji">📋</span>Next Actions Required</h2>
            <div class="action-section">
              <strong>Immediate Actions:</strong>
              <ol>
                <li>Review attached detailed reports (PDF & Excel)</li>
                <li>Verify pending GSTR-1 and GSTR-3B filings</li>
                <li>Reconcile any discrepancies in tax calculations</li>
                <li>Prepare monthly GST return submissions</li>
                <li>Update customer GSTIN records if required</li>
              </ol>
            </div>
          </div>

          <!-- Attached Reports -->
          <div class="section">
            <h2 class="section-title"><span class="emoji">📎</span>Attached Reports</h2>
            <div class="attachments-section">
              <p class="mb-20">The following detailed reports are attached to this email:</p>
              <div class="attachment-item">
                <div class="attachment-icon">📄</div>
                <div class="attachment-info">
                  <div class="attachment-name">Monthly_GST_Summary_{{period}}.pdf</div>
                  <div class="attachment-description">Formatted report for review and filing</div>
                </div>
              </div>
              <div class="attachment-item">
                <div class="attachment-icon">📊</div>
                <div class="attachment-info">
                  <div class="attachment-name">GST_Data_{{period}}.xlsx</div>
                  <div class="attachment-description">Detailed Excel data with multiple analysis sheets</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="footer">
          <div class="footer-title">APEnt Tax Compliance System</div>
          <div class="footer-info">Report Generated: {{generation_timestamp}}</div>
          <div class="footer-info">Next Report: {{next_report_date}}</div>
          
          <div class="footer-divider"></div>
          
          <div class="footer-disclaimer">
            This is an automated report generated for internal compliance purposes. 
            Please contact your IT administrator if you have questions about the data accuracy or methodology.
          </div>
          
          <div class="confidentiality-notice">
            <span style="margin-right: 8px;">🔒</span>
            <strong>CONFIDENTIALITY NOTICE:</strong> This report contains sensitive financial and tax information. 
            Please handle according to company data security policies and applicable privacy regulations.
          </div>
        </div>
      </div>
    </body>
    </html>
  `,

  textContent: `
    MONTHLY GST SUMMARY REPORT
    =========================
    
    Reporting Period: {{period}}
    Generated: {{generation_timestamp}}
    
    EXECUTIVE SUMMARY
    ================
    • Total Business Value: ₹{{total_invoice_value}}
    • Total Tax Collected: ₹{{total_tax_collected}}
    • Total Invoices: {{total_invoices}}
    • Unique Customers: {{unique_customers}}
    
    TAX BREAKDOWN
    =============
    • CGST (Central GST): ₹{{total_cgst}} ({{cgst_percentage}}%)
    • SGST (State GST): ₹{{total_sgst}} ({{sgst_percentage}}%)
    • IGST (Integrated GST): ₹{{total_igst}} ({{igst_percentage}}%)
    • CESS: ₹{{total_cess}} ({{cess_percentage}}%)
    
    COMPLIANCE STATUS
    ================
    • GSTR-1 Filing: {{gstr1_filing_percentage}}% completed ({{gstr1_filed_count}}/{{total_invoices}})
    • GSTR-3B Filing: {{gstr3b_filing_percentage}}% completed ({{gstr3b_filed_count}}/{{total_invoices}})
    
    KEY BUSINESS INSIGHTS
    ====================
    • Average Invoice Value: ₹{{avg_invoice_value}}
    • Transaction Distribution: {{intrastate_percentage}}% Intra-State, {{interstate_percentage}}% Inter-State
    • HSN Code Diversity: {{unique_hsn_codes}} unique product categories
    • Export Business: ₹{{export_value}} ({{export_percentage}}% of total)
    {{#if reverse_charge_value}}
    • Reverse Charge Transactions: ₹{{reverse_charge_value}}
    {{/if}}
    
    NEXT ACTIONS REQUIRED
    ====================
    1. Review attached detailed reports (PDF & Excel)
    2. Verify pending GSTR-1 and GSTR-3B filings
    3. Reconcile any discrepancies in tax calculations
    4. Prepare monthly GST return submissions
    5. Update customer GSTIN records if required
    
    ATTACHED REPORTS
    ===============
    • Monthly_GST_Summary_{{period}}.pdf - Formatted report for review and filing
    • GST_Data_{{period}}.xlsx - Detailed Excel data with multiple analysis sheets
    
    ---
    This automated report is generated by APEnt Tax Compliance System.
    Next Report: {{next_report_date}}
    
    CONFIDENTIALITY NOTICE: This report contains sensitive financial and tax information.
    Please handle according to company data security policies.
  `,

  variables: [
    'period', 'total_invoice_value', 'total_tax_collected', 'total_invoices', 'unique_customers',
    'total_cgst', 'total_sgst', 'total_igst', 'total_cess',
    'cgst_percentage', 'sgst_percentage', 'igst_percentage', 'cess_percentage',
    'gstr1_filing_percentage', 'gstr3b_filing_percentage', 'gstr1_filed_count', 'gstr3b_filed_count',
    'avg_invoice_value', 'unique_hsn_codes', 'export_value', 'export_percentage', 'reverse_charge_value',
    'intrastate_percentage', 'interstate_percentage',
    'generation_timestamp', 'next_report_date'
  ],

  metadata: {
    businessFunction: 'tax-compliance',
    priority: 'high',
    audience: 'ca-finance-team',
    classification: 'confidential',
    retentionPeriod: '7-years'
  }
};
