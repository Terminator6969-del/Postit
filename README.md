# PostitZA

PostitZA is a South-African fork of [Postiz](https://github.com/gitroomhq/postiz-app),
licensed under AGPL-3.0. It schedules posts to **Instagram, TikTok, Facebook,
YouTube, LinkedIn, Threads and Pinterest**,
uses **Yoco** for once-off ZAR payments, ships **English only**, and defaults to
**Africa/Johannesburg** time.

This is a work in progress. Production items still outstanding are listed in
[`CHECKLIST.md`](../postiz-fork/CHECKLIST.md)
and include the public source repository, registered legal entity, Yoco
merchant account, HTTPS domain, token encryption and end-to-end platform QA.

## Local development

Node 22.23.4 and pnpm 10.6.1 are pinned in `package.json`.

```bash
cp .env.example .env
# Generate a token-encryption key and paste it into .env as ENCRYPTION_KEY:
openssl rand -base64 32
# Fill DATABASE_URL, REDIS_URL, JWT_SECRET, storage settings
docker compose -f docker-compose.dev.yaml up -d
pnpm install               # runs prisma generate on postinstall
pnpm run prisma-db-push
pnpm run dev
```

The frontend runs on `http://localhost:4200`.

## Notable changes from upstream

- Package scope `@gitroom/*` renamed to `@postitza/*`.
- English-only locale set; language switcher removed.
- Platform catalogue gated to seven platforms (ten provider identifiers).
- Yoco Checkout provider, ZAR catalogue (`pricing.za.ts`) and hourly
  subscription-expiry sweeper.
- Stripe removed from the payment path.
- Temporal visibility store moved from Elasticsearch to Postgres.
- Upstream marketing, testimonials and fake social proof removed.
- Terms and Privacy pages added under `/terms` and `/privacy`.

## AGPL compliance

`LICENSE` is unchanged. See [`NOTICE`](./NOTICE) for upstream attribution and
the fork date. The app carries a permanent **Source** link in its top bar that
points at the public fork repository; update `NEXT_PUBLIC_SOURCE_URL` once the
repository exists.

## Honest status

All three workspaces type-check cleanly (`tsc --noEmit`). The app has not been
run end-to-end: this environment has no Docker daemon, so Postgres, Redis and
Temporal were never started. Do not take payments until Yoco webhook
verification against the live sandbox, cron scheduling, token-key rotation and
real-account publishing tests are complete.
