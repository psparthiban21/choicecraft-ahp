#!/bin/sh
set -eu

BASE_URL="${BASE_URL:-http://localhost:8080}"
CURL_RETRY="--retry 10 --retry-delay 1 --retry-all-errors"

# shellcheck disable=SC2086
curl $CURL_RETRY --fail --silent --show-error "$BASE_URL/healthz"
# shellcheck disable=SC2086
curl $CURL_RETRY --fail --silent --show-error "$BASE_URL/readyz"
# shellcheck disable=SC2086
curl $CURL_RETRY --fail --silent --show-error "$BASE_URL/api/evaluations" >/dev/null
echo "Smoke tests passed for $BASE_URL"
