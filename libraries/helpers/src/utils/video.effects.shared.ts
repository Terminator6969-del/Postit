// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
// Small rules shared by the Quick effects form and the renderer, so the preview
// and the final text file break lines in the same place.

export const PUNCH_IN_MIN_TAIL_SECONDS = 0.5;
export const PUNCH_IN_ZOOM = 1.18;
export const PUNCH_IN_RAMP_SECONDS = 0.28;
export const HEADLINE_MAX_CHARS = 36;
export const HEADLINE_MAX_LINE_CHARS = 18;
export const HEADLINE_MIN_DURATION = 0.6;
export const HEADLINE_MAX_DURATION = 8;

export function cleanHeadline(raw: string) {
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

// A headline is at most two lines of 18 characters. When it does not fit on
// one line, try every word break and take the most even split that still fits.
export function wrapHeadlineLines(text: string): string[] {
  if (text.length <= HEADLINE_MAX_LINE_CHARS) {
    return [text];
  }

  const words = text.split(' ');
  let best: { lines: string[]; score: number } | null = null;
  for (let index = 1; index < words.length; index++) {
    const first = words.slice(0, index).join(' ');
    const second = words.slice(index).join(' ');
    if (
      !first ||
      !second ||
      first.length > HEADLINE_MAX_LINE_CHARS ||
      second.length > HEADLINE_MAX_LINE_CHARS
    ) {
      continue;
    }

    const score =
      Math.max(first.length, second.length) * 100 +
      Math.abs(first.length - second.length);
    if (!best || score < best.score) {
      best = { lines: [first, second], score };
    }
  }

  if (!best) {
    throw new Error('Shorten this headline so it fits on two lines.');
  }
  return best.lines;
}

// The same validation message drives the empty form and the API's answer.
export function headlineError(raw: string): string | null {
  const text = cleanHeadline(raw);
  if (!text) {
    return 'Add a headline first.';
  }
  if (text.length > HEADLINE_MAX_CHARS) {
    return `Keep the headline to ${HEADLINE_MAX_CHARS} characters or fewer.`;
  }
  try {
    wrapHeadlineLines(text);
  } catch (error: any) {
    return error?.message || 'Shorten this headline so it fits on two lines.';
  }
  return null;
}
