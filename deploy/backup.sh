#!/bin/sh
# Nightly Postgres backup for the VPS install.
#
#   deploy/backup.sh
#
# Cron (02:30 every night):
#   ../../deploy/backup.sh >> /var/log/postitza-backup.log 2>&1
# or, as installed on the VPS:
#   30 2 * * * /srv/postitza/deploy/backup.sh >> /var/log/postitza-backup.log 2>&1
#
# Reads DATABASE_URL from the repo .env and calls deploy/backup.mjs, which dumps
# with pg_dump, verifies the dump with pg_restore --list, mirrors it to R2 when
# R2_REMOTE is set, and prunes local copies older than RETENTION_DAYS (14).
# Postgres is published on 127.0.0.1:5432 so the host pg_dump 17 can reach it.

set -eu

cd "$(dirname "$0")/.."

DATABASE_URL=$(grep '^DATABASE_URL=' .env | head -1 | cut -d= -f2- | sed 's/^"//; s/"$//')
if [ -z "$DATABASE_URL" ]; then
  echo 'DATABASE_URL is missing from .env' >&2
  exit 1
fi

export DATABASE_URL
export BACKUP_DIR="${BACKUP_DIR:-/srv/backups}"
export RETENTION_DAYS="${RETENTION_DAYS:-14}"

exec node deploy/backup.mjs
