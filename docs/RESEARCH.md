# Outlier Lab (Research)

Postit's Research page answers: *“Which short-form formats are already working
for this business or niche, and what should we make next?”*

It is a research-and-scripting workflow, not a video editor.

## What a run does

1. Accepts a website URL or a plain-language niche.
2. For a website, safely reads the public visible copy (no private-network
   destinations, script execution or embedded credentials).
3. Uses the AI planner to name the narrow commercial niche, audience, offer and
   five YouTube search queries.
4. Reads live public YouTube Shorts search cards, de-duplicates the results and
   enriches the strongest candidates for exact view counts, upload age, channel
   identity and description. If the workspace has connected YouTube, it uses the
   official Data API v3 (with the existing token/refresh flow) and gets likes,
   comments, duration and publish date too. Otherwise it falls back to public
   watch-page metadata and captures likes where present.
5. Reads each channel's public RSS feed and computes the median view count of
   its recent uploads, excluding the candidate.
6. Scores the candidate against that baseline and asks the AI analyst for:
   proven sub-niches, repeatable formats (hook formula, structure, why it works)
   and one insight per analysed video (why it is working, an angle for this
   business and a short script spine).
7. Persists the full brief and report in `ResearchRun`. A user can open any
   outlier and generate a shootable vertical-video script; it is stored in
   `ResearchScript`.

## Definitions (shown in the UI)

- **Outlier:** an exact video view count at least **2× the channel's median
  recent-upload view count**, and at least **1,000 views**.
- **Channel baseline:** median views across the channel's recent RSS uploads
  (currently up to 15), excluding the candidate video.
- **Proven:** observed in this research sample only. It is not a forecast or a
  guarantee.
- **Scanned:** unique public Shorts search cards found.
- **Analysed:** videos whose full stats and channel baseline were checked.

Views and baselines are measured public YouTube data captured at run time. The
executive summary, sub-niche descriptions, formats, hooks, angles and scripts
are AI interpretation of that evidence. Every outlier links to the source short.

## Current scope

- Source: **YouTube Shorts only** (public search; connected-channel official
  YouTube Data API stats when available; public watch pages as fallback; RSS for
  channel baselines). No YouTube API key is needed: the Data API uses the
  existing connected-channel OAuth token and refresh flow.
- `engagementRate = (likes + comments) / views * 100` when comment counts are
  available from the Data API. The fallback is `likes / views * 100`. The UI
  labels the value engagement and the method note explains which basis was used.
- Instagram Reels and TikTok are not sources yet. Do not imply otherwise in
  product copy or sales.
- The first release uses up to 18 detail-enriched Shorts per run, in batches of
  four with one retry, then sends the top 12 signals to the analyst.
- It does not fetch full video transcripts yet. The evidence is title,
  description, exact views, age, channel and channel baseline. Transcript
  breakdowns are a future improvement.

## API

- `GET /research` — the current organization's recent runs.
- `POST /research` — body `{ "input": "https://example.co.za" }` or
  `{ "input": "a clear niche" }`.
- `GET /research/:id` — one run with its generated scripts.
- `POST /research/:id/script` — body
  `{ "outlierId": "<videoId>", "tone": "punchy|warm|expert" }`.
- `GET /research/videos` — the Videos library with query filters
  (`q`, `platform`, `channels`, `minOutlier`, `maxOutlier`, `minViews`,
  `maxViews`, `minEngagement`, `maxEngagement`, `months`, `vault`, `sort`,
  `limit`).
- `POST /research/videos/import` — body `{ "url": "<YouTube URL>" }`.
- `POST /research/videos/:id/vault` — body `{ "inVault": true|false }`.
- `GET|POST /research/video-filters` and `DELETE /research/video-filters/:id` —
  named saved filter presets.
- `GET /research/channels` — channels aggregated from library videos, ranked by
  outlier signal, views, multiple or engagement (`q`, `platform`, `sort`).
- `POST /research/channels/track` — body
  `{ platform, externalId, name, url, tracked: true|false }`.
- `GET /research/hooks` — proven hook lines plus deduplicated formula templates
  with evidence counts, total evidence views and best multiple.
- `POST /research/hooks/generate` — optional body `{ "topic": "…" }`; returns
  20 original hooks built from the top proven formulas. Costs 2 credits and is
  refunded on failure.
- All routes are authenticated and organized by the standard auth middleware.
  Create routes require the `ai` subscription ability.

## Credits

- Deep research run: **6 AI credits**.
- Generated script: **2 AI credits**.
- A failed run or script attempt is refunded.

## Storage

- `ResearchRun`: organization, input mode, input, website, niche, report JSON and
  timestamps.
- `ResearchScript`: research run, source outlier id, title, script JSON and
  timestamp.
- `ResearchVideo`: one normalized row per organization/platform/external video,
  with stats, engagement, multiple, AI angle/hook, source run and vault flag.
  Existing `ResearchRun` reports are backfilled into this table on first load.
- `VideoSavedFilter`: organization-scoped named filter JSON.
- `TrackedChannel`: organization-scoped unique channel records.
- Models are applied by the existing production `prisma db push` during release.

## Ideas, Videos and Library

`/videos` is the searchable library built from research reports. It offers a
Feed/Library toggle, channels, outlier multiple, views, engagement, posting-age
period, platform and keyword filters, sort, CSV export and Add video URL.
Selecting a star stores the video in **Library** (`/library`); saved filter
 presets are persisted for the organization. The main sidebar has a single
 **Ideas** entry. Inside it, the inner rail holds Discover, Library, Create
 and Projects.

The library currently has one connector: YouTube Shorts. Instagram Reels and
TikTok are not discovery sources yet; only the allowed provider APIs for a
connected channel can be added to the evidence in a future iteration.

## Channels and Hooks

- **Channels** (`/channels`) groups library videos by creator and computes
  video count, outlier count, total views, best multiple and average engagement.
  It also keeps the channel's strongest proof video with its hook. Users can
  track/untrack a channel; the tracked feed is persisted in `TrackedChannel`.
- **Hooks** (`/hooks`) turns the AI hook lines attached to outliers into a
  proof list, and de-duplicates `hookFormula`, evidence count, total evidence
  views and best multiple from research reports into hook templates.
- The hook generator uses the brief from the latest research report, its top
  formula templates and a sample of existing winning hooks. It returns exactly
  20 original, varied hooks with style, source formula and why-it-works. It
  never copies source wording; the prompt forbids invented claims and metrics.
- **Platform coverage:** channel discovery/tracking is populated only from
  YouTube Shorts evidence today. The tracking table and endpoint accept
  `youtube`, `tiktok` and `instagram` keys for future connectors, but there is
  no Instagram/TikTok channel harvesting UI or API data yet. Do not market this
  as cross-platform tracking until those connectors are built.

## Deliberate limitations

- YouTube may occasionally rate-limit public page reads; detail fetching prefers
  official OAuth Data API stats when the workspace has YouTube connected and
  otherwise batches and retries public page reads. A run with fewer than one
  usable Short returns a clear error and refunds its credits.
- A channel with no usable RSS history gets a null baseline and cannot be
  labelled an outlier.
- A channel median below 100 views is shown as a **weak baseline** badge, even
  when the multiple is large. The AI analyst is instructed to call out that
  weakness; readers should treat it as a breakout signal, not mature proof.
- Old evergreen outliers remain in the evidence and show their age. The ranking
  weights freshness when choosing which candidates to inspect, but does not
  hide old proof.
- The report is a directional research snapshot, not an audience-size estimate
  and not a guarantee of views.

## Ideas workspace navigation

The main sidebar has one **Ideas** entry (pointing at Discover). Inside it, the
context rail has four destinations:

- **Discover** (`/videos`) — the outlier video feed, filters, channel avatar
  filter and a **Scan a niche** action leading to Outlier Lab (`/research`).
  A **Manage channels** link opens `/channels`.
- **Library** (`/library`) — saved reels. The saved hooks and templates page is
  linked from Library (`/hooks`) rather than taking another sidebar slot.
- **Create** (`/create`) — saved scripts from research runs, quick starts from
  Outlier Lab, hook studio and proof reels. Scripts can be copied or downloaded.
- **Projects** (`/projects`) — each research run is presented as a project,
  with outlier, format and script counts. Opening a project deep-links to
  `/research?run=<id>` and selects that run.

Old (non-nav) tools remain routable for deep links/history: `/research` and
`/channels` are in the Discover family, `/hooks` is in the Library family.

## Instagram-only Discover feed

Discover and Library now load Instagram Reels from the connected
`instagram-standalone` account instead of mixing in ResearchVideo's YouTube
rows. `GET /research/instagram/videos` filters the shared library table to
`platform=instagram`; `POST /research/instagram/sync` reads the connected
account token via IntegrationService and calls Graph API v25:

- `/media` returns the account's recent media and captions
- only `REELS` (or video media) are imported
- `/insights?metric=views,reach,saved,likes,comments,shares` provides real
  per-reel metrics; missing insights skip that reel rather than invent values
- engagement = (likes + comments) ÷ views
- outlier multiple = reel views ÷ median views across the fetched reels
- a reel is marked `isOutlier` only at ≥2× the median and ≥1,000 views

The sync upserts into ResearchVideo (preserving the Library/Vault flag) and
returns counts + account. It needs the connected Instagram token to still be
valid or refreshable. The current data source is the **connected account's
own Reels only** — it is not Instagram competitor discovery; that would need
approved Business Discovery access and a user-supplied account list.


## Plan gating and run caps

The `research` plan entitlement is Pro/Ultimate only. Standard keeps
scheduling, AI drafting, images, analytics and own-account Instagram sync.
The gated POST actions are creating a research run, importing a research
video, generating hooks and generating a script. Reading existing research
stays available so a downgrade does not hide saved work.

Current research run caps: five search queries, 20 results per query, 18
video detail loads, 12 videos sent to the analyst and one retry for a failed
detail fetch. The charge is refunded when a run or script fails. The measured
AI cost of these actions is recorded in `AiUsageEvent` before any tariff
change is considered.
