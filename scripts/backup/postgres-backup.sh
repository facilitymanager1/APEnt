#!/bin/bash
# APEnt PostgreSQL Automatic Backup Script
# Supports full backups, incremental backups, and point-in-time recovery preparation
# Author: APEnt Platform Team
# Version: 1.0

set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
CONFIG_FILE="${PROJECT_ROOT}/.env"

# Default configuration
BACKUP_BASE_DIR="${BACKUP_BASE_DIR:-/var/backups/apent-postgresql}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
S3_BUCKET="${S3_BUCKET:-}"
ENCRYPTION_KEY_FILE="${ENCRYPTION_KEY_FILE:-}"
NOTIFICATION_WEBHOOK="${NOTIFICATION_WEBHOOK:-}"
COMPRESS_BACKUPS="${COMPRESS_BACKUPS:-true}"
PARALLEL_JOBS="${PARALLEL_JOBS:-2}"

# Database connection settings
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-apent_production}"
DB_USER="${DB_USER:-postgres}"
DB_PASSWORD="${DB_PASSWORD:-}"
PGPASSFILE="${PGPASSFILE:-$HOME/.pgpass}"

# Logging
LOG_FILE="${BACKUP_BASE_DIR}/logs/backup-$(date +%Y%m%d).log"
BACKUP_TYPE="full"
DRY_RUN=false
VERBOSE=false

# Load environment configuration
load_config() {
    if [[ -f "$CONFIG_FILE" ]]; then
        source "$CONFIG_FILE"
        log_info "Configuration loaded from $CONFIG_FILE"
    fi
    
    # Validate required settings
    if [[ -z "$DB_PASSWORD" ]] && [[ ! -f "$PGPASSFILE" ]]; then
        log_error "No database password configured. Set DB_PASSWORD or create $PGPASSFILE"
        exit 1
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
APEnt PostgreSQL Backup Script

USAGE:
    $0 [OPTIONS]

OPTIONS:
    -t, --type TYPE           Backup type: full, incremental, wal (default: full)
    -d, --database DB         Database name (default: $DB_NAME)
    -o, --output DIR          Output directory (default: $BACKUP_BASE_DIR)
    -r, --retention DAYS      Retention period in days (default: $RETENTION_DAYS)
    -s, --s3-bucket BUCKET    S3 bucket for remote storage
    -e, --encrypt KEY_FILE    Encrypt backups with GPG key file
    -n, --notification URL    Webhook URL for notifications
    -j, --parallel JOBS       Number of parallel jobs (default: $PARALLEL_JOBS)
    --dry-run                 Show what would be done without executing
    -v, --verbose             Enable verbose output
    -h, --help               Show this help

BACKUP TYPES:
    full          Complete database dump
    incremental   WAL-based incremental backup
    wal           WAL archive backup only

EXAMPLES:
    $0 --type full --s3-bucket apent-backups
    $0 --type incremental --retention 7
    $0 --type wal --output /backup/wal

ENVIRONMENT VARIABLES:
    DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
    BACKUP_BASE_DIR, RETENTION_DAYS, S3_BUCKET
    ENCRYPTION_KEY_FILE, NOTIFICATION_WEBHOOK
EOF
}

# Parse command line arguments
parse_args() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            -t|--type)
                BACKUP_TYPE="$2"
                shift 2
                ;;
            -d|--database)
                DB_NAME="$2"
                shift 2
                ;;
            -o|--output)
                BACKUP_BASE_DIR="$2"
                shift 2
                ;;
            -r|--retention)
                RETENTION_DAYS="$2"
                shift 2
                ;;
            -s|--s3-bucket)
                S3_BUCKET="$2"
                shift 2
                ;;
            -e|--encrypt)
                ENCRYPTION_KEY_FILE="$2"
                shift 2
                ;;
            -n|--notification)
                NOTIFICATION_WEBHOOK="$2"
                shift 2
                ;;
            -j|--parallel)
                PARALLEL_JOBS="$2"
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

# Setup backup environment
setup_backup_environment() {
    log_info "Setting up backup environment..."
    
    # Create backup directories
    mkdir -p "$BACKUP_BASE_DIR"/{full,incremental,wal,logs,metadata}
    
    # Update log file path
    LOG_FILE="${BACKUP_BASE_DIR}/logs/backup-$(date +%Y%m%d).log"
    mkdir -p "$(dirname "$LOG_FILE")"
    
    # Set proper permissions
    chmod 700 "$BACKUP_BASE_DIR"
    
    # Validate backup type
    if [[ ! "$BACKUP_TYPE" =~ ^(full|incremental|wal)$ ]]; then
        log_error "Invalid backup type: $BACKUP_TYPE"
        exit 1
    fi
    
    log_info "Backup environment ready"
}

# Test database connectivity
test_database_connection() {
    log_info "Testing database connectivity..."
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would test connection to $DB_HOST:$DB_PORT/$DB_NAME"
        return 0
    fi
    
    if ! PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "SELECT version();" > /dev/null 2>&1; then
        log_error "Failed to connect to database $DB_NAME at $DB_HOST:$DB_PORT"
        exit 1
    fi
    
    log_success "Database connection successful"
}

# Perform full backup
backup_full() {
    local timestamp=$(date +%Y%m%d_%H%M%S)
    local backup_file="${BACKUP_BASE_DIR}/full/apent_full_${timestamp}.sql"
    local metadata_file="${BACKUP_BASE_DIR}/metadata/apent_full_${timestamp}.json"
    
    log_info "Starting full backup: $backup_file"
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would create full backup: $backup_file"
        return 0
    fi
    
    # Create metadata
    cat > "$metadata_file" << EOF
{
    "backup_type": "full",
    "timestamp": "$(date -Iseconds)",
    "database": "$DB_NAME",
    "host": "$DB_HOST",
    "port": $DB_PORT,
    "filename": "$(basename "$backup_file")",
    "compressed": $COMPRESS_BACKUPS,
    "encrypted": $([ -n "$ENCRYPTION_KEY_FILE" ] && echo true || echo false)
}
EOF
    
    # Perform backup with parallel jobs
    local pg_dump_cmd="PGPASSWORD='$DB_PASSWORD' pg_dump -h '$DB_HOST' -p '$DB_PORT' -U '$DB_USER' -d '$DB_NAME'"
    pg_dump_cmd+=" --verbose --format=custom --no-owner --no-acl"
    pg_dump_cmd+=" --jobs=$PARALLEL_JOBS"
    
    if [[ "$COMPRESS_BACKUPS" == true ]]; then
        pg_dump_cmd+=" --compress=9"
    fi
    
    # Execute backup
    if eval "$pg_dump_cmd" > "$backup_file"; then
        local backup_size=$(du -h "$backup_file" | cut -f1)
        log_success "Full backup completed: $backup_file ($backup_size)"
        
        # Update metadata with size
        jq --arg size "$backup_size" '.size = $size' "$metadata_file" > "${metadata_file}.tmp" && mv "${metadata_file}.tmp" "$metadata_file"
        
        # Encrypt if configured
        if [[ -n "$ENCRYPTION_KEY_FILE" ]] && [[ -f "$ENCRYPTION_KEY_FILE" ]]; then
            encrypt_backup "$backup_file"
        fi
        
        # Upload to S3 if configured
        if [[ -n "$S3_BUCKET" ]]; then
            upload_to_s3 "$backup_file" "full/"
            upload_to_s3 "$metadata_file" "metadata/"
        fi
        
        return 0
    else
        log_error "Full backup failed"
        rm -f "$backup_file" "$metadata_file"
        return 1
    fi
}

# Perform incremental backup (WAL-based)
backup_incremental() {
    local timestamp=$(date +%Y%m%d_%H%M%S)
    local backup_dir="${BACKUP_BASE_DIR}/incremental/apent_incremental_${timestamp}"
    local metadata_file="${BACKUP_BASE_DIR}/metadata/apent_incremental_${timestamp}.json"
    
    log_info "Starting incremental backup: $backup_dir"
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would create incremental backup: $backup_dir"
        return 0
    fi
    
    mkdir -p "$backup_dir"
    
    # Create base backup
    if PGPASSWORD="$DB_PASSWORD" pg_basebackup -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" \
        -D "$backup_dir" -Ft -z -P -W; then
        
        local backup_size=$(du -sh "$backup_dir" | cut -f1)
        log_success "Incremental backup completed: $backup_dir ($backup_size)"
        
        # Create metadata
        cat > "$metadata_file" << EOF
{
    "backup_type": "incremental",
    "timestamp": "$(date -Iseconds)",
    "database": "$DB_NAME",
    "host": "$DB_HOST",
    "port": $DB_PORT,
    "directory": "$(basename "$backup_dir")",
    "size": "$backup_size",
    "compressed": true,
    "encrypted": $([ -n "$ENCRYPTION_KEY_FILE" ] && echo true || echo false)
}
EOF
        
        # Encrypt if configured
        if [[ -n "$ENCRYPTION_KEY_FILE" ]] && [[ -f "$ENCRYPTION_KEY_FILE" ]]; then
            encrypt_directory "$backup_dir"
        fi
        
        # Upload to S3 if configured
        if [[ -n "$S3_BUCKET" ]]; then
            upload_directory_to_s3 "$backup_dir" "incremental/"
            upload_to_s3 "$metadata_file" "metadata/"
        fi
        
        return 0
    else
        log_error "Incremental backup failed"
        rm -rf "$backup_dir" "$metadata_file"
        return 1
    fi
}

# Perform WAL archive backup
backup_wal() {
    local timestamp=$(date +%Y%m%d_%H%M%S)
    local wal_dir="${BACKUP_BASE_DIR}/wal"
    local archive_dir="${wal_dir}/archive_${timestamp}"
    
    log_info "Starting WAL archive backup: $archive_dir"
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would archive WAL files to: $archive_dir"
        return 0
    fi
    
    mkdir -p "$archive_dir"
    
    # Get WAL files location from PostgreSQL
    local wal_location=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
        -t -c "SELECT setting FROM pg_settings WHERE name = 'data_directory';" | tr -d ' ')
    
    if [[ -n "$wal_location" ]] && [[ -d "$wal_location/pg_wal" ]]; then
        # Copy WAL files
        cp "$wal_location/pg_wal"/*.wal "$archive_dir/" 2>/dev/null || true
        
        local wal_count=$(ls -1 "$archive_dir"/*.wal 2>/dev/null | wc -l)
        local archive_size=$(du -sh "$archive_dir" 2>/dev/null | cut -f1)
        
        log_success "WAL archive completed: $wal_count files ($archive_size)"
        
        # Upload to S3 if configured
        if [[ -n "$S3_BUCKET" ]]; then
            upload_directory_to_s3 "$archive_dir" "wal/"
        fi
        
        return 0
    else
        log_error "Could not locate WAL files directory"
        return 1
    fi
}

# Encrypt backup file
encrypt_backup() {
    local file="$1"
    
    if [[ ! -f "$ENCRYPTION_KEY_FILE" ]]; then
        log_warn "Encryption key file not found: $ENCRYPTION_KEY_FILE"
        return 1
    fi
    
    log_info "Encrypting backup: $(basename "$file")"
    
    if gpg --trust-model always --encrypt --recipient-file "$ENCRYPTION_KEY_FILE" \
        --output "${file}.gpg" "$file"; then
        rm "$file"
        log_success "Backup encrypted: ${file}.gpg"
        return 0
    else
        log_error "Backup encryption failed"
        return 1
    fi
}

# Encrypt backup directory
encrypt_directory() {
    local dir="$1"
    local archive_file="${dir}.tar.gz"
    
    log_info "Encrypting backup directory: $(basename "$dir")"
    
    # Create compressed archive
    if tar -czf "$archive_file" -C "$(dirname "$dir")" "$(basename "$dir")"; then
        rm -rf "$dir"
        
        # Encrypt archive
        if encrypt_backup "$archive_file"; then
            log_success "Backup directory encrypted: ${archive_file}.gpg"
            return 0
        else
            log_error "Directory encryption failed"
            return 1
        fi
    else
        log_error "Failed to create archive for encryption"
        return 1
    fi
}

# Upload file to S3
upload_to_s3() {
    local file="$1"
    local prefix="$2"
    local s3_path="s3://$S3_BUCKET/$prefix$(basename "$file")"
    
    if ! command -v aws >/dev/null 2>&1; then
        log_warn "AWS CLI not found, skipping S3 upload"
        return 1
    fi
    
    log_info "Uploading to S3: $s3_path"
    
    if aws s3 cp "$file" "$s3_path" --storage-class GLACIER; then
        log_success "S3 upload completed: $s3_path"
        return 0
    else
        log_error "S3 upload failed: $s3_path"
        return 1
    fi
}

# Upload directory to S3
upload_directory_to_s3() {
    local dir="$1"
    local prefix="$2"
    local s3_path="s3://$S3_BUCKET/$prefix$(basename "$dir")/"
    
    if ! command -v aws >/dev/null 2>&1; then
        log_warn "AWS CLI not found, skipping S3 upload"
        return 1
    fi
    
    log_info "Uploading directory to S3: $s3_path"
    
    if aws s3 cp "$dir" "$s3_path" --recursive --storage-class GLACIER; then
        log_success "S3 directory upload completed: $s3_path"
        return 0
    else
        log_error "S3 directory upload failed: $s3_path"
        return 1
    fi
}

# Clean old backups
cleanup_old_backups() {
    log_info "Cleaning up backups older than $RETENTION_DAYS days..."
    
    if [[ "$DRY_RUN" == true ]]; then
        log_info "[DRY RUN] Would clean up old backups"
        find "$BACKUP_BASE_DIR" -type f -mtime +$RETENTION_DAYS -name "*.sql*" -o -name "*.tar.gz*" | \
            head -10 | while read -r file; do
            log_info "[DRY RUN] Would delete: $file"
        done
        return 0
    fi
    
    local deleted_count=0
    
    # Clean full backups
    find "$BACKUP_BASE_DIR/full" -type f -mtime +$RETENTION_DAYS -name "*.sql*" -print0 | \
        while IFS= read -r -d '' file; do
            rm "$file" && ((deleted_count++))
            log_info "Deleted old backup: $(basename "$file")"
        done
    
    # Clean incremental backups
    find "$BACKUP_BASE_DIR/incremental" -type d -mtime +$RETENTION_DAYS -name "apent_incremental_*" -print0 | \
        while IFS= read -r -d '' dir; do
            rm -rf "$dir" && ((deleted_count++))
            log_info "Deleted old incremental backup: $(basename "$dir")"
        done
    
    # Clean WAL archives
    find "$BACKUP_BASE_DIR/wal" -type d -mtime +$RETENTION_DAYS -name "archive_*" -print0 | \
        while IFS= read -r -d '' dir; do
            rm -rf "$dir" && ((deleted_count++))
            log_info "Deleted old WAL archive: $(basename "$dir")"
        done
    
    # Clean metadata
    find "$BACKUP_BASE_DIR/metadata" -type f -mtime +$RETENTION_DAYS -name "*.json" -delete
    
    log_info "Cleanup completed"
}

# Send notification
send_notification() {
    local status="$1"
    local message="$2"
    
    if [[ -z "$NOTIFICATION_WEBHOOK" ]]; then
        return 0
    fi
    
    local payload="{
        \"text\": \"APEnt PostgreSQL Backup - $status\",
        \"attachments\": [{
            \"color\": \"$([ "$status" = "SUCCESS" ] && echo "good" || echo "danger")\",
            \"fields\": [{
                \"title\": \"Database\",
                \"value\": \"$DB_NAME\",
                \"short\": true
            }, {
                \"title\": \"Type\",
                \"value\": \"$BACKUP_TYPE\",
                \"short\": true
            }, {
                \"title\": \"Timestamp\",
                \"value\": \"$(date -Iseconds)\",
                \"short\": true
            }, {
                \"title\": \"Message\",
                \"value\": \"$message\",
                \"short\": false
            }]
        }]
    }"
    
    curl -X POST -H "Content-Type: application/json" \
        -d "$payload" "$NOTIFICATION_WEBHOOK" >/dev/null 2>&1 || true
}

# Main backup execution
main() {
    local start_time=$(date +%s)
    
    parse_args "$@"
    load_config
    setup_backup_environment
    test_database_connection
    
    log_info "Starting $BACKUP_TYPE backup for database: $DB_NAME"
    log_info "Output directory: $BACKUP_BASE_DIR"
    log_info "Retention period: $RETENTION_DAYS days"
    
    local backup_success=false
    
    case "$BACKUP_TYPE" in
        full)
            if backup_full; then
                backup_success=true
            fi
            ;;
        incremental)
            if backup_incremental; then
                backup_success=true
            fi
            ;;
        wal)
            if backup_wal; then
                backup_success=true
            fi
            ;;
    esac
    
    # Cleanup old backups
    cleanup_old_backups
    
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))
    
    if [[ "$backup_success" == true ]]; then
        local message="$BACKUP_TYPE backup completed successfully in ${duration}s"
        log_success "$message"
        send_notification "SUCCESS" "$message"
        exit 0
    else
        local message="$BACKUP_TYPE backup failed after ${duration}s"
        log_error "$message"
        send_notification "FAILURE" "$message"
        exit 1
    fi
}

# Execute main function if script is run directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
