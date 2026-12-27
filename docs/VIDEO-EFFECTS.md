# Quick effects

A first, deliberately narrow video-effects slice for the media library. It is
not a timeline editor and not a replacement for the removed Video Studio. A
creator picks one existing video, chooses one effect, picks a moment, and gets
a new video in the library. The source file is never changed.

## What shipped

- **Punch in** — a centred zoom from 1.00× to 1.18× over 0.28 seconds starting
  at the chosen time. It stays zoomed to the end of the clip. No face tracking.
- **Headline** — up to two lines of bold uppercase text on a yellow card,
  sliding into the top or lower part of the frame for 0.6–8 seconds.

Entry points:

1. Hover a video tile in the media library (or tap it on a phone) and choose
   **Effects**.
2. The **Quick effects** dialog previews the source video with the effect
   applied approximately, while exposing only the controls that matter: start
   time, headline text, how long it stays on screen, and top/lower position.
3. **Render video** creates a new `VideoEffect` row, starts the Temporal
   workflow `videoEffectWorkflow`, and polls `GET /api/media/effects/:id`.
4. Once completed, the result video is in the media library as a new `Media`
   row. In a picker it replaces the selected source with the rendered result.

Limits for this slice:

- MP4 videos up to **60 seconds**, up to 1080p / 1920×1920 pixels, even
  dimensions only. Longer clips have to be trimmed first.
- One effect per render; chaining effects is not supported yet.
- **20 renders per 24 hours per organization.** There is no credit charge in
  this slice.
- The frontend says **Approximate preview**: the final file is rendered at the
  source resolution by ffmpeg and can differ slightly from the HTML preview.
- No captions, audio design, transitions, face tracking or generative AI.
- Output files are new copies; deleting them never deletes the source. An
  effect record does not block deleting its source or output later.

## Why the linked effects pack is not in the product

The repository reviewed for this slice is
[Vibha-Ramprakash/claude-video-effects](https://github.com/Vibha-Ramprakash/claude-video-effects).
Its README says **PolyForm Shield 1.0.0** and permits paid client work; its
[LICENSE](https://github.com/Vibha-Ramprakash/claude-video-effects/blob/main/LICENSE)
says **PolyForm Noncommercial 1.0.0** and “strictly non-commercial”, including a
restriction on use inside an app. The two statements conflict and at least one
of them would require the author’s written permission before we shipped its
code, prompts, fonts or model assets in a paid product.

It is also a Claude Code skill: Claude chooses and adapts code for each effect
inside a user’s session. Turning that into reliable server-side buttons would
mean rebuilding each effect as a deterministic template and testing it against
real footage.

**Decision for this slice:** no code, prompts, fonts or assets from that
repository were copied. Punch in and Headline are original Postit templates.
Before using the repository’s effects, get written commercial permission from
the author (or a paid licence that covers use inside Postit), and record the
scope of that permission. Do not treat the README as the licence.

## Render path

- `POST /api/media/:id/effects` validates ownership, MP4 type, duration,
  source dimensions, effect values, and the daily limit. It probes the source
  with `ffprobe` before creating a record.
- The daily count and insert run under a short per-organization Redis lock, so
  parallel requests cannot all pass the cap and queue hundreds of renders.
- `VideoEffect` stores the original `sourceMediaId`, the options, and eventually
  `outputMediaId`; it never rewrites the source `Media` row.
- The backend starts `videoEffectWorkflow` on Temporal’s `main` task queue.
  Its activity runs on a dedicated **`video-effects`** task queue with
  `maxConcurrentActivityTaskExecutions: 1`. This is the only local CPU-heavy
  worker. Other post workflows are unaffected on the main queue.
- FFmpeg runs in the existing app container (ffmpeg 5.1.9, Debian 12). The
  filter graph is built by
  `libraries/nestjs-libraries/src/media/video.effects.ts`. Video is encoded
  H.264 `yuv420p`, audio AAC 128k/48 kHz, `+faststart`. It limits the output to
  the source duration.
- Text is written to separate `textfile=…` files in a per-job temporary
  directory. Customer text is never interpolated into an FFmpeg expression or
  shell command; the filter only contains validated numbers and fixed names.
  Drawtext expansion is disabled, so a headline such as `50% OFF TODAY` is
  rendered literally.
- The headline uses the app’s existing `DMSans-Bold.ttf` (DM Sans is under the
  SIL Open Font License). No new font is added for this feature.
- Output uploads through the existing storage adapter and creates a normal
  `Media` record through `MediaService.saveFile`. Temporary files are removed
  in `finally`.
- If a worker dies or the workflow errors, the workflow marks the effect failed
  with a customer-facing message. A claimed render is closed as stale after 30
  minutes; a queued job that was never claimed gets four hours. A retry resumes
  from an already-saved output instead of creating a second video.
- `GET /api/media/effects/:id` only returns rows in the caller’s organization,
  with a restricted output-media projection; no raw Prisma rows leave the API.

### Measured time

On the production VPS's four-core / 3.8 GB host, with the existing app image
and ffmpeg 5.1.9, a synthetic 8-second 1080×1920 H.264/AAC clip took:

| Render            |    Wall time |
| ----------------- | -----------: |
| Punch in          | 1.48 seconds |
| Two-line Headline | 1.37 seconds |

This is a synthetic grid clip, not representative camera footage. The queue
concurrency of one and the 60-second cap deliberately keep price exposure
bounded until real creator footage has been measured.

## HyperFrames

HyperFrames is not part of this first slice. Its render path needs Node plus a
Chromium-family browser and HyperFrames CLI in the app image; the production
host has 4 cores and 3.8 GB RAM shared by every service, and the current image
already uses about 7 GB on disk. Before adding it for animated text or
transitions, benchmark a Chromium render on this host, measure RAM/CPU alongside
the existing processes, and decide whether it belongs in a separate render
worker. FFmpeg made the initial two effects possible without that operational
cost.

## Tests and regeneration

`libraries/nestjs-libraries/src/media/video.effects.spec.ts` covers effect input
validation, headline wrapping, positioning, rotation, frame-rate parsing, and
the generated filter structure. The compiled filter builders were also run
through ffmpeg 9.1 locally and ffmpeg 5.1.9 in the production container against
a generated 1080×1920 test clip; frames before, during, and after the effect
were inspected.

Prisma uses `db push`; deployment creates the `VideoEffect` table and indexes.
No existing workflow or activity parameters were changed.
