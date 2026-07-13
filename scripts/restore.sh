#!/bin/sh
set -eu

if [ "$#" -ne 1 ] || [ ! -f "$1" ]; then
  echo "Usage: sh scripts/restore.sh backups/choicecraft-YYYYMMDD-HHMMSS.sql" >&2
  exit 1
fi

ROOT_DIR=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
. "$ROOT_DIR/scripts/lib/env.sh"
choicecraft_load_env "$ROOT_DIR/.env"
NAMESPACE="vendorlens"
POSTGRES_USER="${POSTGRES_USER:-ahp}"

echo "Restoring $1 into the local ChoiceCraft database..."
kubectl -n "$NAMESPACE" exec -i deployment/postgres -- psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d ahp < "$1"
kubectl -n "$NAMESPACE" rollout restart deployment/vendorlens
kubectl -n "$NAMESPACE" rollout status deployment/vendorlens --timeout=120s
echo "Restore completed."
