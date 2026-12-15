#!/usr/bin/env bash
# One-time bootstrap for a fresh Ubuntu 24.04 VPS (HostAfrica C4 or similar).
# Run as root:  bash deploy/bootstrap.sh
#
# Idempotent: safe to re-run. It does not touch your application .env.
set -euo pipefail

APP_USER="${APP_USER:-postitza}"
APP_DIR="${APP_DIR:-/srv/postitza}"
REPO_URL="${REPO_URL:-https://github.com/Terminator6969-del/Postit.git}"
SWAP_GB="${SWAP_GB:-2}"

log() { printf '\n== %s\n' "$1"; }

if [ "$(id -u)" -ne 0 ]; then
  echo "Run this as root (sudo bash deploy/bootstrap.sh)" >&2
  exit 1
fi

log "Base packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl git ufw unattended-upgrades rclone >/dev/null

log "Unattended security updates"
dpkg-reconfigure -f noninteractive unattended-upgrades >/dev/null 2>&1 || true

log "Swap (${SWAP_GB}G) so a memory spike cannot kill the database"
if ! swapon --show | grep -q '/swapfile'; then
  fallocate -l "${SWAP_GB}G" /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  sysctl -w vm.swappiness=10 >/dev/null
  echo 'vm.swappiness=10' > /etc/sysctl.d/99-swap.conf
fi

log "Docker"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker >/dev/null 2>&1 || true

log "Firewall"
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

log "Node.js 22 for the host scripts (preflight, release, backup)"
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null 2>&1
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nodejs >/dev/null 2>&1
fi

log "Application user ${APP_USER}"
if ! id "${APP_USER}" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "${APP_USER}"
  usermod -aG sudo,docker "${APP_USER}"
fi
# Let the new user use the same SSH key you logged in with.
if [ -f /root/.ssh/authorized_keys ]; then
  install -d -m 700 -o "${APP_USER}" -g "${APP_USER}" "/home/${APP_USER}/.ssh"
  cp /root/.ssh/authorized_keys "/home/${APP_USER}/.ssh/authorized_keys"
  chown "${APP_USER}:${APP_USER}" "/home/${APP_USER}/.ssh/authorized_keys"
  chmod 600 "/home/${APP_USER}/.ssh/authorized_keys"
fi

log "Code in ${APP_DIR}"
if [ ! -d "${APP_DIR}/.git" ]; then
  mkdir -p "${APP_DIR}"
  git clone "${REPO_URL}" "${APP_DIR}"
fi
# docker compose reads DOMAIN and the database passwords from the .env next to
# the compose file (deploy/), not from the repo root where the app's env lives.
ln -sf ../.env "${APP_DIR}/deploy/.env"
chown -R "${APP_USER}:${APP_USER}" "${APP_DIR}"

log "Done"
cat <<EOF

Next, as ${APP_USER}:

  cd ${APP_DIR}
  cp .env.example .env
  nano .env            # DOMAIN, POSTGRES_PASSWORD, TEMPORAL_DB_PASSWORD,
                       # JWT_SECRET (openssl rand -hex 32),
                       # ENCRYPTION_PROVIDER=local,
                       # ENCRYPTION_KEY (openssl rand -base64 32)
                       # Leave BILLING_ENABLED empty until Yoco keys exist.
  node deploy/preflight.mjs --config-only

Then bring it up (prebuilt image, built by GitHub Actions):

  docker compose -f deploy/docker-compose.image.yaml up -d
  docker compose -f deploy/docker-compose.image.yaml exec app node deploy/preflight.mjs

Health:  curl -fsS http://localhost:3000/health
EOF
