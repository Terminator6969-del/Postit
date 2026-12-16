# Getting a channel approved (start with Meta)

No channel can connect until a platform approves your app. Meta is the longest
queue and unlocks Instagram + Facebook, so it goes first. This file is the
submission kit: exactly what to click, what to paste, and what reviewers check.

Plan on **2–6 weeks** for Meta. Start it before the domain, before Yoco, before
anything else.

## 0. What you need before you begin

- A Facebook account you control (use a business account, not a personal
  throwaway — reviewers dislike new accounts).
- The domain live over HTTPS with the app reachable (Meta checks that the URLs
  resolve). A `coming soon` page is not enough for review, but it is enough to
  create the app.
- A privacy policy URL and a data-deletion URL on that domain.

## 1. Create the app

1. developers.facebook.com → **My Apps** → **Create App**.
2. Use case: **Other** → type **Business**.
3. Name: `PostitZA`. Contact email: yours. Business portfolio: create one if you
   have none.
4. App settings → Basic:
   - **App Domains**: `getpostit.co.za`
   - **Privacy Policy URL**: `https://www.getpostit.co.za/auth/privacy`
   - **Terms of Service URL**: `https://www.getpostit.co.za/auth/terms`
   - **Data Deletion Instructions URL**: `https://www.getpostit.co.za/auth/privacy#deletion`
   - **Category**: Business and pages

## 2. Add the products

- **Facebook Login for Business** (Settings → Valid OAuth Redirect URIs)
- **Instagram** (Basic Display is NOT enough — you need Instagram Graph API
  through Facebook Login)
- **Instagram — API setup with Unified login** (the only route for apps created
  in 2026; Meta no longer issues the old Instagram Login credentials to new
  apps). It publishes with an Instagram professional account (Business or
  Creator) and needs **no Facebook Page**. Its client login is Instagram or
  Facebook, then "choose your business portfolio and the Instagram account".
  Setup:
  1. Attach a **business portfolio** to the app (the dashboard requires it:
     *Use cases → Manage messaging & content on Instagram → Customise → API
     setup with Unified login → + Business portfolio*).
  2. **Create new configuration**; keep `instagram_basic` and add
     `instagram_content_publish` and `instagram_manage_insights` (skip ads;
     messaging/comments optional).
  3. **Redirect URL**: `https://www.getpostit.co.za/integrations/social/instagram-standalone`
  4. Copy the **config id** from the Login URL into
     `INSTAGRAM_CONFIG_ID` in the server `.env`. It reuses the existing
     `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET`.
  5. For dev-mode testing, add your Instagram account as an **Instagram
     Tester** (Step 2 "Generate access tokens → Add account") and accept the
     invite in Instagram: *Settings → Website permissions → Apps and websites →
     Tester invites*.

  Code: `instagram.standalone.provider.ts` builds the config-scoped login URL,
  exchanges the code for the Business Integration System User token, lists
  accounts with `GET /me/assigned_instagram_accounts`, and publishes through
  `graph.facebook.com`. When `INSTAGRAM_CONFIG_ID` is set, Postit shows one
  **Instagram** card that uses this flow; a single shared account connects
  automatically, several show a picker. The Facebook-login Instagram variant is
  hidden in that case.

## 3. Redirect URIs to whitelist

Exact paths, matching what the code sends:

```
https://www.getpostit.co.za/integrations/social/facebook
https://www.getpostit.co.za/integrations/social/instagram
```

If you later add Threads or LinkedIn the pattern is the same:
`https://<domain>/integrations/social/<provider>`. The full set of providers
this build supports: facebook, instagram, tiktok, tiktok-business, youtube,
linkedin, linkedin-page, pinterest, threads, mastodon, bluesky, and the rest in
`libraries/nestjs-libraries/src/integrations/social/`.

## 4. Permissions to request, with the justification text

Reviewers reject vague justifications. Use these, adjusted to your wording but
keeping the specificity:

| Permission | Justification to paste |
|---|---|
| `pages_show_list` | “Postit lists the Facebook Pages a customer administers so they can choose which Page to schedule posts to.” |
| `pages_manage_posts` | “Postit publishes the posts a customer schedules to their own Facebook Page, at the time they chose.” |
| `pages_read_engagement` | “Postit shows the customer the engagement (likes, comments) of the posts it published for them, in their analytics screen.” |
| `instagram_basic` | “Postit shows the customer which Instagram Business accounts are linked to their Facebook Page so they can connect one.” |
| `instagram_content_publish` | “Postit publishes the Instagram posts and reels the customer schedules to their own account.” |
| `instagram_manage_insights` | “Postit displays reach and engagement for the customer's own posts in their analytics screen.” |

Ask for the minimum. Every extra permission is another thing to justify.

**Current app state:** the app asks for exactly the six permissions above. It does
not request `business_management`, `pages_manage_engagement`, `read_insights` or
`instagram_manage_comments` — Meta rejected those as Invalid Scopes until they
are enabled on the app's use cases. Add them back (and re-add them to the
provider `scopes` arrays) when comment management and page insights are needed,
then justify them here.

**Customer experience:** the picker shows one card per platform. Secondary
variants (`instagram-standalone`, `tiktok-business`, `linkedin-page`) stay hidden
until they are configured. Instagram shows a note that a professional account
linked to a Facebook Page is required, and its empty state explains how to link
one — because Meta's consent flow is five screens of its own, not ours.

## 5. The screencast (2–3 minutes, one take, no cuts)

Reviewers reject submissions where the video does not show the actual
permission being used. Record exactly this, in this order:

1. **Show the URL bar** — `https://www.getpostit.co.za` — so the app is tied to the domain.
2. Register or sign in, land on the calendar.
3. Click **Add channel** → **Facebook** → the Facebook consent screen appears:
   pause 2 seconds so every permission is readable, then **Continue**.
4. Choose a Page, come back to PostitZA, show the channel listed with its name
   and avatar.
5. **Create a post**: write text, attach an image, pick the Page, schedule it one
   minute ahead.
6. Show the calendar entry, then the published post: open Facebook in another
   tab and show the post live on the Page.
7. Repeat quickly for **Instagram** (`instagram_content_publish`) with a single
   image post.
8. Open **Analytics** and show engagement coming back for that post.
9. End on **Settings → Webhooks** so the reviewer sees data leaving the platform
   only where the customer asked.

Keep the cursor visible, do not speed the video up, do not use a test user that
looks like a fake account.

## 6. Business verification

Verification belongs to the business portfolio that owns the app (KRP
Technologies, id 30590238873912242): business.facebook.com → Settings →
Business info → **Business verification** → start verification (or Security
Center → Start verification). It asks for the legal entity name (KRP
Technologies (Pty) Ltd), registration number (2026/997481/07), business address,
phone and website, and to upload the **CIPC registration certificate**, proof of
address and a matching bank statement. Submit it in the same week the app goes
in — verification can take as long as the review.

**Submitted on 16 Dec 2026 — status: In review (~2 working days).** Meta's
public-record lookup returned only MDP Technologies, so KRP submitted the
**SARS Notice of Registration (TaxNumber.pdf)** as a Business tax document for
the legal-name and address/phone checks, and confirmed the connection through
the verified domain `www.getpostit.co.za` (DNS TXT
`facebook-domain-verification=9io379lagdc5q8q1aelh54duoyl8gl`). If Meta asks for
more, the CIPC registration certificate (printed from CIPC eServices →
Certificates & Disclosures → MOI (Incorporation) Documents) is the next
document to send.

The first submission bounced with *"We can't verify that your business website
is associated with the business KRP TECHNOLOGIES because your legal business
name must be present on the website."* The legal name now sits in the marketing
footer on every page (`© Postit, 2026. … Postit is a product of KRP
Technologies (Pty) Ltd, Reg. 2026/997481/07.`), deployed in `aa9ef53`, and the
verification was resubmitted the same day. Keep that line on the site — Meta
re-checks the website.

That portfolio was created from the app dashboard on 15 Dec 2026 while setting
up Unified login (the app requires one). If Business Suite says the portfolio
is not available, the likely cause is an unconfirmed **"Confirm your business
email address"** email (it goes to krodriguez219@gmail.com) — clicking Confirm
Now restores access. The Business info page carries no legal name, address,
phone or website yet; the verification flow collects them, so have the CIPC
certificate ready (printed from CIPC eServices → Certificates & Disclosures →
MOI (Incorporation) Documents).

App settings → Basic are complete: Privacy Policy URL (`/auth/privacy`), Terms
(`/auth/terms`), data-deletion URL (`/auth/privacy#deletion`), Category
(`Business and pages`) and the app icon (2048px, kept at
`docs/app-review/postit-app-icon.jpg`). The Publish page reports "All required
app settings are complete". `www.getpostit.co.za` is verified in the portfolio
via a DNS TXT record (`facebook-domain-verification=9io379lagdc5q8q1aelh54duoyl8gl`
on `www`). App domains still refuses a value because the root `getpostit.co.za`
is verified by another business; if it ever matters, request access or have that
business share the domain. It is not blocking publishing.
domains.

## 7. Common rejection reasons

| Reason | Fix |
|---|---|
| “We could not reproduce the use case” | The video must show the permission used end to end, not a slide deck |
| “The app does not have a privacy policy covering this data” | The privacy page must name Facebook/Instagram data, retention, and deletion |
| “Screencast does not show the app's URL” | Show the browser address bar in the first 5 seconds |
| “Requested permissions not used in the video” | Drop the permission, or film it being used |
| “Test user could not log in” | Provide working credentials in the review notes, and keep them alive for 30 days |

## 8. After approval

1. Copy the App ID and App Secret into `.env`:
   ```
   FACEBOOK_APP_ID=""
   FACEBOOK_APP_SECRET=""
   ```
2. Restart the API.
3. Connect the first real channel and publish one post.
4. Only then enable billing for the public — a customer who cannot connect a
   channel will refund.

## Order of operations for the other platforms

| Platform | When | Why |
|---|---|---|
| Meta (Facebook + Instagram) | now | longest review, biggest market |
| TikTok | same week | review is quick but content-policy checks are strict |
| YouTube (Google) | same week | OAuth verification takes weeks for upload scope |
| LinkedIn | week 2 | needs a company page |
| Pinterest | week 2 | simple, low volume |
| Threads | after Meta | same app, extra product |

Everything except Meta can start while Meta is in review — the OAuth apps do not
depend on each other.
