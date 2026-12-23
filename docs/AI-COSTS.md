# AI usage cost measurement

`AiUsageEvent` is an append-only record of one provider response. It is
separate from the customer `Credits` ledger and stores no prompt or response
content.

## What is captured

The `aiChat`, `aiParse`, `aiImage` and `aiImageWithReferences` wrappers record:

- organizationId, action, jobId and role from the current credit charge
  (`chargeAction` / image `useCredit`)
- model, kind (`text` / `image`), input/output/total tokens, cached and
  reasoning tokens, image counts
- `costUsd` and `costSource`
- raw numeric provider usage for audit

Vercel AI Gateway text responses expose the billed cost in `usage.cost`.
Gateway image responses expose it in `providerMetadata.gateway.cost`.
If a provider does not return cost, the row is stored with
`costSource=unavailable` and `costUsd=NULL`; we never invent a price.
Separate-posts, auto-post image generation and clip picking get a scoped
usage context even where their charge happens elsewhere. Agent-runtime calls
(CopilotKit/Mastra) and Deepgram transcription are not covered by this first
pass.

## Reading it

Super-admin only, defaulting to the last 7 days:

```
GET /api/admin/ai-usage?from=2026-12-22&to=2026-12-22
```

The response groups calls by action and includes calls, distinct jobs, token
counts, image counts, `costUsd`, `avgCostPerJobUsd`, `unpricedCalls` and the
current `creditsPerJob` from `CREDIT_PRICES`.

The table is added by `prisma db push` on deploy. It does not alter existing
credit, subscription or posting rows.


## Measured decision — 22 December 2026

Representative real calls in the KRP test workspace (Vercel AI Gateway cost,
converted at USD/ZAR 17.7267; provider cost only, before payment fees,
hosting and support):

| Action | Credits charged | Measured cost | Approx. ZAR |
|---|---:|---:|---:|
| ai_text (First Month plan) | 1 | $0.000837 | R0.015 |
| hook_generate (20 hooks) | 2 | $0.001168 | R0.021 |
| research_script | 2 | $0.000470 | R0.008 |
| research_run | 6 | $0.002175 | R0.039 |
| ai_image (1024x1024) | 3 | $0.010000 | R0.177 |

Decision: keep R199 / R399 / R799 and the 350 / 600 / 1,200 credit pools
unchanged. Keep the current credit prices for these measured actions; they
are comfortably covered. Do not increase pools, add top-ups, add USD pricing
or introduce automatic competitor refreshes without new measurements.

`research` is a Pro/Ultimate entitlement. Creating a research run, importing
a research video, generating hooks and generating a script are gated; read
access and own-account Instagram sync stay available on Standard. Existing
research run caps remain: 5 queries, 20 results each, 18 detail loads, 12
analysed videos and one retry. A failed run/script is refunded.


`instagram_refresh` is a 5-credit access/quota charge per manual Refresh from Instagram. It is not an AI model call; the underlying Graph Business Discovery requests have no direct per-call bill. Viewing and sorting consume no credits.
