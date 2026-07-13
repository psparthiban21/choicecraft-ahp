#!/bin/sh

# Load only known ChoiceCraft keys. This intentionally does not source .env,
# so values in a downloaded configuration file cannot execute shell commands.
choicecraft_load_env() {
  env_file="${1:-.env}"
  [ -f "$env_file" ] || return 0

  while IFS='=' read -r key value || [ -n "$key" ]; do
    key=$(printf '%s' "$key" | tr -d '\r' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')
    value=$(printf '%s' "$value" | tr -d '\r')
    case "$key" in
      ''|'#'*) continue ;;
    esac
    case "$value" in
      \"*\") value=${value#\"}; value=${value%\"} ;;
      \'*\') value=${value#\'}; value=${value%\'} ;;
    esac
    case "$key" in
      K3D_CLUSTER_NAME) [ -n "${K3D_CLUSTER_NAME:-}" ] || K3D_CLUSTER_NAME=$value ;;
      K3D_HTTP_PORT) [ -n "${K3D_HTTP_PORT:-}" ] || K3D_HTTP_PORT=$value ;;
      POSTGRES_USER) [ -n "${POSTGRES_USER:-}" ] || POSTGRES_USER=$value ;;
      POSTGRES_PASSWORD) [ -n "${POSTGRES_PASSWORD:-}" ] || POSTGRES_PASSWORD=$value ;;
      OPENAI_API_KEY) [ -n "${OPENAI_API_KEY:-}" ] || OPENAI_API_KEY=$value ;;
      OPENAI_MODEL_QUALITY) [ -n "${OPENAI_MODEL_QUALITY:-}" ] || OPENAI_MODEL_QUALITY=$value ;;
      OPENAI_MODEL_BALANCED) [ -n "${OPENAI_MODEL_BALANCED:-}" ] || OPENAI_MODEL_BALANCED=$value ;;
      OPENAI_MODEL_ECONOMY) [ -n "${OPENAI_MODEL_ECONOMY:-}" ] || OPENAI_MODEL_ECONOMY=$value ;;
      *) printf 'Ignoring unknown .env key: %s\n' "$key" >&2 ;;
    esac
  done < "$env_file"

  export K3D_CLUSTER_NAME K3D_HTTP_PORT
  export POSTGRES_USER POSTGRES_PASSWORD OPENAI_API_KEY
  export OPENAI_MODEL_QUALITY OPENAI_MODEL_BALANCED OPENAI_MODEL_ECONOMY
}
