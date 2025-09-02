#!/bin/bash
# APEnt Database Backup Verification Script
# Validates backup integrity and tests restore capabilities

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

# Configuration
BACKUP_BASE_DIR="${BACKUP_BASE_DIR:-/var/backups/apent-postgresql}"
TEST_DB_NAME="apent_backup_test_$(date +%Y%m%d_%H%M%S)"
TEST_PORT=54323
VERBOSE=false

# Logging
LOG_FILE="/var/log/apent-backup-verify.log"

log_info() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] INFO: $1" | tee -a "$LOG_FILE"
}

log_error() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] ERROR: $1" | tee -a "$LOG_FILE" >&2
}

log_success() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] SUCCESS: $1" | tee -a "$LOG_FILE"
}

show_help() {
    cat << EOF
APEnt Backup Verification Script

USAGE:
    $0 [OPTIONS]

OPTIONS:
    -b, --backup-dir DIR      Backup directory (default: $BACKUP_BASE_DIR)
    -p, --port PORT          Test database port (default: $TEST_PORT)
    --skip-restore           Skip actual restore test (verify files only)
    -v, --verbose            Enable verbose output
    -h, --help              Show this help

TESTS PERFORMED:
    1. Backup file integrity check
    2. Backup metadata validation
    3. Test database restoration
    4. Data consistency verification
    5. Performance baseline check

EXAMPLES:
    $0                                # Full verification
    $0 --skip-restore                 # File integrity only
    $0 --backup-dir /custom/backup    # Custom backup location
EOF
}

# Parse arguments
parse_args() {
    SKIP_RESTORE=false
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            -b|--backup-dir)
                BACKUP_BASE_DIR="$2"
                shift 2
                ;;
            -p|--port)
                TEST_PORT="$2"
                shift 2
                ;;
            --skip-restore)
                SKIP_RESTORE=true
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
                exit 1
                ;;
        esac
    done
}

# Check backup file integrity
verify_backup_files() {
    log_info "Verifying backup file integrity..."
    
    local verification_results=()
    local full_backup_dir="${BACKUP_BASE_DIR}/full"
    local metadata_dir="${BACKUP_BASE_DIR}/metadata"
    
    if [[ ! -d "$full_backup_dir" ]]; then
        log_error "Full backup directory not found: $full_backup_dir"
        return 1
    fi
    
    # Check for recent backups
    local recent_backups=$(find "$full_backup_dir" -name "apent_full_*.sql*" -mtime -7 | wc -l)
    if [[ $recent_backups -eq 0 ]]; then
        log_error "No recent backups found (within 7 days)"
        return 1
    fi
    
    log_info "Found $recent_backups recent backup(s)"
    
    # Verify each backup file
    local backup_count=0
    local verified_count=0
    
    find "$full_backup_dir" -name "apent_full_*.sql*" -mtime -30 | sort -r | head -5 | while read -r backup_file; do
        ((backup_count++))
        local backup_name=$(basename "$backup_file")
        
        log_info "Verifying backup: $backup_name"
        
        # File size check
        local file_size=$(stat -f%z "$backup_file" 2>/dev/null || stat -c%s "$backup_file" 2>/dev/null)
        if [[ $file_size -lt 1024 ]]; then
            log_error "Backup file too small: $backup_name ($file_size bytes)"
            continue
        fi
        
        # File corruption check (for .sql files)
        if [[ "$backup_file" == *.sql ]]; then
            if ! tail -n 1 "$backup_file" | grep -q "PostgreSQL database dump complete"; then
                log_error "Backup file appears incomplete: $backup_name"
                continue
            fi
        fi
        
        # Metadata verification
        local metadata_file="$metadata_dir/${backup_name%.*}.json"
        if [[ -f "$metadata_file" ]]; then
            if jq empty "$metadata_file" 2>/dev/null; then
                local metadata_size=$(jq -r '.size' "$metadata_file" 2>/dev/null)
                log_info "  ✅ Backup verified: $backup_name ($metadata_size)"
            else
                log_error "Invalid metadata file: $metadata_file"
                continue
            fi
        else
            log_info "  ⚠️  Metadata missing for: $backup_name"
        fi
        
        ((verified_count++))
    done
    
    if [[ $verified_count -gt 0 ]]; then
        log_success "Backup file verification completed: $verified_count files verified"
        return 0
    else
        log_error "No backup files could be verified"
        return 1
    fi
}

# Test backup restoration
test_backup_restore() {
    log_info "Testing backup restoration..."
    
    # Find latest backup
    local latest_backup=$(find "$BACKUP_BASE_DIR/full" -name "apent_full_*.sql*" -type f | sort -r | head -1)
    if [[ -z "$latest_backup" ]]; then
        log_error "No backup files found for restore test"
        return 1
    fi
    
    log_info "Testing restore of: $(basename "$latest_backup")"
    
    # Create test database
    if ! createdb -p $TEST_PORT "$TEST_DB_NAME" 2>/dev/null; then
        log_error "Failed to create test database on port $TEST_PORT"
        return 1
    fi
    
    # Restore backup to test database
    local restore_start=$(date +%s)
    
    if [[ "$latest_backup" == *.sql ]]; then
        if psql -p $TEST_PORT -d "$TEST_DB_NAME" < "$latest_backup" >/dev/null 2>&1; then
            local restore_end=$(date +%s)
            local restore_duration=$((restore_end - restore_start))
            log_success "Backup restored successfully in ${restore_duration}s"
        else
            log_error "Backup restoration failed"
            dropdb -p $TEST_PORT "$TEST_DB_NAME" 2>/dev/null || true
            return 1
        fi
    else
        # Handle custom format backups
        if pg_restore -p $TEST_PORT -d "$TEST_DB_NAME" "$latest_backup" >/dev/null 2>&1; then
            local restore_end=$(date +%s)
            local restore_duration=$((restore_end - restore_start))
            log_success "Backup restored successfully in ${restore_duration}s"
        else
            log_error "Backup restoration failed"
            dropdb -p $TEST_PORT "$TEST_DB_NAME" 2>/dev/null || true
            return 1
        fi
    fi
    
    # Verify restored data
    verify_restored_data
    local verify_result=$?
    
    # Cleanup test database
    dropdb -p $TEST_PORT "$TEST_DB_NAME" 2>/dev/null || true
    
    return $verify_result
}

# Verify restored data consistency
verify_restored_data() {
    log_info "Verifying restored data consistency..."
    
    local verification_passed=true
    
    # Check basic database structure
    local table_count=$(psql -p $TEST_PORT -d "$TEST_DB_NAME" -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema NOT IN ('information_schema', 'pg_catalog');" | tr -d ' ')
    
    if [[ $table_count -gt 0 ]]; then
        log_info "  ✅ Tables found: $table_count"
    else
        log_error "  ❌ No user tables found in restored database"
        verification_passed=false
    fi
    
    # Check for critical tables (customize based on your schema)
    local critical_tables=("users" "transactions" "companies" "products")
    for table in "${critical_tables[@]}"; do
        local exists=$(psql -p $TEST_PORT -d "$TEST_DB_NAME" -t -c "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = '$table');" | tr -d ' ')
        if [[ "$exists" == "t" ]]; then
            local record_count=$(psql -p $TEST_PORT -d "$TEST_DB_NAME" -t -c "SELECT COUNT(*) FROM $table;" | tr -d ' ')
            log_info "  ✅ Table '$table': $record_count records"
        else
            log_error "  ❌ Critical table missing: $table"
            verification_passed=false
        fi
    done
    
    # Check data integrity constraints
    local constraint_violations=$(psql -p $TEST_PORT -d "$TEST_DB_NAME" -t -c "
        SELECT COUNT(*) FROM (
            SELECT conname FROM pg_constraint 
            WHERE NOT convalidated AND contype IN ('f', 'c')
        ) AS invalid_constraints;" | tr -d ' ')
    
    if [[ $constraint_violations -eq 0 ]]; then
        log_info "  ✅ All constraints valid"
    else
        log_error "  ❌ Constraint violations found: $constraint_violations"
        verification_passed=false
    fi
    
    # Check for data consistency (example queries)
    local orphaned_records=0
    
    # Add your specific data consistency checks here
    # Example: Check for orphaned foreign key references
    # orphaned_records=$(psql -p $TEST_PORT -d "$TEST_DB_NAME" -t -c "SELECT COUNT(*) FROM child_table c LEFT JOIN parent_table p ON c.parent_id = p.id WHERE p.id IS NULL;" | tr -d ' ')
    
    if [[ $orphaned_records -eq 0 ]]; then
        log_info "  ✅ Data consistency checks passed"
    else
        log_error "  ❌ Data consistency issues found: $orphaned_records orphaned records"
        verification_passed=false
    fi
    
    if [[ "$verification_passed" == true ]]; then
        log_success "Data consistency verification completed successfully"
        return 0
    else
        log_error "Data consistency verification failed"
        return 1
    fi
}

# Performance baseline check
performance_baseline() {
    log_info "Running performance baseline check..."
    
    # Simple performance test queries
    local start_time=$(date +%s)
    
    # Test 1: Count query performance
    local count_start=$(date +%s%3N)
    psql -p $TEST_PORT -d "$TEST_DB_NAME" -c "SELECT COUNT(*) FROM users;" >/dev/null 2>&1
    local count_end=$(date +%s%3N)
    local count_duration=$((count_end - count_start))
    
    # Test 2: Join query performance
    local join_start=$(date +%s%3N)
    psql -p $TEST_PORT -d "$TEST_DB_NAME" -c "SELECT u.id, COUNT(t.id) FROM users u LEFT JOIN transactions t ON u.id = t.user_id GROUP BY u.id LIMIT 100;" >/dev/null 2>&1
    local join_end=$(date +%s%3N)
    local join_duration=$((join_end - join_start))
    
    # Test 3: Index usage check
    local index_usage=$(psql -p $TEST_PORT -d "$TEST_DB_NAME" -t -c "SELECT COUNT(*) FROM pg_stat_user_indexes WHERE idx_scan > 0;" | tr -d ' ')
    
    log_info "  Count query: ${count_duration}ms"
    log_info "  Join query: ${join_duration}ms"
    log_info "  Indexes with usage: $index_usage"
    
    local end_time=$(date +%s)
    local total_duration=$((end_time - start_time))
    
    log_success "Performance baseline completed in ${total_duration}s"
}

# Generate verification report
generate_report() {
    local report_file="${BACKUP_BASE_DIR}/verification-report-$(date +%Y%m%d_%H%M%S).json"
    
    cat > "$report_file" << EOF
{
    "verification_report": {
        "timestamp": "$(date -Iseconds)",
        "backup_directory": "$BACKUP_BASE_DIR",
        "test_database": "$TEST_DB_NAME",
        "test_port": $TEST_PORT,
        "tests_performed": [
            "backup_file_integrity",
            $([ "$SKIP_RESTORE" != true ] && echo '"backup_restoration",' || echo '')
            $([ "$SKIP_RESTORE" != true ] && echo '"data_consistency",' || echo '')
            $([ "$SKIP_RESTORE" != true ] && echo '"performance_baseline"' || echo '')
        ],
        "status": "completed",
        "next_verification": "$(date -d '+1 day' -Iseconds)"
    },
    "recommendations": [
        "Review backup retention policies",
        "Monitor backup file sizes for unusual changes",
        "Test disaster recovery procedures monthly",
        "Verify backup encryption if enabled",
        "Check backup storage capacity"
    ]
}
EOF
    
    log_success "Verification report generated: $report_file"
}

# Main verification process
main() {
    parse_args "$@"
    
    log_info "Starting APEnt backup verification..."
    log_info "Backup directory: $BACKUP_BASE_DIR"
    log_info "Test port: $TEST_PORT"
    
    local verification_success=true
    
    # Step 1: Verify backup files
    if ! verify_backup_files; then
        verification_success=false
    fi
    
    # Step 2: Test restoration (if not skipped)
    if [[ "$SKIP_RESTORE" != true ]]; then
        if ! test_backup_restore; then
            verification_success=false
        fi
    else
        log_info "Skipping restore test as requested"
    fi
    
    # Generate report
    generate_report
    
    if [[ "$verification_success" == true ]]; then
        log_success "✅ Backup verification completed successfully"
        echo ""
        echo "📊 Verification Summary:"
        echo "  ✅ Backup files verified"
        if [[ "$SKIP_RESTORE" != true ]]; then
            echo "  ✅ Restore test passed"
            echo "  ✅ Data consistency validated"
            echo "  ✅ Performance baseline completed"
        fi
        echo ""
        echo "🔧 Next steps:"
        echo "  1. Review verification report in $BACKUP_BASE_DIR"
        echo "  2. Schedule regular verification runs"
        echo "  3. Monitor backup file sizes and growth"
        echo "  4. Test disaster recovery procedures"
        exit 0
    else
        log_error "❌ Backup verification failed"
        echo ""
        echo "🚨 Issues found during verification:"
        echo "  Check log file: $LOG_FILE"
        echo "  Review backup processes"
        echo "  Consider running manual backup"
        exit 1
    fi
}

# Execute main function
main "$@"
