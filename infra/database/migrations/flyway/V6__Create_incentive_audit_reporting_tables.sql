-- =====================================================
-- V6__Create_incentive_audit_reporting_tables.sql
-- Flyway Migration: Incentives, audit, and reporting
-- =====================================================

-- =====================================================
-- INCENTIVE MANAGEMENT MODULE
-- =====================================================

-- Incentive schemes
CREATE TABLE incentive_schemes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    scheme_type VARCHAR(50) NOT NULL CHECK (scheme_type IN ('sales_commission', 'target_bonus', 'profit_sharing', 'performance_bonus')),
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('draft', 'active', 'inactive', 'expired')),
    
    -- Validity
    valid_from DATE NOT NULL,
    valid_to DATE,
    
    -- Configuration
    calculation_rules JSONB NOT NULL, -- Rules for calculation
    eligibility_criteria JSONB DEFAULT '{}', -- Who is eligible
    payout_frequency VARCHAR(50) DEFAULT 'monthly' CHECK (payout_frequency IN ('weekly', 'monthly', 'quarterly', 'annually', 'on_achievement')),
    
    -- Approval
    requires_approval BOOLEAN DEFAULT true,
    auto_approve_threshold DECIMAL(15,2),
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Incentive triggers
CREATE TABLE incentive_triggers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    scheme_id UUID NOT NULL REFERENCES incentive_schemes(id) ON DELETE CASCADE,
    trigger_type VARCHAR(50) NOT NULL CHECK (trigger_type IN ('invoice_paid', 'order_completed', 'target_achieved', 'manual', 'scheduled')),
    trigger_condition JSONB DEFAULT '{}', -- Conditions that must be met
    
    -- Event Details
    reference_type VARCHAR(50), -- 'invoice', 'order', 'target', etc.
    reference_id UUID,
    trigger_date DATE NOT NULL,
    
    -- Calculated Values
    base_amount DECIMAL(15,2),
    incentive_rate DECIMAL(8,4), -- Percentage or multiplier
    calculated_amount DECIMAL(15,2),
    
    -- Status
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'calculated', 'approved', 'paid', 'rejected')),
    
    -- Beneficiary
    beneficiary_id UUID NOT NULL REFERENCES users(id),
    
    -- Metadata
    calculation_details JSONB DEFAULT '{}',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    processed_at TIMESTAMP WITH TIME ZONE,
    processed_by UUID REFERENCES users(id)
);

-- Incentive payouts
CREATE TABLE incentive_payouts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payout_number VARCHAR(50) UNIQUE NOT NULL,
    scheme_id UUID NOT NULL REFERENCES incentive_schemes(id),
    beneficiary_id UUID NOT NULL REFERENCES users(id),
    
    -- Period
    payout_period_start DATE NOT NULL,
    payout_period_end DATE NOT NULL,
    
    -- Financial
    base_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    bonus_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    deduction_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    net_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'INR',
    
    -- Status
    status VARCHAR(50) DEFAULT 'calculated' CHECK (status IN ('calculated', 'approved', 'processing', 'paid', 'failed', 'cancelled')),
    
    -- Payment Details
    payment_method VARCHAR(50),
    payment_reference VARCHAR(100),
    payment_date DATE,
    
    -- Approval
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    
    -- Triggers included in this payout
    trigger_ids UUID[] DEFAULT '{}',
    
    -- Metadata
    calculation_summary JSONB DEFAULT '{}',
    notes TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- =====================================================
-- AUDIT MODULE
-- =====================================================

-- RCA (Root Cause Analysis) logs
CREATE TABLE rca_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    incident_number VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    severity VARCHAR(50) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    category VARCHAR(100) NOT NULL,
    subcategory VARCHAR(100),
    
    -- Incident Details
    incident_date TIMESTAMP WITH TIME ZONE NOT NULL,
    detected_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    resolved_date TIMESTAMP WITH TIME ZONE,
    
    -- Impact Assessment
    impact_area VARCHAR(100), -- 'financial', 'operational', 'compliance', 'security'
    impact_description TEXT,
    financial_impact DECIMAL(15,2),
    affected_systems TEXT[],
    affected_users_count INTEGER,
    
    -- Investigation
    investigation_status VARCHAR(50) DEFAULT 'open' CHECK (investigation_status IN ('open', 'in_progress', 'completed', 'closed')),
    assigned_investigator_id UUID REFERENCES users(id),
    investigation_team_ids UUID[] DEFAULT '{}',
    
    -- Root Cause Analysis
    root_causes JSONB DEFAULT '[]',
    contributing_factors JSONB DEFAULT '[]',
    
    -- Resolution
    corrective_actions JSONB DEFAULT '[]',
    preventive_actions JSONB DEFAULT '[]',
    lessons_learned TEXT,
    
    -- Related Records
    related_entity_type VARCHAR(50), -- 'invoice', 'purchase_order', 'payment', etc.
    related_entity_id UUID,
    
    -- Metadata
    tags TEXT[],
    attachments JSONB DEFAULT '[]',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Tally sync logs
CREATE TABLE tally_sync_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sync_batch_id UUID NOT NULL,
    entity_type VARCHAR(50) NOT NULL, -- 'invoice', 'payment', 'customer', 'vendor', etc.
    entity_id UUID NOT NULL,
    operation VARCHAR(20) NOT NULL CHECK (operation IN ('create', 'update', 'delete')),
    
    -- Sync Details
    sync_direction VARCHAR(20) NOT NULL CHECK (sync_direction IN ('to_tally', 'from_tally', 'bidirectional')),
    sync_status VARCHAR(50) NOT NULL CHECK (sync_status IN ('pending', 'in_progress', 'success', 'failed', 'skipped')),
    
    -- Data
    source_data JSONB,
    target_data JSONB,
    transformation_rules JSONB DEFAULT '{}',
    
    -- Error Handling
    error_code VARCHAR(50),
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    
    -- Timing
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    next_retry_at TIMESTAMP WITH TIME ZONE,
    
    -- Tally Specifics
    tally_voucher_id VARCHAR(100),
    tally_company_id VARCHAR(100),
    tally_guid VARCHAR(100),
    
    -- Metadata
    sync_configuration JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- REPORTING MODULE
-- =====================================================

-- Report templates
CREATE TABLE report_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100) NOT NULL, -- 'financial', 'operational', 'compliance', 'executive'
    report_type VARCHAR(50) NOT NULL CHECK (report_type IN ('tabular', 'chart', 'dashboard', 'pdf', 'excel')),
    
    -- Access Control
    is_public BOOLEAN DEFAULT false,
    access_roles TEXT[] DEFAULT '{}',
    access_users UUID[] DEFAULT '{}',
    
    -- Configuration
    data_sources JSONB NOT NULL, -- Tables, views, or API endpoints
    query_template TEXT, -- SQL template with parameters
    parameters JSONB DEFAULT '[]', -- Parameter definitions
    filters JSONB DEFAULT '{}', -- Default filters
    
    -- Visualization
    layout_config JSONB DEFAULT '{}', -- Chart configs, table columns, etc.
    styling_config JSONB DEFAULT '{}', -- Colors, fonts, etc.
    
    -- Scheduling
    is_scheduled BOOLEAN DEFAULT false,
    schedule_config JSONB DEFAULT '{}', -- Cron expressions, recipients
    
    -- Versioning
    version INTEGER DEFAULT 1,
    previous_version_id UUID REFERENCES report_templates(id),
    
    -- Status
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived', 'deprecated')),
    
    -- Metadata
    tags TEXT[],
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Report executions
CREATE TABLE report_executions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    template_id UUID NOT NULL REFERENCES report_templates(id),
    execution_type VARCHAR(50) NOT NULL CHECK (execution_type IN ('manual', 'scheduled', 'api')),
    
    -- Parameters used
    parameters JSONB DEFAULT '{}',
    filters_applied JSONB DEFAULT '{}',
    
    -- Execution Details
    status VARCHAR(50) DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed', 'cancelled')),
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    execution_time_ms INTEGER,
    
    -- Results
    result_count INTEGER,
    result_size_bytes INTEGER,
    result_location VARCHAR(500), -- File path or URL
    
    -- Error Handling
    error_message TEXT,
    error_details JSONB,
    
    -- Output
    output_format VARCHAR(20) CHECK (output_format IN ('json', 'csv', 'excel', 'pdf')),
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    executed_by UUID REFERENCES users(id)
);

-- Create all indexes
CREATE INDEX idx_incentive_schemes_scheme_type ON incentive_schemes(scheme_type);
CREATE INDEX idx_incentive_schemes_status ON incentive_schemes(status) WHERE status = 'active';
CREATE INDEX idx_incentive_schemes_validity ON incentive_schemes(valid_from, valid_to);

CREATE INDEX idx_incentive_triggers_scheme_id ON incentive_triggers(scheme_id);
CREATE INDEX idx_incentive_triggers_beneficiary_id ON incentive_triggers(beneficiary_id);
CREATE INDEX idx_incentive_triggers_trigger_type ON incentive_triggers(trigger_type);
CREATE INDEX idx_incentive_triggers_trigger_date ON incentive_triggers(trigger_date);
CREATE INDEX idx_incentive_triggers_status ON incentive_triggers(status);
CREATE INDEX idx_incentive_triggers_reference ON incentive_triggers(reference_type, reference_id);

CREATE INDEX idx_incentive_payouts_payout_number ON incentive_payouts(payout_number);
CREATE INDEX idx_incentive_payouts_scheme_id ON incentive_payouts(scheme_id);
CREATE INDEX idx_incentive_payouts_beneficiary_id ON incentive_payouts(beneficiary_id);
CREATE INDEX idx_incentive_payouts_status ON incentive_payouts(status);
CREATE INDEX idx_incentive_payouts_period ON incentive_payouts(payout_period_start, payout_period_end);
CREATE INDEX idx_incentive_payouts_payment_date ON incentive_payouts(payment_date);

CREATE INDEX idx_rca_logs_incident_number ON rca_logs(incident_number);
CREATE INDEX idx_rca_logs_severity ON rca_logs(severity);
CREATE INDEX idx_rca_logs_category ON rca_logs(category);
CREATE INDEX idx_rca_logs_investigation_status ON rca_logs(investigation_status);
CREATE INDEX idx_rca_logs_assigned_investigator_id ON rca_logs(assigned_investigator_id);
CREATE INDEX idx_rca_logs_incident_date ON rca_logs(incident_date);
CREATE INDEX idx_rca_logs_related_entity ON rca_logs(related_entity_type, related_entity_id);
CREATE INDEX idx_rca_logs_tags_gin ON rca_logs USING gin(tags);

CREATE INDEX idx_tally_sync_logs_batch_id ON tally_sync_logs(sync_batch_id);
CREATE INDEX idx_tally_sync_logs_entity ON tally_sync_logs(entity_type, entity_id);
CREATE INDEX idx_tally_sync_logs_sync_status ON tally_sync_logs(sync_status);
CREATE INDEX idx_tally_sync_logs_operation ON tally_sync_logs(operation);
CREATE INDEX idx_tally_sync_logs_created_at ON tally_sync_logs(created_at);
CREATE INDEX idx_tally_sync_logs_failed ON tally_sync_logs(sync_status) WHERE sync_status = 'failed';
CREATE INDEX idx_tally_sync_logs_retry ON tally_sync_logs(next_retry_at) WHERE next_retry_at IS NOT NULL;

CREATE INDEX idx_report_templates_name ON report_templates(name);
CREATE INDEX idx_report_templates_category ON report_templates(category);
CREATE INDEX idx_report_templates_report_type ON report_templates(report_type);
CREATE INDEX idx_report_templates_status ON report_templates(status) WHERE status = 'active';
CREATE INDEX idx_report_templates_public ON report_templates(is_public) WHERE is_public = true;
CREATE INDEX idx_report_templates_tags_gin ON report_templates USING gin(tags);

CREATE INDEX idx_report_executions_template_id ON report_executions(template_id);
CREATE INDEX idx_report_executions_execution_type ON report_executions(execution_type);
CREATE INDEX idx_report_executions_status ON report_executions(status);
CREATE INDEX idx_report_executions_started_at ON report_executions(started_at);
CREATE INDEX idx_report_executions_executed_by ON report_executions(executed_by);

-- Comments
COMMENT ON TABLE incentive_schemes IS 'V6: Flexible incentive calculation rules';
COMMENT ON TABLE incentive_triggers IS 'V6: Events that trigger incentive calculations';
COMMENT ON TABLE incentive_payouts IS 'V6: Incentive payout records';
COMMENT ON TABLE rca_logs IS 'V6: Root cause analysis and incident tracking';
COMMENT ON TABLE tally_sync_logs IS 'V6: ERP integration audit trail';
COMMENT ON TABLE report_templates IS 'V6: Dynamic report generation templates';
COMMENT ON TABLE report_executions IS 'V6: Report execution tracking';
