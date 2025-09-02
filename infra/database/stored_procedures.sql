-- =====================================================
-- APEnt Enterprise - Stored Procedures and Triggers
-- =====================================================
-- Comprehensive audit logging, customer health scoring, and incentive clawback management
-- Run this after the main schema has been created
-- =====================================================

-- =====================================================
-- AUDIT LOGGING SYSTEM
-- =====================================================

-- Enhanced audit log table for comprehensive tracking
CREATE TABLE IF NOT EXISTS audit_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    audit_type VARCHAR(50) NOT NULL CHECK (audit_type IN ('write_off', 'referral_modification', 'incentive_clawback', 'payment_adjustment', 'credit_limit_change', 'status_change', 'batch_job')),
    entity_type VARCHAR(50) NOT NULL, -- 'invoice', 'customer', 'incentive_trigger', etc.
    entity_id UUID NOT NULL,
    entity_reference VARCHAR(100), -- Human-readable reference (invoice number, customer code, etc.)
    
    -- Change tracking
    action_type VARCHAR(20) NOT NULL CHECK (action_type IN ('INSERT', 'UPDATE', 'DELETE', 'WRITE_OFF', 'REVERSE')),
    old_values JSONB DEFAULT '{}',
    new_values JSONB DEFAULT '{}',
    changed_fields TEXT[],
    
    -- Financial impact
    financial_amount DECIMAL(15,2),
    financial_impact_type VARCHAR(50), -- 'revenue_loss', 'cost_increase', 'recovery', etc.
    currency VARCHAR(3) DEFAULT 'INR',
    
    -- Business context
    reason_code VARCHAR(50),
    reason_description TEXT,
    business_justification TEXT,
    impact_assessment TEXT,
    
    -- Approval workflow
    requires_approval BOOLEAN DEFAULT false,
    approval_status VARCHAR(50) DEFAULT 'auto_approved' CHECK (approval_status IN ('pending', 'approved', 'rejected', 'auto_approved')),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    approval_notes TEXT,
    
    -- Risk and compliance
    risk_level VARCHAR(20) DEFAULT 'low' CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
    compliance_flags TEXT[],
    regulatory_requirements TEXT[],
    
    -- Traceability
    initiated_by UUID NOT NULL REFERENCES users(id),
    initiated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    source_system VARCHAR(50) DEFAULT 'apent_core',
    correlation_id UUID, -- Links related audit entries
    parent_audit_id UUID REFERENCES audit_history(id), -- For reversals/corrections
    
    -- Metadata
    additional_context JSONB DEFAULT '{}',
    tags TEXT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for audit history
CREATE INDEX IF NOT EXISTS idx_audit_history_type ON audit_history(audit_type);
CREATE INDEX IF NOT EXISTS idx_audit_history_entity ON audit_history(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_history_initiated_by ON audit_history(initiated_by);
CREATE INDEX IF NOT EXISTS idx_audit_history_initiated_at ON audit_history(initiated_at);
CREATE INDEX IF NOT EXISTS idx_audit_history_approval_status ON audit_history(approval_status);
CREATE INDEX IF NOT EXISTS idx_audit_history_risk_level ON audit_history(risk_level);
CREATE INDEX IF NOT EXISTS idx_audit_history_correlation ON audit_history(correlation_id);
CREATE INDEX IF NOT EXISTS idx_audit_history_financial_amount ON audit_history(financial_amount);

-- Function to log audit events
CREATE OR REPLACE FUNCTION log_audit_event(
    p_audit_type VARCHAR(50),
    p_entity_type VARCHAR(50),
    p_entity_id UUID,
    p_entity_reference VARCHAR(100),
    p_action_type VARCHAR(20),
    p_old_values JSONB DEFAULT '{}',
    p_new_values JSONB DEFAULT '{}',
    p_financial_amount DECIMAL(15,2) DEFAULT NULL,
    p_financial_impact_type VARCHAR(50) DEFAULT NULL,
    p_reason_code VARCHAR(50) DEFAULT NULL,
    p_reason_description TEXT DEFAULT NULL,
    p_business_justification TEXT DEFAULT NULL,
    p_initiated_by UUID DEFAULT NULL,
    p_requires_approval BOOLEAN DEFAULT false,
    p_risk_level VARCHAR(20) DEFAULT 'low',
    p_additional_context JSONB DEFAULT '{}',
    p_correlation_id UUID DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    audit_id UUID;
    changed_fields TEXT[] := '{}';
    field_key TEXT;
    approval_status VARCHAR(50) := 'auto_approved';
BEGIN
    -- Generate correlation ID if not provided
    IF p_correlation_id IS NULL THEN
        p_correlation_id := uuid_generate_v4();
    END IF;
    
    -- Determine changed fields by comparing old and new values
    IF p_old_values != '{}' AND p_new_values != '{}' THEN
        FOR field_key IN SELECT key FROM jsonb_each(p_new_values)
        LOOP
            IF p_old_values->>field_key IS DISTINCT FROM p_new_values->>field_key THEN
                changed_fields := array_append(changed_fields, field_key);
            END IF;
        END LOOP;
    END IF;
    
    -- Set approval status based on requirements
    IF p_requires_approval THEN
        approval_status := 'pending';
    END IF;
    
    -- Insert audit record
    INSERT INTO audit_history (
        audit_type, entity_type, entity_id, entity_reference, action_type,
        old_values, new_values, changed_fields, financial_amount, financial_impact_type,
        reason_code, reason_description, business_justification, requires_approval,
        approval_status, risk_level, initiated_by, correlation_id, additional_context
    ) VALUES (
        p_audit_type, p_entity_type, p_entity_id, p_entity_reference, p_action_type,
        p_old_values, p_new_values, changed_fields, p_financial_amount, p_financial_impact_type,
        p_reason_code, p_reason_description, p_business_justification, p_requires_approval,
        approval_status, p_risk_level, p_initiated_by, p_correlation_id, p_additional_context
    ) RETURNING id INTO audit_id;
    
    -- Log the audit creation
    RAISE NOTICE 'Audit event logged: % for %:% (ID: %)', p_audit_type, p_entity_type, p_entity_reference, audit_id;
    
    RETURN audit_id;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- INVOICE WRITE-OFF PROCEDURES
-- =====================================================

-- Stored procedure for invoice write-offs
CREATE OR REPLACE FUNCTION process_invoice_writeoff(
    p_invoice_id UUID,
    p_writeoff_amount DECIMAL(15,2),
    p_reason_code VARCHAR(50),
    p_reason_description TEXT,
    p_business_justification TEXT,
    p_initiated_by UUID
)
RETURNS UUID AS $$
DECLARE
    invoice_record RECORD;
    audit_id UUID;
    old_values JSONB;
    new_values JSONB;
    correlation_id UUID := uuid_generate_v4();
BEGIN
    -- Get current invoice details
    SELECT * INTO invoice_record FROM invoices WHERE id = p_invoice_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invoice not found: %', p_invoice_id;
    END IF;
    
    -- Validate write-off amount
    IF p_writeoff_amount <= 0 OR p_writeoff_amount > invoice_record.total_amount THEN
        RAISE EXCEPTION 'Invalid write-off amount: %. Must be between 0 and %', 
                        p_writeoff_amount, invoice_record.total_amount;
    END IF;
    
    -- Prepare audit values
    old_values := jsonb_build_object(
        'status', invoice_record.status,
        'total_amount', invoice_record.total_amount,
        'writeoff_amount', COALESCE(invoice_record.metadata->>'writeoff_amount', '0')
    );
    
    new_values := jsonb_build_object(
        'status', CASE 
            WHEN p_writeoff_amount = invoice_record.total_amount THEN 'written_off'
            ELSE 'partially_written_off'
        END,
        'total_amount', invoice_record.total_amount,
        'writeoff_amount', p_writeoff_amount
    );
    
    -- Log the write-off audit event
    audit_id := log_audit_event(
        p_audit_type := 'write_off',
        p_entity_type := 'invoice',
        p_entity_id := p_invoice_id,
        p_entity_reference := invoice_record.invoice_number,
        p_action_type := 'WRITE_OFF',
        p_old_values := old_values,
        p_new_values := new_values,
        p_financial_amount := p_writeoff_amount,
        p_financial_impact_type := 'revenue_loss',
        p_reason_code := p_reason_code,
        p_reason_description := p_reason_description,
        p_business_justification := p_business_justification,
        p_initiated_by := p_initiated_by,
        p_requires_approval := CASE WHEN p_writeoff_amount > 10000 THEN true ELSE false END,
        p_risk_level := CASE 
            WHEN p_writeoff_amount > 50000 THEN 'critical'
            WHEN p_writeoff_amount > 10000 THEN 'high'
            WHEN p_writeoff_amount > 1000 THEN 'medium'
            ELSE 'low'
        END,
        p_correlation_id := correlation_id
    );
    
    -- Update the invoice
    UPDATE invoices 
    SET 
        status = CASE 
            WHEN p_writeoff_amount = total_amount THEN 'written_off'
            ELSE 'partially_written_off'
        END,
        metadata = metadata || jsonb_build_object(
            'writeoff_amount', p_writeoff_amount,
            'writeoff_date', NOW(),
            'writeoff_reason', p_reason_code,
            'writeoff_audit_id', audit_id
        ),
        updated_at = NOW(),
        updated_by = p_initiated_by
    WHERE id = p_invoice_id;
    
    -- Create a corresponding journal entry or accounting record
    INSERT INTO audit_history (
        audit_type, entity_type, entity_id, entity_reference, action_type,
        financial_amount, financial_impact_type, reason_code, reason_description,
        initiated_by, correlation_id, additional_context
    ) VALUES (
        'write_off', 'accounting_entry', uuid_generate_v4(), 
        'WO-' || invoice_record.invoice_number, 'INSERT',
        p_writeoff_amount, 'revenue_loss', p_reason_code, 
        'Accounting entry for invoice write-off',
        p_initiated_by, correlation_id,
        jsonb_build_object('invoice_id', p_invoice_id, 'writeoff_audit_id', audit_id)
    );
    
    RETURN audit_id;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- CUSTOMER REFERRAL MODIFICATION TRIGGERS
-- =====================================================

-- Trigger for referral modifications
CREATE OR REPLACE FUNCTION trigger_referral_modification_audit()
RETURNS TRIGGER AS $$
DECLARE
    audit_id UUID;
    old_values JSONB := '{}';
    new_values JSONB := '{}';
    current_user_id UUID;
BEGIN
    -- Get current user (you may need to adapt this based on your session management)
    current_user_id := COALESCE(
        current_setting('app.current_user_id', true)::uuid,
        '00000000-0000-0000-0000-000000000000'::uuid
    );
    
    -- Handle different operations
    IF TG_OP = 'UPDATE' THEN
        -- Build old and new values for significant fields
        old_values := jsonb_build_object(
            'assigned_sales_rep_id', OLD.assigned_sales_rep_id,
            'lead_source', OLD.lead_source,
            'status', OLD.status,
            'customer_type', OLD.customer_type
        );
        
        new_values := jsonb_build_object(
            'assigned_sales_rep_id', NEW.assigned_sales_rep_id,
            'lead_source', NEW.lead_source,
            'status', NEW.status,
            'customer_type', NEW.customer_type
        );
        
        -- Only log if significant fields changed
        IF (OLD.assigned_sales_rep_id IS DISTINCT FROM NEW.assigned_sales_rep_id) OR
           (OLD.lead_source IS DISTINCT FROM NEW.lead_source) OR
           (OLD.status IS DISTINCT FROM NEW.status) OR
           (OLD.customer_type IS DISTINCT FROM NEW.customer_type) THEN
            
            audit_id := log_audit_event(
                p_audit_type := 'referral_modification',
                p_entity_type := 'customer',
                p_entity_id := NEW.id,
                p_entity_reference := NEW.customer_code,
                p_action_type := 'UPDATE',
                p_old_values := old_values,
                p_new_values := new_values,
                p_reason_code := 'customer_update',
                p_reason_description := 'Customer referral/assignment modification',
                p_initiated_by := current_user_id,
                p_risk_level := CASE 
                    WHEN OLD.assigned_sales_rep_id IS DISTINCT FROM NEW.assigned_sales_rep_id THEN 'medium'
                    ELSE 'low'
                END
            );
        END IF;
        
        RETURN NEW;
    END IF;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger for customer referral modifications
DROP TRIGGER IF EXISTS trigger_customers_referral_audit ON customers;
CREATE TRIGGER trigger_customers_referral_audit
    AFTER UPDATE ON customers
    FOR EACH ROW
    EXECUTE FUNCTION trigger_referral_modification_audit();

-- =====================================================
-- CUSTOMER HEALTH SCORE SYSTEM
-- =====================================================

-- Customer health score table
CREATE TABLE IF NOT EXISTS customer_health_scores (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    score_date DATE NOT NULL DEFAULT CURRENT_DATE,
    
    -- Component scores (0-100 each)
    payment_behavior_score INTEGER DEFAULT 0,
    order_frequency_score INTEGER DEFAULT 0,
    order_value_score INTEGER DEFAULT 0,
    product_diversity_score INTEGER DEFAULT 0,
    engagement_score INTEGER DEFAULT 0,
    growth_trend_score INTEGER DEFAULT 0,
    
    -- Overall health score (weighted average)
    overall_health_score INTEGER DEFAULT 0,
    
    -- Health classification
    health_category VARCHAR(20) CHECK (health_category IN ('excellent', 'good', 'fair', 'poor', 'at_risk')),
    
    -- Supporting metrics
    total_revenue_365d DECIMAL(15,2) DEFAULT 0,
    total_orders_365d INTEGER DEFAULT 0,
    avg_payment_delay_days DECIMAL(8,2) DEFAULT 0,
    last_order_days_ago INTEGER DEFAULT 999,
    product_categories_count INTEGER DEFAULT 0,
    
    -- Risk indicators
    churn_risk_score INTEGER DEFAULT 0, -- 0-100, higher = more likely to churn
    payment_risk_score INTEGER DEFAULT 0, -- 0-100, higher = more payment issues
    
    -- Recommendations
    recommended_actions TEXT[],
    alert_flags TEXT[],
    
    -- Metadata
    calculation_version VARCHAR(10) DEFAULT '1.0',
    calculated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(customer_id, score_date)
);

-- Indexes for customer health scores
CREATE INDEX IF NOT EXISTS idx_customer_health_scores_customer ON customer_health_scores(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_health_scores_date ON customer_health_scores(score_date);
CREATE INDEX IF NOT EXISTS idx_customer_health_scores_overall ON customer_health_scores(overall_health_score);
CREATE INDEX IF NOT EXISTS idx_customer_health_scores_category ON customer_health_scores(health_category);
CREATE INDEX IF NOT EXISTS idx_customer_health_scores_churn_risk ON customer_health_scores(churn_risk_score);

-- Function to calculate customer health score
CREATE OR REPLACE FUNCTION calculate_customer_health_score(p_customer_id UUID)
RETURNS customer_health_scores AS $$
DECLARE
    customer_record RECORD;
    score_record customer_health_scores%ROWTYPE;
    
    -- Component calculations
    payment_score INTEGER := 0;
    frequency_score INTEGER := 0;
    value_score INTEGER := 0;
    diversity_score INTEGER := 0;
    engagement_score INTEGER := 0;
    growth_score INTEGER := 0;
    
    -- Supporting metrics
    total_revenue DECIMAL(15,2) := 0;
    total_orders INTEGER := 0;
    avg_payment_delay DECIMAL(8,2) := 0;
    last_order_days INTEGER := 999;
    product_categories INTEGER := 0;
    revenue_trend DECIMAL(8,2) := 0;
    
    -- Benchmarks (these could be parameterized)
    excellent_revenue_threshold DECIMAL(15,2) := 100000;
    good_revenue_threshold DECIMAL(15,2) := 25000;
    excellent_order_frequency INTEGER := 12; -- orders per year
    good_order_frequency INTEGER := 6;
    
BEGIN
    -- Get customer basic info
    SELECT * INTO customer_record FROM customers WHERE id = p_customer_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Customer not found: %', p_customer_id;
    END IF;
    
    -- Calculate metrics for last 365 days
    SELECT 
        COALESCE(SUM(i.total_amount), 0),
        COUNT(i.id),
        COALESCE(AVG(EXTRACT(days FROM p.payment_date - i.due_date)), 0),
        COALESCE(EXTRACT(days FROM CURRENT_DATE - MAX(i.invoice_date)), 999),
        COUNT(DISTINCT pc.id)
    INTO total_revenue, total_orders, avg_payment_delay, last_order_days, product_categories
    FROM invoices i
    LEFT JOIN invoice_items ii ON i.id = ii.invoice_id
    LEFT JOIN products pr ON ii.product_id = pr.id
    LEFT JOIN product_categories pc ON pr.category_id = pc.id
    LEFT JOIN payment_allocations pa ON i.id = pa.invoice_id
    LEFT JOIN payments p ON pa.payment_id = p.id AND p.status = 'completed'
    WHERE i.customer_id = p_customer_id
      AND i.invoice_date >= CURRENT_DATE - INTERVAL '365 days';
    
    -- 1. Payment Behavior Score (0-100)
    payment_score := CASE 
        WHEN avg_payment_delay <= 0 THEN 100  -- Early payments
        WHEN avg_payment_delay <= 5 THEN 90   -- Very prompt
        WHEN avg_payment_delay <= 15 THEN 80  -- Prompt
        WHEN avg_payment_delay <= 30 THEN 60  -- Acceptable
        WHEN avg_payment_delay <= 60 THEN 40  -- Concerning
        WHEN avg_payment_delay <= 90 THEN 20  -- Poor
        ELSE 0  -- Very poor
    END;
    
    -- 2. Order Frequency Score (0-100)
    frequency_score := CASE 
        WHEN total_orders >= excellent_order_frequency THEN 100
        WHEN total_orders >= good_order_frequency THEN 70 + (total_orders - good_order_frequency) * 5
        WHEN total_orders >= 3 THEN 40 + (total_orders - 3) * 10
        WHEN total_orders >= 1 THEN total_orders * 20
        ELSE 0
    END;
    
    -- 3. Order Value Score (0-100)
    value_score := CASE 
        WHEN total_revenue >= excellent_revenue_threshold THEN 100
        WHEN total_revenue >= good_revenue_threshold THEN 70 + LEAST(30, (total_revenue - good_revenue_threshold) / 2500)
        WHEN total_revenue >= 5000 THEN 40 + (total_revenue - 5000) / 667
        WHEN total_revenue >= 1000 THEN 20 + (total_revenue - 1000) / 200
        WHEN total_revenue > 0 THEN total_revenue / 50
        ELSE 0
    END;
    
    -- 4. Product Diversity Score (0-100)
    diversity_score := CASE 
        WHEN product_categories >= 5 THEN 100
        WHEN product_categories >= 3 THEN 60 + (product_categories - 3) * 20
        WHEN product_categories >= 2 THEN 40 + (product_categories - 2) * 20
        WHEN product_categories = 1 THEN 20
        ELSE 0
    END;
    
    -- 5. Engagement Score (based on recency)
    engagement_score := CASE 
        WHEN last_order_days <= 30 THEN 100
        WHEN last_order_days <= 60 THEN 80
        WHEN last_order_days <= 90 THEN 60
        WHEN last_order_days <= 180 THEN 40
        WHEN last_order_days <= 365 THEN 20
        ELSE 0
    END;
    
    -- 6. Growth Trend Score (compare recent vs historical)
    WITH recent_revenue AS (
        SELECT COALESCE(SUM(total_amount), 0) as amount
        FROM invoices 
        WHERE customer_id = p_customer_id 
          AND invoice_date >= CURRENT_DATE - INTERVAL '90 days'
    ),
    historical_revenue AS (
        SELECT COALESCE(SUM(total_amount), 0) as amount
        FROM invoices 
        WHERE customer_id = p_customer_id 
          AND invoice_date >= CURRENT_DATE - INTERVAL '365 days'
          AND invoice_date < CURRENT_DATE - INTERVAL '90 days'
    )
    SELECT 
        CASE 
            WHEN h.amount = 0 AND r.amount > 0 THEN 2.0  -- New customer with revenue
            WHEN h.amount = 0 THEN 0.0
            ELSE (r.amount * 4) / h.amount  -- Annualized growth rate
        END
    INTO revenue_trend
    FROM recent_revenue r, historical_revenue h;
    
    growth_score := CASE 
        WHEN revenue_trend >= 1.5 THEN 100  -- 50%+ growth
        WHEN revenue_trend >= 1.2 THEN 80   -- 20%+ growth
        WHEN revenue_trend >= 1.0 THEN 60   -- Stable
        WHEN revenue_trend >= 0.8 THEN 40   -- Slight decline
        WHEN revenue_trend >= 0.5 THEN 20   -- Concerning decline
        ELSE 0  -- Significant decline
    END;
    
    -- Calculate overall health score (weighted average)
    score_record.overall_health_score := ROUND(
        (payment_score * 0.25) +      -- 25% weight
        (frequency_score * 0.20) +    -- 20% weight
        (value_score * 0.20) +        -- 20% weight
        (diversity_score * 0.10) +    -- 10% weight
        (engagement_score * 0.15) +   -- 15% weight
        (growth_score * 0.10)         -- 10% weight
    );
    
    -- Determine health category
    score_record.health_category := CASE 
        WHEN score_record.overall_health_score >= 85 THEN 'excellent'
        WHEN score_record.overall_health_score >= 70 THEN 'good'
        WHEN score_record.overall_health_score >= 50 THEN 'fair'
        WHEN score_record.overall_health_score >= 30 THEN 'poor'
        ELSE 'at_risk'
    END;
    
    -- Calculate risk scores
    score_record.churn_risk_score := ROUND(
        (CASE WHEN last_order_days > 180 THEN 40 ELSE 0 END) +
        (CASE WHEN revenue_trend < 0.8 THEN 30 ELSE 0 END) +
        (CASE WHEN avg_payment_delay > 60 THEN 20 ELSE 0 END) +
        (CASE WHEN total_orders < 2 THEN 10 ELSE 0 END)
    );
    
    score_record.payment_risk_score := ROUND(
        (CASE WHEN avg_payment_delay > 90 THEN 50 ELSE avg_payment_delay * 0.5 END) +
        (CASE WHEN customer_record.status = 'blocked' THEN 30 ELSE 0 END) +
        (CASE WHEN total_revenue < 1000 THEN 20 ELSE 0 END)
    );
    
    -- Set recommendations and alerts
    score_record.recommended_actions := ARRAY[]::TEXT[];
    score_record.alert_flags := ARRAY[]::TEXT[];
    
    IF score_record.churn_risk_score > 50 THEN
        score_record.alert_flags := array_append(score_record.alert_flags, 'HIGH_CHURN_RISK');
        score_record.recommended_actions := array_append(score_record.recommended_actions, 'Schedule customer retention call');
    END IF;
    
    IF score_record.payment_risk_score > 60 THEN
        score_record.alert_flags := array_append(score_record.alert_flags, 'PAYMENT_RISK');
        score_record.recommended_actions := array_append(score_record.recommended_actions, 'Review credit terms');
    END IF;
    
    IF last_order_days > 90 THEN
        score_record.recommended_actions := array_append(score_record.recommended_actions, 'Send re-engagement campaign');
    END IF;
    
    IF growth_score < 40 THEN
        score_record.recommended_actions := array_append(score_record.recommended_actions, 'Analyze declining revenue trend');
    END IF;
    
    -- Populate the record
    score_record.customer_id := p_customer_id;
    score_record.score_date := CURRENT_DATE;
    score_record.payment_behavior_score := payment_score;
    score_record.order_frequency_score := frequency_score;
    score_record.order_value_score := value_score;
    score_record.product_diversity_score := diversity_score;
    score_record.engagement_score := engagement_score;
    score_record.growth_trend_score := growth_score;
    score_record.total_revenue_365d := total_revenue;
    score_record.total_orders_365d := total_orders;
    score_record.avg_payment_delay_days := avg_payment_delay;
    score_record.last_order_days_ago := last_order_days;
    score_record.product_categories_count := product_categories;
    score_record.calculation_version := '1.0';
    score_record.calculated_at := NOW();
    score_record.created_at := NOW();
    
    RETURN score_record;
END;
$$ LANGUAGE plpgsql;

-- Nightly batch job to update all customer health scores
CREATE OR REPLACE FUNCTION update_all_customer_health_scores()
RETURNS INTEGER AS $$
DECLARE
    customer_record RECORD;
    score_record customer_health_scores%ROWTYPE;
    updated_count INTEGER := 0;
    error_count INTEGER := 0;
    start_time TIMESTAMP;
    end_time TIMESTAMP;
BEGIN
    start_time := clock_timestamp();
    
    RAISE NOTICE 'Starting nightly customer health score update at %', start_time;
    
    -- Process all active customers
    FOR customer_record IN 
        SELECT id, customer_code, name 
        FROM customers 
        WHERE status = 'active'
        ORDER BY id
    LOOP
        BEGIN
            -- Calculate health score
            score_record := calculate_customer_health_score(customer_record.id);
            
            -- Insert or update the score
            INSERT INTO customer_health_scores (
                customer_id, score_date, payment_behavior_score, order_frequency_score,
                order_value_score, product_diversity_score, engagement_score, growth_trend_score,
                overall_health_score, health_category, total_revenue_365d, total_orders_365d,
                avg_payment_delay_days, last_order_days_ago, product_categories_count,
                churn_risk_score, payment_risk_score, recommended_actions, alert_flags,
                calculation_version, calculated_at
            ) VALUES (
                score_record.customer_id, score_record.score_date, score_record.payment_behavior_score,
                score_record.order_frequency_score, score_record.order_value_score, score_record.product_diversity_score,
                score_record.engagement_score, score_record.growth_trend_score, score_record.overall_health_score,
                score_record.health_category, score_record.total_revenue_365d, score_record.total_orders_365d,
                score_record.avg_payment_delay_days, score_record.last_order_days_ago, score_record.product_categories_count,
                score_record.churn_risk_score, score_record.payment_risk_score, score_record.recommended_actions,
                score_record.alert_flags, score_record.calculation_version, score_record.calculated_at
            )
            ON CONFLICT (customer_id, score_date) 
            DO UPDATE SET
                payment_behavior_score = EXCLUDED.payment_behavior_score,
                order_frequency_score = EXCLUDED.order_frequency_score,
                order_value_score = EXCLUDED.order_value_score,
                product_diversity_score = EXCLUDED.product_diversity_score,
                engagement_score = EXCLUDED.engagement_score,
                growth_trend_score = EXCLUDED.growth_trend_score,
                overall_health_score = EXCLUDED.overall_health_score,
                health_category = EXCLUDED.health_category,
                total_revenue_365d = EXCLUDED.total_revenue_365d,
                total_orders_365d = EXCLUDED.total_orders_365d,
                avg_payment_delay_days = EXCLUDED.avg_payment_delay_days,
                last_order_days_ago = EXCLUDED.last_order_days_ago,
                product_categories_count = EXCLUDED.product_categories_count,
                churn_risk_score = EXCLUDED.churn_risk_score,
                payment_risk_score = EXCLUDED.payment_risk_score,
                recommended_actions = EXCLUDED.recommended_actions,
                alert_flags = EXCLUDED.alert_flags,
                calculated_at = EXCLUDED.calculated_at;
            
            updated_count := updated_count + 1;
            
            -- Log progress every 100 customers
            IF updated_count % 100 = 0 THEN
                RAISE NOTICE 'Processed % customers...', updated_count;
            END IF;
            
        EXCEPTION
            WHEN OTHERS THEN
                error_count := error_count + 1;
                RAISE WARNING 'Error processing customer % (%): %', 
                             customer_record.customer_code, customer_record.id, SQLERRM;
        END;
    END LOOP;
    
    end_time := clock_timestamp();
    
    -- Log completion
    RAISE NOTICE 'Completed customer health score update: % updated, % errors, duration: % ms',
                 updated_count, error_count, 
                 EXTRACT(MILLISECONDS FROM end_time - start_time);
    
    -- Log the batch job execution
    INSERT INTO audit_history (
        audit_type, entity_type, entity_id, entity_reference, action_type,
        reason_description, additional_context, initiated_by
    ) VALUES (
        'batch_job', 'customer_health_scores', uuid_generate_v4(), 
        'NIGHTLY_BATCH_' || to_char(CURRENT_DATE, 'YYYY_MM_DD'), 'UPDATE',
        'Nightly customer health score calculation',
        jsonb_build_object(
            'customers_processed', updated_count,
            'errors', error_count,
            'duration_ms', EXTRACT(MILLISECONDS FROM end_time - start_time)
        ),
        '00000000-0000-0000-0000-000000000000'::uuid -- System user
    );
    
    RETURN updated_count;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- INCENTIVE CLAWBACK SYSTEM
-- =====================================================

-- Enhanced incentive clawback table
CREATE TABLE IF NOT EXISTS incentive_clawbacks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clawback_number VARCHAR(50) UNIQUE NOT NULL,
    
    -- Source information
    original_trigger_id UUID NOT NULL REFERENCES incentive_triggers(id),
    original_payout_id UUID REFERENCES incentive_payouts(id),
    scheme_id UUID NOT NULL REFERENCES incentive_schemes(id),
    beneficiary_id UUID NOT NULL REFERENCES users(id),
    
    -- Clawback details
    clawback_type VARCHAR(50) NOT NULL CHECK (clawback_type IN ('full_reversal', 'partial_adjustment', 'overpayment_recovery', 'policy_violation', 'data_correction')),
    clawback_reason VARCHAR(100) NOT NULL,
    clawback_description TEXT,
    
    -- Financial amounts
    original_amount DECIMAL(15,2) NOT NULL,
    clawback_amount DECIMAL(15,2) NOT NULL,
    net_adjustment DECIMAL(15,2) NOT NULL, -- clawback_amount - recovery_fees
    recovery_method VARCHAR(50) DEFAULT 'payroll_deduction' CHECK (recovery_method IN ('payroll_deduction', 'cash_payment', 'offset_future', 'written_off')),
    
    -- Recovery timeline
    recovery_start_date DATE,
    recovery_end_date DATE,
    installment_amount DECIMAL(15,2), -- For gradual recovery
    installment_frequency VARCHAR(20) CHECK (installment_frequency IN ('weekly', 'biweekly', 'monthly', 'quarterly')),
    
    -- Status tracking
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'in_recovery', 'partially_recovered', 'fully_recovered', 'written_off', 'cancelled')),
    amount_recovered DECIMAL(15,2) DEFAULT 0,
    amount_outstanding DECIMAL(15,2),
    
    -- Approval workflow
    requires_approval BOOLEAN DEFAULT true,
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    approval_notes TEXT,
    
    -- Business context
    business_impact VARCHAR(50), -- 'revenue_adjustment', 'compliance_requirement', etc.
    regulatory_requirement BOOLEAN DEFAULT false,
    violation_category VARCHAR(100),
    
    -- Supporting documentation
    supporting_documents JSONB DEFAULT '[]',
    evidence_links TEXT[],
    
    -- Recovery tracking
    recovery_transactions JSONB DEFAULT '[]', -- Track individual recovery payments
    next_recovery_date DATE,
    
    -- Metadata
    correlation_id UUID, -- Links to audit entries
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    initiated_by UUID NOT NULL REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Indexes for incentive clawbacks
CREATE INDEX IF NOT EXISTS idx_incentive_clawbacks_trigger ON incentive_clawbacks(original_trigger_id);
CREATE INDEX IF NOT EXISTS idx_incentive_clawbacks_payout ON incentive_clawbacks(original_payout_id);
CREATE INDEX IF NOT EXISTS idx_incentive_clawbacks_beneficiary ON incentive_clawbacks(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_incentive_clawbacks_scheme ON incentive_clawbacks(scheme_id);
CREATE INDEX IF NOT EXISTS idx_incentive_clawbacks_status ON incentive_clawbacks(status);
CREATE INDEX IF NOT EXISTS idx_incentive_clawbacks_recovery_date ON incentive_clawbacks(next_recovery_date);
CREATE INDEX IF NOT EXISTS idx_incentive_clawbacks_correlation ON incentive_clawbacks(correlation_id);

-- Create sequence for clawback numbers
CREATE SEQUENCE IF NOT EXISTS incentive_clawback_sequence START 1;

-- Function to initiate incentive clawback
CREATE OR REPLACE FUNCTION initiate_incentive_clawback(
    p_trigger_id UUID,
    p_clawback_type VARCHAR(50),
    p_clawback_reason VARCHAR(100),
    p_clawback_description TEXT,
    p_clawback_amount DECIMAL(15,2),
    p_recovery_method VARCHAR(50) DEFAULT 'payroll_deduction',
    p_installment_amount DECIMAL(15,2) DEFAULT NULL,
    p_installment_frequency VARCHAR(20) DEFAULT NULL,
    p_business_justification TEXT DEFAULT NULL,
    p_initiated_by UUID
)
RETURNS UUID AS $$
DECLARE
    trigger_record RECORD;
    payout_record RECORD;
    clawback_id UUID;
    clawback_number VARCHAR(50);
    correlation_id UUID := uuid_generate_v4();
    audit_id UUID;
    amount_outstanding DECIMAL(15,2);
BEGIN
    -- Get trigger details
    SELECT * INTO trigger_record FROM incentive_triggers WHERE id = p_trigger_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Incentive trigger not found: %', p_trigger_id;
    END IF;
    
    -- Validate clawback amount
    IF p_clawback_amount <= 0 OR p_clawback_amount > trigger_record.calculated_amount THEN
        RAISE EXCEPTION 'Invalid clawback amount: %. Must be between 0 and %', 
                        p_clawback_amount, trigger_record.calculated_amount;
    END IF;
    
    -- Get related payout if exists
    SELECT * INTO payout_record 
    FROM incentive_payouts 
    WHERE trigger_record.id = ANY(trigger_ids) 
      AND beneficiary_id = trigger_record.beneficiary_id
      AND scheme_id = trigger_record.scheme_id
    LIMIT 1;
    
    -- Generate clawback number
    clawback_number := 'CB-' || to_char(CURRENT_DATE, 'YYYY') || '-' || 
                      LPAD(nextval('incentive_clawback_sequence')::text, 6, '0');
    
    -- Calculate outstanding amount (considering recovery fees if any)
    amount_outstanding := p_clawback_amount;
    
    -- Create clawback record
    INSERT INTO incentive_clawbacks (
        clawback_number, original_trigger_id, original_payout_id, scheme_id, beneficiary_id,
        clawback_type, clawback_reason, clawback_description, original_amount, clawback_amount,
        net_adjustment, recovery_method, installment_amount, installment_frequency,
        amount_outstanding, business_impact, correlation_id, initiated_by
    ) VALUES (
        clawback_number, p_trigger_id, payout_record.id, trigger_record.scheme_id, trigger_record.beneficiary_id,
        p_clawback_type, p_clawback_reason, p_clawback_description, trigger_record.calculated_amount, p_clawback_amount,
        p_clawback_amount, p_recovery_method, p_installment_amount, p_installment_frequency,
        amount_outstanding, 'incentive_adjustment', correlation_id, p_initiated_by
    ) RETURNING id INTO clawback_id;
    
    -- Log audit event
    audit_id := log_audit_event(
        p_audit_type := 'incentive_clawback',
        p_entity_type := 'incentive_trigger',
        p_entity_id := p_trigger_id,
        p_entity_reference := trigger_record.id::text,
        p_action_type := 'REVERSE',
        p_old_values := jsonb_build_object('status', trigger_record.status, 'calculated_amount', trigger_record.calculated_amount),
        p_new_values := jsonb_build_object('clawback_initiated', true, 'clawback_amount', p_clawback_amount),
        p_financial_amount := p_clawback_amount,
        p_financial_impact_type := 'cost_recovery',
        p_reason_code := p_clawback_reason,
        p_reason_description := p_clawback_description,
        p_business_justification := p_business_justification,
        p_initiated_by := p_initiated_by,
        p_requires_approval := CASE WHEN p_clawback_amount > 5000 THEN true ELSE false END,
        p_risk_level := CASE 
            WHEN p_clawback_amount > 25000 THEN 'critical'
            WHEN p_clawback_amount > 10000 THEN 'high'
            WHEN p_clawback_amount > 2000 THEN 'medium'
            ELSE 'low'
        END,
        p_correlation_id := correlation_id
    );
    
    -- Update clawback with audit reference
    UPDATE incentive_clawbacks 
    SET metadata = metadata || jsonb_build_object('audit_id', audit_id)
    WHERE id = clawback_id;
    
    -- Update the original trigger status
    UPDATE incentive_triggers 
    SET 
        status = CASE 
            WHEN p_clawback_amount = calculated_amount THEN 'reversed'
            ELSE 'partially_reversed'
        END,
        notes = COALESCE(notes, '') || E'\n' || 'Clawback initiated: ' || clawback_number,
        processed_at = NOW(),
        processed_by = p_initiated_by
    WHERE id = p_trigger_id;
    
    -- If there's a related payout, update its status
    IF payout_record.id IS NOT NULL THEN
        UPDATE incentive_payouts 
        SET 
            status = CASE 
                WHEN p_clawback_amount = net_amount THEN 'clawed_back'
                ELSE 'partially_clawed_back'
            END,
            metadata = metadata || jsonb_build_object(
                'clawback_id', clawback_id,
                'clawback_amount', p_clawback_amount,
                'clawback_date', NOW()
            ),
            updated_at = NOW()
        WHERE id = payout_record.id;
    END IF;
    
    RAISE NOTICE 'Incentive clawback initiated: % for amount %', clawback_number, p_clawback_amount;
    
    RETURN clawback_id;
END;
$$ LANGUAGE plpgsql;

-- Function to process clawback recovery
CREATE OR REPLACE FUNCTION process_clawback_recovery(
    p_clawback_id UUID,
    p_recovery_amount DECIMAL(15,2),
    p_recovery_method VARCHAR(50),
    p_recovery_reference VARCHAR(100),
    p_recovery_notes TEXT DEFAULT NULL,
    p_processed_by UUID
)
RETURNS BOOLEAN AS $$
DECLARE
    clawback_record RECORD;
    new_amount_recovered DECIMAL(15,2);
    new_amount_outstanding DECIMAL(15,2);
    recovery_transaction JSONB;
    correlation_id UUID := uuid_generate_v4();
    new_status VARCHAR(50);
BEGIN
    -- Get clawback details
    SELECT * INTO clawback_record FROM incentive_clawbacks WHERE id = p_clawback_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Clawback not found: %', p_clawback_id;
    END IF;
    
    -- Validate recovery amount
    IF p_recovery_amount <= 0 OR p_recovery_amount > clawback_record.amount_outstanding THEN
        RAISE EXCEPTION 'Invalid recovery amount: %. Must be between 0 and %', 
                        p_recovery_amount, clawback_record.amount_outstanding;
    END IF;
    
    -- Calculate new amounts
    new_amount_recovered := clawback_record.amount_recovered + p_recovery_amount;
    new_amount_outstanding := clawback_record.amount_outstanding - p_recovery_amount;
    
    -- Determine new status
    IF new_amount_outstanding = 0 THEN
        new_status := 'fully_recovered';
    ELSIF new_amount_recovered > 0 THEN
        new_status := 'partially_recovered';
    ELSE
        new_status := clawback_record.status;
    END IF;
    
    -- Create recovery transaction record
    recovery_transaction := jsonb_build_object(
        'recovery_date', NOW(),
        'amount', p_recovery_amount,
        'method', p_recovery_method,
        'reference', p_recovery_reference,
        'notes', p_recovery_notes,
        'processed_by', p_processed_by
    );
    
    -- Update clawback record
    UPDATE incentive_clawbacks 
    SET 
        amount_recovered = new_amount_recovered,
        amount_outstanding = new_amount_outstanding,
        status = new_status,
        recovery_transactions = recovery_transactions || recovery_transaction,
        next_recovery_date = CASE 
            WHEN new_amount_outstanding > 0 AND installment_frequency IS NOT NULL THEN
                CASE installment_frequency
                    WHEN 'weekly' THEN CURRENT_DATE + INTERVAL '7 days'
                    WHEN 'biweekly' THEN CURRENT_DATE + INTERVAL '14 days'
                    WHEN 'monthly' THEN CURRENT_DATE + INTERVAL '1 month'
                    WHEN 'quarterly' THEN CURRENT_DATE + INTERVAL '3 months'
                    ELSE NULL
                END
            ELSE NULL
        END,
        updated_at = NOW(),
        updated_by = p_processed_by
    WHERE id = p_clawback_id;
    
    -- Log audit event
    PERFORM log_audit_event(
        p_audit_type := 'incentive_clawback',
        p_entity_type := 'incentive_clawback',
        p_entity_id := p_clawback_id,
        p_entity_reference := clawback_record.clawback_number,
        p_action_type := 'UPDATE',
        p_old_values := jsonb_build_object(
            'amount_recovered', clawback_record.amount_recovered,
            'amount_outstanding', clawback_record.amount_outstanding,
            'status', clawback_record.status
        ),
        p_new_values := jsonb_build_object(
            'amount_recovered', new_amount_recovered,
            'amount_outstanding', new_amount_outstanding,
            'status', new_status
        ),
        p_financial_amount := p_recovery_amount,
        p_financial_impact_type := 'cost_recovery',
        p_reason_code := 'clawback_recovery',
        p_reason_description := 'Clawback recovery payment processed',
        p_initiated_by := p_processed_by,
        p_correlation_id := correlation_id,
        p_additional_context := recovery_transaction
    );
    
    RAISE NOTICE 'Clawback recovery processed: % recovered, % outstanding', 
                 p_recovery_amount, new_amount_outstanding;
    
    RETURN true;
END;
$$ LANGUAGE plpgsql;

-- Trigger to enforce clawback business rules
CREATE OR REPLACE FUNCTION trigger_clawback_enforcement()
RETURNS TRIGGER AS $$
DECLARE
    current_user_id UUID;
    total_clawback_amount DECIMAL(15,2);
    max_allowable_clawback DECIMAL(15,2);
BEGIN
    current_user_id := COALESCE(
        current_setting('app.current_user_id', true)::uuid,
        '00000000-0000-0000-0000-000000000000'::uuid
    );
    
    IF TG_OP = 'INSERT' THEN
        -- Check if total clawbacks for this beneficiary exceed limits
        SELECT COALESCE(SUM(clawback_amount), 0) 
        INTO total_clawback_amount
        FROM incentive_clawbacks 
        WHERE beneficiary_id = NEW.beneficiary_id 
          AND status IN ('pending', 'approved', 'in_recovery', 'partially_recovered')
          AND created_at >= CURRENT_DATE - INTERVAL '12 months';
        
        -- Set maximum allowable clawback (e.g., 50% of annual incentives)
        SELECT COALESCE(SUM(calculated_amount) * 0.5, 0)
        INTO max_allowable_clawback
        FROM incentive_triggers 
        WHERE beneficiary_id = NEW.beneficiary_id 
          AND trigger_date >= CURRENT_DATE - INTERVAL '12 months'
          AND status = 'paid';
        
        -- Enforce business rule: total clawbacks cannot exceed 50% of annual incentives
        IF (total_clawback_amount + NEW.clawback_amount) > max_allowable_clawback THEN
            RAISE EXCEPTION 'Clawback amount (%) would exceed maximum allowable limit (%). Current total: %', 
                          NEW.clawback_amount, max_allowable_clawback, total_clawback_amount;
        END IF;
        
        -- Auto-approve small clawbacks
        IF NEW.clawback_amount <= 1000 AND NOT NEW.regulatory_requirement THEN
            NEW.requires_approval := false;
            NEW.approved_by := current_user_id;
            NEW.approved_at := NOW();
            NEW.approval_notes := 'Auto-approved: amount below threshold';
        END IF;
        
        RETURN NEW;
    END IF;
    
    IF TG_OP = 'UPDATE' THEN
        -- Log status changes
        IF OLD.status IS DISTINCT FROM NEW.status THEN
            PERFORM log_audit_event(
                p_audit_type := 'incentive_clawback',
                p_entity_type := 'incentive_clawback',
                p_entity_id := NEW.id,
                p_entity_reference := NEW.clawback_number,
                p_action_type := 'UPDATE',
                p_old_values := jsonb_build_object('status', OLD.status),
                p_new_values := jsonb_build_object('status', NEW.status),
                p_reason_code := 'status_change',
                p_reason_description := format('Clawback status changed from %s to %s', OLD.status, NEW.status),
                p_initiated_by := current_user_id
            );
        END IF;
        
        RETURN NEW;
    END IF;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger for clawback enforcement
DROP TRIGGER IF EXISTS trigger_incentive_clawback_enforcement ON incentive_clawbacks;
CREATE TRIGGER trigger_incentive_clawback_enforcement
    BEFORE INSERT OR UPDATE ON incentive_clawbacks
    FOR EACH ROW
    EXECUTE FUNCTION trigger_clawback_enforcement();

-- Function to automatically process scheduled clawback recoveries
CREATE OR REPLACE FUNCTION process_scheduled_clawback_recoveries()
RETURNS INTEGER AS $$
DECLARE
    clawback_record RECORD;
    recovery_amount DECIMAL(15,2);
    processed_count INTEGER := 0;
    error_count INTEGER := 0;
BEGIN
    RAISE NOTICE 'Processing scheduled clawback recoveries for %', CURRENT_DATE;
    
    -- Process all clawbacks due for recovery today
    FOR clawback_record IN 
        SELECT * FROM incentive_clawbacks 
        WHERE status IN ('approved', 'in_recovery', 'partially_recovered')
          AND next_recovery_date <= CURRENT_DATE
          AND amount_outstanding > 0
          AND recovery_method = 'payroll_deduction'
        ORDER BY next_recovery_date, clawback_number
    LOOP
        BEGIN
            -- Calculate recovery amount (installment or remaining balance)
            recovery_amount := LEAST(
                COALESCE(clawback_record.installment_amount, clawback_record.amount_outstanding),
                clawback_record.amount_outstanding
            );
            
            -- Process the recovery
            PERFORM process_clawback_recovery(
                p_clawback_id := clawback_record.id,
                p_recovery_amount := recovery_amount,
                p_recovery_method := 'payroll_deduction',
                p_recovery_reference := 'AUTO_PAYROLL_' || to_char(CURRENT_DATE, 'YYYY_MM_DD'),
                p_recovery_notes := 'Automatic payroll deduction - scheduled recovery',
                p_processed_by := '00000000-0000-0000-0000-000000000000'::uuid -- System user
            );
            
            processed_count := processed_count + 1;
            
        EXCEPTION
            WHEN OTHERS THEN
                error_count := error_count + 1;
                RAISE WARNING 'Error processing clawback recovery % (%): %', 
                             clawback_record.clawback_number, clawback_record.id, SQLERRM;
        END;
    END LOOP;
    
    RAISE NOTICE 'Completed scheduled clawback recoveries: % processed, % errors', 
                 processed_count, error_count;
    
    -- Log the batch job execution
    INSERT INTO audit_history (
        audit_type, entity_type, entity_id, entity_reference, action_type,
        reason_description, additional_context, initiated_by
    ) VALUES (
        'batch_job', 'incentive_clawbacks', uuid_generate_v4(), 
        'SCHEDULED_RECOVERY_' || to_char(CURRENT_DATE, 'YYYY_MM_DD'), 'UPDATE',
        'Scheduled clawback recovery processing',
        jsonb_build_object(
            'recoveries_processed', processed_count,
            'errors', error_count,
            'processing_date', CURRENT_DATE
        ),
        '00000000-0000-0000-0000-000000000000'::uuid -- System user
    );
    
    RETURN processed_count;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- USAGE EXAMPLES
-- =====================================================

/*
-- Example usage of the stored procedures and triggers:

-- 1. Process an invoice write-off
SELECT process_invoice_writeoff(
    p_invoice_id := 'invoice-uuid-here',
    p_writeoff_amount := 1500.00,
    p_reason_code := 'bad_debt',
    p_reason_description := 'Customer filed bankruptcy',
    p_business_justification := 'Unrecoverable debt after legal proceedings',
    p_initiated_by := 'user-uuid-here'
);

-- 2. Calculate customer health score for a specific customer
SELECT * FROM calculate_customer_health_score('customer-uuid-here');

-- 3. Run nightly customer health score batch update
SELECT update_all_customer_health_scores();

-- 4. Initiate an incentive clawback
SELECT initiate_incentive_clawback(
    p_trigger_id := 'trigger-uuid-here',
    p_clawback_type := 'overpayment_recovery',
    p_clawback_reason := 'calculation_error',
    p_clawback_description := 'Incorrect commission rate applied',
    p_clawback_amount := 500.00,
    p_recovery_method := 'payroll_deduction',
    p_installment_amount := 100.00,
    p_installment_frequency := 'monthly',
    p_business_justification := 'System error in commission calculation',
    p_initiated_by := 'user-uuid-here'
);

-- 5. Process clawback recovery
SELECT process_clawback_recovery(
    p_clawback_id := 'clawback-uuid-here',
    p_recovery_amount := 100.00,
    p_recovery_method := 'payroll_deduction',
    p_recovery_reference := 'PAYROLL_2025_08_15',
    p_recovery_notes := 'Monthly installment recovery',
    p_processed_by := 'user-uuid-here'
);

-- 6. Process scheduled clawback recoveries (automated job)
SELECT process_scheduled_clawback_recoveries();

-- 7. Query audit history
SELECT * FROM audit_history 
WHERE audit_type = 'write_off' 
  AND initiated_at >= CURRENT_DATE - INTERVAL '30 days'
ORDER BY initiated_at DESC;

-- 8. Check customer health scores with alerts
SELECT 
    c.customer_code,
    c.name,
    chs.overall_health_score,
    chs.health_category,
    chs.churn_risk_score,
    chs.alert_flags,
    chs.recommended_actions
FROM customer_health_scores chs
JOIN customers c ON chs.customer_id = c.id
WHERE chs.score_date = CURRENT_DATE
  AND (chs.churn_risk_score > 50 OR chs.health_category = 'at_risk')
ORDER BY chs.churn_risk_score DESC;

-- 9. Monitor clawback status
SELECT 
    clawback_number,
    beneficiary_id,
    clawback_amount,
    amount_recovered,
    amount_outstanding,
    status,
    next_recovery_date
FROM incentive_clawbacks
WHERE status IN ('in_recovery', 'partially_recovered')
ORDER BY next_recovery_date;
*/
