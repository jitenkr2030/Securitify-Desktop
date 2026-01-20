# Securitify LocalHub Kubernetes Deployment

This directory contains Kubernetes manifests for deploying Securitify LocalHub to a production Kubernetes cluster.

## Prerequisites

- Kubernetes 1.24+
- kubectl configured with cluster access
- Helm 3.10+ (optional, for some components)
- Cert-manager (for TLS certificates)
- Ingress-nginx controller

## Quick Start

### 1. Create Secrets

First, create a `.secrets.env` file with your secrets:

```bash
# .secrets.env
POSTGRES_PASSWORD=your-secure-password
REDIS_PASSWORD=your-secure-password
JWT_SECRET_KEY=your-jwt-secret
SESSION_SECRET_KEY=your-session-secret
ENCRYPTION_KEY=your-encryption-key
```

### 2. Apply Manifests

Using Kustomize (recommended):

```bash
# Apply base configuration
kubectl apply -k ops/k8s/

# Or apply individual manifests
kubectl apply -f ops/k8s/namespace.yaml
kubectl apply -f ops/k8s/configmap.yaml
kubectl apply -f ops/k8s/secrets.yaml
kubectl apply -f ops/k8s/rbac.yaml
kubectl apply -f ops/k8s/pdb.yaml
kubectl apply -f ops/k8s/deployment.yaml
kubectl apply -f ops/k8s/service.yaml
kubectl apply -f ops/k8s/hpa.yaml
kubectl apply -f ops/k8s/ingress.yaml
kubectl apply -f ops/k8s/postgres.yaml
kubectl apply -f ops/k8s/redis.yaml
kubectl apply -f ops/k8s/monitoring.yaml
```

### 3. Verify Deployment

```bash
# Check pod status
kubectl get pods -n securitify

# Check services
kubectl get svc -n securitify

# Check logs
kubectl logs -n securitify -l app=securitify-server --tail=100
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Kubernetes Cluster                      │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────┐   ┌─────────────┐   ┌─────────────────┐   │
│  │   Mobile    │   │   Desktop   │   │   External API  │   │
│  │   Client    │   │   Client    │   │   Consumers     │   │
│  └──────┬──────┘   └──────┬──────┘   └────────┬────────┘   │
│         │                 │                    │            │
│         └─────────────────┼────────────────────┘            │
│                           ▼                                 │
│              ┌──────────────────────────┐                   │
│              │     Ingress Controller   │                   │
│              │    (nginx-ingress)       │                   │
│              └────────────┬─────────────┘                   │
│                           ▼                                 │
│         ┌──────────────────────────────┐                    │
│         │    Securitify Server         │                    │
│         │    (2-10 replicas)           │                    │
│         │    - REST API                │                    │
│         │    - Socket.io               │                    │
│         │    - Auth & Security         │                    │
│         └────────────┬─────────────────┘                    │
│                      │                                      │
│         ┌────────────┼────────────┐                         │
│         ▼            ▼            ▼                         │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐                    │
│  │PostgreSQL│ │   Redis  │ │Monitoring│                    │
│  │  (State) │ │ (Cache)  │ │(Prometheus│                    │
│  └──────────┘ └──────────┘ │ Grafana) │                    │
│                            └──────────┘                    │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

## Components

### Core Services

| Component | Replicas | Memory | CPU |
|-----------|----------|--------|-----|
| Server API | 2-10 (HPA) | 256Mi - 1Gi | 250m - 1000m |
| Worker | 1 | 128Mi - 512Mi | 100m - 500m |
| PostgreSQL | 1 | 512Mi - 2Gi | 250m - 1000m |
| Redis | 1 | 128Mi - 512Mi | 100m - 500m |

### Monitoring Stack

- **Prometheus**: Metrics collection and storage
- **Grafana**: Visualization and dashboards (not included, external)

### Networking

- **ClusterIP**: Internal service communication
- **LoadBalancer**: External access for mobile/desktop clients
- **Ingress**: HTTP/HTTPS routing with TLS termination

## Configuration

### Environment Variables

All configuration is managed through ConfigMaps and Secrets:

```yaml
# configmap.yaml
NODE_ENV: production
PORT: 3000
CORS_ORIGIN: "*"
LOG_LEVEL: info
DATABASE_URL: postgresql://...
REDIS_URL: redis://...
```

### Scaling

The server deployment uses Horizontal Pod Autoscaler:

```yaml
minReplicas: 2
maxReplicas: 10
targetCPUUtilizationPercentage: 70
targetMemoryUtilizationPercentage: 80
```

## High Availability

### PodDisruptionBudget

Ensures minimum availability during maintenance:

```yaml
minAvailable: 1
```

### Anti-Affinity

Pods are spread across nodes and availability zones:

```yaml
topologySpreadConstraints:
  - topologyKey: topology.kubernetes.io/zone
  - topologyKey: kubernetes.io/hostname
```

## Security

### RBAC

- Service account for server pods
- Role-based access to resources
- ClusterRole for node metrics access

### Network Policies

Deploy network policies to restrict traffic:

```bash
# Apply network policies (if using a CNI that supports it)
kubectl apply -f ops/k8s/network-policy.yaml
```

### Secrets Management

All secrets are stored in Kubernetes Secrets:

- Database credentials
- Redis password
- JWT/Session secrets
- Encryption keys

## Disaster Recovery

### Backup Strategy

```bash
# PostgreSQL backup
kubectl exec -n securitify postgres-0 -- pg_dump -U securitify securitify > backup.sql

# Redis backup
kubectl exec -n securitify redis-0 -- redis-cli BGSAVE
kubectl cp -n securitify redis-0:/data/dump.rdb ./dump.rdb
```

### Restore Procedure

```bash
# PostgreSQL restore
kubectl exec -i -n securitify postgres-0 -- psql -U securitify -d securitify < backup.sql
```

## Troubleshooting

### Check Logs

```bash
# Server logs
kubectl logs -n securitify -l app=securitify-server --tail=100 -f

# Previous logs
kubectl logs -n securitify -l app=securitify-server --previous
```

### Check Events

```bash
kubectl get events -n securitify --sort-by='.lastTimestamp'
```

### Check Resource Usage

```bash
kubectl top pods -n securitify
kubectl describe pods -n securitify -l app=securitify-server
```

### Common Issues

1. **Pod not starting**: Check resource limits and node capacity
2. **Database connection failed**: Verify PostgreSQL is running
3. **Redis not connected**: Check Redis service and credentials
4. **Ingress not routing**: Verify Ingress controller and DNS

## Updating Deployment

### Rolling Update

```bash
# Update image
kubectl set image deployment/securitify-server \
  securitify-server=securitify/localhub-server:v1.1.0 \
  -n securitify

# Check rollout status
kubectl rollout status deployment/securitify-server -n securitify
```

### Rollback

```bash
# Rollback to previous version
kubectl rollout undo deployment/securitify-server -n securitify
```

## Monitoring Endpoints

| Endpoint | Description |
|----------|-------------|
| `/health` | Health check with system status |
| `/metrics` | Prometheus metrics |
| `/api/v1/socket/status` | Socket.io connection status |

## Cost Optimization

### Resource Recommendations

| Environment | CPU Request | Memory Request | Max Replicas |
|-------------|-------------|----------------|--------------|
| Development | 100m | 128Mi | 2 |
| Staging | 250m | 256Mi | 5 |
| Production | 500m | 512Mi | 10 |

### Spot/Preemptible Instances

For non-production environments, use spot instances:

```yaml
nodeSelector:
  node.kubernetes.io/instance-type: t3a.medium
  spotinst.io/node-lifecycle: preemptible
```

## Support

For issues and questions:

- GitHub Issues: https://github.com/securitify/localhub/issues
- Documentation: https://docs.securitify.local
