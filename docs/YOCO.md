# Yoco billing — what I built

Scope: South Africa, ZAR, English, Yoco only. Instagram / TikTok / Facebook only.

## The finding that shaped the design

`cancelAt` is written by Postiz but **never read anywhere in the codebase** (I grepped every `.ts` outside the schema — it only appears in Prisma `select`/`update` calls). With Stripe, access is revoked by the subscription webhook, so nothing needs to read the date.

**Yoco has no subscription product.** Their docs list exactly two APIs: the Checkout API (one-time payment page) and the Yoco API (read-only orders/payments/refunds/payouts). No recurring billing, no card-on-file/tokenization.

Put those two facts together: ship Yoco as a drop-in and **one R199 payment buys the product forever**. That's the bug this work exists to prevent.

## The model

Period billing, merchant-managed:

```
pay for 1 month  →  webhook activates plan, cancelAt = now + 1 month
                 →  expire-subscriptions (cron, hourly) drops it when the date passes
                 →  customer renews by paying again
```

No silent renewals. That's deliberate — it's easier to defend under the Consumer Protection Act and it suits a market that distrusts recurring card charges. It's also the only model Yoco can actually support.

## Files

**New — `libraries/nestjs-libraries/src/services/payment/providers/yoco.provider.ts`**

Implements `PaymentProviderAbstract`. Only `platform`, `validateWebhook` and `processWebhook` are truly abstract (verified — the other 17 members have `notSupported()` defaults, so not implementing them is correct, not lazy).

- `subscribe()` — creates a Yoco Checkout, returns the redirect URL. Amount in ZAR cents, metadata carries `organizationId`/`tier`/`period`/`uniqueId`.
- `validateWebhook()` — Standard Webhooks signature: HMAC-SHA256 over `{webhook-id}.{webhook-timestamp}.{rawBody}`, base64 secret with optional `whsec_` prefix, `v1,<sig>` header, 5-minute replay tolerance, constant-time compare.
- `processWebhook()` — activates **only** from metadata we wrote ourselves, never from the amount.
- `checkSubscription()` — post-redirect confirmation against Yoco instead of trusting the browser.
- `getRenewalDate()` — reads `cancelAt` back as the period end.
- `getPackages()` — returns the rand catalogue.
- `getInvoices()` — returns `[]`; Yoco's API can't be queried by our metadata, so invoices come from the Yoco dashboard. Flagged honestly rather than faked.

**New — `libraries/nestjs-libraries/src/services/payment/pricing.za.ts`**

ZAR, VAT-inclusive (VAT Act s65 requires consumer prices to include VAT): R199/R349/R299/R699 monthly, ~10 months for the annual. Channel limits are *not* duplicated — they're read from the upstream `pricing` table so the two can't drift.

**New — `apps/commands/src/tasks/expire.subscriptions.ts`**

The sweeper. Queries `subscription` where `provider = 'yoco' AND deletedAt IS NULL AND cancelAt < now`, drops each one, logs per-org, and doesn't let one bad row stop the sweep.

**Modified**
- `payment.providers.ts` — added `YOCO_PROVIDER`
- `database.module.ts` — registered `YocoProvider`, **placed before `StripeService`** so Yoco becomes the default web provider (`getDefaultProvider` returns the first web provider)
- `command.module.ts` — registered `ExpireSubscriptions`
- `.env.example` — `YOCO_SECRET_KEY`, `YOCO_WEBHOOK_SECRET`

## Good news: no webhook routing needed

`apps/backend/src/api/routes/payment.controller.ts` is already generic — `POST /payment/:provider` passes `req.rawBody` and headers straight into `PaymentService.webhook(provider, ...)`. So **`/payment/yoco` works as-is.** Point your Yoco webhook subscription at `{BACKEND_URL}/payment/yoco`.

## Verification status — read this

- **Syntax: checked.** `tsc --noEmit --noResolve` over all three new files: zero parse errors. Every reported error was a missing-module artifact (no `node_modules`, no `@types/node`).
- **Contract: checked.** Scripted comparison of `YocoProvider` against `PaymentProviderAbstract` — the 3 truly abstract members are all implemented.
- **Type-check: NOT run.** `node_modules` isn't installed, so I could not compile against the real `@prisma/client` types, `SubscriptionService`, or the DTO. Expect to fix small type nits on first `pnpm build`. I'd rather say that than claim it compiles.

## What's left

1. **Frontend pricing** — the billing page renders the USD `pricing` table. Point it at `getPackages()` or the ZAR table, or South Africans see dollars.
2. **Success page** — `/billing/success` must read the checkout id from the query string and call `POST /billing/check` so the plan activates even if the webhook is delayed. Yoco appends the id to the success URL; confirm the exact parameter name in the sandbox.
3. **Cron** — `expire-subscriptions` must run hourly or plans never end:
   ```
   0 * * * *  pnpm --filter ./apps/commands run start expire-subscriptions
   ```
4. **Remove Stripe** (optional but you said Yoco only) — delete `stripe.service.ts`, `stripe.controller.ts`, the Stripe branches in `billing.controller.ts`, and the `STRIPE_*` env vars. Note the `@PaymentProvider` decorator registers at import time, so removing it from the providers array alone is not enough.
5. **Confirm three things in the Yoco sandbox** — marked `VERIFY` in my head, not in code:
   - exact success-URL query parameter name
   - whether `metadata` is echoed back on the webhook payment object
   - the webhook signature header casing
6. **POPIA** — you're storing creator social tokens. Encrypt `Integration.token` before your first paying customer.

## After that: trim the providers

You said Instagram, TikTok, Facebook only. There are 36. The two that matter for you:

- `instagram.provider.ts` — needs a Facebook app with Instagram Graph permissions
- `facebook.provider.ts` — pages
- `tiktok.provider.ts` — TikTok for Developers app

Don't delete the other 33 yet — they're wired into `integration.manager.ts`, the frontend channel picker, and icon sets. Gate them in the picker first (cheap, reversible), then delete once the product is stable. I can do that pass whenever you want.
