#!/usr/bin/env bash
# Deploy Godai API to VPS production-candidate (Docker Compose).
# Run on the VPS from repo root after git checkout main.
# For AWS ECS, use GitHub Actions workflow deploy-production.yml instead.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

COMPOSE_FILE="docker-compose.staging.yml"
ENV_FILE="${ENV_FILE:-.env.production}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE — copy .env.production.example and set secrets."
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

echo "==> Starting Postgres + Redis"
docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" up -d postgres redis

echo "==> Migration gate"
docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" --profile tools run --rm migrate

echo "==> Building and starting API"
docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" up -d --build api

PROD_URL="${PRODUCTION_API_URL:-${STAGING_API_URL:-http://localhost:${API_PORT:-3000}}}"
"$ROOT/scripts/smoke-production.sh" "${PROD_URL%/}"

echo "==> Production-candidate deploy complete: ${PROD_URL%/}"
echo "Next: execute wiki/operations/production-channel-cutover.md"
