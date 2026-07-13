#!/bin/sh
set -eu

ROOT_DIR=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
# shellcheck source=scripts/lib/env.sh
. "$ROOT_DIR/scripts/lib/env.sh"
choicecraft_load_env "$ROOT_DIR/.env"

CLUSTER_NAME="${K3D_CLUSTER_NAME:-choicecraft}"
NAMESPACE="vendorlens"
BASE_URL="${BASE_URL:-http://localhost:${K3D_HTTP_PORT:-8080}}"

k3d cluster get "$CLUSTER_NAME" >/dev/null
kubectl -n "$NAMESPACE" rollout status deployment/postgres --timeout=120s
kubectl -n "$NAMESPACE" rollout status deployment/vendorlens --timeout=120s
kubectl -n "$NAMESPACE" get pvc postgres-data -o jsonpath='{.status.phase}' | grep -q Bound
BASE_URL="$BASE_URL" sh "$ROOT_DIR/scripts/smoke-test.sh"

echo "Installation verified at $BASE_URL"
kubectl -n "$NAMESPACE" top pods 2>/dev/null || echo "Live memory metrics unavailable (metrics-server is not installed in low-memory mode)."
