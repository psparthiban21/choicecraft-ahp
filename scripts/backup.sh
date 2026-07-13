#!/bin/sh
set -eu

ROOT_DIR=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
. "$ROOT_DIR/scripts/lib/env.sh"
choicecraft_load_env "$ROOT_DIR/.env"

NAMESPACE="vendorlens"
POSTGRES_USER="${POSTGRES_USER:-ahp}"
BACKUP_DIR="${BACKUP_DIR:-$ROOT_DIR/backups}"
TIMESTAMP=$(date '+%Y%m%d-%H%M%S')
BACKUP_FILE="$BACKUP_DIR/choicecraft-$TIMESTAMP.sql"

mkdir -p "$BACKUP_DIR"
kubectl -n "$NAMESPACE" exec deployment/postgres -- pg_dump -U "$POSTGRES_USER" -d ahp --clean --if-exists > "$BACKUP_FILE"
chmod 600 "$BACKUP_FILE"
echo "Backup created: $BACKUP_FILE"
