-- =====================================================
-- BANK OF BARODA RECONCILIATION SYSTEM SCHEMA
-- =====================================================
-- Comprehensive database schema for Bank of Baroda reconciliation
-- including statement processing, matching logic, and discrepancy management

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gin";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- =====================================================
-- BANK STATEMENTS MANAGEMENT
-- =====================================================

-- Bank statement metadata
CREATE TABLE bank_statements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    bank_code VARCHAR(10) NOT NULL,
    account_number VARCHAR(50) NOT NULL,
    account_name VARCHAR(200),
    statement_date DATE NOT NULL,
    opening_balance DECIMAL(15,2),
    closing_balance DECIMAL(15,2),
    total_debits DECIMAL(15,2) DEFAULT 0,
    total_credits DECIMAL(15,2) DEFAULT 0,
    transaction_count INTEGER DEFAULT 0,
    
    -- Processing status
    status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED', 'CANCELLED')),
    processed_at TIMESTAMP WITH TIME ZONE,
    processed_by UUID REFERENCES users(id),
    
    -- Source information
    source_type VARCHAR(50) CHECK (source_type IN ('API', 'WEBHOOK', 'FILE_UPLOAD', 'MANUAL')),
    source_reference VARCHAR(200),
    file_name VARCHAR(255),
    file_hash VARCHAR(64),
    
    -- Validation
    validation_status VARCHAR(20) DEFAULT 'PENDING' CHECK (validation_status IN ('PENDING', 'VALID', 'INVALID', 'WARNING')),
    validation_errors JSONB DEFAULT '[]',
    validation_warnings JSONB DEFAULT '[]',
    
    -- Metadata and audit
    currency VARCHAR(3) DEFAULT 'INR',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id),
    
    UNIQUE(bank_code, account_number, statement_date)
);

-- Bank statement transactions (partitioned by statement_date)
CREATE TABLE bank_statement_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    statement_id UUID NOT NULL REFERENCES bank_statements(id) ON DELETE CASCADE,
    transaction_id VARCHAR(100),
    sequence_number INTEGER,
    
    -- Transaction details
    transaction_date DATE NOT NULL,
    value_date DATE,
    posting_date DATE,
    txn_type VARCHAR(20) NOT NULL CHECK (txn_type IN ('CREDIT', 'DEBIT')),
    
    -- Amounts
    debit_amount DECIMAL(15,2) DEFAULT 0,
    credit_amount DECIMAL(15,2) DEFAULT 0,
    balance DECIMAL(15,2),
    currency VARCHAR(3) DEFAULT 'INR',
    
    -- Transaction identifiers
    reference_number VARCHAR(100),
    utr_number VARCHAR(50),
    cheque_number VARCHAR(20),
    batch_reference VARCHAR(50),
    
    -- Transaction context
    description TEXT,
    remitter_info TEXT,
    beneficiary_info TEXT,
    branch_code VARCHAR(20),
    channel VARCHAR(50),
    
    -- Reconciliation status
    reconciliation_status VARCHAR(20) DEFAULT 'PENDING' CHECK (
        reconciliation_status IN ('PENDING', 'MATCHED', 'FUZZY_MATCHED', 'PATTERN_MATCHED', 'UNMATCHED', 'DISPUTED', 'MANUAL_REVIEW')
    ),
    matched_at TIMESTAMP WITH TIME ZONE,
    matched_by UUID REFERENCES users(id),
    
    -- Classification
    transaction_category VARCHAR(100),
    business_purpose VARCHAR(100),
    cost_center VARCHAR(50),
    
    -- Metadata
    bank_metadata JSONB DEFAULT '{}',
    processing_flags JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure amounts are consistent with transaction type
    CONSTRAINT chk_amount_consistency CHECK (
        (txn_type = 'CREDIT' AND credit_amount > 0 AND debit_amount = 0) OR
        (txn_type = 'DEBIT' AND debit_amount > 0 AND credit_amount = 0)
    )
) PARTITION BY RANGE (transaction_date);

-- Create partitions for bank_statement_transactions (2 years)
CREATE TABLE bank_statement_transactions_2024 PARTITION OF bank_statement_transactions
    FOR VALUES FROM ('2024-01-01') TO ('2025-01-01');

CREATE TABLE bank_statement_transactions_2025 PARTITION OF bank_statement_transactions
    FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');

CREATE TABLE bank_statement_transactions_2026 PARTITION OF bank_statement_transactions
    FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');

-- =====================================================
-- RECONCILIATION JOBS AND PROCESSING
-- =====================================================

-- Reconciliation job tracking
CREATE TABLE reconciliation_jobs (
    id VARCHAR(50) PRIMARY KEY,
    job_type VARCHAR(30) NOT NULL DEFAULT 'BOB_RECONCILIATION',
    
    -- Job parameters
    report_date TIMESTAMP WITH TIME ZONE NOT NULL,
    statement_date DATE NOT NULL,
    bank_code VARCHAR(10) NOT NULL,
    account_number VARCHAR(50) NOT NULL,
    
    -- Processing metrics
    total_matches INTEGER DEFAULT 0,
    total_discrepancies INTEGER DEFAULT 0,
    reconciliation_rate DECIMAL(5,4), -- 0.0000 to 1.0000
    
    -- Financial metrics
    total_bank_amount DECIMAL(15,2) DEFAULT 0,
    total_internal_amount DECIMAL(15,2) DEFAULT 0,
    net_difference DECIMAL(15,2) DEFAULT 0,
    
    -- Processing details
    processing_time INTEGER, -- milliseconds
    records_processed INTEGER DEFAULT 0,
    
    -- Status tracking
    status VARCHAR(20) DEFAULT 'QUEUED' CHECK (
        status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED', 'SUSPENDED')
    ),
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    
    -- Configuration and results
    job_config JSONB DEFAULT '{}',
    report_data JSONB,
    
    -- Error handling
    error_details TEXT,
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    
    -- Audit trail
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    
    -- Indexes for performance
    INDEX idx_reconciliation_jobs_date (statement_date, bank_code, account_number),
    INDEX idx_reconciliation_jobs_status (status, created_at)
);

-- Reconciliation matches
CREATE TABLE reconciliation_matches (
    id VARCHAR(100) PRIMARY KEY,
    job_id VARCHAR(50) NOT NULL REFERENCES reconciliation_jobs(id) ON DELETE CASCADE,
    
    -- Core match data
    bank_statement_id UUID NOT NULL REFERENCES bank_statement_transactions(id),
    internal_transaction_ids JSONB NOT NULL, -- Array of UUIDs
    
    -- Match characteristics
    match_type VARCHAR(20) NOT NULL CHECK (
        match_type IN ('EXACT', 'FUZZY', 'MANY_TO_ONE', 'ONE_TO_MANY', 'PATTERN', 'MANUAL')
    ),
    confidence DECIMAL(4,3) CHECK (confidence >= 0 AND confidence <= 1), -- 0.000 to 1.000
    
    -- Match metrics
    amount_difference DECIMAL(15,2) DEFAULT 0,
    date_difference INTEGER DEFAULT 0, -- days
    
    -- Match criteria details
    match_criteria JSONB DEFAULT '{}',
    
    -- Status and review
    status VARCHAR(20) DEFAULT 'MATCHED' CHECK (
        status IN ('MATCHED', 'DISPUTED', 'APPROVED', 'REJECTED')
    ),
    notes TEXT,
    
    -- Review tracking
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    review_comments TEXT,
    
    -- Additional data for complex matches
    additional_bank_statements JSONB, -- For one-to-many matches
    pattern_details JSONB,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Reconciliation discrepancies
CREATE TABLE reconciliation_discrepancies (
    id VARCHAR(100) PRIMARY KEY,
    job_id VARCHAR(50) NOT NULL REFERENCES reconciliation_jobs(id) ON DELETE CASCADE,
    
    -- Discrepancy classification
    discrepancy_type VARCHAR(30) NOT NULL CHECK (discrepancy_type IN (
        'UNRECORDED_RECEIPT', 'UNRECORDED_PAYMENT', 'UNPROCESSED_PAYMENT',
        'AMOUNT_MISMATCH', 'TIMING_DIFFERENCE', 'DUPLICATE_TRANSACTION',
        'CLASSIFICATION_ERROR', 'PROCESSING_DELAY', 'BANK_ERROR',
        'SYSTEM_ERROR', 'FRAUDULENT_ACTIVITY', 'CURRENCY_CONVERSION',
        'FEE_DISCREPANCY', 'REVERSAL_MISMATCH', 'UNKNOWN'
    )),
    risk_level VARCHAR(10) NOT NULL CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    
    -- Financial impact
    amount DECIMAL(15,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    
    -- Context
    description TEXT NOT NULL,
    
    -- Associated records
    bank_statement_id UUID REFERENCES bank_statement_transactions(id),
    internal_transaction_id UUID REFERENCES payments(id),
    
    -- Analysis results
    potential_matches JSONB DEFAULT '[]',
    suggested_actions JSONB DEFAULT '[]',
    
    -- Resolution tracking
    status VARCHAR(20) DEFAULT 'OPEN' CHECK (
        status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'ESCALATED', 'CANCELLED')
    ),
    assigned_to VARCHAR(100),
    
    -- Resolution details
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolved_by UUID REFERENCES users(id),
    resolution TEXT,
    resolution_type VARCHAR(30) CHECK (resolution_type IN (
        'MANUAL_MATCH', 'JOURNAL_ENTRY', 'BANK_ADJUSTMENT', 'SYSTEM_CORRECTION',
        'WRITE_OFF', 'DUPLICATE_REMOVAL', 'RECLASSIFICATION', 'TIMING_ADJUSTMENT',
        'REVERSAL_PROCESSED', 'NO_ACTION_REQUIRED'
    )),
    
    -- Workflow tracking
    workflow_id VARCHAR(50),
    escalation_level INTEGER DEFAULT 0,
    
    -- Timestamps
    detected_at TIMESTAMP WITH TIME ZONE NOT NULL,
    due_date TIMESTAMP WITH TIME ZONE,
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- RECONCILIATION RULES AND AUTOMATION
-- =====================================================

-- Reconciliation rules for automated matching and processing
CREATE TABLE reconciliation_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Rule configuration
    rule_type VARCHAR(20) NOT NULL CHECK (
        rule_type IN ('AUTO_MATCH', 'VALIDATION', 'ALERT', 'CLASSIFICATION', 'APPROVAL', 'ESCALATION')
    ),
    priority INTEGER DEFAULT 100,
    is_active BOOLEAN DEFAULT true,
    
    -- Rule conditions (JSON array)
    conditions JSONB NOT NULL,
    
    -- Rule actions (JSON array)
    actions JSONB NOT NULL,
    
    -- Execution tracking
    execution_count INTEGER DEFAULT 0,
    success_count INTEGER DEFAULT 0,
    failure_count INTEGER DEFAULT 0,
    success_rate DECIMAL(5,2) GENERATED ALWAYS AS (
        CASE WHEN execution_count > 0 THEN (success_count::decimal / execution_count * 100) ELSE 0 END
    ) STORED,
    
    -- Audit trail
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_modified TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_executed TIMESTAMP WITH TIME ZONE,
    
    UNIQUE(name)
);

-- Rule execution history
CREATE TABLE reconciliation_rule_executions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    rule_id UUID NOT NULL REFERENCES reconciliation_rules(id) ON DELETE CASCADE,
    job_id VARCHAR(50) REFERENCES reconciliation_jobs(id),
    
    -- Execution context
    executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    execution_duration INTEGER, -- milliseconds
    
    -- Results
    status VARCHAR(20) NOT NULL CHECK (status IN ('SUCCESS', 'FAILED', 'PARTIAL')),
    records_affected INTEGER DEFAULT 0,
    
    -- Details
    input_data JSONB,
    output_data JSONB,
    error_details TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- WORKFLOWS AND APPROVALS
-- =====================================================

-- Reconciliation workflows
CREATE TABLE reconciliation_workflows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Workflow definition
    trigger_conditions JSONB NOT NULL,
    steps JSONB NOT NULL, -- Array of workflow steps
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    -- Audit
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(name)
);

-- Workflow executions
CREATE TABLE reconciliation_workflow_executions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workflow_id UUID NOT NULL REFERENCES reconciliation_workflows(id),
    
    -- Context
    triggered_by VARCHAR(100),
    context_data JSONB DEFAULT '{}',
    
    -- Status tracking
    status VARCHAR(20) DEFAULT 'INITIATED' CHECK (
        status IN ('INITIATED', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED', 'SUSPENDED')
    ),
    current_step VARCHAR(100),
    
    -- Timestamps
    start_time TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    end_time TIMESTAMP WITH TIME ZONE,
    
    -- Step tracking
    step_history JSONB DEFAULT '[]'
);

-- =====================================================
-- REPORTING AND ANALYTICS
-- =====================================================

-- Reconciliation metrics (daily aggregates)
CREATE TABLE reconciliation_metrics (
    metric_date DATE PRIMARY KEY,
    bank_code VARCHAR(10) NOT NULL,
    account_number VARCHAR(50) NOT NULL,
    
    -- Job metrics
    total_jobs INTEGER DEFAULT 0,
    successful_jobs INTEGER DEFAULT 0,
    failed_jobs INTEGER DEFAULT 0,
    average_processing_time INTEGER, -- milliseconds
    
    -- Transaction metrics
    total_transactions_processed INTEGER DEFAULT 0,
    total_matches INTEGER DEFAULT 0,
    total_discrepancies INTEGER DEFAULT 0,
    average_reconciliation_rate DECIMAL(5,4),
    
    -- Financial metrics
    total_amount_processed DECIMAL(15,2) DEFAULT 0,
    total_amount_matched DECIMAL(15,2) DEFAULT 0,
    total_amount_discrepancy DECIMAL(15,2) DEFAULT 0,
    
    -- Risk metrics
    high_risk_discrepancies INTEGER DEFAULT 0,
    critical_risk_discrepancies INTEGER DEFAULT 0,
    total_risk_exposure DECIMAL(15,2) DEFAULT 0,
    
    -- Discrepancy breakdown
    discrepancy_type_breakdown JSONB DEFAULT '{}',
    
    -- System metrics
    system_performance JSONB DEFAULT '{}',
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(metric_date, bank_code, account_number)
);

-- Compliance reporting
CREATE TABLE compliance_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    report_type VARCHAR(30) NOT NULL CHECK (report_type IN (
        'DAILY_RECONCILIATION', 'MONTHLY_SUMMARY', 'QUARTERLY_REVIEW',
        'ANNUAL_AUDIT', 'REGULATORY_FILING', 'EXCEPTION_REPORT'
    )),
    
    -- Report parameters
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    regulatory_framework VARCHAR(100),
    
    -- Report status
    status VARCHAR(20) DEFAULT 'DRAFT' CHECK (
        status IN ('DRAFT', 'REVIEW', 'APPROVED', 'SUBMITTED', 'ARCHIVED')
    ),
    overall_compliance VARCHAR(20) CHECK (
        overall_compliance IN ('COMPLIANT', 'NON_COMPLIANT', 'PARTIAL_COMPLIANCE', 'UNDER_REVIEW')
    ),
    
    -- Report content
    findings JSONB DEFAULT '[]',
    recommendations JSONB DEFAULT '[]',
    attachments JSONB DEFAULT '[]',
    
    -- Workflow
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    generated_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    reviewed_by UUID REFERENCES users(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    approved_by UUID REFERENCES users(id),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- MACHINE LEARNING AND AI FEATURES
-- =====================================================

-- ML model management
CREATE TABLE ml_reconciliation_models (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Model configuration
    model_type VARCHAR(30) NOT NULL CHECK (model_type IN (
        'CLASSIFICATION', 'MATCHING', 'FRAUD_DETECTION', 'RISK_SCORING', 
        'ANOMALY_DETECTION', 'TIME_SERIES'
    )),
    version VARCHAR(20) NOT NULL,
    
    -- Training information
    training_start_date DATE,
    training_end_date DATE,
    training_record_count INTEGER,
    features JSONB, -- Array of feature names
    
    -- Performance metrics
    accuracy DECIMAL(5,4),
    precision DECIMAL(5,4),
    recall DECIMAL(5,4),
    f1_score DECIMAL(5,4),
    confusion_matrix JSONB,
    
    -- Model artifacts
    model_path VARCHAR(500),
    model_parameters JSONB,
    
    -- Status
    is_active BOOLEAN DEFAULT false,
    last_trained TIMESTAMP WITH TIME ZONE,
    next_training_due TIMESTAMP WITH TIME ZONE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(name, version)
);

-- Predictive insights
CREATE TABLE predictive_insights (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    insight_type VARCHAR(30) NOT NULL CHECK (insight_type IN (
        'FRAUD_RISK', 'PROCESSING_DELAY', 'PATTERN_ANOMALY', 
        'VOLUME_PREDICTION', 'QUALITY_DEGRADATION', 'SYSTEM_PERFORMANCE'
    )),
    
    -- Insight details
    description TEXT NOT NULL,
    confidence DECIMAL(5,4) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
    impact_level VARCHAR(10) NOT NULL CHECK (impact_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    recommendation TEXT,
    
    -- Supporting data
    data_points JSONB DEFAULT '[]',
    model_used UUID REFERENCES ml_reconciliation_models(id),
    
    -- Validity
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    valid_until TIMESTAMP WITH TIME ZONE,
    
    -- Feedback
    feedback_rating INTEGER CHECK (feedback_rating >= 1 AND feedback_rating <= 5),
    feedback_notes TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- EXTERNAL SYSTEM INTEGRATIONS
-- =====================================================

-- External system configuration
CREATE TABLE external_system_integrations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    system_id VARCHAR(50) UNIQUE NOT NULL,
    system_name VARCHAR(200) NOT NULL,
    system_type VARCHAR(30) NOT NULL CHECK (system_type IN (
        'BANK_API', 'ERP_SYSTEM', 'PAYMENT_GATEWAY', 'ACCOUNTING_SOFTWARE',
        'TREASURY_SYSTEM', 'COMPLIANCE_SYSTEM'
    )),
    
    -- Connection configuration
    connection_config JSONB NOT NULL,
    
    -- Data mapping
    field_mappings JSONB DEFAULT '[]',
    
    -- Sync configuration
    sync_schedule VARCHAR(100), -- Cron expression
    last_sync_at TIMESTAMP WITH TIME ZONE,
    next_sync_at TIMESTAMP WITH TIME ZONE,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    connection_status VARCHAR(20) DEFAULT 'DISCONNECTED' CHECK (
        connection_status IN ('CONNECTED', 'DISCONNECTED', 'ERROR', 'MAINTENANCE')
    ),
    
    -- Monitoring
    success_count INTEGER DEFAULT 0,
    failure_count INTEGER DEFAULT 0,
    last_error TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Integration logs
CREATE TABLE integration_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    system_id VARCHAR(50) NOT NULL REFERENCES external_system_integrations(system_id),
    
    -- Operation details
    operation_type VARCHAR(50) NOT NULL, -- 'FETCH', 'PUSH', 'SYNC', etc.
    operation_status VARCHAR(20) NOT NULL CHECK (
        operation_status IN ('SUCCESS', 'FAILED', 'PARTIAL', 'CANCELLED')
    ),
    
    -- Metrics
    records_processed INTEGER DEFAULT 0,
    processing_time INTEGER, -- milliseconds
    
    -- Details
    request_data JSONB,
    response_data JSONB,
    error_details TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
) PARTITION BY RANGE (created_at);

-- Create partitions for integration_logs (monthly)
CREATE TABLE integration_logs_2025_01 PARTITION OF integration_logs
    FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');

CREATE TABLE integration_logs_2025_02 PARTITION OF integration_logs
    FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');

CREATE TABLE integration_logs_2025_03 PARTITION OF integration_logs
    FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

-- Bank statements indexes
CREATE INDEX idx_bank_statements_account_date ON bank_statements(bank_code, account_number, statement_date);
CREATE INDEX idx_bank_statements_status ON bank_statements(status, created_at);
CREATE INDEX idx_bank_statements_processed ON bank_statements(processed_at) WHERE processed_at IS NOT NULL;

-- Bank statement transactions indexes (applied to all partitions)
CREATE INDEX idx_bank_stmt_txns_statement_id ON bank_statement_transactions(statement_id);
CREATE INDEX idx_bank_stmt_txns_date ON bank_statement_transactions(transaction_date, value_date);
CREATE INDEX idx_bank_stmt_txns_amount ON bank_statement_transactions(debit_amount, credit_amount);
CREATE INDEX idx_bank_stmt_txns_references ON bank_statement_transactions(reference_number, utr_number);
CREATE INDEX idx_bank_stmt_txns_reconciliation ON bank_statement_transactions(reconciliation_status, matched_at);

-- GIN indexes for JSONB fields
CREATE INDEX idx_bank_stmt_txns_metadata ON bank_statement_transactions USING GIN(bank_metadata);
CREATE INDEX idx_bank_statements_metadata ON bank_statements USING GIN(metadata);

-- Text search indexes
CREATE INDEX idx_bank_stmt_txns_description ON bank_statement_transactions USING GIN(to_tsvector('english', description));

-- Reconciliation indexes
CREATE INDEX idx_recon_jobs_date_bank ON reconciliation_jobs(statement_date, bank_code, account_number);
CREATE INDEX idx_recon_matches_job_bank ON reconciliation_matches(job_id, bank_statement_id);
CREATE INDEX idx_recon_discrepancies_job_status ON reconciliation_discrepancies(job_id, status);
CREATE INDEX idx_recon_discrepancies_risk ON reconciliation_discrepancies(risk_level, amount DESC);
CREATE INDEX idx_recon_discrepancies_assigned ON reconciliation_discrepancies(assigned_to, status);

-- Rules and workflows indexes
CREATE INDEX idx_recon_rules_type_active ON reconciliation_rules(rule_type, is_active);
CREATE INDEX idx_recon_workflows_active ON reconciliation_workflows(is_active);

-- Analytics indexes
CREATE INDEX idx_recon_metrics_date ON reconciliation_metrics(metric_date DESC);
CREATE INDEX idx_compliance_reports_type_period ON compliance_reports(report_type, period_start, period_end);

-- =====================================================
-- VIEWS FOR REPORTING
-- =====================================================

-- Daily reconciliation summary view
CREATE VIEW daily_reconciliation_summary AS
SELECT 
    rj.statement_date,
    rj.bank_code,
    rj.account_number,
    COUNT(rj.id) as total_jobs,
    SUM(rj.total_matches) as total_matches,
    SUM(rj.total_discrepancies) as total_discrepancies,
    AVG(rj.reconciliation_rate) as avg_reconciliation_rate,
    SUM(rj.total_bank_amount) as total_bank_amount,
    SUM(rj.total_internal_amount) as total_internal_amount,
    SUM(rj.net_difference) as total_net_difference,
    COUNT(CASE WHEN rj.status = 'COMPLETED' THEN 1 END) as successful_jobs,
    COUNT(CASE WHEN rj.status = 'FAILED' THEN 1 END) as failed_jobs
FROM reconciliation_jobs rj
GROUP BY rj.statement_date, rj.bank_code, rj.account_number;

-- Unresolved discrepancies view
CREATE VIEW unresolved_discrepancies AS
SELECT 
    rd.*,
    rj.statement_date,
    rj.bank_code,
    rj.account_number,
    EXTRACT(DAYS FROM NOW() - rd.detected_at) as days_open,
    CASE 
        WHEN rd.due_date IS NOT NULL AND rd.due_date < NOW() THEN true 
        ELSE false 
    END as is_overdue
FROM reconciliation_discrepancies rd
JOIN reconciliation_jobs rj ON rd.job_id = rj.id
WHERE rd.status IN ('OPEN', 'IN_PROGRESS', 'ESCALATED');

-- Match confidence analysis view
CREATE VIEW match_confidence_analysis AS
SELECT 
    rm.job_id,
    rm.match_type,
    COUNT(*) as match_count,
    AVG(rm.confidence) as avg_confidence,
    MIN(rm.confidence) as min_confidence,
    MAX(rm.confidence) as max_confidence,
    COUNT(CASE WHEN rm.confidence < 0.7 THEN 1 END) as low_confidence_matches,
    COUNT(CASE WHEN rm.status = 'DISPUTED' THEN 1 END) as disputed_matches
FROM reconciliation_matches rm
GROUP BY rm.job_id, rm.match_type;

-- Risk exposure summary view
CREATE VIEW risk_exposure_summary AS
SELECT 
    rd.risk_level,
    rd.discrepancy_type,
    COUNT(*) as discrepancy_count,
    SUM(rd.amount) as total_exposure,
    AVG(rd.amount) as avg_amount,
    COUNT(CASE WHEN rd.status = 'OPEN' THEN 1 END) as open_count,
    COUNT(CASE WHEN rd.status = 'RESOLVED' THEN 1 END) as resolved_count
FROM reconciliation_discrepancies rd
GROUP BY rd.risk_level, rd.discrepancy_type;

-- =====================================================
-- FUNCTIONS AND TRIGGERS
-- =====================================================

-- Function to update reconciliation_metrics
CREATE OR REPLACE FUNCTION update_reconciliation_metrics()
RETURNS TRIGGER AS $$
BEGIN
    -- Update daily metrics when a job completes
    IF NEW.status = 'COMPLETED' AND OLD.status != 'COMPLETED' THEN
        INSERT INTO reconciliation_metrics (
            metric_date, bank_code, account_number,
            total_jobs, successful_jobs, total_transactions_processed,
            total_matches, total_discrepancies, average_reconciliation_rate
        ) VALUES (
            NEW.statement_date, NEW.bank_code, NEW.account_number,
            1, 1, NEW.records_processed,
            NEW.total_matches, NEW.total_discrepancies, NEW.reconciliation_rate
        )
        ON CONFLICT (metric_date, bank_code, account_number) 
        DO UPDATE SET
            total_jobs = reconciliation_metrics.total_jobs + 1,
            successful_jobs = reconciliation_metrics.successful_jobs + 1,
            total_transactions_processed = reconciliation_metrics.total_transactions_processed + NEW.records_processed,
            total_matches = reconciliation_metrics.total_matches + NEW.total_matches,
            total_discrepancies = reconciliation_metrics.total_discrepancies + NEW.total_discrepancies,
            average_reconciliation_rate = (
                (reconciliation_metrics.average_reconciliation_rate * reconciliation_metrics.successful_jobs + NEW.reconciliation_rate) / 
                (reconciliation_metrics.successful_jobs + 1)
            ),
            updated_at = NOW();
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for reconciliation job completion
CREATE TRIGGER trg_update_reconciliation_metrics
    AFTER UPDATE ON reconciliation_jobs
    FOR EACH ROW
    EXECUTE FUNCTION update_reconciliation_metrics();

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at triggers to relevant tables
CREATE TRIGGER trg_bank_statements_updated_at
    BEFORE UPDATE ON bank_statements
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_reconciliation_discrepancies_updated_at
    BEFORE UPDATE ON reconciliation_discrepancies
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- PERMISSIONS AND SECURITY
-- =====================================================

-- Create roles for reconciliation system
CREATE ROLE reconciliation_admin;
CREATE ROLE reconciliation_analyst;
CREATE ROLE reconciliation_viewer;

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO reconciliation_admin;
GRANT SELECT, INSERT, UPDATE ON bank_statements, bank_statement_transactions, 
      reconciliation_jobs, reconciliation_matches, reconciliation_discrepancies 
      TO reconciliation_analyst;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO reconciliation_viewer;

-- Row-level security (example for multi-tenant scenarios)
ALTER TABLE bank_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE reconciliation_jobs ENABLE ROW LEVEL SECURITY;

-- Example RLS policy (customize based on your needs)
CREATE POLICY bank_statements_user_access ON bank_statements
    FOR ALL TO reconciliation_analyst
    USING (created_by = current_user_id() OR 'reconciliation_admin' = ANY(current_user_roles()));

-- =====================================================
-- INITIAL DATA AND CONFIGURATION
-- =====================================================

-- Insert default reconciliation rules
INSERT INTO reconciliation_rules (name, description, rule_type, priority, conditions, actions, created_by) VALUES
('Exact UTR Match', 'Automatically match transactions with identical UTR numbers and amounts', 'AUTO_MATCH', 10,
 '[{"field": "utr_number", "operator": "equals", "dataType": "string"}, {"field": "amount", "operator": "equals", "dataType": "number"}]',
 '[{"actionType": "AUTO_MATCH", "parameters": {"confidence": 0.95}, "sequence": 1}]',
 '00000000-0000-0000-0000-000000000001'),

('High Amount Alert', 'Generate alert for high-value unmatched transactions', 'ALERT', 20,
 '[{"field": "amount", "operator": "greater_than", "value": 1000000, "dataType": "number"}, {"field": "reconciliation_status", "operator": "equals", "value": "UNMATCHED", "dataType": "string"}]',
 '[{"actionType": "SEND_ALERT", "parameters": {"recipients": ["finance-manager@apent.com"], "severity": "HIGH"}, "sequence": 1}]',
 '00000000-0000-0000-0000-000000000001'),

('Critical Amount Escalation', 'Escalate critical amount discrepancies', 'ESCALATION', 5,
 '[{"field": "amount", "operator": "greater_than", "value": 5000000, "dataType": "number"}, {"field": "risk_level", "operator": "equals", "value": "CRITICAL", "dataType": "string"}]',
 '[{"actionType": "ESCALATE", "parameters": {"escalate_to": "CFO", "priority": "URGENT"}, "sequence": 1}]',
 '00000000-0000-0000-0000-000000000001');

-- =====================================================
-- MAINTENANCE AND CLEANUP
-- =====================================================

-- Function to archive old reconciliation data
CREATE OR REPLACE FUNCTION archive_old_reconciliation_data(archive_days INTEGER DEFAULT 365)
RETURNS INTEGER AS $$
DECLARE
    archived_count INTEGER := 0;
    cutoff_date DATE;
BEGIN
    cutoff_date := CURRENT_DATE - INTERVAL '1 day' * archive_days;
    
    -- Archive old reconciliation jobs
    WITH archived AS (
        DELETE FROM reconciliation_jobs 
        WHERE statement_date < cutoff_date 
        AND status IN ('COMPLETED', 'FAILED')
        RETURNING *
    )
    SELECT COUNT(*) INTO archived_count FROM archived;
    
    RETURN archived_count;
END;
$$ LANGUAGE plpgsql;

-- Scheduled cleanup function (to be called by cron or scheduled job)
CREATE OR REPLACE FUNCTION cleanup_reconciliation_logs()
RETURNS VOID AS $$
BEGIN
    -- Delete old integration logs (keep 90 days)
    DELETE FROM integration_logs 
    WHERE created_at < NOW() - INTERVAL '90 days';
    
    -- Delete old rule execution history (keep 180 days)
    DELETE FROM reconciliation_rule_executions 
    WHERE created_at < NOW() - INTERVAL '180 days';
    
    -- Vacuum and analyze tables
    ANALYZE bank_statement_transactions;
    ANALYZE reconciliation_jobs;
    ANALYZE reconciliation_matches;
    ANALYZE reconciliation_discrepancies;
END;
$$ LANGUAGE plpgsql;

-- Create indexes on partition key for better performance
CREATE INDEX CONCURRENTLY idx_integration_logs_created_at 
    ON integration_logs(created_at);

COMMIT;
