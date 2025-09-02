#!/bin/bash
# APEnt Disaster Recovery Assessment Script
# Quickly assesses system status during an emergency

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-apent_production}"
DB_USER="${DB_USER:-postgres}"
BACKUP_BASE_DIR="${BACKUP_BASE_DIR:-/var/backups/apent-postgresql}"

# Assessment results
CRITICAL_ISSUES=()
WARNINGS=()
OK_STATUS=()

print_status() {
    local status="$1"
    local message="$2"
    
    case "$status" in
        "OK")
            echo -e "✅ ${GREEN}OK${NC}: $message"
            OK_STATUS+=("$message")
            ;;
        "WARNING")
            echo -e "⚠️  ${YELLOW}WARNING${NC}: $message"
            WARNINGS+=("$message")
            ;;
        "CRITICAL")
            echo -e "🚨 ${RED}CRITICAL${NC}: $message"
            CRITICAL_ISSUES+=("$message")
            ;;
    esac
}

# Check database connectivity
check_database_connectivity() {
    echo "🔍 Checking database connectivity..."
    
    if ping -c 1 -W 5 "$DB_HOST" >/dev/null 2>&1; then
        print_status "OK" "Database host $DB_HOST is reachable"
        
        if nc -z "$DB_HOST" "$DB_PORT" 2>/dev/null; then
            print_status "OK" "Database port $DB_PORT is open"
            
            if PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "SELECT 1;" >/dev/null 2>&1; then
                print_status "OK" "Database connection successful"
                
                # Check database status
                local db_status=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "SELECT CASE WHEN pg_is_in_recovery() THEN 'RECOVERY' ELSE 'ACTIVE' END;" 2>/dev/null | tr -d ' ')
                if [[ "$db_status" == "ACTIVE" ]]; then
                    print_status "OK" "Database is active and accepting connections"
                else
                    print_status "WARNING" "Database is in recovery mode"
                fi
            else
                print_status "CRITICAL" "Cannot connect to database $DB_NAME"
            fi
        else
            print_status "CRITICAL" "Database port $DB_PORT is not accessible"
        fi
    else
        print_status "CRITICAL" "Database host $DB_HOST is unreachable"
    fi
}

# Check system resources
check_system_resources() {
    echo "🔍 Checking system resources..."
    
    # Disk space
    local disk_usage=$(df / | awk 'NR==2{print $5}' | sed 's/%//')
    if [[ $disk_usage -lt 80 ]]; then
        print_status "OK" "Disk usage: ${disk_usage}%"
    elif [[ $disk_usage -lt 95 ]]; then
        print_status "WARNING" "Disk usage high: ${disk_usage}%"
    else
        print_status "CRITICAL" "Disk usage critical: ${disk_usage}%"
    fi
    
    # Memory usage
    local mem_usage=$(free | awk 'NR==2{printf "%.0f", $3*100/$2}')
    if [[ $mem_usage -lt 80 ]]; then
        print_status "OK" "Memory usage: ${mem_usage}%"
    elif [[ $mem_usage -lt 95 ]]; then
        print_status "WARNING" "Memory usage high: ${mem_usage}%"
    else
        print_status "CRITICAL" "Memory usage critical: ${mem_usage}%"
    fi
    
    # Load average
    local load_avg=$(uptime | awk -F'load average:' '{print $2}' | awk '{print $1}' | sed 's/,//')
    local cpu_cores=$(nproc)
    local load_threshold=$(echo "$cpu_cores * 0.8" | bc -l)
    
    if (( $(echo "$load_avg < $load_threshold" | bc -l) )); then
        print_status "OK" "Load average: $load_avg (${cpu_cores} cores)"
    else
        print_status "WARNING" "Load average high: $load_avg (${cpu_cores} cores)"
    fi
}

# Check backup availability
check_backup_availability() {
    echo "🔍 Checking backup availability..."
    
    if [[ -d "$BACKUP_BASE_DIR" ]]; then
        print_status "OK" "Backup directory exists: $BACKUP_BASE_DIR"
        
        # Check for recent full backups
        local recent_full_backups=$(find "$BACKUP_BASE_DIR/full" -name "apent_full_*.sql*" -mtime -1 2>/dev/null | wc -l)
        if [[ $recent_full_backups -gt 0 ]]; then
            print_status "OK" "Recent full backup available (last 24h): $recent_full_backups files"
        else
            local any_full_backups=$(find "$BACKUP_BASE_DIR/full" -name "apent_full_*.sql*" 2>/dev/null | wc -l)
            if [[ $any_full_backups -gt 0 ]]; then
                print_status "WARNING" "No recent full backups (>24h old), but $any_full_backups backups exist"
            else
                print_status "CRITICAL" "No full backups found"
            fi
        fi
        
        # Check WAL availability
        if [[ -d "$BACKUP_BASE_DIR/wal" ]]; then
            local wal_files=$(find "$BACKUP_BASE_DIR/wal" -name "*.wal" 2>/dev/null | wc -l)
            if [[ $wal_files -gt 0 ]]; then
                print_status "OK" "WAL files available: $wal_files"
            else
                print_status "WARNING" "No WAL files found"
            fi
        else
            print_status "WARNING" "WAL backup directory not found"
        fi
    else
        print_status "CRITICAL" "Backup directory not found: $BACKUP_BASE_DIR"
    fi
}

# Check service status
check_service_status() {
    echo "🔍 Checking APEnt services..."
    
    local services=("postgresql" "redis" "nginx")
    
    for service in "${services[@]}"; do
        if systemctl is-active "$service" >/dev/null 2>&1; then
            print_status "OK" "Service $service is running"
        else
            if systemctl is-enabled "$service" >/dev/null 2>&1; then
                print_status "CRITICAL" "Service $service is stopped (but enabled)"
            else
                print_status "WARNING" "Service $service is not configured"
            fi
        fi
    done
    
    # Check Docker services if applicable
    if command -v docker >/dev/null 2>&1; then
        local docker_containers=$(docker ps --filter "name=apent" --format "table {{.Names}}\t{{.Status}}" 2>/dev/null | tail -n +2 | wc -l)
        if [[ $docker_containers -gt 0 ]]; then
            print_status "OK" "Docker containers running: $docker_containers"
        else
            print_status "WARNING" "No APEnt Docker containers running"
        fi
    fi
}

# Check network connectivity
check_network_connectivity() {
    echo "🔍 Checking network connectivity..."
    
    # Internet connectivity
    if ping -c 1 -W 5 8.8.8.8 >/dev/null 2>&1; then
        print_status "OK" "Internet connectivity available"
    else
        print_status "WARNING" "No internet connectivity"
    fi
    
    # AWS S3 connectivity (if configured)
    if [[ -n "${S3_BUCKET:-}" ]] && command -v aws >/dev/null 2>&1; then
        if aws s3 ls "s3://$S3_BUCKET" >/dev/null 2>&1; then
            print_status "OK" "S3 backup storage accessible"
        else
            print_status "WARNING" "S3 backup storage not accessible"
        fi
    fi
    
    # DNS resolution
    if nslookup google.com >/dev/null 2>&1; then
        print_status "OK" "DNS resolution working"
    else
        print_status "WARNING" "DNS resolution issues"
    fi
}

# Check recent errors
check_recent_errors() {
    echo "🔍 Checking recent errors..."
    
    # PostgreSQL errors
    if [[ -f "/var/log/postgresql/postgresql.log" ]]; then
        local pg_errors=$(tail -n 100 /var/log/postgresql/postgresql.log | grep -i error | wc -l)
        if [[ $pg_errors -eq 0 ]]; then
            print_status "OK" "No recent PostgreSQL errors"
        elif [[ $pg_errors -lt 5 ]]; then
            print_status "WARNING" "Few PostgreSQL errors found: $pg_errors"
        else
            print_status "CRITICAL" "Many PostgreSQL errors found: $pg_errors"
        fi
    fi
    
    # System errors
    local sys_errors=$(journalctl --since "1 hour ago" --priority=err | wc -l)
    if [[ $sys_errors -eq 0 ]]; then
        print_status "OK" "No recent system errors"
    elif [[ $sys_errors -lt 10 ]]; then
        print_status "WARNING" "Some system errors found: $sys_errors"
    else
        print_status "CRITICAL" "Many system errors found: $sys_errors"
    fi
}

# Estimate recovery time
estimate_recovery_time() {
    echo "🔍 Estimating recovery time..."
    
    if [[ -d "$BACKUP_BASE_DIR/full" ]]; then
        local latest_backup=$(find "$BACKUP_BASE_DIR/full" -name "apent_full_*.sql*" -type f | sort -r | head -1)
        if [[ -n "$latest_backup" ]]; then
            local backup_size=$(du -m "$latest_backup" | cut -f1)
            local estimated_minutes=$((backup_size / 10))  # Rough estimate: 10MB/minute
            
            if [[ $estimated_minutes -lt 30 ]]; then
                print_status "OK" "Estimated recovery time: $estimated_minutes minutes (backup size: ${backup_size}MB)"
            elif [[ $estimated_minutes -lt 120 ]]; then
                print_status "WARNING" "Estimated recovery time: $estimated_minutes minutes (backup size: ${backup_size}MB)"
            else
                print_status "WARNING" "Estimated recovery time: $estimated_minutes minutes (backup size: ${backup_size}MB) - Consider incremental restore"
            fi
        fi
    fi
}

# Generate assessment summary
generate_summary() {
    echo ""
    echo "════════════════════════════════════════"
    echo "    DISASTER RECOVERY ASSESSMENT SUMMARY"
    echo "════════════════════════════════════════"
    echo ""
    
    echo "🚨 CRITICAL ISSUES: ${#CRITICAL_ISSUES[@]}"
    for issue in "${CRITICAL_ISSUES[@]}"; do
        echo "   - $issue"
    done
    
    echo ""
    echo "⚠️  WARNINGS: ${#WARNINGS[@]}"
    for warning in "${WARNINGS[@]}"; do
        echo "   - $warning"
    done
    
    echo ""
    echo "✅ OK STATUS: ${#OK_STATUS[@]}"
    
    echo ""
    echo "📋 RECOMMENDED ACTIONS:"
    
    if [[ ${#CRITICAL_ISSUES[@]} -gt 0 ]]; then
        echo "   🚨 IMMEDIATE ACTIONS REQUIRED:"
        echo "   1. Address critical issues before proceeding with recovery"
        echo "   2. Contact emergency response team"
        echo "   3. Notify stakeholders of service impact"
        
        if [[ " ${CRITICAL_ISSUES[*]} " =~ "Database" ]]; then
            echo "   4. Begin database recovery procedures immediately"
        fi
    else
        echo "   ✅ No critical issues - system can support recovery operations"
    fi
    
    echo ""
    echo "📞 NEXT STEPS:"
    echo "   1. Run: ./scripts/backup/postgres-restore.sh --dry-run --mode immediate"
    echo "   2. Review: /docs/DISASTER_RECOVERY_PLAYBOOK.md"
    echo "   3. Contact: Emergency Response Team (see playbook)"
    echo ""
    
    # Exit code based on severity
    if [[ ${#CRITICAL_ISSUES[@]} -gt 0 ]]; then
        echo "🚨 Assessment result: CRITICAL - Immediate action required"
        exit 2
    elif [[ ${#WARNINGS[@]} -gt 0 ]]; then
        echo "⚠️  Assessment result: WARNING - Caution advised"
        exit 1
    else
        echo "✅ Assessment result: OK - System ready for recovery if needed"
        exit 0
    fi
}

# Main assessment
main() {
    echo "🚨 APEnt Disaster Recovery Assessment"
    echo "Assessment started at: $(date)"
    echo "Target: $DB_HOST:$DB_PORT/$DB_NAME"
    echo ""
    
    check_database_connectivity
    echo ""
    
    check_system_resources
    echo ""
    
    check_backup_availability
    echo ""
    
    check_service_status
    echo ""
    
    check_network_connectivity
    echo ""
    
    check_recent_errors
    echo ""
    
    estimate_recovery_time
    
    generate_summary
}

# Run assessment
main "$@"
