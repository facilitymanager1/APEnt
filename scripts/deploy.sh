#!/bin/bash

# APEnt CI/CD Helper Scripts
# Deploy script with environment validation and rollback capabilities

set -e

# Default values
ENVIRONMENT="staging"
SERVICES="all"
DRY_RUN=false
SKIP_TESTS=false
ROLLBACK=false
BACKUP_DB=false

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Usage function
usage() {
    cat << EOF
Usage: $0 [OPTIONS]

Deploy APEnt services to specified environment

OPTIONS:
    -e, --environment ENVIRONMENT    Target environment (staging|production) [default: staging]
    -s, --services SERVICES         Comma-separated list of services to deploy [default: all]
    -d, --dry-run                   Preview deployment without applying changes
    -t, --skip-tests               Skip running tests before deployment
    -r, --rollback                 Rollback to previous deployment
    -b, --backup-db                Create database backup before deployment (production only)
    -h, --help                     Show this help message

EXAMPLES:
    $0 --environment staging --services api,coi
    $0 --environment production --backup-db
    $0 --environment staging --dry-run
    $0 --rollback --environment production

EOF
}

# Parse command line arguments
parse_args() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            -e|--environment)
                ENVIRONMENT="$2"
                shift 2
                ;;
            -s|--services)
                SERVICES="$2"
                shift 2
                ;;
            -d|--dry-run)
                DRY_RUN=true
                shift
                ;;
            -t|--skip-tests)
                SKIP_TESTS=true
                shift
                ;;
            -r|--rollback)
                ROLLBACK=true
                shift
                ;;
            -b|--backup-db)
                BACKUP_DB=true
                shift
                ;;
            -h|--help)
                usage
                exit 0
                ;;
            *)
                log_error "Unknown option: $1"
                usage
                exit 1
                ;;
        esac
    done
}

# Validate environment
validate_environment() {
    if [[ ! "$ENVIRONMENT" =~ ^(staging|production)$ ]]; then
        log_error "Invalid environment: $ENVIRONMENT. Must be 'staging' or 'production'"
        exit 1
    fi
    
    log_info "Deploying to environment: $ENVIRONMENT"
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check required tools
    local required_tools=("kubectl" "docker" "git" "jq")
    for tool in "${required_tools[@]}"; do
        if ! command -v $tool &> /dev/null; then
            log_error "$tool is not installed"
            exit 1
        fi
    done
    
    # Check kubectl connection
    if ! kubectl cluster-info &> /dev/null; then
        log_error "Unable to connect to Kubernetes cluster"
        exit 1
    fi
    
    # Check Docker daemon
    if ! docker info &> /dev/null; then
        log_error "Docker daemon is not running"
        exit 1
    fi
    
    log_success "Prerequisites check passed"
}

# Run tests
run_tests() {
    if [[ "$SKIP_TESTS" == true ]]; then
        log_warning "Skipping tests as requested"
        return
    fi
    
    log_info "Running tests..."
    
    if [[ "$SERVICES" == "all" ]]; then
        npm run test
    else
        IFS=',' read -ra SERVICE_ARRAY <<< "$SERVICES"
        for service in "${SERVICE_ARRAY[@]}"; do
            log_info "Testing service: $service"
            if [[ "$service" == "dashboard" ]]; then
                npm run test -w apps/dashboard || true
            else
                npm run test -w apps/services/$service
            fi
        done
    fi
    
    log_success "Tests completed"
}

# Build Docker images
build_images() {
    log_info "Building Docker images..."
    
    local services_to_build=()
    if [[ "$SERVICES" == "all" ]]; then
        services_to_build=("api" "coi" "crm" "finance" "incentive" "inventory" "procurement" "audit" "reports" "dashboard")
    else
        IFS=',' read -ra services_to_build <<< "$SERVICES"
    fi
    
    for service in "${services_to_build[@]}"; do
        if [[ -f "docker/Dockerfile.$service" ]]; then
            log_info "Building $service image..."
            
            local image_tag="ghcr.io/${GITHUB_REPOSITORY:-apent}/$service:$(git rev-parse HEAD)"
            
            if [[ "$DRY_RUN" == true ]]; then
                log_info "[DRY RUN] Would build: docker build -f docker/Dockerfile.$service -t $image_tag ."
            else
                docker build -f docker/Dockerfile.$service -t $image_tag .
                docker push $image_tag
                log_success "Built and pushed $service image"
            fi
        else
            log_warning "No Dockerfile found for service: $service"
        fi
    done
}

# Backup database
backup_database() {
    if [[ "$BACKUP_DB" != true ]] || [[ "$ENVIRONMENT" != "production" ]]; then
        return
    fi
    
    log_info "Creating database backup..."
    
    local backup_name="apent-prod-backup-$(date +%Y%m%d-%H%M%S)"
    local database_url="${PRODUCTION_DATABASE_URL}"
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would create backup: $backup_name"
    else
        pg_dump "$database_url" | gzip > "${backup_name}.sql.gz"
        
        # Upload to S3 if available
        if command -v aws &> /dev/null && [[ -n "${AWS_S3_BACKUP_BUCKET}" ]]; then
            aws s3 cp "${backup_name}.sql.gz" "s3://${AWS_S3_BACKUP_BUCKET}/automated/${backup_name}.sql.gz"
            log_success "Backup uploaded to S3: ${backup_name}.sql.gz"
        else
            log_success "Backup created locally: ${backup_name}.sql.gz"
        fi
    fi
}

# Run database migrations
run_migrations() {
    log_info "Running database migrations..."
    
    local namespace="apent-${ENVIRONMENT}"
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would run migrations in namespace: $namespace"
        return
    fi
    
    # Apply migration job
    envsubst < k8s/jobs/migration-job.yaml | kubectl apply -f -
    
    # Wait for completion
    if kubectl wait --for=condition=complete job/db-migration --timeout=300s -n $namespace; then
        log_success "Database migrations completed"
    else
        log_error "Database migrations failed"
        kubectl logs job/db-migration -n $namespace
        exit 1
    fi
}

# Deploy services
deploy_services() {
    log_info "Deploying services to $ENVIRONMENT..."
    
    local namespace="apent-${ENVIRONMENT}"
    local manifest_file="k8s/${ENVIRONMENT}/deployment.yaml"
    
    if [[ ! -f "$manifest_file" ]]; then
        log_error "Deployment manifest not found: $manifest_file"
        exit 1
    fi
    
    # Set environment variables for templating
    export GITHUB_REPOSITORY="${GITHUB_REPOSITORY:-apent}"
    export IMAGE_TAG="$(git rev-parse HEAD)"
    export NAMESPACE="$namespace"
    
    # Set environment-specific secrets
    case $ENVIRONMENT in
        staging)
            export DATABASE_URL="${STAGING_DATABASE_URL}"
            export REDIS_URL="${STAGING_REDIS_URL}"
            export JWT_SECRET="${STAGING_JWT_SECRET}"
            export API_KEY="${STAGING_API_KEY}"
            ;;
        production)
            export DATABASE_URL="${PRODUCTION_DATABASE_URL}"
            export REDIS_URL="${PRODUCTION_REDIS_URL}"
            export JWT_SECRET="${PRODUCTION_JWT_SECRET}"
            export API_KEY="${PRODUCTION_API_KEY}"
            ;;
    esac
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would deploy to namespace: $namespace"
        log_info "[DRY RUN] Would use image tag: $IMAGE_TAG"
        return
    fi
    
    # Apply manifests
    envsubst < "$manifest_file" | kubectl apply -f -
    
    # Wait for deployments to complete
    local deployments=("apent-api" "apent-coi" "apent-dashboard")
    for deployment in "${deployments[@]}"; do
        if kubectl get deployment "$deployment" -n "$namespace" &> /dev/null; then
            log_info "Waiting for $deployment to be ready..."
            kubectl rollout status "deployment/$deployment" -n "$namespace" --timeout=600s
        fi
    done
    
    log_success "Services deployed successfully"
}

# Rollback deployment
rollback_deployment() {
    if [[ "$ROLLBACK" != true ]]; then
        return
    fi
    
    log_info "Rolling back deployment in $ENVIRONMENT..."
    
    local namespace="apent-${ENVIRONMENT}"
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would rollback deployments in namespace: $namespace"
        return
    fi
    
    local deployments=("apent-api" "apent-coi" "apent-dashboard")
    for deployment in "${deployments[@]}"; do
        if kubectl get deployment "$deployment" -n "$namespace" &> /dev/null; then
            log_info "Rolling back $deployment..."
            kubectl rollout undo "deployment/$deployment" -n "$namespace"
            kubectl rollout status "deployment/$deployment" -n "$namespace" --timeout=300s
        fi
    done
    
    log_success "Rollback completed"
}

# Health check
health_check() {
    if [[ "$DRY_RUN" == true ]] || [[ "$ROLLBACK" == true ]]; then
        return
    fi
    
    log_info "Performing health checks..."
    
    local base_url
    case $ENVIRONMENT in
        staging)
            base_url="https://staging-api.apent.com"
            ;;
        production)
            base_url="https://api.apent.com"
            ;;
    esac
    
    # Wait a bit for services to be ready
    sleep 30
    
    # Check API health
    if curl -f "$base_url/health" &> /dev/null; then
        log_success "API health check passed"
    else
        log_error "API health check failed"
        exit 1
    fi
    
    # Check COI service health
    if curl -f "$base_url/api/coi/health" &> /dev/null; then
        log_success "COI service health check passed"
    else
        log_warning "COI service health check failed"
    fi
}

# Send notification
send_notification() {
    local status=$1
    local color
    local emoji
    
    case $status in
        success)
            color="good"
            emoji="✅"
            ;;
        failure)
            color="danger"
            emoji="❌"
            ;;
        warning)
            color="warning"
            emoji="⚠️"
            ;;
    esac
    
    if [[ -n "${SLACK_WEBHOOK_URL}" ]]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{
                \"text\":\"$emoji APEnt Deployment $status\",
                \"attachments\":[{
                    \"color\":\"$color\",
                    \"fields\":[
                        {\"title\":\"Environment\",\"value\":\"$ENVIRONMENT\",\"short\":true},
                        {\"title\":\"Services\",\"value\":\"$SERVICES\",\"short\":true},
                        {\"title\":\"Commit\",\"value\":\"$(git rev-parse --short HEAD)\",\"short\":true},
                        {\"title\":\"Deployer\",\"value\":\"$USER\",\"short\":true}
                    ]
                }]
            }" \
            "$SLACK_WEBHOOK_URL" &> /dev/null || true
    fi
}

# Main function
main() {
    log_info "Starting APEnt deployment script"
    
    parse_args "$@"
    validate_environment
    check_prerequisites
    
    if [[ "$ROLLBACK" == true ]]; then
        rollback_deployment
        send_notification "success"
        log_success "Rollback completed successfully"
        exit 0
    fi
    
    run_tests
    build_images
    backup_database
    run_migrations
    deploy_services
    health_check
    
    send_notification "success"
    log_success "Deployment completed successfully"
}

# Trap errors and send failure notification
trap 'send_notification "failure"; log_error "Deployment failed"' ERR

# Run main function
main "$@"
