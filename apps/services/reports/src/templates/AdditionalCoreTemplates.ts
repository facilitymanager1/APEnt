/**
 * Additional Core Report Templates - Part 2
 * Referral Integrity and Overdue Payments Reports
 */

import { ReportTemplate } from '../types';

export const ADDITIONAL_CORE_TEMPLATES: ReportTemplate[] = [
  // 6. Referral Integrity Report
  {
    id: 'referral-integrity-report',
    name: 'Referral Integrity Analysis',
    description: 'Monitor referral program integrity, detect fraudulent patterns, and analyze referral effectiveness',
    category: 'crm',
    tags: ['referrals', 'integrity', 'fraud_detection', 'crm'],
    isActive: true,
    dataSource: {
      type: 'database',
      config: {
        type: 'mysql',
        query: `
          SELECT 
            r.referral_id,
            r.referral_code,
            r.referrer_customer_id,
            rc.customer_name as referrer_name,
            rc.email as referrer_email,
            rc.phone as referrer_phone,
            r.referred_customer_id,
            rfd.customer_name as referred_name,
            rfd.email as referred_email,
            rfd.phone as referred_phone,
            r.referral_date,
            r.conversion_date,
            r.referral_value,
            r.commission_paid,
            r.commission_rate,
            r.status as referral_status,
            DATEDIFF(r.conversion_date, r.referral_date) as days_to_conversion,
            -- Integrity Checks
            CASE WHEN rc.email = rfd.email THEN 'Same Email' ELSE 'Different Email' END as email_match,
            CASE WHEN rc.phone = rfd.phone THEN 'Same Phone' ELSE 'Different Phone' END as phone_match,
            CASE WHEN rc.address = rfd.address THEN 'Same Address' ELSE 'Different Address' END as address_match,
            CASE 
              WHEN rc.ip_address = rfd.ip_address THEN 'Same IP' 
              WHEN SUBSTRING(rc.ip_address, 1, LOCATE('.', rc.ip_address, LOCATE('.', rc.ip_address) + 1) - 1) = 
                   SUBSTRING(rfd.ip_address, 1, LOCATE('.', rfd.ip_address, LOCATE('.', rfd.ip_address) + 1) - 1) THEN 'Similar IP'
              ELSE 'Different IP' 
            END as ip_match,
            -- Suspicious Activity Indicators
            (CASE WHEN rc.email = rfd.email THEN 1 ELSE 0 END +
             CASE WHEN rc.phone = rfd.phone THEN 1 ELSE 0 END +
             CASE WHEN rc.address = rfd.address THEN 1 ELSE 0 END +
             CASE WHEN rc.ip_address = rfd.ip_address THEN 1 ELSE 0 END) as suspicious_score,
            -- Referrer Activity Analysis
            (SELECT COUNT(*) FROM referrals r2 WHERE r2.referrer_customer_id = r.referrer_customer_id 
             AND r2.referral_date BETWEEN ? AND ?) as referrer_total_referrals,
            (SELECT COUNT(*) FROM referrals r2 WHERE r2.referrer_customer_id = r.referrer_customer_id 
             AND r2.status = 'converted' AND r2.referral_date BETWEEN ? AND ?) as referrer_successful_referrals,
            (SELECT SUM(r2.commission_paid) FROM referrals r2 WHERE r2.referrer_customer_id = r.referrer_customer_id 
             AND r2.referral_date BETWEEN ? AND ?) as referrer_total_commission,
            -- Timing Analysis
            CASE 
              WHEN DATEDIFF(r.conversion_date, r.referral_date) <= 1 THEN 'Very Fast'
              WHEN DATEDIFF(r.conversion_date, r.referral_date) <= 7 THEN 'Fast'
              WHEN DATEDIFF(r.conversion_date, r.referral_date) <= 30 THEN 'Normal'
              ELSE 'Slow'
            END as conversion_speed,
            -- Risk Assessment
            CASE 
              WHEN ((CASE WHEN rc.email = rfd.email THEN 1 ELSE 0 END +
                     CASE WHEN rc.phone = rfd.phone THEN 1 ELSE 0 END +
                     CASE WHEN rc.address = rfd.address THEN 1 ELSE 0 END +
                     CASE WHEN rc.ip_address = rfd.ip_address THEN 1 ELSE 0 END) >= 3) THEN 'High Risk'
              WHEN ((CASE WHEN rc.email = rfd.email THEN 1 ELSE 0 END +
                     CASE WHEN rc.phone = rfd.phone THEN 1 ELSE 0 END +
                     CASE WHEN rc.address = rfd.address THEN 1 ELSE 0 END +
                     CASE WHEN rc.ip_address = rfd.ip_address THEN 1 ELSE 0 END) >= 2) THEN 'Medium Risk'
              WHEN ((CASE WHEN rc.email = rfd.email THEN 1 ELSE 0 END +
                     CASE WHEN rc.phone = rfd.phone THEN 1 ELSE 0 END +
                     CASE WHEN rc.address = rfd.address THEN 1 ELSE 0 END +
                     CASE WHEN rc.ip_address = rfd.ip_address THEN 1 ELSE 0 END) >= 1) THEN 'Low Risk'
              ELSE 'No Risk'
            END as risk_level
          FROM referrals r
          LEFT JOIN customers rc ON r.referrer_customer_id = rc.customer_id
          LEFT JOIN customers rfd ON r.referred_customer_id = rfd.customer_id
          WHERE r.referral_date BETWEEN ? AND ?
          ORDER BY suspicious_score DESC, referral_date DESC
        `
      }
    },
    fields: [
      { name: 'referral_code', label: 'Referral Code', type: 'string', required: true },
      { name: 'referrer_name', label: 'Referrer Name', type: 'string' },
      { name: 'referred_name', label: 'Referred Customer', type: 'string' },
      { name: 'referral_date', label: 'Referral Date', type: 'date' },
      { name: 'conversion_date', label: 'Conversion Date', type: 'date' },
      { name: 'referral_status', label: 'Status', type: 'string' },
      { name: 'risk_level', label: 'Risk Level', type: 'string' },
      { name: 'suspicious_score', label: 'Suspicious Score', type: 'number' },
      { name: 'email_match', label: 'Email Match', type: 'string' },
      { name: 'phone_match', label: 'Phone Match', type: 'string' },
      { name: 'ip_match', label: 'IP Match', type: 'string' },
      { name: 'days_to_conversion', label: 'Days to Conversion', type: 'number' },
      { name: 'conversion_speed', label: 'Conversion Speed', type: 'string' },
      { name: 'referral_value', label: 'Referral Value', type: 'currency', format: 'INR' },
      { name: 'commission_paid', label: 'Commission Paid', type: 'currency', format: 'INR' },
      { name: 'referrer_total_referrals', label: 'Referrer Total Referrals', type: 'number' },
      { name: 'referrer_successful_referrals', label: 'Referrer Successful Referrals', type: 'number' },
      { name: 'referrer_total_commission', label: 'Referrer Total Commission', type: 'currency', format: 'INR' }
    ],
    filters: [
      {
        field: 'referral_date',
        operator: 'between',
        required: true,
        label: 'Analysis Period',
        defaultValue: 'last_6_months'
      },
      {
        field: 'risk_level',
        operator: 'equals',
        required: false,
        label: 'Risk Level',
        options: [
          { value: 'High Risk', label: 'High Risk (3+ matches)' },
          { value: 'Medium Risk', label: 'Medium Risk (2 matches)' },
          { value: 'Low Risk', label: 'Low Risk (1 match)' },
          { value: 'No Risk', label: 'No Risk (0 matches)' }
        ]
      },
      {
        field: 'referral_status',
        operator: 'equals',
        required: false,
        label: 'Referral Status',
        options: [
          { value: 'pending', label: 'Pending' },
          { value: 'converted', label: 'Converted' },
          { value: 'expired', label: 'Expired' },
          { value: 'rejected', label: 'Rejected' }
        ]
      },
      {
        field: 'conversion_speed',
        operator: 'equals',
        required: false,
        label: 'Conversion Speed',
        options: [
          { value: 'Very Fast', label: 'Very Fast (≤1 day)' },
          { value: 'Fast', label: 'Fast (2-7 days)' },
          { value: 'Normal', label: 'Normal (8-30 days)' },
          { value: 'Slow', label: 'Slow (>30 days)' }
        ]
      }
    ],
    grouping: {
      enabled: true,
      fields: ['risk_level', 'conversion_speed', 'referral_status'],
      aggregations: [
        { field: 'referral_id', function: 'count', label: 'Total Referrals' },
        { field: 'referral_value', function: 'sum', label: 'Total Referral Value' },
        { field: 'commission_paid', function: 'sum', label: 'Total Commission Paid' },
        { field: 'suspicious_score', function: 'avg', label: 'Average Suspicious Score' },
        { field: 'days_to_conversion', function: 'avg', label: 'Average Days to Conversion' }
      ]
    },
    sorting: {
      enabled: true,
      defaultSort: [
        { field: 'suspicious_score', direction: 'desc' },
        { field: 'referral_date', direction: 'desc' }
      ]
    },
    createdBy: 'system',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01')
  },

  // 7. Overdue Payments Report
  {
    id: 'overdue-payments-analysis',
    name: 'Overdue Payments Analysis',
    description: 'Comprehensive analysis of overdue payments with aging, collection insights, and risk assessment',
    category: 'finance',
    tags: ['overdue', 'collections', 'accounts_receivable', 'aging'],
    isActive: true,
    dataSource: {
      type: 'database',
      config: {
        type: 'mysql',
        query: `
          SELECT 
            ar.invoice_id,
            ar.invoice_number,
            ar.invoice_date,
            ar.due_date,
            ar.customer_id,
            c.customer_name,
            c.customer_category,
            c.credit_limit,
            c.city,
            c.state,
            c.payment_terms,
            ar.invoice_amount,
            ar.paid_amount,
            (ar.invoice_amount - ar.paid_amount) as outstanding_amount,
            DATEDIFF(CURDATE(), ar.due_date) as days_overdue,
            ar.payment_status,
            ar.collection_efforts,
            ar.last_followup_date,
            ar.next_action_date,
            ar.assigned_collector,
            -- Aging Buckets
            CASE 
              WHEN DATEDIFF(CURDATE(), ar.due_date) <= 30 THEN '0-30 Days'
              WHEN DATEDIFF(CURDATE(), ar.due_date) <= 60 THEN '31-60 Days'
              WHEN DATEDIFF(CURDATE(), ar.due_date) <= 90 THEN '61-90 Days'
              WHEN DATEDIFF(CURDATE(), ar.due_date) <= 120 THEN '91-120 Days'
              ELSE '120+ Days'
            END as aging_bucket,
            -- Risk Assessment
            CASE 
              WHEN DATEDIFF(CURDATE(), ar.due_date) >= 120 THEN 'High Risk'
              WHEN DATEDIFF(CURDATE(), ar.due_date) >= 60 THEN 'Medium Risk'
              WHEN DATEDIFF(CURDATE(), ar.due_date) >= 30 THEN 'Low Risk'
              ELSE 'Current'
            END as collection_risk,
            -- Customer Analysis
            (SELECT COUNT(*) FROM accounts_receivable ar2 
             WHERE ar2.customer_id = ar.customer_id AND ar2.payment_status = 'overdue') as customer_overdue_count,
            (SELECT SUM(ar2.invoice_amount - ar2.paid_amount) FROM accounts_receivable ar2 
             WHERE ar2.customer_id = ar.customer_id AND ar2.payment_status = 'overdue') as customer_total_overdue,
            (SELECT AVG(DATEDIFF(ar2.payment_date, ar2.due_date)) FROM accounts_receivable ar2 
             WHERE ar2.customer_id = ar.customer_id AND ar2.payment_status = 'paid') as customer_avg_delay_days,
            -- Collection Efficiency
            CASE 
              WHEN ar.collection_efforts = 0 THEN 'No Action'
              WHEN ar.collection_efforts <= 2 THEN 'Initial Contact'
              WHEN ar.collection_efforts <= 5 THEN 'Active Follow-up'
              ELSE 'Intensive Collection'
            END as collection_stage,
            -- Interest/Penalty Calculation
            ROUND(((ar.invoice_amount - ar.paid_amount) * 0.24 * DATEDIFF(CURDATE(), ar.due_date) / 365), 2) as penalty_amount,
            -- Credit Utilization
            ROUND(((SELECT SUM(ar2.invoice_amount - ar2.paid_amount) FROM accounts_receivable ar2 
                    WHERE ar2.customer_id = ar.customer_id AND ar2.payment_status IN ('pending', 'overdue')) 
                   / c.credit_limit * 100), 2) as credit_utilization_percentage
          FROM accounts_receivable ar
          LEFT JOIN customers c ON ar.customer_id = c.customer_id
          WHERE ar.payment_status IN ('overdue', 'pending')
            AND ar.due_date < CURDATE()
            AND (ar.invoice_amount - ar.paid_amount) > 0
            AND ar.invoice_date >= ?
          ORDER BY days_overdue DESC, outstanding_amount DESC
        `
      }
    },
    fields: [
      { name: 'invoice_number', label: 'Invoice Number', type: 'string', required: true },
      { name: 'invoice_date', label: 'Invoice Date', type: 'date' },
      { name: 'due_date', label: 'Due Date', type: 'date' },
      { name: 'customer_name', label: 'Customer Name', type: 'string' },
      { name: 'customer_category', label: 'Category', type: 'string' },
      { name: 'city', label: 'City', type: 'string' },
      { name: 'state', label: 'State', type: 'string' },
      { name: 'aging_bucket', label: 'Aging Bucket', type: 'string' },
      { name: 'collection_risk', label: 'Risk Level', type: 'string' },
      { name: 'days_overdue', label: 'Days Overdue', type: 'number' },
      { name: 'invoice_amount', label: 'Invoice Amount', type: 'currency', format: 'INR' },
      { name: 'paid_amount', label: 'Paid Amount', type: 'currency', format: 'INR' },
      { name: 'outstanding_amount', label: 'Outstanding Amount', type: 'currency', format: 'INR' },
      { name: 'penalty_amount', label: 'Penalty Amount', type: 'currency', format: 'INR' },
      { name: 'collection_stage', label: 'Collection Stage', type: 'string' },
      { name: 'collection_efforts', label: 'Follow-up Count', type: 'number' },
      { name: 'assigned_collector', label: 'Assigned Collector', type: 'string' },
      { name: 'customer_overdue_count', label: 'Customer Overdue Count', type: 'number' },
      { name: 'customer_total_overdue', label: 'Customer Total Overdue', type: 'currency', format: 'INR' },
      { name: 'credit_utilization_percentage', label: 'Credit Utilization %', type: 'percentage' }
    ],
    filters: [
      {
        field: 'invoice_date',
        operator: 'gte',
        required: true,
        label: 'Invoice From Date',
        defaultValue: '6_months_ago'
      },
      {
        field: 'aging_bucket',
        operator: 'equals',
        required: false,
        label: 'Aging Bucket',
        options: [
          { value: '0-30 Days', label: '0-30 Days' },
          { value: '31-60 Days', label: '31-60 Days' },
          { value: '61-90 Days', label: '61-90 Days' },
          { value: '91-120 Days', label: '91-120 Days' },
          { value: '120+ Days', label: '120+ Days' }
        ]
      },
      {
        field: 'collection_risk',
        operator: 'equals',
        required: false,
        label: 'Collection Risk',
        options: [
          { value: 'High Risk', label: 'High Risk (120+ days)' },
          { value: 'Medium Risk', label: 'Medium Risk (60-119 days)' },
          { value: 'Low Risk', label: 'Low Risk (30-59 days)' }
        ]
      },
      {
        field: 'customer_category',
        operator: 'equals',
        required: false,
        label: 'Customer Category',
        options: [
          { value: 'enterprise', label: 'Enterprise' },
          { value: 'corporate', label: 'Corporate' },
          { value: 'sme', label: 'SME' },
          { value: 'individual', label: 'Individual' }
        ]
      },
      {
        field: 'collection_stage',
        operator: 'equals',
        required: false,
        label: 'Collection Stage',
        options: [
          { value: 'No Action', label: 'No Action Taken' },
          { value: 'Initial Contact', label: 'Initial Contact (1-2 attempts)' },
          { value: 'Active Follow-up', label: 'Active Follow-up (3-5 attempts)' },
          { value: 'Intensive Collection', label: 'Intensive Collection (5+ attempts)' }
        ]
      }
    ],
    grouping: {
      enabled: true,
      fields: ['aging_bucket', 'collection_risk', 'customer_category', 'state', 'assigned_collector'],
      aggregations: [
        { field: 'outstanding_amount', function: 'sum', label: 'Total Outstanding' },
        { field: 'penalty_amount', function: 'sum', label: 'Total Penalty' },
        { field: 'invoice_id', function: 'count', label: 'Number of Invoices' },
        { field: 'customer_id', function: 'count_distinct', label: 'Unique Customers' },
        { field: 'days_overdue', function: 'avg', label: 'Average Days Overdue' },
        { field: 'collection_efforts', function: 'avg', label: 'Average Collection Efforts' }
      ]
    },
    sorting: {
      enabled: true,
      defaultSort: [
        { field: 'days_overdue', direction: 'desc' },
        { field: 'outstanding_amount', direction: 'desc' }
      ]
    },
    createdBy: 'system',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01')
  }
];

// Combined export of all core templates
export const ALL_CORE_TEMPLATES = [
  ...CORE_REPORT_TEMPLATES,
  ...ADDITIONAL_CORE_TEMPLATES
];
