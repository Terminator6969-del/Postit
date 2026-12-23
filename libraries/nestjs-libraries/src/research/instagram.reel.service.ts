// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { IntegrationService } from '@postitza/nestjs-libraries/database/prisma/integrations/integration.service';
import { RefreshIntegrationService } from '@postitza/nestjs-libraries/integrations/refresh.integration.service';
import { ResearchVideoRepository } from '@postitza/nestjs-libraries/database/prisma/research/research.video.repository';

const GRAPH_VERSION = 'v25.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;
const ACCOUNTS_PER_BATCH = 4;
const REELS_PER_CREATOR = 30;

type InstagramMedia = {
  id: string;
  caption?: string;
  media_type?: string;
  media_product_type?: string;
  permalink?: string;
  thumbnail_url?: string;
  timestamp?: string;
  view_count?: number;
  like_count?: number;
  comments_count?: number;
};

type Creator = {
  username: string;
  reels: InstagramMedia[];
  medianViews: number;
};

const usernameFor = (value: unknown) =>
  String(value || '').trim().replace(/^@/, '').toLowerCase();

const validUsername = (value: string) => /^[a-z0-9._]{1,30}$/.test(value);

const discoveryFields = (username: string, limit = REELS_PER_CREATOR) =>
  `business_discovery.username(${username}){id,username,followers_count,media_count,` +
  `media.limit(${limit}){id,caption,media_type,media_product_type,` +
  'view_count,like_count,comments_count,thumbnail_url,permalink,timestamp}}';

const median = (values: number[]) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
};

const reelTitle = (caption?: string) => {
  const line =
    (caption || '')
      .split(/\r?\n/)
      .map((value) => value.trim())
      .find(Boolean) || 'Instagram Reel';
  const characters = Array.from(line);
  return characters.length > 100
    ? `${characters.slice(0, 97).join('').trimEnd()}...`
    : line;
};

const reelShortcode = (value: string): string | null => {
  try {
    const url = new URL(value.trim());
    const host = url.hostname.replace(/^www\.|^m\./, '').toLowerCase();
    if (host !== 'instagram.com') return null;
    const match = url.pathname.match(/^\/(?:reel|reels|p|tv)\/([^/]+)/);
    return match && /^[A-Za-z0-9_-]{6,20}$/.test(match[1]) ? match[1] : null;
  } catch {
    return null;
  }
};

export const isInstagramReelUrl = (value: string) => !!reelShortcode(value);

const canonicalReelUrl = (value?: string) => {
  const shortcode = value ? reelShortcode(value) : null;
  return shortcode ? `https://www.instagram.com/reel/${shortcode}/` : value || '';
};

const decodeEmbedValue = (raw: string) => {
  let value = raw;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!/\\u[0-9a-f]{4}|\\\//i.test(value)) break;
    try {
      value = JSON.parse(`"${value}"`);
    } catch {
      break;
    }
  }
  return value;
};

@Injectable()
export class InstagramReelService {
  private readonly logger = new Logger(InstagramReelService.name);

  constructor(
    private readonly _integrationService: IntegrationService,
    private readonly _refreshIntegrationService: RefreshIntegrationService,
    private readonly _videoRepository: ResearchVideoRepository
  ) {}

  private async connection(organizationId: string) {
    const list = await this._integrationService.getIntegrationsList(organizationId);
    const connected = list.find(
      (integration: any) =>
        integration.providerIdentifier === 'instagram-standalone' &&
        !integration.disabled &&
        !integration.inBetweenSteps &&
        !integration.refreshNeeded
    );
    if (!connected) return null;
    const integration = await this._integrationService.getIntegrationById(
      organizationId,
      connected.id
    );
    if (!integration?.token) return null;
    let token = integration.token.split('___')[0];
    if (
      integration.tokenExpiration &&
      new Date(integration.tokenExpiration).getTime() <= Date.now() + 60_000
    ) {
      const refreshed = await this._refreshIntegrationService.refresh(
        integration,
        'Instagram research feed'
      );
      if (refreshed) {
        token = refreshed.accessToken;
      }
    }
    return { token, accountId: integration.internalId };
  }

  private async graph(url: string) {
    const response = await fetch(url);
    const data = await response.json().catch(() => null);
    if (!response.ok || data?.error) {
      throw new Error(
        data?.error?.message || `Instagram API request failed (${response.status}).`
      );
    }
    return data;
  }

  private async competitorReels(
    accountId: string,
    token: string,
    username: string
  ): Promise<Creator | null> {
    const fields = discoveryFields(username);
    const data = await this.graph(
      `${GRAPH_BASE}/${encodeURIComponent(accountId)}?fields=${encodeURIComponent(fields)}` +
        `&access_token=${encodeURIComponent(token)}`
    );
    const discovery = data?.business_discovery;
    if (!discovery) return null;
    const reels: InstagramMedia[] = (discovery.media?.data || []).filter(
      (media: InstagramMedia) =>
        (media.media_product_type === 'REELS' || media.media_type === 'VIDEO') &&
        Number.isFinite(Number(media.view_count)) &&
        Number(media.view_count) > 0
    );
    if (!reels.length) return null;
    return {
      username: usernameFor(discovery.username || username),
      reels,
      medianViews: median(reels.map((reel) => Number(reel.view_count))),
    };
  }

  private async fetchPublicReel(shortcode: string) {
    const response = await fetch(
      `https://www.instagram.com/reel/${shortcode}/embed/captioned/`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(20_000),
      }
    );
    if (!response.ok) {
      throw new BadRequestException('Instagram did not return that Reel.');
    }
    const html = (await response.text()).replace(/\\"/g, '"');
    const capture = (pattern: RegExp) => html.match(pattern)?.[1];
    const username = capture(
      /"owner":\{"id":"[^"]+","username":"([^"]+)"/
    );
    const views = Number(capture(/"video_view_count":(\d+)/));
    const likes = Number(capture(/"edge_liked_by":\{"count":(\d+)/) || 0);
    const comments = Number(
      capture(/"edge_media_to_comment":\{"count":(\d+)/) || 0
    );
    const rawCaption = capture(
      /"edge_media_to_caption":\{"edges":\[\{"node":\{"text":"((?:\\.|[^"\\])*)"/
    );
    const rawThumbnail = capture(
      /"display_url":"((?:\\.|[^"\\])*)/
    );
    const duration = Number(capture(/"video_duration":([\d.]+)/) || 0);
    if (!username || !Number.isFinite(views) || views <= 0) {
      throw new BadRequestException(
        'Paste a public Instagram Reel link. Instagram did not expose its video stats.'
      );
    }
    const caption = rawCaption ? decodeEmbedValue(rawCaption) : '';
    return {
      username: usernameFor(username),
      views,
      likes,
      comments,
      caption,
      thumbnail: rawThumbnail ? decodeEmbedValue(rawThumbnail) : '',
      durationSeconds: Number.isFinite(duration) && duration > 0 ? Math.round(duration) : null,
    };
  }

  private async findCreatorReel(
    accountId: string,
    token: string,
    username: string,
    shortcode: string
  ) {
    const data = await this.graph(
      `${GRAPH_BASE}/${encodeURIComponent(accountId)}?fields=${encodeURIComponent(
        discoveryFields(username, 100)
      )}&access_token=${encodeURIComponent(token)}`
    );
    const discovery = data?.business_discovery;
    if (!discovery) return null;
    const media: InstagramMedia[] = discovery.media?.data || [];
    const match = media.find(
      (item) => reelShortcode(item.permalink || '') === shortcode
    );
    return match
      ? {
          username: usernameFor(discovery.username || username),
          media: match,
        }
      : null;
  }

  async addReelUrl(
    organizationId: string,
    value: string,
    creatorHandle?: string
  ) {
    const shortcode = reelShortcode(value);
    if (!shortcode) {
      throw new BadRequestException(
        'Paste a valid public Instagram Reel link, for example https://www.instagram.com/reel/.../'
      );
    }
    const handle = usernameFor(creatorHandle || '');
    if (handle && !validUsername(handle)) {
      throw new BadRequestException('Enter the creator handle as @username.');
    }
    const canonicalUrl = `https://www.instagram.com/reel/${shortcode}/`;
    const existingRows = await this._videoRepository.listVideos(organizationId);
    const existing = existingRows.find(
      (row: any) =>
        row.platform === 'instagram' &&
        (String(row.url).includes(`/${shortcode}`) || row.externalId === shortcode)
    );
    if (existing) {
      throw new BadRequestException(
        'That Reel is already in your Instagram feed or library.'
      );
    }
    const connection = await this.connection(organizationId);
    if (!connection) {
      throw new BadRequestException('Connect an Instagram account first.');
    }

    let resolved: {
      username: string;
      mediaId: string | null;
      views: number;
      likes: number;
      comments: number;
      caption: string;
      thumbnail: string;
      durationSeconds: number | null;
      ageDays: number | null;
    };
    if (handle) {
      const found = await this.findCreatorReel(
        connection.accountId,
        connection.token,
        handle,
        shortcode
      );
      if (!found) {
        throw new BadRequestException(
          `That Reel was not found in @${handle}'s latest 100 public Reels. Check the handle and link.`
        );
      }
      const views = Number(found.media.view_count);
      if (!Number.isFinite(views) || views <= 0) {
        throw new BadRequestException(
          'Instagram did not expose a view count for that Reel.'
        );
      }
      const timestamp = found.media.timestamp ? new Date(found.media.timestamp) : null;
      resolved = {
        username: found.username,
        mediaId: found.media.id || null,
        views,
        likes: Number(found.media.like_count) || 0,
        comments: Number(found.media.comments_count) || 0,
        caption: found.media.caption || '',
        thumbnail: found.media.thumbnail_url || '',
        durationSeconds: null,
        ageDays:
          timestamp && !Number.isNaN(timestamp.getTime())
            ? Math.max(0, Math.floor((Date.now() - timestamp.getTime()) / 86_400_000))
            : null,
      };
    } else {
      let embed;
      try {
        embed = await this.fetchPublicReel(shortcode);
      } catch (error) {
        this.logger.warn(
          `Instagram embed lookup for ${shortcode} failed: ${
            error instanceof Error ? error.message : 'unknown error'
          }`
        );
        throw new BadRequestException(
          'Instagram did not let us read that link directly. Enter the creator handle above and try again.'
        );
      }
      resolved = {
        username: embed.username,
        mediaId: null,
        views: embed.views,
        likes: embed.likes,
        comments: embed.comments,
        caption: embed.caption,
        thumbnail: embed.thumbnail,
        durationSeconds: embed.durationSeconds,
        ageDays: null,
      };
    }
    if (!resolved.thumbnail) {
      throw new BadRequestException(
        'Instagram did not return a thumbnail for that Reel.'
      );
    }

    let creator: Creator | null = null;
    try {
      creator = await this.competitorReels(
        connection.accountId,
        connection.token,
        resolved.username
      );
    } catch (error) {
      this.logger.warn(
        `Could not load the creator baseline for ${resolved.username}: ${
          error instanceof Error ? error.message : 'unknown error'
        }`
      );
    }
    const tracked = await this._videoRepository.listTracked(organizationId);
    const isTracked = tracked.some(
      (row: any) =>
        row.platform === 'instagram' &&
        String(row.externalId).toLowerCase() === resolved.username
    );
    if (!isTracked) {
      await this._videoRepository.trackChannel(
        organizationId,
        'instagram',
        resolved.username,
        resolved.username,
        `https://www.instagram.com/${resolved.username}/`,
        'worldwide'
      );
    }
    const outlierMultiple =
      creator && creator.medianViews > 0
        ? Number((resolved.views / creator.medianViews).toFixed(2))
        : null;
    const video = await this._videoRepository.importInstagramVideos(organizationId, [
      {
        researchId: null,
        platform: 'instagram',
        externalId: resolved.mediaId || shortcode,
        url: canonicalUrl,
        thumbnail: resolved.thumbnail,
        title: reelTitle(resolved.caption),
        creatorId: resolved.username,
        creatorName: resolved.username,
        creatorUrl: `https://www.instagram.com/${resolved.username}/`,
        views: resolved.views,
        likes: resolved.likes,
        comments: resolved.comments,
        engagementRate:
          resolved.views > 0
            ? Number(
                (
                  ((resolved.likes + resolved.comments) / resolved.views) *
                  100
                ).toFixed(2)
              )
            : null,
        lengthSeconds: resolved.durationSeconds,
        ageDays: resolved.ageDays,
        outlierMultiple,
        isOutlier:
          outlierMultiple !== null &&
          outlierMultiple >= 2 &&
          resolved.views >= 1000,
        formatName: null,
        whyItWorks: null,
        angle: null,
        hook: null,
        scriptBeats: [],
        description: resolved.caption,
      },
    ]);
    return {
      added: true,
      creatorName: resolved.username,
      views: resolved.views,
      outlierMultiple,
      url: canonicalUrl,
      count: video.count,
    };
  }

  async sync(organizationId: string) {
    const connection = await this.connection(organizationId);
    if (!connection) {
      return { connected: false, synced: 0, skipped: 0, accounts: 0 };
    }

    const tracked = (await this._videoRepository.listTracked(organizationId))
      .filter((row: any) => row.platform === 'instagram')
      .map((row: any) => usernameFor(row.externalId))
      .filter((username: string) => validUsername(username));

    if (!tracked.length) {
      return { connected: true, synced: 0, skipped: 0, accounts: 0, noTracked: true };
    }

    const creators: Creator[] = [];
    const failedAccounts: string[] = [];
    let skipped = 0;
    for (let index = 0; index < tracked.length; index += ACCOUNTS_PER_BATCH) {
      const batch = tracked.slice(index, index + ACCOUNTS_PER_BATCH);
      const results = await Promise.all(
        batch.map(async (username: string) => {
          try {
            return await this.competitorReels(
              connection.accountId,
              connection.token,
              username
            );
          } catch (error) {
            failedAccounts.push(username);
            this.logger.warn(
              `Instagram competitor ${username} could not be loaded: ${
                error instanceof Error ? error.message : 'unknown error'
              }`
            );
            return null;
          }
        })
      );
      for (const result of results) {
        if (result) creators.push(result);
        else skipped++;
      }
    }

    const videos = creators.flatMap((creator) =>
      creator.reels.map((reel) => {
        const views = Number(reel.view_count);
        const likes = Number(reel.like_count) || 0;
        const comments = Number(reel.comments_count) || 0;
        const timestamp = reel.timestamp ? new Date(reel.timestamp) : null;
        const ageDays =
          timestamp && !Number.isNaN(timestamp.getTime())
            ? Math.max(0, Math.floor((Date.now() - timestamp.getTime()) / 86_400_000))
            : null;
        const outlierMultiple =
          creator.medianViews > 0
            ? Number((views / creator.medianViews).toFixed(2))
            : null;
        return {
          researchId: null,
          platform: 'instagram',
          externalId: reel.id,
          url:
            canonicalReelUrl(reel.permalink) ||
            `https://www.instagram.com/${creator.username}/`,
          thumbnail: reel.thumbnail_url || '',
          title: reelTitle(reel.caption),
          creatorId: creator.username,
          creatorName: creator.username,
          creatorUrl: `https://www.instagram.com/${creator.username}/`,
          views,
          likes,
          comments,
          engagementRate:
            views > 0
              ? Number((((likes + comments) / views) * 100).toFixed(2))
              : null,
          lengthSeconds: null,
          ageDays,
          outlierMultiple,
          isOutlier: !!outlierMultiple && outlierMultiple >= 2 && views >= 1000,
          formatName: null,
          whyItWorks: null,
          angle: null,
          hook: null,
          scriptBeats: [],
          description: reel.caption || '',
        };
      })
    );

    await this._videoRepository.importInstagramVideos(organizationId, videos);
    return {
      connected: true,
      synced: videos.length,
      skipped,
      accounts: creators.length,
      failedAccounts,
      capturedAt: new Date().toISOString(),
    };
  }
}
