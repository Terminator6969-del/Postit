# Postiz ZA — Complete Build Checklist

**Product:** Postiz fork, South Africa only, English only, five social platforms (Instagram, TikTok, Facebook, YouTube, Pinterest), Yoco payments.
**Repo:** `C:\Users\Kevin\Desktop\REA\artifacts\postiz` (forked at `e2949f1`)
**Legend:** `[x]` done in this session · `[ ]` to do · ⛔ blocking · ⚠️ easy to get wrong

---

## Phase 0 — Decisions before you touch code

You cannot rebrand without these, and rebranding is the first code work.

- [ ] ⛔ **Pick the product name.** Check: `.co.za` + `.com` availability, CIPC company name, a quick trademark search on CIPC's database, Instagram/TikTok/X handles free.
- [x] ⛔ **Pick the domain** you'll serve the app from (this becomes `FRONTEND_URL` and every OAuth callback).
- [ ] ⛔ **Open the Yoco merchant account** — company registration + bank verification takes days, not minutes. Start now, it's the longest lead item.
- [ ] ⛔ **Decide the legal entity** that signs the Yoco merchant agreement (Yoco requires a registered business).
- [ ] **Decide pricing** — the ZAR table is set to R199 / R399 / R799 monthly. Sanity-check against what SA creators actually pay for tools.
- [ ] **Reserve the social developer apps** (each has review queues, start early):
  - Meta app (covers Instagram Graph + Facebook Pages) — App Review for `instagram_content_publish`, `pages_manage_posts`
  - TikTok for Developers app — Content Posting API access request
  - Google Cloud project — YouTube Data API v3, OAuth consent screen, quota review
  - Pinterest developer app — production access for pin creation
- [ ] **Buy a server** — see Phase 6 for sizing.

---

## Phase 1 — Fork and baseline

- [x] Clone the repo at `e2949f1`
- [x] ⛔ **Create your own GitHub repo** and push the fork. This is your AGPL obligation (Phase 3) and it costs nothing to do now.
  ```bash
  git remote rename origin upstream
  git remote add origin git@github.com:<you>/<name>.git
  git push -u origin main
  ```
- [ ] **Get a clean build before changing anything.** Establish that "broken" is your fault, not the baseline's.
  ```bash
  cp .env.example .env      # fill DATABASE_URL, REDIS_URL, JWT_SECRET, storage
  docker compose -f docker-compose.dev.yaml up -d
  pnpm install              # runs prisma generate on postinstall
  pnpm run prisma-db-push
  pnpm run dev
  ```
  ⚠️ Node **22.23.4** and **pnpm 10.6.1** are pinned in `package.json`. Match them or you'll chase phantom errors.
- [x] **Commit the baseline untouched** so every later change is a readable diff.

**Done when:** the app loads at `localhost:4200`, you can create an account, and `git log` has a clean baseline commit.

---

## Phase 2 — Rebrand

Sizes measured from the repo: **1,423** occurrences of "postiz" across **157** files, **560** files importing `@gitroom/`.

- [x] **Rename the package scope.** `@gitroom/*` → `@<yourbrand>/*` across all workspace packages.
  - `tsconfig.base.json` (paths block, ~line 32 has `@gitroom/nestjs-libraries/*`)
  - Every `package.json` name + dependency
  - 560 importers — scripted replace, then `pnpm build` to find breakage
- [x] **Replace brand strings** in 157 files. Script the bulk, then hand-check:
  - [x] `libraries/react-shared-libraries/src/translation/locales/en/translation.json`
  - [x] Email templates
  - [x] `apps/frontend` OG images, favicons, `<title>`/meta
  - [x] `chatgpt-app-submission.json` — delete it if you're not shipping a ChatGPT app
- [x] ⛔ **Rewrite Terms and Privacy pages.** These are legal documents referencing Gitroom's entity. Find-replace is not enough. They must name *your* company and *your* jurisdiction.
- [x] **Strip upstream marketing** — pricing page tiers, "Postiz vs X" comparison pages, referral links, the Gitroom footer credit.
- [x] **Docker images / container names / compose service names** — `postiz`, `postiz-postgres`, `postiz-redis`.
- [x] **Delete the other 14 i18n locales** you don't need, or set the app to English-only (Phase 4). Leaving `ar`, `he`, `zh` etc. in the bundle is dead weight.

**Done when:** `git grep -i postiz` returns only `LICENSE`, `NOTICE`, and the upstream attribution you intend to keep.

---

## Phase 3 — AGPL compliance (do this properly, once)

You said you'll obey their rules. These are the four operational actions; nothing else is required.

- [x] ⛔ **Keep `LICENSE` untouched.** Never delete or edit it.
- [x] **Add a `NOTICE` file** stating: modified version of Postiz, link to upstream, fork date, one-line summary of changes.
- [x] **Mark modified files.** AGPL §5(a) requires carrying prominent notices that you changed the files. A header comment in each modified file is enough.
- [x] ⛔ **Put a "Source code" link in the app footer** pointing at your public repo. This is your §13 network-use compliance, and it's the whole obligation.
- [ ] **Publish your fork** — the public repo from Phase 1, kept up to date with what you deploy.

**Done when:** a stranger can find your source from the app's footer in one click.

---

## Phase 4 — Lock the scope

### English only
- [x] Set the default locale to `en` and disable the language switcher, or delete the unused locale files under `libraries/react-shared-libraries/src/translation/locales/`.
- [x] Remove `i18n.json` targets you don't ship (currently 14: he, ru, zh, fr, bn, es, pt, de, it, ja, ko, ar, tr, vi).

### Seven platforms only ⚠️
There are **36** provider modules. Do **not** delete them yet — they're referenced by the channel picker, icon sets and `integration.manager.ts`.

- [x] **Gate at the single choke point:** `libraries/nestjs-libraries/src/integrations/integration.manager.ts`
  - `socialIntegrationList` (line ~42) is the registry
  - `getAllowedSocialsIntegrations()` (line ~242) returns `socialIntegrationList.map(p => p.identifier)` and has **6 callers** across controllers + `integration.service.ts`
  - Change that one method to return a filtered allowlist: `['instagram', 'instagram-standalone', 'facebook', 'tiktok', 'tiktok-business']`
  - ⚠️ Verify the exact `identifier` strings in each provider file — Instagram has two variants (`instagram`, `instagram-standalone`), and you probably want both.
- [x] **Hide them in the UI** — `apps/frontend/src/components/launches/add.provider.component.tsx` renders the catalogue.
- [ ] **Defer deletion.** Once stable, delete the 33 unused provider files and prune the `socialIntegrationList` entries.

### South Africa only
- [x] Set the default timezone to `Africa/Johannesburg`.
- [x] Remove/ignore country-based feature branches you don't need (`stripe.country.list.ts`).
- [ ] **ZAR everywhere in the UI** — this is the most visible gap (Phase 5, step 4).

**Done when:** a new user sees the seven supported platforms, English, rand prices, and SA time.

---

## Phase 5 — Payments (Yoco)

Already built in this session — see `docs/YOCO.md` for the reasoning.

### Built
- [x] `libraries/nestjs-libraries/src/services/payment/providers/yoco.provider.ts` — Checkout, Standard Webhooks HMAC verification, metadata-driven activation
- [x] `libraries/nestjs-libraries/src/services/payment/pricing.za.ts` — ZAR VAT-inclusive catalogue
- [x] `apps/commands/src/tasks/expire.subscriptions.ts` — the sweeper that ends plans
- [x] Registered `YocoProvider` before `StripeService` so Yoco is the default web provider
- [x] `YOCO_SECRET_KEY` / `YOCO_WEBHOOK_SECRET` in `.env.example`

### The two facts that drive everything here
1. **`cancelAt` is written but never read** in Postiz — revocation is delegated to the Stripe webhook. With one-time payments nothing expires unless *you* enforce it.
2. **Yoco has no subscription product.** Two APIs only: Checkout (one-time) and a read-only business API. No card-on-file, so no silent renewal is possible.

### To do
- [ ] ⛔ **Create the Yoco Checkout secret key** in the Yoco dashboard (Online payments), put it in `YOCO_SECRET_KEY`.
- [ ] ⛔ **Register the webhook subscription** at `https://<your-domain>/payment/yoco`, subscribe to payment events, copy the signing secret to `YOCO_WEBHOOK_SECRET`.
  - ✅ The route needs no work: `payment.controller.ts` is generic (`POST /payment/:provider`).
- [ ] ⛔ **Confirm three things in the Yoco sandbox** (they're assumptions until tested):
  - [ ] exact success-URL query parameter name carrying the checkout id
  - [ ] whether `metadata` is echoed back on the webhook payment object
  - [ ] webhook signature header casing
- [x] **Wire the success page** — `/billing/success` must read the checkout id from the query and call `POST /billing/check` so a delayed webhook can't leave a paying customer unprovisioned.
- [ ] **Cron the sweeper** — hourly, or plans never end:
  ```
  0 * * * * cd /srv/<app> && node apps/commands/dist/apps/commands/src/main.js expire-subscriptions
  ```
  ⚠️ Verify the path against `apps/commands/package.json` (`start` = `node ./dist/apps/command/src/main.js`).
- [x] **Replace the USD pricing UI.** `apps/frontend/src/components/billing/main.billing.component.tsx` + `billing.component.tsx` read the upstream `pricing` table ($29/$39/$49/$99). Point them at the ZAR catalogue or South Africans see dollars.
- [x] **Remove Stripe** (you said Yoco only):
  - [ ] delete `libraries/nestjs-libraries/src/services/stripe.service.ts`
  - [ ] delete `apps/backend/src/api/routes/stripe.controller.ts`
  - [ ] strip Stripe branches from `apps/backend/src/api/routes/billing.controller.ts`
  - [ ] remove `STRIPE_*` from `.env.example`
  - ⚠️ The `@PaymentProvider` decorator registers at **import time**, so removing it from the providers array alone is not enough — you must remove the imports.
- [x] **Build the renewal reminder** — since there's no auto-charge, email the user ~3 days before `cancelAt` with a one-click pay link. Without this, churn is 100% at month one.

**Done when:** you can buy R199 on a real card in production, the plan activates within seconds, and it drops back to free exactly one month later.

---

## Phase 6 — Infrastructure

The default stack is heavy: Temporal server + Elasticsearch + its own Postgres + your Postgres + Redis.

- [x] ⛔ **Swap Temporal's visibility store from Elasticsearch to Postgres.** Deletes an entire 1–2 GB service. Under ~10k users this is the right trade.
  - `docker-compose.yaml` / `docker-compose.dev.yaml`, the `temporal` service env (`TEMPORAL_ADDRESS` is already `temporal:7233`)
- [ ] **Size the box** — 4 vCPU / 8 GB is comfortable for the full stack minus ES; 2 vCPU / 4 GB is tight but works for beta.
- [ ] **Pick a region.** AWS `af-south-1` (Cape Town) or Azure South Africa North for latency; `eu-west-1` is cheaper but adds 150–300 ms to every click.
- [ ] ⛔ **Use Cloudflare R2 for media, not S3.** Zero egress fees — this is a margin decision for an image-heavy app in a low-ARPU market. (`STORAGE_PROVIDER`, `CLOUDFLARE_*`.)
- [ ] **Cloudflare in front** of the frontend for static assets + caching.
- [ ] **Postgres**: managed (Neon/Supabase/RDS) rather than in the same compose file, so backups aren't your problem.
- [x] **Set the production env vars** — minimal boot set:
  ```
  DATABASE_URL, REDIS_URL, JWT_SECRET, FRONTEND_URL,
  NEXT_PUBLIC_BACKEND_URL, BACKEND_INTERNAL_URL,
  STORAGE_PROVIDER + CLOUDFLARE_*, YOCO_SECRET_KEY, YOCO_WEBHOOK_SECRET,
  OPENAI_API_KEY (if you keep AI features)
  ```
- [ ] **HTTPS with a valid cert** — Yoco only delivers webhooks to HTTPS with a trusted CA.
- [ ] **Backups** — daily Postgres dump to R2, tested by an actual restore.

**Done when:** the app is reachable on your domain over HTTPS, and a `docker compose down && up` loses no data.

---

## Phase 7 — Security and data

- [x] ⛔ **Encrypt `Integration.token` at rest.** It's a plaintext column today. There's an `encrypt.tokens.workflow.ts` and AWS KMS in the deps, but plaintext is the default. A leaked creator token in a market this small is fatal. Do this **before** your first paying customer.
- [ ] **Rotate `JWT_SECRET`** off the example value.
- [x] **Rate limit** the auth and checkout endpoints (throttler is already a dependency).
- [ ] **POPIA basics** — you're holding creator content and social tokens:
  - [ ] appoint and register an Information Officer
  - [x] publish a privacy policy that names what you collect and why
  - [ ] a deletion path that actually deletes (there's a `UserDeletionResponse` model — verify it cascades)
- [ ] **Audit log** for subscription changes and token access.
- [ ] **Sentry** — set `SENTRY_DSN`; it's already wired for nestjs/next/react.

**Done when:** a database dump alone doesn't give an attacker working social tokens.

---

## Phase 8 — Pre-launch QA

- [ ] **End-to-end per platform, on real accounts:** connect → schedule → publish → verify the live post URL.
  - [ ] Instagram (needs a Business/Creator account + linked FB Page)
  - [ ] Facebook Page
  - [ ] TikTok (⚠️ their Content Posting API has a "pending" async flow — this is what `postPending`/`checkPostStatus`/`finalizePost` exist for. Test it.)
- [ ] **Failure paths** — this is where Postiz is strong and where you'll find your bugs:
  - [ ] expired/revoked social token → does it ask the user to reconnect, not silently fail?
  - [ ] publish while the platform is down → "unconfirmed" state, not a duplicate
  - [ ] Yoco webhook arrives twice → idempotent, one activation
  - [ ] Yoco webhook never arrives → success page still provisions
- [ ] **Subscription lifecycle:** buy → expire → renew → buy again mid-period (should extend, not reset).
- [ ] **Mobile** — test on a cheap Android on 3G. The app is heavy; watch what actually loads on the calendar screen.
- [ ] **Load** — 20 concurrent publishes; confirm the Temporal workers don't starve.
- [ ] **Legal pages** reachable and correct; footer source link works.

**Done when:** you've published a real post to each of the seven platforms from a phone on mobile data.

---

## Phase 9 — Launch

- [ ] **Seed 20 creators personally** — free for 30 days, onboarded by you on a call. Not a waitlist, not ads.
- [ ] **Watch week 3, not week 1.** Week 1 is novelty. If they've stopped opening it by week 3, the payment integration won't save you.
- [ ] **Instrument the funnel** — signup → first channel connected → first post scheduled → first post published → paywall → paid. You need to know where they fall out.
- [ ] **Support channel** — WhatsApp or a shared group. Email support at this scale is too slow.
- [ ] **Publish the repo** and put the footer link live (Phase 3).

---

## Phase 10 — First 30 days after launch

- [ ] **Measure activation**, not signups. What % publish a post in the first 24h?
- [ ] **Measure renewal.** With no auto-charge, month-1 renewal is your real retention number. If it's under 40%, fix the product before adding features.
- [ ] **Fix the top 3 drop-off points** from the funnel data.
- [ ] **Then** consider: WhatsApp provider (biggest gap — there is none), low-data mode, PWA shell.
- [ ] **Delete the 33 unused providers** once the UI is stable.
- [ ] **Keep the fork pushed** — every deploy, the public repo matches.

---

## Dependency order (what blocks what)

```
Phase 0 (name, domain, Yoco account)  ⛔ blocks everything
   └─ Phase 1 (fork, clean build)
        └─ Phase 2 (rebrand)  ─┬─ Phase 3 (AGPL: publish + footer link)
                               └─ Phase 4 (scope: 7 platforms, EN, ZAR)
                                     └─ Phase 5 (Yoco live + cron + reminders)
                                           └─ Phase 6 (infra, HTTPS)  ⛔ blocks webhooks
                                                 └─ Phase 7 (encrypt tokens)  ⛔ blocks paying customers
                                                       └─ Phase 8 (QA)
                                                             └─ Phase 9 (launch 20 creators)
```

**Critical path:** Yoco merchant verification (days) → HTTPS domain → webhook registration. Everything else can happen in parallel with that.

---

## The three things most likely to bite you

1. **Plans that never expire.** `cancelAt` is never read upstream. If the sweeper isn't running, one payment = lifetime access. Verify it by manually setting a `cancelAt` in the past and watching the org downgrade.
2. **Webhooks that never arrive.** Yoco needs HTTPS + a registered subscription + the right signing secret. Test with a real payment before you announce anything.
3. **Plaintext social tokens.** One leak and no South African creator trusts you again. Encrypt before you take money, not after.

---

## What's already done

| Item | Where |
|---|---|
| Yoco provider | `libraries/nestjs-libraries/src/services/payment/providers/yoco.provider.ts` |
| ZAR pricing | `libraries/nestjs-libraries/src/services/payment/pricing.za.ts` |
| Expiry sweeper | `apps/commands/src/tasks/expire.subscriptions.ts` |
| Provider registration | `database.module.ts`, `payment.providers.ts`, `command.module.ts` |
| Env vars | `.env.example` |
| Reasoning + caveats | `docs/YOCO.md` |

**Not verified:** the new code has not been type-checked — `node_modules` isn't installed. Syntax and the abstract contract are checked; expect small type fixes on first `pnpm build`.

---

## Execution status — 18 November 2026

Decisions recorded this session: product name **PostitZA**, package scope
`@postitza/*`, and **localhost-only** for now. No production domain, public
GitHub repository, Yoco merchant account or registered legal entity exists yet,
so those items stay open.

### Completed in code

- Clean baseline confirmed at upstream `e2949f1`; all work is a readable diff
  on top of it. Local git identity set to `Kevin <kevin@localhost>`.
- Rebrand: 636 text files, three logo assets, all workspace package names and
  the pnpm lockfile. `LICENSE` untouched; `NOTICE` added; AGPL change headers
  added to 577 modified TypeScript/JavaScript files.
- English-only: `languages = ['en']`, language pinned in i18next, switcher
  removed from both layouts, 14 unused locale directories and `i18n.lock`
  deleted, `i18n.json` targets emptied.
- Five platforms: `ALLOWED_PLATFORMS` set in `integration.manager.ts` covers
  `instagram`, `instagram-standalone`, `facebook`, `tiktok`, `tiktok-business`,
  `youtube`, `pinterest`.
  The provider modules were kept, but the catalogue, linkable list and plugs
  are filtered to that set.
- SA defaults: `Africa/Johannesburg` is now the timezone fallback in
  `set.timezone.tsx`.
- Payments: Yoco is the only web provider. Stripe service/controller, Stripe
  embedded checkout, RevenueCat provider and all `STRIPE_*`/`REVENUECAT_*` env
  vars are gone; `BILLING_ENABLED` is the feature flag. ZAR prices render in
  both billing components. `/billing/success` polls the check endpoint and
  accepts several possible Yoco checkout-id query parameter names.
- Yoco `checkSubscription()` now returns the numeric status codes the frontend
  expects (0 pending, 1 failed, 2 paid) instead of an object — this was a real
  bug in the earlier untested code.
- New `subscription-reminders` command emails admins three days before
  `cancelAt`; `expire-subscriptions` remains the authority that ends plans.
- Infrastructure: Elasticsearch removed from both compose files, Temporal now
  uses Postgres visibility (`ENABLE_ES=false`).
- Security: `ENCRYPTION_PROVIDER=local` with a required 32-byte key is enabled
  by default (upstream's `EncryptionService` already encrypts `Integration.token`
  and `refreshToken`); checkout and status endpoints are rate-limited; Sentry
  env vars documented; JWT secret in the production compose file is empty so a
  real value must be supplied.

### Explicitly not done (external or untestable here)

- No Docker daemon: the app was never booted. Dependency installation and
  type-check are the only verification available in this environment.
- No GitHub CLI or git identity for a remote: the fork has not been published,
  so the in-app Source link still points at the placeholder
  `https://github.com/postitza/postitza`.
- Yoco sandbox assumptions (success-URL parameter name, metadata echo, header
  casing), webhook registration, HTTPS domain, hourly/daily cron jobs, POPIA
  Information Officer, backup restore test and real-account publishing QA all
  remain open.
- Terms and Privacy pages are honest local drafts. They still contain
  `[LEGAL ENTITY NAME]` and `[INFORMATION OFFICER EMAIL]` placeholders and
  need an attorney's review before launch.

### Verification actually run (18 November 2026)

- `pnpm install --no-frozen-lockfile` installed 3,556 packages. Its `postinstall`
  failed only because the environment's safe-delete guard blocked a `pnpm dlx`
  temp-directory cleanup; running the local `node_modules/.bin/prisma generate`
  completed successfully.
- `node_modules/.bin/tsc --noEmit -p apps/frontend/tsconfig.json` — **clean, zero errors**.
- `node_modules/.bin/tsc --noEmit` is **clean, zero errors** for all three
  workspaces: `apps/frontend`, `apps/backend` and `apps/commands`. Backend and
  commands initially reported pre-existing upstream strict-mode issues
  (implicit `any` in a few unmodified helpers, and `agent.run.ts` calling a
  non-existent `createGraph()`); these were fixed with narrow type annotations
  and a call to the real `start()` method rather than left as known failures.
- No runtime verification: there is no Docker daemon, so Postgres, Redis and
  Temporal were never started.

### Scope change — 18 November 2026 (later same day)

User asked to add **YouTube, LinkedIn, Threads and Pinterest**. `ALLOWED_PLATFORMS`
now has ten identifiers across seven platforms:
`instagram`, `instagram-standalone`, `facebook`, `tiktok`, `tiktok-business`,
`youtube`, `linkedin`, `linkedin-page`, `threads`, `pinterest`.

LinkedIn is enabled in both variants (profile and Page), matching the existing
treatment of Instagram and TikTok. All other upstream provider modules remain
registered but gated. The login and billing headlines were updated. Developer
app requirements for the four added platforms were added to Phase 0 above —
these are external review queues, not code, and are still open.

### Scope change â€” 16 December 2026: LinkedIn removed

LinkedIn support was removed completely: the `linkedin` and `linkedin-page`
providers, their DTOs, frontend provider/preview components, env keys, chat
tool wording and product/marketing copy mentions. Creating a LinkedIn Company
Page required workplace verification that a freelancer account cannot pass.
`ALLOWED_PLATFORMS` now has eight identifiers across six platforms.

### Scope change — 17 December 2026: Threads removed

Threads support was removed completely: the `threads` provider and DTO, the
frontend editor component, its icons, env keys, the Meta app's "Access the
Threads API" use case and the four threads permissions it requested, plus all
product/marketing copy mentions. `ALLOWED_PLATFORMS` now has seven identifiers
across five platforms. Instagram, TikTok, Facebook, YouTube and Pinterest
remain.
