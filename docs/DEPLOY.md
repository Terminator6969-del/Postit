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

Two build fixes are already in `next.config.js`:

- `turbopack: {}` is declared explicitly. Next 16 uses Turbopack by default
  and rejects a legacy `webpack` config with no matching Turbopack config.
- Sentry upload is opt-in — it only wraps the config when `SENTRY_AUTH_TOKEN`,
  `SENTRY_ORG` and `SENTRY_PROJECT` are all set. Without them the post-compile
  hook hung waiting on a network call that never resolved.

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

## Cron

With Yoco one-time payments, plans **never expire** unless the sweeper runs:

```
0 * * * * cd /srv/postitza && node apps/commands/dist/apps/command/src/main.js expire-subscriptions
```

Verify the compiled path against `apps/commands/package.json` before relying on
it — the checklist flags this as easy to get wrong.

## Known gaps at time of writing

- All seven platform OAuth credentials are unset; no channel can connect yet.
- Yoco keys are empty and billing is off.
- No end-to-end publish has been verified on a real account.
- These items are external — see `docs/PLATFORMS.md` and `docs/CHECKLIST.md`.
