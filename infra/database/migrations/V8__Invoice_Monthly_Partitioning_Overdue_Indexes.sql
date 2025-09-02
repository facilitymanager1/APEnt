-- =====================================================
-- Enhanced Invoice Table Monthly Partitioning and Overdue Indexes
-- =====================================================
-- This script converts the existing year-based invoice partitions to 
-- monthly partitions and creates optimized indexes for overdue status lookups

-- =====================================================
-- PART 1: BACKUP AND PREPARATION
-- =====================================================

-- Create backup table for existing data (optional but recommended)
CREATE TABLE invoices_backup AS 
SELECT * FROM invoices;

COMMENT ON TABLE invoices_backup IS 'Backup of invoices table before monthly partitioning conversion';

-- =====================================================
-- PART 2: DROP EXISTING YEAR-BASED PARTITIONS
-- =====================================================

-- Drop existing year-based partitions (data will be moved to new monthly partitions)
DROP TABLE IF EXISTS invoices_2023 CASCADE;
DROP TABLE IF EXISTS invoices_2024 CASCADE;
DROP TABLE IF EXISTS invoices_2025 CASCADE;
DROP TABLE IF EXISTS invoices_2026 CASCADE;

-- =====================================================
-- PART 3: CREATE MONTHLY PARTITIONS FOR CURRENT AND RECENT PERIODS
-- =====================================================

-- Create monthly partitions for the last 24 months and next 12 months
-- January 2024
CREATE TABLE invoices_2024_01 PARTITION OF invoices
    FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');

-- February 2024
CREATE TABLE invoices_2024_02 PARTITION OF invoices
    FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');

-- March 2024
CREATE TABLE invoices_2024_03 PARTITION OF invoices
    FOR VALUES FROM ('2024-03-01') TO ('2024-04-01');

-- April 2024
CREATE TABLE invoices_2024_04 PARTITION OF invoices
    FOR VALUES FROM ('2024-04-01') TO ('2024-05-01');

-- May 2024
CREATE TABLE invoices_2024_05 PARTITION OF invoices
    FOR VALUES FROM ('2024-05-01') TO ('2024-06-01');

-- June 2024
CREATE TABLE invoices_2024_06 PARTITION OF invoices
    FOR VALUES FROM ('2024-06-01') TO ('2024-07-01');

-- July 2024
CREATE TABLE invoices_2024_07 PARTITION OF invoices
    FOR VALUES FROM ('2024-07-01') TO ('2024-08-01');

-- August 2024
CREATE TABLE invoices_2024_08 PARTITION OF invoices
    FOR VALUES FROM ('2024-08-01') TO ('2024-09-01');

-- September 2024
CREATE TABLE invoices_2024_09 PARTITION OF invoices
    FOR VALUES FROM ('2024-09-01') TO ('2024-10-01');

-- October 2024
CREATE TABLE invoices_2024_10 PARTITION OF invoices
    FOR VALUES FROM ('2024-10-01') TO ('2024-11-01');

-- November 2024
CREATE TABLE invoices_2024_11 PARTITION OF invoices
    FOR VALUES FROM ('2024-11-01') TO ('2024-12-01');

-- December 2024
CREATE TABLE invoices_2024_12 PARTITION OF invoices
    FOR VALUES FROM ('2024-12-01') TO ('2025-01-01');

-- 2025 Monthly Partitions
CREATE TABLE invoices_2025_01 PARTITION OF invoices
    FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');

CREATE TABLE invoices_2025_02 PARTITION OF invoices
    FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');

CREATE TABLE invoices_2025_03 PARTITION OF invoices
    FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');

CREATE TABLE invoices_2025_04 PARTITION OF invoices
    FOR VALUES FROM ('2025-04-01') TO ('2025-05-01');

CREATE TABLE invoices_2025_05 PARTITION OF invoices
    FOR VALUES FROM ('2025-05-01') TO ('2025-06-01');

CREATE TABLE invoices_2025_06 PARTITION OF invoices
    FOR VALUES FROM ('2025-06-01') TO ('2025-07-01');

CREATE TABLE invoices_2025_07 PARTITION OF invoices
    FOR VALUES FROM ('2025-07-01') TO ('2025-08-01');

CREATE TABLE invoices_2025_08 PARTITION OF invoices
    FOR VALUES FROM ('2025-08-01') TO ('2025-09-01');

CREATE TABLE invoices_2025_09 PARTITION OF invoices
    FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');

CREATE TABLE invoices_2025_10 PARTITION OF invoices
    FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');

CREATE TABLE invoices_2025_11 PARTITION OF invoices
    FOR VALUES FROM ('2025-11-01') TO ('2025-12-01');

CREATE TABLE invoices_2025_12 PARTITION OF invoices
    FOR VALUES FROM ('2025-12-01') TO ('2026-01-01');

-- Future partitions for 2026 (first half)
CREATE TABLE invoices_2026_01 PARTITION OF invoices
    FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');

CREATE TABLE invoices_2026_02 PARTITION OF invoices
    FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');

CREATE TABLE invoices_2026_03 PARTITION OF invoices
    FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');

CREATE TABLE invoices_2026_04 PARTITION OF invoices
    FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');

CREATE TABLE invoices_2026_05 PARTITION OF invoices
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');

CREATE TABLE invoices_2026_06 PARTITION OF invoices
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

-- =====================================================
-- PART 4: RESTORE DATA FROM BACKUP
-- =====================================================

-- Insert data back into the new monthly partitioned structure
INSERT INTO invoices SELECT * FROM invoices_backup;

-- Verify data integrity
DO $$ 
DECLARE
    original_count INTEGER;
    restored_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO original_count FROM invoices_backup;
    SELECT COUNT(*) INTO restored_count FROM invoices;
    
    IF original_count = restored_count THEN
        RAISE NOTICE 'Data restoration successful. Records: %', restored_count;
    ELSE
        RAISE EXCEPTION 'Data restoration failed. Original: %, Restored: %', 
                       original_count, restored_count;
    END IF;
END $$;

-- =====================================================
-- PART 5: CREATE ENHANCED INDEXES FOR OVERDUE STATUS
-- =====================================================

-- Drop existing overdue index to replace with enhanced version
DROP INDEX IF EXISTS idx_invoices_overdue;

-- Enhanced overdue status index with compound columns for fast lookups
CREATE INDEX idx_invoices_overdue_status_compound ON invoices (status, due_date, invoice_date) 
WHERE status IN ('sent', 'partially_paid') AND due_date < CURRENT_DATE;

-- Overdue amount index for financial reporting
CREATE INDEX idx_invoices_overdue_amounts ON invoices (due_date, total_amount) 
WHERE status IN ('sent', 'partially_paid') AND due_date < CURRENT_DATE;

-- Customer-specific overdue index
CREATE INDEX idx_invoices_overdue_by_customer ON invoices (customer_id, due_date, total_amount) 
WHERE status IN ('sent', 'partially_paid') AND due_date < CURRENT_DATE;

-- Overdue aging index (30, 60, 90+ days)
CREATE INDEX idx_invoices_overdue_aging ON invoices (
    CASE 
        WHEN due_date < CURRENT_DATE - INTERVAL '90 days' THEN '90_plus'
        WHEN due_date < CURRENT_DATE - INTERVAL '60 days' THEN '60_89'
        WHEN due_date < CURRENT_DATE - INTERVAL '30 days' THEN '30_59'
        ELSE '1_29'
    END,
    customer_id,
    total_amount,
    due_date
) WHERE status IN ('sent', 'partially_paid') AND due_date < CURRENT_DATE;

-- Invoice type specific overdue index
CREATE INDEX idx_invoices_overdue_by_type ON invoices (invoice_type, due_date, total_amount)
WHERE status IN ('sent', 'partially_paid') AND due_date < CURRENT_DATE;

-- Recently overdue index (last 7 days)
CREATE INDEX idx_invoices_recently_overdue ON invoices (due_date DESC, customer_id)
WHERE status IN ('sent', 'partially_paid') 
AND due_date >= CURRENT_DATE - INTERVAL '7 days' 
AND due_date < CURRENT_DATE;

-- =====================================================
-- PART 6: PARTITION-SPECIFIC INDEXES
-- =====================================================

-- Function to create indexes on all monthly partitions
CREATE OR REPLACE FUNCTION create_monthly_partition_indexes() 
RETURNS void AS $$
DECLARE
    partition_name TEXT;
    partition_record RECORD;
BEGIN
    -- Loop through all monthly invoice partitions
    FOR partition_record IN
        SELECT schemaname, tablename 
        FROM pg_tables 
        WHERE tablename LIKE 'invoices_____' 
        AND tablename ~ '^invoices_\d{4}_\d{2}$'
        AND schemaname = 'public'
    LOOP
        partition_name := partition_record.tablename;
        
        -- Create partition-specific indexes for better performance
        -- These will inherit from parent table indexes but provide partition pruning
        
        -- Status and due date for overdue queries
        EXECUTE format('
            CREATE INDEX IF NOT EXISTS idx_%s_status_due_date 
            ON %I (status, due_date) 
            WHERE status IN (''sent'', ''partially_paid'')', 
            partition_name, partition_name);
        
        -- Customer lookup within partition
        EXECUTE format('
            CREATE INDEX IF NOT EXISTS idx_%s_customer_status 
            ON %I (customer_id, status) 
            WHERE status != ''draft''', 
            partition_name, partition_name);
        
        -- Amount-based queries within partition
        EXECUTE format('
            CREATE INDEX IF NOT EXISTS idx_%s_amount_status 
            ON %I (total_amount DESC, status) 
            WHERE status IN (''sent'', ''partially_paid'', ''overdue'')', 
            partition_name, partition_name);
        
        RAISE NOTICE 'Created indexes for partition: %', partition_name;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Execute the function to create partition-specific indexes
SELECT create_monthly_partition_indexes();

-- =====================================================
-- PART 7: ENHANCED AUTOMATED PARTITION MANAGEMENT
-- =====================================================

-- Replace existing partition creation function with monthly version
CREATE OR REPLACE FUNCTION create_monthly_partitions()
RETURNS void AS $$
DECLARE
    start_date DATE;
    end_date DATE;
    partition_name TEXT;
    i INTEGER;
BEGIN
    -- Create partitions for next 6 months
    FOR i IN 0..5 LOOP
        start_date := date_trunc('month', CURRENT_DATE + (i || ' months')::interval);
        end_date := start_date + interval '1 month';
        partition_name := 'invoices_' || to_char(start_date, 'YYYY_MM');
        
        -- Create partition if it doesn't exist
        BEGIN
            EXECUTE format('
                CREATE TABLE %I PARTITION OF invoices
                FOR VALUES FROM (%L) TO (%L)',
                partition_name, start_date, end_date);
            
            -- Create partition-specific indexes
            EXECUTE format('
                CREATE INDEX idx_%s_status_due_date 
                ON %I (status, due_date) 
                WHERE status IN (''sent'', ''partially_paid'')', 
                partition_name, partition_name);
            
            EXECUTE format('
                CREATE INDEX idx_%s_customer_status 
                ON %I (customer_id, status) 
                WHERE status != ''draft''', 
                partition_name, partition_name);
                
            EXECUTE format('
                CREATE INDEX idx_%s_amount_status 
                ON %I (total_amount DESC, status) 
                WHERE status IN (''sent'', ''partially_paid'', ''overdue'')', 
                partition_name, partition_name);
            
            RAISE NOTICE 'Created monthly partition and indexes: %', partition_name;
            
        EXCEPTION
            WHEN duplicate_table THEN
                RAISE NOTICE 'Partition % already exists', partition_name;
        END;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Enhanced function to drop old monthly partitions (older than 24 months)
CREATE OR REPLACE FUNCTION drop_old_monthly_partitions()
RETURNS void AS $$
DECLARE
    cutoff_date DATE;
    partition_name TEXT;
    partition_record RECORD;
    partition_date DATE;
BEGIN
    cutoff_date := date_trunc('month', CURRENT_DATE - interval '24 months');
    
    -- Find old monthly partitions
    FOR partition_record IN
        SELECT schemaname, tablename 
        FROM pg_tables 
        WHERE tablename LIKE 'invoices_____' 
        AND tablename ~ '^invoices_\d{4}_\d{2}$'
        AND schemaname = 'public'
    LOOP
        -- Extract date from partition name (format: invoices_YYYY_MM)
        partition_date := to_date(right(partition_record.tablename, 7), 'YYYY_MM');
        
        IF partition_date < cutoff_date THEN
            -- Archive data before dropping (optional)
            EXECUTE format('
                CREATE TABLE IF NOT EXISTS archived_%s AS 
                SELECT * FROM %I',
                partition_record.tablename, partition_record.tablename);
                
            -- Drop the old partition
            EXECUTE format('DROP TABLE %I CASCADE', partition_record.tablename);
            
            RAISE NOTICE 'Archived and dropped old partition: %', partition_record.tablename;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- PART 8: OVERDUE STATUS VIEWS AND FUNCTIONS
-- =====================================================

-- Create enhanced overdue invoices view
CREATE OR REPLACE VIEW overdue_invoices_detailed AS
SELECT 
    i.id,
    i.invoice_number,
    i.invoice_date,
    i.due_date,
    i.customer_id,
    c.name as customer_name,
    c.email as customer_email,
    i.total_amount,
    i.currency,
    
    -- Overdue calculations
    CURRENT_DATE - i.due_date as days_overdue,
    CASE 
        WHEN i.due_date >= CURRENT_DATE - INTERVAL '30 days' THEN '0-30'
        WHEN i.due_date >= CURRENT_DATE - INTERVAL '60 days' THEN '31-60'
        WHEN i.due_date >= CURRENT_DATE - INTERVAL '90 days' THEN '61-90'
        ELSE '90+'
    END as aging_bucket,
    
    -- Payment information
    COALESCE(pa.total_paid, 0) as amount_paid,
    i.total_amount - COALESCE(pa.total_paid, 0) as outstanding_amount,
    
    -- Status
    i.status,
    i.created_at,
    i.updated_at
    
FROM invoices i
LEFT JOIN customers c ON i.customer_id = c.id
LEFT JOIN (
    SELECT 
        pa.invoice_id,
        SUM(pa.allocated_amount) as total_paid
    FROM payment_allocations pa
    JOIN payments p ON pa.payment_id = p.id
    WHERE p.status = 'completed'
    GROUP BY pa.invoice_id
) pa ON i.id = pa.invoice_id

WHERE i.status IN ('sent', 'partially_paid') 
AND i.due_date < CURRENT_DATE;

-- Create overdue summary by customer
CREATE OR REPLACE VIEW overdue_summary_by_customer AS
SELECT 
    customer_id,
    customer_name,
    customer_email,
    COUNT(*) as overdue_count,
    SUM(outstanding_amount) as total_outstanding,
    AVG(days_overdue) as avg_days_overdue,
    MAX(days_overdue) as max_days_overdue,
    
    -- Aging buckets
    COUNT(*) FILTER (WHERE aging_bucket = '0-30') as count_0_30,
    COUNT(*) FILTER (WHERE aging_bucket = '31-60') as count_31_60,
    COUNT(*) FILTER (WHERE aging_bucket = '61-90') as count_61_90,
    COUNT(*) FILTER (WHERE aging_bucket = '90+') as count_90_plus,
    
    SUM(outstanding_amount) FILTER (WHERE aging_bucket = '0-30') as amount_0_30,
    SUM(outstanding_amount) FILTER (WHERE aging_bucket = '31-60') as amount_31_60,
    SUM(outstanding_amount) FILTER (WHERE aging_bucket = '61-90') as amount_61_90,
    SUM(outstanding_amount) FILTER (WHERE aging_bucket = '90+') as amount_90_plus
    
FROM overdue_invoices_detailed
GROUP BY customer_id, customer_name, customer_email
ORDER BY total_outstanding DESC;

-- Function to get overdue invoices with pagination
CREATE OR REPLACE FUNCTION get_overdue_invoices(
    p_limit INTEGER DEFAULT 50,
    p_offset INTEGER DEFAULT 0,
    p_customer_id UUID DEFAULT NULL,
    p_aging_bucket TEXT DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    invoice_number VARCHAR(50),
    invoice_date DATE,
    due_date DATE,
    customer_name TEXT,
    total_amount DECIMAL(15,2),
    outstanding_amount DECIMAL(15,2),
    days_overdue INTEGER,
    aging_bucket TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        oi.id,
        oi.invoice_number,
        oi.invoice_date,
        oi.due_date,
        oi.customer_name,
        oi.total_amount,
        oi.outstanding_amount,
        oi.days_overdue::INTEGER,
        oi.aging_bucket
    FROM overdue_invoices_detailed oi
    WHERE (p_customer_id IS NULL OR oi.customer_id = p_customer_id)
    AND (p_aging_bucket IS NULL OR oi.aging_bucket = p_aging_bucket)
    ORDER BY oi.days_overdue DESC, oi.outstanding_amount DESC
    LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- PART 9: AUTOMATED MAINTENANCE JOBS
-- =====================================================

-- Create scheduled job for partition maintenance (requires pg_cron extension)
-- Uncomment the following if pg_cron is available:

/*
-- Create monthly partitions automatically (runs monthly)
SELECT cron.schedule('create-monthly-invoice-partitions', '0 0 1 * *', 'SELECT create_monthly_partitions();');

-- Clean old partitions quarterly
SELECT cron.schedule('cleanup-old-invoice-partitions', '0 2 1 */3 *', 'SELECT drop_old_monthly_partitions();');

-- Update partition indexes monthly
SELECT cron.schedule('update-partition-indexes', '0 4 1 * *', 'SELECT create_monthly_partition_indexes();');
*/

-- =====================================================
-- PART 10: PERFORMANCE TESTING QUERIES
-- =====================================================

-- Test queries for performance validation
-- (These are comments for reference - run these to test performance)

/*
-- Test 1: Find all overdue invoices (should use overdue indexes)
EXPLAIN (ANALYZE, BUFFERS) 
SELECT * FROM overdue_invoices_detailed 
WHERE aging_bucket = '90+' 
ORDER BY outstanding_amount DESC;

-- Test 2: Customer overdue summary (should use customer indexes)
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM overdue_summary_by_customer 
WHERE total_outstanding > 1000;

-- Test 3: Monthly invoice count (should show partition pruning)
EXPLAIN (ANALYZE, BUFFERS)
SELECT COUNT(*) FROM invoices 
WHERE invoice_date >= '2025-08-01' AND invoice_date < '2025-09-01';

-- Test 4: Overdue invoices by date range (should use compound indexes)
EXPLAIN (ANALYZE, BUFFERS)
SELECT invoice_number, customer_id, total_amount, days_overdue 
FROM overdue_invoices_detailed 
WHERE due_date BETWEEN CURRENT_DATE - INTERVAL '60 days' AND CURRENT_DATE - INTERVAL '30 days';
*/

-- =====================================================
-- PART 11: CLEANUP AND METADATA
-- =====================================================

-- Drop backup table after successful migration (uncomment after verification)
-- DROP TABLE invoices_backup;

-- Update schema metadata
INSERT INTO schema_metadata (key, value, description) VALUES
('invoices_partitioning', 'monthly', 'Invoice table partitioned by month for better performance'),
('overdue_indexes_version', '2.0', 'Enhanced overdue status indexes with compound columns'),
('partition_maintenance', 'automated', 'Automated monthly partition creation and cleanup')
ON CONFLICT (key) DO UPDATE SET 
    value = EXCLUDED.value,
    description = EXCLUDED.description,
    updated_at = NOW();

-- Add table comments
COMMENT ON TABLE invoices IS 'Monthly partitioned invoices table with enhanced overdue status indexes';

-- Index usage monitoring function
CREATE OR REPLACE FUNCTION monitor_invoice_index_usage()
RETURNS TABLE (
    indexname TEXT,
    tablename TEXT,
    idx_tup_read BIGINT,
    idx_tup_fetch BIGINT,
    usage_ratio NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        pg_stat_user_indexes.indexrelname::TEXT as indexname,
        pg_stat_user_indexes.relname::TEXT as tablename,
        pg_stat_user_indexes.idx_tup_read,
        pg_stat_user_indexes.idx_tup_fetch,
        CASE 
            WHEN pg_stat_user_indexes.idx_tup_read = 0 THEN 0
            ELSE (pg_stat_user_indexes.idx_tup_fetch::NUMERIC / pg_stat_user_indexes.idx_tup_read) * 100
        END as usage_ratio
    FROM pg_stat_user_indexes
    WHERE pg_stat_user_indexes.relname LIKE 'invoices%'
    ORDER BY pg_stat_user_indexes.idx_tup_read DESC;
END;
$$ LANGUAGE plpgsql;

-- Final success message
DO $$
BEGIN
    RAISE NOTICE '====================================================';
    RAISE NOTICE 'Invoice Monthly Partitioning Setup Complete!';
    RAISE NOTICE '====================================================';
    RAISE NOTICE 'Created: % monthly partitions', (
        SELECT COUNT(*) FROM pg_tables 
        WHERE tablename LIKE 'invoices_____' 
        AND tablename ~ '^invoices_\d{4}_\d{2}$'
    );
    RAISE NOTICE 'Created: % specialized overdue indexes', 6;
    RAISE NOTICE 'Views created: overdue_invoices_detailed, overdue_summary_by_customer';
    RAISE NOTICE 'Functions created: create_monthly_partitions(), drop_old_monthly_partitions()';
    RAISE NOTICE '====================================================';
    RAISE NOTICE 'Run these queries to verify performance:';
    RAISE NOTICE '1. SELECT * FROM overdue_invoices_detailed LIMIT 10;';
    RAISE NOTICE '2. SELECT * FROM overdue_summary_by_customer;';
    RAISE NOTICE '3. SELECT * FROM monitor_invoice_index_usage();';
    RAISE NOTICE '====================================================';
END $$;
