# Platform applications — MVP action list

This is the longest-lead work in the project. None of it can be done in code:
each platform needs a developer app, an approved review, and an OAuth client
ID/secret in `.env`. Start all seven on the same day — review queues run in
parallel and some take weeks.

## Before you start

1. **Pick the production domain.** Every redirect URI below is built from
   `FRONTEND_URL`, so changing the domain later means reconfiguring every app.
2. **Put HTTPS on it.** Several platforms require HTTPS redirect URIs, and
   Yoco webhooks will not deliver to plain HTTP.
3. **Use one domain consistently** — no `www` vs non-`www` mix-ups.

Redirect URIs are formed as `${FRONTEND_URL}/integrations/social/<platform>`.
With a production domain of `https://app.example.co.za`, Instagram's callback
is `https://app.example.co.za/integrations/social/instagram`.

## Redirect URIs and scopes

Scopes below are copied verbatim from this repo's provider files. Requesting
fewer will break publishing or analytics; requesting more triggers extra review.

### 1. Instagram (via Facebook Business)
- **Provider file:** `instagram.provider.ts`, identifier `instagram`
- **Redirect URI:** `{FRONTEND_URL}/integrations/social/instagram`
- **Portal:** https://developers.facebook.com/apps/
- **Scopes:** `instagram_basic`, `pages_show_list`, `pages_read_engagement`,
  `business_management`, `instagram_content_publish`, `instagram_manage_comments`,
  `instagram_manage_insights`
- **Prerequisites:** Facebook Business account, a Facebook Page, and an
  Instagram **Business or Creator** account linked to that Page. Personal
  Instagram accounts cannot publish through this API.
- **Env keys:** `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`
- **Review:** App Review for `instagram_content_publish` and
  `pages_manage_posts` before non-developer accounts can use it.

**Instagram Standalone (`instagram-standalone`):**
- **Provider file:** `instagram.standalone.provider.ts`
- **Redirect URI:** `{FRONTEND_URL}/integrations/social/instagram-standalone`
- **Env keys:** `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`
- **Scopes:** `instagram_business_basic`, `instagram_business_content_publish`,
  `instagram_business_manage_comments`, `instagram_business_manage_insights`

### 2. Facebook Pages
- **Provider file:** `facebook.provider.ts`, identifier `facebook`
- **Redirect URI:** `{FRONTEND_URL}/integrations/social/facebook`
- **Portal:** same Meta app as Instagram
- **Scopes:** `pages_show_list`, `business_management`, `pages_manage_posts`,
  `pages_manage_engagement`, `pages_read_engagement`, `read_insights`
- **Env keys:** same Meta app credentials
- **Review:** `pages_manage_posts` requires Advanced Access.

### 3. Threads
- **Provider file:** `threads.provider.ts`, identifier `threads`
- **Redirect URI:** check the provider file — this one does not use the
  standard `FRONTEND_URL` pattern in all code paths; confirm before submitting.
- **Portal:** Threads developer console is reached from the Meta app dashboard
  (Threads API is part of the Meta app family).
- **Scopes:** `threads_basic`, `threads_content_publish`,
  `threads_manage_replies`, `threads_manage_insights`
- **Env keys:** `THREADS_APP_ID`, `THREADS_APP_SECRET`
- **Review:** Threads content-publishing access is review-gated.

### 4. TikTok
- **Provider file:** `tiktok.provider.ts`, identifier `tiktok`
- **Redirect URI:** `{FRONTEND_URL}/integrations/social/tiktok`
- **Portal:** https://developers.tiktok.com/
- **Scopes:** `video.list`, `user.info.basic`, `video.publish`, `video.upload`,
  `user.info.profile`, `user.info.stats`
- **Env keys:** `TIKTOK_CLIENT_ID`, `TIKTOK_CLIENT_SECRET`
- **Review:** Content Posting API access must be requested and approved.
  Publishing is asynchronous (`video.publish`) — this repo handles the pending
  flow, but test it with a real account.

**TikTok Business (`tiktok-business`):**
- **Provider file:** `tiktok.business.provider.ts`
- **Redirect URI:** `{FRONTEND_URL}/integrations/social/tiktok-business/`
  (the trailing slash is required).
- **Env keys:** `TIKTOK_BUSINESS_CLIENT_ID`, `TIKTOK_BUSINESS_CLIENT_SECRET`
- **Scopes:** `user.info.basic`, `user.info.username`, `user.info.stats`,
  `video.list`, `video.upload`, `video.publish`

### 5. YouTube
- **Provider file:** `youtube.provider.ts`, identifier `youtube`
- **Redirect URI:** `{FRONTEND_URL}/integrations/social/youtube`
- **Portal:** https://console.cloud.google.com/apis/credentials
- **API to enable:** YouTube Data API v3
- **Scopes:**
  `https://www.googleapis.com/auth/userinfo.profile`,
  `https://www.googleapis.com/auth/userinfo.email`,
  `https://www.googleapis.com/auth/youtube`,
  `https://www.googleapis.com/auth/youtube.force-ssl`,
  `https://www.googleapis.com/auth/youtube.readonly`,
  `https://www.googleapis.com/auth/youtube.upload`,
  `https://www.googleapis.com/auth/youtubepartner`,
  `https://www.googleapis.com/auth/yt-analytics.readonly`
- **Env keys:** `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`
- **Review:** OAuth consent screen needs verification; the default daily quota
  may need raising once real users are connected.

### 6. LinkedIn
- **Provider files:** `linkedin.provider.ts` (`linkedin`) and
  `linkedin.page.provider.ts` (`linkedin-page`)
- **Redirect URIs:**
  - `{FRONTEND_URL}/integrations/social/linkedin`
  - `{FRONTEND_URL}/integrations/social/linkedin-page`
- **Portal:** https://www.linkedin.com/developers/apps/
- **Scopes:** `openid`, `profile`, `w_member_social`, `r_basicprofile`,
  `rw_organization_admin`, `w_organization_social`, `r_organization_social`
- **Env keys:** `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`
- **Review:** `w_member_social` and the organization admin scopes are
  review-gated. You need a LinkedIn Company Page to request the page scopes.

### 7. Pinterest
- **Provider file:** `pinterest.provider.ts`, identifier `pinterest`
- **Redirect URI:** `{FRONTEND_URL}/integrations/social/pinterest`
- **Portal:** https://developers.pinterest.com/apps/
- **Scopes:** `boards:read`, `boards:write`, `pins:read`, `pins:write`,
  `user_accounts:read`
- **Env keys:** `PINTEREST_CLIENT_ID`, `PINTEREST_CLIENT_SECRET`
- **Review:** production access for pin creation is approved separately from
  sandbox access.

## After approvals land

1. Put every client ID and secret into the production environment — never into
   a committed file.
2. Verify each fetched token is stored encrypted at rest
   (`ENCRYPTION_PROVIDER`, `ENCRYPTION_KEY`).
3. For each platform, run the full loop on a real account: connect → schedule →
   publish → confirm the live post URL.
4. Test revocation: disconnect a channel, then schedule a post and confirm the
   user is asked to reconnect rather than the post silently failing.
5. Only then remove `DEV_AUTH_BYPASS` from the environment and deploy.

## Caveats

- Portal URLs above are the official consoles as of writing; layouts move, so
  confirm the destination before submitting an application.
- Env variable names in this doc were cross-checked against `.env.example` and
  the provider source.
- `ALLOWED_PLATFORMS` lists ten provider identifiers across seven platforms.
  Instagram, TikTok and LinkedIn each have two connection variants. Other
  provider modules remain in the repo but are not offered for new connections.
