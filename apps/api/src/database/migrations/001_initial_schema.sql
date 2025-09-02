-- APEnt Initial Database Schema with RBAC
-- This migration sets up the complete database structure for the enterprise system

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ================================
-- AUTHENTICATION & AUTHORIZATION
-- ================================

-- Users table with comprehensive fields
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    is_active BOOLEAN DEFAULT true,
    is_verified BOOLEAN DEFAULT false,
    verification_token VARCHAR(255),
    reset_password_token VARCHAR(255),
    reset_password_expires TIMESTAMP,
    last_login TIMESTAMP,
    login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP,
    profile_picture TEXT,
    department VARCHAR(100),
    position VARCHAR(100),
    employee_id VARCHAR(50) UNIQUE,
    salary DECIMAL(15, 2),
    date_of_joining DATE,
    reporting_manager_id UUID REFERENCES users(id),
    preferences JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Roles table with hierarchical structure
CREATE TABLE IF NOT EXISTS roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    is_system BOOLEAN DEFAULT false,
    permissions JSONB DEFAULT '{}',
    hierarchy_level INTEGER DEFAULT 0,
    parent_role_id UUID REFERENCES roles(id),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- User roles junction table
CREATE TABLE IF NOT EXISTS user_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_by UUID REFERENCES users(id),
    assigned_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP,
    is_active BOOLEAN DEFAULT true,
    UNIQUE(user_id, role_id)
);

-- Permissions table for fine-grained access control
CREATE TABLE IF NOT EXISTS permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) UNIQUE NOT NULL,
    resource VARCHAR(100) NOT NULL,
    action VARCHAR(50) NOT NULL,
    description TEXT,
    is_system BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Role permissions junction table
CREATE TABLE IF NOT EXISTS role_permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    granted_by UUID REFERENCES users(id),
    granted_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(role_id, permission_id)
);

-- Audit log for all system activities
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100),
    resource_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    session_id VARCHAR(255),
    timestamp TIMESTAMP DEFAULT NOW(),
    status VARCHAR(20) DEFAULT 'success',
    error_message TEXT
);

-- ================================
-- CUSTOMER RELATIONSHIP MANAGEMENT
-- ================================

-- Customers table
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_code VARCHAR(50) UNIQUE NOT NULL,
    company_name VARCHAR(255) NOT NULL,
    contact_person VARCHAR(255),
    email VARCHAR(255),
    phone VARCHAR(20),
    mobile VARCHAR(20),
    website VARCHAR(255),
    industry VARCHAR(100),
    customer_type VARCHAR(50) DEFAULT 'regular',
    credit_limit DECIMAL(15, 2) DEFAULT 0,
    payment_terms INTEGER DEFAULT 30,
    gst_number VARCHAR(20),
    pan_number VARCHAR(15),
    tan_number VARCHAR(15),
    billing_address JSONB,
    shipping_address JSONB,
    bank_details JSONB,
    status VARCHAR(20) DEFAULT 'active',
    risk_category VARCHAR(20) DEFAULT 'low',
    assigned_sales_rep UUID REFERENCES users(id),
    referral_source VARCHAR(255),
    registration_date DATE DEFAULT CURRENT_DATE,
    last_activity_date TIMESTAMP,
    total_orders INTEGER DEFAULT 0,
    total_value DECIMAL(15, 2) DEFAULT 0,
    average_order_value DECIMAL(15, 2) DEFAULT 0,
    notes TEXT,
    tags JSONB DEFAULT '[]',
    custom_fields JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Customer contacts for multiple contacts per customer
CREATE TABLE IF NOT EXISTS customer_contacts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    designation VARCHAR(100),
    email VARCHAR(255),
    phone VARCHAR(20),
    mobile VARCHAR(20),
    is_primary BOOLEAN DEFAULT false,
    department VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ================================
-- PROCUREMENT MANAGEMENT
-- ================================

-- Vendors/Suppliers table
CREATE TABLE IF NOT EXISTS vendors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    vendor_code VARCHAR(50) UNIQUE NOT NULL,
    company_name VARCHAR(255) NOT NULL,
    contact_person VARCHAR(255),
    email VARCHAR(255),
    phone VARCHAR(20),
    mobile VARCHAR(20),
    website VARCHAR(255),
    category VARCHAR(100),
    vendor_type VARCHAR(50) DEFAULT 'regular',
    payment_terms INTEGER DEFAULT 30,
    credit_period INTEGER DEFAULT 0,
    gst_number VARCHAR(20),
    pan_number VARCHAR(15),
    msme_registration VARCHAR(50),
    billing_address JSONB,
    shipping_address JSONB,
    bank_details JSONB,
    rating DECIMAL(3, 2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'active',
    procurement_category VARCHAR(100),
    compliance_status VARCHAR(50) DEFAULT 'pending',
    last_audit_date DATE,
    next_audit_date DATE,
    assigned_buyer UUID REFERENCES users(id),
    onboarding_date DATE DEFAULT CURRENT_DATE,
    total_orders INTEGER DEFAULT 0,
    total_value DECIMAL(15, 2) DEFAULT 0,
    performance_score DECIMAL(5, 2) DEFAULT 0,
    notes TEXT,
    documents JSONB DEFAULT '[]',
    certifications JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Purchase requisitions
CREATE TABLE IF NOT EXISTS purchase_requisitions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pr_number VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    department VARCHAR(100) NOT NULL,
    requested_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    budget_code VARCHAR(50),
    total_amount DECIMAL(15, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    urgency VARCHAR(20) DEFAULT 'normal',
    required_date DATE,
    status VARCHAR(30) DEFAULT 'draft',
    approval_workflow JSONB DEFAULT '[]',
    justification TEXT,
    attachments JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Purchase requisition items
CREATE TABLE IF NOT EXISTS pr_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pr_id UUID NOT NULL REFERENCES purchase_requisitions(id) ON DELETE CASCADE,
    item_code VARCHAR(100),
    description TEXT NOT NULL,
    specification TEXT,
    quantity DECIMAL(10, 3) NOT NULL,
    unit VARCHAR(20) NOT NULL,
    estimated_price DECIMAL(15, 2),
    total_amount DECIMAL(15, 2),
    preferred_vendor_id UUID REFERENCES vendors(id),
    category VARCHAR(100),
    subcategory VARCHAR(100),
    technical_specs JSONB DEFAULT '{}',
    delivery_location VARCHAR(255),
    notes TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Purchase orders
CREATE TABLE IF NOT EXISTS purchase_orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    po_number VARCHAR(50) UNIQUE NOT NULL,
    pr_id UUID REFERENCES purchase_requisitions(id),
    vendor_id UUID NOT NULL REFERENCES vendors(id),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    order_date DATE DEFAULT CURRENT_DATE,
    delivery_date DATE,
    payment_terms INTEGER DEFAULT 30,
    total_amount DECIMAL(15, 2) NOT NULL,
    tax_amount DECIMAL(15, 2) DEFAULT 0,
    discount_amount DECIMAL(15, 2) DEFAULT 0,
    net_amount DECIMAL(15, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    status VARCHAR(30) DEFAULT 'draft',
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP,
    delivery_address JSONB,
    billing_address JSONB,
    terms_conditions TEXT,
    notes TEXT,
    attachments JSONB DEFAULT '[]',
    workflow_status JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Purchase order items
CREATE TABLE IF NOT EXISTS po_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    po_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    pr_item_id UUID REFERENCES pr_items(id),
    item_code VARCHAR(100),
    description TEXT NOT NULL,
    specification TEXT,
    quantity DECIMAL(10, 3) NOT NULL,
    unit VARCHAR(20) NOT NULL,
    unit_price DECIMAL(15, 2) NOT NULL,
    total_amount DECIMAL(15, 2) NOT NULL,
    tax_rate DECIMAL(5, 2) DEFAULT 0,
    discount_rate DECIMAL(5, 2) DEFAULT 0,
    received_quantity DECIMAL(10, 3) DEFAULT 0,
    invoiced_quantity DECIMAL(10, 3) DEFAULT 0,
    category VARCHAR(100),
    subcategory VARCHAR(100),
    hsn_code VARCHAR(20),
    delivery_date DATE,
    status VARCHAR(30) DEFAULT 'pending',
    quality_check_status VARCHAR(30) DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ================================
-- INVENTORY MANAGEMENT
-- ================================

-- Products/Items master
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_code VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    subcategory VARCHAR(100),
    brand VARCHAR(100),
    model VARCHAR(100),
    hsn_code VARCHAR(20),
    unit_of_measure VARCHAR(20) NOT NULL,
    reorder_level DECIMAL(10, 3) DEFAULT 0,
    max_stock_level DECIMAL(10, 3),
    min_stock_level DECIMAL(10, 3),
    standard_cost DECIMAL(15, 2) DEFAULT 0,
    selling_price DECIMAL(15, 2) DEFAULT 0,
    tax_rate DECIMAL(5, 2) DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    is_stockable BOOLEAN DEFAULT true,
    is_purchasable BOOLEAN DEFAULT true,
    is_sellable BOOLEAN DEFAULT true,
    weight DECIMAL(10, 3),
    dimensions JSONB,
    specifications JSONB DEFAULT '{}',
    images JSONB DEFAULT '[]',
    documents JSONB DEFAULT '[]',
    alternative_items JSONB DEFAULT '[]',
    preferred_vendor_id UUID REFERENCES vendors(id),
    quality_parameters JSONB DEFAULT '{}',
    storage_conditions TEXT,
    shelf_life_days INTEGER,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Inventory transactions
CREATE TABLE IF NOT EXISTS inventory_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID NOT NULL REFERENCES products(id),
    transaction_type VARCHAR(20) NOT NULL,
    reference_type VARCHAR(50),
    reference_id UUID,
    reference_number VARCHAR(100),
    quantity DECIMAL(10, 3) NOT NULL,
    unit_price DECIMAL(15, 2),
    total_value DECIMAL(15, 2),
    location VARCHAR(255),
    warehouse VARCHAR(100),
    batch_number VARCHAR(100),
    expiry_date DATE,
    transaction_date TIMESTAMP DEFAULT NOW(),
    remarks TEXT,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW()
);

-- ================================
-- FINANCIAL MANAGEMENT
-- ================================

-- Chart of accounts
CREATE TABLE IF NOT EXISTS chart_of_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_code VARCHAR(20) UNIQUE NOT NULL,
    account_name VARCHAR(255) NOT NULL,
    account_type VARCHAR(50) NOT NULL,
    parent_account_id UUID REFERENCES chart_of_accounts(id),
    is_active BOOLEAN DEFAULT true,
    is_control_account BOOLEAN DEFAULT false,
    level INTEGER DEFAULT 1,
    balance_type VARCHAR(20) NOT NULL,
    opening_balance DECIMAL(15, 2) DEFAULT 0,
    current_balance DECIMAL(15, 2) DEFAULT 0,
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Invoices
CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    invoice_type VARCHAR(20) NOT NULL,
    customer_id UUID REFERENCES customers(id),
    vendor_id UUID REFERENCES vendors(id),
    po_id UUID REFERENCES purchase_orders(id),
    invoice_date DATE DEFAULT CURRENT_DATE,
    due_date DATE,
    payment_terms INTEGER DEFAULT 30,
    subtotal DECIMAL(15, 2) NOT NULL,
    tax_amount DECIMAL(15, 2) DEFAULT 0,
    discount_amount DECIMAL(15, 2) DEFAULT 0,
    total_amount DECIMAL(15, 2) NOT NULL,
    paid_amount DECIMAL(15, 2) DEFAULT 0,
    balance_amount DECIMAL(15, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    exchange_rate DECIMAL(10, 4) DEFAULT 1,
    status VARCHAR(30) DEFAULT 'draft',
    payment_status VARCHAR(30) DEFAULT 'unpaid',
    billing_address JSONB,
    shipping_address JSONB,
    notes TEXT,
    terms_conditions TEXT,
    attachments JSONB DEFAULT '[]',
    tally_sync_status VARCHAR(30) DEFAULT 'pending',
    tally_sync_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Invoice items
CREATE TABLE IF NOT EXISTS invoice_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    po_item_id UUID REFERENCES po_items(id),
    product_id UUID REFERENCES products(id),
    item_code VARCHAR(100),
    description TEXT NOT NULL,
    quantity DECIMAL(10, 3) NOT NULL,
    unit VARCHAR(20) NOT NULL,
    unit_price DECIMAL(15, 2) NOT NULL,
    total_amount DECIMAL(15, 2) NOT NULL,
    tax_rate DECIMAL(5, 2) DEFAULT 0,
    tax_amount DECIMAL(15, 2) DEFAULT 0,
    discount_rate DECIMAL(5, 2) DEFAULT 0,
    discount_amount DECIMAL(15, 2) DEFAULT 0,
    hsn_code VARCHAR(20),
    created_at TIMESTAMP DEFAULT NOW()
);

-- Payments
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payment_number VARCHAR(50) UNIQUE NOT NULL,
    payment_type VARCHAR(20) NOT NULL,
    customer_id UUID REFERENCES customers(id),
    vendor_id UUID REFERENCES vendors(id),
    invoice_id UUID REFERENCES invoices(id),
    payment_date DATE DEFAULT CURRENT_DATE,
    amount DECIMAL(15, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    exchange_rate DECIMAL(10, 4) DEFAULT 1,
    payment_method VARCHAR(50) NOT NULL,
    reference_number VARCHAR(100),
    bank_account VARCHAR(100),
    cheque_number VARCHAR(50),
    cheque_date DATE,
    transaction_id VARCHAR(255),
    status VARCHAR(30) DEFAULT 'completed',
    approval_status VARCHAR(30) DEFAULT 'approved',
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP,
    notes TEXT,
    attachments JSONB DEFAULT '[]',
    tally_sync_status VARCHAR(30) DEFAULT 'pending',
    tally_sync_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- ================================
-- INCENTIVE MANAGEMENT
-- ================================

-- Incentive schemes
CREATE TABLE IF NOT EXISTS incentive_schemes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    scheme_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    scheme_type VARCHAR(50) NOT NULL,
    target_audience VARCHAR(100) NOT NULL,
    calculation_method VARCHAR(100) NOT NULL,
    parameters JSONB NOT NULL DEFAULT '{}',
    eligibility_criteria JSONB DEFAULT '{}',
    start_date DATE NOT NULL,
    end_date DATE,
    is_active BOOLEAN DEFAULT true,
    auto_calculate BOOLEAN DEFAULT true,
    approval_required BOOLEAN DEFAULT true,
    notification_settings JSONB DEFAULT '{}',
    budget_limit DECIMAL(15, 2),
    max_payout_per_user DECIMAL(15, 2),
    min_payout_amount DECIMAL(15, 2) DEFAULT 0,
    payout_frequency VARCHAR(30) DEFAULT 'monthly',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Incentive calculations
CREATE TABLE IF NOT EXISTS incentive_calculations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    scheme_id UUID NOT NULL REFERENCES incentive_schemes(id),
    user_id UUID NOT NULL REFERENCES users(id),
    calculation_period_start DATE NOT NULL,
    calculation_period_end DATE NOT NULL,
    base_amount DECIMAL(15, 2) DEFAULT 0,
    achievement_percentage DECIMAL(5, 2) DEFAULT 0,
    calculated_amount DECIMAL(15, 2) NOT NULL,
    bonus_amount DECIMAL(15, 2) DEFAULT 0,
    penalty_amount DECIMAL(15, 2) DEFAULT 0,
    final_amount DECIMAL(15, 2) NOT NULL,
    status VARCHAR(30) DEFAULT 'calculated',
    calculation_details JSONB DEFAULT '{}',
    supporting_data JSONB DEFAULT '{}',
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP,
    paid_amount DECIMAL(15, 2) DEFAULT 0,
    payment_date DATE,
    payment_reference VARCHAR(255),
    notes TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- ================================
-- REFERRAL MANAGEMENT
-- ================================

-- Referral agreements
CREATE TABLE IF NOT EXISTS referral_agreements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agreement_number VARCHAR(50) UNIQUE NOT NULL,
    referrer_name VARCHAR(255) NOT NULL,
    referrer_email VARCHAR(255) NOT NULL,
    referrer_phone VARCHAR(20),
    referrer_company VARCHAR(255),
    agreement_type VARCHAR(50) DEFAULT 'standard',
    commission_structure JSONB NOT NULL DEFAULT '{}',
    terms_conditions TEXT,
    start_date DATE NOT NULL,
    end_date DATE,
    is_active BOOLEAN DEFAULT true,
    status VARCHAR(30) DEFAULT 'active',
    signing_date DATE DEFAULT CURRENT_DATE,
    signed_document_path TEXT,
    total_referrals INTEGER DEFAULT 0,
    total_commission_earned DECIMAL(15, 2) DEFAULT 0,
    total_commission_paid DECIMAL(15, 2) DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Referrals tracking
CREATE TABLE IF NOT EXISTS referrals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    referral_code VARCHAR(50) UNIQUE NOT NULL,
    agreement_id UUID NOT NULL REFERENCES referral_agreements(id),
    referred_customer_id UUID REFERENCES customers(id),
    prospect_company_name VARCHAR(255) NOT NULL,
    prospect_contact_person VARCHAR(255),
    prospect_email VARCHAR(255),
    prospect_phone VARCHAR(20),
    referral_source VARCHAR(100),
    referral_date DATE DEFAULT CURRENT_DATE,
    status VARCHAR(30) DEFAULT 'new',
    qualification_status VARCHAR(30) DEFAULT 'unqualified',
    conversion_status VARCHAR(30) DEFAULT 'pending',
    estimated_value DECIMAL(15, 2),
    actual_value DECIMAL(15, 2),
    commission_rate DECIMAL(5, 2),
    commission_amount DECIMAL(15, 2),
    commission_status VARCHAR(30) DEFAULT 'pending',
    commission_paid_date DATE,
    follow_up_date DATE,
    notes TEXT,
    interaction_history JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- ================================
-- COMMUNICATION SYSTEM
-- ================================

-- Communication templates
CREATE TABLE IF NOT EXISTS communication_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    template_code VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,
    category VARCHAR(100),
    subject VARCHAR(500),
    content TEXT NOT NULL,
    variables JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT true,
    language VARCHAR(10) DEFAULT 'en',
    channel VARCHAR(50) NOT NULL,
    priority VARCHAR(20) DEFAULT 'normal',
    sender_config JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Communication logs
CREATE TABLE IF NOT EXISTS communication_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    template_id UUID REFERENCES communication_templates(id),
    recipient_type VARCHAR(50) NOT NULL,
    recipient_id UUID,
    recipient_email VARCHAR(255),
    recipient_phone VARCHAR(20),
    channel VARCHAR(50) NOT NULL,
    subject VARCHAR(500),
    content TEXT,
    status VARCHAR(30) DEFAULT 'sent',
    sent_at TIMESTAMP DEFAULT NOW(),
    delivered_at TIMESTAMP,
    opened_at TIMESTAMP,
    clicked_at TIMESTAMP,
    error_message TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW()
);

-- ================================
-- NOTIFICATIONS SYSTEM
-- ================================

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id),
    type VARCHAR(50) NOT NULL,
    category VARCHAR(100),
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    priority VARCHAR(20) DEFAULT 'normal',
    status VARCHAR(30) DEFAULT 'unread',
    action_url TEXT,
    action_label VARCHAR(100),
    expires_at TIMESTAMP,
    read_at TIMESTAMP,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW()
);

-- ================================
-- SYSTEM CONFIGURATIONS
-- ================================

-- System settings
CREATE TABLE IF NOT EXISTS system_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key VARCHAR(255) UNIQUE NOT NULL,
    value TEXT,
    data_type VARCHAR(50) DEFAULT 'string',
    category VARCHAR(100),
    description TEXT,
    is_encrypted BOOLEAN DEFAULT false,
    is_readonly BOOLEAN DEFAULT false,
    validation_rules JSONB DEFAULT '{}',
    updated_by UUID REFERENCES users(id),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW()
);

-- File uploads and attachments
CREATE TABLE IF NOT EXISTS file_uploads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    filename VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_size BIGINT NOT NULL,
    file_path TEXT NOT NULL,
    storage_type VARCHAR(50) DEFAULT 'local',
    bucket_name VARCHAR(100),
    entity_type VARCHAR(100),
    entity_id UUID,
    uploaded_by UUID REFERENCES users(id),
    is_public BOOLEAN DEFAULT false,
    checksum VARCHAR(255),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW()
);

-- ================================
-- INDEXES FOR PERFORMANCE
-- ================================

-- Authentication indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_employee_id ON users(employee_id);
CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role_id ON user_roles(role_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp);

-- CRM indexes
CREATE INDEX IF NOT EXISTS idx_customers_code ON customers(customer_code);
CREATE INDEX IF NOT EXISTS idx_customers_status ON customers(status);
CREATE INDEX IF NOT EXISTS idx_customers_sales_rep ON customers(assigned_sales_rep);

-- Procurement indexes
CREATE INDEX IF NOT EXISTS idx_vendors_code ON vendors(vendor_code);
CREATE INDEX IF NOT EXISTS idx_vendors_status ON vendors(status);
CREATE INDEX IF NOT EXISTS idx_purchase_requisitions_number ON purchase_requisitions(pr_number);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_number ON purchase_orders(po_number);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_vendor ON purchase_orders(vendor_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_date ON purchase_orders(order_date);

-- Inventory indexes
CREATE INDEX IF NOT EXISTS idx_products_code ON products(item_code);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_inventory_transactions_product ON inventory_transactions(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_transactions_date ON inventory_transactions(transaction_date);

-- Financial indexes
CREATE INDEX IF NOT EXISTS idx_invoices_number ON invoices(invoice_number);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_vendor ON invoices(vendor_id);
CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(invoice_date);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_payments_number ON payments(payment_number);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);

-- Incentive indexes
CREATE INDEX IF NOT EXISTS idx_incentive_schemes_code ON incentive_schemes(scheme_code);
CREATE INDEX IF NOT EXISTS idx_incentive_calculations_scheme ON incentive_calculations(scheme_id);
CREATE INDEX IF NOT EXISTS idx_incentive_calculations_user ON incentive_calculations(user_id);
CREATE INDEX IF NOT EXISTS idx_incentive_calculations_period ON incentive_calculations(calculation_period_start, calculation_period_end);

-- Referral indexes
CREATE INDEX IF NOT EXISTS idx_referral_agreements_number ON referral_agreements(agreement_number);
CREATE INDEX IF NOT EXISTS idx_referrals_code ON referrals(referral_code);
CREATE INDEX IF NOT EXISTS idx_referrals_agreement ON referrals(agreement_id);

-- Communication indexes
CREATE INDEX IF NOT EXISTS idx_communication_logs_recipient ON communication_logs(recipient_type, recipient_id);
CREATE INDEX IF NOT EXISTS idx_communication_logs_sent_at ON communication_logs(sent_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status);

-- ================================
-- TRIGGERS FOR AUTOMATIC UPDATES
-- ================================

-- Updated timestamp trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at triggers to all tables
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_roles_updated_at BEFORE UPDATE ON roles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_vendors_updated_at BEFORE UPDATE ON vendors FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_purchase_requisitions_updated_at BEFORE UPDATE ON purchase_requisitions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_purchase_orders_updated_at BEFORE UPDATE ON purchase_orders FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_incentive_schemes_updated_at BEFORE UPDATE ON incentive_schemes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_incentive_calculations_updated_at BEFORE UPDATE ON incentive_calculations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_referral_agreements_updated_at BEFORE UPDATE ON referral_agreements FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_referrals_updated_at BEFORE UPDATE ON referrals FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_communication_templates_updated_at BEFORE UPDATE ON communication_templates FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ================================
-- INITIAL SYSTEM DATA
-- ================================

-- Insert default system permissions
INSERT INTO permissions (name, resource, action, description, is_system) VALUES
-- User management permissions
('USER_CREATE', 'users', 'create', 'Create new users', true),
('USER_READ', 'users', 'read', 'View user information', true),
('USER_UPDATE', 'users', 'update', 'Update user information', true),
('USER_DELETE', 'users', 'delete', 'Delete users', true),
('USER_MANAGE_ROLES', 'users', 'manage_roles', 'Assign/remove user roles', true),

-- Role management permissions
('ROLE_CREATE', 'roles', 'create', 'Create new roles', true),
('ROLE_READ', 'roles', 'read', 'View role information', true),
('ROLE_UPDATE', 'roles', 'update', 'Update role information', true),
('ROLE_DELETE', 'roles', 'delete', 'Delete roles', true),
('ROLE_MANAGE_PERMISSIONS', 'roles', 'manage_permissions', 'Assign/remove role permissions', true),

-- Customer management permissions
('CUSTOMER_CREATE', 'customers', 'create', 'Create new customers', true),
('CUSTOMER_READ', 'customers', 'read', 'View customer information', true),
('CUSTOMER_UPDATE', 'customers', 'update', 'Update customer information', true),
('CUSTOMER_DELETE', 'customers', 'delete', 'Delete customers', true),

-- Vendor management permissions
('VENDOR_CREATE', 'vendors', 'create', 'Create new vendors', true),
('VENDOR_READ', 'vendors', 'read', 'View vendor information', true),
('VENDOR_UPDATE', 'vendors', 'update', 'Update vendor information', true),
('VENDOR_DELETE', 'vendors', 'delete', 'Delete vendors', true),
('VENDOR_APPROVE', 'vendors', 'approve', 'Approve vendor applications', true),

-- Procurement permissions
('PROCUREMENT_REQUEST_CREATE', 'procurement', 'create_request', 'Create purchase requisitions', true),
('PROCUREMENT_REQUEST_APPROVE', 'procurement', 'approve_request', 'Approve purchase requisitions', true),
('PROCUREMENT_ORDER_CREATE', 'procurement', 'create_order', 'Create purchase orders', true),
('PROCUREMENT_ORDER_APPROVE', 'procurement', 'approve_order', 'Approve purchase orders', true),
('PROCUREMENT_RECEIVE_GOODS', 'procurement', 'receive_goods', 'Process goods receipt', true),

-- Financial permissions
('FINANCE_INVOICE_CREATE', 'finance', 'create_invoice', 'Create invoices', true),
('FINANCE_INVOICE_APPROVE', 'finance', 'approve_invoice', 'Approve invoices', true),
('FINANCE_PAYMENT_CREATE', 'finance', 'create_payment', 'Create payments', true),
('FINANCE_PAYMENT_APPROVE', 'finance', 'approve_payment', 'Approve payments', true),
('FINANCE_REPORTS_VIEW', 'finance', 'view_reports', 'View financial reports', true),

-- Incentive permissions
('INCENTIVE_SCHEME_CREATE', 'incentives', 'create_scheme', 'Create incentive schemes', true),
('INCENTIVE_SCHEME_MANAGE', 'incentives', 'manage_scheme', 'Manage incentive schemes', true),
('INCENTIVE_CALCULATE', 'incentives', 'calculate', 'Calculate incentives', true),
('INCENTIVE_APPROVE', 'incentives', 'approve', 'Approve incentive payouts', true),
('INCENTIVE_VIEW_REPORTS', 'incentives', 'view_reports', 'View incentive reports', true),

-- Referral permissions
('REFERRAL_AGREEMENT_CREATE', 'referrals', 'create_agreement', 'Create referral agreements', true),
('REFERRAL_AGREEMENT_MANAGE', 'referrals', 'manage_agreement', 'Manage referral agreements', true),
('REFERRAL_TRACK', 'referrals', 'track', 'Track referral activities', true),
('REFERRAL_COMMISSION_APPROVE', 'referrals', 'approve_commission', 'Approve referral commissions', true),

-- System permissions
('SYSTEM_SETTINGS_MANAGE', 'system', 'manage_settings', 'Manage system settings', true),
('SYSTEM_AUDIT_VIEW', 'system', 'view_audit', 'View audit logs', true),
('SYSTEM_BACKUP_RESTORE', 'system', 'backup_restore', 'Perform system backup/restore', true)
ON CONFLICT (name) DO NOTHING;

-- Insert default system roles
INSERT INTO roles (name, description, is_system, hierarchy_level) VALUES
('super_admin', 'Super Administrator with full system access', true, 0),
('admin', 'System Administrator with most permissions', true, 1),
('manager', 'Department Manager with supervisory permissions', true, 2),
('employee', 'Regular Employee with basic permissions', true, 3),
('user', 'Basic User with minimal permissions', true, 4),
('auditor', 'Auditor with read-only access to all modules', true, 2)
ON CONFLICT (name) DO NOTHING;

-- Insert default system settings
INSERT INTO system_settings (key, value, data_type, category, description) VALUES
('APP_NAME', 'APEnt Enterprise System', 'string', 'general', 'Application name'),
('APP_VERSION', '1.0.0', 'string', 'general', 'Application version'),
('TIMEZONE', 'Asia/Kolkata', 'string', 'general', 'Default system timezone'),
('CURRENCY', 'INR', 'string', 'finance', 'Default currency'),
('GST_RATE_DEFAULT', '18', 'number', 'finance', 'Default GST rate percentage'),
('PASSWORD_MIN_LENGTH', '8', 'number', 'security', 'Minimum password length'),
('SESSION_TIMEOUT', '3600', 'number', 'security', 'Session timeout in seconds'),
('MAX_LOGIN_ATTEMPTS', '5', 'number', 'security', 'Maximum login attempts before lockout'),
('EMAIL_NOTIFICATIONS_ENABLED', 'true', 'boolean', 'notifications', 'Enable email notifications'),
('SMS_NOTIFICATIONS_ENABLED', 'false', 'boolean', 'notifications', 'Enable SMS notifications'),
('AUTO_BACKUP_ENABLED', 'true', 'boolean', 'system', 'Enable automatic database backups'),
('BACKUP_RETENTION_DAYS', '30', 'number', 'system', 'Number of days to retain backups')
ON CONFLICT (key) DO NOTHING;

-- Grant permissions to roles
DO $$
DECLARE
    super_admin_id UUID;
    admin_id UUID;
    manager_id UUID;
    employee_id UUID;
    user_id UUID;
    auditor_id UUID;
    perm_id UUID;
BEGIN
    -- Get role IDs
    SELECT id INTO super_admin_id FROM roles WHERE name = 'super_admin';
    SELECT id INTO admin_id FROM roles WHERE name = 'admin';
    SELECT id INTO manager_id FROM roles WHERE name = 'manager';
    SELECT id INTO employee_id FROM roles WHERE name = 'employee';
    SELECT id INTO user_id FROM roles WHERE name = 'user';
    SELECT id INTO auditor_id FROM roles WHERE name = 'auditor';

    -- Grant ALL permissions to super_admin
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT super_admin_id, id FROM permissions
    ON CONFLICT (role_id, permission_id) DO NOTHING;

    -- Grant most permissions to admin (excluding system management)
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT admin_id, id FROM permissions 
    WHERE name NOT IN ('SYSTEM_BACKUP_RESTORE')
    ON CONFLICT (role_id, permission_id) DO NOTHING;

    -- Grant management permissions to manager
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT manager_id, id FROM permissions 
    WHERE name IN (
        'USER_READ', 'USER_UPDATE', 'CUSTOMER_CREATE', 'CUSTOMER_READ', 'CUSTOMER_UPDATE',
        'VENDOR_READ', 'VENDOR_UPDATE', 'PROCUREMENT_REQUEST_APPROVE', 'PROCUREMENT_ORDER_APPROVE',
        'FINANCE_INVOICE_APPROVE', 'FINANCE_PAYMENT_APPROVE', 'INCENTIVE_APPROVE',
        'REFERRAL_COMMISSION_APPROVE', 'FINANCE_REPORTS_VIEW', 'INCENTIVE_VIEW_REPORTS'
    )
    ON CONFLICT (role_id, permission_id) DO NOTHING;

    -- Grant basic permissions to employee
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT employee_id, id FROM permissions 
    WHERE name IN (
        'USER_READ', 'CUSTOMER_READ', 'VENDOR_READ', 'PROCUREMENT_REQUEST_CREATE',
        'PROCUREMENT_ORDER_CREATE', 'FINANCE_INVOICE_CREATE', 'FINANCE_PAYMENT_CREATE',
        'INCENTIVE_CALCULATE', 'REFERRAL_TRACK'
    )
    ON CONFLICT (role_id, permission_id) DO NOTHING;

    -- Grant minimal permissions to user
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT user_id, id FROM permissions 
    WHERE name IN ('USER_READ', 'CUSTOMER_READ', 'VENDOR_READ')
    ON CONFLICT (role_id, permission_id) DO NOTHING;

    -- Grant read-only permissions to auditor
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT auditor_id, id FROM permissions 
    WHERE action = 'read' OR name IN ('SYSTEM_AUDIT_VIEW', 'FINANCE_REPORTS_VIEW', 'INCENTIVE_VIEW_REPORTS')
    ON CONFLICT (role_id, permission_id) DO NOTHING;

END $$;

COMMIT;
