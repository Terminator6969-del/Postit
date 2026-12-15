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
DOMAIN="www.getpostit.co.za"
POSTGRES_PASSWORD="<openssl rand -hex 24>"
TEMPORAL_DB_PASSWORD="<openssl rand -hex 24>"
JWT_SECRET="<openssl rand -hex 32>"
ENCRYPTION_PROVIDER="local"
ENCRYPTION_KEY="<openssl rand -base64 32>"
FRONTEND_URL="https://www.getpostit.co.za"
MAIN_URL="https://www.getpostit.co.za"
NEXT_PUBLIC_BACKEND_URL="https://www.getpostit.co.za/api"
STORAGE_PROVIDER="cloudflare"
CLOUDFLARE_ACCOUNT_ID="11979cee9541daf955dbd48d44f01bda"
CLOUDFLARE_ACCESS_KEY="<R2 token Access Key ID>"
CLOUDFLARE_SECRET_ACCESS_KEY="<R2 token Secret Access Key>"
CLOUDFLARE_BUCKETNAME="postit-media"
CLOUDFLARE_BUCKET_URL="https://media.getpostit.co.za"
CLOUDFLARE_REGION="auto"
```

Generate the three secrets with the commands in the angle brackets, one at a
time. Leave Yoco, Meta and AI keys empty for now — the app runs without them.
Leave `BILLING_ENABLED` **empty** until you have Yoco keys (`false` is accepted
too, but empty is the project's convention for off).

`docker compose` reads `DOMAIN`, `POSTGRES_PASSWORD` and `TEMPORAL_DB_PASSWORD`
for interpolation from a `.env` **next to the compose file**, so make sure the
link exists (the bootstrap creates it):

```bash
ln -sf ../.env deploy/.env
```

## 4. Check the configuration

```bash
node deploy/preflight.mjs --config-only
# All checks passed. Safe to start the stack.
```

It fails on anything that would break production, and names the variable.
`--config-only` is required before the first boot: the database, Redis and
Temporal do not exist on the host yet. Their connectivity is proven after the
stack starts (step 7).

## 5. Start the stack

```bash
docker compose -f deploy/docker-compose.image.yaml up -d
# wait ~60s, then:
docker compose -f deploy/docker-compose.image.yaml ps
```

Six containers: postgres, redis, temporal-postgres, temporal, app, caddy.

## 6. DNS

The zone is already in Cloudflare and active (nameservers `huxley` and
`margot`), with `media.getpostit.co.za` pointing at the R2 bucket. What is
missing is the app itself: add an `A` record for `@` and one for `www`, both
pointing at the server IP, **DNS only (grey cloud) first**. Caddy asks Let's
Encrypt for the certificate as soon as the name resolves:

```bash
docker compose -f deploy/docker-compose.image.yaml logs -f caddy
# certificate obtained
```

Once the certificate exists, switch both records to **proxied (orange cloud)**
and set SSL/TLS mode to **Full (strict)**. Turning the proxy on before the
certificate exists is the chicken-and-egg that leaves a site on "too many
redirects".

## 7. Verify

```bash
curl -fsS https://yourdomain.co.za/api/health
# {"ok":true,"checks":{"database":...,"redis":...,"temporal":...}}

# full preflight from inside the running app container (connectivity included):
docker compose -f deploy/docker-compose.image.yaml exec app node deploy/preflight.mjs
# All checks passed.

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
- `required variable DOMAIN is missing a value` → `deploy/.env` symlink is missing
- temporal restarting, `dynamic config … no such file` → pull latest compose
  (the `DYNAMIC_CONFIG_FILE_PATH` line was removed)
- `cannot have more than 3 search attribute of type Text` → the auto-setup image
  seeded demo Text attributes; the current image removes them automatically. On
  an older image:
  `docker compose exec temporal temporal operator search-attribute remove --name CustomTextField --namespace default --address temporal:7233`
  and the same for `CustomStringField`
- `node: command not found` → the host needs Node 22 for preflight/release; the
  bootstrap installs it (`curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs`)

## Updating later

```bash
cd /srv/postitza
IMAGE_TAG=<new sha> DOMAIN=yourdomain.co.za node deploy/release.mjs
```

Health-gated, with automatic rollback to the previous tag.
