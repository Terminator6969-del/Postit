# Deploying PostitZA on a VPS

Target: one Ubuntu 24.04 server (Hetzner CX22 or similar, ~R180/month), a
domain, and nothing else. Everything runs in Docker Compose behind Caddy, which
gets the TLS certificate for you.

> Status: the files in `deploy/` have been written and reviewed, but this
> machine has no Docker, so the image has **not** been built here. Budget one
> afternoon for the first deploy and expect a small fix or two.

## 1. Server

Create the VPS with your SSH key, then:

```bash
ssh root@<server-ip>
adduser --disabled-password --gecos "" postitza
usermod -aG sudo postitza
rsync --archive --chown=postitza:postitza ~/.ssh /home/postitza
apt update && apt upgrade -y
apt install -y docker.io docker-compose-v2 git ufw
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

Log out and back in as `postitza`.

## 2. Code and configuration

```bash
sudo mkdir -p /srv && sudo chown postitza:postitza /srv
git clone <your-repo> /srv/postitza
cd /srv/postitza

cp .env.example .env
nano .env
```

Set at minimum:

| Variable | Value |
|---|---|
| `DOMAIN` | `www.getpostit.co.za` (used by Caddy and the compose file) |
| `POSTGRES_PASSWORD` | a long random string |
| `TEMPORAL_DB_PASSWORD` | another long random string |
| `JWT_SECRET` | `openssl rand -hex 32` |
| `ENCRYPTION_PROVIDER` | `local` |
| `ENCRYPTION_KEY` | `openssl rand -base64 32` |
| `FRONTEND_URL`, `MAIN_URL` | `https://www.getpostit.co.za` |
| `NEXT_PUBLIC_BACKEND_URL` | `https://www.getpostit.co.za/api` |
| `STORAGE_PROVIDER` | `cloudflare` — R2 bucket `postit-media`, public at `https://media.getpostit.co.za` |
| `CLOUDFLARE_ACCOUNT_ID` | `11979cee9541daf955dbd48d44f01bda` |
| `CLOUDFLARE_ACCESS_KEY`, `CLOUDFLARE_SECRET_ACCESS_KEY` | the R2 token's Access Key ID and Secret Access Key |
| `CLOUDFLARE_BUCKETNAME` | `postit-media` |
| `CLOUDFLARE_BUCKET_URL` | `https://media.getpostit.co.za` |
| `CLOUDFLARE_REGION` | `auto` |
| `EMAIL_PROVIDER` | `resend` once your domain is verified |
| `YOCO_SECRET_KEY`, `YOCO_WEBHOOK_SECRET` | from the Yoco dashboard |

The compose file overrides `DATABASE_URL`, `REDIS_URL` and `TEMPORAL_ADDRESS`
so they point at the containers — leave those alone.

## 3. Preflight — do not skip

```bash
node deploy/preflight.mjs
```

It refuses to pass with a missing secret, a test Yoco key in production, the
console email provider, or an unreachable database. Fix everything it prints.

## 4. Start

```bash
docker compose -f deploy/docker-compose.prod.yaml up -d --build
docker compose -f deploy/docker-compose.prod.yaml logs -f app
```

The first build takes 10–20 minutes. The app container pushes the Prisma schema
on boot and then starts nginx, the API, the workers and Next.

## 5. DNS

`getpostit.co.za` is on Cloudflare's nameservers (`huxley` and `margot`,
active). Add an `A` record for `@` and one for `www` pointing at the server,
**DNS only (grey cloud) first** so Caddy can complete the Let's Encrypt
challenge. Watch it work:

```bash
docker compose -f deploy/docker-compose.prod.yaml logs -f caddy
```

Then switch both to **proxied (orange cloud)** and set SSL/TLS to **Full
(strict)**. The Caddyfile also redirects the apex `getpostit.co.za` to
`www.getpostit.co.za`.

## 6. Verify

```bash
curl -fsS https://<domain>/api/health              # {"ok":true, checks…}
curl -fsS https://<domain>/api/auth/can-register   # 200
curl -fsS https://<domain>/pricing | grep R199     # the pricing page
docker compose -f deploy/docker-compose.prod.yaml ps
```

`/api/health` is the one to watch: it returns **503** the moment the database,
Redis or Temporal stops answering, and names which one. Two monitors cover it:
[.github/workflows/uptime.yml](<.github/workflows/uptime.yml>) hits `/api/health`
and the homepage from GitHub every 5 minutes (so it still fires when the VPS
itself is unreachable; a failed run emails the workflow owner), and
[deploy/monitor.sh](<deploy/monitor.sh>) runs on the host every 5 minutes to
check health, disk, memory, every compose service and the age of the latest
database dump, pushing state changes to ntfy (`NTFY_TOPIC` in `.env`).

For a fuller check after every deploy:

```bash
BASE_URL=https://<domain> FRONTEND_URL=https://<domain> \
  SMOKE_EMAIL=you@example.com SMOKE_PASSWORD=... \
  node deploy/smoke.mjs
```

It verifies the API, the three dependencies, the ZAR catalogue, the pricing
page, a real login and the authenticated endpoints, and exits non-zero if
anything is wrong.

Then in the browser: register an account, activate it from the email, sign in.

## 7. Backups

[deploy/backup.mjs](<deploy/backup.mjs>) verifies every dump with
`pg_restore --list` before keeping it, and can push the file to R2 with
`rclone`. [deploy/backup.sh](<deploy/backup.sh>) is the wrapper for the VPS: it
reads `DATABASE_URL` from `.env`, sets `BACKUP_DIR=/srv/backups` and
`RETENTION_DAYS=14`, and runs the backup. The compose files publish Postgres on
`127.0.0.1:5432` only, so the host `pg_dump` 17 can reach it.

```bash
# once, on Ubuntu 24.04: the client must match the server (Postgres 17)
sudo install -d /usr/share/postgresql-common/pgdg
curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc \
  https://www.postgresql.org/media/keys/ACCC4CF8.asc
echo 'deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt noble-pgdg main' \
  | sudo tee /etc/apt/sources.list.d/pgdg.list
sudo apt-get update && sudo apt-get install -y postgresql-client-17

# nightly cron
# 30 2 * * * /srv/postitza/deploy/backup.sh >> /var/log/postitza-backup.log 2>&1
```

Restore one into a scratch database before you trust the schedule — the drill is
in [DEPLOY.md](<docs/DEPLOY.md#backups>).

The dump is also copied offsite to a **private** R2 bucket (`postit-backups` —
never the public `postit-media` bucket). Create the bucket, then an R2 API token
with "Object Read & Write" scoped to that one bucket, and put these in `.env`
([deploy/backup.sh](<deploy/backup.sh>) wires rclone through environment
variables, so no `rclone.conf` is needed):

```bash
R2_BACKUPS_ACCESS_KEY="<token Access Key ID>"
R2_BACKUPS_SECRET="<token Secret Access Key>"
R2_BACKUPS_ENDPOINT="https://<account-id>.r2.cloudflarestorage.com"
R2_BACKUPS_BUCKET="postit-backups"
```

## 8. Updating

The server never builds. [.github/workflows/release.yml](<.github/workflows/release.yml>)
builds the image on every push to `main` and pushes
`ghcr.io/<owner>/<repo>/app:<sha>` (and `:latest`). Deploy a tag with the
release script, which gates on health and rolls back on its own:

```bash
cd /srv/postitza
IMAGE_TAG=<sha> DOMAIN=<your-domain> node deploy/release.mjs
```

It pulls, recreates the app container, waits for `/api/health`, runs the smoke
test, and puts the previous tag back if either fails. The tag it just deployed
is remembered in `.release-tag`.

Server setup for pulling a private image once:

```bash
echo <github-token> | docker login ghcr.io -u <github-user> --password-stdin
```

Use [docker-compose.image.yaml](<deploy/docker-compose.image.yaml>) instead of the
building compose file; everything except the `app` service is identical.

The database schema is applied by `prisma db push` on boot, so a release that
changes the schema rolls forward automatically.

## Troubleshooting

| Symptom | Cause |
|---|---|
| `blocked by critical configuration issues: …` | The startup guard refused the config; the message names the variable |
| `Failed to load next.config.js … NEXT_PUBLIC_DEV_AUTH_BYPASS=true is not allowed in a production build` | The server `.env` was copied from a laptop. Remove `NEXT_PUBLIC_DEV_AUTH_BYPASS` and `DEV_AUTH_BYPASS` there; the guard exists so a “skip sign in” button never ships |
| App container restarts in a loop | `docker compose logs app`; usually a missing env key or Postgres not ready |
| `connect ECONNREFUSED …:7233` at boot | The API registers Temporal handlers on start and refuses to boot without it — bring Temporal up first (compose `depends_on` orders this, but a restart loop on Temporal will stall the app) |
| Certificate never issued | DNS not pointing at the server yet, or port 80 blocked |
| Webhooks/publishing fail with `invalid onError method` | The container is on a Node other than 22.23.4 — check the image tag |
| `Email service provider: no provider` | `EMAIL_PROVIDER` missing; activation emails are not sent |
