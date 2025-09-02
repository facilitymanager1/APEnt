#!/bin/bash
set -e

echo "Setting up PostgreSQL replica..."

# Wait for primary to be ready
until pg_isready -h postgres-primary -U replicator; do
  echo "Waiting for primary database to be ready..."
  sleep 5
done

# Stop PostgreSQL if running
pg_ctl -D "$PGDATA" -m fast -w stop || true

# Remove existing data directory
rm -rf "$PGDATA"/*

# Create base backup from primary
echo "Creating base backup from primary..."
pg_basebackup -h postgres-primary -D "$PGDATA" -U replicator -v -P -W

# Create recovery configuration
echo "standby_mode = 'on'" >> "$PGDATA/recovery.conf"
echo "primary_conninfo = 'host=postgres-primary port=5432 user=replicator password=$POSTGRES_REPLICATION_PASSWORD application_name=replica1'" >> "$PGDATA/recovery.conf"
echo "primary_slot_name = 'replica_slot_1'" >> "$PGDATA/recovery.conf"
echo "trigger_file = '/tmp/promote_replica'" >> "$PGDATA/recovery.conf"

# Create replication slot on primary if it doesn't exist
psql -h postgres-primary -U postgres -c "SELECT pg_create_physical_replication_slot('replica_slot_1');" || true

# Set proper permissions
chown -R postgres:postgres "$PGDATA"
chmod 700 "$PGDATA"

echo "PostgreSQL replica setup complete!"

# Start PostgreSQL
exec postgres -c config_file=/etc/postgresql/postgresql.conf
