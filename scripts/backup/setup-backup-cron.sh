#!/bin/bash
# APEnt PostgreSQL Backup Automation Cron Setup
# This script sets up automated backup scheduling

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_SCRIPT="${SCRIPT_DIR}/postgres-backup.sh"

# Backup schedule configuration
DAILY_FULL_TIME="02:00"      # 2:00 AM daily full backup
HOURLY_WAL_SCHEDULE="0"      # Every hour for WAL backup
WEEKLY_CLEANUP_DAY="0"       # Sunday cleanup
MONTHLY_TEST_DAY="1"         # First day of month for restore test

# Cron entries
CRON_FILE="/tmp/apent-backup-cron"

# Generate cron configuration
cat > "$CRON_FILE" << EOF
# APEnt PostgreSQL Backup Automation
# Generated on $(date)

# Full backup every day at 2:00 AM
0 2 * * * $BACKUP_SCRIPT --type full --s3-bucket apent-backups 2>&1 | logger -t apent-backup

# Incremental backup every 4 hours
0 */4 * * * $BACKUP_SCRIPT --type incremental 2>&1 | logger -t apent-backup

# WAL archive every hour
0 * * * * $BACKUP_SCRIPT --type wal 2>&1 | logger -t apent-backup

# Weekly cleanup on Sunday at 3:00 AM
0 3 * * 0 $BACKUP_SCRIPT --type full --retention 7 2>&1 | logger -t apent-cleanup

# Monthly restore test on 1st of month at 4:00 AM
0 4 1 * * ${SCRIPT_DIR}/postgres-restore.sh --dry-run --mode immediate 2>&1 | logger -t apent-restore-test

# Health check - verify backup files exist (daily at 8:00 AM)
0 8 * * * [ -d "/var/backups/apent-postgresql/full" ] && find /var/backups/apent-postgresql/full -name "*.sql*" -mtime -1 | grep -q . || echo "WARNING: No recent backup files found" | logger -t apent-backup-check

EOF

# Install cron configuration
if crontab -l > /dev/null 2>&1; then
    # Backup existing crontab
    crontab -l > "${SCRIPT_DIR}/crontab.backup.$(date +%Y%m%d_%H%M%S)"
    echo "Existing crontab backed up"
fi

# Install new cron jobs
crontab "$CRON_FILE"
rm "$CRON_FILE"

echo "✅ APEnt PostgreSQL backup automation installed"
echo "📋 Backup schedule:"
echo "   - Full backup: Daily at 2:00 AM"
echo "   - Incremental backup: Every 4 hours"
echo "   - WAL archive: Every hour"
echo "   - Cleanup: Weekly on Sunday at 3:00 AM"
echo "   - Restore test: Monthly on 1st at 4:00 AM"

# Verify installation
echo ""
echo "📋 Installed cron jobs:"
crontab -l | grep -E "(apent-backup|apent-cleanup|apent-restore)" || echo "No APEnt backup jobs found"

# Make scripts executable
chmod +x "$BACKUP_SCRIPT"
chmod +x "${SCRIPT_DIR}/postgres-restore.sh"

echo ""
echo "🔧 Next steps:"
echo "1. Review and adjust backup schedule if needed: crontab -e"
echo "2. Test backup script manually: $BACKUP_SCRIPT --dry-run --type full"
echo "3. Monitor logs: tail -f /var/log/syslog | grep apent-backup"
echo "4. Set up monitoring alerts for backup failures"
