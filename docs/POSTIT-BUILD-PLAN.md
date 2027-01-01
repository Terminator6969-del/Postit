# Postit build plan — connect the parts into one weekly loop

**Date:** 1 January 2027  
**Checked against:** `main` at `5fe7b9d`

## The job

A creator or agency operator should get from “what should we post?” to “it is
published — here is what worked” in one sitting, without moving a script through
ChatGPT, Notes and the composer by hand.

Most of the parts already exist. They do not yet hand off to one another.

## Already built — do not rebuild

| Area                 | What exists in the product                                                                                                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scheduling           | Composer, visual calendar, scheduled publishing, draft/queue states, repeat posts, Autopost, bulk upload.                                                                                                      |
| Media                | Upload library, image generation, media settings, **Quick effects** (Punch in and Headline).                                                                                                                   |
| Analytics            | Per-channel and per-post metrics, Top 5 content for Instagram and YouTube, a weekly report with “best times to post”.                                                                                          |
| Research             | Outlier Lab scans, tracked YouTube Shorts and Instagram creator feeds, outlier scoring, filters, saved Library, CSV export, and research projects grouped by run.                                              |
| Analysis and writing | Reel analysis tabs (idea, hook, storytelling, format, transcript, script), optional transcript input, a saved script with hook/beats/CTA/caption/hashtags, and Hook Studio.                                    |
| Accounts             | Multiple organisation workspaces, a workspace selector, team seats and roles, Brand Kit.                                                                                                                       |
| Client review        | A **shareable 30-day approval link**, no client login needed. It lists upcoming drafts and scheduled posts for that workspace and lets a reviewer approve, request changes with a note, or reset the decision. |
| Billing              | 14-day Starter trial, local pricing, web checkout. Pro/Ultimate include research and client approvals; Standard includes scheduling, AI drafting, images and analytics.                                        |

### What the code audit corrected

- Approval is **already built**. The missing pieces are around it, not the link
  itself: clients see post text only (no media), there is no internal approval
  queue, and publishing does not require an approval.
- Research does **not** yet end in a post. The Create workspace offers only
  **Copy script** and **Download .txt**. It has no “turn this into a post”
  action.
- The Starter trial has one channel, 50 credits and no research or approvals.
  A new user therefore cannot feel the full loop without upgrading.
- Research is still manual in places: Instagram sync is a button (5 credits), it
  only looks at creators a workspace tracks, and there is no automatic Reel
  transcription. There is no TikTok data connector. These are not first-release
  blockers.

## Build in this order

### 1. Connect research to publishing

**User story:** From a saved Reel analysis or script, click **Create post** and
land in the normal composer with the caption, hashtags and a link back to the
source already loaded.

- Add the action to both script lists in Create and to an analysed Reel.
- Prefill the composer from the generated `caption` and hashtags; keep the full
  script available at the side as the brief, not as a wall of caption text.
- Let the user pick channels, attach media, save a draft or schedule. Do not
  create a second composer.
- Store the origin on the post (optional script/video reference) so the agency
  can see where the idea came from. It must not break existing post records.
- No AI call and no extra credit charge for this handoff.

**Done when:** a new user can go from an analysed Reel to a scheduled multi-
channel post in two actions, without copying anything. A post made this way
still appears in the research project that produced it.

**Size:** 1–2 focused days.

### 2. Close the client-approval loop

**User story:** A client opens one link, sees the actual post including its
image/video, approves it or asks for a specific change. The team sees that
request back in Postit and can fix and resubmit it.

- Add media previews to the review board. It currently returns content text
  and channel metadata only.
- Add an internal **Approvals** view: upcoming posts grouped by Awaiting
  review / Changes requested / Approved / Scheduled, with the client note,
  channel, date and an Edit link.
- Opening a change request should put the post back in front of the assigned
  person, and “resubmit for approval” should clear the old decision.
- Add a per-workspace **Require approval before publishing** setting. When it
  is on, an unapproved scheduled post is held at publish time with a visible
  reason and a reminder to the team. This needs a new workflow version or a
  pre-publish check — never edit a live Temporal workflow or its activity
  parameters.
- Keep the link workspace-scoped and bearer-held; show clearly which client
  workspace it opens. Do not add client logins yet.

**Done when:** the review link shows what the audience will actually see, a
change request is visible inside Postit, and an unapproved post cannot go out
when the workspace requires approval.

**Size:** 3–4 focused days.

### 3. Give the agency owner one home

**User story:** One login, one screen showing this week across every client.

- Add an **Agency home** over the existing workspaces: each client’s name, a
  compact count for awaiting approval, changes requested, scheduled this week
  and needs attention; clicking a client opens that workspace.
- Keep the existing workspace selector. Add “recent clients” or direct links
  instead of building a second account system.
- Keep this read-only and operational. It is a status board, not a reporting
  suite.

**Done when:** an agency owner can look once, know what is stuck with whom,
and get to the affected post in two clicks.

**Size:** 2–3 focused days.

### 4. Turn results into next week’s input

**User story:** A post goes out; its result leads directly to a follow-up idea
rather than a dashboard someone opens months later.

- On the existing Top 5 content and weekly report, add a **Use as next idea**
  action from a winning post.
- Carry the analysis and generated script into a new draft in the same loop as
  step 1. Do not generate a second disconnected idea.
- Make the weekly report shareable to a client through a read-only link (the
  existing report is in-app only). Keep the existing numbers; this is a share
  action, not new analytics.
- Show on the post/idea record where it came from and what it got.

**Done when:** a winning post can produce a scheduled follow-up without
re-entering content, and a client can receive a useful report without a call.

**Size:** 2–3 focused days.

### 5. Make the trial show the loop, then package it honestly

**User story:** A new user can complete one real content loop before giving a
card.

- Give the Starter trial a defined taste of the whole loop: at least 3
  channels, one niche scan or one Reel analysis/script, and one client
  approval. Keep limits in credits. The current one-channel, research-free
  trial contradicts the “all-in-one for creators and agencies” promise.
- Choose one positioning: **the full loop is Pro** or **basic research moves
  into Standard**. Today research and client approvals are Pro-only, so the
  R199 Standard plan cannot deliver the promised loop. Do not leave that
  ambiguous in the pricing table.
- Fix the landing page proof and claims before traffic: no invented
  testimonials or stat cards, no seven-vs-five channel contradiction, no
  X/Bluesky or inbox claim that the product does not have.

**Done when:** someone who has never seen Postit can go from signup to an
approved, scheduled post for one client without help, and the plan table tells
the truth about which tier includes the whole loop.

**Size:** 1–2 focused days plus copy/QA.

## A calendar for the build

| Block      | Ship                                                 | Exit gate                                                                              |
| ---------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Days 1–2   | Research → composer handoff                          | Saved script becomes a scheduled draft with no copy-paste.                             |
| Days 3–6   | Approval media preview, internal queue, publish gate | Client sees media; change request is actionable; gated post cannot publish unapproved. |
| Days 7–9   | Agency home                                          | An agency owner can see and reach every client’s state in one place.                   |
| Days 10–12 | Result → next idea, shareable report                 | A winning post becomes next week’s scheduled draft; client report is shareable.        |
| Days 13–14 | Trial and plan correction, onboarding pass           | New user completes the loop alone; pricing matches the product.                        |

The agency owner’s workflow is the acceptance test for blocks 1–3. Watch them
use it. Do not add another module while any of these exit gates is missed.

## Instrumentation and success tests

Emit or record these events before inviting users:

`channel_connected`, `idea_saved`, `script_created`, `post_from_script`,
`draft_scheduled`, `approval_requested`, `approval_granted`,
`changes_requested`, `published`, `result_viewed`, `repeat_week`.

The first dashboard should answer only: how many people reached each step, how
long it took, who came back in week two, and where the paid users are.

## Do not build in this release

- A timeline or video editor beyond Quick effects.
- Automatic captions/transcription, always-on Instagram refresh, TikTok
  research, niche discovery at scale.
- A public API expansion, ads manager, social inbox, CRM, auto-DMs, native
  mobile app, or white-label client portal.
- New analytics charts before the existing Top 5 and weekly report feed a post.
- Anything that adds another place to copy content from one screen to another.
