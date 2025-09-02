# APEnt CI/CD Environment Variables and Secrets Configuration
# This file documents required environment variables and secrets for the CI/CD pipeline

# =============================================================================
# GITHUB ACTIONS SECRETS
# =============================================================================
# Repository Settings -> Secrets and variables -> Actions -> New repository secret

## Docker Registry
GITHUB_TOKEN                    # Automatically provided by GitHub
DOCKER_USERNAME                 # Docker Hub username (if using Docker Hub)
DOCKER_PASSWORD                 # Docker Hub password/token

## Cloud Provider (AWS)
AWS_ACCESS_KEY_ID              # AWS access key for EKS and S3
AWS_SECRET_ACCESS_KEY          # AWS secret key
AWS_REGION                     # AWS region (e.g., us-west-2)

## Kubernetes
KUBE_CONFIG_STAGING            # Base64 encoded kubeconfig for staging cluster
KUBE_CONFIG_PRODUCTION         # Base64 encoded kubeconfig for production cluster

## Database
STAGING_DATABASE_URL           # PostgreSQL connection string for staging
PRODUCTION_DATABASE_URL        # PostgreSQL connection string for production

## Cache/Queue
STAGING_REDIS_URL              # Redis connection string for staging
PRODUCTION_REDIS_URL           # Redis connection string for production

## Application Secrets
STAGING_JWT_SECRET             # JWT signing secret for staging
PRODUCTION_JWT_SECRET          # JWT signing secret for production
STAGING_API_KEY               # API key for staging
PRODUCTION_API_KEY            # API key for production
STAGING_ENCRYPTION_KEY        # Data encryption key for staging
PRODUCTION_ENCRYPTION_KEY     # Data encryption key for production

## Frontend
NEXT_PUBLIC_API_URL           # Public API URL for Next.js
STAGING_API_URL               # Internal API URL for staging
PRODUCTION_API_URL            # Internal API URL for production

## External Services
SNYK_TOKEN                    # Snyk security scanning token
CODECOV_TOKEN                 # Codecov coverage reporting token

## Mobile App Deployment
GOOGLE_PLAY_SERVICE_ACCOUNT   # Google Play Store service account JSON
APPLE_APP_STORE_KEY_ID        # Apple App Store Connect key ID
APPLE_APP_STORE_ISSUER_ID     # Apple App Store Connect issuer ID
APPLE_APP_STORE_PRIVATE_KEY   # Apple App Store Connect private key

## Monitoring & Notifications
SLACK_WEBHOOK_URL             # Slack webhook for general notifications
EMERGENCY_SLACK_WEBHOOK_URL   # Slack webhook for emergency notifications
TEAMS_WEBHOOK_URL             # Microsoft Teams webhook
DATADOG_API_KEY               # DataDog monitoring API key
NEW_RELIC_API_KEY             # New Relic monitoring API key

## Backup Storage
AWS_S3_BACKUP_BUCKET          # S3 bucket for database backups

# =============================================================================
# GITLAB CI/CD VARIABLES
# =============================================================================
# Project Settings -> Settings -> CI/CD -> Variables

## Registry
CI_REGISTRY_USER              # GitLab registry username (automatically provided)
CI_REGISTRY_PASSWORD          # GitLab registry password (automatically provided)

## Kubernetes
KUBE_CONFIG                   # Base64 encoded kubeconfig (environment-specific)

## Database (Environment-specific)
STAGING_DATABASE_URL          # PostgreSQL connection for staging
PRODUCTION_DATABASE_URL       # PostgreSQL connection for production

## Application Configuration
STAGING_JWT_SECRET           # JWT secret for staging
PRODUCTION_JWT_SECRET        # JWT secret for production
STAGING_API_KEY             # API key for staging  
PRODUCTION_API_KEY          # API key for production

## Notifications
SLACK_WEBHOOK_URL           # Slack webhook URL

# =============================================================================
# LOCAL DEVELOPMENT ENVIRONMENT
# =============================================================================
# Create .env file in project root with these variables

NODE_ENV=development
LOG_LEVEL=debug

# Database
DATABASE_URL=postgresql://apent:apent_password@localhost:5432/apent_dev
TEST_DATABASE_URL=postgresql://apent:apent_password@localhost:5432/apent_test

# Cache
REDIS_URL=redis://localhost:6379

# Authentication
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=24h
REFRESH_TOKEN_EXPIRES_IN=7d

# API Configuration
API_PORT=3001
API_HOST=localhost
API_KEY=dev-api-key-12345

# Frontend
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_ENVIRONMENT=development

# External Services (Development)
SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_USER=test
SMTP_PASS=test

# Mobile Development
FLUTTER_APP_FLAVOR=development
API_BASE_URL=http://localhost:3001

# =============================================================================
# STAGING ENVIRONMENT
# =============================================================================

NODE_ENV=staging
LOG_LEVEL=info

# Infrastructure
DATABASE_URL=postgresql://apent_staging:${DB_PASSWORD}@staging-db.internal:5432/apent_staging
REDIS_URL=redis://staging-redis.internal:6379

# Security
JWT_SECRET=${RANDOM_JWT_SECRET_STAGING}
API_KEY=${RANDOM_API_KEY_STAGING}
ENCRYPTION_KEY=${RANDOM_ENCRYPTION_KEY_STAGING}

# External URLs
API_BASE_URL=https://staging-api.apent.com
FRONTEND_URL=https://staging.apent.com

# Services
COMPLIANCE_SERVICE_URL=http://apent-coi-service:80
CRM_SERVICE_URL=http://apent-crm-service:80
FINANCE_SERVICE_URL=http://apent-finance-service:80

# =============================================================================
# PRODUCTION ENVIRONMENT  
# =============================================================================

NODE_ENV=production
LOG_LEVEL=warn

# Infrastructure (Use managed services)
DATABASE_URL=postgresql://apent_prod:${DB_PASSWORD}@prod-aurora.cluster-xyz.region.rds.amazonaws.com:5432/apent_prod
REDIS_URL=redis://prod-elasticache.xyz.region.cache.amazonaws.com:6379

# Security (Rotate regularly)
JWT_SECRET=${PRODUCTION_JWT_SECRET}
API_KEY=${PRODUCTION_API_KEY}
ENCRYPTION_KEY=${PRODUCTION_ENCRYPTION_KEY}

# External URLs
API_BASE_URL=https://api.apent.com
FRONTEND_URL=https://apent.com

# High Availability
REPLICA_DATABASE_URL=${PRODUCTION_REPLICA_DATABASE_URL}
REDIS_CLUSTER_URLS=${PRODUCTION_REDIS_CLUSTER_URLS}

# Monitoring
DATADOG_API_KEY=${DATADOG_API_KEY}
NEW_RELIC_LICENSE_KEY=${NEW_RELIC_LICENSE_KEY}
SENTRY_DSN=${SENTRY_DSN}

# =============================================================================
# KUBERNETES SECRETS CREATION COMMANDS
# =============================================================================

# Create namespace
kubectl create namespace apent-staging
kubectl create namespace apent-production

# Create secrets for staging
kubectl create secret generic apent-secrets \
  --from-literal=DATABASE_URL="${STAGING_DATABASE_URL}" \
  --from-literal=REDIS_URL="${STAGING_REDIS_URL}" \
  --from-literal=JWT_SECRET="${STAGING_JWT_SECRET}" \
  --from-literal=API_KEY="${STAGING_API_KEY}" \
  --from-literal=ENCRYPTION_KEY="${STAGING_ENCRYPTION_KEY}" \
  --namespace=apent-staging

# Create secrets for production
kubectl create secret generic apent-secrets \
  --from-literal=DATABASE_URL="${PRODUCTION_DATABASE_URL}" \
  --from-literal=REDIS_URL="${PRODUCTION_REDIS_URL}" \
  --from-literal=JWT_SECRET="${PRODUCTION_JWT_SECRET}" \
  --from-literal=API_KEY="${PRODUCTION_API_KEY}" \
  --from-literal=ENCRYPTION_KEY="${PRODUCTION_ENCRYPTION_KEY}" \
  --namespace=apent-production

# Create image pull secrets (if using private registry)
kubectl create secret docker-registry ghcr-secret \
  --docker-server=ghcr.io \
  --docker-username=$GITHUB_ACTOR \
  --docker-password=$GITHUB_TOKEN \
  --namespace=apent-staging

# =============================================================================
# SECRET MANAGEMENT BEST PRACTICES
# =============================================================================

# 1. Use external secret management systems in production:
#    - AWS Secrets Manager
#    - Azure Key Vault  
#    - Google Secret Manager
#    - HashiCorp Vault

# 2. Rotate secrets regularly:
#    - JWT secrets: Every 90 days
#    - API keys: Every 180 days
#    - Database passwords: Every 90 days

# 3. Use different secrets for each environment
# 4. Never commit secrets to version control
# 5. Use least privilege access for CI/CD service accounts
# 6. Enable audit logging for secret access
# 7. Use sealed secrets or external secret operators in Kubernetes

# =============================================================================
# VALIDATION SCRIPTS
# =============================================================================

# Check if all required secrets are set
function validate_secrets() {
    local environment=$1
    local required_vars=(
        "${environment}_DATABASE_URL"
        "${environment}_REDIS_URL"
        "${environment}_JWT_SECRET"
        "${environment}_API_KEY"
    )
    
    for var in "${required_vars[@]}"; do
        if [[ -z "${!var}" ]]; then
            echo "❌ Missing required secret: $var"
            exit 1
        fi
    done
    
    echo "✅ All required secrets are configured for $environment"
}

# Usage: validate_secrets STAGING
