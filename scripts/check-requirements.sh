#!/bin/sh
set -eu

missing=""
for command_name in docker k3d kubectl curl; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    missing="$missing $command_name"
  fi
done

if [ -n "$missing" ]; then
  echo "Missing required commands:$missing" >&2
  echo "See docs/installation.md for supported installation commands." >&2
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Docker is installed but its engine is not running." >&2
  exit 1
fi

echo "Requirements verified: Docker, k3d, kubectl and curl are ready."
