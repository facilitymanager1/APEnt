-- =====================================================
-- V5__Create_finance_tables_partitioned.sql
-- Flyway Migration: Finance module with partitioned invoices
-- =====================================================

-- =====================================================
-- FINANCE MODULE (PARTITIONED)
-- =====================================================

-- Invoices table (partitioned by invoice_date)
CREATE TABLE invoices (
    id UUID DEFAULT uuid_generate_v4(),
    invoice_number VARCHAR(50) NOT NULL,
    invoice_date DATE NOT NULL,
    invoice_type VARCHAR(50) NOT NULL CHECK (invoice_type IN ('sales', 'purchase', 'credit_note', 'debit_note')),
    
    -- Parties
    customer_id UUID REFERENCES customers(id),
    vendor_id UUID REFERENCES vendors(id),
    
    -- Related Documents
    purchase_order_id UUID REFERENCES purchase_orders(id),
    reference_invoice_id UUID, -- For credit/debit notes
    
    -- Financial
    subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
    tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    discount_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    shipping_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    total_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'INR',
    exchange_rate DECIMAL(10,6) DEFAULT 1,
    
    -- Payment Terms
    payment_terms INTEGER DEFAULT 30,
    due_date DATE,
    
    -- Status
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'viewed', 'partially_paid', 'paid', 'overdue', 'cancelled', 'refunded')),
    
    -- Addresses
    billing_address JSONB,
    shipping_address JSONB,
    
    -- Metadata
    notes TEXT,
    terms_and_conditions TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id),
    
    PRIMARY KEY (id, invoice_date),
    UNIQUE (invoice_number, invoice_date)
) PARTITION BY RANGE (invoice_date);

-- Create partitions for invoices (last 2 years + next year)
CREATE TABLE invoices_2023 PARTITION OF invoices
    FOR VALUES FROM ('2023-01-01') TO ('2024-01-01');

CREATE TABLE invoices_2024 PARTITION OF invoices
    FOR VALUES FROM ('2024-01-01') TO ('2025-01-01');

CREATE TABLE invoices_2025 PARTITION OF invoices
    FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');

CREATE TABLE invoices_2026 PARTITION OF invoices
    FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');

-- Invoice line items
CREATE TABLE invoice_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL,
    invoice_date DATE NOT NULL,
    product_id UUID REFERENCES products(id),
    line_number INTEGER NOT NULL,
    
    -- Product Details
    description TEXT NOT NULL,
    quantity DECIMAL(15,3) NOT NULL,
    unit_price DECIMAL(15,2) NOT NULL,
    discount_percent DECIMAL(5,2) DEFAULT 0,
    discount_amount DECIMAL(15,2) DEFAULT 0,
    tax_percent DECIMAL(5,2) DEFAULT 0,
    tax_amount DECIMAL(15,2) DEFAULT 0,
    line_total DECIMAL(15,2) NOT NULL,
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    FOREIGN KEY (invoice_id, invoice_date) REFERENCES invoices(id, invoice_date) ON DELETE CASCADE
);

-- Payments table
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payment_number VARCHAR(50) UNIQUE NOT NULL,
    payment_type VARCHAR(50) NOT NULL CHECK (payment_type IN ('cash', 'check', 'bank_transfer', 'credit_card', 'online')),
    payment_method VARCHAR(100),
    
    -- Parties
    payer_type VARCHAR(20) CHECK (payer_type IN ('customer', 'vendor')),
    payer_id UUID, -- Can reference customers or vendors
    payee_type VARCHAR(20) CHECK (payee_type IN ('customer', 'vendor')),
    payee_id UUID, -- Can reference customers or vendors
    
    -- Financial
    amount DECIMAL(15,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    exchange_rate DECIMAL(10,6) DEFAULT 1,
    
    -- Dates
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    cleared_date DATE,
    
    -- Status
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled', 'refunded')),
    
    -- Payment Details
    reference_number VARCHAR(100),
    bank_details JSONB DEFAULT '{}',
    
    -- Metadata
    notes TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Payment allocations (link payments to invoices)
CREATE TABLE payment_allocations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    invoice_id UUID NOT NULL,
    invoice_date DATE NOT NULL,
    allocated_amount DECIMAL(15,2) NOT NULL,
    allocation_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    notes TEXT,
    
    FOREIGN KEY (invoice_id, invoice_date) REFERENCES invoices(id, invoice_date)
);

-- Invoices indexes (applied to all partitions)
CREATE INDEX idx_invoices_invoice_number ON invoices(invoice_number);
CREATE INDEX idx_invoices_customer_id ON invoices(customer_id);
CREATE INDEX idx_invoices_vendor_id ON invoices(vendor_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_due_date ON invoices(due_date);
CREATE INDEX idx_invoices_overdue ON invoices(due_date) WHERE status = 'sent' AND due_date < CURRENT_DATE;
CREATE INDEX idx_invoices_purchase_order_id ON invoices(purchase_order_id);

-- Invoice items indexes
CREATE INDEX idx_invoice_items_invoice_id ON invoice_items(invoice_id);
CREATE INDEX idx_invoice_items_product_id ON invoice_items(product_id);

-- Payments indexes
CREATE INDEX idx_payments_payment_number ON payments(payment_number);
CREATE INDEX idx_payments_payer ON payments(payer_type, payer_id);
CREATE INDEX idx_payments_payee ON payments(payee_type, payee_id);
CREATE INDEX idx_payments_payment_date ON payments(payment_date);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_reference_number ON payments(reference_number);

-- Payment allocations indexes
CREATE INDEX idx_payment_allocations_payment_id ON payment_allocations(payment_id);
CREATE INDEX idx_payment_allocations_invoice_id ON payment_allocations(invoice_id);

-- Comments
COMMENT ON TABLE invoices IS 'V5: Partitioned invoices table for scalability';
COMMENT ON TABLE invoice_items IS 'V5: Invoice line items';
COMMENT ON TABLE payments IS 'V5: Payment transactions with multi-currency support';
COMMENT ON TABLE payment_allocations IS 'V5: Payment allocation to invoices';
