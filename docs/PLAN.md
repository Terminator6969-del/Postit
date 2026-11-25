# Forking Postiz for Africa — Action Plan

**Context:** fork `gitroomhq/postiz-app` (AGPL-3.0, commit `e2949f1`), modify, distribute to African content creators.
**Verdict up front:** legally you can do this, but the licence forces you to publish your changes — so your moat can never be the code. It has to be distribution, payments, and local platforms. That's the whole strategy, and everything below follows from it.

*I'm not a lawyer. What follows about AGPL is reading the licence text; the company/tax/POPIA parts need an actual attorney.*

---

## Part 0 — The legal reality

### What AGPL-3.0 lets you do

| Action | Allowed? | Condition |
|---|---|---|
| Fork, modify, run it | Yes | — |
| Charge money for it | Yes | AGPL says nothing against selling |
| Run it as a hosted SaaS | Yes | **§13**: every user interacting over the network must be offered the Corresponding Source of *your modified version* |
| Distribute the app (give it to others) | Yes | **§6**: convey the source, keep all notices, licence the whole under AGPL |
| Make your changes closed-source | **No** | — |
| Use it in a proprietary product | **No** | — |
| Keep the "Postiz" name/logo | **No** | **§7** lets them restrict trademarks; the licence grants code rights, not brand rights |

**The practical consequence:** if you host it and a user asks for the source, you give it to them. That's not a burden — it's a compliance task you do once (public repo + a "Source" link in the footer).

### Three viable models

1. **Hosted SaaS (recommended for you)** — you run it, users sign up. Publish your fork on GitHub, link it from the app footer. Charge subscriptions. Fully compliant, and open source becomes a trust signal for creators who don't trust foreign SaaS with their accounts.
2. **Self-host distribution** — ship Docker images to agencies. Every download must carry the source. Same obligation, less control.
3. **Commercial licence from Gitroom** — only path if you ever want closed-source. Costs money and negotiation; skip it unless you're raising.

### The trap nobody mentions: no CLA

Upstream requires contributor licence agreements (they have `ICLA.md` and `CCLA.md` at root) — which is how *they* can dual-licence. You inherit none of that. **Your fork is permanently AGPL.** You can never relicense it, never sell a closed version, never let a acquirer buy it as proprietary IP. If an exit matters to you, know this now: the code is not an asset you can sell. The company, brand, and customer base are.

### Data protection — do this before launch, not after

You'll hold creator content, social tokens, and payment data. Relevant statutes:
- **POPIA** (South Africa) — Information Officer registration, lawful basis, breach notification within 72h
- **NDPR / NDPA** (Nigeria) — data subject rights, DPIA for large-scale processing
- **Kenya DPA 2019** — registration as data controller, local representative
- **Ghana DPA 2012**

Note: **Postiz ships no consent management platform.** Cal AI had Didomi; Postiz has nothing. You'll need a cookie/analytics consent layer for EU-adjacent traffic and for POPIA's "specific purpose" requirement.

Also: social OAuth tokens are the crown jewels. Postiz stores them in a plaintext `Integration.token` column by default. **Encrypt them at rest before you take a single paying customer** — a breach of a creator's Instagram token is a reputational death sentence in a market this small.

---

## Part 1 — Rebrand (mechanical, scriptable)

Measured from the repo, so you know the size of the job:

- **1,423 occurrences** of "postiz" across **157 files**
- **560 files** import from the `@gitroom/` package scope
- Docker images, compose service names, container names
- Emails, OG images, favicons, the `chatgpt-app-submission.json` manifest

Order of operations:

1. **Pick a name and check it's clear** — trademark search in ZA/NG/KE, `.com`/`.africa`/`.co.za` domains, app store names, social handles.
2. **Rename the package scope** `@gitroom/*` → `@yourbrand/*` across `tsconfig.base.json` paths and all 560 importers. One `sed` pass, then `tsc --noEmit` to find what broke.
3. **Replace brand strings** — 157 files. Do it with a script plus a manual pass over: i18n `translation.json` files, email templates, legal pages (terms/privacy — these must be rewritten, not find-replaced), OG image generator.
4. **Strip upstream marketing** — the pricing page tiers, the "Postiz" comparison pages, referral links.
5. **Add a `NOTICE` file** stating: this is a modified version of Postiz, link to upstream, date of fork, summary of changes. AGPL §5(a) requires marking modified files.
6. **Publish your fork publicly** and put the link in the app footer. That single line is your §13 compliance.
7. **Keep `LICENSE` untouched.**

Don't skip step 6 to "launch faster." It's the one thing that turns a legal risk into a non-issue, and it takes ten minutes.

---

## Part 2 — Payments: the actual blocker

**Good news, verified in the source:** Postiz already has a payment provider abstraction — `libraries/nestjs-libraries/src/services/payment/payment.provider.interface.ts`. `PaymentProviderAbstract` declares every billing use case with a default that throws "not supported on this platform", so a provider implements only what it offers:

```
platform, validateWebhook, processWebhook,          // mandatory
subscribe, embedded, prorate, setToCancel,
cancelAllSubscriptions, portalLink, getInvoices,
getRenewalDate, checkSubscription, syncSubscription  // optional
```

There's already a registry (`payment.providers.ts`, `payment.provider.manager.ts`). **Adding Paystack is implementing one abstract class — maybe 300–500 lines — not rewriting billing.** Stripe touches 23 files, RevenueCat only 5, so the coupling is contained.

**But Stripe is the problem.** Stripe does not operate as a merchant of record in most African markets, and RevenueCat only works through app stores. If you launch with what's in the box, you can't take money from most of your target users.

Providers to implement, in priority order:

| Provider | Covers | Notes |
|---|---|---|
| **Paystack** | Nigeria, Ghana, South Africa, Kenya | Cards + bank transfer + USSD; subscription plans API; best docs |
| **Flutterwave** | Pan-African, 30+ countries | Mobile money across Francophone + East Africa |
| **Yoco** | South Africa | Card-first, cheap for ZA-only launch |
| **M-Pesa (Daraja)** | Kenya, Tanzania | Not subscription-native — you build renewal logic |
| **Pesapal** | East Africa | Good for Kenya/Uganda/Tanzania |

**The hard part isn't the integration, it's renewal.** Card-on-file auto-renewal is the assumption baked into every subscription SaaS. Mobile money has no equivalent — the user must actively approve each charge. So you need:
- Grace periods and dunning that assume a payment *will* fail
- Reminder notifications before renewal ("reply to approve")
- A "paused, not cancelled" state so a failed renewal doesn't destroy the account

Budget real engineering time here. This is where African SaaS products die.

**Pricing:** do not ship the default `$29/$49/$99`. Those tiers are priced for US agencies. Use PPP-adjusted local pricing in local currency — roughly R99–R199/month for South Africa, ₦3,000–₦8,000 for Nigeria, KES 500–1,500 for Kenya. Postiz meters on `totalChannels`, which is the right axis for creators who connect 3–6 accounts, not 30.

---

## Part 3 — Product changes that actually matter here

### 3.1 WhatsApp — the biggest gap

**There is no WhatsApp provider.** I checked: 36 providers, zero WhatsApp (one false positive in a tag list). For African creators, WhatsApp Status and broadcast lists are *primary* distribution, not secondary. This is the single highest-value feature you can add, and it's the one thing that makes your product meaningfully different from Postiz.

Start with **WhatsApp Business Cloud API** (Meta-hosted, no server to run) for broadcast; Status posting is more constrained and may need a different approach. Do this before you polish anything else.

### 3.2 Data cost is a product decision

Mobile data in South Africa, Nigeria and Kenya is expensive relative to income. Postiz ships a heavy Next.js frontend plus Polotno (design canvas) plus video generation. For a creator on a 1 GB/month bundle, your app is a luxury they'll uninstall.

- Lazy-load Polotno — it should never load on the calendar route
- Aggressive image compression (`sharp` is already a dependency)
- Kill video generation in the default plan, or make it server-side with a "notify me when ready" flow
- Ship a low-data mode that disables thumbnails

### 3.3 Low-end Android and 3G

The Chrome extension is desktop-only, and a large share of your users will be phone-first. A PWA shell that at minimum does *scheduling and text posting* on mobile is worth more than any desktop feature.

### 3.4 Languages

Postiz translates via OpenAI into 14 targets: `he, ru, zh, fr, bn, es, pt, de, it, ja, ko, ar, tr, vi`.

Missing and relevant to you: **Swahili (sw), Amharic (am), Hausa (ha), Yoruba (yo), Zulu (zu), Afrikaans (af)**. French and Portuguese are already there — useful for Francophone West Africa and Angola/Mozambique.

The `i18n.json` pipeline makes adding targets cheap. Do it early; it's the cheapest signal of "built for us" you can send.

### 3.5 Keep the AI modest

Mastra + LangGraph + CopilotKit + OpenAI is a lot of surface, and every AI call costs you money you can't recoup at African ARPU. Gate AI features to paid tiers and cap usage per plan. The scheduling engine is the value; the AI is the upsell.

---

## Part 4 — Infrastructure and cost

**The default stack is heavy.** Temporal server + Elasticsearch + its own Postgres + your Postgres + Redis. Elasticsearch alone wants 1–2 GB RAM. On a bootstrap budget that's most of your server.

Cheap fix: **run Temporal with the Postgres visibility store instead of Elasticsearch.** You lose advanced workflow search; you save the entire ES cluster. For under ~10k users that's the right trade.

**Hosting:** latency to Africa from EU/US is 150–300 ms, which feels bad in a scheduling UI. Consider:
- **AWS `af-south-1`** (Cape Town) — real region, but pricier than eu-west-1
- **Azure South Africa North** (Johannesburg)
- **Cloudflare** in front for static assets and R2 for media — R2 has no egress fees, which matters enormously when your users upload meal photos and videos

Bandwidth egress is the silent killer for an image-heavy app in a low-ARPU market. R2 over S3 is not a detail; it's a margin decision.

---

## Part 5 — What to do, in order

**Week 1 — decide before building**
1. Get a lawyer's hour on: AGPL compliance, entity structure, POPIA registration. ~R5–10k, saves you months.
2. Pick the name, check trademark + domains.
3. Publish the fork publicly *immediately* (even unmodified) so §13 is satisfied from day one.

**Week 2–3 — make it yours**
4. Rebrand: package scope, brand strings, legal pages, emails.
5. Add `NOTICE`, mark modified files, put source link in the footer.
6. Encrypt `Integration.token` at rest.

**Week 4–6 — make it sellable**
7. Implement **Paystack** as a `PaymentProviderAbstract`.
8. Build the failed-renewal / grace / pause state machine.
9. Local pricing in ZAR / NGN / KES.

**Week 7–8 — make it different**
10. **WhatsApp Business Cloud API** provider.
11. Add `sw, am, ha, yo, zu, af` translations.
12. Low-data mode + PWA shell.

**Then** launch to 20 creators you know personally, free, and watch where they get stuck.

---

## The honest risk assessment

The code is not your advantage — anyone can clone it. What you'd actually be building:

- **Real advantage:** local payments that work, WhatsApp support, local pricing, local languages, local support in your timezone.
- **Real risk:** ARPU is low, payment friction is high, and Postiz's own hosted product competes with better polish. You're betting that being local beats being polished.
- **The test:** if you can't get 20 creators to use it free for a month and keep using it in week three, the payment integration won't save you. Validate demand before you build the plumbing.

One more thing worth knowing: this is a crowded category with several open-source schedulers. Your defensibility is the customer relationship and the payment rails, not the feature list. Build accordingly.

---

*Evidence: repo at `e2949f1`. Brand counts, provider list, payment abstraction, i18n targets and Temporal stack all verified by reading source — not assumed.*
