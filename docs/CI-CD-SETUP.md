# APEnt CI/CD Pipeline Documentation

This document describes the comprehensive CI/CD pipeline setup for the APEnt monorepo, covering backend services, web frontend, mobile applications, database migrations, and deployment automation.

## 🏗️ Architecture Overview

The CI/CD pipeline supports:
- **Backend Services**: Node.js/TypeScript microservices (API Gateway, COI, CRM, Finance, Incentive, etc.)
- **Web Frontend**: Next.js dashboard application
- **Mobile Apps**: Flutter cross-platform mobile application
- **Database**: PostgreSQL with automated migrations
- **Infrastructure**: Kubernetes deployments on AWS EKS

## 📋 Pipeline Features

### ✅ GitHub Actions Pipeline (`ci-cd.yml`)

**Stages:**
1. **Lint & Format Check**: ESLint, Prettier, TypeScript validation
2. **Security Scan**: npm audit, Snyk vulnerability scanning
3. **Backend Services**: Build and test all microservices with PostgreSQL/Redis
4. **API Gateway**: Integration tests with database
5. **Web Frontend**: Next.js build with Cypress E2E tests
6. **Mobile App**: Flutter build, test, and coverage
7. **Database Migrations**: Validate and test migrations
8. **Docker Images**: Multi-platform container builds
9. **Deploy Staging**: Automated deployment to staging environment
10. **Deploy Production**: Blue-green production deployment
11. **Mobile Release**: App store deployment for tagged releases
12. **Notifications**: Slack/Teams integration

**Key Features:**
- ✅ Parallel job execution for faster builds
- ✅ Smart caching for Node.js dependencies
- ✅ Multi-platform Docker builds (AMD64, ARM64)
- ✅ Blue-green production deployments
- ✅ Comprehensive test coverage reporting
- ✅ Automatic rollback on deployment failures
- ✅ Database backup before production deployments

### ✅ GitLab CI/CD Pipeline (`.gitlab-ci.yml`)

**Alternative pipeline** with similar features:
- Parallel matrix builds for services
- Container registry integration
- Kubernetes deployments
- Mobile app building
- Security scanning with dependency checks

### 🚀 Hotfix Pipeline (`hotfix-deployment.yml`)

**Emergency deployment** capabilities:
- Fast validation and critical tests only
- Immediate deployment with rollback support
- Emergency notification channels
- Automatic incident report creation on failure

### 🗄️ Database Migration Pipeline (`database-migration.yml`)

**Comprehensive database management**:
- Migration file validation
- Dry-run testing
- Schema integrity checks
- Automatic backups (production)
- Documentation generation

## 🐳 Docker Configuration

### Multi-stage Dockerfile Examples

**Backend Services** (`docker/Dockerfile.api`, `docker/Dockerfile.coi`):
- Node.js 18 Alpine base
- Security hardening with non-root user
- Health checks and resource limits
- Production optimizations

**Frontend** (`docker/Dockerfile.dashboard`):
- Next.js standalone build
- Static asset optimization
- Environment variable injection

## ☸️ Kubernetes Deployments

### Staging Environment (`k8s/staging/deployment.yaml`)

**Features:**
- Namespace isolation
- ConfigMaps and Secrets management
- Resource limits and requests
- Liveness and readiness probes
- Ingress with SSL termination
- Service mesh ready

### Database Jobs (`k8s/jobs/migration-job.yaml`)

**Migration automation:**
- Pre-deployment hooks
- Database readiness checks
- Migration execution with rollback
- Seed data deployment

## 📱 Mobile CI/CD

### Flutter Build Script (`scripts/mobile-build.sh`)

**Capabilities:**
- Multi-platform builds (Android/iOS)
- Environment-specific configurations
- App store deployment automation
- Build artifact management
- Flavor-based builds

**Supported Platforms:**
- Android APK and App Bundle
- iOS IPA with code signing
- Automated store deployments

## 🔧 Deployment Scripts

### Main Deploy Script (`scripts/deploy.sh`)

**Features:**
- Environment validation
- Service-specific deployments
- Health checks and rollback
- Database backup integration
- Comprehensive logging

**Usage Examples:**
```bash
# Deploy to staging
./scripts/deploy.sh --environment staging

# Deploy specific services to production
./scripts/deploy.sh --environment production --services api,coi --backup-db

# Dry run deployment
./scripts/deploy.sh --dry-run --environment staging

# Rollback deployment  
./scripts/deploy.sh --rollback --environment production
```

## 🔐 Secret Management

### Required Secrets

**GitHub Actions:**
- `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`
- `STAGING_DATABASE_URL` / `PRODUCTION_DATABASE_URL`
- `STAGING_REDIS_URL` / `PRODUCTION_REDIS_URL`
- `STAGING_JWT_SECRET` / `PRODUCTION_JWT_SECRET`
- `SLACK_WEBHOOK_URL` / `TEAMS_WEBHOOK_URL`

**Mobile Deployment:**
- `GOOGLE_PLAY_SERVICE_ACCOUNT`
- `APPLE_APP_STORE_KEY_ID`
- `APPLE_APP_STORE_PRIVATE_KEY`

See `scripts/secrets-config.md` for complete configuration guide.

## 🚀 Getting Started

### 1. Configure Secrets

Set up required secrets in your repository settings:

**GitHub:**
```bash
# Repository -> Settings -> Secrets and Variables -> Actions
```

**GitLab:**
```bash  
# Project -> Settings -> CI/CD -> Variables
```

### 2. Set Up Infrastructure

```bash
# Create Kubernetes namespaces
kubectl create namespace apent-staging
kubectl create namespace apent-production

# Apply secrets
kubectl apply -f k8s/secrets/
```

### 3. Configure Webhooks

Set up Slack/Teams webhooks for notifications:
```bash
export SLACK_WEBHOOK_URL="https://hooks.slack.com/..."
export TEAMS_WEBHOOK_URL="https://hooks.office.com/..."
```

### 4. Run Initial Deployment

```bash
# Deploy to staging
npm run deploy:staging

# Deploy to production (manual approval required)
npm run deploy:production
```

## 📊 Monitoring and Observability

### Health Checks

All services include comprehensive health checks:
- `/health` endpoint for basic health
- Kubernetes liveness/readiness probes
- Database connectivity validation
- External service dependency checks

### Logging and Metrics

- Centralized logging with structured JSON
- Prometheus metrics collection
- Distributed tracing support
- Performance monitoring

### Alerting

- Deployment success/failure notifications
- Service health alerts
- Performance threshold alerts
- Security vulnerability notifications

## 🔄 Workflow Triggers

### Automatic Triggers

- **Push to `main`**: Production deployment
- **Push to `develop`**: Staging deployment  
- **Push to `feature/*`**: Build and test only
- **Pull requests**: Full validation pipeline
- **Tags `mobile-*`**: Mobile app release

### Manual Triggers

- **Hotfix deployment**: Emergency production fixes
- **Database migrations**: Manual migration execution
- **Mobile releases**: App store deployments
- **Rollbacks**: Revert to previous deployment

## 🛡️ Security Features

### Code Security

- Dependency vulnerability scanning
- License compliance checking
- Container image security scanning
- Secrets detection in code

### Runtime Security

- Non-root container execution
- Read-only root filesystems
- Network policies
- RBAC implementation

### Data Security

- Encrypted secrets management
- Database connection encryption
- Backup encryption
- Audit logging

## 📈 Performance Optimization

### Build Performance

- Intelligent caching strategies
- Parallel job execution
- Incremental builds
- Layer caching for Docker

### Deployment Performance

- Rolling updates with zero downtime
- Blue-green deployments for critical services
- CDN integration for static assets
- Database connection pooling

## 🧪 Testing Strategy

### Test Types

- **Unit Tests**: Individual component testing
- **Integration Tests**: Service interaction testing
- **E2E Tests**: Full workflow testing
- **Security Tests**: Vulnerability assessment
- **Performance Tests**: Load and stress testing

### Test Environments

- **Local**: Developer environment
- **Staging**: Production-like testing
- **Production**: Live environment monitoring

## 📚 Additional Resources

- [Kubernetes Deployment Guide](k8s/README.md)
- [Docker Configuration Guide](docker/README.md)
- [Mobile Build Guide](mobile/README.md)
- [Database Migration Guide](infra/database/README.md)
- [Security Configuration Guide](scripts/secrets-config.md)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make changes with tests
4. Ensure CI/CD pipeline passes
5. Submit a pull request

## 📞 Support

For CI/CD pipeline issues:
- Check GitHub Actions logs
- Review Kubernetes events: `kubectl get events`
- Monitor application logs
- Contact DevOps team via Slack `#devops-support`

---

**🎉 Your APEnt CI/CD pipeline is now ready for enterprise-scale deployments!**
