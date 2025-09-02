-- =====================================================
-- Invoice Monthly Partitioning and Overdue Indexes
-- PostgreSQL 13+ Required
-- =====================================================

-- This script provides monthly partitioning for invoices table
-- and creates specialized indexes for fast overdue status lookups

-- =====================================================
-- STEP 1: CREATE MONTHLY PARTITIONING FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION create_invoice_monthly_partitions(
    start_year INTEGER DEFAULT EXTRACT(YEAR FROM CURRENT_DATE),
    months_ahead INTEGER DEFAULT 12
)
RETURNS void AS $$
DECLARE
    current_month DATE;
    next_month DATE;
    partition_name TEXT;
    month_counter INTEGER := 0;
BEGIN
    -- Start from the beginning of the specified year
    current_month := DATE_TRUNC('month', DATE(start_year || '-01-01'));
    
    -- Create partitions for requested number of months
    WHILE month_counter < months_ahead + 12 LOOP -- Extra months for history
        next_month := current_month + INTERVAL '1 month';
        partition_name := 'invoices_' || TO_CHAR(current_month, 'YYYY_MM');
        
        -- Create partition
        EXECUTE format('
            CREATE TABLE IF NOT EXISTS %I PARTITION OF invoices
            FOR VALUES FROM (%L) TO (%L)',
            partition_name, current_month, next_month);
        
        RAISE NOTICE 'Created partition: %', partition_name;
        
        current_month := next_month;
        month_counter := month_counter + 1;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- STEP 2: CREATE PARTITIONS FOR CURRENT PERIOD
-- =====================================================

-- Create partitions from 2024 to 2026 (adjust years as needed)
SELECT create_invoice_monthly_partitions(2024, 36);

-- =====================================================
-- STEP 3: ENHANCED OVERDUE STATUS INDEXES
-- =====================================================

-- Drop existing basic overdue index
DROP INDEX IF EXISTS idx_invoices_overdue;

-- 1. Primary overdue status index with compound fields
CREATE INDEX CONCURRENTLY idx_invoices_overdue_primary 
ON invoices (status, due_date, total_amount) 
WHERE status IN ('sent', 'partially_paid') 
AND due_date < CURRENT_DATE;

-- 2. Customer-specific overdue lookup
CREATE INDEX CONCURRENTLY idx_invoices_overdue_customer 
ON invoices (customer_id, due_date DESC, total_amount DESC) 
WHERE status IN ('sent', 'partially_paid') 
AND due_date < CURRENT_DATE;

-- 3. Overdue aging buckets index for reporting
CREATE INDEX CONCURRENTLY idx_invoices_overdue_aging 
ON invoices (
    CASE 
        WHEN due_date < CURRENT_DATE - INTERVAL '90 days' THEN 4  -- 90+ days
        WHEN due_date < CURRENT_DATE - INTERVAL '60 days' THEN 3  -- 60-89 days
        WHEN due_date < CURRENT_DATE - INTERVAL '30 days' THEN 2  -- 30-59 days
        ELSE 1  -- 1-29 days
    END,
    due_date,
    customer_id
) WHERE status IN ('sent', 'partially_paid') 
AND due_date < CURRENT_DATE;

-- 4. High-value overdue invoices (> $1000)
CREATE INDEX CONCURRENTLY idx_invoices_overdue_high_value 
ON invoices (total_amount DESC, due_date, customer_id) 
WHERE status IN ('sent', 'partially_paid') 
AND due_date < CURRENT_DATE 
AND total_amount > 1000;

-- 5. Recently become overdue (last 7 days)
CREATE INDEX CONCURRENTLY idx_invoices_recently_overdue 
ON invoices (due_date DESC, customer_id, total_amount DESC) 
WHERE status IN ('sent', 'partially_paid') 
AND due_date BETWEEN CURRENT_DATE - INTERVAL '7 days' AND CURRENT_DATE;

-- 6. Overdue by invoice type
CREATE INDEX CONCURRENTLY idx_invoices_overdue_by_type 
ON invoices (invoice_type, due_date, customer_id, total_amount) 
WHERE status IN ('sent', 'partially_paid') 
AND due_date < CURRENT_DATE;

-- =====================================================
-- STEP 4: PARTITION-SPECIFIC INDEX CREATION
-- =====================================================

CREATE OR REPLACE FUNCTION create_partition_overdue_indexes()
RETURNS void AS $$
DECLARE
    partition_record RECORD;
    partition_name TEXT;
BEGIN
    -- Loop through all invoice partitions
    FOR partition_record IN
        SELECT schemaname, tablename 
        FROM pg_tables 
        WHERE tablename LIKE 'invoices_%'
        AND tablename ~ '^invoices_\d{4}_\d{2}$'
        AND schemaname = current_schema()
    LOOP
        partition_name := partition_record.tablename;
        
        -- Status and due date index on each partition
        EXECUTE format('
            CREATE INDEX IF NOT EXISTS idx_%s_status_due 
            ON %I (status, due_date) 
            WHERE status IN (''sent'', ''partially_paid'')',
            partition_name, partition_name);
        
        -- Customer lookup within partition
        EXECUTE format('
            CREATE INDEX IF NOT EXISTS idx_%s_customer 
            ON %I (customer_id, status, total_amount)',
            partition_name, partition_name);
        
        RAISE NOTICE 'Created indexes for partition: %', partition_name;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Execute partition index creation
SELECT create_partition_overdue_indexes();

-- =====================================================
-- STEP 5: OVERDUE INVOICE VIEWS AND FUNCTIONS
-- =====================================================

-- Comprehensive overdue invoices view
CREATE OR REPLACE VIEW v_overdue_invoices AS
SELECT 
    i.id,
    i.invoice_number,
    i.invoice_date,
    i.due_date,
    i.customer_id,
    c.name AS customer_name,
    c.email AS customer_email,
    i.total_amount,
    i.currency,
    i.status,
    
    -- Overdue calculations
    (CURRENT_DATE - i.due_date) AS days_overdue,
    
    -- Aging bucket
    CASE 
        WHEN i.due_date >= CURRENT_DATE - INTERVAL '30 days' THEN '1-30 days'
        WHEN i.due_date >= CURRENT_DATE - INTERVAL '60 days' THEN '31-60 days'
        WHEN i.due_date >= CURRENT_DATE - INTERVAL '90 days' THEN '61-90 days'
        ELSE 'Over 90 days'
    END AS aging_bucket,
    
    -- Priority scoring (higher score = more urgent)
    CASE 
        WHEN i.due_date < CURRENT_DATE - INTERVAL '90 days' THEN 
            CASE WHEN i.total_amount > 5000 THEN 100 ELSE 80 END
        WHEN i.due_date < CURRENT_DATE - INTERVAL '60 days' THEN 
            CASE WHEN i.total_amount > 5000 THEN 90 ELSE 70 END
        WHEN i.due_date < CURRENT_DATE - INTERVAL '30 days' THEN 
            CASE WHEN i.total_amount > 5000 THEN 80 ELSE 60 END
        ELSE 
            CASE WHEN i.total_amount > 5000 THEN 70 ELSE 50 END
    END AS priority_score,
    
    -- Payment status
    COALESCE(
        (SELECT SUM(pa.allocated_amount) 
         FROM payment_allocations pa 
         JOIN payments p ON pa.payment_id = p.id 
         WHERE pa.invoice_id = i.id AND p.status = 'completed'), 
        0
    ) AS amount_paid,
    
    i.total_amount - COALESCE(
        (SELECT SUM(pa.allocated_amount) 
         FROM payment_allocations pa 
         JOIN payments p ON pa.payment_id = p.id 
         WHERE pa.invoice_id = i.id AND p.status = 'completed'), 
        0
    ) AS outstanding_amount

FROM invoices i
LEFT JOIN customers c ON i.customer_id = c.id
WHERE i.status IN ('sent', 'partially_paid')
AND i.due_date < CURRENT_DATE;

-- Overdue summary by customer
CREATE OR REPLACE VIEW v_overdue_summary_by_customer AS
SELECT 
    customer_id,
    customer_name,
    customer_email,
    COUNT(*) AS overdue_count,
    SUM(outstanding_amount) AS total_outstanding,
    AVG(days_overdue) AS avg_days_overdue,
    MAX(days_overdue) AS max_days_overdue,
    AVG(priority_score) AS avg_priority_score,
    
    -- Aging breakdown
    COUNT(*) FILTER (WHERE aging_bucket = '1-30 days') AS count_30,
    COUNT(*) FILTER (WHERE aging_bucket = '31-60 days') AS count_60,
    COUNT(*) FILTER (WHERE aging_bucket = '61-90 days') AS count_90,
    COUNT(*) FILTER (WHERE aging_bucket = 'Over 90 days') AS count_90_plus,
    
    SUM(outstanding_amount) FILTER (WHERE aging_bucket = '1-30 days') AS amount_30,
    SUM(outstanding_amount) FILTER (WHERE aging_bucket = '31-60 days') AS amount_60,
    SUM(outstanding_amount) FILTER (WHERE aging_bucket = '61-90 days') AS amount_90,
    SUM(outstanding_amount) FILTER (WHERE aging_bucket = 'Over 90 days') AS amount_90_plus

FROM v_overdue_invoices
GROUP BY customer_id, customer_name, customer_email
ORDER BY total_outstanding DESC;

-- Function to get overdue invoices with filtering and pagination
CREATE OR REPLACE FUNCTION get_overdue_invoices(
    p_customer_id UUID DEFAULT NULL,
    p_aging_bucket TEXT DEFAULT NULL,
    p_min_amount DECIMAL DEFAULT 0,
    p_limit INTEGER DEFAULT 50,
    p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
    invoice_id UUID,
    invoice_number VARCHAR(50),
    customer_name TEXT,
    days_overdue INTEGER,
    outstanding_amount DECIMAL(15,2),
    aging_bucket TEXT,
    priority_score INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ov.id,
        ov.invoice_number,
        ov.customer_name,
        ov.days_overdue,
        ov.outstanding_amount,
        ov.aging_bucket,
        ov.priority_score
    FROM v_overdue_invoices ov
    WHERE (p_customer_id IS NULL OR ov.customer_id = p_customer_id)
    AND (p_aging_bucket IS NULL OR ov.aging_bucket = p_aging_bucket)
    AND ov.outstanding_amount >= p_min_amount
    ORDER BY ov.priority_score DESC, ov.days_overdue DESC
    LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- STEP 6: AUTOMATED PARTITION MAINTENANCE
-- =====================================================

-- Function to create future partitions automatically
CREATE OR REPLACE FUNCTION maintain_invoice_partitions()
RETURNS void AS $$
DECLARE
    target_date DATE;
    partition_name TEXT;
    end_date DATE;
BEGIN
    -- Create partitions for next 3 months if they don't exist
    FOR i IN 1..3 LOOP
        target_date := DATE_TRUNC('month', CURRENT_DATE + (i || ' months')::INTERVAL);
        end_date := target_date + INTERVAL '1 month';
        partition_name := 'invoices_' || TO_CHAR(target_date, 'YYYY_MM');
        
        -- Check if partition exists
        IF NOT EXISTS (
            SELECT 1 FROM pg_tables 
            WHERE tablename = partition_name 
            AND schemaname = current_schema()
        ) THEN
            -- Create the partition
            EXECUTE format('
                CREATE TABLE %I PARTITION OF invoices
                FOR VALUES FROM (%L) TO (%L)',
                partition_name, target_date, end_date);
            
            -- Create indexes on new partition
            EXECUTE format('
                CREATE INDEX idx_%s_status_due 
                ON %I (status, due_date) 
                WHERE status IN (''sent'', ''partially_paid'')',
                partition_name, partition_name);
            
            EXECUTE format('
                CREATE INDEX idx_%s_customer 
                ON %I (customer_id, status, total_amount)',
                partition_name, partition_name);
            
            RAISE NOTICE 'Created partition and indexes: %', partition_name;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- STEP 7: PERFORMANCE MONITORING
-- =====================================================

-- Function to analyze partition usage and performance
CREATE OR REPLACE FUNCTION analyze_invoice_partition_performance()
RETURNS TABLE (
    partition_name TEXT,
    row_count BIGINT,
    size_mb NUMERIC,
    overdue_count BIGINT,
    avg_query_time_ms NUMERIC
) AS $$
DECLARE
    partition_record RECORD;
BEGIN
    FOR partition_record IN
        SELECT schemaname, tablename 
        FROM pg_tables 
        WHERE tablename LIKE 'invoices_%'
        AND tablename ~ '^invoices_\d{4}_\d{2}$'
        AND schemaname = current_schema()
    LOOP
        RETURN QUERY
        EXECUTE format('
            SELECT 
                %L::TEXT as partition_name,
                COUNT(*)::BIGINT as row_count,
                (pg_total_relation_size(%L) / 1024.0 / 1024.0)::NUMERIC as size_mb,
                COUNT(*) FILTER (WHERE status IN (''sent'', ''partially_paid'') AND due_date < CURRENT_DATE)::BIGINT as overdue_count,
                0::NUMERIC as avg_query_time_ms
            FROM %I',
            partition_record.tablename,
            partition_record.tablename,
            partition_record.tablename);
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Index usage statistics function
CREATE OR REPLACE FUNCTION get_overdue_index_stats()
RETURNS TABLE (
    index_name TEXT,
    table_name TEXT,
    scans BIGINT,
    rows_read BIGINT,
    rows_fetched BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        pg_stat_user_indexes.indexrelname::TEXT,
        pg_stat_user_indexes.relname::TEXT,
        pg_stat_user_indexes.idx_scan,
        pg_stat_user_indexes.idx_tup_read,
        pg_stat_user_indexes.idx_tup_fetch
    FROM pg_stat_user_indexes
    WHERE pg_stat_user_indexes.indexrelname LIKE '%overdue%'
    OR pg_stat_user_indexes.relname LIKE 'invoices%'
    ORDER BY pg_stat_user_indexes.idx_scan DESC;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- STEP 8: EXAMPLE USAGE QUERIES
-- =====================================================

/*
-- Example 1: Get all overdue invoices
SELECT * FROM v_overdue_invoices 
ORDER BY priority_score DESC, days_overdue DESC
LIMIT 20;

-- Example 2: Get overdue summary by customer
SELECT * FROM v_overdue_summary_by_customer 
WHERE total_outstanding > 1000;

-- Example 3: Get high-priority overdue invoices
SELECT * FROM get_overdue_invoices(
    p_aging_bucket := 'Over 90 days',
    p_min_amount := 5000,
    p_limit := 10
);

-- Example 4: Check partition performance
SELECT * FROM analyze_invoice_partition_performance()
ORDER BY overdue_count DESC;

-- Example 5: Monitor index usage
SELECT * FROM get_overdue_index_stats()
WHERE scans > 0;

-- Example 6: Maintain partitions (run monthly)
SELECT maintain_invoice_partitions();
*/

-- =====================================================
-- FINAL SETUP AND VERIFICATION
-- =====================================================

-- Update statistics on all partitions
DO $$
DECLARE
    partition_record RECORD;
BEGIN
    FOR partition_record IN
        SELECT tablename 
        FROM pg_tables 
        WHERE tablename LIKE 'invoices_%'
        AND schemaname = current_schema()
    LOOP
        EXECUTE format('ANALYZE %I', partition_record.tablename);
    END LOOP;
END $$;

-- Final verification and summary
DO $$
DECLARE
    partition_count INTEGER;
    index_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO partition_count
    FROM pg_tables 
    WHERE tablename LIKE 'invoices_%'
    AND schemaname = current_schema();
    
    SELECT COUNT(*) INTO index_count
    FROM pg_indexes 
    WHERE indexname LIKE '%overdue%'
    OR indexname LIKE '%invoices_%'
    AND schemaname = current_schema();
    
    RAISE NOTICE '====================================================';
    RAISE NOTICE 'Invoice Monthly Partitioning Setup Complete!';
    RAISE NOTICE '====================================================';
    RAISE NOTICE 'Monthly partitions created: %', partition_count;
    RAISE NOTICE 'Overdue-specific indexes created: %', index_count;
    RAISE NOTICE 'Views created: v_overdue_invoices, v_overdue_summary_by_customer';
    RAISE NOTICE 'Functions created: get_overdue_invoices(), maintain_invoice_partitions()';
    RAISE NOTICE '====================================================';
    RAISE NOTICE 'Next steps:';
    RAISE NOTICE '1. Test overdue queries: SELECT * FROM v_overdue_invoices LIMIT 10;';
    RAISE NOTICE '2. Monitor performance: SELECT * FROM get_overdue_index_stats();';
    RAISE NOTICE '3. Schedule monthly maintenance: SELECT maintain_invoice_partitions();';
    RAISE NOTICE '====================================================';
END $$;
