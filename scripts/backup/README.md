# APEnt PostgreSQL Backup & Disaster Recovery System

## Overview

This comprehensive backup and disaster recovery system provides automated PostgreSQL backup, point-in-time recovery, and complete disaster recovery capabilities for the APEnt platform.

## Features

### 🔄 Automated Backup System
- **Full Backups**: Complete database dumps with compression and encryption
- **Incremental Backups**: WAL-based incremental backups for minimal downtime
- **WAL Archiving**: Continuous WAL file archiving for point-in-time recovery
- **Cloud Storage**: Automatic S3 upload with Glacier storage class
- **Verification**: Automated backup integrity testing and validation

### 🔧 Point-in-Time Recovery
- **Time-based Recovery**: Restore to specific timestamp
- **LSN-based Recovery**: Restore to specific Log Sequence Number
- **Immediate Recovery**: Restore to latest available point
- **Verification**: Automated data integrity and consistency checks

### 🚨 Disaster Recovery
- **Emergency Assessment**: Quick system status evaluation
- **Recovery Playbook**: Step-by-step disaster recovery procedures
- **Communication Templates**: Predefined stakeholder notifications
- **Multiple Scenarios**: Coverage for various failure modes

## Directory Structure

```
scripts/backup/
├── postgres-backup.sh          # Main backup script
├── postgres-restore.sh         # Point-in-time recovery script
├── disaster-assessment.sh      # Emergency system assessment
├── verify-backup.sh            # Backup integrity verification
├── setup-backup-cron.sh        # Automated scheduling setup
└── README.md                   # This documentation

docs/
└── DISASTER_RECOVERY_PLAYBOOK.md  # Complete disaster recovery guide
```

## Quick Start

### 1. Initial Setup

```bash
# Navigate to backup directory
cd /opt/apent/scripts/backup

# Set up environment variables
cp ../../.env.example ../../.env
# Edit .env file with your database credentials

# Test backup system
./postgres-backup.sh --dry-run --type full

# Set up automated backups
./setup-backup-cron.sh
```

### 2. Manual Backup

```bash
# Full backup to local storage
./postgres-backup.sh --type full

# Full backup with S3 upload
./postgres-backup.sh --type full --s3-bucket your-backup-bucket

# Incremental backup
./postgres-backup.sh --type incremental

# WAL archive backup
./postgres-backup.sh --type wal
```

### 3. Recovery Operations

```bash
# Assess system status during emergency
./disaster-assessment.sh

# Restore to latest available point
./postgres-restore.sh --mode immediate

# Restore to specific time
./postgres-restore.sh --mode time --target-time "2025-08-08 14:30:00"

# Restore to specific LSN
./postgres-restore.sh --mode lsn --target-lsn "0/1234567"
```

### 4. Verification and Testing

```bash
# Verify backup integrity
./verify-backup.sh

# Test restore process (dry run)
./postgres-restore.sh --dry-run --mode immediate

# Full verification including restore test
./verify-backup.sh --backup-dir /var/backups/apent-postgresql
```

## Configuration

### Environment Variables

```bash
# Database Connection
DB_HOST=localhost
DB_PORT=5432
DB_NAME=apent_production
DB_USER=postgres
DB_PASSWORD=your_secure_password

# Backup Configuration
BACKUP_BASE_DIR=/var/backups/apent-postgresql
RETENTION_DAYS=30
COMPRESS_BACKUPS=true
PARALLEL_JOBS=2

# Cloud Storage (Optional)
S3_BUCKET=your-backup-bucket
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key

# Encryption (Optional)
ENCRYPTION_KEY_FILE=/path/to/encryption.key

# Notifications (Optional)
NOTIFICATION_WEBHOOK=https://hooks.slack.com/services/your/webhook/url
```

### Backup Schedule (Automated via Cron)

| Backup Type | Frequency | Purpose |
|-------------|-----------|---------|
| **Full** | Daily at 2:00 AM | Complete database backup |
| **Incremental** | Every 4 hours | WAL-based incremental backup |
| **WAL Archive** | Every hour | Continuous WAL archiving |
| **Cleanup** | Weekly (Sunday) | Remove old backups |
| **Verification** | Monthly (1st day) | Test restore procedures |

## Backup Types Explained

### Full Backup
- Complete database dump using `pg_dump`
- Includes all schemas, tables, data, and metadata
- Compressed and optionally encrypted
- Uploaded to S3 with Glacier storage class
- **Use for**: Complete disaster recovery, migration

### Incremental Backup
- Base backup using `pg_basebackup`
- WAL files for point-in-time recovery
- More frequent with less storage overhead
- **Use for**: Frequent recovery points, minimal downtime

### WAL Archive
- Continuous archiving of Write-Ahead Log files
- Enables point-in-time recovery to any second
- Essential for zero data loss scenarios
- **Use for**: Transaction-level recovery precision

## Recovery Scenarios

### 1. Database Server Failure
```bash
# Quick assessment
./disaster-assessment.sh

# Restore to immediate available point
./postgres-restore.sh --mode immediate --recovery-dir /var/lib/postgresql/recovery

# Verify recovery
./verify-backup.sh --skip-restore
```

### 2. Data Corruption
```bash
# Stop database service first
sudo systemctl stop postgresql

# Assess backup options
ls -la /var/backups/apent-postgresql/full/

# Restore from latest clean backup
./postgres-restore.sh --mode immediate --pgdata /var/lib/postgresql/data

# Verify data integrity
./verify-backup.sh
```

### 3. Accidental Data Loss
```bash
# Identify time of data loss
# Example: Data was lost at 2025-08-08 14:35:00

# Restore to point before data loss
./postgres-restore.sh --mode time --target-time "2025-08-08 14:30:00"

# Verify recovered data
psql -d apent_production -c "SELECT COUNT(*) FROM critical_table;"
```

### 4. Point-in-Time Recovery
```bash
# Recovery to specific transaction
./postgres-restore.sh --mode lsn --target-lsn "0/A1B2C3D4"

# Recovery to specific time
./postgres-restore.sh --mode time --target-time "2025-08-08 10:15:30"

# Recovery to end of available WAL
./postgres-restore.sh --mode immediate
```

## Monitoring and Alerts

### Backup Monitoring
- **File Size Tracking**: Monitor backup file sizes for anomalies
- **Completion Status**: Track backup job success/failure
- **Storage Usage**: Monitor backup storage consumption
- **Retention Compliance**: Ensure backups meet retention requirements

### Alert Conditions
- ❌ Backup job failure
- ⚠️ Unusual backup file size (>50% change)
- ❌ Missing backup files
- ⚠️ High storage usage (>80%)
- ❌ Backup verification failure

### Integration with APEnt Monitoring
```bash
# Add to prometheus.yml
- job_name: 'postgres-backup'
  static_configs:
    - targets: ['localhost:9187']  # postgres_exporter
  scrape_interval: 30s

# Grafana dashboard queries
# Backup age: time() - postgres_backup_last_success_timestamp
# Backup size: postgres_backup_size_bytes
# Success rate: rate(postgres_backup_success_total[24h])
```

## Security Considerations

### Backup Encryption
```bash
# Generate GPG key for encryption
gpg --gen-key

# Export public key for backup encryption
gpg --export --armor your-key-id > /path/to/backup-encryption.key

# Configure encryption in backup script
export ENCRYPTION_KEY_FILE=/path/to/backup-encryption.key
```

### Access Control
- Backup files: `chmod 600` (owner read/write only)
- Backup directories: `chmod 700` (owner access only)
- Database credentials: Use `.pgpass` file or environment variables
- S3 access: Use IAM roles with minimal required permissions

### Network Security
- Use SSL/TLS for database connections
- VPC endpoints for S3 access in AWS
- Encrypted storage for backup destinations
- Network isolation for recovery environments

## Testing and Validation

### Monthly Disaster Recovery Test
```bash
#!/bin/bash
# Monthly DR test script

echo "Starting monthly disaster recovery test..."

# 1. Verify backup integrity
./verify-backup.sh

# 2. Test restore process (dry run)
./postgres-restore.sh --dry-run --mode immediate

# 3. Test disaster recovery assessment
./disaster-assessment.sh

# 4. Update disaster recovery documentation
# 5. Notify team of test results

echo "Monthly DR test completed"
```

### Performance Benchmarking
```bash
# Backup performance test
time ./postgres-backup.sh --type full --dry-run

# Restore performance test  
time ./postgres-restore.sh --dry-run --mode immediate

# Network throughput to S3
aws s3 cp test-file.dat s3://your-bucket/ --storage-class GLACIER
```

## Troubleshooting

### Common Issues

#### 1. Backup Fails with "Permission Denied"
```bash
# Check file permissions
ls -la /var/backups/apent-postgresql/

# Fix permissions
sudo chown -R postgres:postgres /var/backups/apent-postgresql/
sudo chmod 700 /var/backups/apent-postgresql/
```

#### 2. S3 Upload Fails
```bash
# Test AWS credentials
aws sts get-caller-identity

# Test S3 access
aws s3 ls s3://your-backup-bucket/

# Check bucket policy and IAM permissions
```

#### 3. Restore Process Hangs
```bash
# Check disk space
df -h /var/lib/postgresql/

# Check PostgreSQL logs
tail -f /var/log/postgresql/postgresql.log

# Monitor recovery progress
SELECT pg_last_wal_replay_lsn(), pg_last_wal_receive_lsn();
```

#### 4. Backup Files Corrupted
```bash
# Verify backup integrity
./verify-backup.sh

# Test restore on different system
./postgres-restore.sh --recovery-dir /tmp/test-restore

# Check backup metadata
jq . /var/backups/apent-postgresql/metadata/latest.json
```

## Performance Tuning

### Backup Optimization
```bash
# Parallel backup jobs
export PARALLEL_JOBS=4

# Compression level (1-9, higher = smaller files, slower)
pg_dump --compress=6

# Custom format for faster restore
pg_dump --format=custom
```

### Recovery Optimization
```bash
# Increase shared_buffers during recovery
echo "shared_buffers = 1GB" >> postgresql.conf

# Disable WAL during initial restore
echo "wal_level = minimal" >> postgresql.conf

# Increase checkpoint_completion_target
echo "checkpoint_completion_target = 0.9" >> postgresql.conf
```

## Integration with APEnt Services

### Service Dependencies
- **Prerequisites**: PostgreSQL, AWS CLI (for S3), GPG (for encryption)
- **Service Integration**: Update connection strings after recovery
- **Monitoring Integration**: Backup metrics in Prometheus/Grafana
- **Notification Integration**: Slack/Teams alerts for backup status

### Application-Level Considerations
- **Graceful Degradation**: Handle database unavailability
- **Connection Pooling**: Configure reconnection logic
- **Read Replicas**: Use for read-only operations during recovery
- **Circuit Breakers**: Prevent cascading failures during outages

## Support and Maintenance

### Regular Maintenance Tasks
- [ ] **Weekly**: Review backup logs and success rates
- [ ] **Monthly**: Run disaster recovery test
- [ ] **Quarterly**: Update disaster recovery playbook
- [ ] **Annually**: Review and test complete DR procedures

### Documentation Updates
- Update contact information quarterly
- Review and update RTO/RPO targets annually
- Maintain current architecture diagrams
- Update emergency procedures after incidents

### Training Requirements
- New team members: Disaster recovery training
- Quarterly: Emergency response drill
- Annual: Full disaster recovery simulation

## Contact Information

### Emergency Contacts
- **Database Team**: dba@apent.com (+91-XXXX-XXXX)
- **DevOps Team**: devops@apent.com (+91-XXXX-XXXX)
- **Operations Manager**: operations@apent.com (+91-XXXX-XXXX)

### Support Resources
- **Documentation**: `/docs/DISASTER_RECOVERY_PLAYBOOK.md`
- **Monitoring**: Grafana dashboard (http://localhost:3000)
- **Logs**: `/var/log/apent-backup/`
- **Issue Tracking**: APEnt JIRA project

---

**Last Updated**: August 8, 2025  
**Version**: 1.0  
**Maintained By**: APEnt Database Team  
**Review Schedule**: Quarterly
