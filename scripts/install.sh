#!/bin/sh
set -eu

ROOT_DIR=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT_DIR"

if [ ! -f .env ]; then
  cp .env.example .env
  echo "Created .env from .env.example. Review it to enable OpenAI or change defaults."
fi

if ! sh scripts/check-requirements.sh; then
  echo "Automatic prerequisite installation is intentionally not attempted for Docker Desktop."
  echo "Install the missing requirements using docs/installation.md, then rerun this script."
  exit 1
fi

sh scripts/k3d-up.sh
sh scripts/verify-install.sh

echo "ChoiceCraft portable installation completed."
