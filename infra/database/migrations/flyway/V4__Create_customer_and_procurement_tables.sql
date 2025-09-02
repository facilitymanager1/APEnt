-- =====================================================
-- V4__Create_customer_and_procurement_tables.sql
-- Flyway Migration: Customer management and procurement
-- =====================================================

-- =====================================================
-- CUSTOMER MANAGEMENT
-- =====================================================

-- Customers table
CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    legal_name VARCHAR(255),
    customer_type VARCHAR(50) NOT NULL CHECK (customer_type IN ('individual', 'business', 'government', 'non_profit')),
    industry VARCHAR(100),
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'prospect', 'blocked')),
    
    -- Contact Information
    primary_contact_name VARCHAR(255),
    primary_contact_email VARCHAR(255),
    primary_contact_phone VARCHAR(20),
    website VARCHAR(255),
    
    -- Address Information
    addresses JSONB DEFAULT '[]',
    
    -- Financial Information
    credit_limit DECIMAL(15,2),
    payment_terms INTEGER DEFAULT 30,
    currency VARCHAR(3) DEFAULT 'INR',
    tax_id VARCHAR(50),
    
    -- CRM Data
    lead_source VARCHAR(100),
    assigned_sales_rep_id UUID REFERENCES users(id),
    customer_since DATE,
    last_order_date DATE,
    total_orders_count INTEGER DEFAULT 0,
    total_order_value DECIMAL(15,2) DEFAULT 0,
    
    -- Preferences
    communication_preferences JSONB DEFAULT '{}',
    
    -- Metadata
    tags TEXT[],
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- =====================================================
-- PROCUREMENT MODULE
-- =====================================================

-- Purchase orders table
CREATE TABLE purchase_orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    po_number VARCHAR(50) UNIQUE NOT NULL,
    vendor_id UUID NOT NULL REFERENCES vendors(id),
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'pending_approval', 'approved', 'sent', 'acknowledged', 'partially_received', 'received', 'completed', 'cancelled')),
    
    -- Dates
    order_date DATE NOT NULL DEFAULT CURRENT_DATE,
    required_date DATE,
    promised_date DATE,
    
    -- Financial
    subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
    tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    shipping_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    discount_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    total_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'INR',
    
    -- Shipping
    shipping_address JSONB,
    billing_address JSONB,
    delivery_terms VARCHAR(100),
    
    -- Approval Workflow
    approval_status VARCHAR(50) DEFAULT 'pending',
    approval_workflow JSONB DEFAULT '[]',
    current_approver_id UUID REFERENCES users(id),
    
    -- Metadata
    notes TEXT,
    terms_and_conditions TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Purchase order line items
CREATE TABLE purchase_order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    line_number INTEGER NOT NULL,
    
    -- Quantities
    quantity_ordered DECIMAL(15,3) NOT NULL,
    quantity_received DECIMAL(15,3) DEFAULT 0,
    quantity_cancelled DECIMAL(15,3) DEFAULT 0,
    
    -- Pricing
    unit_price DECIMAL(15,2) NOT NULL,
    discount_percent DECIMAL(5,2) DEFAULT 0,
    discount_amount DECIMAL(15,2) DEFAULT 0,
    line_total DECIMAL(15,2) NOT NULL,
    
    -- Delivery
    required_date DATE,
    promised_date DATE,
    
    -- Status
    status VARCHAR(50) DEFAULT 'open' CHECK (status IN ('open', 'partially_received', 'received', 'cancelled')),
    
    -- Metadata
    notes TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(purchase_order_id, line_number)
);

-- Customers indexes
CREATE INDEX idx_customers_customer_code ON customers(customer_code);
CREATE INDEX idx_customers_name ON customers(name);
CREATE INDEX idx_customers_status ON customers(status) WHERE status = 'active';
CREATE INDEX idx_customers_customer_type ON customers(customer_type);
CREATE INDEX idx_customers_assigned_sales_rep_id ON customers(assigned_sales_rep_id);
CREATE INDEX idx_customers_name_trgm ON customers USING gin(name gin_trgm_ops);

-- Purchase orders indexes
CREATE INDEX idx_purchase_orders_po_number ON purchase_orders(po_number);
CREATE INDEX idx_purchase_orders_vendor_id ON purchase_orders(vendor_id);
CREATE INDEX idx_purchase_orders_status ON purchase_orders(status);
CREATE INDEX idx_purchase_orders_order_date ON purchase_orders(order_date);
CREATE INDEX idx_purchase_orders_approval_status ON purchase_orders(approval_status) WHERE approval_status = 'pending';
CREATE INDEX idx_purchase_orders_current_approver_id ON purchase_orders(current_approver_id);

-- Purchase order items indexes
CREATE INDEX idx_purchase_order_items_po_id ON purchase_order_items(purchase_order_id);
CREATE INDEX idx_purchase_order_items_product_id ON purchase_order_items(product_id);
CREATE INDEX idx_purchase_order_items_status ON purchase_order_items(status);

-- Comments
COMMENT ON TABLE customers IS 'V4: Customer master data with CRM integration';
COMMENT ON TABLE purchase_orders IS 'V4: Purchase orders with approval workflow';
COMMENT ON TABLE purchase_order_items IS 'V4: Purchase order line items';
