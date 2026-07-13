#!/bin/sh
set -eu

ROOT_DIR=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT_DIR"
# shellcheck source=scripts/lib/env.sh
. "$ROOT_DIR/scripts/lib/env.sh"
choicecraft_load_env "$ROOT_DIR/.env"

CLUSTER_NAME="${K3D_CLUSTER_NAME:-choicecraft}"
HTTP_PORT="${K3D_HTTP_PORT:-8080}"
NAMESPACE="vendorlens"
POSTGRES_USER="${POSTGRES_USER:-ahp}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-ahp-local-only}"
OPENAI_KEY="${OPENAI_API_KEY:-}"
MODEL_QUALITY="${OPENAI_MODEL_QUALITY:-gpt-5.6}"
MODEL_BALANCED="${OPENAI_MODEL_BALANCED:-gpt-5.6-terra}"
MODEL_ECONOMY="${OPENAI_MODEL_ECONOMY:-gpt-5.6-luna}"

case "$POSTGRES_USER" in
  *[!A-Za-z0-9._-]*)
    echo "POSTGRES_USER and POSTGRES_PASSWORD may contain letters, numbers, dot, underscore and hyphen only." >&2
    exit 1
    ;;
esac
case "$POSTGRES_PASSWORD" in
  *[!A-Za-z0-9._-]*)
    echo "POSTGRES_USER and POSTGRES_PASSWORD may contain letters, numbers, dot, underscore and hyphen only." >&2
    exit 1
    ;;
esac

if ! k3d cluster list "$CLUSTER_NAME" >/dev/null 2>&1; then
  k3d cluster create "$CLUSTER_NAME" \
    --servers 1 \
    --agents 0 \
    --port "$HTTP_PORT:80@loadbalancer" \
    --k3s-arg "--disable=metrics-server@server:0" \
    --wait
fi

docker build -t choicecraft-ahp:local .
k3d image import choicecraft-ahp:local --cluster "$CLUSTER_NAME"

kubectl apply -f k8s/namespace.yaml
if [ -z "$OPENAI_KEY" ] && kubectl -n "$NAMESPACE" get secret vendorlens-secrets >/dev/null 2>&1; then
  OPENAI_KEY="$(kubectl -n "$NAMESPACE" get secret vendorlens-secrets -o go-template='{{index .data "openai-api-key" | base64decode}}')"
fi
kubectl -n "$NAMESPACE" create secret generic vendorlens-secrets \
  --from-literal="postgres-user=$POSTGRES_USER" \
  --from-literal="postgres-password=$POSTGRES_PASSWORD" \
  --from-literal="database-url=postgres://$POSTGRES_USER:$POSTGRES_PASSWORD@postgres:5432/ahp" \
  --from-literal="openai-api-key=$OPENAI_KEY" \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -k k8s
kubectl -n "$NAMESPACE" set env deployment/vendorlens \
  "OPENAI_MODEL_QUALITY=$MODEL_QUALITY" \
  "OPENAI_MODEL_BALANCED=$MODEL_BALANCED" \
  "OPENAI_MODEL_ECONOMY=$MODEL_ECONOMY"
kubectl -n "$NAMESPACE" rollout restart deployment/vendorlens
kubectl -n "$NAMESPACE" rollout status deployment/postgres --timeout=180s
kubectl -n "$NAMESPACE" rollout status deployment/vendorlens --timeout=180s
unset OPENAI_KEY

echo "ChoiceCraft is ready at http://localhost:$HTTP_PORT"
