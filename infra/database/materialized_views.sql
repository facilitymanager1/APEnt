-- =====================================================
-- APEnt Enterprise - Business Intelligence Materialized Views
-- =====================================================
-- This file contains all materialized views for business intelligence
-- Run this after the main schema has been created
-- =====================================================

-- =====================================================
-- MATERIALIZED VIEWS FOR BUSINESS INTELLIGENCE
-- =====================================================

-- 1. Daily Closing Stock - Critical for inventory management
CREATE MATERIALIZED VIEW mv_daily_closing_stock AS
SELECT 
    ci.product_id,
    p.sku,
    p.name as product_name,
    pc.name as category_name,
    v.name as primary_vendor_name,
    CURRENT_DATE as stock_date,
    ci.current_quantity,
    ci.reserved_quantity,
    ci.available_quantity,
    ci.average_cost,
    ci.current_quantity * ci.average_cost as stock_value,
    
    -- Stock status analysis
    CASE 
        WHEN ci.current_quantity <= 0 THEN 'out_of_stock'
        WHEN ci.current_quantity <= COALESCE((p.specifications->>'reorder_level')::numeric, 10) THEN 'low_stock'
        WHEN ci.current_quantity >= COALESCE((p.specifications->>'max_stock_level')::numeric, 1000) THEN 'overstock'
        ELSE 'normal'
    END as stock_status,
    
    -- Recent movement (last 30 days)
    COALESCE(recent_in.quantity_in, 0) as recent_stock_in,
    COALESCE(recent_out.quantity_out, 0) as recent_stock_out,
    COALESCE(recent_in.quantity_in, 0) - COALESCE(recent_out.quantity_out, 0) as net_movement,
    
    -- Fast/slow moving analysis
    CASE 
        WHEN COALESCE(recent_out.quantity_out, 0) = 0 THEN 'no_movement'
        WHEN COALESCE(recent_out.quantity_out, 0) > ci.current_quantity THEN 'fast_moving'
        WHEN COALESCE(recent_out.quantity_out, 0) < (ci.current_quantity * 0.1) THEN 'slow_moving'
        ELSE 'normal_moving'
    END as movement_category,
    
    ci.last_updated,
    NOW() as materialized_at
FROM current_inventory ci
JOIN products p ON ci.product_id = p.id
LEFT JOIN product_categories pc ON p.category_id = pc.id
LEFT JOIN vendors v ON p.primary_vendor_id = v.id
LEFT JOIN (
    SELECT 
        product_id,
        SUM(quantity_change) as quantity_in
    FROM inventory_ledger 
    WHERE transaction_date >= CURRENT_DATE - INTERVAL '30 days'
      AND quantity_change > 0
    GROUP BY product_id
) recent_in ON ci.product_id = recent_in.product_id
LEFT JOIN (
    SELECT 
        product_id,
        ABS(SUM(quantity_change)) as quantity_out
    FROM inventory_ledger 
    WHERE transaction_date >= CURRENT_DATE - INTERVAL '30 days'
      AND quantity_change < 0
    GROUP BY product_id
) recent_out ON ci.product_id = recent_out.product_id
WHERE p.status = 'active';

-- Create indexes for performance
CREATE UNIQUE INDEX idx_mv_daily_closing_stock_product ON mv_daily_closing_stock(product_id);
CREATE INDEX idx_mv_daily_closing_stock_status ON mv_daily_closing_stock(stock_status);
CREATE INDEX idx_mv_daily_closing_stock_movement ON mv_daily_closing_stock(movement_category);
CREATE INDEX idx_mv_daily_closing_stock_value ON mv_daily_closing_stock(stock_value);

-- 2. Campaign ROI Analysis - Marketing effectiveness
CREATE MATERIALIZED VIEW mv_campaign_roi AS
WITH campaign_data AS (
    -- Extracting campaign info from customer metadata and invoice metadata
    SELECT DISTINCT
        COALESCE(c.metadata->>'campaign_id', i.metadata->>'campaign_id') as campaign_id,
        COALESCE(c.metadata->>'campaign_name', i.metadata->>'campaign_name') as campaign_name,
        COALESCE(c.metadata->>'campaign_type', i.metadata->>'campaign_type', 'unknown') as campaign_type,
        COALESCE((c.metadata->>'campaign_cost')::numeric, (i.metadata->>'campaign_cost')::numeric, 0) as campaign_cost
    FROM customers c
    FULL OUTER JOIN invoices i ON c.id = i.customer_id
    WHERE (c.metadata ? 'campaign_id' OR i.metadata ? 'campaign_id')
      AND COALESCE(c.metadata->>'campaign_id', i.metadata->>'campaign_id') IS NOT NULL
),
campaign_performance AS (
    SELECT 
        cd.campaign_id,
        cd.campaign_name,
        cd.campaign_type,
        cd.campaign_cost,
        
        -- Customer acquisition metrics
        COUNT(DISTINCT c.id) as customers_acquired,
        COUNT(DISTINCT CASE WHEN c.customer_since >= CURRENT_DATE - INTERVAL '90 days' THEN c.id END) as new_customers_90d,
        
        -- Revenue metrics
        COUNT(i.id) as total_orders,
        SUM(i.total_amount) as total_revenue,
        AVG(i.total_amount) as average_order_value,
        
        -- Time-based revenue
        SUM(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '30 days' THEN i.total_amount ELSE 0 END) as revenue_30d,
        SUM(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '90 days' THEN i.total_amount ELSE 0 END) as revenue_90d,
        SUM(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '365 days' THEN i.total_amount ELSE 0 END) as revenue_365d,
        
        -- Customer lifetime value estimation
        AVG(c.total_order_value) as avg_customer_lifetime_value,
        
        -- Conversion metrics
        COUNT(DISTINCT CASE WHEN i.status = 'paid' THEN i.id END) as paid_orders,
        SUM(CASE WHEN i.status = 'paid' THEN i.total_amount ELSE 0 END) as paid_revenue
        
    FROM campaign_data cd
    LEFT JOIN customers c ON c.metadata->>'campaign_id' = cd.campaign_id
    LEFT JOIN invoices i ON i.customer_id = c.id OR i.metadata->>'campaign_id' = cd.campaign_id
    GROUP BY cd.campaign_id, cd.campaign_name, cd.campaign_type, cd.campaign_cost
)
SELECT 
    campaign_id,
    campaign_name,
    campaign_type,
    campaign_cost,
    customers_acquired,
    new_customers_90d,
    total_orders,
    total_revenue,
    average_order_value,
    revenue_30d,
    revenue_90d,
    revenue_365d,
    avg_customer_lifetime_value,
    paid_orders,
    paid_revenue,
    
    -- ROI Calculations
    CASE 
        WHEN campaign_cost > 0 THEN ROUND((paid_revenue - campaign_cost) / campaign_cost * 100, 2)
        ELSE NULL 
    END as roi_percentage,
    
    CASE 
        WHEN campaign_cost > 0 THEN ROUND(paid_revenue / campaign_cost, 2)
        ELSE NULL 
    END as revenue_multiplier,
    
    CASE 
        WHEN customers_acquired > 0 THEN ROUND(campaign_cost / customers_acquired, 2)
        ELSE NULL 
    END as cost_per_acquisition,
    
    CASE 
        WHEN customers_acquired > 0 THEN ROUND(paid_revenue / customers_acquired, 2)
        ELSE NULL 
    END as revenue_per_customer,
    
    -- Performance rating
    CASE 
        WHEN campaign_cost = 0 THEN 'no_cost_data'
        WHEN (paid_revenue - campaign_cost) / NULLIF(campaign_cost, 0) > 3 THEN 'excellent'
        WHEN (paid_revenue - campaign_cost) / NULLIF(campaign_cost, 0) > 1 THEN 'good'
        WHEN (paid_revenue - campaign_cost) / NULLIF(campaign_cost, 0) > 0 THEN 'break_even'
        ELSE 'loss_making'
    END as performance_rating,
    
    NOW() as materialized_at
FROM campaign_performance
WHERE campaign_id IS NOT NULL;

-- Create indexes for campaign ROI
CREATE UNIQUE INDEX idx_mv_campaign_roi_id ON mv_campaign_roi(campaign_id);
CREATE INDEX idx_mv_campaign_roi_type ON mv_campaign_roi(campaign_type);
CREATE INDEX idx_mv_campaign_roi_performance ON mv_campaign_roi(performance_rating);
CREATE INDEX idx_mv_campaign_roi_roi ON mv_campaign_roi(roi_percentage);

-- 3. Top Bulk Buyers Analysis - Key customer identification
CREATE MATERIALIZED VIEW mv_top_bulk_buyers AS
WITH customer_metrics AS (
    SELECT 
        c.id as customer_id,
        c.customer_code,
        c.name as customer_name,
        c.customer_type,
        c.industry,
        c.assigned_sales_rep_id,
        u.first_name || ' ' || u.last_name as sales_rep_name,
        
        -- Order metrics
        COUNT(i.id) as total_orders,
        SUM(i.total_amount) as total_revenue,
        AVG(i.total_amount) as avg_order_value,
        MAX(i.total_amount) as largest_order,
        MIN(i.total_amount) as smallest_order,
        
        -- Time-based metrics
        COUNT(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '30 days' THEN 1 END) as orders_30d,
        COUNT(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '90 days' THEN 1 END) as orders_90d,
        COUNT(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '365 days' THEN 1 END) as orders_365d,
        
        SUM(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '30 days' THEN i.total_amount ELSE 0 END) as revenue_30d,
        SUM(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '90 days' THEN i.total_amount ELSE 0 END) as revenue_90d,
        SUM(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '365 days' THEN i.total_amount ELSE 0 END) as revenue_365d,
        
        -- Product diversity
        COUNT(DISTINCT ii.product_id) as unique_products_ordered,
        
        -- Payment behavior
        AVG(CASE WHEN i.due_date IS NOT NULL AND p.payment_date IS NOT NULL 
            THEN EXTRACT(days FROM p.payment_date - i.due_date) 
            ELSE NULL END) as avg_payment_delay_days,
        
        COUNT(CASE WHEN i.status = 'paid' THEN 1 END) as paid_orders,
        COUNT(CASE WHEN i.status = 'overdue' THEN 1 END) as overdue_orders,
        
        -- Recency metrics
        MAX(i.invoice_date) as last_order_date,
        EXTRACT(days FROM CURRENT_DATE - MAX(i.invoice_date)) as days_since_last_order,
        
        -- Volume indicators
        SUM(ii.quantity) as total_quantity_ordered
        
    FROM customers c
    LEFT JOIN invoices i ON c.id = i.customer_id
    LEFT JOIN invoice_items ii ON i.id = ii.invoice_id
    LEFT JOIN users u ON c.assigned_sales_rep_id = u.id
    LEFT JOIN payments p ON i.id = ANY(p.invoice_ids)
    WHERE c.status = 'active'
    GROUP BY c.id, c.customer_code, c.name, c.customer_type, c.industry, 
             c.assigned_sales_rep_id, u.first_name, u.last_name
)
SELECT 
    customer_id,
    customer_code,
    customer_name,
    customer_type,
    industry,
    assigned_sales_rep_id,
    sales_rep_name,
    total_orders,
    total_revenue,
    avg_order_value,
    largest_order,
    smallest_order,
    orders_30d,
    orders_90d,
    orders_365d,
    revenue_30d,
    revenue_90d,
    revenue_365d,
    unique_products_ordered,
    avg_payment_delay_days,
    paid_orders,
    overdue_orders,
    last_order_date,
    days_since_last_order,
    total_quantity_ordered,
    
    -- Bulk buyer indicators
    CASE 
        WHEN avg_order_value >= 50000 THEN 'enterprise'
        WHEN avg_order_value >= 10000 THEN 'bulk'
        WHEN avg_order_value >= 2000 THEN 'medium'
        ELSE 'small'
    END as buyer_category,
    
    -- Customer value score (weighted combination of metrics)
    ROUND(
        (COALESCE(revenue_365d, 0) * 0.4) + 
        (COALESCE(orders_365d, 0) * 1000 * 0.3) + 
        (COALESCE(avg_order_value, 0) * 0.2) + 
        (COALESCE(unique_products_ordered, 0) * 500 * 0.1)
    , 2) as customer_value_score,
    
    -- Loyalty indicators
    CASE 
        WHEN days_since_last_order <= 30 THEN 'highly_active'
        WHEN days_since_last_order <= 90 THEN 'active'
        WHEN days_since_last_order <= 180 THEN 'moderate'
        WHEN days_since_last_order <= 365 THEN 'low_activity'
        ELSE 'inactive'
    END as activity_level,
    
    -- Payment reliability
    CASE 
        WHEN avg_payment_delay_days IS NULL THEN 'no_data'
        WHEN avg_payment_delay_days <= 0 THEN 'early_payer'
        WHEN avg_payment_delay_days <= 5 THEN 'prompt_payer'
        WHEN avg_payment_delay_days <= 30 THEN 'acceptable'
        ELSE 'slow_payer'
    END as payment_behavior,
    
    -- Revenue trend (comparing recent vs historical)
    CASE 
        WHEN revenue_90d > 0 AND revenue_365d > revenue_90d * 4 THEN 'growing'
        WHEN revenue_90d > 0 AND revenue_365d < revenue_90d * 2 THEN 'declining'
        ELSE 'stable'
    END as revenue_trend,
    
    NOW() as materialized_at
FROM customer_metrics
WHERE total_orders > 0;

-- Create indexes for bulk buyers
CREATE UNIQUE INDEX idx_mv_top_bulk_buyers_customer ON mv_top_bulk_buyers(customer_id);
CREATE INDEX idx_mv_top_bulk_buyers_category ON mv_top_bulk_buyers(buyer_category);
CREATE INDEX idx_mv_top_bulk_buyers_value_score ON mv_top_bulk_buyers(customer_value_score DESC);
CREATE INDEX idx_mv_top_bulk_buyers_revenue ON mv_top_bulk_buyers(total_revenue DESC);
CREATE INDEX idx_mv_top_bulk_buyers_activity ON mv_top_bulk_buyers(activity_level);

-- 4. Outstanding Payments Summary - Cash flow management
CREATE MATERIALIZED VIEW mv_outstanding_payments AS
WITH payment_status AS (
    SELECT 
        i.id as invoice_id,
        i.invoice_number,
        i.customer_id,
        i.vendor_id,
        i.total_amount as invoice_amount,
        i.invoice_date,
        i.due_date,
        i.status as invoice_status,
        i.invoice_type,
        
        -- Payment allocations
        COALESCE(SUM(pa.allocated_amount), 0) as amount_paid,
        i.total_amount - COALESCE(SUM(pa.allocated_amount), 0) as outstanding_amount,
        
        -- Days calculations
        CASE 
            WHEN i.due_date IS NOT NULL THEN 
                EXTRACT(days FROM CURRENT_DATE - i.due_date)
            ELSE NULL 
        END as days_overdue,
        
        CASE 
            WHEN i.due_date IS NOT NULL THEN 
                EXTRACT(days FROM i.due_date - CURRENT_DATE)
            ELSE NULL 
        END as days_until_due,
        
        -- Latest payment info
        MAX(p.payment_date) as last_payment_date,
        COUNT(DISTINCT p.id) as payment_count
        
    FROM invoices i
    LEFT JOIN payment_allocations pa ON i.id = pa.invoice_id
    LEFT JOIN payments p ON pa.payment_id = p.id AND p.status = 'completed'
    WHERE i.status IN ('sent', 'partially_paid', 'overdue')
    GROUP BY i.id, i.invoice_number, i.customer_id, i.vendor_id, i.total_amount, 
             i.invoice_date, i.due_date, i.status, i.invoice_type
)
SELECT 
    ps.invoice_id,
    ps.invoice_number,
    ps.customer_id,
    c.name as customer_name,
    c.customer_code,
    ps.vendor_id,
    v.name as vendor_name,
    v.vendor_code,
    ps.invoice_amount,
    ps.amount_paid,
    ps.outstanding_amount,
    ps.invoice_date,
    ps.due_date,
    ps.invoice_status,
    ps.invoice_type,
    ps.days_overdue,
    ps.days_until_due,
    ps.last_payment_date,
    ps.payment_count,
    
    -- Aging buckets
    CASE 
        WHEN ps.days_overdue IS NULL THEN 'not_due'
        WHEN ps.days_overdue <= 0 THEN 'current'
        WHEN ps.days_overdue <= 30 THEN '1_30_days'
        WHEN ps.days_overdue <= 60 THEN '31_60_days'
        WHEN ps.days_overdue <= 90 THEN '61_90_days'
        WHEN ps.days_overdue <= 120 THEN '91_120_days'
        ELSE 'over_120_days'
    END as aging_bucket,
    
    -- Risk classification
    CASE 
        WHEN ps.days_overdue IS NULL OR ps.days_overdue <= 0 THEN 'low_risk'
        WHEN ps.days_overdue <= 30 THEN 'medium_risk'
        WHEN ps.days_overdue <= 90 THEN 'high_risk'
        ELSE 'critical_risk'
    END as collection_risk,
    
    -- Collection priority
    CASE 
        WHEN ps.outstanding_amount >= 100000 AND ps.days_overdue > 60 THEN 'urgent'
        WHEN ps.outstanding_amount >= 50000 AND ps.days_overdue > 30 THEN 'high'
        WHEN ps.outstanding_amount >= 10000 OR ps.days_overdue > 90 THEN 'medium'
        ELSE 'low'
    END as collection_priority,
    
    -- Payment behavior indicators
    CASE 
        WHEN ps.payment_count = 0 THEN 'no_payments'
        WHEN ps.amount_paid > 0 AND ps.outstanding_amount > 0 THEN 'partial_payments'
        ELSE 'awaiting_payment'
    END as payment_pattern,
    
    -- Customer payment history (from metadata or calculated)
    COALESCE(c.metadata->>'avg_payment_days', '0')::integer as customer_avg_payment_days,
    COALESCE(c.metadata->>'payment_reliability', 'unknown') as customer_payment_reliability,
    
    NOW() as materialized_at
FROM payment_status ps
LEFT JOIN customers c ON ps.customer_id = c.id
LEFT JOIN vendors v ON ps.vendor_id = v.id
WHERE ps.outstanding_amount > 0;

-- Create indexes for outstanding payments
CREATE UNIQUE INDEX idx_mv_outstanding_payments_invoice ON mv_outstanding_payments(invoice_id);
CREATE INDEX idx_mv_outstanding_payments_customer ON mv_outstanding_payments(customer_id);
CREATE INDEX idx_mv_outstanding_payments_aging ON mv_outstanding_payments(aging_bucket);
CREATE INDEX idx_mv_outstanding_payments_risk ON mv_outstanding_payments(collection_risk);
CREATE INDEX idx_mv_outstanding_payments_priority ON mv_outstanding_payments(collection_priority);
CREATE INDEX idx_mv_outstanding_payments_amount ON mv_outstanding_payments(outstanding_amount DESC);
CREATE INDEX idx_mv_outstanding_payments_due_date ON mv_outstanding_payments(due_date);

-- 5. Incentive Effectiveness Analysis - HR and sales performance
CREATE MATERIALIZED VIEW mv_incentive_effectiveness AS
WITH incentive_performance AS (
    SELECT 
        is_scheme.id as scheme_id,
        is_scheme.name as scheme_name,
        is_scheme.scheme_type,
        is_scheme.status as scheme_status,
        is_scheme.valid_from,
        is_scheme.valid_to,
        
        -- Participation metrics
        COUNT(DISTINCT it.beneficiary_id) as total_participants,
        COUNT(DISTINCT CASE WHEN it.trigger_date >= CURRENT_DATE - INTERVAL '30 days' 
              THEN it.beneficiary_id END) as active_participants_30d,
        COUNT(DISTINCT CASE WHEN it.trigger_date >= CURRENT_DATE - INTERVAL '90 days' 
              THEN it.beneficiary_id END) as active_participants_90d,
        
        -- Trigger metrics
        COUNT(it.id) as total_triggers,
        COUNT(CASE WHEN it.status = 'paid' THEN 1 END) as paid_triggers,
        COUNT(CASE WHEN it.status = 'pending' THEN 1 END) as pending_triggers,
        COUNT(CASE WHEN it.status = 'rejected' THEN 1 END) as rejected_triggers,
        
        -- Financial metrics
        SUM(it.calculated_amount) as total_calculated_amount,
        SUM(CASE WHEN it.status = 'paid' THEN it.calculated_amount ELSE 0 END) as total_paid_amount,
        AVG(it.calculated_amount) as avg_incentive_amount,
        MAX(it.calculated_amount) as max_incentive_amount,
        
        -- Time-based financial metrics
        SUM(CASE WHEN it.trigger_date >= CURRENT_DATE - INTERVAL '30 days' 
            THEN it.calculated_amount ELSE 0 END) as calculated_amount_30d,
        SUM(CASE WHEN it.trigger_date >= CURRENT_DATE - INTERVAL '90 days' 
            THEN it.calculated_amount ELSE 0 END) as calculated_amount_90d,
        SUM(CASE WHEN it.trigger_date >= CURRENT_DATE - INTERVAL '365 days' 
            THEN it.calculated_amount ELSE 0 END) as calculated_amount_365d,
        
        -- Performance indicators from base amounts (actual performance)
        SUM(it.base_amount) as total_base_performance,
        AVG(it.base_amount) as avg_base_performance,
        
        -- Efficiency metrics
        ROUND(AVG(it.incentive_rate) * 100, 2) as avg_incentive_rate_percent,
        
        -- Recent activity
        MAX(it.trigger_date) as last_trigger_date,
        COUNT(CASE WHEN it.trigger_date >= CURRENT_DATE - INTERVAL '7 days' THEN 1 END) as triggers_last_7_days
        
    FROM incentive_schemes is_scheme
    LEFT JOIN incentive_triggers it ON is_scheme.id = it.scheme_id
    GROUP BY is_scheme.id, is_scheme.name, is_scheme.scheme_type, is_scheme.status,
             is_scheme.valid_from, is_scheme.valid_to
),
payout_metrics AS (
    SELECT 
        scheme_id,
        COUNT(*) as total_payouts,
        SUM(net_amount) as total_payout_amount,
        AVG(net_amount) as avg_payout_amount,
        COUNT(CASE WHEN status = 'paid' THEN 1 END) as successful_payouts,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_payouts,
        AVG(EXTRACT(days FROM payment_date - created_at)) as avg_payout_processing_days
    FROM incentive_payouts
    GROUP BY scheme_id
)
SELECT 
    ip.scheme_id,
    ip.scheme_name,
    ip.scheme_type,
    ip.scheme_status,
    ip.valid_from,
    ip.valid_to,
    ip.total_participants,
    ip.active_participants_30d,
    ip.active_participants_90d,
    ip.total_triggers,
    ip.paid_triggers,
    ip.pending_triggers,
    ip.rejected_triggers,
    ip.total_calculated_amount,
    ip.total_paid_amount,
    ip.avg_incentive_amount,
    ip.max_incentive_amount,
    ip.calculated_amount_30d,
    ip.calculated_amount_90d,
    ip.calculated_amount_365d,
    ip.total_base_performance,
    ip.avg_base_performance,
    ip.avg_incentive_rate_percent,
    ip.last_trigger_date,
    ip.triggers_last_7_days,
    
    -- Payout metrics
    COALESCE(pm.total_payouts, 0) as total_payouts,
    COALESCE(pm.total_payout_amount, 0) as total_payout_amount,
    COALESCE(pm.avg_payout_amount, 0) as avg_payout_amount,
    COALESCE(pm.successful_payouts, 0) as successful_payouts,
    COALESCE(pm.failed_payouts, 0) as failed_payouts,
    COALESCE(pm.avg_payout_processing_days, 0) as avg_payout_processing_days,
    
    -- Effectiveness indicators
    CASE 
        WHEN ip.total_triggers = 0 THEN 'no_activity'
        WHEN ROUND((ip.paid_triggers::decimal / ip.total_triggers) * 100, 2) >= 90 THEN 'highly_effective'
        WHEN ROUND((ip.paid_triggers::decimal / ip.total_triggers) * 100, 2) >= 70 THEN 'effective'
        WHEN ROUND((ip.paid_triggers::decimal / ip.total_triggers) * 100, 2) >= 50 THEN 'moderately_effective'
        ELSE 'low_effectiveness'
    END as effectiveness_rating,
    
    ROUND((ip.paid_triggers::decimal / NULLIF(ip.total_triggers, 0)) * 100, 2) as trigger_success_rate,
    
    -- Participation analysis
    CASE 
        WHEN ip.active_participants_30d = 0 THEN 'inactive'
        WHEN ip.active_participants_30d < ip.total_participants * 0.3 THEN 'low_participation'
        WHEN ip.active_participants_30d < ip.total_participants * 0.7 THEN 'moderate_participation'
        ELSE 'high_participation'
    END as participation_level,
    
    -- ROI estimation (incentive cost vs performance generated)
    CASE 
        WHEN ip.total_paid_amount > 0 AND ip.total_base_performance > 0 THEN 
            ROUND((ip.total_base_performance - ip.total_paid_amount) / ip.total_paid_amount * 100, 2)
        ELSE NULL 
    END as estimated_roi_percentage,
    
    -- Trend analysis
    CASE 
        WHEN ip.calculated_amount_30d > ip.calculated_amount_90d / 3 THEN 'increasing'
        WHEN ip.calculated_amount_30d < ip.calculated_amount_90d / 4 THEN 'decreasing'
        ELSE 'stable'
    END as activity_trend,
    
    -- Scheme health
    CASE 
        WHEN ip.scheme_status != 'active' THEN 'inactive_scheme'
        WHEN ip.triggers_last_7_days = 0 THEN 'no_recent_activity'
        WHEN ip.pending_triggers > ip.paid_triggers THEN 'processing_backlog'
        WHEN ip.rejected_triggers > ip.paid_triggers * 0.2 THEN 'high_rejection_rate'
        ELSE 'healthy'
    END as scheme_health_status,
    
    NOW() as materialized_at
FROM incentive_performance ip
LEFT JOIN payout_metrics pm ON ip.scheme_id = pm.scheme_id;

-- Create indexes for incentive effectiveness
CREATE UNIQUE INDEX idx_mv_incentive_effectiveness_scheme ON mv_incentive_effectiveness(scheme_id);
CREATE INDEX idx_mv_incentive_effectiveness_type ON mv_incentive_effectiveness(scheme_type);
CREATE INDEX idx_mv_incentive_effectiveness_rating ON mv_incentive_effectiveness(effectiveness_rating);
CREATE INDEX idx_mv_incentive_effectiveness_health ON mv_incentive_effectiveness(scheme_health_status);
CREATE INDEX idx_mv_incentive_effectiveness_roi ON mv_incentive_effectiveness(estimated_roi_percentage);

-- 6. Audit Anomaly Summary - Risk management and compliance
CREATE MATERIALIZED VIEW mv_audit_anomaly_summary AS
WITH anomaly_patterns AS (
    SELECT 
        rca.id as incident_id,
        rca.incident_number,
        rca.title,
        rca.severity,
        rca.category,
        rca.subcategory,
        rca.incident_date,
        rca.detected_date,
        rca.resolved_date,
        rca.investigation_status,
        rca.impact_area,
        rca.financial_impact,
        rca.related_entity_type,
        rca.related_entity_id,
        
        -- Investigation metrics
        CASE 
            WHEN rca.resolved_date IS NOT NULL THEN 
                EXTRACT(days FROM rca.resolved_date - rca.detected_date)
            ELSE 
                EXTRACT(days FROM CURRENT_DATE - rca.detected_date)
        END as resolution_days,
        
        CASE 
            WHEN rca.detected_date > rca.incident_date THEN 
                EXTRACT(days FROM rca.detected_date - rca.incident_date)
            ELSE 0
        END as detection_delay_days,
        
        -- Root cause analysis
        jsonb_array_length(COALESCE(rca.root_causes, '[]'::jsonb)) as root_cause_count,
        jsonb_array_length(COALESCE(rca.corrective_actions, '[]'::jsonb)) as corrective_action_count,
        jsonb_array_length(COALESCE(rca.preventive_actions, '[]'::jsonb)) as preventive_action_count,
        
        -- Team involvement
        array_length(rca.investigation_team_ids, 1) as team_size,
        
        -- Tags for pattern analysis
        rca.tags
    FROM rca_logs rca
),
recent_trends AS (
    SELECT 
        category,
        COUNT(*) as incident_count_30d
    FROM rca_logs 
    WHERE incident_date >= CURRENT_DATE - INTERVAL '30 days'
    GROUP BY category
),
severity_analysis AS (
    SELECT 
        severity,
        category,
        COUNT(*) as count,
        AVG(COALESCE(financial_impact, 0)) as avg_financial_impact,
        SUM(COALESCE(financial_impact, 0)) as total_financial_impact
    FROM rca_logs
    WHERE incident_date >= CURRENT_DATE - INTERVAL '365 days'
    GROUP BY severity, category
)
SELECT 
    ap.incident_id,
    ap.incident_number,
    ap.title,
    ap.severity,
    ap.category,
    ap.subcategory,
    ap.incident_date,
    ap.detected_date,
    ap.resolved_date,
    ap.investigation_status,
    ap.impact_area,
    ap.financial_impact,
    ap.related_entity_type,
    ap.related_entity_id,
    ap.resolution_days,
    ap.detection_delay_days,
    ap.root_cause_count,
    ap.corrective_action_count,
    ap.preventive_action_count,
    ap.team_size,
    ap.tags,
    
    -- Severity scoring
    CASE ap.severity
        WHEN 'critical' THEN 4
        WHEN 'high' THEN 3
        WHEN 'medium' THEN 2
        WHEN 'low' THEN 1
        ELSE 0
    END as severity_score,
    
    -- Resolution efficiency
    CASE 
        WHEN ap.investigation_status = 'completed' AND ap.resolution_days <= 1 THEN 'very_fast'
        WHEN ap.investigation_status = 'completed' AND ap.resolution_days <= 7 THEN 'fast'
        WHEN ap.investigation_status = 'completed' AND ap.resolution_days <= 30 THEN 'normal'
        WHEN ap.investigation_status = 'completed' THEN 'slow'
        WHEN ap.resolution_days > 90 THEN 'overdue'
        ELSE 'in_progress'
    END as resolution_efficiency,
    
    -- Detection efficiency
    CASE 
        WHEN ap.detection_delay_days = 0 THEN 'immediate'
        WHEN ap.detection_delay_days <= 1 THEN 'quick'
        WHEN ap.detection_delay_days <= 7 THEN 'normal'
        WHEN ap.detection_delay_days <= 30 THEN 'delayed'
        ELSE 'very_delayed'
    END as detection_efficiency,
    
    -- Pattern risk score (higher = more concerning pattern)
    ROUND(
        (CASE ap.severity
            WHEN 'critical' THEN 4
            WHEN 'high' THEN 3
            WHEN 'medium' THEN 2
            WHEN 'low' THEN 1
            ELSE 0
        END * 25) +
        (LEAST(ap.detection_delay_days, 30) * 1.5) +
        (CASE WHEN ap.investigation_status = 'open' THEN 20 ELSE 0 END) +
        (CASE WHEN ap.resolution_days > 30 THEN 15 ELSE 0 END)
    , 2) as anomaly_risk_score,
    
    -- Category trends
    COALESCE(rt.incident_count_30d, 0) as category_incidents_30d,
    
    -- Comparative severity analysis
    COALESCE(sa.count, 0) as similar_incidents_365d,
    COALESCE(sa.avg_financial_impact, 0) as similar_avg_financial_impact,
    COALESCE(sa.total_financial_impact, 0) as similar_total_financial_impact,
    
    -- Financial impact categorization
    CASE 
        WHEN ap.financial_impact IS NULL THEN 'unknown_impact'
        WHEN ap.financial_impact = 0 THEN 'no_financial_impact'
        WHEN ap.financial_impact <= 1000 THEN 'low_impact'
        WHEN ap.financial_impact <= 10000 THEN 'medium_impact'
        WHEN ap.financial_impact <= 100000 THEN 'high_impact'
        ELSE 'critical_impact'
    END as financial_impact_category,
    
    -- Recurrence analysis
    CASE 
        WHEN rt.incident_count_30d > 3 THEN 'frequent_pattern'
        WHEN rt.incident_count_30d > 1 THEN 'recurring_pattern'
        ELSE 'isolated_incident'
    END as recurrence_pattern,
    
    -- Action completeness
    CASE 
        WHEN ap.root_cause_count = 0 THEN 'no_root_cause'
        WHEN ap.corrective_action_count = 0 THEN 'no_corrective_actions'
        WHEN ap.preventive_action_count = 0 THEN 'no_preventive_actions'
        WHEN ap.root_cause_count > 0 AND ap.corrective_action_count > 0 AND ap.preventive_action_count > 0 THEN 'complete_analysis'
        ELSE 'partial_analysis'
    END as analysis_completeness,
    
    -- Priority classification for management attention
    CASE 
        WHEN ap.severity = 'critical' AND ap.investigation_status != 'completed' THEN 'urgent_attention'
        WHEN ap.severity IN ('critical', 'high') AND ap.financial_impact > 50000 THEN 'high_priority'
        WHEN rt.incident_count_30d > 2 THEN 'pattern_review'
        WHEN ap.resolution_days > 60 AND ap.investigation_status != 'completed' THEN 'overdue_review'
        ELSE 'standard_monitoring'
    END as management_priority,
    
    NOW() as materialized_at
FROM anomaly_patterns ap
LEFT JOIN recent_trends rt ON ap.category = rt.category
LEFT JOIN severity_analysis sa ON ap.severity = sa.severity AND ap.category = sa.category;

-- Create indexes for audit anomaly summary
CREATE UNIQUE INDEX idx_mv_audit_anomaly_summary_incident ON mv_audit_anomaly_summary(incident_id);
CREATE INDEX idx_mv_audit_anomaly_summary_severity ON mv_audit_anomaly_summary(severity);
CREATE INDEX idx_mv_audit_anomaly_summary_category ON mv_audit_anomaly_summary(category);
CREATE INDEX idx_mv_audit_anomaly_summary_risk_score ON mv_audit_anomaly_summary(anomaly_risk_score DESC);
CREATE INDEX idx_mv_audit_anomaly_summary_priority ON mv_audit_anomaly_summary(management_priority);
CREATE INDEX idx_mv_audit_anomaly_summary_status ON mv_audit_anomaly_summary(investigation_status);
CREATE INDEX idx_mv_audit_anomaly_summary_date ON mv_audit_anomaly_summary(incident_date);
CREATE INDEX idx_mv_audit_anomaly_summary_financial ON mv_audit_anomaly_summary(financial_impact_category);

-- =====================================================
-- MATERIALIZED VIEW MANAGEMENT FUNCTIONS
-- =====================================================

-- Create a materialized view refresh log table
CREATE TABLE IF NOT EXISTS mv_refresh_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    view_name VARCHAR(100) NOT NULL,
    refresh_type VARCHAR(20) NOT NULL CHECK (refresh_type IN ('manual', 'scheduled', 'triggered')),
    started_at TIMESTAMP WITH TIME ZONE NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE,
    success BOOLEAN,
    error_message TEXT,
    refresh_duration_ms BIGINT,
    row_count BIGINT,
    triggered_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enhanced refresh function with logging
CREATE OR REPLACE FUNCTION refresh_materialized_view_with_log(
    view_name text, 
    refresh_type text DEFAULT 'manual',
    triggered_by_user uuid DEFAULT NULL
)
RETURNS boolean AS $$
DECLARE
    start_time TIMESTAMP WITH TIME ZONE;
    end_time TIMESTAMP WITH TIME ZONE;
    row_count BIGINT;
    log_id UUID;
    result boolean := false;
BEGIN
    start_time := clock_timestamp();
    
    -- Insert log entry
    INSERT INTO mv_refresh_log (view_name, refresh_type, started_at, triggered_by)
    VALUES (view_name, refresh_type, start_time, triggered_by_user)
    RETURNING id INTO log_id;
    
    BEGIN
        -- Refresh the materialized view
        EXECUTE format('REFRESH MATERIALIZED VIEW CONCURRENTLY %I', view_name);
        
        -- Get row count
        EXECUTE format('SELECT COUNT(*) FROM %I', view_name) INTO row_count;
        
        end_time := clock_timestamp();
        result := true;
        
        -- Update log entry with success
        UPDATE mv_refresh_log 
        SET completed_at = end_time,
            success = true,
            refresh_duration_ms = EXTRACT(MILLISECONDS FROM end_time - start_time),
            row_count = row_count
        WHERE id = log_id;
        
        RAISE NOTICE 'Successfully refreshed % (% rows) in % ms', 
                     view_name, row_count,
                     EXTRACT(MILLISECONDS FROM end_time - start_time);
                     
    EXCEPTION
        WHEN OTHERS THEN
            end_time := clock_timestamp();
            
            -- Update log entry with failure
            UPDATE mv_refresh_log 
            SET completed_at = end_time,
                success = false,
                error_message = SQLERRM,
                refresh_duration_ms = EXTRACT(MILLISECONDS FROM end_time - start_time)
            WHERE id = log_id;
            
            RAISE WARNING 'Failed to refresh materialized view %: %', view_name, SQLERRM;
            result := false;
    END;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Scheduled refresh function for automation
CREATE OR REPLACE FUNCTION refresh_business_intelligence_views()
RETURNS void AS $$
BEGIN
    -- Refresh views in order of dependency and importance
    PERFORM refresh_materialized_view_with_log('mv_daily_closing_stock', 'scheduled');
    PERFORM refresh_materialized_view_with_log('mv_outstanding_payments', 'scheduled');
    PERFORM refresh_materialized_view_with_log('mv_top_bulk_buyers', 'scheduled');
    PERFORM refresh_materialized_view_with_log('mv_campaign_roi', 'scheduled');
    PERFORM refresh_materialized_view_with_log('mv_incentive_effectiveness', 'scheduled');
    PERFORM refresh_materialized_view_with_log('mv_audit_anomaly_summary', 'scheduled');
END;
$$ LANGUAGE plpgsql;

-- Create indexes for the refresh log
CREATE INDEX IF NOT EXISTS idx_mv_refresh_log_view_name ON mv_refresh_log(view_name);
CREATE INDEX IF NOT EXISTS idx_mv_refresh_log_started_at ON mv_refresh_log(started_at);
CREATE INDEX IF NOT EXISTS idx_mv_refresh_log_success ON mv_refresh_log(success);

-- =====================================================
-- USAGE EXAMPLES AND SAMPLE QUERIES
-- =====================================================

/*
-- Example queries to use these materialized views:

-- 1. Daily Stock Report - Critical inventory items
SELECT 
    product_name,
    current_quantity,
    stock_value,
    stock_status,
    movement_category
FROM mv_daily_closing_stock 
WHERE stock_status IN ('out_of_stock', 'low_stock', 'overstock')
ORDER BY stock_value DESC;

-- 2. Top performing marketing campaigns
SELECT 
    campaign_name,
    campaign_type,
    roi_percentage,
    revenue_multiplier,
    customers_acquired,
    total_revenue
FROM mv_campaign_roi 
WHERE performance_rating IN ('excellent', 'good')
ORDER BY roi_percentage DESC;

-- 3. VIP customers requiring attention
SELECT 
    customer_name,
    buyer_category,
    customer_value_score,
    total_revenue,
    activity_level,
    payment_behavior
FROM mv_top_bulk_buyers 
WHERE buyer_category IN ('enterprise', 'bulk') 
  AND activity_level IN ('highly_active', 'active')
ORDER BY customer_value_score DESC;

-- 4. Critical outstanding payments
SELECT 
    customer_name,
    invoice_number,
    outstanding_amount,
    days_overdue,
    collection_risk,
    collection_priority
FROM mv_outstanding_payments 
WHERE collection_priority IN ('urgent', 'high')
ORDER BY outstanding_amount DESC;

-- 5. Incentive scheme performance
SELECT 
    scheme_name,
    scheme_type,
    effectiveness_rating,
    estimated_roi_percentage,
    total_participants,
    trigger_success_rate
FROM mv_incentive_effectiveness 
WHERE scheme_status = 'active'
ORDER BY estimated_roi_percentage DESC;

-- 6. Critical audit issues requiring attention
SELECT 
    incident_number,
    title,
    severity,
    category,
    anomaly_risk_score,
    management_priority,
    financial_impact
FROM mv_audit_anomaly_summary 
WHERE management_priority IN ('urgent_attention', 'high_priority')
ORDER BY anomaly_risk_score DESC;

-- Refresh all views manually:
SELECT refresh_business_intelligence_views();

-- Check refresh status:
SELECT * FROM mv_refresh_log 
ORDER BY started_at DESC 
LIMIT 10;
*/
