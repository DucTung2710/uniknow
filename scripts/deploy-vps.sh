#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# UniKnow Zero-Downtime Rolling VPS Deployment Script
# Pulls latest git commit/tag, builds fresh app image, performs rolling replacement
# across `app` replicas gated by `/api/system/health`, and prunes dangling images.
# ==============================================================================

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${REPO_DIR}"

HEALTH_RETRIES="${HEALTH_RETRIES:-30}"
HEALTH_INTERVAL_SEC="${HEALTH_INTERVAL_SEC:-2}"

read_env_var() {
  local key="$1"
  local default_val="$2"
  if [ -n "${!key:-}" ]; then
    echo "${!key}"
    return
  fi
  if [ -f ".env" ]; then
    local val
    val="$(grep -E "^${key}=" .env | tail -n 1 | cut -d'=' -f2- | tr -d '\r' || true)"
    if [ -n "${val}" ]; then
      echo "${val}"
      return
    fi
  fi
  echo "${default_val}"
}

# Default to 1 replica so stateful ServerVault & file-backed chat stay consistent.
TARGET_REPLICAS="$(read_env_var "APP_REPLICAS" "1")"
CLOUDFLARE_ENABLED="$(read_env_var "CLOUDFLARE_ENABLED" "false")"
COMPOSE=(docker compose)
PROXY_SERVICES=(caddy pg-backup)
if [ "${CLOUDFLARE_ENABLED}" = "true" ]; then
  COMPOSE+=(-f docker-compose.yml -f docker-compose.cloudflare.yml)
  PROXY_SERVICES+=(cloudflared)
fi
# Validate the effective config without printing database passwords or tunnel tokens.
"${COMPOSE[@]}" config --quiet

echo "[deploy] Fetching latest git commits & tags in ${REPO_DIR}..."
git fetch --all --tags --prune
if [ -n "${DEPLOY_REF:-}" ]; then
  echo "[deploy] Checking out target ref: ${DEPLOY_REF}..."
  git checkout "${DEPLOY_REF}"
  if git show-ref --verify --quiet "refs/heads/${DEPLOY_REF}"; then
    git pull --ff-only origin "${DEPLOY_REF}"
  fi
else
  git pull --ff-only
fi
CURRENT_SHA="$(git rev-parse --short HEAD)"
echo "[deploy] Deploying commit ${CURRENT_SHA} (target app replicas: ${TARGET_REPLICAS})..."

echo "[deploy] Ensuring PostgreSQL & Redis are running..."
"${COMPOSE[@]}" up -d postgres redis

echo "[deploy] Building updated app image..."
"${COMPOSE[@]}" build --pull app

wait_for_container_health() {
  local cid="$1"
  local attempt=1
  echo "[deploy] Waiting for container ${cid:0:12} to pass /api/system/health..."
  while [ "${attempt}" -le "${HEALTH_RETRIES}" ]; do
    if docker exec "${cid}" node -e "fetch('http://127.0.0.1:3000/api/system/health').then(r=>r.json().then(d=>process.exit(r.ok&&d.ok?0:1))).catch(()=>process.exit(1))" >/dev/null 2>&1; then
      echo "[deploy] Container ${cid:0:12} is healthy (attempt ${attempt}/${HEALTH_RETRIES})."
      return 0
    fi
    sleep "${HEALTH_INTERVAL_SEC}"
    attempt=$((attempt + 1))
  done

  echo "[deploy] ERROR: Container ${cid:0:12} failed /api/system/health after ${HEALTH_RETRIES} attempts!" >&2
  docker logs --tail 50 "${cid}" >&2 || true
  return 1
}

mapfile -t OLD_IDS < <("${COMPOSE[@]}" ps -q app | sed '/^$/d')

if [ "${#OLD_IDS[@]}" -eq 0 ]; then
  echo "[deploy] No running app containers found; starting initial ${TARGET_REPLICAS} replica(s)..."
  APP_REPLICAS="${TARGET_REPLICAS}" "${COMPOSE[@]}" up -d --no-deps app
  mapfile -t INITIAL_IDS < <("${COMPOSE[@]}" ps -q app | sed '/^$/d')
  for cid in "${INITIAL_IDS[@]}"; do
    wait_for_container_health "${cid}"
  done
else
  echo "[deploy] Performing zero-downtime rolling update across ${#OLD_IDS[@]} existing app container(s)..."
  for old_cid in "${OLD_IDS[@]}"; do
    mapfile -t BEFORE_IDS < <("${COMPOSE[@]}" ps -q app | sed '/^$/d')
    SURGE_COUNT=$(( ${#BEFORE_IDS[@]} + 1 ))

    echo "[deploy] Scaling app to ${SURGE_COUNT} to launch replacement for ${old_cid:0:12}..."
    APP_REPLICAS="${SURGE_COUNT}" "${COMPOSE[@]}" up -d --no-deps --no-recreate app

    mapfile -t AFTER_IDS < <("${COMPOSE[@]}" ps -q app | sed '/^$/d')
    NEW_CIDS=()
    for candidate in "${AFTER_IDS[@]}"; do
      is_old=0
      for prev in "${BEFORE_IDS[@]}"; do
        if [ "${candidate}" = "${prev}" ]; then
          is_old=1
          break
        fi
      done
      if [ "${is_old}" -eq 0 ]; then
        NEW_CIDS+=("${candidate}")
      fi
    done

    if [ "${#NEW_CIDS[@]}" -eq 0 ]; then
      echo "[deploy] ERROR: Expected a new surge container for app, but none started!" >&2
      exit 1
    fi

    for new_cid in "${NEW_CIDS[@]}"; do
      if ! wait_for_container_health "${new_cid}"; then
        echo "[deploy] Aborting rolling update and removing unhealthy surge container ${new_cid:0:12}." >&2
        docker rm -f "${new_cid}" >/dev/null 2>&1 || true
        exit 1
      fi
    done

    echo "[deploy] Draining and removing old container ${old_cid:0:12}..."
    docker stop -t 20 "${old_cid}" >/dev/null
    docker rm -f "${old_cid}" >/dev/null
  done

  APP_REPLICAS="${TARGET_REPLICAS}" "${COMPOSE[@]}" up -d --no-deps --no-recreate app
  mapfile -t FINAL_IDS < <("${COMPOSE[@]}" ps -q app | sed '/^$/d')
  for cid in "${FINAL_IDS[@]}"; do
    wait_for_container_health "${cid}"
  done
fi

echo "[deploy] Ensuring Caddy & pg-backup services are up to date..."
"${COMPOSE[@]}" up -d --no-deps "${PROXY_SERVICES[@]}"

echo "[deploy] Pruning dangling Docker images..."
docker image prune -f

echo "[deploy] Zero-downtime deployment of ${CURRENT_SHA} completed successfully!"
