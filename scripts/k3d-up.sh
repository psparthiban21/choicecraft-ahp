#!/bin/sh
set -eu

CLUSTER_NAME="${K3D_CLUSTER_NAME:-vendorlens}"
POSTGRES_USER="${POSTGRES_USER:-ahp}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-ahp-local-only}"

if ! k3d cluster list "$CLUSTER_NAME" >/dev/null 2>&1; then
  k3d cluster create "$CLUSTER_NAME" --agents 1 --port "8080:80@loadbalancer" --wait
fi

docker build -t cloud-vendor-ahp:local .
k3d image import cloud-vendor-ahp:local --cluster "$CLUSTER_NAME"

kubectl apply -f k8s/namespace.yaml
kubectl -n vendorlens create secret generic vendorlens-secrets \
  --from-literal="postgres-user=$POSTGRES_USER" \
  --from-literal="postgres-password=$POSTGRES_PASSWORD" \
  --from-literal="database-url=postgres://$POSTGRES_USER:$POSTGRES_PASSWORD@postgres:5432/ahp" \
  --from-literal="openai-api-key=${OPENAI_API_KEY:-}" \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -k k8s
kubectl -n vendorlens rollout restart deployment/vendorlens
kubectl -n vendorlens rollout status deployment/postgres --timeout=120s
kubectl -n vendorlens rollout status deployment/vendorlens --timeout=120s

echo "VendorLens is ready at http://localhost:8080"
