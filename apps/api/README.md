# APEnt API Server

Enterprise-grade backend API server with authentication, RBAC, and comprehensive business module support.

## 🚀 Features

### Core Features
- **Authentication & Authorization**: JWT-based authentication with comprehensive RBAC
- **Enterprise Security**: Rate limiting, CORS, helmet security headers
- **Database Management**: PostgreSQL with migrations and transaction support
- **Comprehensive Logging**: Request logging, audit trails, and error tracking
- **Health Monitoring**: Health checks with database and system status

### Business Modules
- **Customer Relationship Management (CRM)**: Customer management with contacts
- **Procurement Management**: Purchase requisitions, orders, and vendor management
- **Inventory Management**: Product catalog and inventory transactions
- **Financial Management**: Invoicing, payments, and chart of accounts
- **Incentive Management**: Flexible incentive schemes and calculations
- **Referral Management**: Referral agreements and tracking
- **Communication System**: Template-based email/SMS notifications
- **Audit & Compliance**: Comprehensive audit logging and reporting

## 🛠️ Technology Stack

- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js with comprehensive middleware
- **Database**: PostgreSQL with UUID primary keys
- **Authentication**: JWT tokens with bcrypt password hashing
- **Security**: Helmet, CORS, rate limiting, input validation
- **Logging**: Morgan for HTTP logging, Winston for application logging
- **Migration**: Custom migration system with transaction support

## 📋 Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v14 or higher)
- Redis (optional, for session management)

## 🚀 Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup

```bash
# Copy environment template
cp .env.example .env

# Edit the .env file with your configuration
nano .env
```

### 3. Database Setup

Ensure PostgreSQL is running and create a database:

```sql
CREATE DATABASE apent_dev;
CREATE USER apent_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE apent_dev TO apent_user;
```

### 4. Start the Server

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm run build
npm start
```

The server will:
1. Connect to the database
2. Run all pending migrations
3. Initialize default data (admin user and RBAC roles)
4. Start listening on the configured port

## 🗃️ Database Schema

The API automatically creates a comprehensive enterprise database schema including:

### Authentication & Authorization
- `users` - User accounts with comprehensive profile information
- `roles` - Hierarchical role system
- `permissions` - Fine-grained permission system
- `user_roles` - User-role assignments
- `role_permissions` - Role-permission assignments
- `audit_logs` - Complete audit trail

### Business Modules
- **CRM**: `customers`, `customer_contacts`
- **Procurement**: `vendors`, `purchase_requisitions`, `pr_items`, `purchase_orders`, `po_items`
- **Inventory**: `products`, `inventory_transactions`
- **Finance**: `chart_of_accounts`, `invoices`, `invoice_items`, `payments`
- **Incentives**: `incentive_schemes`, `incentive_calculations`
- **Referrals**: `referral_agreements`, `referrals`
- **Communications**: `communication_templates`, `communication_logs`
- **System**: `notifications`, `system_settings`, `file_uploads`

## 👤 Default Admin User

After the first startup, a default admin user is created:

- **Username**: `admin`
- **Password**: `Admin@123`
- **Email**: `admin@apent.com`
- **Role**: `super_admin`

**⚠️ Important**: Change the default password after first login!

## 🔒 RBAC System

The system includes a comprehensive Role-Based Access Control (RBAC) implementation:

### Default Roles
- **super_admin**: Full system access
- **admin**: Administrative access (most permissions)
- **manager**: Management level access
- **employee**: Regular employee access
- **user**: Basic user access
- **auditor**: Read-only access for auditing

### Permission Categories
- User Management (`USER_*`)
- Role Management (`ROLE_*`)
- Customer Management (`CUSTOMER_*`)
- Vendor Management (`VENDOR_*`)
- Procurement (`PROCUREMENT_*`)
- Finance (`FINANCE_*`)
- Incentives (`INCENTIVE_*`)
- Referrals (`REFERRAL_*`)
- System (`SYSTEM_*`)

## 🌐 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - User logout
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update user profile
- `PUT /api/auth/password` - Change password

### Health Monitoring
- `GET /health` - Basic health check
- `GET /api/health` - Detailed system health with database status

### System Information
- `GET /api` - API information and available endpoints

## 🔧 Configuration

### Environment Variables

Key environment variables (see `.env.example` for complete list):

```bash
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=apent_dev
DB_USER=postgres
DB_PASSWORD=password

# JWT Authentication
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRES_IN=24h
JWT_REFRESH_EXPIRES_IN=7d

# Server
NODE_ENV=development
PORT=3001
CORS_ORIGIN=http://localhost:3000
```

### Security Configuration

The API includes enterprise-grade security:

- **Rate Limiting**: Configurable per endpoint type
- **CORS**: Configurable origin whitelist
- **JWT**: Secure token-based authentication
- **Password Hashing**: bcrypt with configurable rounds
- **Input Validation**: Comprehensive input sanitization
- **Security Headers**: Helmet.js protection
- **Audit Logging**: Complete activity tracking

## 🏗️ Database Migrations

The system uses a custom migration system:

### Migration Files
Migrations are stored in `src/database/migrations/` as SQL files:
- `001_initial_schema.sql` - Complete initial schema

### Migration Commands
Migrations run automatically on server startup, or manually:

```typescript
import { migrationService } from './services/migration';

// Run all pending migrations
await migrationService.migrate();

// Initialize default data
await migrationService.initializeDefaultData();

// Get database status
const status = await migrationService.getDatabaseStatus();

// Reset database (development only)
await migrationService.resetDatabase();
```

## 📊 Monitoring

### Health Checks
- **Basic**: `GET /health` - Server status
- **Detailed**: `GET /api/health` - Database, memory, and system status

### Logging
- **HTTP Requests**: Morgan logging with configurable formats
- **Application Logs**: Structured logging with levels
- **Audit Trail**: Complete user activity tracking
- **Error Tracking**: Comprehensive error logging

## 🔐 Security Best Practices

### Implemented Security Measures
- JWT token rotation with refresh tokens
- Password complexity requirements
- Account lockout after failed attempts
- Rate limiting on all endpoints
- CORS configuration
- Security headers (CSP, HSTS, etc.)
- Input validation and sanitization
- SQL injection prevention
- Audit logging for all operations

### Recommendations
- Use strong JWT secrets in production
- Enable SSL/TLS in production
- Regular security audits
- Monitor audit logs
- Keep dependencies updated
- Use environment-specific configurations

## 🚀 Deployment

### Development
```bash
npm run dev
```

### Production
```bash
npm run build
npm start
```

### Docker Deployment
```bash
# Build image
docker build -t apent-api .

# Run container
docker run -d -p 3001:3001 --env-file .env apent-api
```

### Environment Configuration
- **Development**: Auto-reload, detailed error messages
- **Production**: Optimized builds, error message sanitization
- **Testing**: In-memory database options

## 📝 API Documentation

API documentation is available at:
- **Development**: `http://localhost:3001/api`
- **Swagger**: `http://localhost:3001/api/docs` (if enabled)

## 🤝 Contributing

1. Follow TypeScript best practices
2. Maintain comprehensive error handling
3. Add appropriate logging
4. Update tests for new features
5. Document API changes

## 📄 License

This project is proprietary software. All rights reserved.

---

## 🆘 Troubleshooting

### Common Issues

**Database Connection Failed**
```bash
# Check PostgreSQL is running
systemctl status postgresql

# Verify database exists
psql -U postgres -c "\\l"

# Check connection parameters in .env
```

**Migration Failed**
```bash
# Check database permissions
# Verify SQL syntax in migration files
# Check logs for specific error messages
```

**Authentication Issues**
```bash
# Verify JWT_SECRET is set
# Check token expiration settings
# Ensure bcrypt is working correctly
```

**Port Already in Use**
```bash
# Change PORT in .env file
# Check if another process is using the port
lsof -i :3001
```

For additional support, check the logs and health endpoints for detailed status information.
