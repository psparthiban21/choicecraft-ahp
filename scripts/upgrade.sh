#!/bin/sh
set -eu

ROOT_DIR=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT_DIR"
sh scripts/check-requirements.sh
sh scripts/backup.sh

if [ "${SKIP_GIT_PULL:-0}" != "1" ]; then
  if git remote get-url origin >/dev/null 2>&1; then
    git pull --ff-only
  else
    echo "No origin remote configured; upgrading from the current local source."
  fi
fi

sh scripts/k3d-up.sh
sh scripts/verify-install.sh
echo "ChoiceCraft upgrade completed. The pre-upgrade backup is in backups/."
