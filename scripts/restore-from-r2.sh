#!/bin/sh
set -eu

# ==============================================================================
# UniKnow 1-Command Disaster Recovery Restore (Cloudflare R2 or Local Archive)
# Usage:
#   ./scripts/restore-from-r2.sh                        # Restores latest R2 (or local) backup
#   ./scripts/restore-from-r2.sh uniknow_20261129.tar.gz.enc
#   ./scripts/restore-from-r2.sh s3://bucket/backups/uniknow_20261129.tar.gz.enc
#   ./scripts/restore-from-r2.sh /backups/uniknow_20261129.tar.gz.enc
# ==============================================================================

TARGET="${1:-latest}"
BACKUP_DIR="${BACKUP_DIR:-/backups}"

if [ -n "${UPLOADS_DIR:-}" ]; then
  RESTORE_UPLOADS_DIR="${UPLOADS_DIR}"
elif [ -d "/app_data" ]; then
  RESTORE_UPLOADS_DIR="/app_data/chat/uploads"
else
  RESTORE_UPLOADS_DIR="./data/chat/uploads"
fi

WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/uniknow_restore_XXXXXX")"
cleanup() {
  rm -rf "${WORK_DIR}"
}
trap cleanup EXIT INT TERM

configure_r2_env() {
  export AWS_ACCESS_KEY_ID="${R2_ACCESS_KEY_ID:-${AWS_ACCESS_KEY_ID:-}}"
  export AWS_SECRET_ACCESS_KEY="${R2_SECRET_ACCESS_KEY:-${AWS_SECRET_ACCESS_KEY:-}}"
  export AWS_DEFAULT_REGION="${R2_REGION:-auto}"
}

run_psql() {
  if command -v psql >/dev/null 2>&1; then
    if [ -n "${DATABASE_URL:-}" ]; then
      psql "${DATABASE_URL}" -v ON_ERROR_STOP=1
    else
      PGPASSWORD="${PGPASSWORD:-${POSTGRES_PASSWORD:-}}" \
        psql \
        -h "${PGHOST:-postgres}" \
        -p "${PGPORT:-5432}" \
        -U "${PGUSER:-${POSTGRES_USER:-uniknow}}" \
        -d "${PGDATABASE:-${POSTGRES_DB:-uniknow}}" \
        -v ON_ERROR_STOP=1
    fi
  elif command -v docker >/dev/null 2>&1; then
    docker compose exec -T postgres psql \
      -U "${POSTGRES_USER:-uniknow}" \
      -d "${POSTGRES_DB:-uniknow}" \
      -v ON_ERROR_STOP=1
  else
    echo "[restore] ERROR: Neither 'psql' nor 'docker' is available to restore PostgreSQL." >&2
    exit 1
  fi
}

SRC_FILE=""
if [ "${TARGET}" != "latest" ] && [ -f "${TARGET}" ]; then
  SRC_FILE="${TARGET}"
  echo "[restore] Using local backup file: ${SRC_FILE}"
elif [ "${TARGET}" != "latest" ] && [ -f "${BACKUP_DIR}/${TARGET}" ]; then
  SRC_FILE="${BACKUP_DIR}/${TARGET}"
  echo "[restore] Using local backup file from ${BACKUP_DIR}: ${SRC_FILE}"
elif [ -n "${R2_ENDPOINT:-}" ] && [ -n "${R2_BUCKET:-}" ]; then
  if ! command -v aws >/dev/null 2>&1; then
    echo "[restore] ERROR: R2_ENDPOINT is set, but 'aws' CLI is not installed." >&2
    exit 1
  fi
  configure_r2_env

  if [ "${TARGET}" = "latest" ]; then
    echo "[restore] Discovering latest backup in s3://${R2_BUCKET}/backups/ ..."
    LATEST_KEY="$(aws --endpoint-url "${R2_ENDPOINT}" s3 ls "s3://${R2_BUCKET}/backups/" \
      | awk '{print $4}' \
      | grep '^uniknow_' \
      | sort \
      | tail -n 1 || true)"
    if [ -z "${LATEST_KEY}" ]; then
      echo "[restore] ERROR: No uniknow_* backups found in s3://${R2_BUCKET}/backups/." >&2
      exit 1
    fi
    R2_URI="s3://${R2_BUCKET}/backups/${LATEST_KEY}"
    SRC_FILE="${WORK_DIR}/${LATEST_KEY}"
  else
    case "${TARGET}" in
      s3://*)
        R2_URI="${TARGET}"
        SRC_FILE="${WORK_DIR}/$(basename "${TARGET}")"
        ;;
      *)
        R2_URI="s3://${R2_BUCKET}/backups/${TARGET}"
        SRC_FILE="${WORK_DIR}/$(basename "${TARGET}")"
        ;;
    esac
  fi

  echo "[restore] Downloading ${R2_URI} from Cloudflare R2..."
  aws --endpoint-url "${R2_ENDPOINT}" s3 cp "${R2_URI}" "${SRC_FILE}"
elif [ "${TARGET}" = "latest" ]; then
  LATEST_LOCAL="$(find "${BACKUP_DIR}" -maxdepth 1 -type f -name "uniknow_*" 2>/dev/null | sort | tail -n 1 || true)"
  if [ -z "${LATEST_LOCAL}" ]; then
    echo "[restore] ERROR: R2 is not configured and no local backups found in ${BACKUP_DIR}." >&2
    exit 1
  fi
  SRC_FILE="${LATEST_LOCAL}"
  echo "[restore] Using latest local backup: ${SRC_FILE}"
else
  echo "[restore] ERROR: Backup '${TARGET}' not found locally and Cloudflare R2 is not configured." >&2
  exit 1
fi

ARCHIVE_FILE="${SRC_FILE}"
case "${SRC_FILE}" in
  *.enc)
    if [ -z "${BACKUP_ENC_KEY:-}" ]; then
      echo "[restore] ERROR: Backup '${SRC_FILE}' is encrypted (.enc), but BACKUP_ENC_KEY is not set!" >&2
      exit 1
    fi
    if ! command -v openssl >/dev/null 2>&1; then
      echo "[restore] ERROR: openssl is required to decrypt ${SRC_FILE}." >&2
      exit 1
    fi
    DECRYPTED_NAME="$(basename "${SRC_FILE}" .enc)"
    ARCHIVE_FILE="${WORK_DIR}/${DECRYPTED_NAME}"
    export BACKUP_ENC_KEY
    echo "[restore] Decrypting ${SRC_FILE} with AES-256-CBC (PBKDF2)..."
    openssl enc -d -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_ENC_KEY \
      -in "${SRC_FILE}" \
      -out "${ARCHIVE_FILE}"
    ;;
esac

case "${ARCHIVE_FILE}" in
  *.tar.gz)
    EXTRACT_DIR="${WORK_DIR}/extracted"
    mkdir -p "${EXTRACT_DIR}"
    echo "[restore] Unpacking backup bundle ${ARCHIVE_FILE}..."
    tar -xzf "${ARCHIVE_FILE}" -C "${EXTRACT_DIR}"

    if [ ! -f "${EXTRACT_DIR}/db.sql.gz" ]; then
      echo "[restore] ERROR: Invalid backup bundle (missing db.sql.gz)." >&2
      exit 1
    fi

    echo "[restore] Restoring PostgreSQL database..."
    gzip -dc "${EXTRACT_DIR}/db.sql.gz" | run_psql

    if [ -f "${EXTRACT_DIR}/chat_uploads.tar.gz" ]; then
      echo "[restore] Extracting chat uploads into ${RESTORE_UPLOADS_DIR}..."
      mkdir -p "${RESTORE_UPLOADS_DIR}"
      tar -xzf "${EXTRACT_DIR}/chat_uploads.tar.gz" -C "${RESTORE_UPLOADS_DIR}"
    else
      echo "[restore] No chat_uploads.tar.gz present in archive; skipped upload extraction."
    fi
    ;;
  *.sql.gz)
    echo "[restore] Restoring PostgreSQL database from legacy SQL gzip archive..."
    gzip -dc "${ARCHIVE_FILE}" | run_psql
    ;;
  *.sql)
    echo "[restore] Restoring PostgreSQL database from plain SQL dump..."
    run_psql < "${ARCHIVE_FILE}"
    ;;
  *)
    echo "[restore] ERROR: Unsupported backup file format: ${ARCHIVE_FILE}" >&2
    exit 1
    ;;
esac

echo "[restore] Restore completed successfully from $(basename "${SRC_FILE}")."
