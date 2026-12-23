# YouTube API Services — OAuth verification remediation

Date: 23 December 2026

Google's Third Party Data Safety Team declined the YouTube scope request
because the homepage appeared to advertise autonomous milestone actions,
external-agent/Public API access, and the legal pages were missing required
YouTube disclosures. This release removes the ambiguity from both product and
copy.

## Product enforcement

- **Public API** (`/public/v1`) runs inside an external-connector context.
  YouTube is filtered from integration listings and post lists. Direct use of
  a YouTube integration ID is rejected for posts, scheduling, analytics,
  settings, status changes, channel connection, channel deletion and
  integration tools.
- **MCP server** and **in-app AI Agent** run in the same external-connector
  context. YouTube is removed from the Agent channel picker and from the tool
  channel list; schema/scheduling/analytics calls are blocked. Normal dashboard
  publishing still sees YouTube.
- **Autopost** (RSS-generated drafts) excludes YouTube. Creating a new repeat
  post for YouTube is rejected. All post-workflow versions also skip repeat
  scheduling for YouTube. The production database was checked: zero YouTube
  repeat rows existed at the time of this release.
- The X/Bluesky like-threshold plugs remain available for those networks only;
  they were never implemented for YouTube.
- Normal YouTube uploads remain available from the dashboard, schedule and
  explicit per-post approval.

## Legal pages

- Privacy Policy now discloses use of YouTube API Services, links the YouTube
  Terms of Service, Google Privacy Policy and Google API Services User Data
  Policy, explains how to revoke access, and commits to completing email
  deletion requests within **7 calendar days**.
- Terms of Service now states that using Postit with YouTube means agreeing to
  be bound by the YouTube Terms of Service and repeats the YouTube automation
  exclusions.

## Homepage changes

- Removed the rendered external-agent logo grid and the ChatGPT-style hero
  video variant.
- Replaced the false milestone auto-post/auto-like/auto-comment card with copy
  describing only the real X/Bluesky like-threshold plugs.
- Pricing now says **Public API (YouTube excluded)**, **AI Agent**, MCP and
  **Autopost/repeat posts (YouTube excluded)** and shows an explicit policy
  callout. The FAQ has a matching YouTube answer.
- The Autopost draft badge no longer says "Auto-posted by system".

## Reply draft

Hello Third Party Data Safety Team,

Thank you for the detailed feedback. We have updated the application and the
public pages to address each point.

1. YouTube is now excluded from our Public API, MCP server, in-app AI Agent and
   other external connectors. API requests lose visibility of YouTube channels
   and any attempt to use a YouTube integration for posting, analytics,
   settings, status changes, connection or deletion is rejected. YouTube is
   also excluded from our RSS Autopost drafts and repeat-post scheduling.
   YouTube uploads can only be created and approved individually by the user in
   the Postit dashboard.
2. We removed the milestone auto-post/auto-like/auto-comment claim and the
   external-agent branding from the homepage. The only like-threshold plugs are
   for X and Bluesky, and the homepage/pricing copy now states that YouTube is
   excluded from those automations and from Public API/AI Agent access.
3. Our Privacy Policy at https://www.getpostit.co.za/auth/privacy now discloses
   that we use YouTube API Services, links to the YouTube Terms of Service and
   the Google Privacy Policy (and the Google API Services User Data Policy), and
   explains how users can revoke access. It now commits to completing
   user/account deletion requests within 7 calendar days.
4. Our Terms of Service at https://www.getpostit.co.za/auth/terms now states
   that using the application with YouTube means agreeing to be bound by the
   YouTube Terms of Service, and documents the YouTube automation exclusions.

The homepage is https://www.getpostit.co.za/ and pricing is available at
https://www.getpostit.co.za/pricing. If YouTube is already excluded from the
scopes you were reviewing, we would appreciate another review. We are happy to
provide any further detail or screenshots.

Best regards,
KRP Technologies (Pty) Ltd
