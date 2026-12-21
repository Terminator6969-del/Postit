// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Injectable } from '@nestjs/common';

/** The subset of a Shorts search result that is available before opening it. */
export interface ShortsSearchItem {
  id: string;
  title: string;
  views: number;
  viewsLabel: string;
  ageLabel: string;
  ageDays: number | null;
}

export interface YoutubeVideoEvidence {
  id: string;
  title: string;
  views: number;
  likes: number | null;
  comments: number | null;
  ageDays: number | null;
  ageLabel: string;
  channelId: string;
  channelTitle: string;
  channelUrl: string;
  description: string | null;
  lengthSeconds: number | null;
}

export interface YoutubeChannelRecentUpload {
  id: string;
  views: number;
}

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
  Accept: 'text/html,application/xhtml+xml',
};

function extractJsonAssignment(html: string, variableName: string): any | null {
  const at = html.indexOf(`var ${variableName} = `);
  if (at < 0) return null;
  const brace = html.indexOf('{', at);
  if (brace < 0) return null;

  let depth = 0;
  let quote = '';
  let escaped = false;
  for (let i = brace; i < html.length; i++) {
    const char = html[i];
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === quote) {
        quote = '';
      }
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === '{') depth++;
    if (char === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(brace, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function walkJson(value: any, visitor: (key: string, value: any) => void) {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const child of value) walkJson(child, visitor);
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    visitor(key, child);
    walkJson(child, visitor);
  }
}

export function parseViewLabel(input: string): number {
  const match = /([\d.,]+)\s*([KMB])?/i.exec(input.replace(/\u00a0/g, ' '));
  if (!match) return 0;
  const value = Number(match[1].replace(/,/g, ''));
  if (!Number.isFinite(value)) return 0;
  const multiplier: Record<string, number> = {
    k: 1_000,
    m: 1_000_000,
    b: 1_000_000_000,
  };
  return Math.round(value * (multiplier[(match[2] || '').toLowerCase()] || 1));
}

export function parseAgeLabel(input: string): number | null {
  const match = /(\d+)\s*(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|months?|mos?|mo|years?|yrs?|y)\s+ago/i.exec(
    input
  );
  if (!match) return null;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  let perUnit: number;
  if (unit === 's' || unit.startsWith('sec')) perUnit = 1 / 86400;
  else if (unit === 'm' || unit.startsWith('min')) perUnit = 1 / 1440;
  else if (unit === 'h' || unit.startsWith('hour') || unit.startsWith('hr')) perUnit = 1 / 24;
  else if (unit === 'd' || unit.startsWith('day')) perUnit = 1;
  else if (unit === 'w' || unit.startsWith('week')) perUnit = 7;
  else if (unit === 'mo' || unit.startsWith('month')) perUnit = 30;
  else perUnit = 365;
  return Math.round(value * perUnit * 10) / 10;
}

/**
 * Search YouTube's public results page and read the Shorts shelf.
 * No YouTube account, API key or OAuth grant is needed for public metadata.
 */
export async function searchYoutubeShorts(
  query: string,
  limit = 25
): Promise<ShortsSearchItem[]> {
  const url =
    'https://www.youtube.com/results?search_query=' +
    encodeURIComponent(`${query} shorts`) +
    '&hl=en&gl=ZA';
  const response = await fetch(url, {
    headers: BROWSER_HEADERS,
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(`YouTube search returned HTTP ${response.status}`);
  }
  const html = await response.text();
  const data = extractJsonAssignment(html, 'ytInitialData');
  if (!data) throw new Error('YouTube search response did not contain results');

  const items: ShortsSearchItem[] = [];
  const seen = new Set<string>();
  walkJson(data, (key, value) => {
    if (key !== 'shortsLockupViewModel' || !value) return;
    const entityId: string = value.entityId || '';
    const id = entityId.replace(/^shorts-shelf-item-/, '');
    if (!id || seen.has(id)) return;
    const title: string = value.overlayMetadata?.primaryText?.content || '';
    const meta: string =
      value.overlayMetadata?.secondRow?.metadataParts?.[0]?.text?.content || '';
    if (!title || !/views?/i.test(meta)) return;
    const [viewsLabel = '', ageLabel = ''] = meta.split('·').map((p) => p.trim());
    seen.add(id);
    items.push({
      id,
      title,
      views: parseViewLabel(viewsLabel),
      viewsLabel,
      ageLabel,
      ageDays: parseAgeLabel(ageLabel),
    });
  });

  return items
    .sort((a, b) => b.views * freshnessWeight(b.ageDays) - a.views * freshnessWeight(a.ageDays))
    .slice(0, limit);
}

function freshnessWeight(ageDays: number | null): number {
  if (ageDays === null) return 0.65;
  // Half weight after a year, but still allow evergreen outliers through.
  return Math.max(0.25, Math.exp((-Math.LN2 * ageDays) / 365));
}

export async function getYoutubeVideoEvidence(
  videoId: string
): Promise<YoutubeVideoEvidence> {
  const response = await fetch(
    `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=en`,
    {
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(20_000),
    }
  );
  if (!response.ok) {
    throw new Error(`YouTube video ${videoId} returned HTTP ${response.status}`);
  }
  const html = await response.text();
  const player = extractJsonAssignment(html, 'ytInitialPlayerResponse');
  const details = player?.videoDetails;
  if (!details?.videoId || !details?.channelId) {
    throw new Error(`YouTube did not return metadata for ${videoId}`);
  }
  const micro = player?.microformat?.playerMicroformatRenderer || {};
  const rawDate: string | undefined =
    micro.publishDate || micro.uploadDate || undefined;
  let ageDays: number | null = null;
  if (rawDate) {
    const timestamp = new Date(rawDate).getTime();
    if (Number.isFinite(timestamp)) {
      ageDays = Math.max(0, Math.round(((Date.now() - timestamp) / 86400000) * 10) / 10);
    }
  }
  return {
    id: videoId,
    title: details.title || '',
    views: Number(details.viewCount) || 0,
    likes: micro.likeCount !== undefined ? Number(micro.likeCount) || 0 : null,
    comments: null,
    ageDays,
    ageLabel: ageLabelFromDays(ageDays),
    channelId: details.channelId,
    channelTitle: details.author || micro.ownerChannelName || 'YouTube channel',
    channelUrl: `https://www.youtube.com/channel/${details.channelId}`,
    description: details.shortDescription ? String(details.shortDescription).slice(0, 2000) : null,
    lengthSeconds: Number(details.lengthSeconds) || null,
  };
}

export function ageLabelFromDays(ageDays: number | null): string {
  if (ageDays === null) return '';
  if (ageDays < 1) return `${Math.max(1, Math.round(ageDays * 24))}h ago`;
  if (ageDays < 7) return `${Math.round(ageDays)}d ago`;
  if (ageDays < 30) return `${Math.round(ageDays / 7)}w ago`;
  if (ageDays < 365) return `${Math.round(ageDays / 30)}mo ago`;
  return `${Math.round(ageDays / 365)}y ago`;
}

export interface YoutubeOfficialVideoEvidence extends YoutubeVideoEvidence {
  publishedAt: string | null;
}

function parseIsoDuration(value: string | undefined): number | null {
  if (!value) return null;
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(value);
  if (!match) return null;
  const seconds =
    Number(match[1] || 0) * 3600 +
    Number(match[2] || 0) * 60 +
    Number(match[3] || 0);
  return Math.round(seconds) || null;
}

function numericStat(value: string | undefined): number | null {
  if (value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Official YouTube Data API v3 statistics for up to 50 videos per request.
 * This is the preferred enrichment path when the workspace has connected a
 * YouTube channel: it gives reliable like and comment counts and avoids the
 * public watch page's intermittent anti-bot interstitials.
 */
export async function getYoutubeOfficialVideos(
  videoIds: string[],
  accessToken: string
): Promise<YoutubeOfficialVideoEvidence[]> {
  const result: YoutubeOfficialVideoEvidence[] = [];
  for (let offset = 0; offset < videoIds.length; offset += 50) {
    const batch = videoIds.slice(offset, offset + 50);
    const url =
      'https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&maxResults=50&id=' +
      encodeURIComponent(batch.join(','));
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      throw new Error(`YouTube Data API returned HTTP ${response.status}`);
    }
    const data = (await response.json()) as any;
    for (const item of data?.items || []) {
      const snippet = item.snippet || {};
      const stats = item.statistics || {};
      const publishedAt = snippet.publishedAt || null;
      let ageDays: number | null = null;
      if (publishedAt) {
        const timestamp = new Date(publishedAt).getTime();
        if (Number.isFinite(timestamp)) {
          ageDays = Math.max(0, Math.round(((Date.now() - timestamp) / 86400000) * 10) / 10);
        }
      }
      result.push({
        id: item.id,
        title: snippet.title || '',
        views: numericStat(stats.viewCount) || 0,
        likes: numericStat(stats.likeCount),
        comments: numericStat(stats.commentCount),
        ageDays,
        ageLabel: ageLabelFromDays(ageDays),
        channelId: snippet.channelId || '',
        channelTitle: snippet.channelTitle || 'YouTube channel',
        channelUrl: `https://www.youtube.com/channel/${snippet.channelId || ''}`,
        description: snippet.description ? String(snippet.description).slice(0, 2000) : null,
        lengthSeconds: parseIsoDuration(item.contentDetails?.duration),
        publishedAt,
      });
    }
  }
  return result;
}

/** Recent upload view counts from the channel's public RSS feed. */
export async function getYoutubeChannelRecentUploads(
  channelId: string
): Promise<YoutubeChannelRecentUpload[]> {
  const response = await fetch(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
    {
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(20_000),
    }
  );
  if (!response.ok) return [];
  const xml = await response.text();
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const uploads: YoutubeChannelRecentUpload[] = [];
  for (const entry of entries) {
    const id = /<yt:videoId>(.*?)<\/yt:videoId>/.exec(entry)?.[1];
    const views = Number(/<media:statistics[^>]*views="(\d+)"/.exec(entry)?.[1]);
    if (id && Number.isFinite(views)) uploads.push({ id, views });
  }
  return uploads;
}

/** Median of a channel's recent uploads, excluding the candidate itself. */
export function medianBaseline(
  uploads: YoutubeChannelRecentUpload[],
  excludeVideoId: string
): { baseline: number | null; sampleSize: number } {
  const values = uploads
    .filter((upload) => upload.id !== excludeVideoId && upload.views > 0)
    .map((upload) => upload.views)
    .sort((a, b) => a - b);
  if (!values.length) return { baseline: null, sampleSize: 0 };
  const middle = Math.floor(values.length / 2);
  const median =
    values.length % 2
      ? values[middle]
      : Math.round((values[middle - 1] + values[middle]) / 2);
  return { baseline: median, sampleSize: values.length };
}

export function outlierMultiple(views: number, baseline: number | null): number | null {
  if (!baseline || baseline <= 0) return null;
  return Math.round((views / baseline) * 10) / 10;
}

@Injectable()
export class YoutubeResearchClient {
  searchShorts(query: string, limit = 25) {
    return searchYoutubeShorts(query, limit);
  }

  video(videoId: string) {
    return getYoutubeVideoEvidence(videoId);
  }

  channelRecents(channelId: string) {
    return getYoutubeChannelRecentUploads(channelId);
  }

  officialVideos(videoIds: string[], accessToken: string) {
    return getYoutubeOfficialVideos(videoIds, accessToken);
  }
}
