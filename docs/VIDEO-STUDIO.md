# Video Studio (first release)

The Studio closes the loop from research/ideas to a real rendered short and a
calendar draft. It is deliberately a transcript-first editor, not a timeline.

## Flow

1. Pick a video from Postit's Media library.
2. Transcribe it through the AI gateway with timestamped transcript segments
   (`openai/whisper-1` with segment timestamps). This costs 2 credits and is
   refunded on failure.
3. Edit the transcript:
   - mark a segment **Cut** to remove it and close the gap;
   - change its text to become the burned-in caption;
   - switch styles: caption colour, size, lowercase/uppercase and top/middle/
     bottom position. Brand Kit hex colours appear as one-click swatches.
4. Preview against a chosen platform's safe-zone note: TikTok, Instagram Reels
   or YouTube Shorts.
5. Render a 1080×1920 MP4 with ffmpeg. The source video is untouched; the
   output is saved into Postit's Media library and returned for preview/download.
6. Add a caption, choose connected channels and a draft date/time, then create a
   real calendar draft using the existing Postit post service. The Studio UI
   then requests the organization's existing client-approval link from the
   entitlement-guarded `/posts/approval-link` endpoint. The link is omitted for
   plans without client approvals.

## API

- `GET /studio/sources` — recent ready video records from Media.
- `POST /studio/transcribe` — body `{ "mediaId": "..." }`.
- `POST /studio/render` — body
  `{ "mediaId": "...", "segments": [{id,text,start,end,cut}], "style": {color,fontSize,uppercase,position} }`.
- `POST /studio/draft` — body
  `{ "mediaId": "<rendered media id>", "caption": "...", "integrationIds": ["..."], "date": "ISO date" }`.
  This creates `type: draft` through the existing `PostsService`, not a second
  scheduler.

## Limits and honest boundaries

- Transcription is limited to videos up to 180 seconds and requires an audio
  track. No separate Deepgram/Runpod contract is required for Studio. The
  gateway call aborts at 120 seconds and is refunded; failures are refunded.
- Rendering is capped at 60 kept segments and 180 seconds of kept video per
  render and one concurrent render per organization. The `/api/studio/` nginx
  block allows up to 300 seconds, so a slow request is not cut off while the
  backend keeps working.
- The first release has no persistent edit timeline/autosave: transcript edits
  live in the browser until you render. The rendered media and created draft
  are persisted.
- Captions are burned into the 9:16 master. There is not yet a multi-ratio
  export, waveform editing or frame-level transitions.
- Scheduling is via a calendar draft; final scheduling/publishing and client
  approval continue through the existing calendar + approval-link controls.
- The only visuals not generated locally are the AI transcription (Whisper via
  the existing gateway). Rendering is local ffmpeg, no per-render API cost.
- ffmpeg/libass and the transcription gateway are required at runtime.
