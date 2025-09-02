-- =====================================================
-- Currency Standardization Migration
-- Ensures all currency fields use Indian Rupee (INR)
-- =====================================================

-- Start transaction
BEGIN;

-- Update any existing USD/EUR/other currency references to INR
UPDATE vendors 
SET currency = 'INR' 
WHERE currency != 'INR' OR currency IS NULL;

UPDATE products 
SET currency = 'INR' 
WHERE currency != 'INR' OR currency IS NULL;

UPDATE purchase_orders 
SET currency = 'INR' 
WHERE currency != 'INR' OR currency IS NULL;

UPDATE invoices 
SET currency = 'INR' 
WHERE currency != 'INR' OR currency IS NULL;

UPDATE payments 
SET currency = 'INR' 
WHERE currency != 'INR' OR currency IS NULL;

UPDATE financial_transactions 
SET currency = 'INR' 
WHERE currency != 'INR' OR currency IS NULL;

UPDATE incentive_payouts 
SET currency = 'INR' 
WHERE currency != 'INR' OR currency IS NULL;

UPDATE budget_allocations 
SET currency = 'INR' 
WHERE currency != 'INR' OR currency IS NULL;

-- Add check constraints to ensure only INR is allowed (future-proofing)
ALTER TABLE vendors 
ADD CONSTRAINT check_vendor_currency CHECK (currency = 'INR');

ALTER TABLE products 
ADD CONSTRAINT check_product_currency CHECK (currency = 'INR');

ALTER TABLE purchase_orders 
ADD CONSTRAINT check_po_currency CHECK (currency = 'INR');

ALTER TABLE invoices 
ADD CONSTRAINT check_invoice_currency CHECK (currency = 'INR');

ALTER TABLE payments 
ADD CONSTRAINT check_payment_currency CHECK (currency = 'INR');

ALTER TABLE financial_transactions 
ADD CONSTRAINT check_financial_transaction_currency CHECK (currency = 'INR');

ALTER TABLE incentive_payouts 
ADD CONSTRAINT check_incentive_currency CHECK (currency = 'INR');

ALTER TABLE budget_allocations 
ADD CONSTRAINT check_budget_currency CHECK (currency = 'INR');

-- Update any amount formatting in stored procedures or views
-- (This would be specific to your stored procedures)

-- Create a function to format Indian Rupee amounts
CREATE OR REPLACE FUNCTION format_inr_amount(amount DECIMAL)
RETURNS TEXT AS $$
BEGIN
  -- Format amount in Indian numbering system
  IF amount >= 10000000 THEN
    RETURN '₹' || ROUND(amount / 10000000, 2)::TEXT || ' Cr';
  ELSIF amount >= 100000 THEN
    RETURN '₹' || ROUND(amount / 100000, 2)::TEXT || ' L';
  ELSIF amount >= 1000 THEN
    RETURN '₹' || ROUND(amount / 1000, 2)::TEXT || ' K';
  ELSE
    RETURN '₹' || amount::TEXT;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Create a function to validate INR amounts (max 2 decimal places, positive values)
CREATE OR REPLACE FUNCTION validate_inr_amount(amount DECIMAL)
RETURNS BOOLEAN AS $$
BEGIN
  -- Check if amount is positive and has max 2 decimal places
  RETURN (
    amount >= 0 AND 
    SCALE(amount) <= 2 AND 
    amount <= 2000000000 -- 200 crore limit
  );
END;
$$ LANGUAGE plpgsql;

-- Add triggers to validate amounts on all currency tables
CREATE OR REPLACE FUNCTION check_amount_validity() RETURNS TRIGGER AS $$
BEGIN
  -- Check various amount fields based on table
  IF TG_TABLE_NAME = 'purchase_orders' THEN
    IF NOT validate_inr_amount(NEW.total_amount) THEN
      RAISE EXCEPTION 'Invalid INR amount: %', NEW.total_amount;
    END IF;
  ELSIF TG_TABLE_NAME = 'invoices' THEN
    IF NOT validate_inr_amount(NEW.total_amount) THEN
      RAISE EXCEPTION 'Invalid INR amount: %', NEW.total_amount;
    END IF;
  ELSIF TG_TABLE_NAME = 'payments' THEN
    IF NOT validate_inr_amount(NEW.amount) THEN
      RAISE EXCEPTION 'Invalid INR amount: %', NEW.amount;
    END IF;
  ELSIF TG_TABLE_NAME = 'incentive_payouts' THEN
    IF NOT validate_inr_amount(NEW.gross_amount) THEN
      RAISE EXCEPTION 'Invalid INR amount: %', NEW.gross_amount;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for amount validation
CREATE TRIGGER validate_po_amounts 
  BEFORE INSERT OR UPDATE ON purchase_orders
  FOR EACH ROW EXECUTE FUNCTION check_amount_validity();

CREATE TRIGGER validate_invoice_amounts 
  BEFORE INSERT OR UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION check_amount_validity();

CREATE TRIGGER validate_payment_amounts 
  BEFORE INSERT OR UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION check_amount_validity();

CREATE TRIGGER validate_incentive_amounts 
  BEFORE INSERT OR UPDATE ON incentive_payouts
  FOR EACH ROW EXECUTE FUNCTION check_amount_validity();

-- Update system configuration for Indian business context
INSERT INTO system_config (key, value, description) VALUES 
('default_currency', 'INR', 'Default system currency')
ON CONFLICT (key) DO UPDATE SET 
  value = 'INR',
  description = 'Default system currency',
  updated_at = NOW();

INSERT INTO system_config (key, value, description) VALUES 
('currency_symbol', '₹', 'Currency symbol for display')
ON CONFLICT (key) DO UPDATE SET 
  value = '₹',
  description = 'Currency symbol for display',
  updated_at = NOW();

INSERT INTO system_config (key, value, description) VALUES 
('number_locale', 'en-IN', 'Locale for number formatting')
ON CONFLICT (key) DO UPDATE SET 
  value = 'en-IN',
  description = 'Locale for number formatting',
  updated_at = NOW();

INSERT INTO system_config (key, value, description) VALUES 
('business_timezone', 'Asia/Kolkata', 'Default business timezone')
ON CONFLICT (key) DO UPDATE SET 
  value = 'Asia/Kolkata',
  description = 'Default business timezone',
  updated_at = NOW();

INSERT INTO system_config (key, value, description) VALUES 
('tax_system', 'GST', 'Tax system in use')
ON CONFLICT (key) DO UPDATE SET 
  value = 'GST',
  description = 'Tax system in use',
  updated_at = NOW();

INSERT INTO system_config (key, value, description) VALUES 
('compliance_region', 'INDIA', 'Compliance and regulatory region')
ON CONFLICT (key) DO UPDATE SET 
  value = 'INDIA',
  description = 'Compliance and regulatory region',
  updated_at = NOW();

-- Create materialized view for currency-formatted reports
CREATE MATERIALIZED VIEW financial_summary_formatted AS
SELECT 
  'Purchase Orders' as transaction_type,
  COUNT(*) as transaction_count,
  format_inr_amount(SUM(total_amount)) as total_amount_formatted,
  SUM(total_amount) as total_amount_raw
FROM purchase_orders 
WHERE status != 'cancelled'

UNION ALL

SELECT 
  'Invoices' as transaction_type,
  COUNT(*) as transaction_count,
  format_inr_amount(SUM(total_amount)) as total_amount_formatted,
  SUM(total_amount) as total_amount_raw
FROM invoices 
WHERE status != 'cancelled'

UNION ALL

SELECT 
  'Payments' as transaction_type,
  COUNT(*) as transaction_count,
  format_inr_amount(SUM(amount)) as total_amount_formatted,
  SUM(amount) as total_amount_raw
FROM payments 
WHERE status = 'completed'

UNION ALL

SELECT 
  'Incentive Payouts' as transaction_type,
  COUNT(*) as transaction_count,
  format_inr_amount(SUM(net_amount)) as total_amount_formatted,
  SUM(net_amount) as total_amount_raw
FROM incentive_payouts 
WHERE status = 'paid';

-- Create index for better performance
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_financial_summary_type 
ON purchase_orders (status, total_amount);

-- Log migration
INSERT INTO migration_log (migration_name, status, executed_at) VALUES 
('currency_standardization_to_inr', 'completed', NOW());

-- Commit transaction
COMMIT;

-- Refresh materialized view
REFRESH MATERIALIZED VIEW financial_summary_formatted;
