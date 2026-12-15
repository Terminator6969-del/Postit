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
- [ ] **Absolute Hosting Budget EPYC VPS Osmium** `(you)` — R236/mo (+R114.19
      first month), Ubuntu 24.04, SSH key, monthly, no VLAN/add-ons
  - 4 vCPU / 4 GB RAM / 80 GB NVMe / 1 IPv4. Ordered when money allows.

---

## 2. Server bring-up (an evening, once §1 server exists)

- [ ] Bootstrap the box `(you run, me guides)`:
      `bash <(curl -fsSL https://raw.githubusercontent.com/Terminator6969-del/Postit/main/deploy/bootstrap.sh)`
- [ ] Create `.env` on the server from `.env.example` `(both)`
  - [ ] `DOMAIN`
  - [ ] `POSTGRES_PASSWORD`, `TEMPORAL_DB_PASSWORD` (long random)
  - [ ] `JWT_SECRET` (`openssl rand -hex 32`)
  - [ ] `ENCRYPTION_PROVIDER=local`, `ENCRYPTION_KEY` (`openssl rand -base64 32`)
  - [ ] `FRONTEND_URL`, `MAIN_URL`, `NEXT_PUBLIC_BACKEND_URL`
- [ ] `node deploy/preflight.mjs` passes `(both)`
- [ ] Cloudflare DNS: `A` record → server IP, proxied `(you/me)`
- [ ] Point `@` and `www` both at the box
- [ ] Pull the image from GHCR and start the stack `(you run, me guides)`
  - `docker compose -f deploy/docker-compose.image.yaml up -d`
- [ ] `node deploy/release.mjs` — health gate + smoke test `(both)`
- [ ] **HTTPS works**: `https://<domain>/pricing` shows three plans `(both)`
- [ ] `/api/health` returns all three dependencies green `(both)`
- [ ] Uptime monitor pointed at `/api/health` `(you)` — BetterStack free tier

---

## 3. Keys and services

- [ ] **AI key** — Vercel AI Gateway, OpenRouter or OpenAI `(you)`
  - Paste into `.env`, restart, confirm the assistant answers.
  - Cheapest working option: Ember 1.1 via OpenRouter (a few rand/month at your
    volume).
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

- [ ] **Meta app created** `(you)` — [META-APP-REVIEW.md](META-APP-REVIEW.md)
  - Redirect URIs, privacy URL, data-deletion URL all in the doc.
- [ ] **Business verification** submitted — needs the CIPC certificate `(you)`
- [ ] **App review submitted** with the screencast `(both)`
- [ ] **Approved** — 2–6 weeks `(Meta)`
- [ ] `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET` in `.env`, restart `(both)`
- [ ] Facebook, Instagram and Instagram-Standalone stop showing "Soon" `(both)`
- [ ] Connect a real account and publish one post `(both)`
- [ ] Confirm the post appears on the platform, not just in our calendar `(both)`

---

## 5. Before the first paying customer

- [ ] Register the **Information Officer** with the Information Regulator (`(you)`, free, 10 min)
  - Contact: privacy@getpostit.co.za (forwards to the founder inbox).
- [x] Privacy policy: entity and contact filled — **KRP Technologies (Pty) Ltd**,
      privacy@getpostit.co.za `(done)`
- [ ] Privacy policy: state where data is processed (South Africa, Cloudflare, Yoco) `(me)`
- [ ] Make the source repo **public** (AGPL-3.0 §13 — required when you serve it) `(you)`
- [ ] `NEXT_PUBLIC_SOURCE_URL` points at the public repo `(me)`
- [ ] Nightly backup cron on the server, and **one restore tested** `(both)`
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
