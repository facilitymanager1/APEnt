-- =====================================================
-- V2__Create_vendor_and_product_tables.sql
-- Flyway Migration: Vendor and product management
-- =====================================================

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

-- Indexes for vendors
CREATE INDEX idx_vendors_vendor_code ON vendors(vendor_code);
CREATE INDEX idx_vendors_name ON vendors(name);
CREATE INDEX idx_vendors_status ON vendors(status) WHERE status = 'active';
CREATE INDEX idx_vendors_vendor_type ON vendors(vendor_type);
CREATE INDEX idx_vendors_category ON vendors(category);
CREATE INDEX idx_vendors_name_trgm ON vendors USING gin(name gin_trgm_ops);
CREATE INDEX idx_vendors_addresses_gin ON vendors USING gin(addresses);

-- Indexes for product categories
CREATE INDEX idx_product_categories_parent_id ON product_categories(parent_id);
CREATE INDEX idx_product_categories_path ON product_categories(path);
CREATE INDEX idx_product_categories_level ON product_categories(level);

-- Indexes for products
CREATE INDEX idx_products_sku ON products(sku);
CREATE INDEX idx_products_name ON products(name);
CREATE INDEX idx_products_category_id ON products(category_id);
CREATE INDEX idx_products_status ON products(status) WHERE status = 'active';
CREATE INDEX idx_products_primary_vendor_id ON products(primary_vendor_id);
CREATE INDEX idx_products_name_trgm ON products USING gin(name gin_trgm_ops);
CREATE INDEX idx_products_specifications_gin ON products USING gin(specifications);
CREATE INDEX idx_products_tags_gin ON products USING gin(tags);

-- Comments
COMMENT ON TABLE vendors IS 'V2: Vendor master data with flexible address storage';
COMMENT ON TABLE product_categories IS 'V2: Hierarchical product categorization';
COMMENT ON TABLE products IS 'V2: Product catalog with specifications in JSONB';
