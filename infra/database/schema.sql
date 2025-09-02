-- =====================================================
-- APEnt Enterprise Database Schema
-- PostgreSQL 14+ with advanced features
-- =====================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";

-- =====================================================
-- CORE SYSTEM TABLES
-- =====================================================

-- Users table with RBAC support
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    employee_id VARCHAR(50) UNIQUE,
    department VARCHAR(100),
    manager_id UUID REFERENCES users(id),
    is_active BOOLEAN DEFAULT true,
    email_verified BOOLEAN DEFAULT false,
    last_login_at TIMESTAMP WITH TIME ZONE,
    password_changed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    profile JSONB DEFAULT '{}',
    preferences JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Roles table
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) UNIQUE NOT NULL,
    display_name VARCHAR(255) NOT NULL,
    description TEXT,
    permissions JSONB NOT NULL DEFAULT '[]',
    is_system_role BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- User roles junction table
CREATE TABLE user_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    assigned_by UUID REFERENCES users(id),
    expires_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    UNIQUE(user_id, role_id)
);

-- =====================================================
-- VENDOR MANAGEMENT
-- =====================================================

-- Vendors table
CREATE TABLE vendors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    vendor_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    legal_name VARCHAR(255),
    vendor_type VARCHAR(50) NOT NULL CHECK (vendor_type IN ('supplier', 'contractor', 'service_provider', 'manufacturer')),
    category VARCHAR(100),
    subcategory VARCHAR(100),
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended', 'blacklisted')),
    rating DECIMAL(3,2) CHECK (rating >= 0 AND rating <= 5),
    
    -- Contact Information
    primary_contact_name VARCHAR(255),
    primary_contact_email VARCHAR(255),
    primary_contact_phone VARCHAR(20),
    website VARCHAR(255),
    
    -- Address Information (JSONB for flexibility)
    addresses JSONB DEFAULT '[]',
    
    -- Financial Information
    payment_terms INTEGER DEFAULT 30, -- Days
    credit_limit DECIMAL(15,2),
    currency VARCHAR(3) DEFAULT 'INR',
    tax_id VARCHAR(50),
    bank_details JSONB DEFAULT '{}',
    
    -- Compliance and Certifications
    certifications JSONB DEFAULT '[]',
    compliance_status JSONB DEFAULT '{}',
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- =====================================================
-- PRODUCT CATALOG
-- =====================================================

-- Product categories
CREATE TABLE product_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    parent_id UUID REFERENCES product_categories(id),
    path VARCHAR(500), -- Materialized path for hierarchical queries
    level INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Products table
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sku VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category_id UUID REFERENCES product_categories(id),
    product_type VARCHAR(50) DEFAULT 'physical' CHECK (product_type IN ('physical', 'digital', 'service')),
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'discontinued')),
    
    -- Specifications
    specifications JSONB DEFAULT '{}',
    attributes JSONB DEFAULT '{}',
    
    -- Pricing
    base_price DECIMAL(15,2),
    currency VARCHAR(3) DEFAULT 'INR',
    unit_of_measure VARCHAR(20) DEFAULT 'each',
    
    -- Inventory
    is_trackable BOOLEAN DEFAULT true,
    minimum_stock_level DECIMAL(10,2) DEFAULT 0,
    reorder_point DECIMAL(10,2) DEFAULT 0,
    
    -- Vendor Information
    primary_vendor_id UUID REFERENCES vendors(id),
    vendor_products JSONB DEFAULT '[]', -- Array of vendor-specific product info
    
    -- Compliance
    requires_approval BOOLEAN DEFAULT false,
    restricted BOOLEAN DEFAULT false,
    
    -- Metadata
    tags TEXT[],
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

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

-- Incentive triggers (events that trigger incentive calculations)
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

-- Tally sync logs (for ERP integration)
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

-- Report executions (track report runs)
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

-- =====================================================
-- INDEXES
-- =====================================================

-- Users indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_employee_id ON users(employee_id);
CREATE INDEX idx_users_manager_id ON users(manager_id);
CREATE INDEX idx_users_department ON users(department);
CREATE INDEX idx_users_active ON users(is_active) WHERE is_active = true;
CREATE INDEX idx_users_profile_gin ON users USING gin(profile);

-- Roles indexes
CREATE INDEX idx_roles_name ON roles(name);
CREATE INDEX idx_roles_permissions_gin ON roles USING gin(permissions);

-- User roles indexes
CREATE INDEX idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX idx_user_roles_role_id ON user_roles(role_id);
CREATE INDEX idx_user_roles_active ON user_roles(is_active) WHERE is_active = true;

-- Vendors indexes
CREATE INDEX idx_vendors_vendor_code ON vendors(vendor_code);
CREATE INDEX idx_vendors_name ON vendors(name);
CREATE INDEX idx_vendors_status ON vendors(status) WHERE status = 'active';
CREATE INDEX idx_vendors_vendor_type ON vendors(vendor_type);
CREATE INDEX idx_vendors_category ON vendors(category);
CREATE INDEX idx_vendors_name_trgm ON vendors USING gin(name gin_trgm_ops);
CREATE INDEX idx_vendors_addresses_gin ON vendors USING gin(addresses);

-- Products indexes
CREATE INDEX idx_products_sku ON products(sku);
CREATE INDEX idx_products_name ON products(name);
CREATE INDEX idx_products_category_id ON products(category_id);
CREATE INDEX idx_products_status ON products(status) WHERE status = 'active';
CREATE INDEX idx_products_primary_vendor_id ON products(primary_vendor_id);
CREATE INDEX idx_products_name_trgm ON products USING gin(name gin_trgm_ops);
CREATE INDEX idx_products_specifications_gin ON products USING gin(specifications);
CREATE INDEX idx_products_tags_gin ON products USING gin(tags);

-- Product categories indexes
CREATE INDEX idx_product_categories_parent_id ON product_categories(parent_id);
CREATE INDEX idx_product_categories_path ON product_categories(path);
CREATE INDEX idx_product_categories_level ON product_categories(level);

-- Inventory ledger indexes (applied to all partitions)
CREATE INDEX idx_inventory_ledger_product_id ON inventory_ledger(product_id);
CREATE INDEX idx_inventory_ledger_transaction_type ON inventory_ledger(transaction_type);
CREATE INDEX idx_inventory_ledger_reference ON inventory_ledger(reference_type, reference_id);
CREATE INDEX idx_inventory_ledger_created_at ON inventory_ledger(created_at);

-- Current inventory indexes
CREATE INDEX idx_current_inventory_product_id ON current_inventory(product_id);
CREATE INDEX idx_current_inventory_low_stock ON current_inventory(current_quantity) WHERE current_quantity < 10;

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

-- Incentive schemes indexes
CREATE INDEX idx_incentive_schemes_scheme_type ON incentive_schemes(scheme_type);
CREATE INDEX idx_incentive_schemes_status ON incentive_schemes(status) WHERE status = 'active';
CREATE INDEX idx_incentive_schemes_validity ON incentive_schemes(valid_from, valid_to);

-- Incentive triggers indexes
CREATE INDEX idx_incentive_triggers_scheme_id ON incentive_triggers(scheme_id);
CREATE INDEX idx_incentive_triggers_beneficiary_id ON incentive_triggers(beneficiary_id);
CREATE INDEX idx_incentive_triggers_trigger_type ON incentive_triggers(trigger_type);
CREATE INDEX idx_incentive_triggers_trigger_date ON incentive_triggers(trigger_date);
CREATE INDEX idx_incentive_triggers_status ON incentive_triggers(status);
CREATE INDEX idx_incentive_triggers_reference ON incentive_triggers(reference_type, reference_id);

-- Incentive payouts indexes
CREATE INDEX idx_incentive_payouts_payout_number ON incentive_payouts(payout_number);
CREATE INDEX idx_incentive_payouts_scheme_id ON incentive_payouts(scheme_id);
CREATE INDEX idx_incentive_payouts_beneficiary_id ON incentive_payouts(beneficiary_id);
CREATE INDEX idx_incentive_payouts_status ON incentive_payouts(status);
CREATE INDEX idx_incentive_payouts_period ON incentive_payouts(payout_period_start, payout_period_end);
CREATE INDEX idx_incentive_payouts_payment_date ON incentive_payouts(payment_date);

-- RCA logs indexes
CREATE INDEX idx_rca_logs_incident_number ON rca_logs(incident_number);
CREATE INDEX idx_rca_logs_severity ON rca_logs(severity);
CREATE INDEX idx_rca_logs_category ON rca_logs(category);
CREATE INDEX idx_rca_logs_investigation_status ON rca_logs(investigation_status);
CREATE INDEX idx_rca_logs_assigned_investigator_id ON rca_logs(assigned_investigator_id);
CREATE INDEX idx_rca_logs_incident_date ON rca_logs(incident_date);
CREATE INDEX idx_rca_logs_related_entity ON rca_logs(related_entity_type, related_entity_id);
CREATE INDEX idx_rca_logs_tags_gin ON rca_logs USING gin(tags);

-- Tally sync logs indexes
CREATE INDEX idx_tally_sync_logs_batch_id ON tally_sync_logs(sync_batch_id);
CREATE INDEX idx_tally_sync_logs_entity ON tally_sync_logs(entity_type, entity_id);
CREATE INDEX idx_tally_sync_logs_sync_status ON tally_sync_logs(sync_status);
CREATE INDEX idx_tally_sync_logs_operation ON tally_sync_logs(operation);
CREATE INDEX idx_tally_sync_logs_created_at ON tally_sync_logs(created_at);
CREATE INDEX idx_tally_sync_logs_failed ON tally_sync_logs(sync_status) WHERE sync_status = 'failed';
CREATE INDEX idx_tally_sync_logs_retry ON tally_sync_logs(next_retry_at) WHERE next_retry_at IS NOT NULL;

-- Report templates indexes
CREATE INDEX idx_report_templates_name ON report_templates(name);
CREATE INDEX idx_report_templates_category ON report_templates(category);
CREATE INDEX idx_report_templates_report_type ON report_templates(report_type);
CREATE INDEX idx_report_templates_status ON report_templates(status) WHERE status = 'active';
CREATE INDEX idx_report_templates_public ON report_templates(is_public) WHERE is_public = true;
CREATE INDEX idx_report_templates_tags_gin ON report_templates USING gin(tags);

-- Report executions indexes
CREATE INDEX idx_report_executions_template_id ON report_executions(template_id);
CREATE INDEX idx_report_executions_execution_type ON report_executions(execution_type);
CREATE INDEX idx_report_executions_status ON report_executions(status);
CREATE INDEX idx_report_executions_started_at ON report_executions(started_at);
CREATE INDEX idx_report_executions_executed_by ON report_executions(executed_by);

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
    LOOP
        EXECUTE format('
            CREATE TRIGGER update_%I_updated_at 
            BEFORE UPDATE ON %I 
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()', 
            table_name, table_name);
    END LOOP;
END $$;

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

-- =====================================================
-- VIEWS
-- =====================================================

-- Active users view
CREATE VIEW active_users AS
SELECT u.*, 
       array_agg(r.name) as role_names,
       array_agg(r.permissions) as all_permissions
FROM users u
LEFT JOIN user_roles ur ON u.id = ur.user_id AND ur.is_active = true
LEFT JOIN roles r ON ur.role_id = r.id AND r.is_active = true
WHERE u.is_active = true
GROUP BY u.id;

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

-- =====================================================
-- MATERIALIZED VIEWS FOR BUSINESS INTELLIGENCE
-- =====================================================

-- 1. Daily Closing Stock - Critical for inventory management
CREATE MATERIALIZED VIEW mv_daily_closing_stock AS
SELECT 
    ci.product_id,
    p.sku,
    p.name as product_name,
    pc.name as category_name,
    v.name as primary_vendor_name,
    CURRENT_DATE as stock_date,
    ci.current_quantity,
    ci.reserved_quantity,
    ci.available_quantity,
    ci.average_cost,
    ci.current_quantity * ci.average_cost as stock_value,
    
    -- Stock status analysis
    CASE 
        WHEN ci.current_quantity <= 0 THEN 'out_of_stock'
        WHEN ci.current_quantity <= COALESCE((p.specifications->>'reorder_level')::numeric, 10) THEN 'low_stock'
        WHEN ci.current_quantity >= COALESCE((p.specifications->>'max_stock_level')::numeric, 1000) THEN 'overstock'
        ELSE 'normal'
    END as stock_status,
    
    -- Recent movement (last 30 days)
    COALESCE(recent_in.quantity_in, 0) as recent_stock_in,
    COALESCE(recent_out.quantity_out, 0) as recent_stock_out,
    COALESCE(recent_in.quantity_in, 0) - COALESCE(recent_out.quantity_out, 0) as net_movement,
    
    -- Fast/slow moving analysis
    CASE 
        WHEN COALESCE(recent_out.quantity_out, 0) = 0 THEN 'no_movement'
        WHEN COALESCE(recent_out.quantity_out, 0) > ci.current_quantity THEN 'fast_moving'
        WHEN COALESCE(recent_out.quantity_out, 0) < (ci.current_quantity * 0.1) THEN 'slow_moving'
        ELSE 'normal_moving'
    END as movement_category,
    
    ci.last_updated,
    NOW() as materialized_at
FROM current_inventory ci
JOIN products p ON ci.product_id = p.id
LEFT JOIN product_categories pc ON p.category_id = pc.id
LEFT JOIN vendors v ON p.primary_vendor_id = v.id
LEFT JOIN (
    SELECT 
        product_id,
        SUM(quantity_change) as quantity_in
    FROM inventory_ledger 
    WHERE transaction_date >= CURRENT_DATE - INTERVAL '30 days'
      AND quantity_change > 0
    GROUP BY product_id
) recent_in ON ci.product_id = recent_in.product_id
LEFT JOIN (
    SELECT 
        product_id,
        ABS(SUM(quantity_change)) as quantity_out
    FROM inventory_ledger 
    WHERE transaction_date >= CURRENT_DATE - INTERVAL '30 days'
      AND quantity_change < 0
    GROUP BY product_id
) recent_out ON ci.product_id = recent_out.product_id
WHERE p.status = 'active';

-- Create indexes for performance
CREATE UNIQUE INDEX idx_mv_daily_closing_stock_product ON mv_daily_closing_stock(product_id);
CREATE INDEX idx_mv_daily_closing_stock_status ON mv_daily_closing_stock(stock_status);
CREATE INDEX idx_mv_daily_closing_stock_movement ON mv_daily_closing_stock(movement_category);
CREATE INDEX idx_mv_daily_closing_stock_value ON mv_daily_closing_stock(stock_value);

-- 2. Campaign ROI Analysis - Marketing effectiveness
CREATE MATERIALIZED VIEW mv_campaign_roi AS
WITH campaign_data AS (
    -- Extracting campaign info from customer metadata and invoice metadata
    SELECT DISTINCT
        COALESCE(c.metadata->>'campaign_id', i.metadata->>'campaign_id') as campaign_id,
        COALESCE(c.metadata->>'campaign_name', i.metadata->>'campaign_name') as campaign_name,
        COALESCE(c.metadata->>'campaign_type', i.metadata->>'campaign_type', 'unknown') as campaign_type,
        COALESCE((c.metadata->>'campaign_cost')::numeric, (i.metadata->>'campaign_cost')::numeric, 0) as campaign_cost
    FROM customers c
    FULL OUTER JOIN invoices i ON c.id = i.customer_id
    WHERE (c.metadata ? 'campaign_id' OR i.metadata ? 'campaign_id')
      AND COALESCE(c.metadata->>'campaign_id', i.metadata->>'campaign_id') IS NOT NULL
),
campaign_performance AS (
    SELECT 
        cd.campaign_id,
        cd.campaign_name,
        cd.campaign_type,
        cd.campaign_cost,
        
        -- Customer acquisition metrics
        COUNT(DISTINCT c.id) as customers_acquired,
        COUNT(DISTINCT CASE WHEN c.customer_since >= CURRENT_DATE - INTERVAL '90 days' THEN c.id END) as new_customers_90d,
        
        -- Revenue metrics
        COUNT(i.id) as total_orders,
        SUM(i.total_amount) as total_revenue,
        AVG(i.total_amount) as average_order_value,
        
        -- Time-based revenue
        SUM(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '30 days' THEN i.total_amount ELSE 0 END) as revenue_30d,
        SUM(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '90 days' THEN i.total_amount ELSE 0 END) as revenue_90d,
        SUM(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '365 days' THEN i.total_amount ELSE 0 END) as revenue_365d,
        
        -- Customer lifetime value estimation
        AVG(c.total_order_value) as avg_customer_lifetime_value,
        
        -- Conversion metrics
        COUNT(DISTINCT CASE WHEN i.status = 'paid' THEN i.id END) as paid_orders,
        SUM(CASE WHEN i.status = 'paid' THEN i.total_amount ELSE 0 END) as paid_revenue
        
    FROM campaign_data cd
    LEFT JOIN customers c ON c.metadata->>'campaign_id' = cd.campaign_id
    LEFT JOIN invoices i ON i.customer_id = c.id OR i.metadata->>'campaign_id' = cd.campaign_id
    GROUP BY cd.campaign_id, cd.campaign_name, cd.campaign_type, cd.campaign_cost
)
SELECT 
    campaign_id,
    campaign_name,
    campaign_type,
    campaign_cost,
    customers_acquired,
    new_customers_90d,
    total_orders,
    total_revenue,
    average_order_value,
    revenue_30d,
    revenue_90d,
    revenue_365d,
    avg_customer_lifetime_value,
    paid_orders,
    paid_revenue,
    
    -- ROI Calculations
    CASE 
        WHEN campaign_cost > 0 THEN ROUND((paid_revenue - campaign_cost) / campaign_cost * 100, 2)
        ELSE NULL 
    END as roi_percentage,
    
    CASE 
        WHEN campaign_cost > 0 THEN ROUND(paid_revenue / campaign_cost, 2)
        ELSE NULL 
    END as revenue_multiplier,
    
    CASE 
        WHEN customers_acquired > 0 THEN ROUND(campaign_cost / customers_acquired, 2)
        ELSE NULL 
    END as cost_per_acquisition,
    
    CASE 
        WHEN customers_acquired > 0 THEN ROUND(paid_revenue / customers_acquired, 2)
        ELSE NULL 
    END as revenue_per_customer,
    
    -- Performance rating
    CASE 
        WHEN campaign_cost = 0 THEN 'no_cost_data'
        WHEN (paid_revenue - campaign_cost) / NULLIF(campaign_cost, 0) > 3 THEN 'excellent'
        WHEN (paid_revenue - campaign_cost) / NULLIF(campaign_cost, 0) > 1 THEN 'good'
        WHEN (paid_revenue - campaign_cost) / NULLIF(campaign_cost, 0) > 0 THEN 'break_even'
        ELSE 'loss_making'
    END as performance_rating,
    
    NOW() as materialized_at
FROM campaign_performance
WHERE campaign_id IS NOT NULL;

-- Create indexes for campaign ROI
CREATE UNIQUE INDEX idx_mv_campaign_roi_id ON mv_campaign_roi(campaign_id);
CREATE INDEX idx_mv_campaign_roi_type ON mv_campaign_roi(campaign_type);
CREATE INDEX idx_mv_campaign_roi_performance ON mv_campaign_roi(performance_rating);
CREATE INDEX idx_mv_campaign_roi_roi ON mv_campaign_roi(roi_percentage);

-- 3. Top Bulk Buyers Analysis - Key customer identification
CREATE MATERIALIZED VIEW mv_top_bulk_buyers AS
WITH customer_metrics AS (
    SELECT 
        c.id as customer_id,
        c.customer_code,
        c.name as customer_name,
        c.customer_type,
        c.industry,
        c.assigned_sales_rep_id,
        u.first_name || ' ' || u.last_name as sales_rep_name,
        
        -- Order metrics
        COUNT(i.id) as total_orders,
        SUM(i.total_amount) as total_revenue,
        AVG(i.total_amount) as avg_order_value,
        MAX(i.total_amount) as largest_order,
        MIN(i.total_amount) as smallest_order,
        
        -- Time-based metrics
        COUNT(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '30 days' THEN 1 END) as orders_30d,
        COUNT(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '90 days' THEN 1 END) as orders_90d,
        COUNT(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '365 days' THEN 1 END) as orders_365d,
        
        SUM(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '30 days' THEN i.total_amount ELSE 0 END) as revenue_30d,
        SUM(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '90 days' THEN i.total_amount ELSE 0 END) as revenue_90d,
        SUM(CASE WHEN i.invoice_date >= CURRENT_DATE - INTERVAL '365 days' THEN i.total_amount ELSE 0 END) as revenue_365d,
        
        -- Product diversity
        COUNT(DISTINCT ii.product_id) as unique_products_ordered,
        
        -- Payment behavior
        AVG(CASE WHEN i.due_date IS NOT NULL AND p.payment_date IS NOT NULL 
            THEN EXTRACT(days FROM p.payment_date - i.due_date) 
            ELSE NULL END) as avg_payment_delay_days,
        
        COUNT(CASE WHEN i.status = 'paid' THEN 1 END) as paid_orders,
        COUNT(CASE WHEN i.status = 'overdue' THEN 1 END) as overdue_orders,
        
        -- Recency metrics
        MAX(i.invoice_date) as last_order_date,
        EXTRACT(days FROM CURRENT_DATE - MAX(i.invoice_date)) as days_since_last_order,
        
        -- Volume indicators
        SUM(ii.quantity) as total_quantity_ordered
        
    FROM customers c
    LEFT JOIN invoices i ON c.id = i.customer_id
    LEFT JOIN invoice_items ii ON i.id = ii.invoice_id
    LEFT JOIN users u ON c.assigned_sales_rep_id = u.id
    LEFT JOIN payments p ON i.id = ANY(p.invoice_ids)
    WHERE c.status = 'active'
    GROUP BY c.id, c.customer_code, c.name, c.customer_type, c.industry, 
             c.assigned_sales_rep_id, u.first_name, u.last_name
)
SELECT 
    customer_id,
    customer_code,
    customer_name,
    customer_type,
    industry,
    assigned_sales_rep_id,
    sales_rep_name,
    total_orders,
    total_revenue,
    avg_order_value,
    largest_order,
    smallest_order,
    orders_30d,
    orders_90d,
    orders_365d,
    revenue_30d,
    revenue_90d,
    revenue_365d,
    unique_products_ordered,
    avg_payment_delay_days,
    paid_orders,
    overdue_orders,
    last_order_date,
    days_since_last_order,
    total_quantity_ordered,
    
    -- Bulk buyer indicators
    CASE 
        WHEN avg_order_value >= 50000 THEN 'enterprise'
        WHEN avg_order_value >= 10000 THEN 'bulk'
        WHEN avg_order_value >= 2000 THEN 'medium'
        ELSE 'small'
    END as buyer_category,
    
    -- Customer value score (weighted combination of metrics)
    ROUND(
        (COALESCE(revenue_365d, 0) * 0.4) + 
        (COALESCE(orders_365d, 0) * 1000 * 0.3) + 
        (COALESCE(avg_order_value, 0) * 0.2) + 
        (COALESCE(unique_products_ordered, 0) * 500 * 0.1)
    , 2) as customer_value_score,
    
    -- Loyalty indicators
    CASE 
        WHEN days_since_last_order <= 30 THEN 'highly_active'
        WHEN days_since_last_order <= 90 THEN 'active'
        WHEN days_since_last_order <= 180 THEN 'moderate'
        WHEN days_since_last_order <= 365 THEN 'low_activity'
        ELSE 'inactive'
    END as activity_level,
    
    -- Payment reliability
    CASE 
        WHEN avg_payment_delay_days IS NULL THEN 'no_data'
        WHEN avg_payment_delay_days <= 0 THEN 'early_payer'
        WHEN avg_payment_delay_days <= 5 THEN 'prompt_payer'
        WHEN avg_payment_delay_days <= 30 THEN 'acceptable'
        ELSE 'slow_payer'
    END as payment_behavior,
    
    -- Revenue trend (comparing recent vs historical)
    CASE 
        WHEN revenue_90d > 0 AND revenue_365d > revenue_90d * 4 THEN 'growing'
        WHEN revenue_90d > 0 AND revenue_365d < revenue_90d * 2 THEN 'declining'
        ELSE 'stable'
    END as revenue_trend,
    
    NOW() as materialized_at
FROM customer_metrics
WHERE total_orders > 0;

-- Create indexes for bulk buyers
CREATE UNIQUE INDEX idx_mv_top_bulk_buyers_customer ON mv_top_bulk_buyers(customer_id);
CREATE INDEX idx_mv_top_bulk_buyers_category ON mv_top_bulk_buyers(buyer_category);
CREATE INDEX idx_mv_top_bulk_buyers_value_score ON mv_top_bulk_buyers(customer_value_score DESC);
CREATE INDEX idx_mv_top_bulk_buyers_revenue ON mv_top_bulk_buyers(total_revenue DESC);
CREATE INDEX idx_mv_top_bulk_buyers_activity ON mv_top_bulk_buyers(activity_level);

-- 4. Outstanding Payments Summary - Cash flow management
CREATE MATERIALIZED VIEW mv_outstanding_payments AS
WITH payment_status AS (
    SELECT 
        i.id as invoice_id,
        i.invoice_number,
        i.customer_id,
        i.vendor_id,
        i.total_amount as invoice_amount,
        i.invoice_date,
        i.due_date,
        i.status as invoice_status,
        i.invoice_type,
        
        -- Payment allocations
        COALESCE(SUM(pa.allocated_amount), 0) as amount_paid,
        i.total_amount - COALESCE(SUM(pa.allocated_amount), 0) as outstanding_amount,
        
        -- Days calculations
        CASE 
            WHEN i.due_date IS NOT NULL THEN 
                EXTRACT(days FROM CURRENT_DATE - i.due_date)
            ELSE NULL 
        END as days_overdue,
        
        CASE 
            WHEN i.due_date IS NOT NULL THEN 
                EXTRACT(days FROM i.due_date - CURRENT_DATE)
            ELSE NULL 
        END as days_until_due,
        
        -- Latest payment info
        MAX(p.payment_date) as last_payment_date,
        COUNT(DISTINCT p.id) as payment_count
        
    FROM invoices i
    LEFT JOIN payment_allocations pa ON i.id = pa.invoice_id
    LEFT JOIN payments p ON pa.payment_id = p.id AND p.status = 'completed'
    WHERE i.status IN ('sent', 'partially_paid', 'overdue')
    GROUP BY i.id, i.invoice_number, i.customer_id, i.vendor_id, i.total_amount, 
             i.invoice_date, i.due_date, i.status, i.invoice_type
)
SELECT 
    ps.invoice_id,
    ps.invoice_number,
    ps.customer_id,
    c.name as customer_name,
    c.customer_code,
    ps.vendor_id,
    v.name as vendor_name,
    v.vendor_code,
    ps.invoice_amount,
    ps.amount_paid,
    ps.outstanding_amount,
    ps.invoice_date,
    ps.due_date,
    ps.invoice_status,
    ps.invoice_type,
    ps.days_overdue,
    ps.days_until_due,
    ps.last_payment_date,
    ps.payment_count,
    
    -- Aging buckets
    CASE 
        WHEN ps.days_overdue IS NULL THEN 'not_due'
        WHEN ps.days_overdue <= 0 THEN 'current'
        WHEN ps.days_overdue <= 30 THEN '1_30_days'
        WHEN ps.days_overdue <= 60 THEN '31_60_days'
        WHEN ps.days_overdue <= 90 THEN '61_90_days'
        WHEN ps.days_overdue <= 120 THEN '91_120_days'
        ELSE 'over_120_days'
    END as aging_bucket,
    
    -- Risk classification
    CASE 
        WHEN ps.days_overdue IS NULL OR ps.days_overdue <= 0 THEN 'low_risk'
        WHEN ps.days_overdue <= 30 THEN 'medium_risk'
        WHEN ps.days_overdue <= 90 THEN 'high_risk'
        ELSE 'critical_risk'
    END as collection_risk,
    
    -- Collection priority
    CASE 
        WHEN ps.outstanding_amount >= 100000 AND ps.days_overdue > 60 THEN 'urgent'
        WHEN ps.outstanding_amount >= 50000 AND ps.days_overdue > 30 THEN 'high'
        WHEN ps.outstanding_amount >= 10000 OR ps.days_overdue > 90 THEN 'medium'
        ELSE 'low'
    END as collection_priority,
    
    -- Payment behavior indicators
    CASE 
        WHEN ps.payment_count = 0 THEN 'no_payments'
        WHEN ps.amount_paid > 0 AND ps.outstanding_amount > 0 THEN 'partial_payments'
        ELSE 'awaiting_payment'
    END as payment_pattern,
    
    -- Customer payment history (from metadata or calculated)
    COALESCE(c.metadata->>'avg_payment_days', '0')::integer as customer_avg_payment_days,
    COALESCE(c.metadata->>'payment_reliability', 'unknown') as customer_payment_reliability,
    
    NOW() as materialized_at
FROM payment_status ps
LEFT JOIN customers c ON ps.customer_id = c.id
LEFT JOIN vendors v ON ps.vendor_id = v.id
WHERE ps.outstanding_amount > 0;

-- Create indexes for outstanding payments
CREATE UNIQUE INDEX idx_mv_outstanding_payments_invoice ON mv_outstanding_payments(invoice_id);
CREATE INDEX idx_mv_outstanding_payments_customer ON mv_outstanding_payments(customer_id);
CREATE INDEX idx_mv_outstanding_payments_aging ON mv_outstanding_payments(aging_bucket);
CREATE INDEX idx_mv_outstanding_payments_risk ON mv_outstanding_payments(collection_risk);
CREATE INDEX idx_mv_outstanding_payments_priority ON mv_outstanding_payments(collection_priority);
CREATE INDEX idx_mv_outstanding_payments_amount ON mv_outstanding_payments(outstanding_amount DESC);
CREATE INDEX idx_mv_outstanding_payments_due_date ON mv_outstanding_payments(due_date);

-- 5. Incentive Effectiveness Analysis - HR and sales performance
CREATE MATERIALIZED VIEW mv_incentive_effectiveness AS
WITH incentive_performance AS (
    SELECT 
        is_scheme.id as scheme_id,
        is_scheme.name as scheme_name,
        is_scheme.scheme_type,
        is_scheme.status as scheme_status,
        is_scheme.valid_from,
        is_scheme.valid_to,
        
        -- Participation metrics
        COUNT(DISTINCT it.beneficiary_id) as total_participants,
        COUNT(DISTINCT CASE WHEN it.trigger_date >= CURRENT_DATE - INTERVAL '30 days' 
              THEN it.beneficiary_id END) as active_participants_30d,
        COUNT(DISTINCT CASE WHEN it.trigger_date >= CURRENT_DATE - INTERVAL '90 days' 
              THEN it.beneficiary_id END) as active_participants_90d,
        
        -- Trigger metrics
        COUNT(it.id) as total_triggers,
        COUNT(CASE WHEN it.status = 'paid' THEN 1 END) as paid_triggers,
        COUNT(CASE WHEN it.status = 'pending' THEN 1 END) as pending_triggers,
        COUNT(CASE WHEN it.status = 'rejected' THEN 1 END) as rejected_triggers,
        
        -- Financial metrics
        SUM(it.calculated_amount) as total_calculated_amount,
        SUM(CASE WHEN it.status = 'paid' THEN it.calculated_amount ELSE 0 END) as total_paid_amount,
        AVG(it.calculated_amount) as avg_incentive_amount,
        MAX(it.calculated_amount) as max_incentive_amount,
        
        -- Time-based financial metrics
        SUM(CASE WHEN it.trigger_date >= CURRENT_DATE - INTERVAL '30 days' 
            THEN it.calculated_amount ELSE 0 END) as calculated_amount_30d,
        SUM(CASE WHEN it.trigger_date >= CURRENT_DATE - INTERVAL '90 days' 
            THEN it.calculated_amount ELSE 0 END) as calculated_amount_90d,
        SUM(CASE WHEN it.trigger_date >= CURRENT_DATE - INTERVAL '365 days' 
            THEN it.calculated_amount ELSE 0 END) as calculated_amount_365d,
        
        -- Performance indicators from base amounts (actual performance)
        SUM(it.base_amount) as total_base_performance,
        AVG(it.base_amount) as avg_base_performance,
        
        -- Efficiency metrics
        ROUND(AVG(it.incentive_rate) * 100, 2) as avg_incentive_rate_percent,
        
        -- Recent activity
        MAX(it.trigger_date) as last_trigger_date,
        COUNT(CASE WHEN it.trigger_date >= CURRENT_DATE - INTERVAL '7 days' THEN 1 END) as triggers_last_7_days
        
    FROM incentive_schemes is_scheme
    LEFT JOIN incentive_triggers it ON is_scheme.id = it.scheme_id
    GROUP BY is_scheme.id, is_scheme.name, is_scheme.scheme_type, is_scheme.status,
             is_scheme.valid_from, is_scheme.valid_to
),
payout_metrics AS (
    SELECT 
        scheme_id,
        COUNT(*) as total_payouts,
        SUM(net_amount) as total_payout_amount,
        AVG(net_amount) as avg_payout_amount,
        COUNT(CASE WHEN status = 'paid' THEN 1 END) as successful_payouts,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_payouts,
        AVG(EXTRACT(days FROM payment_date - created_at)) as avg_payout_processing_days
    FROM incentive_payouts
    GROUP BY scheme_id
)
SELECT 
    ip.scheme_id,
    ip.scheme_name,
    ip.scheme_type,
    ip.scheme_status,
    ip.valid_from,
    ip.valid_to,
    ip.total_participants,
    ip.active_participants_30d,
    ip.active_participants_90d,
    ip.total_triggers,
    ip.paid_triggers,
    ip.pending_triggers,
    ip.rejected_triggers,
    ip.total_calculated_amount,
    ip.total_paid_amount,
    ip.avg_incentive_amount,
    ip.max_incentive_amount,
    ip.calculated_amount_30d,
    ip.calculated_amount_90d,
    ip.calculated_amount_365d,
    ip.total_base_performance,
    ip.avg_base_performance,
    ip.avg_incentive_rate_percent,
    ip.last_trigger_date,
    ip.triggers_last_7_days,
    
    -- Payout metrics
    COALESCE(pm.total_payouts, 0) as total_payouts,
    COALESCE(pm.total_payout_amount, 0) as total_payout_amount,
    COALESCE(pm.avg_payout_amount, 0) as avg_payout_amount,
    COALESCE(pm.successful_payouts, 0) as successful_payouts,
    COALESCE(pm.failed_payouts, 0) as failed_payouts,
    COALESCE(pm.avg_payout_processing_days, 0) as avg_payout_processing_days,
    
    -- Effectiveness indicators
    CASE 
        WHEN ip.total_triggers = 0 THEN 'no_activity'
        WHEN ROUND((ip.paid_triggers::decimal / ip.total_triggers) * 100, 2) >= 90 THEN 'highly_effective'
        WHEN ROUND((ip.paid_triggers::decimal / ip.total_triggers) * 100, 2) >= 70 THEN 'effective'
        WHEN ROUND((ip.paid_triggers::decimal / ip.total_triggers) * 100, 2) >= 50 THEN 'moderately_effective'
        ELSE 'low_effectiveness'
    END as effectiveness_rating,
    
    ROUND((ip.paid_triggers::decimal / NULLIF(ip.total_triggers, 0)) * 100, 2) as trigger_success_rate,
    
    -- Participation analysis
    CASE 
        WHEN ip.active_participants_30d = 0 THEN 'inactive'
        WHEN ip.active_participants_30d < ip.total_participants * 0.3 THEN 'low_participation'
        WHEN ip.active_participants_30d < ip.total_participants * 0.7 THEN 'moderate_participation'
        ELSE 'high_participation'
    END as participation_level,
    
    -- ROI estimation (incentive cost vs performance generated)
    CASE 
        WHEN ip.total_paid_amount > 0 AND ip.total_base_performance > 0 THEN 
            ROUND((ip.total_base_performance - ip.total_paid_amount) / ip.total_paid_amount * 100, 2)
        ELSE NULL 
    END as estimated_roi_percentage,
    
    -- Trend analysis
    CASE 
        WHEN ip.calculated_amount_30d > ip.calculated_amount_90d / 3 THEN 'increasing'
        WHEN ip.calculated_amount_30d < ip.calculated_amount_90d / 4 THEN 'decreasing'
        ELSE 'stable'
    END as activity_trend,
    
    -- Scheme health
    CASE 
        WHEN ip.scheme_status != 'active' THEN 'inactive_scheme'
        WHEN ip.triggers_last_7_days = 0 THEN 'no_recent_activity'
        WHEN ip.pending_triggers > ip.paid_triggers THEN 'processing_backlog'
        WHEN ip.rejected_triggers > ip.paid_triggers * 0.2 THEN 'high_rejection_rate'
        ELSE 'healthy'
    END as scheme_health_status,
    
    NOW() as materialized_at
FROM incentive_performance ip
LEFT JOIN payout_metrics pm ON ip.scheme_id = pm.scheme_id;

-- Create indexes for incentive effectiveness
CREATE UNIQUE INDEX idx_mv_incentive_effectiveness_scheme ON mv_incentive_effectiveness(scheme_id);
CREATE INDEX idx_mv_incentive_effectiveness_type ON mv_incentive_effectiveness(scheme_type);
CREATE INDEX idx_mv_incentive_effectiveness_rating ON mv_incentive_effectiveness(effectiveness_rating);
CREATE INDEX idx_mv_incentive_effectiveness_health ON mv_incentive_effectiveness(scheme_health_status);
CREATE INDEX idx_mv_incentive_effectiveness_roi ON mv_incentive_effectiveness(estimated_roi_percentage);

-- 6. Audit Anomaly Summary - Risk management and compliance
CREATE MATERIALIZED VIEW mv_audit_anomaly_summary AS
WITH anomaly_patterns AS (
    SELECT 
        rca.id as incident_id,
        rca.incident_number,
        rca.title,
        rca.severity,
        rca.category,
        rca.subcategory,
        rca.incident_date,
        rca.detected_date,
        rca.resolved_date,
        rca.investigation_status,
        rca.impact_area,
        rca.financial_impact,
        rca.related_entity_type,
        rca.related_entity_id,
        
        -- Investigation metrics
        CASE 
            WHEN rca.resolved_date IS NOT NULL THEN 
                EXTRACT(days FROM rca.resolved_date - rca.detected_date)
            ELSE 
                EXTRACT(days FROM CURRENT_DATE - rca.detected_date)
        END as resolution_days,
        
        CASE 
            WHEN rca.detected_date > rca.incident_date THEN 
                EXTRACT(days FROM rca.detected_date - rca.incident_date)
            ELSE 0
        END as detection_delay_days,
        
        -- Root cause analysis
        jsonb_array_length(COALESCE(rca.root_causes, '[]'::jsonb)) as root_cause_count,
        jsonb_array_length(COALESCE(rca.corrective_actions, '[]'::jsonb)) as corrective_action_count,
        jsonb_array_length(COALESCE(rca.preventive_actions, '[]'::jsonb)) as preventive_action_count,
        
        -- Team involvement
        array_length(rca.investigation_team_ids, 1) as team_size,
        
        -- Tags for pattern analysis
        rca.tags
    FROM rca_logs rca
),
recent_trends AS (
    SELECT 
        category,
        COUNT(*) as incident_count_30d
    FROM rca_logs 
    WHERE incident_date >= CURRENT_DATE - INTERVAL '30 days'
    GROUP BY category
),
severity_analysis AS (
    SELECT 
        severity,
        category,
        COUNT(*) as count,
        AVG(COALESCE(financial_impact, 0)) as avg_financial_impact,
        SUM(COALESCE(financial_impact, 0)) as total_financial_impact
    FROM rca_logs
    WHERE incident_date >= CURRENT_DATE - INTERVAL '365 days'
    GROUP BY severity, category
)
SELECT 
    ap.incident_id,
    ap.incident_number,
    ap.title,
    ap.severity,
    ap.category,
    ap.subcategory,
    ap.incident_date,
    ap.detected_date,
    ap.resolved_date,
    ap.investigation_status,
    ap.impact_area,
    ap.financial_impact,
    ap.related_entity_type,
    ap.related_entity_id,
    ap.resolution_days,
    ap.detection_delay_days,
    ap.root_cause_count,
    ap.corrective_action_count,
    ap.preventive_action_count,
    ap.team_size,
    ap.tags,
    
    -- Severity scoring
    CASE ap.severity
        WHEN 'critical' THEN 4
        WHEN 'high' THEN 3
        WHEN 'medium' THEN 2
        WHEN 'low' THEN 1
        ELSE 0
    END as severity_score,
    
    -- Resolution efficiency
    CASE 
        WHEN ap.investigation_status = 'completed' AND ap.resolution_days <= 1 THEN 'very_fast'
        WHEN ap.investigation_status = 'completed' AND ap.resolution_days <= 7 THEN 'fast'
        WHEN ap.investigation_status = 'completed' AND ap.resolution_days <= 30 THEN 'normal'
        WHEN ap.investigation_status = 'completed' THEN 'slow'
        WHEN ap.resolution_days > 90 THEN 'overdue'
        ELSE 'in_progress'
    END as resolution_efficiency,
    
    -- Detection efficiency
    CASE 
        WHEN ap.detection_delay_days = 0 THEN 'immediate'
        WHEN ap.detection_delay_days <= 1 THEN 'quick'
        WHEN ap.detection_delay_days <= 7 THEN 'normal'
        WHEN ap.detection_delay_days <= 30 THEN 'delayed'
        ELSE 'very_delayed'
    END as detection_efficiency,
    
    -- Pattern risk score (higher = more concerning pattern)
    ROUND(
        (CASE ap.severity
            WHEN 'critical' THEN 4
            WHEN 'high' THEN 3
            WHEN 'medium' THEN 2
            WHEN 'low' THEN 1
            ELSE 0
        END * 25) +
        (LEAST(ap.detection_delay_days, 30) * 1.5) +
        (CASE WHEN ap.investigation_status = 'open' THEN 20 ELSE 0 END) +
        (CASE WHEN ap.resolution_days > 30 THEN 15 ELSE 0 END)
    , 2) as anomaly_risk_score,
    
    -- Category trends
    COALESCE(rt.incident_count_30d, 0) as category_incidents_30d,
    
    -- Comparative severity analysis
    COALESCE(sa.count, 0) as similar_incidents_365d,
    COALESCE(sa.avg_financial_impact, 0) as similar_avg_financial_impact,
    COALESCE(sa.total_financial_impact, 0) as similar_total_financial_impact,
    
    -- Financial impact categorization
    CASE 
        WHEN ap.financial_impact IS NULL THEN 'unknown_impact'
        WHEN ap.financial_impact = 0 THEN 'no_financial_impact'
        WHEN ap.financial_impact <= 1000 THEN 'low_impact'
        WHEN ap.financial_impact <= 10000 THEN 'medium_impact'
        WHEN ap.financial_impact <= 100000 THEN 'high_impact'
        ELSE 'critical_impact'
    END as financial_impact_category,
    
    -- Recurrence analysis
    CASE 
        WHEN rt.incident_count_30d > 3 THEN 'frequent_pattern'
        WHEN rt.incident_count_30d > 1 THEN 'recurring_pattern'
        ELSE 'isolated_incident'
    END as recurrence_pattern,
    
    -- Action completeness
    CASE 
        WHEN ap.root_cause_count = 0 THEN 'no_root_cause'
        WHEN ap.corrective_action_count = 0 THEN 'no_corrective_actions'
        WHEN ap.preventive_action_count = 0 THEN 'no_preventive_actions'
        WHEN ap.root_cause_count > 0 AND ap.corrective_action_count > 0 AND ap.preventive_action_count > 0 THEN 'complete_analysis'
        ELSE 'partial_analysis'
    END as analysis_completeness,
    
    -- Priority classification for management attention
    CASE 
        WHEN ap.severity = 'critical' AND ap.investigation_status != 'completed' THEN 'urgent_attention'
        WHEN ap.severity IN ('critical', 'high') AND ap.financial_impact > 50000 THEN 'high_priority'
        WHEN rt.incident_count_30d > 2 THEN 'pattern_review'
        WHEN ap.resolution_days > 60 AND ap.investigation_status != 'completed' THEN 'overdue_review'
        ELSE 'standard_monitoring'
    END as management_priority,
    
    NOW() as materialized_at
FROM anomaly_patterns ap
LEFT JOIN recent_trends rt ON ap.category = rt.category
LEFT JOIN severity_analysis sa ON ap.severity = sa.severity AND ap.category = sa.category;

-- Create indexes for audit anomaly summary
CREATE UNIQUE INDEX idx_mv_audit_anomaly_summary_incident ON mv_audit_anomaly_summary(incident_id);
CREATE INDEX idx_mv_audit_anomaly_summary_severity ON mv_audit_anomaly_summary(severity);
CREATE INDEX idx_mv_audit_anomaly_summary_category ON mv_audit_anomaly_summary(category);
CREATE INDEX idx_mv_audit_anomaly_summary_risk_score ON mv_audit_anomaly_summary(anomaly_risk_score DESC);
CREATE INDEX idx_mv_audit_anomaly_summary_priority ON mv_audit_anomaly_summary(management_priority);
CREATE INDEX idx_mv_audit_anomaly_summary_status ON mv_audit_anomaly_summary(investigation_status);
CREATE INDEX idx_mv_audit_anomaly_summary_date ON mv_audit_anomaly_summary(incident_date);
CREATE INDEX idx_mv_audit_anomaly_summary_financial ON mv_audit_anomaly_summary(financial_impact_category);

-- =====================================================
-- SECURITY POLICIES (RLS)
-- =====================================================

-- Enable RLS on sensitive tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE incentive_payouts ENABLE ROW LEVEL SECURITY;

-- Example policies (customize based on your requirements)
CREATE POLICY users_select_policy ON users
    FOR SELECT
    USING (
        -- Users can see their own record and their direct reports
        id = current_setting('app.current_user_id')::uuid 
        OR manager_id = current_setting('app.current_user_id')::uuid
        -- Add more conditions based on roles
    );

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE users IS 'Core user accounts with RBAC support';
COMMENT ON TABLE roles IS 'Role definitions with JSONB permissions';
COMMENT ON TABLE vendors IS 'Vendor master data with flexible address storage';
COMMENT ON TABLE products IS 'Product catalog with specifications in JSONB';
COMMENT ON TABLE inventory_ledger IS 'Partitioned inventory transaction log';
COMMENT ON TABLE current_inventory IS 'Current stock levels maintained by triggers';
COMMENT ON TABLE invoices IS 'Partitioned invoices table for scalability';
COMMENT ON TABLE incentive_schemes IS 'Flexible incentive calculation rules';
COMMENT ON TABLE rca_logs IS 'Root cause analysis and incident tracking';
COMMENT ON TABLE tally_sync_logs IS 'ERP integration audit trail';
COMMENT ON TABLE report_templates IS 'Dynamic report generation templates';

-- =====================================================
-- PARTITIONING MAINTENANCE
-- =====================================================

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

-- Create initial partitions
SELECT create_monthly_partitions('inventory_ledger', 12);
SELECT create_monthly_partitions('invoices', 12);

-- =====================================================
-- MATERIALIZED VIEW MANAGEMENT
-- =====================================================

-- Function to refresh all materialized views
CREATE OR REPLACE FUNCTION refresh_all_materialized_views()
RETURNS void AS $$
DECLARE
    view_record RECORD;
    start_time TIMESTAMP;
    end_time TIMESTAMP;
BEGIN
    -- Log refresh start
    RAISE NOTICE 'Starting materialized view refresh at %', NOW();
    
    -- Refresh each materialized view
    FOR view_record IN 
        SELECT schemaname, matviewname 
        FROM pg_matviews 
        WHERE schemaname = 'public'
        ORDER BY matviewname
    LOOP
        start_time := clock_timestamp();
        
        EXECUTE format('REFRESH MATERIALIZED VIEW CONCURRENTLY %I.%I', 
                      view_record.schemaname, view_record.matviewname);
        
        end_time := clock_timestamp();
        
        RAISE NOTICE 'Refreshed % in % ms', 
                     view_record.matviewname, 
                     EXTRACT(MILLISECONDS FROM end_time - start_time);
    END LOOP;
    
    RAISE NOTICE 'Completed materialized view refresh at %', NOW();
END;
$$ LANGUAGE plpgsql;

-- Function to refresh a specific materialized view with error handling
CREATE OR REPLACE FUNCTION refresh_materialized_view_safe(view_name text)
RETURNS boolean AS $$
DECLARE
    start_time TIMESTAMP;
    end_time TIMESTAMP;
    result boolean := false;
BEGIN
    start_time := clock_timestamp();
    
    BEGIN
        EXECUTE format('REFRESH MATERIALIZED VIEW CONCURRENTLY %I', view_name);
        result := true;
        
        end_time := clock_timestamp();
        RAISE NOTICE 'Successfully refreshed % in % ms', 
                     view_name, 
                     EXTRACT(MILLISECONDS FROM end_time - start_time);
    EXCEPTION
        WHEN OTHERS THEN
            RAISE WARNING 'Failed to refresh materialized view %: %', view_name, SQLERRM;
            result := false;
    END;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Create a materialized view refresh log table
CREATE TABLE mv_refresh_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    view_name VARCHAR(100) NOT NULL,
    refresh_type VARCHAR(20) NOT NULL CHECK (refresh_type IN ('manual', 'scheduled', 'triggered')),
    started_at TIMESTAMP WITH TIME ZONE NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE,
    success BOOLEAN,
    error_message TEXT,
    refresh_duration_ms BIGINT,
    row_count BIGINT,
    triggered_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enhanced refresh function with logging
CREATE OR REPLACE FUNCTION refresh_materialized_view_with_log(
    view_name text, 
    refresh_type text DEFAULT 'manual',
    triggered_by_user uuid DEFAULT NULL
)
RETURNS boolean AS $$
DECLARE
    start_time TIMESTAMP WITH TIME ZONE;
    end_time TIMESTAMP WITH TIME ZONE;
    row_count BIGINT;
    log_id UUID;
    result boolean := false;
BEGIN
    start_time := clock_timestamp();
    
    -- Insert log entry
    INSERT INTO mv_refresh_log (view_name, refresh_type, started_at, triggered_by)
    VALUES (view_name, refresh_type, start_time, triggered_by_user)
    RETURNING id INTO log_id;
    
    BEGIN
        -- Refresh the materialized view
        EXECUTE format('REFRESH MATERIALIZED VIEW CONCURRENTLY %I', view_name);
        
        -- Get row count
        EXECUTE format('SELECT COUNT(*) FROM %I', view_name) INTO row_count;
        
        end_time := clock_timestamp();
        result := true;
        
        -- Update log entry with success
        UPDATE mv_refresh_log 
        SET completed_at = end_time,
            success = true,
            refresh_duration_ms = EXTRACT(MILLISECONDS FROM end_time - start_time),
            row_count = row_count
        WHERE id = log_id;
        
        RAISE NOTICE 'Successfully refreshed % (% rows) in % ms', 
                     view_name, row_count,
                     EXTRACT(MILLISECONDS FROM end_time - start_time);
                     
    EXCEPTION
        WHEN OTHERS THEN
            end_time := clock_timestamp();
            
            -- Update log entry with failure
            UPDATE mv_refresh_log 
            SET completed_at = end_time,
                success = false,
                error_message = SQLERRM,
                refresh_duration_ms = EXTRACT(MILLISECONDS FROM end_time - start_time)
            WHERE id = log_id;
            
            RAISE WARNING 'Failed to refresh materialized view %: %', view_name, SQLERRM;
            result := false;
    END;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Scheduled refresh function for automation
CREATE OR REPLACE FUNCTION refresh_business_intelligence_views()
RETURNS void AS $$
BEGIN
    -- Refresh views in order of dependency and importance
    PERFORM refresh_materialized_view_with_log('mv_daily_closing_stock', 'scheduled');
    PERFORM refresh_materialized_view_with_log('mv_outstanding_payments', 'scheduled');
    PERFORM refresh_materialized_view_with_log('mv_top_bulk_buyers', 'scheduled');
    PERFORM refresh_materialized_view_with_log('mv_campaign_roi', 'scheduled');
    PERFORM refresh_materialized_view_with_log('mv_incentive_effectiveness', 'scheduled');
    PERFORM refresh_materialized_view_with_log('mv_audit_anomaly_summary', 'scheduled');
END;
$$ LANGUAGE plpgsql;

-- Create indexes for the refresh log
CREATE INDEX idx_mv_refresh_log_view_name ON mv_refresh_log(view_name);
CREATE INDEX idx_mv_refresh_log_started_at ON mv_refresh_log(started_at);
CREATE INDEX idx_mv_refresh_log_success ON mv_refresh_log(success);

-- Initial refresh of all materialized views
SELECT refresh_business_intelligence_views();

-- =====================================================
-- STORED PROCEDURES AND TRIGGERS
-- =====================================================

-- =====================================================
-- AUDIT LOGGING SYSTEM
-- =====================================================

-- Enhanced audit log table for comprehensive tracking
CREATE TABLE audit_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    audit_type VARCHAR(50) NOT NULL CHECK (audit_type IN ('write_off', 'referral_modification', 'incentive_clawback', 'payment_adjustment', 'credit_limit_change', 'status_change')),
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
CREATE INDEX idx_audit_history_type ON audit_history(audit_type);
CREATE INDEX idx_audit_history_entity ON audit_history(entity_type, entity_id);
CREATE INDEX idx_audit_history_initiated_by ON audit_history(initiated_by);
CREATE INDEX idx_audit_history_initiated_at ON audit_history(initiated_at);
CREATE INDEX idx_audit_history_approval_status ON audit_history(approval_status);
CREATE INDEX idx_audit_history_risk_level ON audit_history(risk_level);
CREATE INDEX idx_audit_history_correlation ON audit_history(correlation_id);
CREATE INDEX idx_audit_history_financial_amount ON audit_history(financial_amount);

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
CREATE TRIGGER trigger_customers_referral_audit
    AFTER UPDATE ON customers
    FOR EACH ROW
    EXECUTE FUNCTION trigger_referral_modification_audit();

-- =====================================================
-- CUSTOMER HEALTH SCORE SYSTEM
-- =====================================================

-- Customer health score table
CREATE TABLE customer_health_scores (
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
CREATE INDEX idx_customer_health_scores_customer ON customer_health_scores(customer_id);
CREATE INDEX idx_customer_health_scores_date ON customer_health_scores(score_date);
CREATE INDEX idx_customer_health_scores_overall ON customer_health_scores(overall_health_score);
CREATE INDEX idx_customer_health_scores_category ON customer_health_scores(health_category);
CREATE INDEX idx_customer_health_scores_churn_risk ON customer_health_scores(churn_risk_score);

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
CREATE TABLE incentive_clawbacks (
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
CREATE INDEX idx_incentive_clawbacks_trigger ON incentive_clawbacks(original_trigger_id);
CREATE INDEX idx_incentive_clawbacks_payout ON incentive_clawbacks(original_payout_id);
CREATE INDEX idx_incentive_clawbacks_beneficiary ON incentive_clawbacks(beneficiary_id);
CREATE INDEX idx_incentive_clawbacks_scheme ON incentive_clawbacks(scheme_id);
CREATE INDEX idx_incentive_clawbacks_status ON incentive_clawbacks(status);
CREATE INDEX idx_incentive_clawbacks_recovery_date ON incentive_clawbacks(next_recovery_date);
CREATE INDEX idx_incentive_clawbacks_correlation ON incentive_clawbacks(correlation_id);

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

-- Insert sample roles
INSERT INTO roles (name, display_name, description, permissions) VALUES
('admin', 'System Administrator', 'Full system access', '["*:*"]'),
('procurement_manager', 'Procurement Manager', 'Manage procurement operations', '["procurement:*", "vendors:*", "purchase_orders:*"]'),
('finance_manager', 'Finance Manager', 'Manage financial operations', '["finance:*", "invoices:*", "payments:*"]'),
('sales_rep', 'Sales Representative', 'Sales operations', '["customers:read", "customers:create", "orders:create"]'),
('viewer', 'View Only', 'Read-only access', '["*:read"]');

-- =====================================================
-- PERFORMANCE OPTIMIZATION NOTES
-- =====================================================

/*
PARTITIONING STRATEGY:
1. inventory_ledger: Partitioned by transaction_date (monthly)
   - High volume transaction log
   - Queries typically filter by date range
   - Old partitions can be archived/dropped

2. invoices: Partitioned by invoice_date (monthly)
   - Financial data with date-based queries
   - Supports efficient month-end reporting
   - Compliance retention policies

INDEX STRATEGY:
1. Partial indexes on status columns for active records
2. GIN indexes for JSONB columns (configurations, metadata)
3. Trigram indexes for text search on names
4. Composite indexes for common query patterns

JSONB USAGE:
1. addresses: Flexible address formats by country
2. specifications: Product attributes vary by category
3. metadata: Extensible data without schema changes
4. configurations: Complex rule definitions
5. calculation_rules: Dynamic incentive formulas

MONITORING:
1. Enable pg_stat_statements for query analysis
2. Monitor partition pruning effectiveness
3. Track JSONB query performance
4. Regular VACUUM and ANALYZE on large tables
*/
