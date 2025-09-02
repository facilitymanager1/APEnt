# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Development
```bash
npm install                       # Install all dependencies
npm run build                     # Build all packages
npm run dev                       # Start all services in dev mode
npm run api:dev                   # API Gateway only
npm run services:dev              # All microservices

# Code quality and testing
npm run lint                      # ESLint checks
npm run lint:fix                  # Fix ESLint issues automatically
npm run format                    # Prettier formatting
npm run format:check              # Check formatting without fixing
npm run type-check                # TypeScript validation
npm run test                      # Run all tests
npm run test:e2e                  # Playwright E2E tests
npm run test:e2e:headed           # E2E tests with browser UI
npm run test:e2e:debug            # Debug E2E tests
npm run test:coverage             # Test coverage report
npm run test:critical             # Run critical path tests only
```

### Docker & Deployment
```bash
npm run docker:build-all          # Build all service containers
npm run docker:build              # Build single API container
npm run k8s:apply-staging         # Deploy to staging
npm run k8s:apply-production      # Deploy to production
npm run deploy:staging            # Full staging deployment
npm run deploy:production         # Full production deployment
npm run mobile:build              # Build Flutter mobile apps
npm run mobile:android            # Build Android APK
npm run mobile:ios                # Build iOS app
```

## Architecture Overview

APEnt is a TypeScript monorepo with microservices architecture designed for Indian enterprise businesses:

### Service Architecture
- **API Gateway** (`apps/api/`) - Port 3001, routes to all services
- **Dashboard** (`apps/dashboard/`) - Next.js frontend on port 3000
- **Microservices** (`apps/services/`) - Each service runs on dedicated port:
  - Finance (3002) - Financial management and GST calculations
  - Procurement (3003) - Vendor and purchase order management  
  - CRM (3004) - Customer relationship management
  - Incentive (3005) - Commission and incentive tracking
  - Audit (3006) - Compliance and audit trail management
  - COI (3007) - Conflict of Interest management
  - Inventory (3008) - Stock and inventory tracking
  - Reports (3009) - Dynamic reporting system
  - Tally Sync (3010) - ERP integration service

### Technology Stack
- **Backend**: Node.js + Express.js + TypeScript
- **Database**: PostgreSQL with Redis caching
- **Frontend**: Next.js 14 with App Router (`apps/dashboard/`)
- **Mobile**: Flutter with Riverpod state management (`mobile/`)
- **Authentication**: JWT with RBAC (7-tier permission system)

### Key Business Logic
- **Indian Compliance**: Built-in GST (18%/5%), TDS calculations, INR currency formatting
- **Banking Integration**: Multi-provider banking with Bank of Baroda API for payments
- **Tally Sync**: Bidirectional synchronization with Tally ERP (`apps/services/tally-sync/`)
- **Multi-tenant**: Service isolation with role-based access control
- **Audit Trail**: Immutable audit logging with RCA (Root Cause Analysis)
- **Incentive Management**: Complex commission structures with clawback support
- **COI Detection**: Automated conflict of interest detection and blocking

## Development Patterns

### Service Structure
Each microservice follows consistent patterns:
```
apps/services/{service}/
├── src/
│   ├── main.ts           # Service entry point
│   ├── routes/           # Express route handlers
│   ├── controllers/      # Business logic
│   ├── models/           # Database models
│   └── middleware/       # Custom middleware
├── tests/                # Service-specific tests
└── package.json          # Service dependencies
```

### Database & Migrations
- Schemas: `infra/database/schemas/`
- Migrations: Use PostgreSQL migration patterns
- Each service manages its own database tables

### Authentication Flow
- JWT tokens with refresh token rotation
- Device binding for security
- RBAC: Super Admin → Admin → Manager → Accountant → Auditor → Editor → Viewer

## Critical Notes

### Type Safety
This is a TypeScript-first codebase with strict type checking enabled. Always run `npm run type-check` to validate TypeScript before committing. Individual service type-checking can be done with `npm run type-check -w apps/services/[service-name]`.

### Security Configuration
- JWT secrets configured via environment variables
- Rate limiting implemented (1000 req/15min general, 50 req/15min auth)
- CORS, Helmet, and compression middleware active
- RBAC system with 7-tier permission hierarchy
- Input validation using Joi schemas
- Environment variable validation required for production

### Indian Business Context
- All financial calculations assume INR currency
- GST rates are configurable (default 18% standard, 5% reduced)
- TDS calculations follow Indian tax rates
- 7-year audit log retention for compliance

### Testing Strategy
- Unit tests with Jest (`npm run test`)
- Integration tests (`npm run test:integration`)
- E2E tests with Playwright in `tests/` directory
- Critical path testing (`npm run test:critical`)
- Performance testing (`npm run test:e2e:performance`)
- Cross-browser testing support (Chrome, Firefox, Safari)
- Mobile responsive testing
- Service-specific test suites in each microservice

## Infrastructure

### Local Development
- Docker Compose setup available in `docker/`
- Kubernetes manifests for production in `infra/k8s/`
- Monitoring stack: Prometheus + Grafana (`monitoring/`)

### Mobile Development
- Flutter 3.16+ required (`mobile/pubspec.yaml`)
- Riverpod for state management with Provider pattern
- Offline capability with Hive local storage
- Firebase integration for auth and notifications
- Biometric authentication support
- Multi-screen responsive design
- Build commands: `npm run mobile:android` / `npm run mobile:ios`
- Development: `flutter pub get && flutter run`

## Important File Locations

### Core Entry Points
- API Gateway entry: `apps/api/src/index.ts`
- Dashboard entry: `apps/dashboard/app/page.tsx`
- Mobile app entry: `mobile/lib/main.dart`
- Service entry pattern: `apps/services/[service]/src/main.ts`

### Configuration & Infrastructure
- Root TypeScript config: `tsconfig.json`
- Playwright E2E config: `playwright.config.ts`
- Database schemas: `infra/database/schema.sql`
- Migration scripts: `infra/database/migrations/`
- Docker configs: `docker/Dockerfile.*`
- Kubernetes manifests: `k8s/production/` and `k8s/staging/`
- Deployment scripts: `scripts/`
- Monitoring configs: `monitoring/`

### Package Structure
- Shared utilities: `packages/shared/`
- Authentication: `packages/auth/`
- Common HTTP clients: `packages/common/`