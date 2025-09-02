#!/bin/bash

# APEnt CI/CD Setup Script
# This script helps configure the CI/CD pipeline for the APEnt monorepo

set -e

echo "🚀 APEnt CI/CD Setup Script"
echo "==============================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Helper functions
log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check if we're in the APEnt directory
    if [[ ! -f "package.json" ]] || [[ ! -d "apps" ]]; then
        log_error "Please run this script from the APEnt root directory"
        exit 1
    fi
    
    # Check required tools
    local missing_tools=()
    
    command -v node >/dev/null 2>&1 || missing_tools+=("node")
    command -v npm >/dev/null 2>&1 || missing_tools+=("npm")
    command -v docker >/dev/null 2>&1 || missing_tools+=("docker")
    command -v kubectl >/dev/null 2>&1 || missing_tools+=("kubectl")
    command -v git >/dev/null 2>&1 || missing_tools+=("git")
    
    if [[ ${#missing_tools[@]} -gt 0 ]]; then
        log_error "Missing required tools: ${missing_tools[*]}"
        log_info "Please install these tools before running the setup"
        exit 1
    fi
    
    log_success "Prerequisites check passed"
}

# Install dependencies
install_dependencies() {
    log_info "Installing dependencies..."
    
    npm install
    
    log_success "Dependencies installed"
}

# Validate CI/CD files
validate_cicd_files() {
    log_info "Validating CI/CD configuration files..."
    
    local files_to_check=(
        ".github/workflows/ci-cd.yml"
        ".github/workflows/hotfix-deployment.yml"
        ".github/workflows/database-migration.yml"
        ".gitlab-ci.yml"
        "docker/Dockerfile.api"
        "docker/Dockerfile.coi"
        "docker/Dockerfile.dashboard"
        "k8s/staging/deployment.yaml"
        "k8s/jobs/migration-job.yaml"
        "scripts/deploy.sh"
        "scripts/mobile-build.sh"
    )
    
    local missing_files=()
    
    for file in "${files_to_check[@]}"; do
        if [[ ! -f "$file" ]]; then
            missing_files+=("$file")
        fi
    done
    
    if [[ ${#missing_files[@]} -gt 0 ]]; then
        log_warning "Missing CI/CD files:"
        printf '%s\n' "${missing_files[@]}"
        log_info "Run the CI/CD creation script first"
        return 1
    fi
    
    log_success "CI/CD files validation passed"
}

# Test Docker builds
test_docker_builds() {
    log_info "Testing Docker builds..."
    
    # Build API service
    if docker build -f docker/Dockerfile.api -t apent-api:test . >/dev/null 2>&1; then
        log_success "API Docker build test passed"
        docker rmi apent-api:test >/dev/null 2>&1
    else
        log_error "API Docker build failed"
        return 1
    fi
    
    # Build COI service
    if docker build -f docker/Dockerfile.coi -t apent-coi:test . >/dev/null 2>&1; then
        log_success "COI Docker build test passed"
        docker rmi apent-coi:test >/dev/null 2>&1
    else
        log_error "COI Docker build failed"
        return 1
    fi
    
    # Build Dashboard
    if docker build -f docker/Dockerfile.dashboard -t apent-dashboard:test . >/dev/null 2>&1; then
        log_success "Dashboard Docker build test passed"
        docker rmi apent-dashboard:test >/dev/null 2>&1
    else
        log_error "Dashboard Docker build failed"
        return 1
    fi
}

# Setup local development
setup_local_dev() {
    log_info "Setting up local development environment..."
    
    # Create local environment file
    if [[ ! -f ".env.local" ]]; then
        cat > .env.local << EOF
# Local Development Environment
NODE_ENV=development
DATABASE_URL=postgresql://postgres:password@localhost:5432/apent_dev
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-local-jwt-secret-key
ENCRYPTION_KEY=your-local-encryption-key

# Service URLs
API_URL=http://localhost:3000
COI_SERVICE_URL=http://localhost:3002
CRM_SERVICE_URL=http://localhost:3003
FINANCE_SERVICE_URL=http://localhost:3004
INCENTIVE_SERVICE_URL=http://localhost:3005

# External APIs (use test/sandbox values)
TALLY_API_URL=https://sandbox-tally-api.com
BANK_API_URL=https://sandbox-bank-api.com
SMS_API_KEY=test-sms-api-key
EMAIL_API_KEY=test-email-api-key
EOF
        log_success "Created .env.local file"
        log_warning "Please update .env.local with your actual values"
    else
        log_info ".env.local already exists"
    fi
    
    # Make scripts executable
    chmod +x scripts/deploy.sh
    chmod +x scripts/mobile-build.sh
    
    log_success "Local development setup complete"
}

# Setup GitHub Actions secrets template
setup_github_secrets() {
    log_info "Creating GitHub Actions secrets template..."
    
    cat > .github/secrets-template.txt << EOF
# GitHub Actions Secrets Configuration Template
# Copy these to: Repository -> Settings -> Secrets and Variables -> Actions

# AWS Configuration
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=us-west-2

# Database URLs
STAGING_DATABASE_URL=postgresql://user:pass@staging-db:5432/apent_staging
PRODUCTION_DATABASE_URL=postgresql://user:pass@production-db:5432/apent_production

# Redis URLs
STAGING_REDIS_URL=redis://staging-redis:6379
PRODUCTION_REDIS_URL=redis://production-redis:6379

# JWT Secrets (use different values for each environment)
STAGING_JWT_SECRET=staging-jwt-secret-key
PRODUCTION_JWT_SECRET=production-jwt-secret-key

# Encryption Keys
STAGING_ENCRYPTION_KEY=staging-encryption-key
PRODUCTION_ENCRYPTION_KEY=production-encryption-key

# Docker Registry
DOCKER_REGISTRY=your-registry.com
DOCKER_USERNAME=your-username
DOCKER_PASSWORD=your-password

# Kubernetes Configuration
KUBE_CONFIG_STAGING=base64-encoded-kubeconfig-staging
KUBE_CONFIG_PRODUCTION=base64-encoded-kubeconfig-production

# Notification Webhooks
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
TEAMS_WEBHOOK_URL=https://hooks.office.com/...

# Mobile App Store
GOOGLE_PLAY_SERVICE_ACCOUNT=base64-encoded-service-account-json
APPLE_APP_STORE_KEY_ID=your-app-store-key-id
APPLE_APP_STORE_PRIVATE_KEY=base64-encoded-private-key

# External API Keys (use production values)
TALLY_API_URL=https://api.tallysolutions.com
TALLY_API_KEY=your-tally-api-key
BANK_API_URL=https://api.bankofbaroda.com
BANK_API_KEY=your-bank-api-key
SMS_API_KEY=your-sms-api-key
EMAIL_API_KEY=your-email-api-key
EOF
    
    log_success "Created GitHub secrets template at .github/secrets-template.txt"
}

# Setup Kubernetes namespaces
setup_kubernetes() {
    log_info "Setting up Kubernetes namespaces (if kubectl is configured)..."
    
    if kubectl cluster-info >/dev/null 2>&1; then
        # Create namespaces
        kubectl create namespace apent-staging --dry-run=client -o yaml | kubectl apply -f -
        kubectl create namespace apent-production --dry-run=client -o yaml | kubectl apply -f -
        
        log_success "Kubernetes namespaces created"
        
        # Label namespaces
        kubectl label namespace apent-staging environment=staging --overwrite
        kubectl label namespace apent-production environment=production --overwrite
        
        log_success "Kubernetes namespaces labeled"
    else
        log_warning "Kubernetes cluster not configured, skipping namespace setup"
        log_info "Configure kubectl to connect to your cluster, then run:"
        log_info "kubectl create namespace apent-staging"
        log_info "kubectl create namespace apent-production"
    fi
}

# Run tests
run_tests() {
    log_info "Running test suite..."
    
    # Lint check
    if npm run lint >/dev/null 2>&1; then
        log_success "Linting passed"
    else
        log_warning "Linting issues found - run 'npm run lint' to see details"
    fi
    
    # Type checking
    if npm run type-check >/dev/null 2>&1; then
        log_success "Type checking passed"
    else
        log_warning "Type checking issues found - run 'npm run type-check' to see details"
    fi
    
    # Unit tests
    if npm run test:unit >/dev/null 2>&1; then
        log_success "Unit tests passed"
    else
        log_warning "Unit test issues found - run 'npm run test:unit' to see details"
    fi
}

# Main setup function
main() {
    echo
    log_info "Starting APEnt CI/CD setup..."
    echo
    
    # Run setup steps
    check_prerequisites
    install_dependencies
    validate_cicd_files
    setup_local_dev
    setup_github_secrets
    setup_kubernetes
    
    # Optional tests
    echo
    log_info "Running optional validation tests..."
    test_docker_builds
    run_tests
    
    echo
    echo "🎉 APEnt CI/CD Setup Complete!"
    echo "==============================="
    echo
    log_success "Your CI/CD pipeline is ready to use!"
    echo
    log_info "Next steps:"
    echo "1. Configure secrets using .github/secrets-template.txt"
    echo "2. Push to 'develop' branch to test staging deployment"
    echo "3. Create a pull request to test the full pipeline"
    echo "4. Push to 'main' branch for production deployment"
    echo
    log_info "For more information, see docs/CI-CD-SETUP.md"
    echo
}

# Run main function
main "$@"
