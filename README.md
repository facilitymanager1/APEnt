# APEnt - Enterprise Platform

A comprehensive full-stack enterprise platform with TypeScript/Node.js backend, GraphQL API layer, and multi-platform client applications for procurement, finance, CRM, incentive, and audit systems.

## 🏗️ Platform Architecture

```
APEnt Enterprise Platform/
├── 🖥️  Backend Services
│   ├── apps/
│   │   ├── api/                # Express.js API Gateway + REST APIs
│   │   └── services/           # Domain Microservices
│   │       ├── procurement/    # Procurement management
│   │       ├── finance/        # Financial operations
│   │       ├── crm/           # Customer relationship management
│   │       ├── incentive/     # Employee incentives & rewards
│   │       └── audit/         # Compliance & audit trails
│   └── packages/               # Shared backend libraries
│       ├── shared/            # Common types & utilities
│       ├── auth/              # Authentication & RBAC
│       └── common/            # HTTP clients & configurations
├── 🗄️  Data Layer
│   ├── hasura/                # GraphQL Engine & API Layer
│   ├── postgresql/            # Primary database
│   └── redis/                 # Caching & session management
├── 🌐 Web Applications
│   ├── web/
│   │   ├── admin-dashboard/   # Next.js admin portal
│   │   ├── employee-portal/   # Next.js employee interface
│   │   └── public-site/       # Marketing & public pages
├── 📱 Mobile Applications
│   ├── mobile/
│   │   ├── employee-app/      # Flutter employee mobile app
│   │   └── manager-app/       # Flutter management mobile app
├── 🔧 DevOps & Infrastructure
│   ├── infra/                 # Infrastructure as Code
│   ├── docker/                # Container configurations
│   └── k8s/                   # Kubernetes manifests
├── ⚡ Background Processing
│   └── jobs/                  # Cron jobs & queue workers
└── 📚 Documentation
    └── docs/                  # API docs, architecture guides
```

## 🚀 Technology Stack

### Backend Services
- **Runtime**: Node.js 18+ with TypeScript
- **API Framework**: Express.js with custom middleware
- **Authentication**: JWT with refresh tokens
- **Authorization**: Role-based access control (RBAC)
- **Validation**: Joi schema validation
- **Logging**: Winston structured logging

### Data & API Layer
- **Primary Database**: PostgreSQL 15+ with JSONB support
- **Caching**: Redis 7+ for sessions & application cache
- **GraphQL Engine**: Hasura Cloud for real-time GraphQL APIs
- **Search**: PostgreSQL full-text search (future: Elasticsearch)
- **File Storage**: AWS S3 compatible storage

### Frontend Applications
- **Web Framework**: Next.js 14+ with App Router
- **Mobile Framework**: Flutter 3.16+ for cross-platform apps
- **UI Library**: Tailwind CSS + shadcn/ui components
- **State Management**: Zustand (web) + Riverpod (mobile)
- **Real-time**: GraphQL subscriptions via Hasura

### DevOps & Infrastructure
- **Containerization**: Docker + Docker Compose
- **Orchestration**: Kubernetes (production)
- **CI/CD**: GitHub Actions
- **Monitoring**: Prometheus + Grafana
- **Security**: HashiCorp Vault for secrets management

## � User Roles & Permissions

### Role Hierarchy
```
Super Admin (Platform Owner)
├── System Admin (IT Management)
├── Business Admin (Department Heads)
├── Manager (Team Leaders)
├── Senior Employee (Experienced Staff)
├── Employee (Regular Staff)
└── Viewer (Read-only Access)
```

### Detailed Role Definitions

#### 🔴 Super Admin
- **Access Level**: Full platform control
- **Permissions**: All system permissions + user management
- **Responsibilities**: Platform configuration, security policies, role assignments
- **Typical Users**: CTO, Platform Owner, Senior DevOps

#### 🟠 System Admin
- **Access Level**: Technical system management
- **Permissions**: Server management, database administration, monitoring
- **Responsibilities**: Infrastructure, security, technical support
- **Typical Users**: IT Administrators, DevOps Engineers

#### 🟡 Business Admin
- **Access Level**: Department-wide management
- **Permissions**: Department data management, reporting, user onboarding
- **Responsibilities**: Business process management, department analytics
- **Typical Users**: Department Heads, Business Managers

#### 🟢 Manager
- **Access Level**: Team and project management
- **Permissions**: Team member management, project oversight, approvals
- **Responsibilities**: Team performance, project delivery, resource allocation
- **Typical Users**: Project Managers, Team Leads, Supervisors

#### 🔵 Senior Employee
- **Access Level**: Advanced feature access
- **Permissions**: Advanced reporting, process configuration, mentoring tools
- **Responsibilities**: Process improvement, knowledge sharing, training
- **Typical Users**: Senior Analysts, Lead Specialists, Subject Matter Experts

#### 🟣 Employee
- **Access Level**: Standard operational access
- **Permissions**: Daily work features, basic reporting, collaboration tools
- **Responsibilities**: Task execution, data entry, team collaboration
- **Typical Users**: Regular staff members, analysts, specialists

#### ⚪ Viewer
- **Access Level**: Read-only access
- **Permissions**: View dashboards, reports, and public information
- **Responsibilities**: Information consumption, basic reporting
- **Typical Users**: Auditors, external consultants, temporary staff

### Permission Matrix

| Feature Area | Super Admin | System Admin | Business Admin | Manager | Senior Employee | Employee | Viewer |
|--------------|-------------|--------------|----------------|---------|-----------------|----------|--------|
| **User Management** | ✅ All | ✅ Technical | ✅ Department | ✅ Team | ❌ | ❌ | ❌ |
| **System Configuration** | ✅ | ✅ | ⚠️ Limited | ❌ | ❌ | ❌ | ❌ |
| **Financial Data** | ✅ | ✅ | ✅ | ⚠️ Team Budget | ⚠️ View Own | ⚠️ View Own | 👁️ View |
| **Procurement** | ✅ | ✅ | ✅ | ✅ Approve | ✅ Request | ✅ Request | 👁️ View |
| **CRM** | ✅ | ✅ | ✅ | ✅ Manage | ✅ Advanced | ✅ Basic | 👁️ View |
| **Incentives** | ✅ | ✅ | ✅ Configure | ✅ Approve | ⚠️ View Team | ⚠️ View Own | 👁️ View |
| **Audit Logs** | ✅ | ✅ | ✅ Department | ✅ Team | ⚠️ Limited | ❌ | 👁️ View Public |
| **Reports & Analytics** | ✅ All | ✅ Technical | ✅ Business | ✅ Team | ✅ Advanced | ✅ Basic | 👁️ View |

**Legend**: ✅ Full Access | ⚠️ Limited Access | ❌ No Access | 👁️ Read Only

## 🛠️ Development Setup

### Prerequisites

Ensure you have the following installed:

```bash
# Required versions
Node.js >= 18.0.0
npm >= 9.0.0
PostgreSQL >= 15.0
Redis >= 7.0
Flutter >= 3.16.0
Docker >= 24.0.0 (optional)
```

### Quick Start

#### 1. Clone & Setup Backend
```bash
# Clone the repository
git clone <repository-url>
cd APEnt

# Install dependencies
npm install

# Setup environment
cp .env.example .env
# Edit .env with your configurations

# Build all packages
npm run build
```

#### 2. Database Setup
```bash
# Start PostgreSQL and Redis (using Docker)
docker-compose up -d postgres redis

# Run database migrations
npm run db:migrate

# Seed initial data
npm run db:seed
```

#### 3. Start Backend Services
```bash
# Start API Gateway
npm run api:dev

# Start all microservices
npm run services:dev

# Or start individual services
npm run dev -w apps/services/procurement
npm run dev -w apps/services/finance
```

#### 4. Setup Hasura GraphQL Engine
```bash
# Start Hasura
cd hasura
hasura console

# Apply metadata and migrations
hasura metadata apply
hasura migrate apply
```

#### 5. Setup Frontend Applications
```bash
# Setup Next.js admin dashboard
cd web/admin-dashboard
npm install
npm run dev

# Setup employee portal
cd ../employee-portal
npm install
npm run dev
```

#### 6. Setup Mobile Applications
```bash
# Setup Flutter employee app
cd mobile/employee-app
flutter pub get
flutter run

# Setup management app
cd ../manager-app
flutter pub get
flutter run
```

### Environment Configuration

Create a `.env` file in the root directory:

```env
# Server Configuration
NODE_ENV=development
PORT=3000
LOG_LEVEL=info

# Database Configuration
DATABASE_URL=postgresql://postgres:password@localhost:5432/apent
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=password
DB_NAME=apent
DB_SSL=false

# Redis Configuration
REDIS_URL=redis://localhost:6379
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DATABASE=0

# Hasura Configuration
HASURA_GRAPHQL_ENDPOINT=http://localhost:8080/v1/graphql
HASURA_GRAPHQL_ADMIN_SECRET=your-hasura-admin-secret
HASURA_GRAPHQL_JWT_SECRET=your-jwt-secret

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_REFRESH_SECRET=your-super-secret-refresh-key
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# AWS/S3 Configuration (optional)
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_BUCKET_NAME=apent-files
AWS_REGION=us-east-1

# Email Configuration
SMTP_HOST=localhost
SMTP_PORT=587
SMTP_USER=your-email@example.com
SMTP_PASS=your-email-password

# External APIs
SLACK_WEBHOOK_URL=https://hooks.slack.com/...
TEAMS_WEBHOOK_URL=https://...
```

### Development Commands

#### Backend Development
```bash
# Start all services
npm run dev

# Start specific service
npm run api:dev              # API Gateway
npm run services:dev         # All microservices

# Build and test
npm run build               # Build all packages
npm run test                # Run all tests
npm run test:coverage       # Test with coverage

# Code quality
npm run lint                # Check linting
npm run lint:fix            # Fix linting issues
npm run format              # Format code
npm run type-check          # TypeScript checks
```

#### Database Operations
```bash
# Database migrations
npm run db:migrate          # Run migrations
npm run db:rollback         # Rollback last migration
npm run db:reset            # Reset database
npm run db:seed             # Seed test data

# Hasura operations
npm run hasura:console      # Open Hasura console
npm run hasura:metadata     # Apply metadata
npm run hasura:migrate      # Apply migrations
```

#### Frontend Development
```bash
# Web applications
npm run web:dev             # Start all web apps
npm run web:build           # Build for production
npm run web:admin           # Admin dashboard only
npm run web:employee        # Employee portal only

# Mobile applications
npm run mobile:dev          # Start mobile development
npm run mobile:build        # Build mobile apps
npm run mobile:test         # Run mobile tests
```

#### Production Deployment
```bash
# Build for production
npm run build:prod

# Docker operations
docker-compose up -d        # Start all services
docker-compose down         # Stop all services
docker-compose logs -f      # View logs

# Kubernetes deployment
kubectl apply -f k8s/       # Deploy to Kubernetes
kubectl get pods            # Check pod status
```

### Project Structure Deep Dive

```
APEnt/
├── 📁 apps/                    # Application layer
│   ├── 🌐 api/                # Express.js API Gateway
│   │   ├── src/
│   │   │   ├── routes/        # API route definitions
│   │   │   ├── middleware/    # Authentication, validation
│   │   │   ├── controllers/   # Business logic handlers
│   │   │   └── types/         # Request/response types
│   │   ├── tests/             # API integration tests
│   │   └── docs/              # API documentation
│   └── 🔧 services/           # Domain microservices
│       ├── procurement/       # Procurement management
│       ├── finance/          # Financial operations
│       ├── crm/              # Customer relations
│       ├── incentive/        # Employee incentives
│       └── audit/            # Compliance & auditing
├── 📦 packages/               # Shared libraries
│   ├── shared/               # Common types & utilities
│   ├── auth/                 # Authentication & RBAC
│   ├── common/              # HTTP clients & configs
│   └── database/            # Database utilities
├── 🗄️ hasura/                # GraphQL API layer
│   ├── metadata/            # Hasura metadata
│   ├── migrations/          # Database migrations
│   └── seeds/               # Initial data
├── 🌐 web/                   # Web applications
│   ├── admin-dashboard/     # Next.js admin portal
│   ├── employee-portal/     # Next.js employee interface
│   └── shared-ui/           # Shared UI components
├── 📱 mobile/                # Mobile applications
│   ├── employee-app/        # Flutter employee app
│   ├── manager-app/         # Flutter management app
│   └── shared/              # Shared Dart code
├── 🐳 docker/               # Container configurations
│   ├── Dockerfile.api       # API service container
│   ├── Dockerfile.web       # Web app container
│   └── docker-compose.yml   # Development environment
├── ☸️ k8s/                  # Kubernetes manifests
│   ├── deployments/         # Service deployments
│   ├── services/            # Kubernetes services
│   └── ingress/             # Ingress configurations
├── ⚡ jobs/                 # Background processing
│   ├── schedulers/          # Cron job definitions
│   ├── queues/              # Message queue workers
│   └── workers/             # Background task processors
├── 🏗️ infra/               # Infrastructure as Code
│   ├── terraform/           # Terraform configurations
│   ├── ansible/             # Ansible playbooks
│   └── scripts/             # Deployment scripts
└── 📚 docs/                 # Documentation
    ├── api/                 # API documentation
    ├── architecture/        # System design docs
    ├── deployment/          # Deployment guides
    └── user-guides/         # User manuals
```

## 📡 API Architecture & Endpoints

### API Gateway (Port 3000)
Central entry point for all client applications with authentication and routing.

#### Authentication Endpoints
```http
POST /api/auth/login            # User authentication
POST /api/auth/register         # User registration
POST /api/auth/refresh          # Token refresh
GET  /api/auth/profile          # User profile
POST /api/auth/logout           # User logout
POST /api/auth/forgot-password  # Password reset request
POST /api/auth/reset-password   # Password reset confirmation
```

#### Service Proxy Endpoints
```http
# Procurement Service (requires authentication)
GET|POST|PUT|DELETE /api/services/procurement/*

# Finance Service (requires authentication)
GET|POST|PUT|DELETE /api/services/finance/*

# CRM Service (requires authentication)
GET|POST|PUT|DELETE /api/services/crm/*

# Incentive Service (requires authentication)
GET|POST|PUT|DELETE /api/services/incentive/*

# Audit Service (requires authentication)
GET|POST|PUT|DELETE /api/services/audit/*
```

#### Health & Monitoring
```http
GET  /health                    # API Gateway health
GET  /metrics                   # Prometheus metrics
GET  /api/services/*/health     # Individual service health
```

### GraphQL API (Hasura - Port 8080)
Real-time GraphQL API with subscriptions for frontend applications.

```graphql
# Example queries
query GetUserProfile {
  users_by_pk(id: $userId) {
    id
    email
    role
    permissions
    profile {
      firstName
      lastName
      avatar
    }
  }
}

query GetProcurementItems {
  procurement_items(
    where: { status: { _eq: "pending" } }
    order_by: { created_at: desc }
  ) {
    id
    name
    description
    amount
    status
    created_at
  }
}

# Real-time subscription
subscription OnProcurementUpdates {
  procurement_items(
    where: { updated_at: { _gte: "now()" } }
  ) {
    id
    name
    status
    updated_at
  }
}
```

### Microservice Architecture

Each microservice runs independently with its own database schema:

#### Procurement Service (Port 3001)
- Purchase requests and approvals
- Supplier management
- Inventory tracking
- Budget allocation

#### Finance Service (Port 3002)
- Financial transactions
- Budget management
- Expense tracking
- Financial reporting

#### CRM Service (Port 3003)
- Customer management
- Sales pipeline
- Communication tracking
- Lead management

#### Incentive Service (Port 3004)
- Employee rewards
- Performance tracking
- Bonus calculations
- Recognition programs

#### Audit Service (Port 3005)
- System activity logging
- Compliance tracking
- Security monitoring
- Report generation

## � Security & Compliance

### Authentication Flow
1. **User Login**: Credentials validated against database
2. **JWT Generation**: Access token (15min) + Refresh token (7d)
3. **Token Validation**: Middleware validates JWT on protected routes
4. **Permission Check**: RBAC system validates user permissions
5. **Session Management**: Redis stores session data and blacklisted tokens

### Security Features
- **Password Hashing**: bcrypt with salt rounds
- **Rate Limiting**: Express rate limiter on all endpoints
- **CORS Protection**: Configurable CORS policies
- **Helmet Security**: Security headers middleware
- **Input Validation**: Joi schema validation
- **SQL Injection Prevention**: Parameterized queries
- **XSS Protection**: Input sanitization

### Data Privacy
- **Encryption at Rest**: Database encryption
- **Encryption in Transit**: HTTPS/TLS 1.3
- **PII Protection**: Personal data anonymization
- **Audit Trails**: All data access logged
- **GDPR Compliance**: Data export/deletion capabilities

## � Deployment & DevOps

### Development Environment
```bash
# Local development with hot reload
npm run dev

# Docker development environment
docker-compose -f docker-compose.dev.yml up
```

### Staging Environment
```bash
# Build for staging
npm run build:staging

# Deploy to staging
npm run deploy:staging
```

### Production Deployment

#### Using Docker Swarm
```bash
# Build production images
docker-compose -f docker-compose.prod.yml build

# Deploy to swarm
docker stack deploy -c docker-compose.prod.yml apent
```

#### Using Kubernetes
```bash
# Deploy to Kubernetes cluster
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/secrets.yaml
kubectl apply -f k8s/configmaps.yaml
kubectl apply -f k8s/deployments/
kubectl apply -f k8s/services/
kubectl apply -f k8s/ingress/
```

### CI/CD Pipeline

```yaml
# .github/workflows/deploy.yml example
name: Deploy to Production
on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Run tests
        run: |
          npm install
          npm run test
          npm run lint

  build:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - name: Build Docker images
        run: |
          docker build -t apent/api:${{ github.sha }} .
          docker push apent/api:${{ github.sha }}

  deploy:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to Kubernetes
        run: |
          kubectl set image deployment/api api=apent/api:${{ github.sha }}
```

## 📊 Monitoring & Analytics

### Application Monitoring
- **Health Checks**: Automated service health monitoring
- **Performance Metrics**: Response times, throughput, error rates
- **Resource Usage**: CPU, memory, disk, network utilization
- **Custom Metrics**: Business KPIs and domain-specific metrics

### Logging Strategy
- **Structured Logging**: JSON format with correlation IDs
- **Log Levels**: Error, Warn, Info, Debug with appropriate filtering
- **Centralized Logs**: ELK stack or similar log aggregation
- **Audit Logging**: Compliance and security event tracking

### Alerting & Notifications
- **Slack Integration**: Real-time alerts for critical issues
- **Email Notifications**: Daily/weekly operational reports
- **Dashboard Alerts**: Grafana alerting rules
- **PagerDuty Integration**: On-call engineer notifications

## 🧪 Testing Strategy

### Backend Testing
```bash
# Unit tests
npm run test:unit

# Integration tests
npm run test:integration

# End-to-end tests
npm run test:e2e

# Performance tests
npm run test:performance

# Test coverage
npm run test:coverage
```

### Frontend Testing
```bash
# Component tests (React/Flutter)
npm run test:components

# UI/UX tests
npm run test:ui

# Accessibility tests
npm run test:a11y

# Cross-browser tests
npm run test:browsers
```

### Test Data Management
- **Database Seeding**: Consistent test data across environments
- **Mock Services**: External API mocking for isolated testing
- **Test Fixtures**: Reusable test data sets
- **Environment Isolation**: Separate test database instances

## 🤝 Contributing

### Development Workflow
1. **Fork & Clone**: Fork repository and clone locally
2. **Branch**: Create feature branch from `develop`
3. **Develop**: Write code following established patterns
4. **Test**: Ensure all tests pass and coverage requirements met
5. **Review**: Submit pull request with detailed description
6. **Deploy**: Merge to `develop`, then `main` for production

### Code Standards
- **TypeScript**: Strict typing with explicit return types
- **ESLint**: Configured rules for consistent code style
- **Prettier**: Automated code formatting
- **Conventional Commits**: Structured commit messages
- **Code Reviews**: Mandatory peer review process

### Documentation Requirements
- **API Documentation**: OpenAPI/Swagger specifications
- **Code Comments**: JSDoc for all public functions
- **Architecture Decisions**: ADR (Architecture Decision Records)
- **User Guides**: Step-by-step user documentation
- **Deployment Guides**: Environment setup instructions

## 📝 License & Support

### License
This project is licensed under the ISC License - see the [LICENSE](LICENSE) file for details.

### Support Channels
- **GitHub Issues**: Bug reports and feature requests
- **Internal Wiki**: Detailed documentation and guides
- **Slack Channel**: `#apent-support` for real-time help
- **Email Support**: [apent-support@company.com](mailto:apent-support@company.com)

### Maintenance & Updates
- **Regular Updates**: Monthly dependency updates
- **Security Patches**: Weekly security vulnerability scans
- **Feature Releases**: Quarterly major feature releases
- **Bug Fixes**: Bi-weekly patch releases

---

**Built with ❤️ by the APEnt Development Team**

*Enterprise-grade platform powering procurement, finance, CRM, incentives, and audit operations with modern technology stack and best practices.*
