# PostitZA

PostitZA is a South-African fork of [Postiz](https://github.com/gitroomhq/postiz-app),
licensed under AGPL-3.0. It schedules posts to **Instagram, TikTok, Facebook,
YouTube and Pinterest**,
uses **Yoco** for once-off ZAR payments, ships **English only**, and defaults to
**Africa/Johannesburg** time.

This is a work in progress. Production items still outstanding are listed in
[`docs/CHECKLIST.md`](docs/CHECKLIST.md) — the short version is: approved social
developer apps, a legal entity and Yoco merchant account, an HTTPS domain,
production infrastructure, and end-to-end platform QA. See
[`docs/PLAN.md`](docs/PLAN.md) for the build rationale and
[`docs/YOCO.md`](docs/YOCO.md) for payment design caveats.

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
- **Outlier Lab** research: enter a website or niche, scan live YouTube Shorts,
  score measured outliers per channel and turn proven formats into hooks and
  scripts (see [`docs/RESEARCH.md`](docs/RESEARCH.md)).
- **Ideas → Videos and Library**: filter, sort, save, and export research
  evidence, with saved filters and Add video URL (see
  [`docs/RESEARCH.md`](docs/RESEARCH.md)).

## AGPL compliance

`LICENSE` is unchanged. See [`NOTICE`](./NOTICE) for upstream attribution and
the fork date. `NEXT_PUBLIC_SOURCE_URL` points at
`https://github.com/Terminator6969-del/Postit`. **That repository is currently
private — it must be made public before deploying, otherwise the in-app Source
link cannot satisfy AGPL §13.**

## Honest status

All three workspaces type-check cleanly (`tsc --noEmit`). The frontend and
backend run locally against a local Postgres, and the demo dashboard can be
opened without OAuth credentials. Nothing has been proven end-to-end with real
social accounts: all seven platforms' OAuth credentials are unset, Temporal is
not running locally, and no post has been published to a live account.

Production builds refuse to start if `DEV_AUTH_BYPASS` or
`NEXT_PUBLIC_DEV_AUTH_BYPASS` is set. Do not take payments until a Yoco merchant
account exists, webhook verification is tested against the sandbox, the
subscription-expiry sweeper is running on cron, and real-account publishing has
been verified for each platform. The source repository must be public for
AGPL §13 compliance — see `docs/CHECKLIST.md`.
