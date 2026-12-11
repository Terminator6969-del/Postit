# Deployment guide

PostitZA is **two applications**, not one. Do not try to deploy the whole repo
to a single platform.

| Piece | Where | Why |
|---|---|---|
| Next.js frontend | Vercel | Static + SSR UI, no long-running processes |
| NestJS API + Temporal worker | Container host (Fly.io, Railway, Hetzner, AWS af-south-1) | Needs a persistent process and a live Temporal connection |
| Postgres | Managed (Neon, Supabase, RDS) | Backups and durability |
| Redis | Upstash | Rate-limit storage only |
| Media | Cloudflare R2 | Zero egress fees |

`STORAGE_PROVIDER="local"` works only on your machine — a container filesystem
is ephemeral and Vercel's is read-only. Set the R2 provider in production.

## Before deploying — non-negotiable

- [ ] `DEV_AUTH_BYPASS` and `NEXT_PUBLIC_DEV_AUTH_BYPASS` are **unset**. Both
  builds refuse to succeed otherwise; do not work around the guard.
- [ ] `JWT_SECRET` and `ENCRYPTION_KEY` are fresh values, not the examples.
- [ ] The GitHub repository is **public**. It is private as of writing. AGPL
  §13 requires the in-app Source link to reach your source. Deploying while
  private leaves that obligation unmet.
- [ ] The domain is final. Every OAuth redirect URI is derived from
  `FRONTEND_URL`; changing it later means reconfiguring seven apps.
- [ ] HTTPS is enforced. Yoco will not deliver webhooks to plain HTTP.

## Backend environment

Required by `ConfigurationChecker` at startup:

```
DATABASE_URL
REDIS_URL
JWT_SECRET
MAIN_URL
FRONTEND_URL
NEXT_PUBLIC_BACKEND_URL
BACKEND_INTERNAL_URL
STORAGE_PROVIDER
```

Also needed for the product to work:

```
ENCRYPTION_PROVIDER, ENCRYPTION_KEY     # social token encryption at rest
FACEBOOK_APP_ID, FACEBOOK_APP_SECRET    # Instagram + Facebook
THREADS_APP_ID, THREADS_APP_SECRET
TIKTOK_CLIENT_ID, TIKTOK_CLIENT_SECRET
TIKTOK_BUSINESS_CLIENT_ID, TIKTOK_BUSINESS_CLIENT_SECRET
YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET
LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET
PINTEREST_CLIENT_ID, PINTEREST_CLIENT_SECRET
YOCO_SECRET_KEY, YOCO_WEBHOOK_SECRET    # only when billing is enabled
BILLING_ENABLED                         # unset = no paid plans
CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_ACCESS_KEY,
CLOUDFLARE_SECRET_ACCESS_KEY, CLOUDFLARE_BUCKETNAME,
CLOUDFLARE_BUCKET_URL, CLOUDFLARE_REGION
```

`NODE_ENV=production` must be set in the container. The backend refuses to
start with the dev bypass if it is.

## AI models

Every call picks a model by role, so a deployment can mix providers without a
code change (see [.env.example](<.env.example>) for the full list):

| Role | Env var | Used for | Ships as |
|---|---|---|---|
| `fast` | `AI_MODEL_FAST` | autocomplete, hashtags, alt text | `muse-ember-1.1` |
| `draft` | `AI_MODEL_DRAFT` | post drafts, threads, rewrites | `muse-ember-1.1` |
| `agent` | `AI_MODEL_AGENT` | Mastra assistant and `/copilot/agent` | `muse-ember-1.1` |
| `clips` | `AI_MODEL_CLIPS` | picking clipping moments | `muse-ember-1.1` |
| `image` | `AI_MODEL_IMAGE` | post images | `MAI-Image-2.7-Flash` (backup `FLUX 3.1 Image (Fast)`) |

The backup is `gpt-6.1-terra` at `high` effort: a provider hiccup costs speed,
not quality. `AI_REASONING_<ROLE>` sends a provider-specific `reasoning_effort`
only when it is set (keep `fast` at `low`, or unset, so typing stays instant),
and `AI_MODEL_<ROLE>_FALLBACK` (or `AI_MODEL_FALLBACK`) is retried once when
the primary returns 429/5xx — never on a 4xx, so a schema rejection is not
billed twice. Set `AI_BASE_URL` + `AI_API_KEY` to route through an
OpenAI-compatible gateway. Removing `AI_API_KEY`/`OPENAI_API_KEY` leaves the
assistant answering 503 and every text endpoint refusing, rather than failing
mid-stream.

The backend also **exits before it listens** when a POPIA-critical secret is
missing or malformed. With `NODE_ENV=production`:

- `ENCRYPTION_PROVIDER` must be set, and its key material must be valid —
  `ENCRYPTION_KEY` must decode from base64 to exactly 32 bytes for `local`;
  `ENCRYPTION_KMS_REGION` and `ENCRYPTION_KMS_DATA_KEY` are required for
  `aws-kms`.
- When `BILLING_ENABLED` has any non-empty value, `YOCO_SECRET_KEY` must be a
  Yoco checkout secret key (`sk_test_…` or `sk_live_…`) and
  `YOCO_WEBHOOK_SECRET` must be the base64 `whsec_…` value Yoco shows once.

The error names the offending variables and never prints their values. Other
findings stay warnings so a missing OAuth app only disables that platform. In
development every finding is a warning.

Startup command (from the repo root inside the container):

```
node --experimental-require-module ./apps/backend/dist/apps/backend/src/main.js
```

Build with `pnpm run build:backend`.

## Frontend environment (Vercel)

Vercel bakes `NEXT_PUBLIC_*` values into the bundle at build time. Set these in
the Vercel project before building:

```
NEXT_PUBLIC_BACKEND_URL=https://<your-api-host>
NEXT_PUBLIC_SOURCE_URL=https://github.com/Terminator6969-del/Postit
NEXT_PUBLIC_POSTITZA_OAUTH_DISPLAY_NAME=<your brand>
NEXT_PUBLIC_POSTITZA_OAUTH_LOGO_URL=<logo URL>
```

Optional: `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_PLAUSIBLE_DOMAIN`.

**Leave `NEXT_PUBLIC_DEV_AUTH_BYPASS` unset.** The build will fail loudly if set
to `true` in production.

Vercel build settings: root directory `apps/frontend`, build command `npm run
build` (or `pnpm build`), output `.next`. `vercel.json` in the repo root pins
the framework and ignores the backend paths.

Next 16 uses Turbopack by default. Production builds do not generate browser
source maps unless Sentry upload is configured. Set `SENTRY_AUTH_TOKEN`,
`SENTRY_ORG` and `SENTRY_PROJECT` together to opt in; the Sentry integration
uploads the maps and is configured to delete them from the build output.

A production build with the bypass off was verified end-to-end locally: it
compiled, ran TypeScript, generated static pages and listed all routes.

## Post-deploy verification

1. Load the frontend over HTTPS. Confirm no console errors and no "Skip sign
   in" button anywhere.
2. Hit `GET {BACKEND_URL}/auth/can-register` — expect `{"register":true}` or
   `false`, never a 404.
3. Register a real account. Confirm you cannot reach the dashboard without
   authenticating.
4. Connect one channel on each approved platform. Schedule a post, wait for it
   to publish, and open the live URL.
5. Check the in-app Source link opens the public repository.
6. If billing is on: make a sandbox payment, confirm the plan activates, then
   manually set `cancelAt` in the past and confirm the expiry sweeper downgrades
   the org.
7. Follow the sandbox checkout through to the return page. Confirm
   `/billing/success` reaches "Payment confirmed" even when Yoco omits the
   checkout id from the query string (the tab keeps the id in session storage),
   and that the back/cancel link reaches `/billing/cancel` instead of a 404.
8. Confirm the billing page shows no trial, portal or card-on-file action for
   the prepaid plan: only "Renew plan", the paid-period end date and the ZAR
   prices.

## Billing schema upgrade

Before deploying the Yoco replay protection, apply the additive Prisma schema
change to the target database (`pnpm run prisma-db-push` for deployments using
this repository's schema-push flow). The new `SubscriptionPayment` table keeps
payment IDs even after the active subscription expires. Keep the table on
rollback; deleting its rows would let previously recorded payments be replayed.
Drain or expire old Yoco checkout links before the cutover and deploy all API
replicas and the expiry worker together. New checkouts include versioned
metadata. The current subscription's stored checkout or payment ID is
recognized on its first matching replay, but an unmatched pre-upgrade checkout
is not provisioned automatically. Reconcile any in-flight payments against
Yoco before granting access manually; older payments cannot be reconstructed
from the active subscription table alone.

## Cron

With Yoco one-time payments, plans **never expire** unless the sweeper runs:

```
0 * * * * cd /srv/postitza && node apps/commands/dist/apps/commands/src/main.js expire-subscriptions
```

Verify the compiled path against `apps/commands/package.json` before relying on
it — the checklist flags this as easy to get wrong.

## Backups

A dump you have never restored is not a backup. [The script](<deploy/backup.mjs>)
writes a custom-format dump, re-reads it with `pg_restore --list` and refuses to
keep anything it could not verify, prunes local copies older than
`RETENTION_DAYS`, and optionally mirrors it to R2 through `rclone`.

```
30 2 * * * cd /srv/postitza && DATABASE_URL=... BACKUP_DIR=/srv/backups R2_REMOTE=r2:postitza node deploy/backup.mjs >> /var/log/postitza-backup.log 2>&1
```

`PGBIN` points at the Postgres client directory when `pg_dump` is not on `PATH`.

Run a real restore at least once before launch — this was rehearsed on the
development database, 90 tables out and 90 tables back:

```
createdb postitza_restore
pg_restore --dbname postitza_restore --no-owner /srv/backups/postitza-<stamp>.dump
psql postitza_restore -tAc "select count(*) from information_schema.tables where table_schema='public'"
```

## Known gaps at time of writing

- All seven platform OAuth credentials are unset; no channel can connect yet.
- Yoco keys are empty and billing is off.
- No end-to-end publish has been verified on a real account.
- These items are external — see `docs/PLATFORMS.md` and `docs/CHECKLIST.md`.
