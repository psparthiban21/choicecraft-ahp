#!/bin/sh
set -eu

ROOT_DIR=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
. "$ROOT_DIR/scripts/lib/env.sh"
choicecraft_load_env "$ROOT_DIR/.env"

k3d cluster delete "${K3D_CLUSTER_NAME:-choicecraft}"
