"""Initial schema creation

Revision ID: 001_initial_schema
Revises: 
Create Date: 2025-08-03 10:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '001_initial_schema'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create initial schema with all tables."""
    
    # Enable extensions
    op.execute('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"')
    op.execute('CREATE EXTENSION IF NOT EXISTS "pg_trgm"')
    op.execute('CREATE EXTENSION IF NOT EXISTS "btree_gin"')
    op.execute('CREATE EXTENSION IF NOT EXISTS "pg_stat_statements"')
    
    # Create custom types
    vendor_type = postgresql.ENUM('supplier', 'contractor', 'service_provider', 'manufacturer', 
                                  name='vendor_type_enum')
    vendor_status = postgresql.ENUM('active', 'inactive', 'suspended', 'blacklisted', 
                                    name='vendor_status_enum')
    product_type = postgresql.ENUM('physical', 'digital', 'service', name='product_type_enum')
    product_status = postgresql.ENUM('active', 'inactive', 'discontinued', name='product_status_enum')
    
    vendor_type.create(op.get_bind())
    vendor_status.create(op.get_bind())
    product_type.create(op.get_bind())
    product_status.create(op.get_bind())
    
    # Users table
    op.create_table('users',
        sa.Column('id', postgresql.UUID(), server_default=sa.text('uuid_generate_v4()'), nullable=False),
        sa.Column('email', sa.String(255), nullable=False),
        sa.Column('username', sa.String(100), nullable=False),
        sa.Column('password_hash', sa.String(255), nullable=False),
        sa.Column('first_name', sa.String(100), nullable=False),
        sa.Column('last_name', sa.String(100), nullable=False),
        sa.Column('phone', sa.String(20), nullable=True),
        sa.Column('employee_id', sa.String(50), nullable=True),
        sa.Column('department', sa.String(100), nullable=True),
        sa.Column('manager_id', postgresql.UUID(), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('email_verified', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('last_login_at', sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column('password_changed_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('NOW()'), nullable=False),
        sa.Column('profile', postgresql.JSONB(), server_default=sa.text("'{}'"), nullable=False),
        sa.Column('preferences', postgresql.JSONB(), server_default=sa.text("'{}'"), nullable=False),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('NOW()'), nullable=False),
        sa.Column('updated_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('NOW()'), nullable=False),
        sa.Column('created_by', postgresql.UUID(), nullable=True),
        sa.Column('updated_by', postgresql.UUID(), nullable=True),
        sa.ForeignKeyConstraint(['created_by'], ['users.id'], ),
        sa.ForeignKeyConstraint(['manager_id'], ['users.id'], ),
        sa.ForeignKeyConstraint(['updated_by'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('email'),
        sa.UniqueConstraint('employee_id'),
        sa.UniqueConstraint('username')
    )
    
    # Roles table
    op.create_table('roles',
        sa.Column('id', postgresql.UUID(), server_default=sa.text('uuid_generate_v4()'), nullable=False),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('display_name', sa.String(255), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('permissions', postgresql.JSONB(), server_default=sa.text("'[]'"), nullable=False),
        sa.Column('is_system_role', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('NOW()'), nullable=False),
        sa.Column('updated_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('NOW()'), nullable=False),
        sa.Column('created_by', postgresql.UUID(), nullable=True),
        sa.Column('updated_by', postgresql.UUID(), nullable=True),
        sa.ForeignKeyConstraint(['created_by'], ['users.id'], ),
        sa.ForeignKeyConstraint(['updated_by'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name')
    )
    
    # User roles junction table
    op.create_table('user_roles',
        sa.Column('id', postgresql.UUID(), server_default=sa.text('uuid_generate_v4()'), nullable=False),
        sa.Column('user_id', postgresql.UUID(), nullable=False),
        sa.Column('role_id', postgresql.UUID(), nullable=False),
        sa.Column('assigned_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('NOW()'), nullable=False),
        sa.Column('assigned_by', postgresql.UUID(), nullable=True),
        sa.Column('expires_at', sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.ForeignKeyConstraint(['assigned_by'], ['users.id'], ),
        sa.ForeignKeyConstraint(['role_id'], ['roles.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('user_id', 'role_id')
    )
    
    # Vendors table
    op.create_table('vendors',
        sa.Column('id', postgresql.UUID(), server_default=sa.text('uuid_generate_v4()'), nullable=False),
        sa.Column('vendor_code', sa.String(50), nullable=False),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('legal_name', sa.String(255), nullable=True),
        sa.Column('vendor_type', vendor_type, nullable=False),
        sa.Column('category', sa.String(100), nullable=True),
        sa.Column('subcategory', sa.String(100), nullable=True),
        sa.Column('status', vendor_status, server_default=sa.text("'active'"), nullable=False),
        sa.Column('rating', sa.DECIMAL(3, 2), nullable=True),
        sa.Column('primary_contact_name', sa.String(255), nullable=True),
        sa.Column('primary_contact_email', sa.String(255), nullable=True),
        sa.Column('primary_contact_phone', sa.String(20), nullable=True),
        sa.Column('website', sa.String(255), nullable=True),
        sa.Column('addresses', postgresql.JSONB(), server_default=sa.text("'[]'"), nullable=False),
        sa.Column('payment_terms', sa.Integer(), server_default=sa.text('30'), nullable=False),
        sa.Column('credit_limit', sa.DECIMAL(15, 2), nullable=True),
        sa.Column('currency', sa.String(3), server_default=sa.text("'INR'"), nullable=False),
        sa.Column('tax_id', sa.String(50), nullable=True),
        sa.Column('bank_details', postgresql.JSONB(), server_default=sa.text("'{}'"), nullable=False),
        sa.Column('certifications', postgresql.JSONB(), server_default=sa.text("'[]'"), nullable=False),
        sa.Column('compliance_status', postgresql.JSONB(), server_default=sa.text("'{}'"), nullable=False),
        sa.Column('metadata', postgresql.JSONB(), server_default=sa.text("'{}'"), nullable=False),
        sa.Column('created_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('NOW()'), nullable=False),
        sa.Column('updated_at', sa.TIMESTAMP(timezone=True), server_default=sa.text('NOW()'), nullable=False),
        sa.Column('created_by', postgresql.UUID(), nullable=True),
        sa.Column('updated_by', postgresql.UUID(), nullable=True),
        sa.CheckConstraint('rating >= 0 AND rating <= 5'),
        sa.ForeignKeyConstraint(['created_by'], ['users.id'], ),
        sa.ForeignKeyConstraint(['updated_by'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('vendor_code')
    )
    
    # Create all indexes
    _create_indexes()
    
    # Insert default roles
    _insert_default_roles()
    
    # Create triggers
    _create_triggers()


def downgrade() -> None:
    """Drop all tables and extensions."""
    
    # Drop tables in reverse order
    op.drop_table('user_roles')
    op.drop_table('roles')
    op.drop_table('vendors')
    op.drop_table('users')
    
    # Drop custom types
    op.execute('DROP TYPE IF EXISTS vendor_type_enum')
    op.execute('DROP TYPE IF EXISTS vendor_status_enum')
    op.execute('DROP TYPE IF EXISTS product_type_enum')
    op.execute('DROP TYPE IF EXISTS product_status_enum')
    
    # Drop extensions (optional - may want to keep them)
    # op.execute('DROP EXTENSION IF EXISTS "pg_stat_statements"')
    # op.execute('DROP EXTENSION IF EXISTS "btree_gin"')
    # op.execute('DROP EXTENSION IF EXISTS "pg_trgm"')
    # op.execute('DROP EXTENSION IF EXISTS "uuid-ossp"')


def _create_indexes():
    """Create all database indexes."""
    
    # Users indexes
    op.create_index('idx_users_email', 'users', ['email'])
    op.create_index('idx_users_username', 'users', ['username'])
    op.create_index('idx_users_employee_id', 'users', ['employee_id'])
    op.create_index('idx_users_manager_id', 'users', ['manager_id'])
    op.create_index('idx_users_department', 'users', ['department'])
    op.create_index('idx_users_active', 'users', ['is_active'], 
                    postgresql_where=sa.text('is_active = true'))
    op.create_index('idx_users_profile_gin', 'users', ['profile'], 
                    postgresql_using='gin')
    
    # Roles indexes
    op.create_index('idx_roles_name', 'roles', ['name'])
    op.create_index('idx_roles_permissions_gin', 'roles', ['permissions'], 
                    postgresql_using='gin')
    
    # User roles indexes
    op.create_index('idx_user_roles_user_id', 'user_roles', ['user_id'])
    op.create_index('idx_user_roles_role_id', 'user_roles', ['role_id'])
    op.create_index('idx_user_roles_active', 'user_roles', ['is_active'], 
                    postgresql_where=sa.text('is_active = true'))
    
    # Vendors indexes
    op.create_index('idx_vendors_vendor_code', 'vendors', ['vendor_code'])
    op.create_index('idx_vendors_name', 'vendors', ['name'])
    op.create_index('idx_vendors_status', 'vendors', ['status'], 
                    postgresql_where=sa.text("status = 'active'"))
    op.create_index('idx_vendors_vendor_type', 'vendors', ['vendor_type'])
    op.create_index('idx_vendors_category', 'vendors', ['category'])
    op.create_index('idx_vendors_name_trgm', 'vendors', ['name'], 
                    postgresql_using='gin', postgresql_ops={'name': 'gin_trgm_ops'})
    op.create_index('idx_vendors_addresses_gin', 'vendors', ['addresses'], 
                    postgresql_using='gin')


def _insert_default_roles():
    """Insert default system roles."""
    
    roles_table = sa.table('roles',
        sa.column('name', sa.String),
        sa.column('display_name', sa.String),
        sa.column('description', sa.String),
        sa.column('permissions', postgresql.JSONB)
    )
    
    op.bulk_insert(roles_table, [
        {
            'name': 'admin',
            'display_name': 'System Administrator',
            'description': 'Full system access',
            'permissions': '["*:*"]'
        },
        {
            'name': 'procurement_manager',
            'display_name': 'Procurement Manager',
            'description': 'Manage procurement operations',
            'permissions': '["procurement:*", "vendors:*", "purchase_orders:*"]'
        },
        {
            'name': 'finance_manager',
            'display_name': 'Finance Manager',
            'description': 'Manage financial operations',
            'permissions': '["finance:*", "invoices:*", "payments:*"]'
        },
        {
            'name': 'sales_rep',
            'display_name': 'Sales Representative',
            'description': 'Sales operations',
            'permissions': '["customers:read", "customers:create", "orders:create"]'
        },
        {
            'name': 'viewer',
            'display_name': 'View Only',
            'description': 'Read-only access',
            'permissions': '["*:read"]'
        }
    ])


def _create_triggers():
    """Create database triggers."""
    
    # Function to update updated_at timestamp
    op.execute("""
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.updated_at = NOW();
            RETURN NEW;
        END;
        $$ language 'plpgsql';
    """)
    
    # Apply updated_at trigger to relevant tables
    tables_with_updated_at = ['users', 'roles', 'vendors']
    
    for table_name in tables_with_updated_at:
        op.execute(f"""
            CREATE TRIGGER update_{table_name}_updated_at 
            BEFORE UPDATE ON {table_name} 
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        """)
