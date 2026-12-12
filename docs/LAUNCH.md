# Launch plan — PostitZA

> Working from a checklist? **[LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md)** is the
> tickable version of this document. Keep it updated as things land.

This is the short version of "what are we doing and who does what". The goal is
one real customer: signs up, connects a channel, schedules a post, watches it
publish, pays R199 through Yoco.

Everything below is either **mine** (engineering) or **yours** (accounts that
need a human, a company, or a card).

## The critical path

```
company ──► Yoco merchant ──► live keys ──► first payment
   │
   └──────► Meta app ──► app review ──► first channel connects
                              │
domain ──► HTTPS ─────────────┴──► Yoco domain verification
        └──► Temporal + workers ──► scheduled posts actually publish
```

Four things gate everything. Nothing else matters until one of them is moving.

| Gate | Owner | Typical wait | Why it blocks |
|---|---|---|---|
| Registered company (CIPC) | you | 3–10 working days | Yoco will not onboard a person without a business + business bank account |
| Yoco merchant account | you | 1–5 days after company | Without it there is no payment link at all |
| One platform app (start with Meta) | you + me | 2–6 weeks | No channel can connect, so the product does nothing |
| Temporal running on a server | me | 1 day once a server exists | Scheduled posts never fire without a worker |

## Week 1 — your checklist

Do these in order. Each one is a single sitting.

1. **Register the company.** CIPC eServices → "New Company Registration".
   You need: 1–4 name choices, your ID, an address, and a bank account that
   matches the company name (open it the same week). Choose a name you are happy
   to invoice under, because the Yoco statement descriptor is what customers see.
2. **Open the business bank account.** Take the CIPC registration certificate
   and your ID. Most SA banks do this in-branch in one appointment.
3. **Apply for Yoco.** yoco.com → sign up → business details → bank account.
   It asks for the company registration number and expected monthly turnover.
   You do **not** need a website yet, but the domain must exist before live keys.
4. **Create the Meta app.** developers.facebook.com → My Apps → Create App →
   "Business" type. This is the one with the longest queue: submit the
   `instagram_basic`, `instagram_content_publish`, `pages_show_list` and
   `pages_manage_posts` permissions for review with a screen recording of the
   product. Ask me for the recording script when the app exists.
5. **Buy the domain.** Any registrar (Namecheap, Cloudflare, Domains.co.za).
   `.co.za` signals local trust; `.com` is fine too. Point it at Vercel later.

Tell me the company name, the domain, and the day each of these is done. I will
wire the keys the same day.

## What I am doing in parallel

In order, each one shippable on its own:

1. **Publish pipeline proof.** Temporal locally, schedule a post, watch the
   workflow fire, and capture exactly where it fails without a channel token.
   This is the core promise of the product and it has never run end to end.
2. **Email.** A provider (Resend free tier) plus the flows that matter:
   activation, password reset, renewal reminder. Currently none of them send.
3. **Webhooks.** HMAC signature and a delivery log — right now they are
   unsigned and failures are swallowed, which is not something to charge for.
4. **Yoco rehearsal.** Signed webhook payloads against the real code path:
   activation, duplicate delivery, replay after expiry, sweeper downgrade.
   Everything except "create a checkout" can be proven before the account exists.
5. **Deploy.** A server with Postgres, Redis, Temporal, API, workers, frontend,
   plus the nightly backup job. Then the domain and HTTPS.

## Decisions I need from you

- **Domain name.** Something pronounceable and short; check `.co.za` availability.
- **VAT.** Are you registering for VAT (turnover above R1m) or not? The pricing
  page currently says "includes 15% VAT", which is only legal if you are
  registered. If not registered, I change the copy to "no VAT charged".
- **Trading name.** The UI still says "postit" in the logo and "PostitZA" in
  copy. Pick one before the domain so invoices and the app agree.

## Costs to expect before the first customer

| Item | Monthly |
|---|---|
| Company + bank | once-off, R500–1,500 |
| Domain | R100–200/year |
| VPS (API, workers, Temporal, Postgres, Redis) | R250–450 |
| Managed Postgres (optional, safer) | R0–250 |
| Email (Resend free tier) | R0 |
| AI | R0 until a customer uses it |

## Local environment gotcha (read this before debugging "fetch failed")

The repo pins **Node 22.23.4** in `engines`. This machine runs **Node 26**, and
that difference breaks every outbound provider call:

```
TypeError: fetch failed
  [cause]: InvalidArgumentError: invalid onError method
```

Cause: `libraries/.../ssrf.safe.dispatcher.ts` builds an `Agent` from the
standalone `undici@6`, but Node 26 ships its own (newer) undici inside `fetch`.
Mixing them throws `invalid onError method` on the first request — publishing,
webhooks, anything that goes through `this.fetch`.

It is **not** a bug in our code on the version we deploy (Node 22 has the
matching undici). To reproduce production locally, run Node 22:

```
pnpm env use --global 22.23.4    # or nvm install 22.23.4 && nvm use 22.23.4
```

If local dev must stay on Node 26, the alternative is bumping `undici` to v7 in
the root `package.json` — v7 matches Node 26 and still supports Node 22, but it
needs its own regression run first.

## What has actually been proven

Not "it should work" — run and observed:

| Path | Evidence |
|---|---|
| Schedule → timer → publish | A post seeded 45s out fired `postWorkflowV112`, waited on `TimerFired`, then ran `finalizePost` |
| Real provider call | Instagram's Graph API answered `Invalid OAuth access token` (code 190) — a genuine round trip to Meta, not a mock |
| Failure is user-visible | The post row ends `ERROR` with the platform's message, and the workflow completes with `false` instead of retrying forever |
| Deleted post mid-flight | `getPost` returns `false` instead of throwing; the workflow ends quietly |
| Credits | A generator run moved the pool 1 200 → 1 197; with the pool empty the same call returns **402** before any model is called |
| Billing catalogue | Three tiers, ZAR, no Team plan; `/pricing` and the API agree |

## Billing rehearsal (proven without a Yoco account)

Signed webhooks were sent to the real handler with a test secret. Results:

| Test | Result |
|---|---|
| `payment.succeeded` (unsigned body tampered) | **401** — signature rejected |
| Valid signature, clean org | **201**, plan STANDARD, 5 channels, `cancelAt` exactly +1 month |
| Same payment delivered twice | **201**, `cancelAt` unchanged, one ledger row — idempotent |
| Second payment, new id | period extended from the existing `cancelAt`, not from today |
| `cancelAt` moved into the past, sweeper run | subscription removed, org back to FREE, exit code 0 |
| `subscription-reminders` task | Runs to completion in ~22s, exits 0 |
| Return page, no payment landed | **“Payment not confirmed yet”** — it does not claim success |
| Return page, plan activated by webhook | **“Payment confirmed”** |

Two production blockers were found and fixed while doing this:

1. **Every cron task crashed at boot.** `apps/commands` never registered the
   Temporal module, so `NotificationService` could not resolve and
   `expire-subscriptions` — the job that downgrades expired plans — died
   instantly. Without it, one payment meant permanent access.
2. **The cron process never exited.** Even after the task finished, the Temporal
   client and Prisma kept the event loop alive, so schedules would overlap
   forever. `apps/commands/src/main.ts` now exits explicitly.

## Auth loop (verified locally)

With `EMAIL_PROVIDER="console"` the whole onboarding flow was walked end to end:

1. `POST /auth/register` → **200** `{activate: true}` and a message written to
   `%TEMP%\postitza-emails.log` instead of being sent.
2. The activation link from that file → `POST /auth/activate` → **`{can: true}`**.
3. `POST /auth/forgot` → reset link in the same file, expires in 20 minutes.
4. `POST /auth/forgot-return` (needs `password` **and** `repeatPassword`) →
   `{reset: true}`, then login with the new password → **200**.

For production, `EMAIL_PROVIDER` must be `resend`, `ses` or `nodemailer`; the
backend refuses to boot with `console` when `NODE_ENV=production`.

## Webhooks (signed, logged)

Deliveries now carry the same Standard-Webhooks headers we verify from Yoco, so
a customer can reuse one verifier for everything:

```
webhook-id: <uuid>
webhook-timestamp: <unix seconds>
webhook-signature: v1,<base64 hmac-sha256(base64decode(secret), `${id}.${ts}.${body}`)>
```

Each webhook gets a `whsec_…` secret on creation, kept stable across edits, and
generated on first send for rows that predate signing. Every attempt is written
to `WebhookDelivery` (status code, ok, error, duration) and readable at
`GET /webhooks/:id/deliveries`.

`POST /webhooks/:id/test` sends a signed sample through the same dispatcher and
records it, so the “send test” button in settings exercises the real path. The
old `POST /webhooks/send?url=…` endpoint — which fetched any URL with no
signature and no pinned DNS — is gone, and the button now requires a saved
webhook.

Verified: a signed test to a real endpoint returned **405**, and the delivery
log recorded `statusCode 405, ok false, 242ms`.

Not done yet: showing the delivery log in the settings UI (API only for now).

## Deploying

Two paths are prepared, both behind a preflight check.

**Preflight — always run it first.** `node deploy/preflight.mjs` parses `.env`
and refuses to pass with a missing secret, a test Yoco key in production, the
console email provider, a Node major other than 22, or a database/Redis/Temporal
that cannot be reached. Verified both ways: it exits **0** on the local stack and
**1** with billing switched on and a bad Yoco key.

**Production boot.** The API was started with `NODE_ENV=production`, real-looking
test keys and Resend configured: it logged `Configuration check completed without
any issues` and served requests. With `EMAIL_PROVIDER=console` it refused:

```
Backend startup blocked by critical configuration issues:
ENCRYPTION_PROVIDER must be set to local or aws-kms in production;
EMAIL_PROVIDER=console does not deliver email; …
```

**Docker Compose.** [docker-compose.prod.yaml](<deploy/docker-compose.prod.yaml>)
brings up Postgres, Redis, Temporal (+UI), the app and Caddy with automatic TLS;
[Dockerfile](<deploy/Dockerfile>) builds one image that runs nginx, the API, the
workers and Next under pm2. The full monorepo build that the image runs
(`pnpm run build`) passes locally.

**Honest status:** this machine has no Docker, so the image has never been built
and no server has run it. Treat the first deploy as an afternoon with a small fix
or two, not a one-click install. The step-by-step is in
[DEPLOY-VPS.md](<docs/DEPLOY-VPS.md>).

## Backups (rehearsed, not just written)

[deploy/backup.mjs](<deploy/backup.mjs>) dumps in custom format, re-reads the
dump with `pg_restore --list`, and **refuses to keep anything it cannot verify**.
Rehearsed on the development database:

| Step | Result |
|---|---|
| `node deploy/backup.mjs` | dump written, **90 tables** verified, 0.2 MB, 572 ms |
| restore into a scratch database | `pg_restore` exit 0 |
| compare | 90 tables and 1 user in both the source and the restore |
| wrong password | exits **1**, keeps nothing |

The old shell script is gone: it had never been run. This one runs on Windows,
Linux and inside the app image identically.

## Production dress rehearsal

The app had only ever run in development mode. Both halves were then run the way
a server runs them — `next start` on the built frontend, the API with
`NODE_ENV=production`, real guards, test Yoco keys and Resend configured:

| Check | Result |
|---|---|
| API in production mode | boots, `Configuration check completed without any issues` |
| Frontend `next start` | serves `/`, `/pricing`, `/auth/login` |
| Dev bypass | absent from the production bundle (no “Skip sign in” button) |
| UI login | real email + password → `/launches` |
| Plan buttons | **enabled**, because this rehearsal had a (test) Yoco key — the capability flag flips by itself |
| `deploy/smoke.mjs` | 8 of 8 pass, including `checkout live` |

One trap found: `next start` refuses to boot when `.env` still carries
`NEXT_PUBLIC_DEV_AUTH_BYPASS=true`. That is the guard doing its job — production
env files must not be copied from a laptop — and it is now in the troubleshooting
table.

Known noise: with no AI key configured, CopilotKit logs 503s in the browser
console on every page. The assistant degrades to “not configured” rather than
hanging; supply `AI_API_KEY` (or `OPENAI_API_KEY`) to remove it.

## How we know it is working

- `curl localhost:3000/auth/can-register` returns 200
- `/pricing` shows three ZAR plans
- `docs/CHECKLIST.md` keeps the deploy checklist honest
- Every gate above has a date next to it

I will keep this file current as things land.
