# APEnt Project Inventory

## Stack Detection
- **Primary Language**: TypeScript/JavaScript
- **Backend**: Node.js + Express.js microservices
- **Frontend**: Next.js 14 (React)
- **Mobile**: Flutter (Dart)
- **Database**: PostgreSQL + Redis
- **Package Manager**: npm (workspaces)
- **Test Framework**: Jest + Playwright
- **Build Tools**: TypeScript Compiler, Next.js
- **Containerization**: Docker + Kubernetes
- **CI/CD**: GitHub Actions (inferred)

## Repository Structure
```
APEnt/
├── 📁 apps/
│   ├── 📁 api/                     # Express.js API Gateway
│   ├── 📁 dashboard/               # Next.js Admin Dashboard
│   └── 📁 services/                # Microservices
│       ├── 📁 audit/               # Audit & Compliance Service
│       ├── 📁 coi/                 # Conflict of Interest Service
│       ├── 📁 crm/                 # Customer Relationship Management
│       ├── 📁 finance/             # Financial Operations
│       ├── 📁 incentive/           # Employee Incentives
│       ├── 📁 inventory/           # Stock Management
│       ├── 📁 procurement/         # Procurement Management
│       ├── 📁 reports/             # Dynamic Reporting
│       └── 📁 tally-sync/          # ERP Integration
├── 📁 docs/                       # Documentation
├── 📁 docker/                     # Container Configurations
├── 📁 infra/                      # Infrastructure & Database
│   ├── 📁 database/               # SQL Schemas & Migrations
│   └── 📁 k8s/                    # Kubernetes Manifests
├── 📁 jobs/                       # Background Jobs
├── 📁 k8s/                        # Kubernetes Deployment
├── 📁 load-tests/                 # Performance Testing
├── 📁 mobile/                     # Flutter Mobile App
├── 📁 monitoring/                 # Observability Stack
├── 📁 packages/                   # Shared Libraries (monorepo)
├── 📁 samples/                    # Code Examples & Templates
├── 📁 scripts/                    # Deployment & Utility Scripts
└── 📁 tests/                      # E2E Test Suites

## Key Configuration Files
- package.json (root + workspaces)
- tsconfig.json (TypeScript configuration)
- playwright.config.ts (E2E testing)
- docker-compose.yml (local development)
- mobile/pubspec.yaml (Flutter dependencies)

## Generated/Build Artifacts (to exclude)
- node_modules/ (multiple locations)
- dist/ (compiled TypeScript)
- .next/ (Next.js build)
- build/ (Flutter build)
- test-results/ (Playwright outputs)

## Documentation Files
- README.md (comprehensive)
- CLAUDE.md (AI assistant guidance)
- Multiple service-specific README files
- Architecture decision records in docs/
```

## Detected Patterns
- **Monorepo**: npm workspaces with shared packages
- **Microservices**: Domain-driven service separation
- **Clean Architecture**: Layered service structure
- **Enterprise Focus**: Indian compliance, banking integration
- **Multi-platform**: Web dashboard + mobile apps
- **DevOps Ready**: Docker, K8s, monitoring stack