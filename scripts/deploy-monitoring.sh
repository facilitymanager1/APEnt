#!/bin/bash

# APEnt Monitoring Stack Deployment Script
# Deploys Prometheus, Grafana, Loki, and all exporters

set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
MONITORING_COMPOSE_FILE="$PROJECT_ROOT/docker-compose.monitoring.yml"
MAIN_COMPOSE_FILE="$PROJECT_ROOT/docker-compose.yml"
ENV_FILE="$PROJECT_ROOT/docker-compose.env"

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

# Check if running as root (for Docker socket access)
check_docker_access() {
    if ! docker info > /dev/null 2>&1; then
        log_error "Cannot access Docker. Please ensure Docker is running and you have appropriate permissions."
        exit 1
    fi
    log_success "Docker access verified"
}

# Check required files
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    local required_files=(
        "$MONITORING_COMPOSE_FILE"
        "$ENV_FILE"
        "$PROJECT_ROOT/monitoring/prometheus/prometheus.yml"
        "$PROJECT_ROOT/monitoring/prometheus/alerts/critical.yml"
        "$PROJECT_ROOT/monitoring/grafana/grafana.ini"
        "$PROJECT_ROOT/monitoring/loki/loki.yml"
        "$PROJECT_ROOT/monitoring/alertmanager/alertmanager.yml"
    )
    
    for file in "${required_files[@]}"; do
        if [[ ! -f "$file" ]]; then
            log_error "Required file missing: $file"
            exit 1
        fi
    done
    
    log_success "All prerequisite files found"
}

# Create necessary directories
setup_directories() {
    log_info "Setting up monitoring directories..."
    
    local directories=(
        "$PROJECT_ROOT/logs"
        "$PROJECT_ROOT/monitoring/data/prometheus"
        "$PROJECT_ROOT/monitoring/data/grafana"
        "$PROJECT_ROOT/monitoring/data/loki"
        "$PROJECT_ROOT/monitoring/data/alertmanager"
    )
    
    for dir in "${directories[@]}"; do
        mkdir -p "$dir"
        # Set appropriate permissions for monitoring data
        chmod 755 "$dir"
    done
    
    log_success "Monitoring directories created"
}

# Validate environment variables
validate_environment() {
    log_info "Validating environment configuration..."
    
    if [[ ! -f "$ENV_FILE" ]]; then
        log_error "Environment file not found: $ENV_FILE"
        exit 1
    fi
    
    # Source environment file
    source "$ENV_FILE"
    
    # Check critical environment variables
    local required_vars=(
        "POSTGRES_PASSWORD"
        "REDIS_PASSWORD"
        "REDIS_QUEUE_PASSWORD"
    )
    
    for var in "${required_vars[@]}"; do
        if [[ -z "${!var:-}" ]]; then
            log_warning "Environment variable $var is not set. Using default values."
        fi
    done
    
    log_success "Environment validation completed"
}

# Start core services first
start_core_services() {
    log_info "Starting core APEnt services..."
    
    # Start the main application stack first
    docker-compose -f "$MAIN_COMPOSE_FILE" --env-file "$ENV_FILE" up -d \
        postgres-primary postgres-replica redis-service redis-queue-service
    
    # Wait for core services to be healthy
    log_info "Waiting for core services to be healthy..."
    local max_attempts=30
    local attempt=1
    
    while [[ $attempt -le $max_attempts ]]; do
        if docker-compose -f "$MAIN_COMPOSE_FILE" ps | grep -E "(postgres-primary|redis-service)" | grep -q "healthy\|Up"; then
            log_success "Core services are healthy"
            break
        fi
        
        if [[ $attempt -eq $max_attempts ]]; then
            log_error "Core services failed to become healthy within timeout"
            exit 1
        fi
        
        log_info "Attempt $attempt/$max_attempts - waiting for services..."
        sleep 10
        ((attempt++))
    done
}

# Deploy monitoring stack
deploy_monitoring_stack() {
    log_info "Deploying monitoring stack..."
    
    # Pull latest images
    log_info "Pulling latest monitoring images..."
    docker-compose -f "$MONITORING_COMPOSE_FILE" --env-file "$ENV_FILE" pull
    
    # Start monitoring services
    log_info "Starting monitoring services..."
    docker-compose -f "$MONITORING_COMPOSE_FILE" --env-file "$ENV_FILE" up -d
    
    log_success "Monitoring stack deployed"
}

# Verify monitoring services
verify_monitoring_services() {
    log_info "Verifying monitoring services..."
    
    local services=(
        "prometheus:9090"
        "grafana:3000"
        "loki:3100"
        "alertmanager:9093"
    )
    
    local max_attempts=20
    
    for service in "${services[@]}"; do
        local name="${service%:*}"
        local port="${service#*:}"
        local attempt=1
        
        log_info "Checking $name service..."
        
        while [[ $attempt -le $max_attempts ]]; do
            if curl -sf "http://localhost:$port" > /dev/null 2>&1; then
                log_success "$name is responding on port $port"
                break
            fi
            
            if [[ $attempt -eq $max_attempts ]]; then
                log_warning "$name is not responding on port $port (this may be normal during startup)"
                break
            fi
            
            sleep 5
            ((attempt++))
        done
    done
}

# Configure Grafana datasources and dashboards
configure_grafana() {
    log_info "Configuring Grafana..."
    
    # Wait for Grafana to be fully ready
    local max_attempts=30
    local attempt=1
    
    while [[ $attempt -le $max_attempts ]]; do
        if curl -sf http://localhost:3000/api/health > /dev/null 2>&1; then
            log_success "Grafana is ready"
            break
        fi
        
        if [[ $attempt -eq $max_attempts ]]; then
            log_warning "Grafana health check timeout - continuing anyway"
            break
        fi
        
        sleep 5
        ((attempt++))
    done
    
    # Grafana is configured via provisioning files, so no additional setup needed
    log_info "Grafana configuration completed via provisioning"
}

# Display service URLs and credentials
display_service_info() {
    log_info "Deployment completed successfully!"
    echo
    echo "=== APEnt Monitoring Services ==="
    echo
    echo "🔍 Prometheus (Metrics):"
    echo "   URL: http://localhost:9090"
    echo "   Targets: http://localhost:9090/targets"
    echo
    echo "📊 Grafana (Dashboards):"
    echo "   URL: http://localhost:3000"
    echo "   Username: admin"
    echo "   Password: admin123 (change in production)"
    echo
    echo "📝 Loki (Logs):"
    echo "   URL: http://localhost:3100"
    echo "   Ready: http://localhost:3100/ready"
    echo
    echo "🚨 AlertManager (Alerts):"
    echo "   URL: http://localhost:9093"
    echo "   Status: http://localhost:9093/#/status"
    echo
    echo "📈 Additional Exporters:"
    echo "   Node Exporter: http://localhost:9100"
    echo "   cAdvisor: http://localhost:8080"
    echo "   PostgreSQL (Primary): http://localhost:9187"
    echo "   PostgreSQL (Replica): http://localhost:9188"
    echo "   Redis (Cache): http://localhost:9121"
    echo "   Redis (Queue): http://localhost:9122"
    echo
    echo "=== Next Steps ==="
    echo "1. Access Grafana and explore the APEnt dashboards"
    echo "2. Configure AlertManager notifications in production"
    echo "3. Set up log retention policies in Loki"
    echo "4. Monitor service health and performance"
    echo
}

# Cleanup function
cleanup_on_exit() {
    if [[ $? -ne 0 ]]; then
        log_error "Deployment failed. Check the logs above for details."
        echo
        echo "To troubleshoot:"
        echo "1. Check Docker logs: docker-compose -f $MONITORING_COMPOSE_FILE logs"
        echo "2. Verify service status: docker-compose -f $MONITORING_COMPOSE_FILE ps"
        echo "3. Check configuration files in monitoring/ directory"
    fi
}

# Main deployment function
main() {
    trap cleanup_on_exit EXIT
    
    log_info "Starting APEnt Monitoring Stack Deployment"
    echo "======================================================"
    
    check_docker_access
    check_prerequisites
    validate_environment
    setup_directories
    start_core_services
    deploy_monitoring_stack
    verify_monitoring_services
    configure_grafana
    display_service_info
    
    log_success "APEnt monitoring stack deployment completed!"
}

# Help function
show_help() {
    echo "APEnt Monitoring Stack Deployment Script"
    echo
    echo "Usage: $0 [options]"
    echo
    echo "Options:"
    echo "  -h, --help     Show this help message"
    echo "  --stop         Stop all monitoring services"
    echo "  --restart      Restart all monitoring services"
    echo "  --status       Show status of monitoring services"
    echo "  --logs         Show logs from monitoring services"
    echo
    echo "Examples:"
    echo "  $0                 # Deploy monitoring stack"
    echo "  $0 --stop          # Stop monitoring services"
    echo "  $0 --status        # Check service status"
}

# Handle command line arguments
case "${1:-}" in
    --stop)
        log_info "Stopping monitoring services..."
        docker-compose -f "$MONITORING_COMPOSE_FILE" down
        log_success "Monitoring services stopped"
        ;;
    --restart)
        log_info "Restarting monitoring services..."
        docker-compose -f "$MONITORING_COMPOSE_FILE" restart
        log_success "Monitoring services restarted"
        ;;
    --status)
        echo "=== Monitoring Services Status ==="
        docker-compose -f "$MONITORING_COMPOSE_FILE" ps
        ;;
    --logs)
        docker-compose -f "$MONITORING_COMPOSE_FILE" logs -f
        ;;
    -h|--help)
        show_help
        ;;
    "")
        main
        ;;
    *)
        log_error "Unknown option: $1"
        show_help
        exit 1
        ;;
esac
