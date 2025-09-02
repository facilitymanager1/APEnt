# Integration Deployment Guide

This guide covers deploying the integration samples to production environments.

## Production Checklist

### Security Requirements

- [ ] All API credentials stored in secure vault (Azure Key Vault, AWS Secrets Manager)
- [ ] Webhook signatures properly verified with timing-safe comparison
- [ ] TLS 1.2+ enforced for all external communications
- [ ] Rate limiting implemented for webhook endpoints
- [ ] Input validation and sanitization enabled
- [ ] Audit logging configured for all transactions

### Performance Requirements

- [ ] Connection pooling configured for database connections
- [ ] Circuit breakers implemented for external API calls
- [ ] Retry logic with exponential backoff
- [ ] Monitoring and alerting configured
- [ ] Load balancing for high availability
- [ ] Caching strategy for frequently accessed data

### Compliance Requirements

- [ ] Data retention policies implemented
- [ ] PCI DSS compliance for payment data (if applicable)
- [ ] GDPR compliance for customer data
- [ ] Audit trail for all financial transactions
- [ ] Backup and disaster recovery procedures

## Environment Configuration

### Production Environment Variables

```bash
# Application
NODE_ENV=production
PORT=3000
LOG_LEVEL=info

# Database
DATABASE_URL=postgresql://username:password@prod-db:5432/apent_prod
DATABASE_POOL_SIZE=20
DATABASE_TIMEOUT=30000

# Bank of Baroda - Production
BOB_CLIENT_ID=prod_client_id
BOB_CLIENT_SECRET=prod_client_secret
BOB_WEBHOOK_SECRET=prod_webhook_secret
BOB_API_BASE_URL=https://api.bankofbaroda.com
BOB_TIMEOUT=30000
BOB_RETRY_ATTEMPTS=3

# Tally ERP
TALLY_SERVER_URL=https://tally.company.com:9000
TALLY_COMPANY_NAME=APEnt Technologies Pvt Ltd
TALLY_USERNAME=tally_api_user
TALLY_PASSWORD=tally_api_password
TALLY_TIMEOUT=10000

# Security
JWT_SECRET=your_jwt_secret_here
WEBHOOK_SECRET_KEY=your_webhook_secret_here
ENCRYPTION_KEY=your_encryption_key_here

# Monitoring
SENTRY_DSN=your_sentry_dsn
NEW_RELIC_LICENSE_KEY=your_newrelic_key
DATADOG_API_KEY=your_datadog_key

# Redis (for caching and queues)
REDIS_URL=redis://redis-cluster:6379
REDIS_PASSWORD=redis_password

# Message Queue
RABBITMQ_URL=amqp://username:password@rabbitmq:5672
```

## Docker Deployment

### Dockerfile

```dockerfile
FROM node:18-alpine AS builder

WORKDIR /app
COPY package*.json ./
COPY tsconfig.json ./
COPY packages/ ./packages/
COPY apps/ ./apps/

RUN npm ci --only=production && npm run build

FROM node:18-alpine AS runtime

RUN apk add --no-cache dumb-init

WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./

USER node

EXPOSE 3000

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/apps/api/index.js"]
```

### Docker Compose (Production)

```yaml
version: '3.8'

services:
  api:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://postgres:password@db:5432/apent_prod
    depends_on:
      - db
      - redis
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  db:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: apent_prod
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./infra/database/schema.sql:/docker-entrypoint-initdb.d/schema.sql
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    command: redis-server --requirepass redis_password
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - api
    restart: unless-stopped

volumes:
  postgres_data:
```

## Kubernetes Deployment

### Namespace

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: apent-prod
```

### ConfigMap

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: apent-config
  namespace: apent-prod
data:
  NODE_ENV: "production"
  LOG_LEVEL: "info"
  BOB_API_BASE_URL: "https://api.bankofbaroda.com"
  TALLY_SERVER_URL: "https://tally.company.com:9000"
```

### Secret

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: apent-secrets
  namespace: apent-prod
type: Opaque
data:
  DATABASE_URL: <base64-encoded-database-url>
  BOB_CLIENT_SECRET: <base64-encoded-bob-secret>
  JWT_SECRET: <base64-encoded-jwt-secret>
```

### Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: apent-api
  namespace: apent-prod
spec:
  replicas: 3
  selector:
    matchLabels:
      app: apent-api
  template:
    metadata:
      labels:
        app: apent-api
    spec:
      containers:
      - name: api
        image: apent/api:latest
        ports:
        - containerPort: 3000
        envFrom:
        - configMapRef:
            name: apent-config
        - secretRef:
            name: apent-secrets
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /ready
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
```

### Service

```yaml
apiVersion: v1
kind: Service
metadata:
  name: apent-api-service
  namespace: apent-prod
spec:
  selector:
    app: apent-api
  ports:
  - protocol: TCP
    port: 80
    targetPort: 3000
  type: ClusterIP
```

### Ingress

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: apent-ingress
  namespace: apent-prod
  annotations:
    kubernetes.io/ingress.class: nginx
    cert-manager.io/cluster-issuer: letsencrypt-prod
spec:
  tls:
  - hosts:
    - api.apent.com
    secretName: apent-tls
  rules:
  - host: api.apent.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: apent-api-service
            port:
              number: 80
```

## Database Migrations

### Migration Strategy

1. **Backup Production Database**
   ```bash
   pg_dump $DATABASE_URL > backup_$(date +%Y%m%d_%H%M%S).sql
   ```

2. **Test Migrations in Staging**
   ```bash
   npm run migrate:up
   npm run test:integration
   ```

3. **Deploy with Zero Downtime**
   ```bash
   # Apply backward-compatible migrations first
   npm run migrate:up
   
   # Deploy new application version
   kubectl rollout restart deployment/apent-api
   
   # Apply breaking changes after deployment
   npm run migrate:cleanup
   ```

## Monitoring and Alerting

### Health Check Endpoints

```typescript
// Health check implementation
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version
  });
});

app.get('/ready', async (req, res) => {
  try {
    // Check database connectivity
    await db.query('SELECT 1');
    
    // Check external service connectivity
    await checkBoBConnectivity();
    await checkTallyConnectivity();
    
    res.json({ status: 'ready' });
  } catch (error) {
    res.status(503).json({ status: 'not ready', error: error.message });
  }
});
```

### Prometheus Metrics

```typescript
import promClient from 'prom-client';

// Request duration histogram
const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code']
});

// Payment processing counter
const paymentCounter = new promClient.Counter({
  name: 'payments_total',
  help: 'Total number of payments processed',
  labelNames: ['status', 'payment_method']
});

// Tally sync gauge
const tallySyncGauge = new promClient.Gauge({
  name: 'tally_sync_pending',
  help: 'Number of pending Tally synchronizations'
});
```

### Grafana Dashboard

Key metrics to monitor:

1. **Application Metrics**
   - Request rate and response times
   - Error rates by endpoint
   - Active connections
   - Memory and CPU usage

2. **Business Metrics**
   - Payment success/failure rates
   - Transaction volumes and amounts
   - Tally sync success rates
   - Webhook processing times

3. **Infrastructure Metrics**
   - Database connection pool usage
   - Queue depth and processing rates
   - Cache hit/miss rates
   - Disk and network I/O

### Alerting Rules

```yaml
groups:
- name: apent-alerts
  rules:
  - alert: HighErrorRate
    expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.1
    for: 2m
    labels:
      severity: critical
    annotations:
      summary: High error rate detected

  - alert: PaymentProcessingDown
    expr: up{job="payment-processor"} == 0
    for: 1m
    labels:
      severity: critical
    annotations:
      summary: Payment processing service is down

  - alert: TallySyncLag
    expr: tally_sync_pending > 100
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: Tally synchronization is lagging
```

## Backup and Recovery

### Database Backup

```bash
#!/bin/bash
# Daily backup script

BACKUP_DIR="/backups/postgresql"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/apent_backup_$TIMESTAMP.sql"

# Create backup
pg_dump $DATABASE_URL > $BACKUP_FILE

# Compress backup
gzip $BACKUP_FILE

# Upload to cloud storage
aws s3 cp $BACKUP_FILE.gz s3://apent-backups/database/

# Cleanup old backups (keep 30 days)
find $BACKUP_DIR -name "*.sql.gz" -mtime +30 -delete
```

### Application Data Backup

```bash
#!/bin/bash
# Backup application logs and configuration

BACKUP_DIR="/backups/application"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Backup logs
tar -czf $BACKUP_DIR/logs_$TIMESTAMP.tar.gz /app/logs/

# Backup configuration
kubectl get configmap apent-config -o yaml > $BACKUP_DIR/config_$TIMESTAMP.yaml
kubectl get secret apent-secrets -o yaml > $BACKUP_DIR/secrets_$TIMESTAMP.yaml
```

### Disaster Recovery Plan

1. **RTO (Recovery Time Objective)**: 4 hours
2. **RPO (Recovery Point Objective)**: 1 hour

**Recovery Steps:**

1. **Assess Damage**
   - Identify failed components
   - Determine data loss extent

2. **Restore Infrastructure**
   - Provision new servers/containers
   - Restore from infrastructure as code

3. **Restore Database**
   - Restore from latest backup
   - Apply transaction logs if available

4. **Restore Application**
   - Deploy application from CI/CD pipeline
   - Restore configuration and secrets

5. **Validate Recovery**
   - Run health checks
   - Verify business-critical functions
   - Perform end-to-end testing

## Performance Optimization

### Database Optimization

```sql
-- Create indexes for frequently queried columns
CREATE INDEX CONCURRENTLY idx_payments_status_created 
ON payments(status, created_at);

CREATE INDEX CONCURRENTLY idx_invoices_sync_status 
ON invoices(tally_sync_status, updated_at);

-- Enable query plan caching
ALTER SYSTEM SET shared_preload_libraries = 'pg_stat_statements';
```

### Application Optimization

```typescript
// Connection pooling
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Caching frequently accessed data
const cache = new Redis(process.env.REDIS_URL);

async function getCachedCustomer(customerId: string) {
  const cached = await cache.get(`customer:${customerId}`);
  if (cached) {
    return JSON.parse(cached);
  }
  
  const customer = await db.getCustomer(customerId);
  await cache.setex(`customer:${customerId}`, 3600, JSON.stringify(customer));
  return customer;
}
```

## Security Hardening

### Application Security

```typescript
// Security middleware
app.use(helmet());
app.use(rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
}));

// Input validation
const paymentSchema = Joi.object({
  amount: Joi.number().positive().required(),
  currency: Joi.string().valid('INR').required(),
  // ... other validations
});

// SQL injection prevention
const query = 'SELECT * FROM payments WHERE id = $1';
const result = await pool.query(query, [paymentId]);
```

### Infrastructure Security

```yaml
# Network policies
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: apent-network-policy
spec:
  podSelector:
    matchLabels:
      app: apent-api
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: nginx-ingress
    ports:
    - protocol: TCP
      port: 3000
```

This deployment guide ensures your integration samples are production-ready with proper security, monitoring, and disaster recovery procedures.
