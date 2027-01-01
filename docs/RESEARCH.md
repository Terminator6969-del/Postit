# Outlier Lab (Research)

Postit's Research page answers: *“Which short-form formats are already working
for this business or niche, and what should we make next?”*

It is a research-and-scripting workflow, not a video editor.

**Current product:** Discover and Library only show Instagram Reels from
creators the workspace tracks. The former YouTube Shorts Outlier Lab is
retired from the product: `/research` redirects to `/videos`, URL imports
reject anything that is not an Instagram Reel, and the Home dashboard's Saved
ideas card reads the Instagram feed. The older YouTube pipeline code and
endpoints remain for historical data but are not a user-facing surface.

## Current Ideas feed

- **Discover** (`/videos`) shows Instagram Reels from tracked creators, ranked
  against each creator's own median. It has region, outlier score, views,
  engagement, posting-age and keyword filters, sorting, saved filters and CSV
  export.
- **Library** (`/library`) holds the Instagram Reels saved from Discover.
- The Ideas rail has two destinations: **Discover** and **Library**. Create and
  Projects are not in the navigation.
- The old creator-avatar **Channels** filter and the **Analyzed / Unanalyzed**
  filter buttons are intentionally gone. Each Reel card still shows whether it
  has been analyzed, and Discover still surfaces the top analyzed Reels.
- `POST /research/instagram/sync` fetches up to 30 recent Reels per tracked
  creator and costs 5 credits, refunded when nothing is synced. Discover and
  Library read `GET /research/instagram/videos`.
- `POST /research/videos/import` accepts Instagram Reel URLs only; any other
  URL is rejected with a 400.

## Retired YouTube Outlier Lab (historical)

The pipeline below is kept in the codebase for existing data and tests, but it
is no longer linked from Ideas and its page redirects to Discover.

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

## Retired pipeline scope (YouTube)

- Source: **YouTube Shorts only** (public search; connected-channel official
  YouTube Data API stats when available; public watch pages as fallback; RSS for
  channel baselines). No YouTube API key is needed: the Data API uses the
  existing connected-channel OAuth token and refresh flow.
- `engagementRate = (likes + comments) / views * 100` when comment counts are
  available from the Data API. The fallback is `likes / views * 100`. The UI
  labels the value engagement and the method note explains which basis was used.
- This retired pipeline is YouTube-only. The current Ideas feed is
  Instagram-only, as described above.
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
- `GET /research/videos` — the legacy video-library listing, now scoped to
  Instagram rows only, with query filters (`q`, `minOutlier`, `maxOutlier`,
  `minViews`, `maxViews`, `minEngagement`, `maxEngagement`, `months`, `vault`,
  `sort`, `limit`).
- `POST /research/videos/import` — body `{ "url": "<Instagram Reel URL>" }`;
  any other URL is rejected.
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

`/videos` is Discover: Instagram Reels from tracked creators, with region,
outlier multiple, views, engagement, posting-age and keyword filters, sort,
saved filters, CSV export and Add Instagram Reel URL. There is no Channels
filter and no Analyzed/Unanalyzed filter. Selecting a star stores the Reel in
**Library** (`/library`). The main sidebar has one **Ideas** entry; its inner
rail has only **Discover** and **Library**.

Ideas discovery is Instagram-only. The former YouTube Shorts connector is
retired and `/research` redirects to `/videos`. The backend endpoints for
research runs remain for historical data and are not linked from the product.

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
- **Platform coverage:** the Ideas feed is Instagram-only (tracked creators via
  Business Discovery). TikTok has no data connector. The older YouTube
  Outlier Lab remains only as historical backend data.

## Retired pipeline limitations (YouTube)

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
context rail has two destinations:

- **Discover** (`/videos`) — Instagram Reels from tracked creators, with the
  region, metric, age and keyword filters.
- **Library** (`/library`) — saved Instagram Reels, with Hooks & templates
  linked from the Library page (`/hooks`).

Create and Projects are not in the navigation. `/channels` remains routable as
the creator-tracking tool. `/research` now redirects to `/videos`.

## Instagram competitor feed

Discover and Library load Instagram Reels from **tracked competitor creators**,
not from the connected account. `GET /research/instagram/videos` returns only
videos whose creatorId is in `TrackedChannel` for platform `instagram`.
`POST /research/instagram/sync` is gated to Pro/Ultimate and uses the connected
account token to call Graph API v25 Business Discovery for each tracked handle.

- recent media is limited to 30 Reels per creator and fetched in batches of 4
- included media must have `view_count`; likes and comments come from the same
  media response
- engagement = (likes + comments) / views
- outlier multiple = reel views / median views across that creator's fetched Reels
- a reel is marked outlier at >=2x that creator's median and >=1,000 views
- sync upserts `ResearchVideo`, preserving the Library/Vault flag

Tracked usernames are stored in `TrackedChannel` with the handle as externalId.
`/channels` can track a new Instagram creator by handle and immediately sync; an
untracked channel disappears from the Instagram feed. Own-account Instagram rows
remain in the database but are excluded by the tracked-creator filter.

Meta hashtag search is not available (Instagram Public Content Access requires
Meta review), so this is not global Instagram search. It discovers from the
handles a workspace tracks. There is no scheduled background refresh yet; the
Refresh from Instagram button runs the sync. Each refresh costs **5 credits** (`instagram_refresh`), charged once for all tracked creators; viewing and sorting are free. The charge is refunded if the sync fails or returns no Reels.

## Plan gating and run caps

The `research` plan entitlement is Pro/Ultimate only. Standard keeps
scheduling, AI drafting, images, analytics and its existing data. Creating a
research run, importing an Instagram Reel, generating hooks, generating a
script and syncing tracked Instagram creators are gated. Reading existing
research stays available so a downgrade does not hide saved work.

Current research run caps: five search queries, 20 results per query, 18
video detail loads, 12 videos sent to the analyst and one retry for a failed
detail fetch. Instagram discovery fetches at most 30 recent Reels per tracked
creator per sync. A failed run or script is refunded. Measured AI costs are
recorded in `AiUsageEvent` before any tariff change is considered.


## Region selection

TrackedChannel stores a region bucket: `south_africa`, `africa` (other African
countries) or `worldwide` (outside Africa). The Discover filter defaults to
**Worldwide** and offers **Select Region: South Africa, Africa, Worldwide**.
South Africa shows only the SA bucket; Africa shows SA + other African
creators; Worldwide shows every tracked creator. Switching region refetches
the feed, and Library (saved reels) is not region-limited.
The Channels manager accepts a region when tracking a new Instagram handle.

The Discover header no longer shows a Manage creators link; `/channels` remains
routable directly.


Discover shows at most **16 Reels per page in a four-column grid** (4 rows x 4
cards). Previous/Next controls and a `Showing x-y of z` count sit below the
grid. Changing a filter, sort or region resets to page 1. The filtered result
set is loaded up to 2,000 Reels so pagination and CSV export cover the full
current view.


### Add video URL (Instagram)

The top-right Add video URL control works on Instagram Discover. Paste a public
instagram.com/reel/ (also reels, p or tv) link and optionally the creator's
@handle. With a handle, the service reads that creator's latest 100 public
Reels through Graph Business Discovery, matches the link's shortcode in the
permalink, and uses real views, likes, comments and timestamp. It compares
against the same latest-30 median used by sync and tracks an unknown creator
in the Worldwide bucket. Without a handle it attempts the public embed page,
but Instagram may rate-limit or block that with a login page; in that case the
API returns a clear message asking for the creator handle. Instagram oEmbed
requires Meta review and is not used. Duplicate URLs/shortcodes are rejected,
and sync canonicalizes permalinks so a later refresh updates the same row.


### Reel analysis and idea scripts

A Reel card links to `/videos/[id]` for a saved analysis. "Analyze Reel" costs
2 credits (`video_analyze`) and fills ResearchVideo.analysis via structured AI:
summary, topic, idea seed, unique angle, why it worked, hook fields,
storytelling format, story beats and alternate angles. Existing hook/angle/
format fields are populated for compatibility with Hook Studio. Instagram does
not supply Reel audio or frames: the UI lets the user paste an optional
transcript. Without one, analysis is explicitly marked `caption_and_metrics`;
spokenHook is null and visualLayout is empty. Do not claim to have viewed or
transcribed the video. Credits refund on failed analysis.

The detail page has Idea Analysis / Hook / Storytelling Format / Visual Layout
/ Transcript / Script tabs, shortlist-to-Library and a script builder. Creating
a script from an analyzed Reel costs 2 credits (`research_script`) and saves the
same structured script shape on ResearchVideo.script. Scripts appear in Create
under "Scripts from analyzed Reels". Analyzed hook formulas also contribute
templates to Hook Studio. Discover no longer has an analyzed/unanalyzed filter;
it still shows a top-four analyzed Ideas leaderboard, and each card marks
whether that Reel has been analyzed. Saved filters are visible in the
Instagram-only Discover view.
