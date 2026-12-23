// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Injectable, Logger } from '@nestjs/common';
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

const discoveryFields = (username: string) =>
  `business_discovery.username(${username}){id,username,followers_count,media_count,` +
  `media.limit(${REELS_PER_CREATOR}){id,caption,media_type,media_product_type,` +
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
          url: reel.permalink || `https://www.instagram.com/${creator.username}/`,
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
