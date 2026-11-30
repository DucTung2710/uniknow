#!/bin/sh
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
UPLOADS_DIR="${UPLOADS_DIR:-/app_data/chat/uploads}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
ARCHIVE_BASENAME="uniknow_${TIMESTAMP}.tar.gz"

mkdir -p "${BACKUP_DIR}"
WORK_DIR="${BACKUP_DIR}/.work_${TIMESTAMP}_$$"
mkdir -p "${WORK_DIR}"

cleanup() {
  rm -rf "${WORK_DIR}"
}
trap cleanup EXIT INT TERM

echo "[backup-pg] Starting PostgreSQL dump (${TIMESTAMP})..."
pg_dump --no-owner --no-acl | gzip -c > "${WORK_DIR}/db.sql.gz"

BUNDLE_ITEMS="db.sql.gz"
if [ -d "${UPLOADS_DIR}" ]; then
  echo "[backup-pg] Archiving chat uploads from ${UPLOADS_DIR}..."
  tar -czf "${WORK_DIR}/chat_uploads.tar.gz" -C "${UPLOADS_DIR}" .
  BUNDLE_ITEMS="${BUNDLE_ITEMS} chat_uploads.tar.gz"
else
  echo "[backup-pg] Uploads directory ${UPLOADS_DIR} not present; archiving database only."
fi

# shellcheck disable=SC2086
tar -czf "${WORK_DIR}/${ARCHIVE_BASENAME}" -C "${WORK_DIR}" ${BUNDLE_ITEMS}

if [ -n "${BACKUP_ENC_KEY:-}" ]; then
  if ! command -v openssl >/dev/null 2>&1; then
    echo "[backup-pg] ERROR: BACKUP_ENC_KEY is set, but openssl is not installed!" >&2
    exit 1
  fi
  FINAL_NAME="${ARCHIVE_BASENAME}.enc"
  FINAL_FILE="${BACKUP_DIR}/${FINAL_NAME}"
  export BACKUP_ENC_KEY
  echo "[backup-pg] Encrypting archive with AES-256-CBC (PBKDF2)..."
  openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_ENC_KEY \
    -in "${WORK_DIR}/${ARCHIVE_BASENAME}" \
    -out "${WORK_DIR}/${FINAL_NAME}"
  mv "${WORK_DIR}/${FINAL_NAME}" "${FINAL_FILE}"
else
  FINAL_NAME="${ARCHIVE_BASENAME}"
  FINAL_FILE="${BACKUP_DIR}/${FINAL_NAME}"
  mv "${WORK_DIR}/${ARCHIVE_BASENAME}" "${FINAL_FILE}"
fi

if [ -n "${R2_ENDPOINT:-}" ] && [ -n "${R2_BUCKET:-}" ]; then
  if command -v aws >/dev/null 2>&1; then
    export AWS_ACCESS_KEY_ID="${R2_ACCESS_KEY_ID:-${AWS_ACCESS_KEY_ID:-}}"
    export AWS_SECRET_ACCESS_KEY="${R2_SECRET_ACCESS_KEY:-${AWS_SECRET_ACCESS_KEY:-}}"
    export AWS_DEFAULT_REGION="${R2_REGION:-auto}"
    R2_DEST="s3://${R2_BUCKET}/backups/${FINAL_NAME}"
    echo "[backup-pg] Uploading ${FINAL_NAME} to Cloudflare R2 (${R2_DEST})..."
    aws --endpoint-url "${R2_ENDPOINT}" s3 cp "${FINAL_FILE}" "${R2_DEST}"
    echo "[backup-pg] Off-site Cloudflare R2 upload succeeded: ${R2_DEST}"
  else
    echo "[backup-pg] WARNING: R2_ENDPOINT is configured, but 'aws' CLI is not installed; skipping off-site upload." >&2
  fi
else
  echo "[backup-pg] Cloudflare R2 off-site upload skipped (R2_ENDPOINT / R2_BUCKET not configured)."
fi

find "${BACKUP_DIR}" \
  \( -name "uniknow_*.tar.gz" -o -name "uniknow_*.tar.gz.enc" -o -name "uniknow_*.sql.gz" -o -name "uniknow_*.sql.gz.enc" \) \
  -type f -mtime +"${RETENTION_DAYS}" -delete

echo "[backup-pg] Completed ${FINAL_FILE} (retention: ${RETENTION_DAYS} days)"
