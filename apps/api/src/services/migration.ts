import fs from 'fs';
import path from 'path';
import { DatabaseService } from './database';

export class DatabaseMigrationService {
    private db: DatabaseService;

    constructor() {
        this.db = DatabaseService.getInstance();
    }

    /**
     * Apply all pending migrations
     */
    async migrate(): Promise<void> {
        try {
            console.log('🚀 Starting database migration...');

            // Ensure migrations table exists
            await this.createMigrationsTable();

            // Get applied migrations
            const appliedMigrations = await this.getAppliedMigrations();
            console.log(`📋 Applied migrations: ${appliedMigrations.length}`);

            // Get migration files
            const migrationFiles = await this.getMigrationFiles();
            console.log(`📁 Found migration files: ${migrationFiles.length}`);

            // Apply pending migrations
            for (const file of migrationFiles) {
                const migrationName = path.basename(file, '.sql');
                
                if (!appliedMigrations.includes(migrationName)) {
                    console.log(`⚡ Applying migration: ${migrationName}`);
                    await this.applyMigration(file, migrationName);
                    console.log(`✅ Migration applied: ${migrationName}`);
                } else {
                    console.log(`⏭️  Skipping already applied migration: ${migrationName}`);
                }
            }

            console.log('🎉 Database migration completed successfully!');
        } catch (error) {
            console.error('❌ Database migration failed:', error);
            throw error;
        }
    }

    /**
     * Initialize the database with default data
     */
    async initializeDefaultData(): Promise<void> {
        try {
            console.log('🔧 Initializing default data...');

            // Check if default admin user exists
            const adminExists = await this.checkAdminUserExists();
            
            if (!adminExists) {
                await this.createDefaultAdminUser();
                console.log('👤 Default admin user created');
            } else {
                console.log('👤 Admin user already exists');
            }

            // Initialize RBAC permissions
            await this.initializeRBACPermissions();
            console.log('🔐 RBAC permissions initialized');

            console.log('✅ Default data initialization completed!');
        } catch (error) {
            console.error('❌ Default data initialization failed:', error);
            throw error;
        }
    }

    /**
     * Reset database (drop all tables and recreate)
     */
    async resetDatabase(): Promise<void> {
        try {
            console.log('⚠️  Resetting database...');

            // Drop all tables
            await this.dropAllTables();
            console.log('🗑️  All tables dropped');

            // Recreate schema
            await this.migrate();
            console.log('🏗️  Schema recreated');

            // Initialize default data
            await this.initializeDefaultData();
            console.log('📊 Default data initialized');

            console.log('✅ Database reset completed!');
        } catch (error) {
            console.error('❌ Database reset failed:', error);
            throw error;
        }
    }

    /**
     * Create migrations tracking table
     */
    private async createMigrationsTable(): Promise<void> {
        const sql = `
            CREATE TABLE IF NOT EXISTS schema_migrations (
                id SERIAL PRIMARY KEY,
                migration_name VARCHAR(255) UNIQUE NOT NULL,
                applied_at TIMESTAMP DEFAULT NOW()
            )
        `;
        
        await this.db.query(sql);
    }

    /**
     * Get list of applied migrations
     */
    private async getAppliedMigrations(): Promise<string[]> {
        const sql = 'SELECT migration_name FROM schema_migrations ORDER BY applied_at';
        const result = await this.db.query(sql);
        return result.rows.map(row => row.migration_name);
    }

    /**
     * Get migration files from filesystem
     */
    private async getMigrationFiles(): Promise<string[]> {
        const migrationsDir = path.join(__dirname, 'migrations');
        
        if (!fs.existsSync(migrationsDir)) {
            console.log('📁 Creating migrations directory...');
            fs.mkdirSync(migrationsDir, { recursive: true });
            return [];
        }

        const files = fs.readdirSync(migrationsDir)
            .filter(file => file.endsWith('.sql'))
            .sort()
            .map(file => path.join(migrationsDir, file));

        return files;
    }

    /**
     * Apply a single migration file
     */
    private async applyMigration(filePath: string, migrationName: string): Promise<void> {
        const sql = fs.readFileSync(filePath, 'utf-8');
        
        // Execute migration in a transaction
        await this.db.transaction(async (client) => {
            // Apply the migration SQL
            await client.query(sql);
            
            // Record the migration
            await client.query(
                'INSERT INTO schema_migrations (migration_name) VALUES ($1)',
                [migrationName]
            );
        });
    }

    /**
     * Check if admin user exists
     */
    private async checkAdminUserExists(): Promise<boolean> {
        try {
            const sql = `
                SELECT COUNT(*) as count 
                FROM users u
                JOIN user_roles ur ON u.id = ur.user_id
                JOIN roles r ON ur.role_id = r.id
                WHERE r.name = 'super_admin'
            `;
            
            const result = await this.db.query(sql);
            return parseInt(result.rows[0].count) > 0;
        } catch (error) {
            // If tables don't exist yet, return false
            return false;
        }
    }

    /**
     * Create default admin user
     */
    private async createDefaultAdminUser(): Promise<void> {
        const bcrypt = require('bcryptjs');
        
        // Default admin credentials
        const adminData = {
            username: 'admin',
            email: 'admin@apent.com',
            password: 'Admin@123',
            firstName: 'System',
            lastName: 'Administrator'
        };

        const passwordHash = await bcrypt.hash(adminData.password, 10);

        await this.db.transaction(async (client) => {
            // Create admin user
            const userResult = await client.query(`
                INSERT INTO users (
                    username, email, password_hash, first_name, last_name,
                    is_active, is_verified, employee_id, department, position
                ) VALUES ($1, $2, $3, $4, $5, true, true, 'EMP001', 'IT', 'System Administrator')
                RETURNING id
            `, [adminData.username, adminData.email, passwordHash, adminData.firstName, adminData.lastName]);

            const userId = userResult.rows[0].id;

            // Get super_admin role
            const roleResult = await client.query('SELECT id FROM roles WHERE name = $1', ['super_admin']);
            const roleId = roleResult.rows[0].id;

            // Assign super_admin role to user
            await client.query(`
                INSERT INTO user_roles (user_id, role_id, assigned_by, is_active)
                VALUES ($1, $2, $1, true)
            `, [userId, roleId]);
        });

        console.log(`👤 Default admin created - Username: ${adminData.username}, Password: ${adminData.password}`);
        console.log('⚠️  Please change the default password after first login!');
    }

    /**
     * Initialize RBAC permissions for default roles
     */
    private async initializeRBACPermissions(): Promise<void> {
        // This is handled by the migration SQL, but we can add additional logic here if needed
        console.log('🔐 RBAC permissions are managed by the migration SQL');
    }

    /**
     * Drop all tables for database reset
     */
    private async dropAllTables(): Promise<void> {
        const sql = `
            DO $$ DECLARE
                r RECORD;
            BEGIN
                -- Drop all user tables
                FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
                    EXECUTE 'DROP TABLE IF EXISTS ' || quote_ident(r.tablename) || ' CASCADE';
                END LOOP;
                
                -- Drop all sequences
                FOR r IN (SELECT sequencename FROM pg_sequences WHERE schemaname = 'public') LOOP
                    EXECUTE 'DROP SEQUENCE IF EXISTS ' || quote_ident(r.sequencename) || ' CASCADE';
                END LOOP;
                
                -- Drop all functions
                FOR r IN (SELECT proname FROM pg_proc JOIN pg_namespace ON pg_proc.pronamespace = pg_namespace.oid WHERE nspname = 'public') LOOP
                    EXECUTE 'DROP FUNCTION IF EXISTS ' || quote_ident(r.proname) || ' CASCADE';
                END LOOP;
            END $$;
        `;
        
        await this.db.query(sql);
    }

    /**
     * Get database status and statistics
     */
    async getDatabaseStatus(): Promise<any> {
        try {
            const status = {
                connected: false,
                tablesCount: 0,
                usersCount: 0,
                rolesCount: 0,
                migrationsCount: 0,
                lastMigration: null,
                version: null
            };

            // Check connection
            await this.db.query('SELECT 1');
            status.connected = true;

            // Get PostgreSQL version
            const versionResult = await this.db.query('SELECT version()');
            status.version = versionResult.rows[0].version;

            // Count tables
            const tablesResult = await this.db.query(
                "SELECT COUNT(*) as count FROM information_schema.tables WHERE table_schema = 'public'"
            );
            status.tablesCount = parseInt(tablesResult.rows[0].count);

            // Count users (if table exists)
            try {
                const usersResult = await this.db.query('SELECT COUNT(*) as count FROM users');
                status.usersCount = parseInt(usersResult.rows[0].count);
            } catch (error) {
                status.usersCount = 0;
            }

            // Count roles (if table exists)
            try {
                const rolesResult = await this.db.query('SELECT COUNT(*) as count FROM roles');
                status.rolesCount = parseInt(rolesResult.rows[0].count);
            } catch (error) {
                status.rolesCount = 0;
            }

            // Count migrations (if table exists)
            try {
                const migrationsResult = await this.db.query('SELECT COUNT(*) as count FROM schema_migrations');
                status.migrationsCount = parseInt(migrationsResult.rows[0].count);

                // Get last migration
                const lastMigrationResult = await this.db.query(
                    'SELECT migration_name, applied_at FROM schema_migrations ORDER BY applied_at DESC LIMIT 1'
                );
                if (lastMigrationResult.rows.length > 0) {
                    status.lastMigration = lastMigrationResult.rows[0];
                }
            } catch (error) {
                status.migrationsCount = 0;
            }

            return status;
        } catch (error) {
            return {
                connected: false,
                error: error.message
            };
        }
    }
}

// Export singleton instance
export const migrationService = new DatabaseMigrationService();
