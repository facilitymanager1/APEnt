# APEnt Infrastructure Deployment Guide

## Overview

This guide covers the deployment of APEnt's core services using Docker Compose and Kubernetes. The infrastructure includes:

- **API Gateway**: Central entry point for all services
- **PostgreSQL**: Primary database with read replica
- **Redis**: Caching and message queue
- **Microservices**: Finance, Procurement, CRM, Audit
- **Tally Sync Agent**: Integration with Tally ERP
- **Worker Queue**: Background job processing

## Architecture

```mermaid
graph TB
    Client[Client Applications] --> Ingress[Ingress Controller]
    Ingress --> API[API Gateway]
    
    API --> Finance[Finance Service]
    API --> Procurement[Procurement Service]
    API --> CRM[CRM Service]
    API --> Audit[Audit Service]
    API --> TallySync[Tally Sync Service]
    
    Finance --> PG_Primary[PostgreSQL Primary]
    Procurement --> PG_Primary
    CRM --> PG_Primary
    Audit --> PG_Primary
    TallySync --> PG_Primary
    
    PG_Primary --> PG_Replica[PostgreSQL Replica]
    
    API --> Redis[Redis Cache]
    Workers[Worker Queue] --> Redis_Queue[Redis Queue]
    
    TallySync --> Tally[Tally ERP System]
```

## Prerequisites

### Docker Deployment
- Docker Desktop 20.10+
- Docker Compose 2.0+
- 8GB+ RAM available
- 20GB+ disk space

### Kubernetes Deployment
- Kubernetes cluster 1.21+
- kubectl configured
- NGINX Ingress Controller
- cert-manager (for SSL)
- StorageClass configured (gp2, standard, etc.)

## Quick Start

### Docker Compose Deployment

1. **Clone and navigate to project:**
   ```bash
   cd APEnt
   ```

2. **Copy and configure environment:**
   ```bash
   cp docker-compose.env .env
   # Edit .env file with your configuration
   ```

3. **Deploy services:**
   ```bash
   # Windows
   scripts\deploy-docker.bat
   
   # Linux/macOS
   docker compose up -d --build
   ```

4. **Verify deployment:**
   ```bash
   docker compose ps
   curl http://localhost:3000/health
   ```

### Kubernetes Deployment

1. **Configure cluster access:**
   ```bash
   kubectl cluster-info
   ```

2. **Update configuration:**
   ```bash
   # Edit k8s/production/secrets.yaml with actual secrets
   # Edit k8s/production/ingress-policies.yaml with your domain
   ```

3. **Deploy:**
   ```bash
   chmod +x scripts/deploy-k8s.sh
   ./scripts/deploy-k8s.sh
   ```

4. **Verify deployment:**
   ```bash
   kubectl get all -n apent-production
   ```

## Configuration

### Environment Variables

Key configuration options (see `docker-compose.env` for complete list):

```bash
# Database
POSTGRES_PASSWORD=secure_password_change_me_in_production
DATABASE_URL=postgresql://apent_user:password@postgres:5432/apent

# Authentication
JWT_SECRET=your_jwt_secret_minimum_32_chars
ENCRYPTION_KEY=your_encryption_key_exactly_32_chars

# Indian Business Config
DEFAULT_CURRENCY=INR
DEFAULT_LOCALE=en-IN
GST_STANDARD_RATE=18
TDS_PROFESSIONAL_RATE=10

# Banking Integration
BOB_CLIENT_ID=your_bob_client_id
BOB_CLIENT_SECRET=your_bob_client_secret

# Tally Integration
TALLY_HOST=localhost
TALLY_PORT=9000
TALLY_COMPANY=Default Company
```

### Service Ports

| Service | Docker Port | K8s Port | Description |
|---------|-------------|----------|-------------|
| API Gateway | 3000 | 3000 | Main API endpoint |
| Finance | 3001 | 3001 | Finance microservice |
| Procurement | 3002 | 3002 | Procurement microservice |
| CRM | 3003 | 3003 | CRM microservice |
| Audit | 3004 | 3004 | Audit microservice |
| Tally Sync | 3005 | 3005 | Tally integration |
| PostgreSQL | 5432 | 5432 | Primary database |
| PostgreSQL Replica | 5433 | 5432 | Read replica |
| Redis Cache | 6379 | 6379 | Cache & sessions |
| Redis Queue | 6380 | 6379 | Message queue |

## Database Setup

### PostgreSQL Configuration

The setup includes:
- Primary database for writes
- Read replica for analytics queries
- Streaming replication
- Indian locale (en_IN.UTF-8)
- Asia/Kolkata timezone

### Initial Setup

1. **Database migrations:**
   ```bash
   # Docker
   docker compose exec api npm run migrate
   
   # Kubernetes
   kubectl apply -f k8s/jobs/migration-job.yaml
   ```

2. **Seed data:**
   ```bash
   # Docker
   docker compose exec api npm run seed
   ```

## Security Considerations

### Secrets Management

1. **Change default passwords:**
   - Update all `_PASSWORD` variables
   - Generate secure JWT secrets (min 32 chars)
   - Create unique encryption keys (exactly 32 chars)

2. **API Keys:**
   - Configure Bank of Baroda credentials
   - Set up SMS/WhatsApp provider keys
   - Generate webhook secrets

3. **Network Security:**
   - Services communicate via internal networks
   - External access only through API Gateway
   - Network policies restrict pod communication

### SSL/TLS

1. **Docker Compose:**
   - Use reverse proxy (nginx/traefik)
   - Configure SSL certificates
   - Enable HTTPS redirects

2. **Kubernetes:**
   - cert-manager for automatic certificates
   - Ingress handles SSL termination
   - Force HTTPS redirects

## Monitoring & Observability

### Health Checks

All services include health endpoints:
```bash
# Check service health
curl http://localhost:3000/health
curl http://localhost:3001/health  # Finance
curl http://localhost:3002/health  # Procurement
```

### Logging

1. **Docker Compose:**
   ```bash
   # View all logs
   docker compose logs
   
   # Follow specific service
   docker compose logs -f api
   ```

2. **Kubernetes:**
   ```bash
   # View pod logs
   kubectl logs -f deployment/apent-api -n apent-production
   
   # View all logs
   kubectl logs -l app.kubernetes.io/name=apent -n apent-production
   ```

### Metrics

Services expose metrics on port 9090:
- Application metrics
- Database connection pools
- Redis cache hit rates
- Queue processing stats

## Backup & Recovery

### Database Backup

1. **Docker Compose:**
   ```bash
   # Create backup
   docker compose exec postgres-primary pg_dump -U apent_user apent > backup.sql
   
   # Restore backup
   docker compose exec -T postgres-primary psql -U apent_user apent < backup.sql
   ```

2. **Kubernetes:**
   ```bash
   # Create backup
   kubectl exec -it postgres-primary-0 -n apent-production -- pg_dump -U apent_user apent > backup.sql
   ```

### Persistent Data

- PostgreSQL data: `postgres_primary_data`, `postgres_replica_data`
- Redis data: `redis_data`, `redis_queue_data`
- Tally sync data: `tally_sync_data`
- Application logs: `./logs` directory

## Scaling

### Horizontal Pod Autoscaler (Kubernetes)

Services auto-scale based on CPU/memory:
```yaml
minReplicas: 3
maxReplicas: 10
targetCPU: 70%
targetMemory: 80%
```

### Manual Scaling

1. **Docker Compose:**
   ```bash
   docker compose up -d --scale api=3 --scale finance-service=2
   ```

2. **Kubernetes:**
   ```bash
   kubectl scale deployment apent-api --replicas=5 -n apent-production
   ```

## Troubleshooting

### Common Issues

1. **Services not starting:**
   ```bash
   # Check logs
   docker compose logs service-name
   
   # Verify environment variables
   docker compose config
   ```

2. **Database connection issues:**
   ```bash
   # Test connectivity
   docker compose exec api pg_isready -h postgres-primary -U apent_user
   
   # Check database logs
   docker compose logs postgres-primary
   ```

3. **Redis connection issues:**
   ```bash
   # Test Redis
   docker compose exec redis redis-cli ping
   
   # Check Redis logs
   docker compose logs redis
   ```

### Performance Tuning

1. **Database:**
   - Adjust `shared_buffers` and `effective_cache_size`
   - Monitor slow queries
   - Optimize connection pool settings

2. **Redis:**
   - Configure appropriate `maxmemory` settings
   - Use appropriate eviction policies
   - Monitor memory usage

3. **Application:**
   - Adjust worker concurrency
   - Optimize database queries
   - Enable HTTP/2 and gzip compression

## Maintenance

### Updates

1. **Rolling updates (Kubernetes):**
   ```bash
   kubectl set image deployment/apent-api apent-api=apent/api:v1.1.0 -n apent-production
   ```

2. **Blue-green deployment:**
   - Deploy to staging namespace
   - Validate functionality
   - Switch traffic via ingress

### Database Maintenance

1. **Vacuum and analyze:**
   ```sql
   VACUUM ANALYZE;
   REINDEX DATABASE apent;
   ```

2. **Update statistics:**
   ```sql
   ANALYZE;
   ```

## Indian Compliance Features

### GST Integration
- Automatic GST calculations (18%, 5%, 0%)
- GST number validation
- GST return preparation

### TDS Compliance
- TDS calculations (10% professional, 2% contractor)
- TDS certificates generation
- Threshold management (₹30,000)

### Banking Integration
- Bank of Baroda API integration
- RTGS/NEFT/IMPS support
- Virtual account management
- Webhook handling for payment status

### Tally ERP Integration
- Real-time data synchronization
- XML and ODBC connectivity
- Sales invoice processing
- Chart of accounts sync

## Support

For issues and questions:
1. Check logs first
2. Review configuration
3. Consult this documentation
4. Contact support team

---

**Note**: This infrastructure is configured for Indian business requirements with INR currency, Indian locale, GST compliance, and Tally ERP integration.
