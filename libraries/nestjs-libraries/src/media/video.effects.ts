// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
//
// The small, deliberately narrow effects catalogue. These are original Postit
// templates: ffmpeg does the video work, and nothing here is copied from an
// effects pack with a non-commercial licence.

import {
  cleanHeadline,
  HEADLINE_MAX_CHARS,
  HEADLINE_MAX_DURATION,
  HEADLINE_MAX_LINE_CHARS,
  HEADLINE_MIN_DURATION,
  PUNCH_IN_MIN_TAIL_SECONDS,
  PUNCH_IN_RAMP_SECONDS,
  PUNCH_IN_ZOOM,
  wrapHeadlineLines,
} from '@postitza/helpers/utils/video.effects.shared';

export const VIDEO_EFFECT_TYPES = ['punch-in', 'headline'] as const;
export type VideoEffectType = (typeof VIDEO_EFFECT_TYPES)[number];
export type VideoEffectPosition = 'top' | 'lower';

export const VIDEO_EFFECT_MAX_SECONDS = 60;

export {
  cleanHeadline,
  HEADLINE_MAX_CHARS,
  HEADLINE_MAX_LINE_CHARS,
  HEADLINE_MIN_DURATION,
  HEADLINE_MAX_DURATION,
  PUNCH_IN_MIN_TAIL_SECONDS,
  PUNCH_IN_RAMP_SECONDS,
  PUNCH_IN_ZOOM,
  wrapHeadlineLines,
};

export interface VideoEffectVideo {
  width: number;
  height: number;
  fps: number;
  duration: number;
  hasAudio: boolean;
}

export interface VideoEffectRequest {
  type: string;
  startSeconds: number;
  durationSeconds?: number | null;
  text?: string | null;
  position?: string | null;
}

export interface NormalizedVideoEffect {
  type: VideoEffectType;
  startSeconds: number;
  durationSeconds: number | null;
  text: string | null;
  position: VideoEffectPosition | null;
}

export interface HeadlineLayout {
  text: string;
  lines: string[];
  fontSize: number;
  lineHeight: number;
  boxPadding: number;
  top: number;
}

export interface VideoEffectPlan {
  filterGraph: string;
  textLines: string[];
}

export class VideoEffectValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VideoEffectValidationError';
  }
}

const roundTime = (value: number) => Math.round(value * 1000) / 1000;
const expressionNumber = (value: number) => String(Number(value.toFixed(4)));

// Calculates the size and position in the same callback the renderer uses, so
// a headline that passes validation is also the one the filter file contains.
export function layoutHeadline(
  text: string,
  width: number,
  height: number,
  position: VideoEffectPosition
): HeadlineLayout {
  const clean = cleanHeadline(text);
  if (!clean) {
    throw new VideoEffectValidationError('Add a headline first.');
  }
  if (clean.length > HEADLINE_MAX_CHARS) {
    throw new VideoEffectValidationError(
      `Keep the headline to ${HEADLINE_MAX_CHARS} characters or fewer.`
    );
  }

  let lines: string[];
  try {
    lines = wrapHeadlineLines(clean);
  } catch (error: any) {
    throw new VideoEffectValidationError(
      error?.message || 'Shorten this headline so it fits on two lines.'
    );
  }
  const longest = Math.max(...lines.map((line) => line.length));
  const cap = Math.min(
    96,
    Math.floor(width * 0.085),
    Math.floor(height * 0.07)
  );
  const fitted = Math.floor((width * 0.82) / (longest * 0.68));
  const fontSize = Math.max(40, Math.min(cap, fitted));
  const lineHeight = Math.round(fontSize * 1.22 + 28);
  const boxPadding = Math.round(fontSize * 0.22);
  const top =
    position === 'lower'
      ? Math.round(height * 0.76 - lines.length * lineHeight - boxPadding)
      : Math.round(height * 0.15);

  return {
    text: clean,
    lines,
    fontSize,
    lineHeight,
    boxPadding,
    top: Math.max(0, top),
  };
}

export function normalizeVideoEffect(
  request: VideoEffectRequest,
  video: VideoEffectVideo
): NormalizedVideoEffect {
  if (!VIDEO_EFFECT_TYPES.includes(request.type as VideoEffectType)) {
    throw new VideoEffectValidationError(
      'Choose one of the available effects.'
    );
  }

  if (!Number.isFinite(video.duration) || video.duration <= 0) {
    throw new VideoEffectValidationError('This video has no playable length.');
  }
  if (video.duration > VIDEO_EFFECT_MAX_SECONDS) {
    throw new VideoEffectValidationError(
      `Quick effects work on clips up to ${VIDEO_EFFECT_MAX_SECONDS} seconds. Trim this video first.`
    );
  }

  const type = request.type as VideoEffectType;
  const startSeconds = Number(request.startSeconds);
  if (!Number.isFinite(startSeconds) || startSeconds < 0) {
    throw new VideoEffectValidationError('Choose a valid start time.');
  }

  if (type === 'punch-in') {
    if (startSeconds > video.duration - PUNCH_IN_MIN_TAIL_SECONDS + 0.001) {
      throw new VideoEffectValidationError(
        'Move the start time earlier. Punch in needs at least half a second before the clip ends.'
      );
    }

    return {
      type,
      startSeconds: roundTime(startSeconds),
      durationSeconds: null,
      text: null,
      position: null,
    };
  }

  const durationSeconds = Number(request.durationSeconds);
  if (
    !Number.isFinite(durationSeconds) ||
    durationSeconds < HEADLINE_MIN_DURATION ||
    durationSeconds > HEADLINE_MAX_DURATION
  ) {
    throw new VideoEffectValidationError(
      `Choose a headline duration between ${HEADLINE_MIN_DURATION} and ${HEADLINE_MAX_DURATION} seconds.`
    );
  }
  if (startSeconds + durationSeconds > video.duration + 0.01) {
    throw new VideoEffectValidationError(
      'Move the headline earlier or shorten how long it stays on screen.'
    );
  }

  const text = cleanHeadline(String(request.text || ''));
  const position: VideoEffectPosition =
    request.position === 'lower' ? 'lower' : 'top';
  // This throws the customer-facing message when the words cannot fit.
  layoutHeadline(text, video.width, video.height, position);

  return {
    type,
    startSeconds: roundTime(startSeconds),
    durationSeconds: roundTime(durationSeconds),
    text,
    position,
  };
}

export function buildPunchInFilter(
  video: VideoEffectVideo,
  startSeconds: number
): string {
  const fps = Number(video.fps.toFixed(3));
  const startFrame = Math.round(startSeconds * fps);
  const rampFrames = Math.max(1, Math.round(PUNCH_IN_RAMP_SECONDS * fps));
  const zoom = PUNCH_IN_ZOOM;
  const z = `if(lt(on,${startFrame}),1,min(${expressionNumber(
    zoom
  )},1+${expressionNumber(zoom - 1)}*min(1,(on-${startFrame})/${rampFrames})))`;

  return [
    '[0:v]',
    `fps=${expressionNumber(fps)},`,
    `zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${
      video.width
    }x${video.height}:fps=${expressionNumber(fps)},`,
    'format=yuv420p[v]',
  ].join('');
}

export function buildHeadlineFilter(
  video: VideoEffectVideo,
  effect: NormalizedVideoEffect,
  layout: HeadlineLayout
): string {
  const start = expressionNumber(effect.startSeconds);
  const end = expressionNumber(
    effect.startSeconds + (effect.durationSeconds || 0)
  );
  const slidePixels = Math.round(layout.fontSize * 0.42);
  const filters = layout.lines.map((_, index) => {
    const lineTop = layout.top + index * layout.lineHeight;
    const y = `${lineTop}+${slidePixels}*max(0,1-(t-${start})/0.24)`;
    return [
      'drawtext=fontfile=headline.ttf',
      `textfile=line-${index}.txt`,
      'fontcolor=0x111111',
      `fontsize=${layout.fontSize}`,
      // The words come from a separate text file; never let drawtext expand a
      // percent sign in a promotion such as "50% OFF".
      'expansion=none',
      'box=1',
      'boxcolor=0xF6D743@0.96',
      `boxborderw=${layout.boxPadding}`,
      `x=(w-text_w)/2`,
      `y='${y}'`,
      `enable='gte(t,${start})*lt(t,${end})'`,
    ].join(':');
  });

  return `[0:v]${filters.join(',')},format=yuv420p[v]`;
}

// The filter references only fixed, relative file names and validated numbers;
// the customer's text is written to textfile=... separately, never interpolated
// into ffmpeg's expression language.
export function planVideoEffect(
  effect: NormalizedVideoEffect,
  video: VideoEffectVideo
): VideoEffectPlan {
  if (effect.type === 'punch-in') {
    return {
      filterGraph: buildPunchInFilter(video, effect.startSeconds),
      textLines: [],
    };
  }

  const layout = layoutHeadline(
    effect.text || '',
    video.width,
    video.height,
    effect.position || 'top'
  );
  return {
    filterGraph: buildHeadlineFilter(video, effect, layout),
    textLines: layout.lines,
  };
}

export function effectLabel(type: VideoEffectType) {
  return type === 'punch-in' ? 'Punch in' : 'Headline';
}

export function parseFrameRate(value: unknown): number {
  if (typeof value !== 'string') {
    return 30;
  }
  const [numerator, denominator] = value.split('/').map(Number);
  const rate =
    denominator && Number.isFinite(denominator)
      ? numerator / denominator
      : numerator;
  if (!Number.isFinite(rate) || rate <= 0) {
    return 30;
  }
  // The upload normalizer caps phone footage at 60 fps. Keeping the same cap
  // stops a malformed probe answer from asking ffmpeg for an absurd frame count.
  return Math.min(60, rate);
}

export function rotatedDimensions(
  width: number,
  height: number,
  rotation: unknown
): { width: number; height: number } {
  const degrees = Math.abs(Number(rotation) || 0) % 180;
  return degrees === 90 ? { width: height, height: width } : { width, height };
}
