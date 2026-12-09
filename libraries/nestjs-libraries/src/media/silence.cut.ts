// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.

// Silence cutting with ffmpeg: `silencedetect` reports where the quiet parts
// are, then the video is rebuilt from the speech-only segments. No GPU, no
// transcription, no model call - a minute of video costs CPU time only.
//
//   ffmpeg -i in.mp4 -af silencedetect=noise=-30dB:d=0.45 -f null - 2>silence.log
//   ffmpeg -i in.mp4 -filter_complex "<buildTrimFilter(segments)>" \
//     -map "[v]" -map "[a]" -c:v libx264 -crf 20 -c:a aac out.mp4

export interface SilenceRange {
  start: number;
  end: number;
}

export interface KeepSegment {
  start: number;
  end: number;
}

const round = (value: number) => Math.round(value * 1000) / 1000;

// Parses the stderr of `silencedetect`. A trailing `silence_start` with no end
// means the file finishes quietly; `duration` closes that range.
export function parseSilenceDetect(
  stderr: string,
  duration?: number
): SilenceRange[] {
  const ranges: SilenceRange[] = [];
  let open: number | null = null;

  for (const line of stderr.split(/\r?\n/)) {
    const start = line.match(/silence_start:\s*(-?[\d.]+)/);
    if (start) {
      if (open !== null) ranges.push({ start: open, end: open });
      open = Math.max(0, Number(start[1]));
      continue;
    }

    const end = line.match(/silence_end:\s*([\d.]+)/);
    if (end && open !== null) {
      ranges.push({ start: open, end: Number(end[1]) });
      open = null;
    }
  }

  if (open !== null && Number.isFinite(duration)) {
    ranges.push({ start: open, end: Math.max(open, duration as number) });
  }

  return ranges
    .filter((range) => range.end > range.start)
    .map((range) => ({ start: round(range.start), end: round(range.end) }));
}

// Turns silence ranges into the pieces worth keeping: pad each cut a little so
// words are not clipped, drop anything too short to be speech, and merge
// segments that only a sliver of silence separates.
export function planKeepSegments(
  silences: SilenceRange[],
  duration: number,
  { pad = 0.12, minKeep = 0.4, mergeGap = 0.15 } = {}
): KeepSegment[] {
  const ordered = [...silences]
    .filter((silence) => silence.end > silence.start)
    .sort((a, b) => a.start - b.start);

  const speech: KeepSegment[] = [];
  let cursor = 0;

  for (const silence of ordered) {
    const start = Math.min(silence.start, duration);
    if (start > cursor) speech.push({ start: cursor, end: start });
    cursor = Math.max(cursor, Math.min(silence.end, duration));
  }
  if (cursor < duration) speech.push({ start: cursor, end: duration });

  const padded = speech
    .map((segment) => ({
      start: round(Math.max(0, segment.start - pad)),
      end: round(Math.min(duration, segment.end + pad)),
    }))
    .filter((segment) => segment.end - segment.start >= minKeep);

  const merged: KeepSegment[] = [];
  for (const segment of padded) {
    const last = merged[merged.length - 1];
    if (last && segment.start - last.end <= mergeGap) {
      last.end = Math.max(last.end, segment.end);
    } else {
      merged.push({ ...segment });
    }
  }

  return merged;
}

// filter_complex that trims video and audio to the same segments and joins
// them back together.
export function buildTrimFilter(segments: KeepSegment[]): string {
  if (!segments.length) {
    throw new Error('No segments to keep');
  }

  const parts: string[] = [];
  segments.forEach((segment, index) => {
    parts.push(
      `[0:v]trim=start=${segment.start}:end=${segment.end},setpts=PTS-STARTPTS[v${index}]`
    );
    parts.push(
      `[0:a]atrim=start=${segment.start}:end=${segment.end},asetpts=PTS-STARTPTS[a${index}]`
    );
  });

  const joined = segments.map((_, index) => `[v${index}][a${index}]`).join('');
  parts.push(`${joined}concat=n=${segments.length}:v=1:a=1[v][a]`);

  return parts.join(';');
}

// How much of the source survived - useful for logging and for the credit
// meter, since a heavily trimmed file costs the same CPU per input minute.
export function keptDuration(segments: KeepSegment[]): number {
  return round(
    segments.reduce((total, segment) => total + (segment.end - segment.start), 0)
  );
}
