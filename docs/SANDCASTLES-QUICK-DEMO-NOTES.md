# Sandcastles “Quick Demo” — notes for Postit

Source: https://vimeo.com/1184897979?fl=pl&fe=sh
Video: “Sandcastles | Quick Demo” — 4:54, 1080p. Reviewed using the full Vimeo auto-caption transcript plus frames from the demo UI.
Reviewed: 23 December 2026.

## The one-line positioning

Sandcastles is not selling another scheduler. It presents itself as a **content system**:
find what is working in your niche → understand why it works → remix it into a hook and script → repeat, with the system getting more personalised as you save more.

The closing promise is “end to end from research to script in less than 60 seconds.” That speed
claim is their marketing; we should only make a similar claim after measuring our own flow.

## The loop Sandcastles demonstrates

### 1. Build a watchlist of competitors — 0:36–1:17

- Describe the content you make and Sandcastles suggests the best channels to study.
- Filter suggestions by follower/account size and platform.
- They claim tens of thousands of creators are already indexed.
- Or paste channel URLs to import them instantly.
- A dedicated **Your Watchlist** panel shows creator avatar, handle and follower count, with Save / Remove all.
- Channels screen tabs: **Suggested / Describe / Search / Add URL**.

**Postit today:** we have 35 manually selected tracked creators, a channel manager by handle and
three region buckets (South Africa / Africa / Worldwide), plus follower-agnostic channel cards.
We do **not** have “describe your niche → suggest creators”, follower counts, account-size filters
or platform filters.

### 2. One video feed across all chosen channels — 1:17–1:57

- All videos from the watchlist in one feed.
- Sort by views, engagement or outlier score.
- Filter by channel, keywords, outlier range, views range, engagement range, recency
  (e.g. last 6 months), platform, and analyzed/unanalyzed status.
- Save a filter, export, add a video URL, customize channels.
- You can view all channels as one cohort or dive into a single creator.
- Example given: “social-media-marketing videos from my list, last 14 days, at least 2× outlier
  score, sorted best to worst.”

**Postit today:** we already have the closest part of this — tracked-creator Instagram feed,
per-creator median and outlier multiple, regional filtering, views/likes/comments/engagement,
channel/keyword/numeric/recency filters, sorting, pagination, Add video URL, and Refresh.
**Missing:** analyzed/unanalyzed status; saved filter is present; “customize channels” is not as
prominent as the demo’s top-bar control; follower counts are not stored.

### 3. One-click deep video analysis — 2:10–2:45

Hover a video → **Analyze**. The detail view then shows:

- Transcript (with word count; apparently timestamped and copyable)
- Summary
- **Idea Analysis**: topic, idea seed, unique angle, etc.
- **Hook**: spoken hook, text hook, hook formula
- **Storytelling Format**
- **Visual Layout**

The page is a 360° breakdown of a winning video, with the thumbnail/player, creator, age and
performance chips (e.g. 16.2×, 1.6M views, 9% engagement) alongside it.

Actions on the video:

- Create script
- Shortlist idea
- Add to project
- Save hook template (“hook vault”)
- Export for LLM
- Open in new tab
- Remove from vault

**Postit today:** the new Instagram feed is stats-only. `ResearchVideo` already has fields such as
`whyItWorks`, `angle`, `hook`, `formatName` and `scriptBeats`, but the Instagram sync currently
leaves them null/empty. We have no transcript, structured idea analysis, hook formula, story
framework triage or visual-layout breakdown. We do have a Hook Studio (20 hooks for 2 credits)
and a Create workspace with hook / beats / CTA / caption, plus Projects.

**Hard dependency:** Instagram Business Discovery does not return a Reel transcript. We must
choose and cost a transcript path before promising the full “360° analysis”:
transcribe audio from a usable media source, accept pasted transcripts for now, or limit v1 to
caption + stats + comments. Do not fake transcripts.

### 4. Turn the winning idea into a script — 3:11–4:05

- Click an idea → receive alternate angles for the remix.
- Jump into a scripting flow with stages **Topic → Research → Hook → Script**.
- User retains control: add extra context/customisation; use their research or your own.
- Hook section offers automatically generated hooks based on **top-performing hook formats in
  the niche**. Save winning hooks and use the hook vault for more options.
- Generated script is editable; actions include “Rewrite from scratch” and “Edit script”.
- There is a follow-up box: “What changes would you like to make?” (iterative chat editing).

**Postit today:** we have the output pieces (hooks, script drafts), but not as one connected flow.
There is no guided Topic → Research → Hook → Script experience starting from an analyzed video.
The hook studio should read from the newly analyzed competitor videos, not sit as a separate tool.
A refinement chat is also missing for scripts.

### 5. Ideas leaderboard + automatic research — 2:45–3:11

- The **Ideas** tab is a leaderboard of best-performing analyzed videos to remix.
- Optional automation: “drop winning ideas in there for you automatically” — the demo shows
  a rule such as **Min outlier score 1**, **Min engagement rate 2%**, **Active**.
- Example automation name: “Top Daily Performers”.
- This is positioned as putting research on autopilot. It creates ideas; the demo does not show
  it auto-posting.

**Postit today:** we have Ideas / Discover as the raw feed, but no separate leaderboard of
analyzed, shortlisted or remix-ready ideas, no scoring rule builder, and no scheduled
“top performers” collection job. We have the pieces to build this on top of tracked channels,
outlier/engagement data and refresh credits.

## Suggested roadmap for Postit

### P0 — make the feed actually useful, not just sortable

1. **Analyze this Reel** action with a saved detail page. Start with whatever transcript is
   achievable; until then make the missing transcript state explicit.
2. Produce structured analysis into reusable fields: summary, topic, idea seed, unique angle,
   spoken hook, text hook, hook formula, storytelling format, visual layout, why it works.
3. Turn existing actions into real one-click flows: save hook to Hook Studio, add to Project,
   shortlist, Create script. Show **Analyzed / Unanalyzed** on cards and add the filter.
4. Surface the best outliers as the starting “Ideas” leaderboard; keep the current raw feed as
   the research browser behind it.

### P1 — connect research → hooks → script

5. “Create script from this idea”: prefill topic, source evidence and summary, let the user add
   their own context, then choose a hook and produce an editable script.
6. Feed analyzed hook formats into hook generation; group by format and keep the source link.
7. Add an iterative “what should I change?” refinement box for scripts.

### P2 — automation and discovery

8. Saved automations: min outlier, min engagement, recency, region -> periodically add matching
   videos to Ideas. Treat this as an internal scheduled research job. Be explicit about refresh
   cadence and credit cost; never call it auto-posting.
9. “Describe your niche” channel discovery with creator-size / platform filters; add follower
   counts to tracked creators. This needs an account index we do not have yet.
10. Use saved hooks/analyses to personalise future prompts (the “the more you use it, the
    better it gets” flywheel). Start by saving which hooks/angles users choose.

## What not to copy blindly

- Do not copy “best content system”, “easy mode” or unsupported speed superlatives.
- Do not bring back auto-like/comment/repost claims, especially for YouTube.
- Do not turn research automation into auto-posting. It should only propose ideas; publishing
  stays explicit and per post.
- “Export for LLM” is not a priority for our customer. Copy/download is enough.
- Niche-suggestion quality depends on an index and discovery rights we do not currently have;
  it is a research/data problem, not just a UI task.

## Bottom line

Sandcastles’ wedge is the **analysis layer**: competitors → outlier → structured breakdown →
hook → script. Postit already has the calendar/publishing half and a credible outlier feed.
The highest-leverage next build is a real one-click analysis and a connected “remix this idea”
script flow, then automation that feeds the Ideas leaderboard.
