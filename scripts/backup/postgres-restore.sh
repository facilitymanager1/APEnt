#!/bin/bash
# APEnt PostgreSQL Point-in-Time Recovery (PITR) Script
# Supports recovery from full, incremental backups and WAL replay
# Author: APEnt Platform Team
# Version: 1.0

set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
CONFIG_FILE="${PROJECT_ROOT}/.env"

# Default configuration
BACKUP_BASE_DIR="${BACKUP_BASE_DIR:-/var/backups/apent-postgresql}"
RECOVERY_DIR="${RECOVERY_DIR:-/var/lib/postgresql/recovery}"
TARGET_TIME=""
TARGET_LSN=""
RECOVERY_MODE="immediate"
DRY_RUN=false
VERBOSE=false

# Database settings
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-apent_production}"
DB_USER="${DB_USER:-postgres}"
DB_PASSWORD="${DB_PASSWORD:-}"
PGDATA="${PGDATA:-/var/lib/postgresql/data}"

# Recovery settings
RESTORE_COMMAND=""
RECOVERY_TARGET=""
RECOVERY_TARGET_ACTION="promote"
HOT_STANDBY=true

# Logging
LOG_FILE="${RECOVERY_DIR}/logs/recovery-$(date +%Y%m%d_%H%M%S).log"

# Load environment configuration
load_config() {
    if [[ -f "$CONFIG_FILE" ]]; then
        source "$CONFIG_FILE"
        log_info "Configuration loaded from $CONFIG_FILE"
    fi
}

# Logging functions
log_info() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] INFO: $1" | tee -a "$LOG_FILE"
}

log_warn() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] WARN: $1" | tee -a "$LOG_FILE" >&2
}

log_error() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] ERROR: $1" | tee -a "$LOG_FILE" >&2
}

log_success() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] SUCCESS: $1" | tee -a "$LOG_FILE"
}

# Help function
show_help() {
    cat << EOF
APEnt PostgreSQL Point-in-Time Recovery Script

USAGE:
    $0 [OPTIONS]

OPTIONS:
    -b, --backup-dir DIR      Backup directory (default: $BACKUP_BASE_DIR)
    -r, --recovery-dir DIR    Recovery target directory (default: $RECOVERY_DIR)
    -t, --target-time TIME    Recovery target time (YYYY-MM-DD HH:MM:SS)
    -l, --target-lsn LSN      Recovery target LSN
    -m, --mode MODE           Recovery mode: immediate, time, lsn (default: immediate)
    -d, --database DB         Database name (default: $DB_NAME)
    --pgdata DIR              PostgreSQL data directory (default: $PGDATA)
    --dry-run                 Show what would be done without executing
    -v, --verbose             Enable verbose output
    -h, --help               Show this help

RECOVERY MODES:
    immediate    Recover to end of available WAL
    time         Recover to specific point in time
    lsn          Recover to specific Log Sequence Number

EXAMPLES:
    # Recover to latest available point
    $0 --mode immediate
    
    # Recover to specific time
    $0 --mode time --target-time "2025-08-08 10:30:00"
    
    # Recover to specific LSN
    $0 --mode lsn --target-lsn "0/1234567"
    
    # Test recovery process
    $0 --mode time --target-time "2025-08-08 10:30:00" --dry-run

PREREQUISITES:
    - PostgreSQL server must be stopped
    - Sufficient disk space in recovery directory
    - Access to backup files and WAL archives
    - Proper permissions for PostgreSQL data directory
EOF
}

# Parse command line arguments
parse_args() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            -b|--backup-dir)
                BACKUP_BASE_DIR="$2"
                shift 2
                ;;
            -r|--recovery-dir)
                RECOVERY_DIR="$2"
                shift 2
                ;;
            -t|--target-time)
                TARGET_TIME="$2"
                shift 2
                ;;
            -l|--target-lsn)
                TARGET_LSN="$2"
                shift 2
                ;;
            -m|--mode)
                RECOVERY_MODE="$2"
                shift 2
                ;;
            -d|--database)
                DB_NAME="$2"
                shift 2
                ;;
            --pgdata)
                PGDATA="$2"
                shift 2
                ;;
            --dry-run)
                DRY_RUN=true
                shift
                ;;
            -v|--verbose)
                VERBOSE=true
                shift
                ;;
            -h|--help)
                show_help
                exit 0
                ;;
            *)
                log_error "Unknown option: $1"
                show_help
                exit 1
                ;;
        esac
    done
}

# Validate recovery parameters
validate_parameters() {
    log_info "Validating recovery parameters..."
    
    # Validate recovery mode
    if [[ ! "$RECOVERY_MODE" =~ ^(immediate|time|lsn)$ ]]; then
        log_error "Invalid recovery mode: $RECOVERY_MODE"
        exit 1
    fi
    
    # Validate time-specific parameters
    case "$RECOVERY_MODE" in
        time)
            if [[ -z "$TARGET_TIME" ]]; then
                log_error "Target time required for time-based recovery"
                exit 1
            fi
            # Validate time format
            if ! date -d "$TARGET_TIME" >/dev/null 2>&1; then
                log_error "Invalid target time format: $TARGET_TIME"
                exit 1
            fi
            ;;
        lsn)
            if [[ -z "$TARGET_LSN" ]]; then
                log_error "Target LSN required for LSN-based recovery"
                exit 1
            fi
            # Validate LSN format (basic check)
            if [[ ! "$TARGET_LSN" =~ ^[0-9A-F]+/[0-9A-F]+$ ]]; then
                log_error "Invalid LSN format: $TARGET_LSN. Expected format: 0/1234567"
                exit 1
            fi
            ;;
    esac
    
    # Check backup directory
    if [[ ! -d "$BACKUP_BASE_DIR" ]]; then
        log_error "Backup directory not found: $BACKUP_BASE_DIR"
        exit 1
    fi
    
    log_success "Parameter validation completed"
}

# Setup recovery environment
setup_recovery_environment() {
    log_info "Setting up recovery environment..."
    
    # Create recovery directory structure
    mkdir -p "$RECOVERY_DIR"/{data,wal,logs,config}
    
    # Update log file path
    LOG_FILE="${RECOVERY_DIR}/logs/recovery-$(date +%Y%m%d_%H%M%S).log"
    mkdir -p "$(dirname "$LOG_FILE")"
    
    # Set proper permissions
    chmod 700 "$RECOVERY_DIR"
    
    # Check disk space
    local required_space=1000000  # 1GB in KB
    local available_space=$(df "$RECOVERY_DIR" | awk 'NR==2{print $4}')
    
    if [[ $available_space -lt $required_space ]]; then
        log_warn "Low disk space. Available: ${available_space}KB, Recommended: ${required_space}KB"
    fi
    
    log_success "Recovery environment setup completed"
}

# Find latest full backup
find_latest_backup() {
    log_info "Searching for latest full backup..."
    
    local latest_backup=""
    local backup_metadata=""
    
    # Find the latest full backup based on timestamp
    latest_backup=$(find "$BACKUP_BASE_DIR/full" -name "apent_full_*.sql*" -type f 2>/dev/null | sort -r | head -1)
    
    if [[ -z "$latest_backup" ]]; then
        log_error "No full backup found in $BACKUP_BASE_DIR/full"
        return 1
    fi
    
    # Find corresponding metadata
    local backup_basename=$(basename "$latest_backup" | sed 's/\.[^.]*$//')  # Remove extension
    backup_metadata=$(find "$BACKUP_BASE_DIR/metadata" -name "${backup_basename}.json" -type f 2>/dev/null | head -1)
    
    if [[ -n "$backup_metadata" ]] && [[ -f "$backup_metadata" ]]; then
        local backup_time=$(jq -r '.timestamp' "$backup_metadata")
        local backup_size=$(jq -r '.size' "$backup_metadata")
        log_info "Found backup: $(basename "$latest_backup") (Created: $backup_time, Size: $backup_size)"
    else
        log_info "Found backup: $(basename "$latest_backup") (metadata not available)"
    fi
    
    echo "$latest_backup"
}

# Decrypt backup if needed
decrypt_backup() {
    local backup_file="$1"
    
    if [[ "$backup_file" == *.gpg ]]; then
        log_info "Decrypting backup: $(basename "$backup_file")"
        
        local decrypted_file="${backup_file%.gpg}"
        
        if [[ "$DRY_RUN" == true ]]; then
            log_info "[DRY RUN] Would decrypt: $backup_file to $decrypted_file"
            echo "$decrypted_file"
            return 0
        fi
        
        if gpg --decrypt --quiet --output "$decrypted_file" "$backup_file" 2>/dev/null; then
            log_success "Backup decrypted: $(basename "$decrypted_file")"
            echo "$decrypted_file"
        else
            log_error "Failed to decrypt backup: $(basename "$backup_file")"
            return 1
        fi
    else
        echo "$backup_file"
    fi
}

# Restore base backup
restore_base_backup() {
    local backup_file="$1"
    local target_dir="${RECOVERY_DIR}/data"
    
    log_info "Restoring base backup to: $target_dir"
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would restore backup: $(basename "$backup_file")"
        return 0
    fi
    
    # Clean target directory
    rm -rf "$target_dir"
    mkdir -p "$target_dir"
    
    # Determine restoration method based on backup format
    if [[ "$backup_file" == *.sql ]]; then
        # SQL dump restoration
        log_info "Restoring SQL dump backup..."
        
        # Initialize new database cluster
        if command -v initdb >/dev/null 2>&1; then
            initdb -D "$target_dir" --auth-local=trust --auth-host=md5
        else
            log_error "initdb command not found. Please ensure PostgreSQL is properly installed."
            return 1
        fi
        
        # Start temporary PostgreSQL instance
        local temp_port=54321
        pg_ctl -D "$target_dir" -l "${RECOVERY_DIR}/logs/temp-postgres.log" \
            -o "-p $temp_port" start
        
        # Wait for server to start
        sleep 5
        
        # Create database and restore
        createdb -p $temp_port "$DB_NAME"
        
        if pg_restore -p $temp_port -d "$DB_NAME" --verbose --single-transaction "$backup_file"; then
            log_success "SQL dump restoration completed"
        else
            log_error "SQL dump restoration failed"
            pg_ctl -D "$target_dir" stop
            return 1
        fi
        
        # Stop temporary instance
        pg_ctl -D "$target_dir" stop
        
    else
        # Binary backup restoration (tar format)
        log_info "Restoring binary backup..."
        
        if tar -xzf "$backup_file" -C "$target_dir" --strip-components=1; then
            log_success "Binary backup restoration completed"
        else
            log_error "Binary backup restoration failed"
            return 1
        fi
    fi
    
    # Set proper permissions
    chown -R postgres:postgres "$target_dir" 2>/dev/null || true
    chmod 700 "$target_dir"
    
    return 0
}

# Setup WAL recovery
setup_wal_recovery() {
    local data_dir="${RECOVERY_DIR}/data"
    local wal_dir="${BACKUP_BASE_DIR}/wal"
    local recovery_conf="${data_dir}/postgresql.auto.conf"
    
    log_info "Setting up WAL recovery configuration..."
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would configure WAL recovery"
        return 0
    fi
    
    # Create recovery configuration
    cat > "$recovery_conf" << EOF
# APEnt PostgreSQL Recovery Configuration
# Generated on $(date)

# Archive recovery settings
restore_command = 'cp ${wal_dir}/%f %p'
archive_cleanup_command = 'pg_archivecleanup ${wal_dir} %r'

# Recovery target settings
EOF
    
    case "$RECOVERY_MODE" in
        time)
            echo "recovery_target_time = '$TARGET_TIME'" >> "$recovery_conf"
            RECOVERY_TARGET="time: $TARGET_TIME"
            ;;
        lsn)
            echo "recovery_target_lsn = '$TARGET_LSN'" >> "$recovery_conf"
            RECOVERY_TARGET="LSN: $TARGET_LSN"
            ;;
        immediate)
            echo "recovery_target = 'immediate'" >> "$recovery_conf"
            RECOVERY_TARGET="immediate (end of WAL)"
            ;;
    esac
    
    cat >> "$recovery_conf" << EOF

# Recovery behavior
recovery_target_action = '$RECOVERY_TARGET_ACTION'
hot_standby = $HOT_STANDBY

# Logging
log_destination = 'stderr'
logging_collector = on
log_directory = '${RECOVERY_DIR}/logs'
log_filename = 'postgresql-recovery-%Y-%m-%d.log'
log_min_messages = info
log_line_prefix = '%t [%p]: [%l-1] user=%u,db=%d,app=%a,client=%h '
EOF
    
    # Create recovery signal file
    touch "${data_dir}/recovery.signal"
    
    log_success "WAL recovery configuration completed"
    log_info "Recovery target: $RECOVERY_TARGET"
}

# Start recovery process
start_recovery() {
    local data_dir="${RECOVERY_DIR}/data"
    local recovery_port=54322
    
    log_info "Starting PostgreSQL recovery process..."
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would start PostgreSQL recovery on port $recovery_port"
        return 0
    fi
    
    # Start PostgreSQL in recovery mode
    pg_ctl -D "$data_dir" -l "${RECOVERY_DIR}/logs/postgresql-recovery.log" \
        -o "-p $recovery_port" start
    
    # Monitor recovery progress
    local recovery_start=$(date +%s)
    local timeout=3600  # 1 hour timeout
    
    log_info "Monitoring recovery progress (timeout: ${timeout}s)..."
    
    while true; do
        local current_time=$(date +%s)
        local elapsed=$((current_time - recovery_start))
        
        if [[ $elapsed -gt $timeout ]]; then
            log_error "Recovery timeout reached ($timeout seconds)"
            pg_ctl -D "$data_dir" stop
            return 1
        fi
        
        # Check if recovery is complete
        if pg_isready -p $recovery_port >/dev/null 2>&1; then
            # Check if still in recovery mode
            local in_recovery=$(PGPASSWORD="$DB_PASSWORD" psql -h localhost -p $recovery_port -U "$DB_USER" \
                -d postgres -t -c "SELECT pg_is_in_recovery();" 2>/dev/null | tr -d ' ')
            
            if [[ "$in_recovery" == "f" ]]; then
                log_success "Recovery completed successfully in ${elapsed}s"
                break
            fi
        fi
        
        # Show progress every 30 seconds
        if [[ $((elapsed % 30)) -eq 0 ]]; then
            log_info "Recovery in progress... (${elapsed}s elapsed)"
        fi
        
        sleep 5
    done
    
    # Verify database integrity
    verify_recovery "$recovery_port"
    
    # Stop recovery instance
    pg_ctl -D "$data_dir" stop
    
    return 0
}

# Verify recovery integrity
verify_recovery() {
    local port="$1"
    
    log_info "Verifying recovery integrity..."
    
    local verification_results="${RECOVERY_DIR}/logs/verification-$(date +%Y%m%d_%H%M%S).log"
    
    # Basic connectivity test
    if ! pg_isready -p $port >/dev/null 2>&1; then
        log_error "Database not accessible on port $port"
        return 1
    fi
    
    # Database integrity checks
    {
        echo "# APEnt Database Recovery Verification Report"
        echo "# Generated on $(date)"
        echo ""
        
        # Check database list
        echo "## Available Databases:"
        PGPASSWORD="$DB_PASSWORD" psql -h localhost -p $port -U "$DB_USER" -d postgres \
            -c "SELECT datname FROM pg_database WHERE datname NOT IN ('template0', 'template1');" 2>/dev/null || true
        echo ""
        
        # Check table count in main database
        echo "## Table Count in $DB_NAME:"
        PGPASSWORD="$DB_PASSWORD" psql -h localhost -p $port -U "$DB_USER" -d "$DB_NAME" \
            -c "SELECT schemaname, COUNT(*) as table_count FROM pg_tables WHERE schemaname NOT IN ('information_schema', 'pg_catalog') GROUP BY schemaname;" 2>/dev/null || true
        echo ""
        
        # Check for recent data
        echo "## Recent Activity Check:"
        PGPASSWORD="$DB_PASSWORD" psql -h localhost -p $port -U "$DB_USER" -d "$DB_NAME" \
            -c "SELECT 'users' as table_name, COUNT(*) as record_count FROM users UNION ALL SELECT 'transactions', COUNT(*) FROM transactions LIMIT 10;" 2>/dev/null || true
        echo ""
        
        # Recovery timeline info
        echo "## Recovery Information:"
        PGPASSWORD="$DB_PASSWORD" psql -h localhost -p $port -U "$DB_USER" -d "$DB_NAME" \
            -c "SELECT pg_last_wal_replay_lsn(), pg_last_wal_receive_lsn(), now() - pg_last_xact_replay_timestamp() as replay_lag;" 2>/dev/null || true
        
    } > "$verification_results"
    
    log_success "Verification completed. Results saved to: $verification_results"
    
    # Display summary
    local table_count=$(PGPASSWORD="$DB_PASSWORD" psql -h localhost -p $port -U "$DB_USER" -d "$DB_NAME" \
        -t -c "SELECT COUNT(*) FROM pg_tables WHERE schemaname NOT IN ('information_schema', 'pg_catalog');" 2>/dev/null | tr -d ' ')
    
    log_info "Database verification summary:"
    log_info "  - Tables recovered: ${table_count:-unknown}"
    log_info "  - Recovery target: $RECOVERY_TARGET"
    log_info "  - Detailed report: $verification_results"
    
    return 0
}

# Create recovery summary
create_recovery_summary() {
    local summary_file="${RECOVERY_DIR}/recovery-summary-$(date +%Y%m%d_%H%M%S).json"
    
    cat > "$summary_file" << EOF
{
    "recovery_info": {
        "timestamp": "$(date -Iseconds)",
        "mode": "$RECOVERY_MODE",
        "target": "$RECOVERY_TARGET",
        "database": "$DB_NAME",
        "backup_source": "$BACKUP_BASE_DIR",
        "recovery_directory": "$RECOVERY_DIR",
        "success": true
    },
    "next_steps": [
        "Review verification results in ${RECOVERY_DIR}/logs/",
        "Copy recovered data to production location if verification passes",
        "Update connection strings to point to recovered database",
        "Run application-specific data integrity tests",
        "Monitor application logs for any recovery-related issues"
    ],
    "files_created": [
        "${RECOVERY_DIR}/data/",
        "${RECOVERY_DIR}/logs/",
        "$summary_file"
    ]
}
EOF
    
    log_success "Recovery summary created: $summary_file"
    
    # Display next steps
    echo ""
    log_info "=== RECOVERY COMPLETED ==="
    log_info "Next steps:"
    log_info "1. Review verification results in ${RECOVERY_DIR}/logs/"
    log_info "2. Copy recovered data to production location if verification passes"
    log_info "3. Update connection strings to point to recovered database"
    log_info "4. Run application-specific data integrity tests"
    log_info "5. Monitor application logs for any recovery-related issues"
    echo ""
    log_info "Recovered database location: ${RECOVERY_DIR}/data"
    log_info "Recovery summary: $summary_file"
}

# Main recovery execution
main() {
    local start_time=$(date +%s)
    
    parse_args "$@"
    load_config
    validate_parameters
    setup_recovery_environment
    
    log_info "Starting PostgreSQL point-in-time recovery"
    log_info "Recovery mode: $RECOVERY_MODE"
    log_info "Target database: $DB_NAME"
    log_info "Recovery directory: $RECOVERY_DIR"
    
    # Find and prepare backup
    local latest_backup
    latest_backup=$(find_latest_backup) || exit 1
    
    local backup_file
    backup_file=$(decrypt_backup "$latest_backup") || exit 1
    
    # Perform recovery
    if restore_base_backup "$backup_file" && \
       setup_wal_recovery && \
       start_recovery; then
        
        local end_time=$(date +%s)
        local duration=$((end_time - start_time))
        
        log_success "Point-in-time recovery completed successfully in ${duration}s"
        create_recovery_summary
        
        # Cleanup temporary files
        if [[ "$backup_file" != "$latest_backup" ]]; then
            rm -f "$backup_file"  # Remove decrypted temporary file
        fi
        
        exit 0
    else
        local end_time=$(date +%s)
        local duration=$((end_time - start_time))
        
        log_error "Point-in-time recovery failed after ${duration}s"
        log_info "Check logs in ${RECOVERY_DIR}/logs/ for details"
        exit 1
    fi
}

# Execute main function if script is run directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
