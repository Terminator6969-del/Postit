# Deploy day — one page

For a fresh Ubuntu 24.04 VPS. Commands are copy-paste; `#` lines are what you
should see, not something to type.

Assumes: repository is public, the GHCR package `app` is public, and you have the
domain's nameservers already pointed at Cloudflare.

## 1. Log in

```bash
ssh root@<server-ip>
```

## 2. Prepare the machine (one command, ~3 minutes)

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/Terminator6969-del/Postit/main/deploy/bootstrap.sh)
```

Installs Docker, a firewall for 22/80/443, 2 GB swap, security updates, creates
the `postitza` user with your SSH key, and clones the repo to `/srv/postitza`.

## 3. Become the app user and configure

```bash
su - postitza
cd /srv/postitza
cp .env.example .env
```

Edit `.env` — the only lines that must be right:

```ini
DOMAIN="yourdomain.co.za"
POSTGRES_PASSWORD="<openssl rand -hex 24>"
TEMPORAL_DB_PASSWORD="<openssl rand -hex 24>"
JWT_SECRET="<openssl rand -hex 32>"
ENCRYPTION_PROVIDER="local"
ENCRYPTION_KEY="<openssl rand -base64 32>"
FRONTEND_URL="https://yourdomain.co.za"
MAIN_URL="https://yourdomain.co.za"
NEXT_PUBLIC_BACKEND_URL="https://yourdomain.co.za/api"
STORAGE_PROVIDER="local"
```

Generate the three secrets with the commands in the angle brackets, one at a
time. Leave Yoco, Meta and AI keys empty for now — the app runs without them.

## 4. Check the configuration

```bash
node deploy/preflight.mjs
# All checks passed. Safe to start the stack.
```

It fails on anything that would break production, and names the variable.

## 5. Start the stack

```bash
docker compose -f deploy/docker-compose.image.yaml up -d
# wait ~60s, then:
docker compose -f deploy/docker-compose.image.yaml ps
```

Six containers: postgres, redis, temporal-postgres, temporal, app, caddy.

## 6. DNS

In Cloudflare, an `A` record for `@` and `www` → the server IP, **proxied**.
Caddy asks Let's Encrypt for a certificate as soon as the name resolves.

```bash
docker compose -f deploy/docker-compose.image.yaml logs -f caddy
# certificate obtained
```

## 7. Verify

```bash
curl -fsS https://yourdomain.co.za/api/health
# {"ok":true,"checks":{"database":...,"redis":...,"temporal":...}}

IMG=$(docker compose -f deploy/docker-compose.image.yaml images app --format '{{.Tag}}')
DOMAIN=yourdomain.co.za IMAGE_TAG=$IMG node deploy/release.mjs
# PASS ... All checks passed.
```

## 8. First look

Open `https://yourdomain.co.za/pricing` — three plans. Register an account with a
real email; with no email provider configured, registrations activate
immediately, so you should land in the calendar.

Nothing connects yet, by design: every platform shows **Soon** until
`FACEBOOK_APP_ID` exists, and payments say “not live yet” until Yoco keys do.

## When something goes wrong

```bash
docker compose -f deploy/docker-compose.image.yaml logs -n 100 app
docker compose -f deploy/docker-compose.image.yaml ps
```

- `blocked by critical configuration issues: …` → the message names the variable
- restarts in a loop → usually Postgres not ready; wait a minute, then `ps`
- `connect ECONNREFUSED …:7233` → Temporal is not up yet; the app retries on restart
- no certificate → DNS not resolving to this IP yet, or port 80 blocked

## Updating later

```bash
cd /srv/postitza
IMAGE_TAG=<new sha> DOMAIN=yourdomain.co.za node deploy/release.mjs
```

Health-gated, with automatic rollback to the previous tag.
