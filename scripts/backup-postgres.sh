#!/usr/bin/env bash
# Nightly Postgres backup with retention, and an optional upload to R2.
#
#   DATABASE_URL=postgresql://... \
#   BACKUP_DIR=/srv/backups \
#   ./scripts/backup-postgres.sh
#
# Restore (test this before you trust it):
#   createdb postitza_restore
#   pg_restore --dbname postitza_restore --clean --if-exists /srv/backups/postitza-YYYYmmdd-HHMM.dump
#
# Cron: 30 2 * * * /srv/postitza/scripts/backup-postgres.sh >> /var/log/postitza-backup.log 2>&1
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%d-%H%M)"
FILE="${BACKUP_DIR}/postitza-${STAMP}.dump"

mkdir -p "${BACKUP_DIR}"

# Custom format so a restore can be selective and parallelised.
pg_dump --format=custom --no-owner --no-privileges --file "${FILE}" "${DATABASE_URL}"

# A dump that cannot be read back is not a backup.
pg_restore --list "${FILE}" > /dev/null

SIZE="$(du -h "${FILE}" | cut -f1)"
echo "$(date -u +%FT%TZ) wrote ${FILE} (${SIZE})"

# Optional: push off the box. Configure the rclone remote once with `rclone config`.
if command -v rclone > /dev/null && [ -n "${R2_REMOTE:-}" ]; then
  rclone copy "${FILE}" "${R2_REMOTE}/postgres/" && echo "uploaded to ${R2_REMOTE}"
fi

# Keep the local copies bounded; R2 holds the long history.
find "${BACKUP_DIR}" -name 'postitza-*.dump' -type f -mtime "+${RETENTION_DAYS}" -delete
