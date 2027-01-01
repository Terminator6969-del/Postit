# Postit next plan — 1 January 2027

> Implementation status and build order are in
> [POSTIT-BUILD-PLAN.md](POSTIT-BUILD-PLAN.md). In particular, the shareable
> client approval link is already built; the open work is the handoff around
> it, not the link itself.

## The bet

Postit is one workspace for the weekly content loop: **find what works → make it
yours → create → plan → approve → publish → learn what worked.**

The advantage is not having every feature. It is removing the handoffs between
everything a creator or small agency already does. Every stage must produce
something the next stage can use without copy-paste or re-entry.

The thread about Postiz confirms that the broader “more than a scheduler for
creators” story is interesting. The agency owner’s enquiry gives us a named
buyer to test that story against. Neither is proof of a category yet. They earn
a short, focused validation sprint — not a six-month all-in-one build.

Current production baseline: test-scale usage, no Standard or Pro customers.
The plan below is about changing that before adding surface area.

## The product to prove: The Weekly Content Hour

A creator or one-person agency should be able to sit down once a week and run
one client through this without leaving Postit:

1. **Find** five ideas worth making from outlier posts by creators they track,
   including why each one worked.
2. **Make it yours** — turn a saved idea into a hook, script, caption, CTA and
   hashtags in the client’s voice.
3. **Create** — attach media, make a quick image/cover, use an effect if useful,
   and see each channel’s preview.
4. **Plan** — drop the week into a calendar, see gaps and conflicts, and
   schedule each channel.
5. **Approve** — send one client link with comments, change requests and an
   approved state.
6. **Publish and learn** — see what went out, whether anything failed, and
   which post performed. Turn the winner into next week’s idea.

**Done means:** a new creator reaches a scheduled post in under ten minutes
unaided; an agency can prepare, approve and schedule one client week in one
sitting; and the result comes back to the same place.

## Do not build yet

- A full timeline or motion editor. Quick effects is the boundary.
- Ads management, a social inbox, CRM, auto-DMs or ad buying.
- Broad niche discovery or always-on social listening.
- Native mobile app, enterprise permission matrices, white-label portals.
- Anything added only because a competitor has it.
- Any feature the agency owner did not need for one complete weekly cycle.

## Order of work

### This week — validate, do not add features

1. Reply to the agency owner with a short request for 20 minutes:
   _“I’m building Postit around one complete weekly content loop — finding
   ideas, making them yours, approvals, scheduling and results. I’d like to
   walk through how you run one client week today, then run it in Postit with
   you. No feature list; just tell me where the work currently gets stuck.”_
2. Ask exactly: What tools are used today? Who writes, designs and approves?
   How long does a client week take? What are the three most annoying steps?
   What would they pay to remove? Would they pay for a four-week pilot?
3. Offer a **one-client, four-week founding-agency pilot** at a real price
   (the existing Pro plan is fine). Get a yes or no; don’t collect enthusiasm
   for free. If they will only do it free, call it a design partner and still
   ask for usage data and two feedback sessions.
4. Watch three creators/owner-operators try the current product without
   teaching them. Write down every point where they stop, backtrack or leave
   the app.
5. Do not change the roadmap from this until the week’s conversations are done.

### Week 1 — run the loop manually if needed

- Run one real client week through Postit with the agency owner. If a stage is
  missing, do it manually; do not wait for a feature.
- Time every step and count every tool switch and copy-paste.
- Get one concrete before/after: tools used, time spent, number of handoffs.
- Record the first five blockers, ordered by how often they occurred.

### Week 2 — fix only the blockers

The expected fixes, in priority order — confirm them on the call first. The
client approval link already exists; it still needs media previews, an internal
queue and a publish gate (see the build plan):

1. **Idea → draft → scheduled post** must be one continuous path. A saved idea
   or script should be able to become the actual post, not a note beside it.
2. **A complete client approval loop** — keep the existing no-login link and
   add media previews, an internal “changes requested” queue and a publish gate.
3. **An agency overview** showing every client’s week: waiting on me, waiting
   on client, approved, scheduled, needs attention.
4. **A result you can act on**: top content per channel, plus “use this as
   next week’s idea” — not another dashboard nobody opens.
5. **Publish failures that are obvious**: visible status, plain-language
   reason and retry.

Before increasing traffic, also remove the landing-page claims that are not
true yet (fake testimonials, the seven-vs-five channel mismatch, X/Bluesky and
inbox claims). The 14-day Starter trial currently has one channel and no
research access. If the promise is the full creator loop, the trial must let
someone feel that loop with a small research allowance and enough channels to
show the value. Otherwise, don’t use research or “all your channels” in
acquisition.

### Week 3 — repeat without handholding

- Agency owner runs the second weekly cycle alone; observe again.
- Invite three creators into the same workflow through a single onboarding page.
- Ship only changes that make the same loop shorter.

### Week 4 — ask for money, then decide

- Convert the pilot to a paid plan. Ask for a testimonial and referral if it
  saved measurable time.
- Review the numbers against the gates below.
- If the agency will not pay or has not run two weekly cycles, do not build an
  agency suite. Ask what stopped it and fix that.
- Only after at least three paying workspaces and two repeat weekly cycles:
  start a small paid-ads test (the creator-consistency, 7pm/automation and
  rand-priced concepts) with the landing-page claims fixed first.

## Scoreboard

**North-star:** completed weekly content loops — an idea saved, a post
scheduled from it, published, and the result opened within seven days.

Track from day one:

- visitor → signup → channel connected → first idea saved → first draft → first
  scheduled post → first published post;
- time to first scheduled post;
- second-week return by workspace;
- agency pilots signed and converted to paid;
- for one client week: minutes spent, tools used, handoffs, revision rounds.

Targets for the first 90 days:

- **Day 30:** one agency pilot through two weekly cycles; three creators reach a
  scheduled post unaided; three paying workspaces.
- **Day 60:** eight paying workspaces, including at least two agencies; two
  published case studies; at least half the paying workspaces still active
  weekly.
- **Day 90:** twenty paying workspaces, at least three agencies, one referral,
  and one repeatable onboarding path that does not need founder help.

These are targets, not forecasts. If the paid and repeat numbers are not
working after twenty honest conversations, stop adding features and change the
offer or the workflow.

## What to measure after each week

1. Did the user complete the loop without help?
2. How long did it take compared with their current stack?
3. What did they pay for, and what did they ignore?
4. Did they come back the next week without being reminded?
5. Which single blocker, if removed, would make them do it again?

Build that one.
