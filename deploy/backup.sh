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
#
# Offsite copy: when R2_BACKUPS_ACCESS_KEY / R2_BACKUPS_SECRET /
# R2_BACKUPS_ENDPOINT / R2_BACKUPS_BUCKET are set in .env, the dump is also
# uploaded to that private R2 bucket (rclone is configured through env vars,
# so no rclone.conf is needed).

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

env_value() {
  grep "^$1=" .env | head -1 | cut -d= -f2- | sed 's/^"//; s/"$//'
}

r2_access_key=$(env_value R2_BACKUPS_ACCESS_KEY)
r2_secret=$(env_value R2_BACKUPS_SECRET)
r2_endpoint=$(env_value R2_BACKUPS_ENDPOINT)
r2_bucket=$(env_value R2_BACKUPS_BUCKET)
if [ -n "$r2_access_key" ] && [ -n "$r2_secret" ] && [ -n "$r2_endpoint" ] && [ -n "$r2_bucket" ]; then
  export RCLONE_CONFIG_R2BACKUPS_TYPE=s3
  export RCLONE_CONFIG_R2BACKUPS_PROVIDER=Cloudflare
  export RCLONE_CONFIG_R2BACKUPS_ACCESS_KEY_ID="$r2_access_key"
  export RCLONE_CONFIG_R2BACKUPS_SECRET_ACCESS_KEY="$r2_secret"
  export RCLONE_CONFIG_R2BACKUPS_ENDPOINT="$r2_endpoint"
  # The token is scoped to one bucket, so it cannot list buckets. Skip rclone's
  # bucket-existence check (which otherwise tries to create the bucket and 403s).
  export RCLONE_CONFIG_R2BACKUPS_NO_CHECK_BUCKET=true
  export R2_REMOTE="r2backups:$r2_bucket"
fi

exec node deploy/backup.mjs
