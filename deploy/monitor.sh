#!/bin/sh
# Server-side watchdog for the VPS install.
#
#   deploy/monitor.sh
#
# Cron (every 5 minutes):
#   */5 * * * * /srv/postitza/deploy/monitor.sh >> /var/log/postitza-monitor.log 2>&1
#
# Checks the public health endpoint, disk, free memory, the compose services and
# the age of the newest database dump. A check that changes state is appended
# to /var/log/postitza-monitor.log and pushed to ntfy.sh/<NTFY_TOPIC> when
# NTFY_TOPIC is set in .env. When the VPS itself is unreachable, the external
# check in .github/workflows/uptime.yml is the one that notices.

set -u

cd "$(dirname "$0")/.." || exit 0

STATE_DIR=/var/lib/postit-monitor
LOG=/var/log/postitza-monitor.log
DOMAIN="${DOMAIN:-www.getpostit.co.za}"
NTFY_TOPIC=$(grep '^NTFY_TOPIC=' .env 2>/dev/null | head -1 | cut -d= -f2- | sed 's/^"//; s/"$//')

mkdir -p "$STATE_DIR"

notify() {
  echo "$(date -Is) [$1] $2" >> "$LOG"
  if [ -n "$NTFY_TOPIC" ]; then
    curl -fsS --max-time 15 \
      -H "Title: Postit monitor" \
      -H "Priority: high" \
      -d "$1: $2" \
      "https://ntfy.sh/$NTFY_TOPIC" >/dev/null 2>&1 || true
  fi
}

# check <key> <1|0 ok> <detail>: notify only when the state flips.
check() {
  prev=$(cat "$STATE_DIR/$1" 2>/dev/null || echo 1)
  if [ "$2" != "$prev" ]; then
    if [ "$2" = "0" ]; then
      notify "$1" "DOWN - $3"
    else
      notify "$1" "RECOVERED - $3"
    fi
    echo "$2" > "$STATE_DIR/$1"
  fi
}

# API + dependencies (database, redis, temporal) - /api/health turns 503 when
# any of them stops answering.
body=$(curl -fsS --max-time 15 "https://$DOMAIN/api/health" 2>/dev/null)
if printf '%s' "$body" | grep -q '"ok":true'; then
  api_ok=1
  api_detail="health ok"
else
  api_ok=0
  api_detail="health check failed: ${body:-no response}"
fi
check api "$api_ok" "$api_detail"

# Disk (the stack is Docker-based; a full disk breaks deploys and Postgres).
disk_used=$(df -P / | awk 'NR==2 { gsub(/%/, "", $5); print $5 }')
if [ "${disk_used:-100}" -lt 85 ]; then
  disk_ok=1
else
  disk_ok=0
fi
check disk "$disk_ok" "disk ${disk_used:-?}% used"

# Memory (node + Temporal + Postgres on a 4GB box; swap hides small spikes).
mem_available=$(awk '/^MemAvailable:/ { print int($2 / 1024) }' /proc/meminfo)
if [ "${mem_available:-0}" -gt 250 ]; then
  mem_ok=1
else
  mem_ok=0
fi
check memory "$mem_ok" "only ${mem_available:-?} MB available"

# Every compose service is running.
stack=$(docker compose -f deploy/docker-compose.image.yaml ps -a \
  --format '{{.Service}}={{.State}}' 2>/dev/null) || stack=''
if [ -z "$stack" ]; then
  stack_ok=0
  stack_detail="docker compose returned no services"
else
  down=$(printf '%s\n' "$stack" | grep -v '=running$' | tr '\n' ' ')
  if [ -z "$down" ]; then
    stack_ok=1
    stack_detail="all services running"
  else
    stack_ok=0
    stack_detail="services not running: $down"
  fi
fi
check stack "$stack_ok" "$stack_detail"

# The nightly database dump exists and is recent (deploy/backup.sh runs 02:30).
latest=$(ls -t /srv/backups/postitza-*.dump 2>/dev/null | head -1)
if [ -n "$latest" ] && [ $(( $(date +%s) - $(stat -c %Y "$latest") )) -lt 93600 ]; then
  backup_ok=1
else
  backup_ok=0
fi
check backup "$backup_ok" "no database dump newer than 26h (${latest:-none})"

# Keep the log bounded (it only grows on state changes).
if [ -f "$LOG" ] && [ "$(wc -c < "$LOG")" -gt 500000 ]; then
  tail -n 500 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
fi
