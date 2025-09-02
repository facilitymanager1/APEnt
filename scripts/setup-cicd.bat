@echo off
REM APEnt CI/CD Setup Script for Windows
REM This script helps configure the CI/CD pipeline for the APEnt monorepo

setlocal enabledelayedexpansion

echo.
echo ^🚀 APEnt CI/CD Setup Script
echo ===============================
echo.

REM Check prerequisites
echo Checking prerequisites...

REM Check if we're in the APEnt directory
if not exist "package.json" (
    echo ❌ Please run this script from the APEnt root directory
    exit /b 1
)

if not exist "apps" (
    echo ❌ Please run this script from the APEnt root directory  
    exit /b 1
)

REM Check required tools
where node >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js is not installed or not in PATH
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo ❌ npm is not installed or not in PATH
    exit /b 1
)

where docker >nul 2>&1
if errorlevel 1 (
    echo ⚠️  Docker is not installed or not in PATH
    echo    Docker builds will be skipped
    set DOCKER_AVAILABLE=false
) else (
    set DOCKER_AVAILABLE=true
)

where kubectl >nul 2>&1
if errorlevel 1 (
    echo ⚠️  kubectl is not installed or not in PATH
    echo    Kubernetes setup will be skipped
    set KUBECTL_AVAILABLE=false
) else (
    set KUBECTL_AVAILABLE=true
)

where git >nul 2>&1
if errorlevel 1 (
    echo ❌ Git is not installed or not in PATH
    exit /b 1
)

echo ✅ Prerequisites check passed
echo.

REM Install dependencies
echo Installing dependencies...
call npm install
if errorlevel 1 (
    echo ❌ Failed to install dependencies
    exit /b 1
)
echo ✅ Dependencies installed
echo.

REM Validate CI/CD files
echo Validating CI/CD configuration files...

set MISSING_FILES=

if not exist ".github\workflows\ci-cd.yml" set MISSING_FILES=!MISSING_FILES! .github\workflows\ci-cd.yml
if not exist ".github\workflows\hotfix-deployment.yml" set MISSING_FILES=!MISSING_FILES! .github\workflows\hotfix-deployment.yml
if not exist ".github\workflows\database-migration.yml" set MISSING_FILES=!MISSING_FILES! .github\workflows\database-migration.yml
if not exist ".gitlab-ci.yml" set MISSING_FILES=!MISSING_FILES! .gitlab-ci.yml
if not exist "docker\Dockerfile.api" set MISSING_FILES=!MISSING_FILES! docker\Dockerfile.api
if not exist "docker\Dockerfile.coi" set MISSING_FILES=!MISSING_FILES! docker\Dockerfile.coi
if not exist "docker\Dockerfile.dashboard" set MISSING_FILES=!MISSING_FILES! docker\Dockerfile.dashboard
if not exist "k8s\staging\deployment.yaml" set MISSING_FILES=!MISSING_FILES! k8s\staging\deployment.yaml
if not exist "k8s\jobs\migration-job.yaml" set MISSING_FILES=!MISSING_FILES! k8s\jobs\migration-job.yaml
if not exist "scripts\deploy.sh" set MISSING_FILES=!MISSING_FILES! scripts\deploy.sh
if not exist "scripts\mobile-build.sh" set MISSING_FILES=!MISSING_FILES! scripts\mobile-build.sh

if not "!MISSING_FILES!"=="" (
    echo ⚠️  Missing CI/CD files:
    echo !MISSING_FILES!
    echo    Run the CI/CD creation script first
) else (
    echo ✅ CI/CD files validation passed
)
echo.

REM Setup local development
echo Setting up local development environment...

if not exist ".env.local" (
    echo Creating .env.local file...
    (
        echo # Local Development Environment
        echo NODE_ENV=development
        echo DATABASE_URL=postgresql://postgres:password@localhost:5432/apent_dev
        echo REDIS_URL=redis://localhost:6379
        echo JWT_SECRET=your-local-jwt-secret-key
        echo ENCRYPTION_KEY=your-local-encryption-key
        echo.
        echo # Service URLs
        echo API_URL=http://localhost:3000
        echo COI_SERVICE_URL=http://localhost:3002
        echo CRM_SERVICE_URL=http://localhost:3003
        echo FINANCE_SERVICE_URL=http://localhost:3004
        echo INCENTIVE_SERVICE_URL=http://localhost:3005
        echo.
        echo # External APIs ^(use test/sandbox values^)
        echo TALLY_API_URL=https://sandbox-tally-api.com
        echo BANK_API_URL=https://sandbox-bank-api.com
        echo SMS_API_KEY=test-sms-api-key
        echo EMAIL_API_KEY=test-email-api-key
    ) > .env.local
    echo ✅ Created .env.local file
    echo ⚠️  Please update .env.local with your actual values
) else (
    echo ℹ️  .env.local already exists
)
echo.

REM Setup GitHub Actions secrets template
echo Creating GitHub Actions secrets template...

if not exist ".github" mkdir .github

(
    echo # GitHub Actions Secrets Configuration Template
    echo # Copy these to: Repository -^> Settings -^> Secrets and Variables -^> Actions
    echo.
    echo # AWS Configuration
    echo AWS_ACCESS_KEY_ID=your-aws-access-key
    echo AWS_SECRET_ACCESS_KEY=your-aws-secret-key
    echo AWS_REGION=us-west-2
    echo.
    echo # Database URLs
    echo STAGING_DATABASE_URL=postgresql://user:pass@staging-db:5432/apent_staging
    echo PRODUCTION_DATABASE_URL=postgresql://user:pass@production-db:5432/apent_production
    echo.
    echo # Redis URLs
    echo STAGING_REDIS_URL=redis://staging-redis:6379
    echo PRODUCTION_REDIS_URL=redis://production-redis:6379
    echo.
    echo # JWT Secrets ^(use different values for each environment^)
    echo STAGING_JWT_SECRET=staging-jwt-secret-key
    echo PRODUCTION_JWT_SECRET=production-jwt-secret-key
    echo.
    echo # Encryption Keys
    echo STAGING_ENCRYPTION_KEY=staging-encryption-key
    echo PRODUCTION_ENCRYPTION_KEY=production-encryption-key
    echo.
    echo # Docker Registry
    echo DOCKER_REGISTRY=your-registry.com
    echo DOCKER_USERNAME=your-username
    echo DOCKER_PASSWORD=your-password
    echo.
    echo # Kubernetes Configuration
    echo KUBE_CONFIG_STAGING=base64-encoded-kubeconfig-staging
    echo KUBE_CONFIG_PRODUCTION=base64-encoded-kubeconfig-production
    echo.
    echo # Notification Webhooks
    echo SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
    echo TEAMS_WEBHOOK_URL=https://hooks.office.com/...
    echo.
    echo # Mobile App Store
    echo GOOGLE_PLAY_SERVICE_ACCOUNT=base64-encoded-service-account-json
    echo APPLE_APP_STORE_KEY_ID=your-app-store-key-id
    echo APPLE_APP_STORE_PRIVATE_KEY=base64-encoded-private-key
    echo.
    echo # External API Keys ^(use production values^)
    echo TALLY_API_URL=https://api.tallysolutions.com
    echo TALLY_API_KEY=your-tally-api-key
    echo BANK_API_URL=https://api.bankofbaroda.com
    echo BANK_API_KEY=your-bank-api-key
    echo SMS_API_KEY=your-sms-api-key
    echo EMAIL_API_KEY=your-email-api-key
) > .github\secrets-template.txt

echo ✅ Created GitHub secrets template at .github\secrets-template.txt
echo.

REM Setup Kubernetes namespaces
if "!KUBECTL_AVAILABLE!"=="true" (
    echo Setting up Kubernetes namespaces...
    kubectl cluster-info >nul 2>&1
    if not errorlevel 1 (
        kubectl create namespace apent-staging --dry-run=client -o yaml | kubectl apply -f - >nul 2>&1
        kubectl create namespace apent-production --dry-run=client -o yaml | kubectl apply -f - >nul 2>&1
        
        kubectl label namespace apent-staging environment=staging --overwrite >nul 2>&1
        kubectl label namespace apent-production environment=production --overwrite >nul 2>&1
        
        echo ✅ Kubernetes namespaces created and labeled
    ) else (
        echo ⚠️  Kubernetes cluster not configured, skipping namespace setup
        echo    Configure kubectl to connect to your cluster, then run:
        echo    kubectl create namespace apent-staging
        echo    kubectl create namespace apent-production
    )
) else (
    echo ℹ️  kubectl not available, skipping Kubernetes setup
)
echo.

REM Test Docker builds
if "!DOCKER_AVAILABLE!"=="true" (
    echo Testing Docker builds...
    
    docker build -f docker\Dockerfile.api -t apent-api:test . >nul 2>&1
    if not errorlevel 1 (
        echo ✅ API Docker build test passed
        docker rmi apent-api:test >nul 2>&1
    ) else (
        echo ❌ API Docker build failed
    )
    
    docker build -f docker\Dockerfile.coi -t apent-coi:test . >nul 2>&1
    if not errorlevel 1 (
        echo ✅ COI Docker build test passed
        docker rmi apent-coi:test >nul 2>&1
    ) else (
        echo ❌ COI Docker build failed
    )
    
    docker build -f docker\Dockerfile.dashboard -t apent-dashboard:test . >nul 2>&1
    if not errorlevel 1 (
        echo ✅ Dashboard Docker build test passed
        docker rmi apent-dashboard:test >nul 2>&1
    ) else (
        echo ❌ Dashboard Docker build failed
    )
    echo.
) else (
    echo ℹ️  Docker not available, skipping Docker build tests
    echo.
)

REM Run tests
echo Running test suite...

call npm run lint >nul 2>&1
if not errorlevel 1 (
    echo ✅ Linting passed
) else (
    echo ⚠️  Linting issues found - run 'npm run lint' to see details
)

call npm run type-check >nul 2>&1
if not errorlevel 1 (
    echo ✅ Type checking passed
) else (
    echo ⚠️  Type checking issues found - run 'npm run type-check' to see details
)

call npm run test:unit >nul 2>&1
if not errorlevel 1 (
    echo ✅ Unit tests passed
) else (
    echo ⚠️  Unit test issues found - run 'npm run test:unit' to see details
)

echo.
echo 🎉 APEnt CI/CD Setup Complete!
echo ===============================
echo.
echo ✅ Your CI/CD pipeline is ready to use!
echo.
echo ℹ️  Next steps:
echo 1. Configure secrets using .github\secrets-template.txt
echo 2. Push to 'develop' branch to test staging deployment
echo 3. Create a pull request to test the full pipeline
echo 4. Push to 'main' branch for production deployment
echo.
echo ℹ️  For more information, see docs\CI-CD-SETUP.md
echo.

pause
