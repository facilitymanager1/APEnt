-- Enhanced Purchase Order System with Dual Approval Flow
-- Database Schema for APEnt Procurement Service

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================
-- PURCHASE ORDER TABLES
-- =============================================

-- Enhanced purchase orders table
CREATE TABLE IF NOT EXISTS purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_number VARCHAR(50) UNIQUE NOT NULL,
    vendor_id UUID NOT NULL,
    
    -- Order details
    status VARCHAR(50) NOT NULL DEFAULT 'draft' 
        CHECK (status IN ('draft', 'pending_approval', 'approved', 'sent', 'acknowledged', 
                         'partially_received', 'received', 'completed', 'cancelled', 'rejected')),
    approval_status VARCHAR(50) DEFAULT 'pending'
        CHECK (approval_status IN ('pending', 'pending_primary', 'pending_secondary', 
                                  'approved', 'rejected', 'changes_requested')),
    
    order_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    required_date TIMESTAMP WITH TIME ZONE,
    promised_date TIMESTAMP WITH TIME ZONE,
    
    -- Financial details
    subtotal DECIMAL(15,4) NOT NULL DEFAULT 0,
    tax_amount DECIMAL(15,4) NOT NULL DEFAULT 0,
    shipping_amount DECIMAL(15,4) NOT NULL DEFAULT 0,
    discount_amount DECIMAL(15,4) NOT NULL DEFAULT 0,
    total_amount DECIMAL(15,4) NOT NULL DEFAULT 0,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    
    -- Addresses (JSON format for flexibility)
    shipping_address JSONB,
    billing_address JSONB,
    
    -- Terms and conditions
    delivery_terms VARCHAR(10) CHECK (delivery_terms IN ('FOB', 'CIF', 'DDP', 'EXW', 'DAP')),
    payment_terms VARCHAR(20) DEFAULT 'net_30' 
        CHECK (payment_terms IN ('net_15', 'net_30', 'net_45', 'net_60', 'immediate', 'cod')),
    
    -- Order classification
    priority VARCHAR(20) DEFAULT 'medium' 
        CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    order_type VARCHAR(20) DEFAULT 'standard'
        CHECK (order_type IN ('standard', 'blanket', 'contract', 'emergency')),
    
    -- Organizational details
    requested_by UUID NOT NULL,
    department VARCHAR(100) NOT NULL,
    cost_center VARCHAR(50),
    project_code VARCHAR(50),
    
    -- Current approval state
    current_approver_id UUID,
    approval_level INTEGER DEFAULT 0,
    
    -- Notes and conditions
    notes TEXT,
    terms_and_conditions TEXT,
    
    -- Approval timestamps
    submitted_for_approval_at TIMESTAMP WITH TIME ZONE,
    approved_at TIMESTAMP WITH TIME ZONE,
    rejected_at TIMESTAMP WITH TIME ZONE,
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    
    -- Audit fields
    created_by UUID NOT NULL,
    updated_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Purchase order items
CREATE TABLE IF NOT EXISTS purchase_order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    product_id UUID NOT NULL,
    
    line_number INTEGER NOT NULL,
    quantity_ordered DECIMAL(12,4) NOT NULL CHECK (quantity_ordered > 0),
    quantity_received DECIMAL(12,4) NOT NULL DEFAULT 0 CHECK (quantity_received >= 0),
    quantity_cancelled DECIMAL(12,4) NOT NULL DEFAULT 0 CHECK (quantity_cancelled >= 0),
    
    unit_price DECIMAL(12,4) NOT NULL CHECK (unit_price >= 0),
    discount_percent DECIMAL(5,2) DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
    discount_amount DECIMAL(12,4) DEFAULT 0 CHECK (discount_amount >= 0),
    line_total DECIMAL(15,4) NOT NULL CHECK (line_total >= 0),
    
    required_date TIMESTAMP WITH TIME ZONE,
    promised_date TIMESTAMP WITH TIME ZONE,
    
    status VARCHAR(30) NOT NULL DEFAULT 'open' 
        CHECK (status IN ('open', 'partially_received', 'received', 'cancelled')),
    
    notes TEXT,
    metadata JSONB DEFAULT '{}',
    
    created_by UUID NOT NULL,
    updated_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    
    UNIQUE(purchase_order_id, line_number),
    CONSTRAINT chk_po_item_quantities 
        CHECK (quantity_received + quantity_cancelled <= quantity_ordered)
);

-- =============================================
-- APPROVAL WORKFLOW TABLES
-- =============================================

-- Approval workflow configuration
CREATE TABLE IF NOT EXISTS approval_workflow (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    
    approver_id UUID NOT NULL,
    approver_name VARCHAR(255) NOT NULL,
    approver_role VARCHAR(100) NOT NULL,
    approver_email VARCHAR(255),
    
    level INTEGER NOT NULL CHECK (level > 0),
    approval_type VARCHAR(20) NOT NULL DEFAULT 'standard'
        CHECK (approval_type IN ('standard', 'primary', 'secondary', 'emergency', 'escalation')),
    
    status VARCHAR(30) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'skipped', 'delegated', 'escalated')),
    
    is_required BOOLEAN NOT NULL DEFAULT true,
    can_delegate BOOLEAN NOT NULL DEFAULT false,
    can_escalate BOOLEAN NOT NULL DEFAULT true,
    
    approval_date TIMESTAMP WITH TIME ZONE,
    comments TEXT,
    conditions JSONB DEFAULT '[]', -- Array of approval conditions
    
    delegated_to UUID,
    delegated_at TIMESTAMP WITH TIME ZONE,
    delegated_reason TEXT,
    
    escalated_to UUID,
    escalated_at TIMESTAMP WITH TIME ZONE,
    escalated_reason TEXT,
    
    digital_signature_id UUID,
    
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Purchase order approvals (detailed approval records)
CREATE TABLE IF NOT EXISTS purchase_order_approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    
    approver_id UUID NOT NULL,
    approver_name VARCHAR(255) NOT NULL,
    approver_email VARCHAR(255),
    
    approval_type VARCHAR(20) NOT NULL 
        CHECK (approval_type IN ('primary', 'secondary', 'emergency', 'escalation', 'override')),
    
    action VARCHAR(20) NOT NULL 
        CHECK (action IN ('approve', 'reject', 'request_changes', 'delegate', 'escalate')),
    
    comments TEXT,
    approval_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    
    -- Approval conditions and requirements
    conditions JSONB DEFAULT '[]',
    requirements_met BOOLEAN NOT NULL DEFAULT true,
    
    -- Digital signature reference
    digital_signature_id UUID,
    
    -- Approval authority validation
    authority_level DECIMAL(15,2), -- Maximum amount approver can authorize
    authority_validated BOOLEAN NOT NULL DEFAULT false,
    authority_validation_date TIMESTAMP WITH TIME ZONE,
    
    -- Metadata
    ip_address INET,
    user_agent TEXT,
    location JSONB, -- GPS coordinates if available
    device_info JSONB,
    session_id VARCHAR(255),
    
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- =============================================
-- DIGITAL SIGNATURE TABLES
-- =============================================

-- Digital signatures for purchase orders
CREATE TABLE IF NOT EXISTS digital_signatures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Signer information
    signer_id UUID NOT NULL,
    signer_name VARCHAR(255) NOT NULL,
    signer_email VARCHAR(255) NOT NULL,
    signer_role VARCHAR(100),
    
    -- Document information
    document_id UUID NOT NULL, -- purchase_order_id
    document_type VARCHAR(50) NOT NULL DEFAULT 'purchase_order',
    document_hash VARCHAR(128) NOT NULL, -- SHA-256 hash of document content
    
    -- Signature information
    signature_hash VARCHAR(128) NOT NULL, -- Hash of the signature data
    signature_algorithm VARCHAR(50) NOT NULL DEFAULT 'SHA256withRSA',
    signature_type VARCHAR(30) NOT NULL 
        CHECK (signature_type IN ('approval', 'witness', 'acknowledgment', 'rejection')),
    
    -- Authentication details
    auth_method VARCHAR(20) NOT NULL 
        CHECK (auth_method IN ('password', 'pin', 'biometric', 'token', 'certificate')),
    auth_strength INTEGER NOT NULL DEFAULT 1 CHECK (auth_strength BETWEEN 1 AND 5),
    
    -- Signature metadata
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    timezone VARCHAR(50),
    ip_address INET,
    device_info JSONB,
    location JSONB,
    
    -- Validation status
    is_valid BOOLEAN NOT NULL DEFAULT true,
    validation_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    validation_errors JSONB DEFAULT '[]',
    
    -- Certificate information (if applicable)
    certificate_info JSONB,
    certificate_chain JSONB,
    
    -- Compliance and audit
    compliance_level VARCHAR(20) DEFAULT 'standard'
        CHECK (compliance_level IN ('basic', 'standard', 'high', 'regulatory')),
    audit_trail JSONB DEFAULT '[]',
    
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE
);

-- =============================================
-- ESCALATION AND DELEGATION TABLES
-- =============================================

-- Purchase order escalations
CREATE TABLE IF NOT EXISTS purchase_order_escalations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    
    escalated_by UUID NOT NULL,
    escalated_to UUID NOT NULL,
    escalated_from UUID, -- Original approver
    
    reason TEXT NOT NULL,
    urgency_level VARCHAR(20) NOT NULL DEFAULT 'normal'
        CHECK (urgency_level IN ('normal', 'high', 'critical', 'emergency')),
    business_justification TEXT NOT NULL,
    
    escalation_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    resolved_date TIMESTAMP WITH TIME ZONE,
    resolution TEXT,
    
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'acknowledged', 'resolved', 'expired')),
    
    -- SLA tracking
    sla_due_date TIMESTAMP WITH TIME ZONE,
    sla_breached BOOLEAN DEFAULT false,
    
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Approval delegations
CREATE TABLE IF NOT EXISTS approval_delegations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    delegator_id UUID NOT NULL, -- Original approver
    delegate_id UUID NOT NULL,   -- Person receiving delegation
    
    purchase_order_id UUID REFERENCES purchase_orders(id) ON DELETE CASCADE,
    delegation_scope VARCHAR(20) NOT NULL DEFAULT 'single_po'
        CHECK (delegation_scope IN ('single_po', 'temporary', 'permanent', 'amount_limited')),
    
    amount_limit DECIMAL(15,2), -- Maximum amount delegate can approve
    
    delegation_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    expiry_date TIMESTAMP WITH TIME ZONE,
    
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'expired', 'revoked', 'used')),
    
    used_date TIMESTAMP WITH TIME ZONE,
    revoked_date TIMESTAMP WITH TIME ZONE,
    revocation_reason TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- =============================================
-- AUDIT AND COMPLIANCE TABLES
-- =============================================

-- Purchase order audit trail
CREATE TABLE IF NOT EXISTS purchase_order_audit (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    
    action VARCHAR(50) NOT NULL,
    user_id UUID NOT NULL,
    user_name VARCHAR(255),
    user_role VARCHAR(100),
    
    details JSONB NOT NULL DEFAULT '{}',
    
    -- Change tracking
    old_values JSONB,
    new_values JSONB,
    changed_fields JSONB DEFAULT '[]',
    
    -- Context information
    ip_address INET,
    user_agent TEXT,
    session_id VARCHAR(255),
    
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Compliance tracking
CREATE TABLE IF NOT EXISTS purchase_order_compliance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    
    compliance_type VARCHAR(50) NOT NULL,
    compliance_standard VARCHAR(100) NOT NULL,
    
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'compliant', 'non_compliant', 'needs_review')),
    
    validation_date TIMESTAMP WITH TIME ZONE,
    validated_by UUID,
    
    compliance_score INTEGER CHECK (compliance_score BETWEEN 0 AND 100),
    compliance_details JSONB DEFAULT '{}',
    
    findings JSONB DEFAULT '[]', -- Array of compliance findings
    recommendations JSONB DEFAULT '[]',
    
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- =============================================
-- NOTIFICATION TABLES
-- =============================================

-- Notification queue for purchase order events
CREATE TABLE IF NOT EXISTS po_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    
    recipient_id UUID NOT NULL,
    recipient_email VARCHAR(255),
    recipient_role VARCHAR(100),
    
    notification_type VARCHAR(50) NOT NULL,
    template_name VARCHAR(100),
    
    title VARCHAR(500) NOT NULL,
    message TEXT NOT NULL,
    data JSONB DEFAULT '{}',
    
    channels JSONB DEFAULT '["email"]', -- Array of notification channels
    priority VARCHAR(20) DEFAULT 'medium'
        CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'cancelled')),
    
    scheduled_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sent_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- =============================================
-- BUDGET AND FINANCIAL TABLES
-- =============================================

-- Budget reservations for purchase orders
CREATE TABLE IF NOT EXISTS po_budget_reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    
    budget_code VARCHAR(50) NOT NULL,
    fiscal_year INTEGER NOT NULL,
    
    reserved_amount DECIMAL(15,2) NOT NULL CHECK (reserved_amount > 0),
    committed_amount DECIMAL(15,2) DEFAULT 0 CHECK (committed_amount >= 0),
    spent_amount DECIMAL(15,2) DEFAULT 0 CHECK (spent_amount >= 0),
    
    reservation_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    commitment_date TIMESTAMP WITH TIME ZONE,
    
    status VARCHAR(20) NOT NULL DEFAULT 'reserved'
        CHECK (status IN ('reserved', 'committed', 'spent', 'released', 'expired')),
    
    expiry_date TIMESTAMP WITH TIME ZONE,
    released_date TIMESTAMP WITH TIME ZONE,
    release_reason TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- =============================================
-- TRANSMISSION AND VENDOR COMMUNICATION
-- =============================================

-- Purchase order transmission queue
CREATE TABLE IF NOT EXISTS po_transmission_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    
    transmission_method VARCHAR(20) NOT NULL DEFAULT 'email'
        CHECK (transmission_method IN ('email', 'edi', 'api', 'portal', 'fax', 'manual')),
    
    recipient_email VARCHAR(255),
    recipient_endpoint VARCHAR(500),
    
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'sent', 'acknowledged', 'failed', 'cancelled')),
    
    priority VARCHAR(20) DEFAULT 'normal'
        CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    
    scheduled_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sent_at TIMESTAMP WITH TIME ZONE,
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    
    transmission_data JSONB DEFAULT '{}',
    response_data JSONB DEFAULT '{}',
    
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- =============================================
-- INDEXES FOR PERFORMANCE
-- =============================================

-- Purchase Orders indexes
CREATE INDEX IF NOT EXISTS idx_purchase_orders_vendor_id ON purchase_orders(vendor_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON purchase_orders(status);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_approval_status ON purchase_orders(approval_status);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_requested_by ON purchase_orders(requested_by);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_department ON purchase_orders(department);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_order_date ON purchase_orders(order_date);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_po_number ON purchase_orders(po_number);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_current_approver ON purchase_orders(current_approver_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_priority ON purchase_orders(priority);

-- Purchase Order Items indexes
CREATE INDEX IF NOT EXISTS idx_po_items_purchase_order_id ON purchase_order_items(purchase_order_id);
CREATE INDEX IF NOT EXISTS idx_po_items_product_id ON purchase_order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_po_items_status ON purchase_order_items(status);

-- Approval Workflow indexes
CREATE INDEX IF NOT EXISTS idx_approval_workflow_po_id ON approval_workflow(purchase_order_id);
CREATE INDEX IF NOT EXISTS idx_approval_workflow_approver ON approval_workflow(approver_id);
CREATE INDEX IF NOT EXISTS idx_approval_workflow_status ON approval_workflow(status);
CREATE INDEX IF NOT EXISTS idx_approval_workflow_level ON approval_workflow(level);

-- Purchase Order Approvals indexes
CREATE INDEX IF NOT EXISTS idx_po_approvals_po_id ON purchase_order_approvals(purchase_order_id);
CREATE INDEX IF NOT EXISTS idx_po_approvals_approver ON purchase_order_approvals(approver_id);
CREATE INDEX IF NOT EXISTS idx_po_approvals_type ON purchase_order_approvals(approval_type);
CREATE INDEX IF NOT EXISTS idx_po_approvals_date ON purchase_order_approvals(approval_date);

-- Digital Signatures indexes
CREATE INDEX IF NOT EXISTS idx_digital_signatures_signer ON digital_signatures(signer_id);
CREATE INDEX IF NOT EXISTS idx_digital_signatures_document ON digital_signatures(document_id);
CREATE INDEX IF NOT EXISTS idx_digital_signatures_timestamp ON digital_signatures(timestamp);
CREATE INDEX IF NOT EXISTS idx_digital_signatures_valid ON digital_signatures(is_valid);

-- Audit indexes
CREATE INDEX IF NOT EXISTS idx_po_audit_po_id ON purchase_order_audit(purchase_order_id);
CREATE INDEX IF NOT EXISTS idx_po_audit_user_id ON purchase_order_audit(user_id);
CREATE INDEX IF NOT EXISTS idx_po_audit_created_at ON purchase_order_audit(created_at);

-- Notification indexes
CREATE INDEX IF NOT EXISTS idx_po_notifications_po_id ON po_notifications(purchase_order_id);
CREATE INDEX IF NOT EXISTS idx_po_notifications_recipient ON po_notifications(recipient_id);
CREATE INDEX IF NOT EXISTS idx_po_notifications_status ON po_notifications(status);
CREATE INDEX IF NOT EXISTS idx_po_notifications_scheduled ON po_notifications(scheduled_at);

-- =============================================
-- TRIGGERS FOR AUTOMATIC UPDATES
-- =============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at triggers
CREATE TRIGGER update_purchase_orders_updated_at 
    BEFORE UPDATE ON purchase_orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_purchase_order_items_updated_at 
    BEFORE UPDATE ON purchase_order_items
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_approval_workflow_updated_at 
    BEFORE UPDATE ON approval_workflow
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_purchase_order_approvals_updated_at 
    BEFORE UPDATE ON purchase_order_approvals
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to calculate purchase order totals
CREATE OR REPLACE FUNCTION calculate_po_totals()
RETURNS TRIGGER AS $$
DECLARE
    po_subtotal DECIMAL(15,4);
    po_discount DECIMAL(15,4);
BEGIN
    -- Calculate subtotal and discount from items
    SELECT 
        COALESCE(SUM(line_total), 0),
        COALESCE(SUM(discount_amount), 0)
    INTO po_subtotal, po_discount
    FROM purchase_order_items 
    WHERE purchase_order_id = COALESCE(NEW.purchase_order_id, OLD.purchase_order_id);
    
    -- Update purchase order totals
    UPDATE purchase_orders 
    SET 
        subtotal = po_subtotal,
        discount_amount = po_discount,
        total_amount = po_subtotal + tax_amount + shipping_amount,
        updated_at = NOW()
    WHERE id = COALESCE(NEW.purchase_order_id, OLD.purchase_order_id);
    
    RETURN COALESCE(NEW, OLD);
END;
$$ language 'plpgsql';

-- Apply total calculation triggers
CREATE TRIGGER calculate_po_totals_on_item_change
    AFTER INSERT OR UPDATE OR DELETE ON purchase_order_items
    FOR EACH ROW EXECUTE FUNCTION calculate_po_totals();

-- =============================================
-- SEQUENCES
-- =============================================

-- Sequence for purchase order numbers
CREATE SEQUENCE IF NOT EXISTS po_sequence 
    START WITH 1
    INCREMENT BY 1
    MINVALUE 1
    MAXVALUE 999999
    CYCLE;

-- =============================================
-- VIEWS FOR COMMON QUERIES
-- =============================================

-- View for purchase orders with approval status
CREATE OR REPLACE VIEW purchase_orders_with_approval AS
SELECT 
    po.*,
    aw.approver_id as current_approver_id,
    aw.approver_name as current_approver_name,
    aw.level as current_approval_level,
    COUNT(poa.id) as approval_count,
    COUNT(CASE WHEN poa.action = 'approve' THEN 1 END) as approvals_received,
    COUNT(CASE WHEN aw.status = 'pending' THEN 1 END) as pending_approvals
FROM purchase_orders po
LEFT JOIN approval_workflow aw ON po.id = aw.purchase_order_id AND aw.status = 'pending'
LEFT JOIN purchase_order_approvals poa ON po.id = poa.purchase_order_id
GROUP BY po.id, aw.approver_id, aw.approver_name, aw.level;

-- View for approval dashboard
CREATE OR REPLACE VIEW approval_dashboard AS
SELECT 
    po.id as purchase_order_id,
    po.po_number,
    po.vendor_id,
    po.total_amount,
    po.currency,
    po.priority,
    po.order_date,
    po.status,
    po.approval_status,
    aw.approver_id,
    aw.approver_name,
    aw.level as approval_level,
    aw.status as approval_step_status,
    ds.timestamp as signature_timestamp,
    ds.is_valid as signature_valid
FROM purchase_orders po
JOIN approval_workflow aw ON po.id = aw.purchase_order_id
LEFT JOIN purchase_order_approvals poa ON po.id = poa.purchase_order_id AND aw.approver_id = poa.approver_id
LEFT JOIN digital_signatures ds ON poa.digital_signature_id = ds.id
WHERE po.status IN ('pending_approval', 'approved')
ORDER BY po.order_date DESC, aw.level;

-- Comments for documentation
COMMENT ON TABLE purchase_orders IS 'Main purchase order table with dual approval support';
COMMENT ON TABLE purchase_order_approvals IS 'Detailed approval records with digital signatures';
COMMENT ON TABLE digital_signatures IS 'Digital signature records for compliance and audit';
COMMENT ON TABLE approval_workflow IS 'Configurable approval workflow steps';
COMMENT ON TABLE purchase_order_escalations IS 'Escalation tracking for purchase orders';

-- Grant permissions (adjust based on your user roles)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO procurement_service;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO procurement_service;
