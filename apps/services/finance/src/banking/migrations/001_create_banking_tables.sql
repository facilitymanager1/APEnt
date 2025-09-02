-- Multi-Provider Banking System Database Migration
-- Creates tables for transaction logging, idempotency, and audit trails

-- =================================
-- BANK TRANSACTIONS TABLE
-- =================================
-- Core table for transaction logging and idempotency
CREATE TABLE IF NOT EXISTS bank_txn (
    id SERIAL PRIMARY KEY,
    op TEXT NOT NULL CHECK (op IN (
        'PAYMENT_NEFT', 'PAYMENT_RTGS', 'PAYMENT_IMPS',
        'COLLECTION_CREATE_VIRTUAL_ACCOUNT', 'COLLECTION_UPDATE_VIRTUAL_ACCOUNT', 'COLLECTION_DELETE_VIRTUAL_ACCOUNT',
        'STATEMENT_FETCH', 'STATEMENT_DOWNLOAD',
        'TAX_CHALLAN_CREATE', 'TAX_CHALLAN_STATUS',
        'ACCOUNT_BALANCE', 'TRANSACTION_STATUS'
    )),
    idempotency_key TEXT NOT NULL,
    provider TEXT NOT NULL CHECK (provider IN ('HDFC', 'BOB')),
    decision TEXT NOT NULL CHECK (decision IN ('PRIMARY', 'FALLBACK', 'FORCED')),
    provider_ref TEXT,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'UNKNOWN', 'PROCESSING')),
    amount DECIMAL(15,2),
    currency CHAR(3) DEFAULT 'INR',
    customer_ref TEXT,
    user_id TEXT,
    correlation_id TEXT,
    payload_json JSONB,
    response_json JSONB,
    error_code TEXT,
    error_message TEXT,
    processing_time_ms INTEGER,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    -- Idempotency constraint - one transaction per operation + idempotency key
    UNIQUE(op, idempotency_key)
);

-- =================================
-- VIRTUAL ACCOUNTS TABLE
-- =================================
-- Track virtual accounts created across providers
CREATE TABLE IF NOT EXISTS virtual_accounts (
    id SERIAL PRIMARY KEY,
    provider TEXT NOT NULL CHECK (provider IN ('HDFC', 'BOB')),
    virtual_account_id TEXT NOT NULL,
    account_number TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    customer_ref TEXT NOT NULL,
    ifsc_code TEXT,
    upi_id TEXT,
    qr_code TEXT,
    amount DECIMAL(15,2),
    description TEXT,
    status TEXT DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'EXPIRED')),
    valid_until TIMESTAMPTZ,
    allow_partial_payments BOOLEAN DEFAULT true,
    max_payments INTEGER,
    collections_enabled BOOLEAN DEFAULT true,
    total_collected DECIMAL(15,2) DEFAULT 0,
    collection_count INTEGER DEFAULT 0,
    notification_urls TEXT[],
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    -- Unique constraint per provider
    UNIQUE(provider, virtual_account_id)
);

-- =================================
-- VIRTUAL ACCOUNT COLLECTIONS TABLE
-- =================================
-- Track individual collections on virtual accounts
CREATE TABLE IF NOT EXISTS va_collections (
    id SERIAL PRIMARY KEY,
    virtual_account_id INTEGER REFERENCES virtual_accounts(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('HDFC', 'BOB')),
    collection_ref TEXT NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    currency CHAR(3) DEFAULT 'INR',
    payer_name TEXT,
    payer_account TEXT,
    payer_ifsc TEXT,
    utr_number TEXT,
    bank_ref TEXT,
    collection_mode TEXT,
    status TEXT DEFAULT 'SUCCESS' CHECK (status IN ('SUCCESS', 'FAILED', 'PENDING')),
    collected_at TIMESTAMPTZ DEFAULT now(),
    settlement_date DATE,
    charges DECIMAL(10,2),
    net_amount DECIMAL(15,2),
    raw_data JSONB,
    
    -- Ensure unique collections per provider
    UNIQUE(provider, collection_ref)
);

-- =================================
-- TAX CHALLANS TABLE
-- =================================
-- Track tax challan creation and payments
CREATE TABLE IF NOT EXISTS tax_challans (
    id SERIAL PRIMARY KEY,
    provider TEXT NOT NULL CHECK (provider IN ('HDFC', 'BOB')),
    challan_id TEXT NOT NULL,
    bsr_code TEXT,
    challan_type TEXT NOT NULL CHECK (challan_type IN ('ADVANCE_TAX', 'SELF_ASSESSMENT', 'TDS', 'TCS')),
    tax_type TEXT NOT NULL CHECK (tax_type IN ('INCOME_TAX', 'CORPORATE_TAX', 'GST')),
    amount DECIMAL(15,2) NOT NULL,
    assessment_year TEXT NOT NULL,
    pan_number TEXT NOT NULL,
    tan_number TEXT,
    payer_name TEXT,
    payer_address JSONB,
    bank_branch TEXT,
    status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED')),
    payment_date TIMESTAMPTZ,
    receipt_number TEXT,
    download_url TEXT,
    charges DECIMAL(10,2),
    net_amount DECIMAL(15,2),
    raw_data JSONB,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    -- Unique constraint per provider
    UNIQUE(provider, challan_id)
);

-- =================================
-- ACCOUNT STATEMENTS TABLE
-- =================================
-- Cache account statements to avoid repeated API calls
CREATE TABLE IF NOT EXISTS account_statements (
    id SERIAL PRIMARY KEY,
    provider TEXT NOT NULL CHECK (provider IN ('HDFC', 'BOB')),
    account_number TEXT NOT NULL,
    from_date DATE NOT NULL,
    to_date DATE NOT NULL,
    format TEXT DEFAULT 'JSON' CHECK (format IN ('JSON', 'PDF', 'CSV', 'XLS')),
    opening_balance DECIMAL(15,2),
    closing_balance DECIMAL(15,2),
    total_credits DECIMAL(15,2),
    total_debits DECIMAL(15,2),
    transaction_count INTEGER,
    download_url TEXT,
    statement_data JSONB, -- Store transaction details
    generated_at TIMESTAMPTZ DEFAULT now(),
    expires_at TIMESTAMPTZ DEFAULT (now() + INTERVAL '24 hours'),
    
    -- Unique constraint for caching
    UNIQUE(provider, account_number, from_date, to_date, format)
);

-- =================================
-- PROVIDER HEALTH CHECKS TABLE
-- =================================
-- Track provider health and availability
CREATE TABLE IF NOT EXISTS provider_health (
    id SERIAL PRIMARY KEY,
    provider TEXT NOT NULL CHECK (provider IN ('HDFC', 'BOB')),
    is_healthy BOOLEAN DEFAULT false,
    last_check_at TIMESTAMPTZ DEFAULT now(),
    response_time_ms INTEGER,
    error_message TEXT,
    consecutive_failures INTEGER DEFAULT 0,
    last_success_at TIMESTAMPTZ,
    metadata JSONB
);

-- =================================
-- WEBHOOK EVENTS TABLE
-- =================================
-- Log all incoming webhook events for audit and debugging
CREATE TABLE IF NOT EXISTS webhook_events (
    id SERIAL PRIMARY KEY,
    provider TEXT NOT NULL CHECK (provider IN ('HDFC', 'BOB')),
    event_type TEXT NOT NULL,
    provider_ref TEXT,
    customer_ref TEXT,
    amount DECIMAL(15,2),
    currency CHAR(3) DEFAULT 'INR',
    status TEXT,
    signature TEXT,
    headers JSONB,
    payload JSONB NOT NULL,
    processed BOOLEAN DEFAULT false,
    processed_at TIMESTAMPTZ,
    error_message TEXT,
    received_at TIMESTAMPTZ DEFAULT now()
);

-- =================================
-- AUDIT LOGS TABLE
-- =================================
-- Comprehensive audit trail for all banking operations
CREATE TABLE IF NOT EXISTS banking_audit_logs (
    id SERIAL PRIMARY KEY,
    operation_type TEXT NOT NULL,
    provider TEXT CHECK (provider IN ('HDFC', 'BOB')),
    user_id TEXT,
    customer_ref TEXT,
    correlation_id TEXT,
    request_data JSONB,
    response_data JSONB,
    status TEXT NOT NULL CHECK (status IN ('SUCCESS', 'FAILED', 'PENDING')),
    error_code TEXT,
    error_message TEXT,
    ip_address INET,
    user_agent TEXT,
    processing_time_ms INTEGER,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- =================================
-- CONFIGURATION TABLE
-- =================================
-- Store dynamic configuration for providers and operations
CREATE TABLE IF NOT EXISTS banking_config (
    id SERIAL PRIMARY KEY,
    config_key TEXT NOT NULL UNIQUE,
    config_value JSONB NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- =================================
-- INDEXES FOR PERFORMANCE
-- =================================

-- Bank transactions indexes
CREATE INDEX IF NOT EXISTS idx_bank_txn_provider ON bank_txn(provider);
CREATE INDEX IF NOT EXISTS idx_bank_txn_status ON bank_txn(status);
CREATE INDEX IF NOT EXISTS idx_bank_txn_decision ON bank_txn(decision);
CREATE INDEX IF NOT EXISTS idx_bank_txn_created_at ON bank_txn(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bank_txn_provider_ref ON bank_txn(provider_ref) WHERE provider_ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bank_txn_customer_ref ON bank_txn(customer_ref) WHERE customer_ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bank_txn_user_id ON bank_txn(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bank_txn_correlation_id ON bank_txn(correlation_id) WHERE correlation_id IS NOT NULL;

-- Virtual accounts indexes
CREATE INDEX IF NOT EXISTS idx_va_provider ON virtual_accounts(provider);
CREATE INDEX IF NOT EXISTS idx_va_customer_ref ON virtual_accounts(customer_ref);
CREATE INDEX IF NOT EXISTS idx_va_status ON virtual_accounts(status);
CREATE INDEX IF NOT EXISTS idx_va_created_at ON virtual_accounts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_va_valid_until ON virtual_accounts(valid_until) WHERE valid_until IS NOT NULL;

-- Collections indexes
CREATE INDEX IF NOT EXISTS idx_collections_va_id ON va_collections(virtual_account_id);
CREATE INDEX IF NOT EXISTS idx_collections_provider ON va_collections(provider);
CREATE INDEX IF NOT EXISTS idx_collections_collected_at ON va_collections(collected_at DESC);
CREATE INDEX IF NOT EXISTS idx_collections_utr ON va_collections(utr_number) WHERE utr_number IS NOT NULL;

-- Tax challans indexes
CREATE INDEX IF NOT EXISTS idx_challans_provider ON tax_challans(provider);
CREATE INDEX IF NOT EXISTS idx_challans_pan ON tax_challans(pan_number);
CREATE INDEX IF NOT EXISTS idx_challans_status ON tax_challans(status);
CREATE INDEX IF NOT EXISTS idx_challans_payment_date ON tax_challans(payment_date) WHERE payment_date IS NOT NULL;

-- Statements indexes
CREATE INDEX IF NOT EXISTS idx_statements_provider_account ON account_statements(provider, account_number);
CREATE INDEX IF NOT EXISTS idx_statements_generated_at ON account_statements(generated_at DESC);
CREATE INDEX IF NOT EXISTS idx_statements_expires_at ON account_statements(expires_at);

-- Webhook events indexes
CREATE INDEX IF NOT EXISTS idx_webhooks_provider ON webhook_events(provider);
CREATE INDEX IF NOT EXISTS idx_webhooks_event_type ON webhook_events(event_type);
CREATE INDEX IF NOT EXISTS idx_webhooks_received_at ON webhook_events(received_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhooks_processed ON webhook_events(processed);
CREATE INDEX IF NOT EXISTS idx_webhooks_provider_ref ON webhook_events(provider_ref) WHERE provider_ref IS NOT NULL;

-- Audit logs indexes
CREATE INDEX IF NOT EXISTS idx_audit_operation_type ON banking_audit_logs(operation_type);
CREATE INDEX IF NOT EXISTS idx_audit_provider ON banking_audit_logs(provider) WHERE provider IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_user_id ON banking_audit_logs(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON banking_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_correlation_id ON banking_audit_logs(correlation_id) WHERE correlation_id IS NOT NULL;

-- =================================
-- VIEWS FOR REPORTING
-- =================================

-- Transaction summary view
CREATE OR REPLACE VIEW transaction_summary AS
SELECT 
    provider,
    op,
    status,
    decision,
    COUNT(*) as transaction_count,
    SUM(amount) as total_amount,
    AVG(processing_time_ms) as avg_processing_time,
    DATE(created_at) as transaction_date
FROM bank_txn
WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY provider, op, status, decision, DATE(created_at)
ORDER BY transaction_date DESC, provider, op;

-- Provider performance view
CREATE OR REPLACE VIEW provider_performance AS
SELECT 
    provider,
    COUNT(*) as total_transactions,
    COUNT(CASE WHEN status = 'SUCCESS' THEN 1 END) as successful_transactions,
    COUNT(CASE WHEN status = 'FAILED' THEN 1 END) as failed_transactions,
    COUNT(CASE WHEN decision = 'PRIMARY' THEN 1 END) as primary_usage,
    COUNT(CASE WHEN decision = 'FALLBACK' THEN 1 END) as fallback_usage,
    ROUND(AVG(processing_time_ms)::numeric, 2) as avg_response_time,
    DATE(created_at) as report_date
FROM bank_txn
WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'
GROUP BY provider, DATE(created_at)
ORDER BY report_date DESC, provider;

-- Virtual account statistics view
CREATE OR REPLACE VIEW va_statistics AS
SELECT 
    va.provider,
    COUNT(va.id) as total_accounts,
    COUNT(CASE WHEN va.status = 'ACTIVE' THEN 1 END) as active_accounts,
    SUM(va.total_collected) as total_collected,
    AVG(va.total_collected) as avg_collected_per_account,
    COUNT(vc.id) as total_collections,
    DATE(va.created_at) as creation_date
FROM virtual_accounts va
LEFT JOIN va_collections vc ON va.id = vc.virtual_account_id
WHERE va.created_at >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY va.provider, DATE(va.created_at)
ORDER BY creation_date DESC, va.provider;

-- =================================
-- FUNCTIONS FOR DATA CLEANUP
-- =================================

-- Function to clean up old statement cache
CREATE OR REPLACE FUNCTION cleanup_expired_statements()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM account_statements 
    WHERE expires_at < now();
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Function to archive old audit logs
CREATE OR REPLACE FUNCTION archive_old_audit_logs(retention_days INTEGER DEFAULT 2555)
RETURNS INTEGER AS $$
DECLARE
    archived_count INTEGER;
BEGIN
    -- In a real implementation, this would move to archive table
    -- For now, just delete very old records
    DELETE FROM banking_audit_logs 
    WHERE created_at < (CURRENT_DATE - INTERVAL '1 day' * retention_days);
    
    GET DIAGNOSTICS archived_count = ROW_COUNT;
    
    RETURN archived_count;
END;
$$ LANGUAGE plpgsql;

-- =================================
-- INITIAL CONFIGURATION DATA
-- =================================

-- Insert initial provider health records
INSERT INTO provider_health (provider, is_healthy) 
VALUES ('HDFC', false), ('BOB', false)
ON CONFLICT DO NOTHING;

-- Insert default configuration
INSERT INTO banking_config (config_key, config_value, description) VALUES
('provider_timeout_hdfc', '"30000"', 'HDFC API timeout in milliseconds'),
('provider_timeout_bob', '"30000"', 'BOB API timeout in milliseconds'),
('max_retry_attempts', '"3"', 'Maximum retry attempts for failed operations'),
('enable_fallback', 'true', 'Enable automatic fallback to secondary provider'),
('statement_cache_ttl', '"3600"', 'Statement cache TTL in seconds'),
('webhook_tolerance_seconds', '"300"', 'Webhook timestamp tolerance'),
('max_neft_amount', '"1000000"', 'Maximum NEFT transaction amount'),
('max_rtgs_amount', '"50000000"', 'Maximum RTGS transaction amount'),
('max_imps_amount', '"500000"', 'Maximum IMPS transaction amount')
ON CONFLICT (config_key) DO NOTHING;

-- =================================
-- MAINTENANCE PROCEDURES
-- =================================

-- Create a maintenance schedule (requires pg_cron extension)
-- SELECT cron.schedule('cleanup-statements', '0 2 * * *', 'SELECT cleanup_expired_statements();');
-- SELECT cron.schedule('archive-logs', '0 3 * * 0', 'SELECT archive_old_audit_logs();');

-- =================================
-- GRANTS AND PERMISSIONS
-- =================================
-- Uncomment and modify as needed for your security model

-- GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO finance_app;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO finance_app;
-- GRANT SELECT ON transaction_summary, provider_performance, va_statistics TO finance_readonly;

COMMIT;
