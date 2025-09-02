#!/bin/bash

# APEnt Kubernetes Deployment Script
# This script deploys the APEnt application to Kubernetes

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE=${1:-apent-production}
KUBECTL=${KUBECTL:-kubectl}

echo -e "${BLUE}🚀 APEnt Kubernetes Deployment${NC}"
echo -e "${BLUE}================================${NC}"
echo "Namespace: $NAMESPACE"
echo "Kubectl: $KUBECTL"
echo ""

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
echo -e "${YELLOW}📋 Checking prerequisites...${NC}"
if ! command_exists kubectl; then
    echo -e "${RED}❌ kubectl is not installed${NC}"
    exit 1
fi

if ! command_exists docker; then
    echo -e "${RED}❌ docker is not installed${NC}"
    exit 1
fi

# Check if cluster is accessible
if ! $KUBECTL cluster-info >/dev/null 2>&1; then
    echo -e "${RED}❌ Cannot connect to Kubernetes cluster${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Prerequisites check passed${NC}"
echo ""

# Function to apply manifests with retry
apply_manifest() {
    local file=$1
    local description=$2
    local max_attempts=3
    local attempt=1

    while [ $attempt -le $max_attempts ]; do
        echo -e "${BLUE}📦 Applying $description (attempt $attempt/$max_attempts)${NC}"
        
        if $KUBECTL apply -f "$file"; then
            echo -e "${GREEN}✅ Successfully applied $description${NC}"
            return 0
        else
            echo -e "${YELLOW}⚠️ Failed to apply $description (attempt $attempt/$max_attempts)${NC}"
            attempt=$((attempt + 1))
            sleep 5
        fi
    done
    
    echo -e "${RED}❌ Failed to apply $description after $max_attempts attempts${NC}"
    return 1
}

# Function to wait for deployment
wait_for_deployment() {
    local deployment=$1
    local namespace=$2
    local timeout=${3:-300}
    
    echo -e "${BLUE}⏳ Waiting for deployment $deployment to be ready...${NC}"
    
    if $KUBECTL wait --for=condition=available --timeout="${timeout}s" deployment/"$deployment" -n "$namespace"; then
        echo -e "${GREEN}✅ Deployment $deployment is ready${NC}"
        return 0
    else
        echo -e "${RED}❌ Timeout waiting for deployment $deployment${NC}"
        return 1
    fi
}

# Function to wait for statefulset
wait_for_statefulset() {
    local statefulset=$1
    local namespace=$2
    local timeout=${3:-600}
    
    echo -e "${BLUE}⏳ Waiting for statefulset $statefulset to be ready...${NC}"
    
    if $KUBECTL wait --for=condition=ready --timeout="${timeout}s" pod -l app.kubernetes.io/name="$statefulset" -n "$namespace"; then
        echo -e "${GREEN}✅ StatefulSet $statefulset is ready${NC}"
        return 0
    else
        echo -e "${RED}❌ Timeout waiting for statefulset $statefulset${NC}"
        return 1
    fi
}

# Create namespace
echo -e "${BLUE}🏗️ Setting up namespace...${NC}"
apply_manifest "k8s/namespace.yaml" "namespace"
echo ""

# Apply secrets (should be done first)
echo -e "${BLUE}🔐 Applying secrets...${NC}"
apply_manifest "k8s/production/secrets.yaml" "secrets"
echo ""

# Apply ConfigMaps
echo -e "${BLUE}⚙️ Applying configuration...${NC}"
apply_manifest "k8s/production/configmap.yaml" "application config"
apply_manifest "k8s/production/database-configs.yaml" "database configs"
echo ""

# Deploy databases first
echo -e "${BLUE}🗄️ Deploying databases...${NC}"
apply_manifest "k8s/production/postgres.yaml" "PostgreSQL"
echo ""

# Wait for PostgreSQL primary to be ready
wait_for_statefulset "postgres" "$NAMESPACE" 600

echo -e "${BLUE}📡 Deploying Redis...${NC}"
apply_manifest "k8s/production/redis.yaml" "Redis"
echo ""

# Wait for Redis to be ready
wait_for_deployment "redis" "$NAMESPACE" 300
wait_for_deployment "redis-queue" "$NAMESPACE" 300

# Deploy microservices
echo -e "${BLUE}🔧 Deploying microservices...${NC}"
apply_manifest "k8s/production/microservices.yaml" "microservices"
echo ""

# Wait for microservices to be ready
wait_for_deployment "finance-service" "$NAMESPACE" 300
wait_for_deployment "procurement-service" "$NAMESPACE" 300

# Deploy workers and sync services
echo -e "${BLUE}👷 Deploying workers and sync services...${NC}"
apply_manifest "k8s/production/workers.yaml" "workers and sync services"
echo ""

# Wait for workers to be ready
wait_for_deployment "tally-sync-service" "$NAMESPACE" 600
wait_for_deployment "worker-queue" "$NAMESPACE" 300

# Deploy API Gateway
echo -e "${BLUE}🌐 Deploying API Gateway...${NC}"
apply_manifest "k8s/production/api.yaml" "API Gateway"
echo ""

# Wait for API Gateway to be ready
wait_for_deployment "apent-api" "$NAMESPACE" 300

# Apply ingress and policies
echo -e "${BLUE}🔒 Applying ingress and policies...${NC}"
apply_manifest "k8s/production/ingress-policies.yaml" "ingress and policies"
echo ""

# Check deployment status
echo -e "${BLUE}📊 Checking deployment status...${NC}"
echo ""

echo -e "${BLUE}Services:${NC}"
$KUBECTL get services -n "$NAMESPACE"
echo ""

echo -e "${BLUE}Pods:${NC}"
$KUBECTL get pods -n "$NAMESPACE"
echo ""

echo -e "${BLUE}Ingress:${NC}"
$KUBECTL get ingress -n "$NAMESPACE"
echo ""

# Run database migrations if needed
echo -e "${BLUE}🔄 Running database migrations...${NC}"
if $KUBECTL get job migration-job -n "$NAMESPACE" >/dev/null 2>&1; then
    echo "Migration job already exists, skipping..."
else
    if [ -f "k8s/jobs/migration-job.yaml" ]; then
        apply_manifest "k8s/jobs/migration-job.yaml" "database migration"
        $KUBECTL wait --for=condition=complete --timeout=300s job/migration-job -n "$NAMESPACE"
        echo -e "${GREEN}✅ Database migrations completed${NC}"
    else
        echo -e "${YELLOW}⚠️ Migration job manifest not found, skipping migrations${NC}"
    fi
fi
echo ""

# Final status check
echo -e "${GREEN}🎉 APEnt deployment completed!${NC}"
echo ""
echo -e "${BLUE}📋 Quick Status:${NC}"
echo "Namespace: $NAMESPACE"
echo "API Gateway: http://$(kubectl get ingress apent-ingress -n "$NAMESPACE" -o jsonpath='{.spec.rules[0].host}')"
echo ""

echo -e "${BLUE}🔍 Useful commands:${NC}"
echo "  View all resources: kubectl get all -n $NAMESPACE"
echo "  View logs: kubectl logs -f deployment/apent-api -n $NAMESPACE"
echo "  Port forward API: kubectl port-forward service/apent-api-service 3000:3000 -n $NAMESPACE"
echo "  Port forward PostgreSQL: kubectl port-forward service/postgres-primary-service 5432:5432 -n $NAMESPACE"
echo ""

echo -e "${GREEN}✅ APEnt is ready for use!${NC}"
