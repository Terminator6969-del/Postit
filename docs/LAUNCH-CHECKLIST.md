# Launch checklist

Tick as you go. Ordered by dependency — nothing lower down works until the thing
above it exists. **You** = only you can do it. **Me** = I do it once you hand me
the inputs.

Legend: `[ ]` todo · `[x]` done · `(you)` / `(me)` / `(both)`

---

## 0. Decisions still open

- [ ] **VAT**: registered, or staying below the R1m threshold? `(you)`
  - Below threshold → prices stay as-is, no VAT on invoices (site copy already
    says "prices are in rand").
  - Registering → prices must be restated: either absorb 15% or add it.
- [x] **Trading name**: decided — **Postit**. Registered company name is
      **KRP Technologies (Pty) Ltd**, trading as Postit. `(done)`
- [x] **Domain name**: `getpostit.co.za` — bought and on Cloudflare. `(done)`
- [ ] **New-signup plan before Yoco exists**: every new account is FREE
      (0 channels, 0 credits, no Subscription row), so signup currently dead-ends
      until a plan is granted. Decide: manual grants for the PoC/creators, or a
      starter trial (e.g. 14 days Standard / 50 credits) so strangers can try it.
      `(you + me)`

---

## 1. Accounts (the long poles — start these first)

- [x] **CIPC company registration** `(done)` — **KRP Technologies (Pty) Ltd**,
      registered 15 December 2026, R175 including name reservation and B-BBEE EME
      affidavit (Level 4, not majority black-owned). Download CoR14.3, CoR14.1,
      CoR15.1A from BizPortal when the certificate email arrives.
- [ ] **Business bank account** `(you)` — next after the CIPC certificate
  - Needs: CIPC certificate + MOI, company tax number, director ID + proof of
    address, proof of company address.
- [ ] **Yoco merchant account** `(you)` — 1–5 days *after* the company exists
  - Needs company registration number + bank account.
- [x] **Domain bought** `(done)` — `getpostit.co.za`, GoDaddy, expires 2027-12-15
- [x] **Cloudflare account + domain added** `(done)` — zone active, nameservers
      `huxley.ns.cloudflare.com` / `margot.ns.cloudflare.com`
- [x] **Cloudflare Email Routing** `(done)` — `hello@`, `privacy@`, `support@`,
      `info@`, `noreply@getpostit.co.za` forward to the verified inbox
- [x] **Absolute Hosting Budget EPYC VPS Osmium** `(done)` — `102.202.194.125`,
      Ubuntu 24.04, 4 vCPU / 4 GB / 80 GB NVMe, Docker 29, bootstrapped

---

## 2. Server bring-up — DONE, live at https://www.getpostit.co.za

- [x] Bootstrap the box `(done)` — Docker, swap, firewall, repo in `/srv/postitza`
- [x] Create `.env` on the server from `.env.example` `(done)`
  - [x] `DOMAIN=www.getpostit.co.za`, generated DB/Temporal/JWT/encryption secrets
  - [x] R2 credentials copied from the local env; `STORAGE_PROVIDER=cloudflare`
- [x] `node deploy/preflight.mjs --config-only` passed `(done)`
- [x] Cloudflare DNS: `A @` and `A www` → `102.202.194.125`, proxied, Full (strict) `(done)`
- [x] Stack started from the GHCR image `(done)` — 7 containers up
- [x] `node deploy/release.mjs` — health gate + smoke test passed `(done)`
- [x] **HTTPS works**: `https://www.getpostit.co.za/pricing` shows three plans `(done)`
- [x] `/api/health` returns database, redis and temporal green `(done)`
- [x] Smoke test 8/8 with a real account (`smoke@getpostit.co.za`) `(done)`
- [x] Apex `getpostit.co.za` redirects 301 to `www` `(done)`
- [x] Uptime monitor pointed at `/api/health` `(done)` — GitHub Actions check
      (`.github/workflows/uptime.yml`) + host monitor (`deploy/monitor.sh`) with
      ntfy alerts

---

## 3. Keys and services

- [ ] **AI key** — currently on the Vercel AI Gateway **free tier** `(you)`
  - `meta/muse-ember-1.1` returns 403 on the free tier ("Free tier users do not
    have access to this model") — top up AI Gateway credit (~$10) to unlock it,
    or wire OpenRouter's free `z-ai/glm-5.3:free` (tools supported).
  - `nvidia/nemotron-3.5-lightning-free` is free but fails the generator's
    JSON-structured prompts, so post drafts do not complete with it.
  - Key already in the server `.env`; model names are `AI_MODEL_*`.
- [ ] **Resend** account + API key + verify the domain (DNS records) `(you)`
  - Then `EMAIL_PROVIDER=resend`.
  - Until then, activation and password reset don't send.
- [x] **Cloudflare R2 bucket** for uploads `(done)`
  - `postit-media`, public at `https://media.getpostit.co.za`, bucket-scoped token
    `postit-media-r2`; `STORAGE_PROVIDER=cloudflare`, verified with a real upload.
  - Keys live in the local `.env` (gitignored); copy them to the server `.env`.
  - `STORAGE_PROVIDER=cloudflare` + the R2 keys.
  - Keeps media off the VPS and immune to a rebuild.
- [ ] **Yoco test keys** in `.env` `(you)`
  - `YOCO_SECRET_KEY=sk_test_…`, `YOCO_WEBHOOK_SECRET=whsec_…`
  - Register the webhook in Yoco: `https://<domain>/payment/yoco`
- [ ] **Test payment end to end** `(both)`
  - Buy Standard with a real card in test mode, confirm the plan activates and
    the return page says "Payment confirmed".
- [ ] Swap to **live keys** the day the merchant account is approved `(you)`

---

## 4. Publishing (the Meta gate)

- [x] **Meta app created** `(done)` — Postit, app id 2570416100148784, in the
      KRP Technologies business portfolio (id 30590238873912242). See
      [META-APP-REVIEW.md](META-APP-REVIEW.md).
- [x] **App settings → Basic** `(done)` — Privacy Policy URL
      (`/auth/privacy`), Terms (`/auth/terms`), data-deletion URL
      (`/auth/privacy#deletion`), Category (`Business and pages`) and the app
      icon (`Rename_to_Postit_5a05b160_2K.png`, 2048px — also kept at
      `docs/app-review/postit-app-icon.jpg`) saved. The Publish page reports
      "All required app settings are complete"; the app stays Unpublished until
      App Review.
  - Domain: **www.getpostit.co.za** verified in the KRP portfolio (DNS TXT
    `facebook-domain-verification=9io379lagdc5q8q1aelh54duoyl8gl` on `www`,
    added 16 Dec). App domains still won't keep a value: the root
    `getpostit.co.za` is already verified by another business ("domains can
    only be added to one business but can be shared"). Not blocking — the
    Publish page reports all required app settings complete.
- [x] **Business verification** submitted `(done)` — 16 Dec 2026, status
      **In review** (~2 working days).
  - The KRP Technologies portfolio (30590238873912242) was created on 15 Dec
    during the Instagram Unified Login setup (the app dashboard required a
    business portfolio). Access was blocked by a pending "Confirm your business
    email address" email to krodriguez219@gmail.com; confirming it restored
    access — Kevin is the sole admin (Full access).
  - Details submitted: **KRP TECHNOLOGIES** (2026/997481/07, alt name Postit),
    13 Jennings Street, Magaliesburg, Gauteng, 1791, phone +27 69 997 3243,
    website https://www.getpostit.co.za. Meta's public-record lookup found no
    KRP match (only MDP Technologies), so the **SARS Notice of Registration
    (TaxNumber.pdf)** was uploaded as a "Business tax document" for both the
    legal name and the address/phone check, and the connection was confirmed
    through the verified domain www.getpostit.co.za.
  - First attempt (16 Dec) came back **"Needs more information"**: *"We can't
    verify that your business website is associated with the business KRP
    TECHNOLOGIES because your legal business name must be present on the
    website."* The homepage only said "Postit". Fixed in `aa9ef53` — the
    marketing footer now reads "Postit is a product of KRP Technologies (Pty)
    Ltd, Reg. 2026/997481/07." (confirmed in the live HTML) — and the
    verification was resubmitted 16 Dec → **In review** again.
- [ ] **App review submitted** with the screencast `(both)`
- [ ] **Approved** — 2–6 weeks `(Meta)`
- [ ] `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET` in `.env`, restart `(both)`
- [ ] Facebook, Instagram and Instagram-Standalone stop showing "Soon" `(both)`
- [ ] Connect a real account and publish one post `(both)`
- [ ] Confirm the post appears on the platform, not just in our calendar `(both)`

### Review status — checked 21 Dec 2026

| Platform | Live portal status |
|---|---|
| TikTok | **Approved — live in production** since 18 Dec 2026, 1:47 PM. History shows Under review → Live in production at 11:58 AM. |
| Meta (Facebook + Instagram) | **Business verification is still In review** (resubmitted 16 Dec). App Review has **not** been submitted: the verification step is incomplete and “Submit for review” is disabled. |
| Pinterest | **Trial access pending** — “Your request is still being reviewed. You'll receive an email once there's an update.” App is on Production Limited. |
| YouTube / Google | **Verification submitted 21 Dec 2026 — data access under review.** Trust and Safety confirmed receipt: allow 4–6 weeks, with a first email expected within 3–5 days. Branding is verified. The consent screen requests 5 minimal scopes (2 sensitive: `youtube.readonly`, `youtube.upload`); the scope justification and [unlisted demo video](https://youtu.be/mNjhRFGmyJc) are saved. YouTube Data API v3 and YouTube Analytics API are enabled. |
| LinkedIn / Threads | Removed — not in review. |

---

## 5. Before the first paying customer

- [ ] Register the **Information Officer** with the Information Regulator (`(you)`, free, 10 min)
  - Contact: privacy@getpostit.co.za (forwards to the founder inbox).
- [x] Privacy policy: entity and contact filled — **KRP Technologies (Pty) Ltd**,
      privacy@getpostit.co.za `(done)`
- [ ] Privacy policy: state where data is processed (South Africa, Cloudflare, Yoco) `(me)`
- [ ] Make the source repo **public** (AGPL-3.0 §13 — required when you serve it) `(you)`
- [ ] `NEXT_PUBLIC_SOURCE_URL` points at the public repo `(me)`
- [x] Nightly backup cron on the server, and **one restore tested** `(done)` —
      02:30 `deploy/backup.sh`; restore drill into a scratch DB passed; every dump
      is also copied to the private R2 bucket `postit-backups`
- [ ] Refund/cancellation policy written somewhere a customer can find it `(you)`
- [x] Support inbox exists — hello@getpostit.co.za / support@getpostit.co.za
      forward to the founder inbox `(done)`

---

## 6. Launch

- [ ] Fresh signup with a real email, start to finish, on production `(both)`
- [ ] Activation email arrives (not in spam) `(both)`
- [ ] Connect one channel, schedule a post one hour out, watch it publish `(both)`
- [ ] Pay R199 with a real card `(both)`
- [ ] Confirm credits appear, plan shows correctly, invoice/receipt arrives `(both)`
- [ ] Point the marketing homepage at the app `(me)`
- [ ] Tell the first three customers `(you)`

---

## Definition of done

A stranger can land on the site, sign up, connect Instagram, schedule a post,
watch it publish, and pay R199 — without either of us touching anything.

## Known gaps / risks

| Risk | State |
|---|---|
| Meta review rejected | Fix and resubmit; the doc lists the common reasons |
| Yoco refuses the merchant account | Everything else still works; payments wait |
| Single VPS dies | Nightly dumps in R2 + prebuilt image → ~15 min rebuild |
| Token expires on a customer's channel | They get an in-app notice and an email to reconnect |
| You are the only person who can answer support | Acceptable at 3–10 customers; revisit at 30 |
