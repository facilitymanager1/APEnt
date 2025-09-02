-- =====================================================
-- V7__Create_triggers_views_and_final_setup.sql
-- Flyway Migration: Triggers, views, and final setup
-- =====================================================

-- =====================================================
-- TRIGGERS AND FUNCTIONS
-- =====================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at trigger to all relevant tables
DO $$
DECLARE
    table_name text;
BEGIN
    FOR table_name IN 
        SELECT t.table_name 
        FROM information_schema.columns t 
        WHERE t.column_name = 'updated_at' 
        AND t.table_schema = 'public'
        AND t.table_name NOT LIKE '%_202%' -- Exclude partition tables
    LOOP
        EXECUTE format('
            CREATE TRIGGER update_%I_updated_at 
            BEFORE UPDATE ON %I 
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()', 
            table_name, table_name);
    END LOOP;
END $$;

-- =====================================================
-- VIEWS
-- =====================================================

-- Active users view
CREATE VIEW active_users AS
SELECT u.*, 
       array_agg(DISTINCT r.name) FILTER (WHERE r.name IS NOT NULL) as role_names,
       array_agg(DISTINCT r.permissions) FILTER (WHERE r.permissions IS NOT NULL) as all_permissions
FROM users u
LEFT JOIN user_roles ur ON u.id = ur.user_id AND ur.is_active = true
LEFT JOIN roles r ON ur.role_id = r.id AND r.is_active = true
WHERE u.is_active = true
GROUP BY u.id, u.email, u.username, u.password_hash, u.first_name, u.last_name, 
         u.phone, u.employee_id, u.department, u.manager_id, u.is_active, 
         u.email_verified, u.last_login_at, u.password_changed_at, u.profile, 
         u.preferences, u.created_at, u.updated_at, u.created_by, u.updated_by;

-- Invoice summary view
CREATE VIEW invoice_summary AS
SELECT 
    DATE_TRUNC('month', invoice_date) as month,
    invoice_type,
    COUNT(*) as invoice_count,
    SUM(total_amount) as total_amount,
    AVG(total_amount) as average_amount,
    COUNT(CASE WHEN status = 'paid' THEN 1 END) as paid_count,
    COUNT(CASE WHEN status = 'overdue' THEN 1 END) as overdue_count
FROM invoices
GROUP BY DATE_TRUNC('month', invoice_date), invoice_type;

-- Vendor performance view
CREATE VIEW vendor_performance AS
SELECT 
    v.id,
    v.name,
    v.vendor_code,
    COUNT(po.id) as total_orders,
    SUM(po.total_amount) as total_order_value,
    AVG(po.total_amount) as average_order_value,
    COUNT(CASE WHEN po.status = 'completed' THEN 1 END) as completed_orders,
    ROUND(
        COUNT(CASE WHEN po.status = 'completed' THEN 1 END)::decimal / 
        NULLIF(COUNT(po.id), 0) * 100, 2
    ) as completion_rate
FROM vendors v
LEFT JOIN purchase_orders po ON v.id = po.vendor_id
WHERE v.status = 'active'
GROUP BY v.id, v.name, v.vendor_code;

-- Inventory status view
CREATE VIEW inventory_status AS
SELECT 
    p.id as product_id,
    p.sku,
    p.name as product_name,
    p.minimum_stock_level,
    p.reorder_point,
    ci.current_quantity,
    ci.reserved_quantity,
    ci.available_quantity,
    ci.average_cost,
    CASE 
        WHEN ci.current_quantity <= p.minimum_stock_level THEN 'low_stock'
        WHEN ci.current_quantity <= p.reorder_point THEN 'reorder_needed'
        ELSE 'normal'
    END as stock_status
FROM products p
LEFT JOIN current_inventory ci ON p.id = ci.product_id
WHERE p.is_trackable = true;

-- =====================================================
-- SECURITY POLICIES (RLS)
-- =====================================================

-- Enable RLS on sensitive tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE incentive_payouts ENABLE ROW LEVEL SECURITY;

-- Example policies (customize based on your requirements)
CREATE POLICY users_select_policy ON users
    FOR SELECT
    USING (
        -- Users can see their own record and their direct reports
        id = COALESCE(current_setting('app.current_user_id', true)::uuid, '00000000-0000-0000-0000-000000000000'::uuid)
        OR manager_id = COALESCE(current_setting('app.current_user_id', true)::uuid, '00000000-0000-0000-0000-000000000000'::uuid)
        -- Add more conditions based on roles
    );

-- =====================================================
-- MAINTENANCE FUNCTIONS
-- =====================================================

-- Function to create new monthly partitions
CREATE OR REPLACE FUNCTION create_next_month_partitions()
RETURNS void AS $$
DECLARE
    next_month_start date;
    next_month_end date;
    partition_name text;
BEGIN
    next_month_start := date_trunc('month', CURRENT_DATE + interval '1 month');
    next_month_end := next_month_start + interval '1 month';
    
    -- Create inventory_ledger partition
    partition_name := 'inventory_ledger_' || to_char(next_month_start, 'YYYY_MM');
    EXECUTE format('
        CREATE TABLE IF NOT EXISTS %I PARTITION OF inventory_ledger
        FOR VALUES FROM (%L) TO (%L)',
        partition_name, next_month_start, next_month_end);
    
    -- Create invoices partition
    partition_name := 'invoices_' || to_char(next_month_start, 'YYYY_MM');
    EXECUTE format('
        CREATE TABLE IF NOT EXISTS %I PARTITION OF invoices
        FOR VALUES FROM (%L) TO (%L)',
        partition_name, next_month_start, next_month_end);
    
    RAISE NOTICE 'Created partitions for %', to_char(next_month_start, 'YYYY-MM');
END;
$$ LANGUAGE plpgsql;

-- Function to clean old partitions (older than 2 years)
CREATE OR REPLACE FUNCTION drop_old_partitions()
RETURNS void AS $$
DECLARE
    old_date date;
    partition_name text;
    partition_record record;
BEGIN
    old_date := date_trunc('month', CURRENT_DATE - interval '2 years');
    
    -- Find partitions older than 2 years
    FOR partition_record IN
        SELECT schemaname, tablename 
        FROM pg_tables 
        WHERE tablename LIKE 'inventory_ledger_%' 
           OR tablename LIKE 'invoices_%'
        AND tablename ~ '\d{4}_\d{2}$'
        AND to_date(right(tablename, 7), 'YYYY_MM') < old_date
    LOOP
        EXECUTE format('DROP TABLE IF EXISTS %I.%I', 
                      partition_record.schemaname, 
                      partition_record.tablename);
        RAISE NOTICE 'Dropped old partition %', partition_record.tablename;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- FINAL COMMENTS AND METADATA
-- =====================================================

COMMENT ON SCHEMA public IS 'APEnt Enterprise Database - Complete schema with partitioning, JSONB configurations, and performance optimizations';

-- Create a metadata table for schema versioning
CREATE TABLE schema_metadata (
    key VARCHAR(100) PRIMARY KEY,
    value TEXT,
    description TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

INSERT INTO schema_metadata (key, value, description) VALUES
('schema_version', '1.0.0', 'Current schema version'),
('migration_tool', 'flyway', 'Database migration tool used'),
('created_date', CURRENT_DATE::TEXT, 'Schema creation date'),
('database_type', 'postgresql', 'Database management system'),
('features', 'partitioning,jsonb,rls,triggers,views', 'Enabled database features');

-- Final success message
DO $$
BEGIN
    RAISE NOTICE 'APEnt Enterprise Database Schema v1.0.0 successfully created!';
    RAISE NOTICE 'Features: Partitioned tables, JSONB configurations, RLS policies, automated triggers';
    RAISE NOTICE 'Next steps: Configure application connection and run initial data migration';
END $$;
