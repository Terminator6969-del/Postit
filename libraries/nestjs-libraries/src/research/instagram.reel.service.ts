// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Injectable, Logger } from '@nestjs/common';
import { IntegrationService } from '@postitza/nestjs-libraries/database/prisma/integrations/integration.service';
import { RefreshIntegrationService } from '@postitza/nestjs-libraries/integrations/refresh.integration.service';
import { ResearchVideoRepository } from '@postitza/nestjs-libraries/database/prisma/research/research.video.repository';

const GRAPH_VERSION = 'v25.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;
const MEDIA_FIELDS =
  'id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,username,like_count,comments_count';

type InstagramMedia = {
  id: string;
  caption?: string;
  media_type?: string;
  media_product_type?: string;
  permalink?: string;
  thumbnail_url?: string;
  media_url?: string;
  timestamp?: string;
  username?: string;
  like_count?: number;
  comments_count?: number;
};

type InstagramInsights = {
  views?: number;
  reach?: number;
  saved?: number;
  likes?: number;
  comments?: number;
  shares?: number;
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
    const username = integration.profile || integration.name;
    return {
      token,
      accountId: integration.internalId,
      username,
      accountUrl: `https://www.instagram.com/${String(username).replace(/^@/, '')}/`,
    };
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

  private async listMedia(accountId: string, token: string): Promise<InstagramMedia[]> {
    const videos: InstagramMedia[] = [];
    let url: string | null =
      `${GRAPH_BASE}/${encodeURIComponent(accountId)}/media?fields=${MEDIA_FIELDS}` +
      `&limit=50&access_token=${encodeURIComponent(token)}`;
    for (let page = 0; page < 4 && url; page++) {
      const data = await this.graph(url);
      videos.push(...(data.data || []));
      url = data.paging?.next || null;
    }
    return videos;
  }

  private async insights(mediaId: string, token: string): Promise<InstagramInsights> {
    try {
      const data = await this.graph(
        `${GRAPH_BASE}/${encodeURIComponent(mediaId)}/insights?metric=views,reach,saved,likes,comments,shares` +
          `&access_token=${encodeURIComponent(token)}`
      );
      const values: InstagramInsights = {};
      for (const metric of data.data || []) {
        const value = metric?.values?.[0]?.value;
        if (typeof value === 'number') {
          (values as any)[metric.name] = value;
        }
      }
      return values;
    } catch (error) {
      this.logger.warn(
        `Instagram insights unavailable for ${mediaId}: ${
          error instanceof Error ? error.message : 'unknown error'
        }`
      );
      return {};
    }
  }

  async sync(organizationId: string) {
    const connection = await this.connection(organizationId);
    if (!connection) {
      return { connected: false, synced: 0, skipped: 0 };
    }

    const media = await this.listMedia(connection.accountId, connection.token);
    const reels = media.filter(
      (item) => item.media_product_type === 'REELS' || item.media_type === 'VIDEO'
    );
    const details = await Promise.all(
      reels.map(async (reel) => {
        const stats = await this.insights(reel.id, connection.token);
        const views = stats.views;
        if (typeof views !== 'number' || views <= 0) return null;
        const likes = stats.likes ?? reel.like_count ?? null;
        const comments = stats.comments ?? reel.comments_count ?? null;
        const timestamp = reel.timestamp ? new Date(reel.timestamp) : null;
        const ageDays =
          timestamp && !Number.isNaN(timestamp.getTime())
            ? Math.max(0, Math.floor((Date.now() - timestamp.getTime()) / 86_400_000))
            : null;
        const line =
          (reel.caption || '')
            .split(/\r?\n/)
            .map((value) => value.trim())
            .find(Boolean) || 'Instagram Reel';
        return {
          title: line.length > 100 ? `${line.slice(0, 99).trimEnd()}…` : line,
          caption: reel.caption || '',
          externalId: reel.id,
          url: reel.permalink || connection.accountUrl,
          thumbnail: reel.thumbnail_url || reel.media_url || '',
          createdAt: reel.timestamp || null,
          ageDays,
          views,
          likes,
          comments,
          engagementRate:
            views > 0 ? Number((((likes || 0) + (comments || 0)) / views * 100).toFixed(2)) : null,
          username: reel.username || connection.username,
        };
      })
    );
    const usable = details.filter(Boolean) as NonNullable<(typeof details)[number]>[];
    const sortedViews = usable.map((item) => item.views).sort((a, b) => a - b);
    const mid = Math.floor(sortedViews.length / 2);
    const medianViews = sortedViews.length
      ? sortedViews.length % 2
        ? sortedViews[mid]
        : (sortedViews[mid - 1] + sortedViews[mid]) / 2
      : 0;

    const videos = usable.map((item) => {
      const outlierMultiple =
        medianViews > 0 ? Number((item.views / medianViews).toFixed(2)) : null;
      return {
        researchId: null,
        platform: 'instagram',
        externalId: item.externalId,
        url: item.url,
        thumbnail: item.thumbnail,
        title: item.title,
        creatorId: connection.accountId,
        creatorName: item.username,
        creatorUrl: connection.accountUrl,
        views: item.views,
        likes: item.likes,
        comments: item.comments,
        engagementRate: item.engagementRate,
        lengthSeconds: null,
        ageDays: item.ageDays,
        outlierMultiple,
        isOutlier: !!outlierMultiple && outlierMultiple >= 2 && item.views >= 1000,
        formatName: null,
        whyItWorks: null,
        angle: null,
        hook: null,
        scriptBeats: [],
        description: item.caption,
      };
    });

    await this._videoRepository.importInstagramVideos(organizationId, videos);
    return {
      connected: true,
      synced: videos.length,
      skipped: reels.length - videos.length,
      account: connection.username,
      medianViews,
      capturedAt: new Date().toISOString(),
    };
  }
}
