/**
 * Core Report Templates
 * Pre-built templates for common business reporting needs
 */

import { ReportTemplate, ReportField, ReportFilter } from '../types';
import { createReportField, createReportFilter } from '../utils/TemplateHelpers';

export const CORE_REPORT_TEMPLATES: ReportTemplate[] = [
  // 1. GST Summary for CA
  {
    id: 'gst-summary-ca',
    name: 'GST Summary Report for CA',
    description: 'Comprehensive GST analysis for Chartered Accountants including GSTR-1, GSTR-3B reconciliation',
    category: 'tax',
    tags: ['gst', 'tax', 'ca', 'compliance'],
    isActive: true,
    dataSource: {
      type: 'database',
      config: {
        type: 'mysql',
        query: `
          SELECT 
            gst.invoice_number,
            gst.invoice_date,
            gst.customer_gstin,
            c.customer_name,
            gst.place_of_supply,
            gst.invoice_type,
            gst.taxable_amount,
            gst.cgst_amount,
            gst.sgst_amount,
            gst.igst_amount,
            gst.cess_amount,
            gst.total_tax_amount,
            gst.invoice_value,
            gst.reverse_charge,
            gst.gstr1_filed,
            gst.gstr3b_filed,
            gst.filing_status,
            CASE 
              WHEN gst.place_of_supply = ? THEN 'Intra-State' 
              ELSE 'Inter-State' 
            END as transaction_type
          FROM gst_transactions gst
          LEFT JOIN customers c ON gst.customer_gstin = c.gstin
          WHERE gst.invoice_date BETWEEN ? AND ?
            AND gst.transaction_status = 'active'
          ORDER BY gst.invoice_date DESC, gst.invoice_number
        `
      }
    },
    fields: [
      createReportField({ name: 'invoice_number', label: 'Invoice Number', type: 'string', required: true }),
      createReportField({ name: 'invoice_date', label: 'Invoice Date', type: 'date', required: true }),
      createReportField({ name: 'customer_gstin', label: 'Customer GSTIN', type: 'string' }),
      createReportField({ name: 'customer_name', label: 'Customer Name', type: 'string' }),
      createReportField({ name: 'place_of_supply', label: 'Place of Supply', type: 'string' }),
      createReportField({ name: 'transaction_type', label: 'Transaction Type', type: 'string' }),
      createReportField({ name: 'taxable_amount', label: 'Taxable Amount', type: 'currency', format: 'INR' }),
      createReportField({ name: 'cgst_amount', label: 'CGST', type: 'currency', format: 'INR' }),
      createReportField({ name: 'sgst_amount', label: 'SGST', type: 'currency', format: 'INR' }),
      createReportField({ name: 'igst_amount', label: 'IGST', type: 'currency', format: 'INR' }),
      createReportField({ name: 'cess_amount', label: 'CESS', type: 'currency', format: 'INR' }),
      createReportField({ name: 'total_tax_amount', label: 'Total Tax', type: 'currency', format: 'INR' }),
      createReportField({ name: 'invoice_value', label: 'Invoice Value', type: 'currency', format: 'INR' }),
      createReportField({ name: 'filing_status', label: 'Filing Status', type: 'string' })
    ],
    filters: [
      createReportFilter({
        field: 'invoice_date',
        operator: 'between',
        required: true,
        label: 'Period',
        defaultValue: 'current_month'
      }),
      createReportFilter({
        field: 'place_of_supply',
        operator: 'equals',
        required: false,
        label: 'State Code',
        options: [
          { value: '27', label: '27-Maharashtra' },
          { value: '06', label: '06-Haryana' },
          { value: '07', label: '07-Delhi' },
          { value: '29', label: '29-Karnataka' },
          { value: '33', label: '33-Tamil Nadu' }
        ]
      }),
      createReportFilter({
        field: 'transaction_type',
        operator: 'equals',
        required: false,
        label: 'Transaction Type',
        options: [
          { value: 'Intra-State', label: 'Intra-State (CGST+SGST)' },
          { value: 'Inter-State', label: 'Inter-State (IGST)' }
        ]
      })
    ],
    grouping: {
      enabled: true,
      fields: ['transaction_type', 'place_of_supply'],
      aggregations: [
        { field: 'taxable_amount', function: 'sum', label: 'Total Taxable Amount' },
        { field: 'cgst_amount', function: 'sum', label: 'Total CGST' },
        { field: 'sgst_amount', function: 'sum', label: 'Total SGST' },
        { field: 'igst_amount', function: 'sum', label: 'Total IGST' },
        { field: 'total_tax_amount', function: 'sum', label: 'Total Tax Collected' },
        { field: 'invoice_value', function: 'sum', label: 'Total Invoice Value' },
        { field: 'invoice_number', function: 'count', label: 'Number of Invoices' }
      ]
    },
    sorting: {
      enabled: true,
      defaultSort: [
        { field: 'invoice_date', direction: 'desc' },
        { field: 'invoice_value', direction: 'desc' }
      ]
    },
    createdBy: 'system',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01')
  },

  // 2. Top Customers by Value
  {
    id: 'top-customers-value',
    name: 'Top Customers by Value',
    description: 'Analyze top customers based on purchase value, frequency, and profitability',
    category: 'sales',
    tags: ['customers', 'revenue', 'analysis'],
    isActive: true,
    dataSource: {
      type: 'database',
      config: {
        type: 'mysql',
        query: `
          SELECT 
            c.customer_id,
            c.customer_name,
            c.customer_category,
            c.registration_date,
            c.city,
            c.state,
            c.gstin,
            COUNT(DISTINCT o.order_id) as total_orders,
            SUM(o.order_value) as total_purchase_value,
            AVG(o.order_value) as avg_order_value,
            MAX(o.order_date) as last_order_date,
            MIN(o.order_date) as first_order_date,
            DATEDIFF(NOW(), MAX(o.order_date)) as days_since_last_order,
            SUM(o.profit_margin) as total_profit,
            AVG(o.profit_margin) as avg_profit_margin,
            CASE 
              WHEN DATEDIFF(NOW(), MAX(o.order_date)) <= 30 THEN 'Active'
              WHEN DATEDIFF(NOW(), MAX(o.order_date)) <= 90 THEN 'Recent'
              ELSE 'Inactive'
            END as customer_status,
            CASE
              WHEN SUM(o.order_value) >= 1000000 THEN 'Premium'
              WHEN SUM(o.order_value) >= 500000 THEN 'Gold'
              WHEN SUM(o.order_value) >= 100000 THEN 'Silver'
              ELSE 'Bronze'
            END as customer_tier
          FROM customers c
          LEFT JOIN orders o ON c.customer_id = o.customer_id
          WHERE o.order_date BETWEEN ? AND ?
            AND o.order_status NOT IN ('cancelled', 'refunded')
          GROUP BY c.customer_id, c.customer_name, c.customer_category, 
                   c.registration_date, c.city, c.state, c.gstin
          HAVING total_purchase_value > 0
          ORDER BY total_purchase_value DESC
          LIMIT ?
        `
      }
    },
    fields: [
      { name: 'customer_name', label: 'Customer Name', type: 'string', required: true },
      { name: 'customer_category', label: 'Category', type: 'string' },
      { name: 'city', label: 'City', type: 'string' },
      { name: 'state', label: 'State', type: 'string' },
      { name: 'customer_tier', label: 'Customer Tier', type: 'string' },
      { name: 'customer_status', label: 'Status', type: 'string' },
      { name: 'total_orders', label: 'Total Orders', type: 'number' },
      { name: 'total_purchase_value', label: 'Total Purchase Value', type: 'currency', format: 'INR' },
      { name: 'avg_order_value', label: 'Avg Order Value', type: 'currency', format: 'INR' },
      { name: 'total_profit', label: 'Total Profit', type: 'currency', format: 'INR' },
      { name: 'avg_profit_margin', label: 'Avg Profit Margin %', type: 'percentage' },
      { name: 'last_order_date', label: 'Last Order Date', type: 'date' },
      { name: 'days_since_last_order', label: 'Days Since Last Order', type: 'number' }
    ],
    filters: [
      {
        field: 'order_date',
        operator: 'between',
        required: true,
        label: 'Analysis Period',
        defaultValue: 'last_12_months'
      },
      {
        field: 'limit',
        operator: 'equals',
        required: false,
        label: 'Top N Customers',
        defaultValue: 50,
        options: [
          { value: 10, label: 'Top 10' },
          { value: 25, label: 'Top 25' },
          { value: 50, label: 'Top 50' },
          { value: 100, label: 'Top 100' }
        ]
      },
      {
        field: 'customer_tier',
        operator: 'in',
        required: false,
        label: 'Customer Tier',
        options: [
          { value: 'Premium', label: 'Premium (10L+)' },
          { value: 'Gold', label: 'Gold (5L-10L)' },
          { value: 'Silver', label: 'Silver (1L-5L)' },
          { value: 'Bronze', label: 'Bronze (<1L)' }
        ]
      }
    ],
    grouping: {
      enabled: true,
      fields: ['customer_tier', 'state', 'customer_category'],
      aggregations: [
        { field: 'total_purchase_value', function: 'sum', label: 'Total Revenue' },
        { field: 'total_profit', function: 'sum', label: 'Total Profit' },
        { field: 'customer_id', function: 'count', label: 'Number of Customers' },
        { field: 'total_orders', function: 'sum', label: 'Total Orders' },
        { field: 'avg_order_value', function: 'avg', label: 'Average Order Value' }
      ]
    },
    sorting: {
      enabled: true,
      defaultSort: [
        { field: 'total_purchase_value', direction: 'desc' }
      ]
    },
    createdBy: 'system',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01')
  },

  // 3. Vendor Performance Report
  {
    id: 'vendor-performance',
    name: 'Vendor Performance Analysis',
    description: 'Comprehensive vendor performance tracking including delivery, quality, and cost metrics',
    category: 'procurement',
    tags: ['vendors', 'suppliers', 'performance', 'procurement'],
    isActive: true,
    dataSource: {
      type: 'database',
      config: {
        type: 'mysql',
        query: `
          SELECT 
            v.vendor_id,
            v.vendor_name,
            v.vendor_category,
            v.city,
            v.state,
            v.rating,
            v.payment_terms,
            COUNT(DISTINCT po.po_number) as total_pos,
            SUM(po.po_value) as total_po_value,
            AVG(po.po_value) as avg_po_value,
            COUNT(DISTINCT CASE WHEN po.delivery_status = 'on_time' THEN po.po_number END) as on_time_deliveries,
            COUNT(DISTINCT CASE WHEN po.delivery_status = 'delayed' THEN po.po_number END) as delayed_deliveries,
            COUNT(DISTINCT CASE WHEN po.quality_rating >= 4 THEN po.po_number END) as good_quality_pos,
            COUNT(DISTINCT CASE WHEN po.quality_rating < 3 THEN po.po_number END) as poor_quality_pos,
            AVG(po.quality_rating) as avg_quality_rating,
            AVG(DATEDIFF(po.actual_delivery_date, po.expected_delivery_date)) as avg_delay_days,
            SUM(po.penalty_amount) as total_penalties,
            AVG(po.discount_percentage) as avg_discount_received,
            MAX(po.po_date) as last_po_date,
            MIN(po.po_date) as first_po_date,
            ROUND((COUNT(DISTINCT CASE WHEN po.delivery_status = 'on_time' THEN po.po_number END) * 100.0 / COUNT(DISTINCT po.po_number)), 2) as on_time_delivery_percentage,
            ROUND(AVG(po.quality_rating), 2) as quality_score,
            CASE 
              WHEN AVG(po.quality_rating) >= 4.5 AND (COUNT(DISTINCT CASE WHEN po.delivery_status = 'on_time' THEN po.po_number END) * 100.0 / COUNT(DISTINCT po.po_number)) >= 90 THEN 'Excellent'
              WHEN AVG(po.quality_rating) >= 3.5 AND (COUNT(DISTINCT CASE WHEN po.delivery_status = 'on_time' THEN po.po_number END) * 100.0 / COUNT(DISTINCT po.po_number)) >= 75 THEN 'Good'
              WHEN AVG(po.quality_rating) >= 2.5 AND (COUNT(DISTINCT CASE WHEN po.delivery_status = 'on_time' THEN po.po_number END) * 100.0 / COUNT(DISTINCT po.po_number)) >= 60 THEN 'Average'
              ELSE 'Poor'
            END as performance_grade
          FROM vendors v
          LEFT JOIN purchase_orders po ON v.vendor_id = po.vendor_id
          WHERE po.po_date BETWEEN ? AND ?
            AND po.po_status NOT IN ('cancelled', 'draft')
          GROUP BY v.vendor_id, v.vendor_name, v.vendor_category, v.city, v.state, v.rating, v.payment_terms
          HAVING total_pos > 0
          ORDER BY performance_grade DESC, on_time_delivery_percentage DESC, quality_score DESC
        `
      }
    },
    fields: [
      { name: 'vendor_name', label: 'Vendor Name', type: 'string', required: true },
      { name: 'vendor_category', label: 'Category', type: 'string' },
      { name: 'city', label: 'City', type: 'string' },
      { name: 'state', label: 'State', type: 'string' },
      { name: 'performance_grade', label: 'Performance Grade', type: 'string' },
      { name: 'total_pos', label: 'Total POs', type: 'number' },
      { name: 'total_po_value', label: 'Total PO Value', type: 'currency', format: 'INR' },
      { name: 'avg_po_value', label: 'Avg PO Value', type: 'currency', format: 'INR' },
      { name: 'on_time_delivery_percentage', label: 'On-Time Delivery %', type: 'percentage' },
      { name: 'quality_score', label: 'Quality Score', type: 'number', precision: 2 },
      { name: 'avg_delay_days', label: 'Avg Delay Days', type: 'number', precision: 1 },
      { name: 'total_penalties', label: 'Total Penalties', type: 'currency', format: 'INR' },
      { name: 'avg_discount_received', label: 'Avg Discount %', type: 'percentage' },
      { name: 'last_po_date', label: 'Last PO Date', type: 'date' }
    ],
    filters: [
      {
        field: 'po_date',
        operator: 'between',
        required: true,
        label: 'Analysis Period',
        defaultValue: 'last_6_months'
      },
      {
        field: 'vendor_category',
        operator: 'equals',
        required: false,
        label: 'Vendor Category',
        options: [
          { value: 'raw_materials', label: 'Raw Materials' },
          { value: 'packaging', label: 'Packaging' },
          { value: 'services', label: 'Services' },
          { value: 'equipment', label: 'Equipment' },
          { value: 'consumables', label: 'Consumables' }
        ]
      },
      {
        field: 'performance_grade',
        operator: 'equals',
        required: false,
        label: 'Performance Grade',
        options: [
          { value: 'Excellent', label: 'Excellent' },
          { value: 'Good', label: 'Good' },
          { value: 'Average', label: 'Average' },
          { value: 'Poor', label: 'Poor' }
        ]
      }
    ],
    grouping: {
      enabled: true,
      fields: ['performance_grade', 'vendor_category', 'state'],
      aggregations: [
        { field: 'total_po_value', function: 'sum', label: 'Total Procurement Value' },
        { field: 'vendor_id', function: 'count', label: 'Number of Vendors' },
        { field: 'on_time_delivery_percentage', function: 'avg', label: 'Avg On-Time Delivery %' },
        { field: 'quality_score', function: 'avg', label: 'Avg Quality Score' },
        { field: 'total_penalties', function: 'sum', label: 'Total Penalties' }
      ]
    },
    sorting: {
      enabled: true,
      defaultSort: [
        { field: 'performance_grade', direction: 'desc' },
        { field: 'total_po_value', direction: 'desc' }
      ]
    },
    createdBy: 'system',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01')
  },

  // 4. Incentive ROI Analysis
  {
    id: 'incentive-roi-analysis',
    name: 'Incentive ROI Analysis',
    description: 'Analyze return on investment for sales incentives, bonuses, and reward programs',
    category: 'sales',
    tags: ['incentives', 'roi', 'sales', 'performance'],
    isActive: true,
    dataSource: {
      type: 'database',
      config: {
        type: 'mysql',
        query: `
          SELECT 
            i.incentive_id,
            i.incentive_name,
            i.incentive_type,
            i.start_date,
            i.end_date,
            i.target_type,
            i.target_value,
            i.total_budget,
            i.total_paid_amount,
            COUNT(DISTINCT ip.participant_id) as total_participants,
            COUNT(DISTINCT CASE WHEN ip.target_achieved = 1 THEN ip.participant_id END) as participants_achieved,
            SUM(ip.incentive_earned) as total_incentives_paid,
            SUM(ip.additional_sales_generated) as additional_sales_generated,
            SUM(ip.baseline_sales) as baseline_sales,
            SUM(ip.total_sales_during_period) as total_sales_during_period,
            AVG(ip.performance_improvement) as avg_performance_improvement,
            SUM(ip.profit_from_additional_sales) as total_additional_profit,
            ROUND((SUM(ip.profit_from_additional_sales) - SUM(ip.incentive_earned)) / SUM(ip.incentive_earned) * 100, 2) as roi_percentage,
            ROUND(SUM(ip.additional_sales_generated) / SUM(ip.incentive_earned), 2) as sales_multiplier,
            ROUND((COUNT(DISTINCT CASE WHEN ip.target_achieved = 1 THEN ip.participant_id END) * 100.0 / COUNT(DISTINCT ip.participant_id)), 2) as success_rate,
            CASE 
              WHEN (SUM(ip.profit_from_additional_sales) - SUM(ip.incentive_earned)) / SUM(ip.incentive_earned) * 100 >= 200 THEN 'Excellent'
              WHEN (SUM(ip.profit_from_additional_sales) - SUM(ip.incentive_earned)) / SUM(ip.incentive_earned) * 100 >= 100 THEN 'Good'
              WHEN (SUM(ip.profit_from_additional_sales) - SUM(ip.incentive_earned)) / SUM(ip.incentive_earned) * 100 >= 50 THEN 'Average'
              WHEN (SUM(ip.profit_from_additional_sales) - SUM(ip.incentive_earned)) / SUM(ip.incentive_earned) * 100 >= 0 THEN 'Break-even'
              ELSE 'Loss'
            END as roi_category
          FROM incentive_programs i
          LEFT JOIN incentive_participants ip ON i.incentive_id = ip.incentive_id
          WHERE i.start_date >= ? AND i.end_date <= ?
            AND i.status = 'completed'
          GROUP BY i.incentive_id, i.incentive_name, i.incentive_type, i.start_date, 
                   i.end_date, i.target_type, i.target_value, i.total_budget, i.total_paid_amount
          HAVING total_participants > 0
          ORDER BY roi_percentage DESC, total_additional_profit DESC
        `
      }
    },
    fields: [
      { name: 'incentive_name', label: 'Incentive Program', type: 'string', required: true },
      { name: 'incentive_type', label: 'Type', type: 'string' },
      { name: 'start_date', label: 'Start Date', type: 'date' },
      { name: 'end_date', label: 'End Date', type: 'date' },
      { name: 'roi_category', label: 'ROI Category', type: 'string' },
      { name: 'total_participants', label: 'Participants', type: 'number' },
      { name: 'participants_achieved', label: 'Achieved Target', type: 'number' },
      { name: 'success_rate', label: 'Success Rate %', type: 'percentage' },
      { name: 'total_budget', label: 'Total Budget', type: 'currency', format: 'INR' },
      { name: 'total_incentives_paid', label: 'Incentives Paid', type: 'currency', format: 'INR' },
      { name: 'additional_sales_generated', label: 'Additional Sales', type: 'currency', format: 'INR' },
      { name: 'total_additional_profit', label: 'Additional Profit', type: 'currency', format: 'INR' },
      { name: 'roi_percentage', label: 'ROI %', type: 'percentage' },
      { name: 'sales_multiplier', label: 'Sales Multiplier', type: 'number', precision: 2 },
      { name: 'avg_performance_improvement', label: 'Avg Performance Improvement %', type: 'percentage' }
    ],
    filters: [
      {
        field: 'period',
        operator: 'between',
        required: true,
        label: 'Analysis Period',
        defaultValue: 'last_12_months'
      },
      {
        field: 'incentive_type',
        operator: 'equals',
        required: false,
        label: 'Incentive Type',
        options: [
          { value: 'sales_bonus', label: 'Sales Bonus' },
          { value: 'target_bonus', label: 'Target Achievement Bonus' },
          { value: 'commission', label: 'Commission' },
          { value: 'reward_points', label: 'Reward Points' },
          { value: 'contest_prize', label: 'Contest Prize' }
        ]
      },
      {
        field: 'roi_category',
        operator: 'equals',
        required: false,
        label: 'ROI Category',
        options: [
          { value: 'Excellent', label: 'Excellent (200%+)' },
          { value: 'Good', label: 'Good (100-200%)' },
          { value: 'Average', label: 'Average (50-100%)' },
          { value: 'Break-even', label: 'Break-even (0-50%)' },
          { value: 'Loss', label: 'Loss (<0%)' }
        ]
      }
    ],
    grouping: {
      enabled: true,
      fields: ['roi_category', 'incentive_type'],
      aggregations: [
        { field: 'total_incentives_paid', function: 'sum', label: 'Total Investment' },
        { field: 'additional_sales_generated', function: 'sum', label: 'Total Additional Sales' },
        { field: 'total_additional_profit', function: 'sum', label: 'Total Additional Profit' },
        { field: 'roi_percentage', function: 'avg', label: 'Average ROI %' },
        { field: 'incentive_id', function: 'count', label: 'Number of Programs' },
        { field: 'total_participants', function: 'sum', label: 'Total Participants' }
      ]
    },
    sorting: {
      enabled: true,
      defaultSort: [
        { field: 'roi_percentage', direction: 'desc' }
      ]
    },
    createdBy: 'system',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01')
  },

  // 5. Write-off Reasons Frequency
  {
    id: 'writeoff-reasons-frequency',
    name: 'Write-off Reasons Frequency Analysis',
    description: 'Analyze frequency and patterns of write-offs to identify process improvements',
    category: 'finance',
    tags: ['writeoff', 'bad_debt', 'finance', 'analysis'],
    isActive: true,
    dataSource: {
      type: 'database',
      config: {
        type: 'mysql',
        query: `
          SELECT 
            wo.writeoff_reason,
            wo.writeoff_category,
            wo.department,
            COUNT(*) as frequency,
            SUM(wo.writeoff_amount) as total_amount,
            AVG(wo.writeoff_amount) as avg_amount,
            MIN(wo.writeoff_amount) as min_amount,
            MAX(wo.writeoff_amount) as max_amount,
            COUNT(DISTINCT wo.customer_id) as unique_customers,
            COUNT(DISTINCT wo.employee_id) as employees_involved,
            AVG(DATEDIFF(wo.writeoff_date, wo.original_transaction_date)) as avg_days_to_writeoff,
            ROUND((COUNT(*) * 100.0 / (SELECT COUNT(*) FROM writeoffs WHERE writeoff_date BETWEEN ? AND ?)), 2) as percentage_of_total,
            MIN(wo.writeoff_date) as first_occurrence,
            MAX(wo.writeoff_date) as last_occurrence,
            CASE 
              WHEN COUNT(*) >= 50 THEN 'High Frequency'
              WHEN COUNT(*) >= 20 THEN 'Medium Frequency'
              WHEN COUNT(*) >= 5 THEN 'Low Frequency'
              ELSE 'Rare'
            END as frequency_category,
            CASE
              WHEN SUM(wo.writeoff_amount) >= 1000000 THEN 'High Impact'
              WHEN SUM(wo.writeoff_amount) >= 500000 THEN 'Medium Impact'
              WHEN SUM(wo.writeoff_amount) >= 100000 THEN 'Low Impact'
              ELSE 'Minimal Impact'
            END as financial_impact
          FROM writeoffs wo
          WHERE wo.writeoff_date BETWEEN ? AND ?
            AND wo.status = 'approved'
          GROUP BY wo.writeoff_reason, wo.writeoff_category, wo.department
          ORDER BY frequency DESC, total_amount DESC
        `
      }
    },
    fields: [
      { name: 'writeoff_reason', label: 'Write-off Reason', type: 'string', required: true },
      { name: 'writeoff_category', label: 'Category', type: 'string' },
      { name: 'department', label: 'Department', type: 'string' },
      { name: 'frequency', label: 'Frequency', type: 'number' },
      { name: 'frequency_category', label: 'Frequency Category', type: 'string' },
      { name: 'percentage_of_total', label: '% of Total Write-offs', type: 'percentage' },
      { name: 'total_amount', label: 'Total Amount', type: 'currency', format: 'INR' },
      { name: 'avg_amount', label: 'Average Amount', type: 'currency', format: 'INR' },
      { name: 'financial_impact', label: 'Financial Impact', type: 'string' },
      { name: 'unique_customers', label: 'Unique Customers', type: 'number' },
      { name: 'employees_involved', label: 'Employees Involved', type: 'number' },
      { name: 'avg_days_to_writeoff', label: 'Avg Days to Write-off', type: 'number', precision: 1 },
      { name: 'first_occurrence', label: 'First Occurrence', type: 'date' },
      { name: 'last_occurrence', label: 'Last Occurrence', type: 'date' }
    ],
    filters: [
      {
        field: 'writeoff_date',
        operator: 'between',
        required: true,
        label: 'Analysis Period',
        defaultValue: 'last_12_months'
      },
      {
        field: 'writeoff_category',
        operator: 'equals',
        required: false,
        label: 'Write-off Category',
        options: [
          { value: 'bad_debt', label: 'Bad Debt' },
          { value: 'inventory_loss', label: 'Inventory Loss' },
          { value: 'damaged_goods', label: 'Damaged Goods' },
          { value: 'theft', label: 'Theft' },
          { value: 'obsolete_inventory', label: 'Obsolete Inventory' },
          { value: 'customer_dispute', label: 'Customer Dispute' },
          { value: 'process_error', label: 'Process Error' }
        ]
      },
      {
        field: 'department',
        operator: 'equals',
        required: false,
        label: 'Department',
        options: [
          { value: 'sales', label: 'Sales' },
          { value: 'accounts', label: 'Accounts' },
          { value: 'warehouse', label: 'Warehouse' },
          { value: 'production', label: 'Production' },
          { value: 'quality', label: 'Quality Control' }
        ]
      },
      {
        field: 'financial_impact',
        operator: 'equals',
        required: false,
        label: 'Financial Impact',
        options: [
          { value: 'High Impact', label: 'High Impact (10L+)' },
          { value: 'Medium Impact', label: 'Medium Impact (5L-10L)' },
          { value: 'Low Impact', label: 'Low Impact (1L-5L)' },
          { value: 'Minimal Impact', label: 'Minimal Impact (<1L)' }
        ]
      }
    ],
    grouping: {
      enabled: true,
      fields: ['writeoff_category', 'frequency_category', 'financial_impact', 'department'],
      aggregations: [
        { field: 'frequency', function: 'sum', label: 'Total Occurrences' },
        { field: 'total_amount', function: 'sum', label: 'Total Write-off Amount' },
        { field: 'avg_amount', function: 'avg', label: 'Average Write-off Amount' },
        { field: 'unique_customers', function: 'sum', label: 'Total Customers Affected' },
        { field: 'writeoff_reason', function: 'count', label: 'Number of Reason Types' }
      ]
    },
    sorting: {
      enabled: true,
      defaultSort: [
        { field: 'frequency', direction: 'desc' },
        { field: 'total_amount', direction: 'desc' }
      ]
    },
    createdBy: 'system',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01')
  }
];
