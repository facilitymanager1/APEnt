-- =====================================================
-- V3__Create_inventory_tables_partitioned.sql
-- Flyway Migration: Inventory management with partitioning
-- =====================================================

-- =====================================================
-- INVENTORY MANAGEMENT (PARTITIONED)
-- =====================================================

-- Inventory ledger (partitioned by date)
CREATE TABLE inventory_ledger (
    id UUID DEFAULT uuid_generate_v4(),
    transaction_date DATE NOT NULL,
    product_id UUID NOT NULL REFERENCES products(id),
    transaction_type VARCHAR(50) NOT NULL CHECK (transaction_type IN ('purchase', 'sale', 'adjustment', 'transfer', 'return')),
    reference_type VARCHAR(50), -- 'purchase_order', 'invoice', 'adjustment', etc.
    reference_id UUID,
    
    -- Quantities
    quantity_before DECIMAL(15,3) NOT NULL,
    quantity_change DECIMAL(15,3) NOT NULL,
    quantity_after DECIMAL(15,3) NOT NULL,
    
    -- Pricing
    unit_cost DECIMAL(15,2),
    total_cost DECIMAL(15,2),
    currency VARCHAR(3) DEFAULT 'INR',
    
    -- Location
    location_code VARCHAR(50),
    warehouse_id UUID,
    
    -- Metadata
    notes TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    
    PRIMARY KEY (id, transaction_date)
) PARTITION BY RANGE (transaction_date);

-- Create partitions for inventory_ledger (last 2 years + next year)
CREATE TABLE inventory_ledger_2023 PARTITION OF inventory_ledger
    FOR VALUES FROM ('2023-01-01') TO ('2024-01-01');

CREATE TABLE inventory_ledger_2024 PARTITION OF inventory_ledger
    FOR VALUES FROM ('2024-01-01') TO ('2025-01-01');

CREATE TABLE inventory_ledger_2025 PARTITION OF inventory_ledger
    FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');

CREATE TABLE inventory_ledger_2026 PARTITION OF inventory_ledger
    FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');

-- Current inventory view
CREATE TABLE current_inventory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID UNIQUE NOT NULL REFERENCES products(id),
    current_quantity DECIMAL(15,3) NOT NULL DEFAULT 0,
    reserved_quantity DECIMAL(15,3) NOT NULL DEFAULT 0,
    available_quantity DECIMAL(15,3) GENERATED ALWAYS AS (current_quantity - reserved_quantity) STORED,
    average_cost DECIMAL(15,2),
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    location_quantities JSONB DEFAULT '{}' -- Breakdown by location
);

-- Inventory ledger indexes (applied to all partitions)
CREATE INDEX idx_inventory_ledger_product_id ON inventory_ledger(product_id);
CREATE INDEX idx_inventory_ledger_transaction_type ON inventory_ledger(transaction_type);
CREATE INDEX idx_inventory_ledger_reference ON inventory_ledger(reference_type, reference_id);
CREATE INDEX idx_inventory_ledger_created_at ON inventory_ledger(created_at);

-- Current inventory indexes
CREATE INDEX idx_current_inventory_product_id ON current_inventory(product_id);
CREATE INDEX idx_current_inventory_low_stock ON current_inventory(current_quantity) WHERE current_quantity < 10;

-- Function to maintain current_inventory
CREATE OR REPLACE FUNCTION update_current_inventory()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO current_inventory (product_id, current_quantity, average_cost)
    VALUES (NEW.product_id, NEW.quantity_after, NEW.unit_cost)
    ON CONFLICT (product_id) 
    DO UPDATE SET 
        current_quantity = NEW.quantity_after,
        average_cost = CASE 
            WHEN NEW.transaction_type = 'purchase' THEN 
                ((current_inventory.current_quantity * COALESCE(current_inventory.average_cost, 0)) + (NEW.quantity_change * NEW.unit_cost)) / 
                (current_inventory.current_quantity + NEW.quantity_change)
            ELSE current_inventory.average_cost
        END,
        last_updated = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for inventory updates
CREATE TRIGGER trigger_update_current_inventory
    AFTER INSERT ON inventory_ledger
    FOR EACH ROW EXECUTE FUNCTION update_current_inventory();

-- Function to create new partitions automatically
CREATE OR REPLACE FUNCTION create_monthly_partitions(table_name text, months_ahead integer DEFAULT 3)
RETURNS void AS $$
DECLARE
    start_date date;
    end_date date;
    partition_name text;
    sql_stmt text;
    i integer;
BEGIN
    FOR i IN 0..months_ahead LOOP
        start_date := date_trunc('month', CURRENT_DATE + (i || ' months')::interval);
        end_date := start_date + interval '1 month';
        partition_name := table_name || '_' || to_char(start_date, 'YYYY_MM');
        
        sql_stmt := format('
            CREATE TABLE IF NOT EXISTS %I PARTITION OF %I
            FOR VALUES FROM (%L) TO (%L)',
            partition_name, table_name, start_date, end_date);
        
        EXECUTE sql_stmt;
        RAISE NOTICE 'Created partition %', partition_name;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Comments
COMMENT ON TABLE inventory_ledger IS 'V3: Partitioned inventory transaction log';
COMMENT ON TABLE current_inventory IS 'V3: Current stock levels maintained by triggers';
