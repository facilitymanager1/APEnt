# APEnt PostgreSQL Disaster Recovery Playbook

## Table of Contents
1. [Overview](#overview)
2. [Emergency Response Team](#emergency-response-team)
3. [Disaster Scenarios](#disaster-scenarios)
4. [Recovery Procedures](#recovery-procedures)
5. [Communication Plan](#communication-plan)
6. [Testing & Validation](#testing--validation)
7. [Post-Recovery Checklist](#post-recovery-checklist)
8. [Appendix](#appendix)

---

## Overview

### Purpose
This document outlines the disaster recovery procedures for the APEnt PostgreSQL database system. It provides step-by-step instructions for responding to various database failure scenarios and ensuring business continuity.

### Scope
- **Production Database**: apent_production
- **Staging Database**: apent_staging  
- **Development Database**: apent_development
- **Services Affected**: All APEnt microservices (CRM, Finance, Procurement, etc.)

### Recovery Time Objectives (RTO)
- **Critical Services**: < 1 hour
- **Standard Services**: < 4 hours
- **Non-critical Services**: < 24 hours

### Recovery Point Objectives (RPO)
- **Critical Data**: < 15 minutes
- **Standard Data**: < 1 hour
- **Archive Data**: < 24 hours

---

## Emergency Response Team

### Primary Contacts

| Role | Name | Phone | Email | Backup |
|------|------|-------|-------|--------|
| **Database Administrator** | Primary DBA | +91-XXXX-XXXX | dba@apent.com | Backup DBA |
| **DevOps Lead** | DevOps Engineer | +91-XXXX-XXXX | devops@apent.com | DevOps Backup |
| **Application Lead** | Dev Manager | +91-XXXX-XXXX | devmanager@apent.com | Tech Lead |
| **Business Continuity** | Operations Manager | +91-XXXX-XXXX | operations@apent.com | Assistant Manager |
| **Communications** | IT Manager | +91-XXXX-XXXX | itmanager@apent.com | Communications Lead |

### Escalation Matrix

1. **Level 1**: Database Administrator (0-15 minutes)
2. **Level 2**: DevOps Lead + Application Lead (15-30 minutes)
3. **Level 3**: IT Manager + Operations Manager (30-60 minutes)
4. **Level 4**: CTO + Business Leadership (60+ minutes)

---

## Disaster Scenarios

### Scenario 1: Primary Database Server Failure

**Symptoms:**
- Database connection timeouts
- Application errors: "Connection refused"
- Monitoring alerts: Database unavailable

**Immediate Actions:**
1. Verify server status: `ping $DB_HOST`
2. Check PostgreSQL service: `systemctl status postgresql`
3. Review system logs: `journalctl -u postgresql -n 50`

**Recovery Steps:**
```bash
# 1. Assess server status
ssh $DB_HOST
systemctl status postgresql

# 2. Attempt service restart
sudo systemctl restart postgresql

# 3. If restart fails, check disk space and logs
df -h /var/lib/postgresql
tail -f /var/log/postgresql/postgresql.log

# 4. If hardware failure, initiate failover to standby
# (See Scenario 3 for failover procedures)
```

### Scenario 2: Database Corruption

**Symptoms:**
- PostgreSQL startup failures
- Data inconsistency errors
- Index corruption messages

**Immediate Actions:**
1. Stop application traffic to database
2. Create emergency backup of current state
3. Assess corruption extent

**Recovery Steps:**
```bash
# 1. Stop PostgreSQL service
sudo systemctl stop postgresql

# 2. Create emergency backup
sudo cp -r /var/lib/postgresql/data /var/backups/emergency-$(date +%Y%m%d_%H%M%S)

# 3. Attempt repair
sudo -u postgres pg_resetwal /var/lib/postgresql/data

# 4. If repair fails, restore from latest backup
cd /opt/apent/scripts/backup
./postgres-restore.sh --mode immediate --backup-dir /var/backups/apent-postgresql
```

### Scenario 3: Complete Data Center Outage

**Symptoms:**
- All systems in primary data center unreachable
- Network connectivity lost
- Infrastructure monitoring alerts

**Immediate Actions:**
1. Confirm outage scope and duration estimate
2. Activate disaster recovery site
3. Notify stakeholders

**Recovery Steps:**
```bash
# 1. Activate DR site
ssh dr-server.apent.com

# 2. Restore latest backup to DR environment
cd /opt/apent-dr/scripts/backup
./postgres-restore.sh --mode immediate --recovery-dir /var/lib/postgresql-dr/data

# 3. Update DNS/load balancer to point to DR site
# 4. Start application services on DR infrastructure
docker-compose -f docker-compose.dr.yml up -d

# 5. Verify application functionality
curl -H "Accept: application/json" https://dr-api.apent.com/health
```

### Scenario 4: Data Loss/Accidental Deletion

**Symptoms:**
- Missing data reported by users
- Unexpected table drops
- Accidental bulk deletions

**Immediate Actions:**
1. Identify time of data loss
2. Stop write operations to prevent further changes
3. Assess scope of data loss

**Recovery Steps:**
```bash
# 1. Determine recovery point
# Last known good time: YYYY-MM-DD HH:MM:SS

# 2. Perform point-in-time recovery
cd /opt/apent/scripts/backup
./postgres-restore.sh --mode time --target-time "2025-08-08 14:30:00" --recovery-dir /var/lib/postgresql/recovery

# 3. Verify recovered data
# 4. Extract specific data if full restore not needed
pg_dump --table=specific_table recovered_db > lost_data.sql

# 5. Apply to production if verified
psql production_db < lost_data.sql
```

### Scenario 5: Ransomware/Security Breach

**Symptoms:**
- Encrypted database files
- Suspicious file modifications
- Security alerts

**Immediate Actions:**
1. **ISOLATE IMMEDIATELY** - Disconnect from network
2. Contact security team and law enforcement if required
3. Activate incident response plan

**Recovery Steps:**
```bash
# 1. Isolate affected systems (DO NOT POWER OFF)
# Network isolation only - preserve evidence

# 2. Activate clean DR environment
ssh clean-dr-server.apent.com

# 3. Restore from OFFLINE backup (pre-incident)
cd /opt/apent-clean/scripts/backup
./postgres-restore.sh --backup-dir /secure/offline-backups --target-time "2025-08-07 23:59:59"

# 4. Scan restored data for integrity
# 5. Rebuild affected systems from clean images
# 6. Implement additional security measures before reconnecting
```

---

## Recovery Procedures

### Prerequisites Checklist

Before starting any recovery procedure:

- [ ] **Contact emergency response team**
- [ ] **Document incident start time**
- [ ] **Notify stakeholders using communication plan**
- [ ] **Preserve evidence/logs for post-incident analysis**
- [ ] **Verify backup integrity and accessibility**
- [ ] **Ensure sufficient disk space for recovery**
- [ ] **Stop application services if required**

### Standard Recovery Process

#### Phase 1: Assessment (0-15 minutes)

```bash
# 1. Quick system assessment
./scripts/backup/disaster-assessment.sh

# 2. Check backup availability
./scripts/backup/postgres-backup.sh --dry-run --type full

# 3. Estimate recovery time
./scripts/backup/recovery-estimate.sh --scenario $SCENARIO_TYPE

# 4. Notify team and stakeholders
./scripts/notifications/send-incident-alert.sh --severity critical --scenario "$SCENARIO_TYPE"
```

#### Phase 2: Preparation (15-30 minutes)

```bash
# 1. Prepare recovery environment
mkdir -p /var/lib/postgresql/recovery
chmod 700 /var/lib/postgresql/recovery

# 2. Download required backups
aws s3 sync s3://apent-backups/latest/ /var/backups/apent-postgresql/

# 3. Verify backup integrity
./scripts/backup/verify-backup.sh --backup-dir /var/backups/apent-postgresql

# 4. Prepare application services for database change
./scripts/maintenance/prepare-maintenance-mode.sh
```

#### Phase 3: Recovery Execution (30 minutes - 2 hours)

```bash
# 1. Execute recovery based on scenario
case "$SCENARIO_TYPE" in
    "server-failure")
        ./scripts/backup/postgres-restore.sh --mode immediate
        ;;
    "data-corruption")
        ./scripts/backup/postgres-restore.sh --mode immediate --recovery-dir /var/lib/postgresql/recovery
        ;;
    "point-in-time")
        ./scripts/backup/postgres-restore.sh --mode time --target-time "$RECOVERY_TARGET_TIME"
        ;;
    "disaster-recovery")
        ./scripts/backup/postgres-restore.sh --mode immediate --recovery-dir /opt/dr/postgresql/data
        ;;
esac

# 2. Verify recovery success
./scripts/backup/verify-recovery.sh --data-dir /var/lib/postgresql/recovery/data

# 3. Update configuration for new database location if needed
./scripts/config/update-database-config.sh --new-host $RECOVERY_HOST --new-port $RECOVERY_PORT
```

#### Phase 4: Validation (1-2 hours)

```bash
# 1. Database integrity checks
psql -d apent_production -c "SELECT count(*) FROM pg_stat_activity;"
psql -d apent_production -f scripts/validation/data-integrity-check.sql

# 2. Application functionality tests
./scripts/testing/smoke-test-all-services.sh

# 3. Performance validation
./scripts/monitoring/run-performance-baseline.sh

# 4. User acceptance testing (critical functions only)
./scripts/testing/critical-path-test.sh
```

#### Phase 5: Service Restoration (2-4 hours)

```bash
# 1. Gradually restore application services
./scripts/deployment/rolling-restart.sh --service crm
./scripts/deployment/rolling-restart.sh --service finance
./scripts/deployment/rolling-restart.sh --service procurement

# 2. Update monitoring and alerting
./scripts/monitoring/update-monitoring-targets.sh --new-db-host $RECOVERY_HOST

# 3. Enable full traffic
./scripts/maintenance/exit-maintenance-mode.sh

# 4. Monitor for issues
./scripts/monitoring/watch-recovery-metrics.sh --duration 60m
```

---

## Communication Plan

### Internal Communications

#### Immediate Notification (0-5 minutes)
```bash
# Emergency alert to response team
curl -X POST -H "Content-Type: application/json" \
  -d '{
    "channel": "#emergency-response",
    "text": "🚨 DATABASE EMERGENCY - '$SCENARIO_TYPE'",
    "attachments": [{
      "color": "danger",
      "fields": [
        {"title": "Incident", "value": "'$SCENARIO_TYPE'", "short": true},
        {"title": "Database", "value": "'$DB_NAME'", "short": true},
        {"title": "Time", "value": "'$(date -Iseconds)'", "short": true},
        {"title": "Response Lead", "value": "'$RESPONSE_LEAD'", "short": true}
      ]
    }]
  }' $SLACK_WEBHOOK_URL
```

#### Status Updates (Every 15 minutes during active recovery)
```bash
# Progress updates
./scripts/notifications/send-status-update.sh \
  --incident-id $INCIDENT_ID \
  --status "Recovery in progress" \
  --progress "Phase 3: Executing recovery from backup" \
  --eta "45 minutes remaining"
```

### External Communications

#### Customer Communication Templates

**Initial Notification (< 30 minutes):**
```
Subject: [URGENT] APEnt Service Maintenance - Database Issues

Dear APEnt Users,

We are currently experiencing technical issues with our database systems that may affect service availability. Our technical team is actively working to resolve this issue.

Current Status: Investigating and implementing recovery procedures
Estimated Resolution: [ETA based on scenario]
Affected Services: [List of affected services]

We will provide updates every 30 minutes until resolved.

Thank you for your patience.
APEnt Operations Team
```

**Resolution Notification:**
```
Subject: [RESOLVED] APEnt Service Restoration Complete

Dear APEnt Users,

We are pleased to inform you that our database services have been fully restored and all APEnt services are now operating normally.

Issue Duration: [Start time] to [End time]
Root Cause: [Brief description]
Resolution: [Brief description of fix]

We sincerely apologize for any inconvenience caused and have implemented additional measures to prevent similar issues.

Thank you for your patience.
APEnt Operations Team
```

---

## Testing & Validation

### Pre-Recovery Tests

```bash
#!/bin/bash
# Pre-recovery validation script

echo "=== Pre-Recovery Validation ==="

# 1. Backup availability check
if [[ -d "$BACKUP_BASE_DIR/full" ]] && [[ $(ls -1 $BACKUP_BASE_DIR/full/ | wc -l) -gt 0 ]]; then
    echo "✅ Full backups available"
else
    echo "❌ No full backups found"
    exit 1
fi

# 2. Disk space check
AVAILABLE_SPACE=$(df $RECOVERY_DIR | awk 'NR==2{print $4}')
REQUIRED_SPACE=2000000  # 2GB
if [[ $AVAILABLE_SPACE -gt $REQUIRED_SPACE ]]; then
    echo "✅ Sufficient disk space available"
else
    echo "❌ Insufficient disk space"
    exit 1
fi

# 3. Network connectivity
if ping -c 3 $BACKUP_S3_ENDPOINT > /dev/null 2>&1; then
    echo "✅ Network connectivity to backup storage"
else
    echo "⚠️  Warning: Cannot reach backup storage"
fi

echo "Pre-recovery validation completed"
```

### Post-Recovery Tests

```bash
#!/bin/bash
# Post-recovery validation script

echo "=== Post-Recovery Validation ==="

# 1. Database connectivity
if PGPASSWORD="$DB_PASSWORD" psql -h $RECOVERY_HOST -U $DB_USER -d $DB_NAME -c "SELECT 1;" > /dev/null 2>&1; then
    echo "✅ Database connectivity successful"
else
    echo "❌ Database connectivity failed"
    exit 1
fi

# 2. Data integrity checks
TABLE_COUNT=$(PGPASSWORD="$DB_PASSWORD" psql -h $RECOVERY_HOST -U $DB_USER -d $DB_NAME -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema NOT IN ('information_schema', 'pg_catalog');" | tr -d ' ')
if [[ $TABLE_COUNT -gt 10 ]]; then
    echo "✅ Tables recovered: $TABLE_COUNT"
else
    echo "❌ Insufficient tables recovered: $TABLE_COUNT"
    exit 1
fi

# 3. Critical data verification
USER_COUNT=$(PGPASSWORD="$DB_PASSWORD" psql -h $RECOVERY_HOST -U $DB_USER -d $DB_NAME -t -c "SELECT COUNT(*) FROM users;" | tr -d ' ')
if [[ $USER_COUNT -gt 0 ]]; then
    echo "✅ User data recovered: $USER_COUNT records"
else
    echo "❌ No user data found"
    exit 1
fi

# 4. Application service tests
for service in api crm finance procurement; do
    if curl -f "http://localhost:300${service: -1}/health" > /dev/null 2>&1; then
        echo "✅ Service $service responding"
    else
        echo "❌ Service $service not responding"
    fi
done

echo "Post-recovery validation completed"
```

---

## Post-Recovery Checklist

### Immediate Actions (0-2 hours post-recovery)

- [ ] **Verify all critical services are operational**
- [ ] **Confirm data integrity with business users**
- [ ] **Monitor system performance and error rates**
- [ ] **Update monitoring systems with new database endpoints**
- [ ] **Notify all stakeholders of service restoration**
- [ ] **Document recovery timeline and actions taken**

### Short-term Actions (24-48 hours post-recovery)

- [ ] **Conduct post-incident review meeting**
- [ ] **Update disaster recovery procedures based on lessons learned**
- [ ] **Verify backup processes are functioning correctly**
- [ ] **Review and update monitoring and alerting rules**
- [ ] **Test application functionality with business users**
- [ ] **Create detailed incident report**

### Long-term Actions (1-2 weeks post-recovery)

- [ ] **Implement preventive measures identified in post-incident review**
- [ ] **Update disaster recovery documentation**
- [ ] **Conduct disaster recovery drill to validate improvements**
- [ ] **Review and update RTO/RPO targets if needed**
- [ ] **Update emergency contact information**
- [ ] **Review backup retention and testing procedures**

---

## Appendix

### A. Emergency Contact Information

```yaml
# Emergency Contacts Configuration
emergency_contacts:
  database_team:
    primary: "dba@apent.com"
    secondary: "backup-dba@apent.com"
    phone: "+91-XXXX-XXXX"
  
  devops_team:
    primary: "devops@apent.com"
    secondary: "devops-backup@apent.com"
    phone: "+91-XXXX-XXXX"
  
  management:
    primary: "operations@apent.com"
    secondary: "itmanager@apent.com"
    phone: "+91-XXXX-XXXX"

notification_channels:
  slack: "#emergency-response"
  email: "alerts@apent.com"
  sms: "+91-XXXX-XXXX"
```

### B. Common Commands Quick Reference

```bash
# Backup Operations
./scripts/backup/postgres-backup.sh --type full --s3-bucket apent-backups
./scripts/backup/postgres-backup.sh --type incremental
./scripts/backup/postgres-backup.sh --type wal

# Recovery Operations
./scripts/backup/postgres-restore.sh --mode immediate
./scripts/backup/postgres-restore.sh --mode time --target-time "2025-08-08 10:30:00"
./scripts/backup/postgres-restore.sh --mode lsn --target-lsn "0/1234567"

# Health Checks
systemctl status postgresql
pg_isready -h $DB_HOST -p $DB_PORT
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "SELECT version();"

# Monitoring
tail -f /var/log/postgresql/postgresql.log
journalctl -u postgresql -f
htop
iostat -x 1
```

### C. Configuration Files

**PostgreSQL Recovery Configuration Template:**
```ini
# postgresql.auto.conf - Recovery configuration
restore_command = 'cp /var/backups/apent-postgresql/wal/%f %p'
recovery_target_time = '2025-08-08 10:30:00'
recovery_target_action = 'promote'
hot_standby = on
archive_cleanup_command = 'pg_archivecleanup /var/backups/apent-postgresql/wal %r'
```

**Backup Environment Variables:**
```bash
# Environment configuration for backup scripts
export BACKUP_BASE_DIR="/var/backups/apent-postgresql"
export RETENTION_DAYS="30"
export S3_BUCKET="apent-backups"
export DB_HOST="localhost"
export DB_PORT="5432"
export DB_NAME="apent_production"
export DB_USER="postgres"
export NOTIFICATION_WEBHOOK="https://hooks.slack.com/services/YOUR/WEBHOOK/URL"
```

### D. Recovery Time Estimates

| Scenario | Data Size | Estimated Recovery Time |
|----------|-----------|------------------------|
| Service restart | N/A | 2-5 minutes |
| Minor corruption repair | < 100GB | 15-30 minutes |
| Full restore from backup | < 100GB | 30-60 minutes |
| Full restore from backup | 100GB-1TB | 1-4 hours |
| Point-in-time recovery | < 100GB | 45-90 minutes |
| Disaster recovery (DR site) | < 100GB | 2-6 hours |

### E. Incident Severity Levels

| Level | Description | Response Time | Escalation |
|-------|-------------|---------------|------------|
| **P1 - Critical** | Complete service outage | < 15 minutes | Immediate |
| **P2 - High** | Major functionality impaired | < 30 minutes | Level 2 team |
| **P3 - Medium** | Minor issues, workarounds available | < 2 hours | Standard process |
| **P4 - Low** | Planned maintenance, minor bugs | < 24 hours | Normal workflow |

---

**Document Version:** 1.0  
**Last Updated:** August 8, 2025  
**Next Review:** November 8, 2025  
**Document Owner:** APEnt Database Team  
**Approved By:** IT Manager, Operations Manager

---

*This disaster recovery playbook should be reviewed and updated quarterly or after any major infrastructure changes. All team members should be familiar with their roles and responsibilities outlined in this document.*
