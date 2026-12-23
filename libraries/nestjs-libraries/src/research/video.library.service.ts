// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Organization } from '@prisma/client';
import { ResearchRepository } from '@postitza/nestjs-libraries/database/prisma/research/research.repository';
import { ResearchVideoRepository } from '@postitza/nestjs-libraries/database/prisma/research/research.video.repository';
import { IntegrationService } from '@postitza/nestjs-libraries/database/prisma/integrations/integration.service';
import { RefreshIntegrationService } from '@postitza/nestjs-libraries/integrations/refresh.integration.service';
import {
  ResearchOutlier,
  ResearchReport,
  ResearchVideoRecord,
  VideoLibraryFilters,
  VideoLibrarySort,
  VideoFilterPreset,
} from '@postitza/nestjs-libraries/research/research.types';
import {
  getYoutubeVideoEvidence,
  medianBaseline,
  outlierMultiple,
  YoutubeResearchClient,
  YoutubeVideoEvidence,
} from './youtube.research.client';
import {
  AddResearchVideoDto,
  SaveVideoFilterDto,
} from '@postitza/nestjs-libraries/dtos/research/create.research.dto';

const PLATFORM_NAMES: Record<string, string> = {
  youtube: 'YouTube Shorts',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  facebook: 'Facebook',
};

const SORTS: VideoLibrarySort[] = [
  'outlier',
  'views',
  'engagement',
  'newest',
  'oldest',
];

function finiteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function normaliseVideoFilters(raw: any): VideoLibraryFilters {
  const channelInput = raw?.channels;
  const channels = Array.isArray(channelInput)
    ? channelInput.map(String)
    : typeof channelInput === 'string'
    ? channelInput.split(',').map((channel) => channel.trim()).filter(Boolean)
    : [];
  const sort = SORTS.includes(raw?.sort as VideoLibrarySort)
    ? (raw.sort as VideoLibrarySort)
    : 'outlier';
  return {
    q: String(raw?.q || '').trim().slice(0, 120),
    platform: String(raw?.platform || '').trim().slice(0, 40),
    channels: Array.from(new Set(channels)).slice(0, 60),
    minOutlier: finiteNumber(raw?.minOutlier),
    maxOutlier: finiteNumber(raw?.maxOutlier),
    minViews: finiteNumber(raw?.minViews),
    maxViews: finiteNumber(raw?.maxViews),
    minEngagement: finiteNumber(raw?.minEngagement),
    maxEngagement: finiteNumber(raw?.maxEngagement),
    months: finiteNumber(raw?.months),
    vault: raw?.vault === true || raw?.vault === 'true',
    sort,
    limit: Math.max(1, Math.min(2000, Math.round(finiteNumber(raw?.limit) || 200))),
  };
}

function youtubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\.|^m\./, '').toLowerCase();
    let id: string | null = null;
    if (host === 'youtu.be') {
      id = parsed.pathname.split('/').filter(Boolean)[0] || null;
    } else if (
      host === 'youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (['shorts', 'embed', 'live', 'watch'].includes(parts[0])) {
        id = parts[0] === 'watch' ? parsed.searchParams.get('v') : parts[1] || null;
      }
    }
    return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

@Injectable()
export class VideoLibraryService {
  private readonly logger = new Logger(VideoLibraryService.name);

  constructor(
    private readonly _repo: ResearchVideoRepository,
    private readonly _researchRepository: ResearchRepository,
    private readonly _youtube: YoutubeResearchClient,
    private readonly _integrationService: IntegrationService,
    private readonly _refreshIntegrationService: RefreshIntegrationService
  ) {}

  private toRecord(row: any): ResearchVideoRecord {
    return {
      id: row.id,
      researchId: row.researchId ?? null,
      platform: row.platform,
      externalId: row.externalId,
      url: row.url,
      thumbnail: row.thumbnail,
      title: row.title,
      creatorId: row.creatorId,
      creatorName: row.creatorName,
      creatorUrl: row.creatorUrl,
      views: row.views,
      likes: row.likes ?? null,
      comments: row.comments ?? null,
      engagementRate: row.engagementRate ?? null,
      lengthSeconds: row.lengthSeconds ?? null,
      ageDays: row.ageDays ?? null,
      outlierMultiple: row.outlierMultiple ?? null,
      isOutlier: row.isOutlier,
      formatName: row.formatName ?? null,
      whyItWorks: row.whyItWorks ?? null,
      angle: row.angle ?? null,
      hook: row.hook ?? null,
      scriptBeats: Array.isArray(row.scriptBeats) ? row.scriptBeats.map(String) : null,
      description: row.description ?? null,
      inVault: row.inVault,
      createdAt:
        row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    };
  }

  private fromReportOutlier(outlier: ResearchOutlier): Omit<
    ResearchVideoRecord,
    'id' | 'createdAt' | 'inVault'
  > {
    return {
      researchId: null,
      platform: 'youtube',
      externalId: outlier.id,
      url: outlier.url,
      thumbnail: `https://i.ytimg.com/vi/${outlier.id}/hq720.jpg`,
      title: outlier.title,
      creatorId: outlier.channelId,
      creatorName: outlier.channelTitle,
      creatorUrl: outlier.channelUrl,
      views: outlier.views,
      likes: outlier.likes ?? null,
      comments: outlier.comments ?? null,
      engagementRate: outlier.engagementRate ?? null,
      lengthSeconds: outlier.lengthSeconds ?? null,
      ageDays: outlier.ageDays ?? null,
      outlierMultiple: outlier.outlierMultiple ?? null,
      isOutlier: !!outlier.isOutlier,
      formatName: outlier.formatName || null,
      whyItWorks: outlier.whyItWorks || null,
      angle: outlier.angle || null,
      hook: outlier.hook || null,
      scriptBeats: outlier.scriptBeats || [],
      description: outlier.description ?? null,
    };
  }

  async ensureBackfill(organizationId: string) {
    const imported = await this._repo.importedResearchIds(organizationId);
    const runs = await this._researchRepository.list(organizationId);
    for (const run of runs) {
      if (imported.has(run.id)) continue;
      const report = run.report as unknown as ResearchReport;
      if (!report?.outliers?.length) continue;
      await this._repo.importVideos(
        organizationId,
        run.id,
        report.outliers.map((outlier) => this.fromReportOutlier(outlier))
      );
    }
  }

  async listVideos(
    organizationId: string,
    rawFilters: any,
    options?: { onlyCreators?: string[] }
  ) {
    await this.ensureBackfill(organizationId);
    const allVideos = (await this._repo.listVideos(organizationId)).map((video) =>
      this.toRecord(video)
    );
    const onlyCreators = options?.onlyCreators;
    const all = Array.isArray(onlyCreators)
      ? allVideos.filter((video) => onlyCreators.includes(video.creatorId))
      : allVideos;
    const filters = normaliseVideoFilters(rawFilters);
    const filtered = all.filter((video) => this.matches(video, filters, Date.now()));
    filtered.sort((a, b) => this.compare(a, b, filters.sort));

    const facetVideos = filters.platform
      ? all.filter((video) => video.platform === filters.platform)
      : all;
    const channelMap = new Map<string, { id: string; name: string; count: number }>();
    const platformMap = new Map<string, { id: string; name: string; count: number }>();
    for (const video of facetVideos) {
      const channel = channelMap.get(video.creatorId) || {
        id: video.creatorId,
        name: video.creatorName,
        count: 0,
      };
      channel.count++;
      channelMap.set(video.creatorId, channel);
      const platform = platformMap.get(video.platform) || {
        id: video.platform,
        name: PLATFORM_NAMES[video.platform] || video.platform,
        count: 0,
      };
      platform.count++;
      platformMap.set(video.platform, platform);
    }
    return {
      videos: filtered.slice(0, filters.limit),
      total: filtered.length,
      facets: {
        channels: Array.from(channelMap.values())
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
          .slice(0, 60),
        platforms: Array.from(platformMap.values()).sort(
          (a, b) => b.count - a.count || a.name.localeCompare(b.name)
        ),
      },
    };
  }

  async listTrackedInstagramVideos(
    organizationId: string,
    rawFilters: any
  ) {
    const tracked = await this._repo.listTracked(organizationId);
    const region = ['south_africa', 'africa', 'worldwide'].includes(
      String(rawFilters?.region || '')
    )
      ? String(rawFilters.region)
      : 'worldwide';
    const allowedRegions =
      region === 'south_africa'
        ? ['south_africa']
        : region === 'africa'
        ? ['south_africa', 'africa']
        : ['south_africa', 'africa', 'worldwide'];
    const creators = tracked
      .filter(
        (row: any) =>
          row.platform === 'instagram' &&
          allowedRegions.includes(String(row.region || 'south_africa'))
      )
      .map((row: any) => String(row.externalId).toLowerCase());
    return this.listVideos(
      organizationId,
      { ...rawFilters, platform: 'instagram' },
      { onlyCreators: creators }
    );
  }

  private matches(
    video: ResearchVideoRecord,
    filters: VideoLibraryFilters,
    now: number
  ) {
    const words = filters.q
      .toLowerCase()
      .split(/\s+/)
      .map((word) => word.trim())
      .filter(Boolean);
    if (words.length) {
      const haystack = [
        video.title,
        video.creatorName,
        video.formatName,
        video.hook,
        video.whyItWorks,
        video.angle,
        video.description,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!words.every((word) => haystack.includes(word))) return false;
    }
    if (filters.platform && video.platform !== filters.platform) return false;
    if (filters.channels.length && !filters.channels.includes(video.creatorId)) {
      return false;
    }
    if (filters.vault && !video.inVault) return false;
    if (filters.minOutlier !== null) {
      if (video.outlierMultiple === null || video.outlierMultiple < filters.minOutlier) {
        return false;
      }
    }
    if (filters.maxOutlier !== null) {
      if (video.outlierMultiple === null || video.outlierMultiple > filters.maxOutlier) {
        return false;
      }
    }
    if (filters.minViews !== null && video.views < filters.minViews) return false;
    if (filters.maxViews !== null && video.views > filters.maxViews) return false;
    const hasEngagementFilter =
      filters.minEngagement !== null || filters.maxEngagement !== null;
    if (hasEngagementFilter) {
      if (video.engagementRate === null) return false;
      if (
        filters.minEngagement !== null &&
        video.engagementRate < filters.minEngagement
      ) {
        return false;
      }
      if (
        filters.maxEngagement !== null &&
        video.engagementRate > filters.maxEngagement
      ) {
        return false;
      }
    }
    if (filters.months !== null) {
      if (video.ageDays === null || video.ageDays > filters.months * 30.44) return false;
    }
    void now;
    return true;
  }

  private compare(a: ResearchVideoRecord, b: ResearchVideoRecord, sort: VideoLibrarySort) {
    switch (sort) {
      case 'views':
        return b.views - a.views;
      case 'engagement':
        return (
          (b.engagementRate ?? -1) - (a.engagementRate ?? -1) ||
          b.views - a.views
        );
      case 'newest':
        return (a.ageDays ?? Infinity) - (b.ageDays ?? Infinity);
      case 'oldest':
        return (b.ageDays ?? -1) - (a.ageDays ?? -1);
      default:
        return (
          (b.outlierMultiple ?? -1) - (a.outlierMultiple ?? -1) ||
          b.views - a.views
        );
    }
  }

  async setVault(organizationId: string, id: string, inVault: boolean) {
    await this.ensureBackfill(organizationId);
    const video = await this._repo.setVault(organizationId, id, inVault);
    if (!video) throw new NotFoundException('Video not found');
    return this.toRecord(video);
  }

  async filters(organizationId: string): Promise<VideoFilterPreset[]> {
    const rows = await this._repo.listFilters(organizationId);
    return rows.map((row: any) => ({
      id: row.id,
      name: row.name,
      filters: normaliseVideoFilters(row.filters),
      createdAt:
        row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    }));
  }

  async saveFilter(organizationId: string, body: SaveVideoFilterDto) {
    return this._repo.createFilter(
      organizationId,
      body.name.trim().slice(0, 48),
      normaliseVideoFilters(body.filters)
    );
  }

  async deleteFilter(organizationId: string, id: string) {
    const result = await this._repo.deleteFilter(organizationId, id);
    if (!result.count) throw new NotFoundException('Saved filter not found');
    return { ok: true };
  }

  private async youtubeAccessToken(organizationId: string): Promise<string | null> {
    try {
      const list = await this._integrationService.getIntegrationsList(organizationId);
      const connected = list.find(
        (integration) =>
          integration.providerIdentifier === 'youtube' &&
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
      if (
        integration.tokenExpiration &&
        new Date(integration.tokenExpiration).getTime() <= Date.now() + 60_000
      ) {
        const refreshed = await this._refreshIntegrationService.refresh(
          integration,
          'Video library enrichment'
        );
        return refreshed && refreshed.accessToken ? refreshed.accessToken : null;
      }
      return integration.token;
    } catch (error) {
      this.logger.warn(
        `Could not get YouTube access token for video import: ${
          error instanceof Error ? error.message : 'unknown error'
        }`
      );
      return null;
    }
  }

  private async fetchSingleVideo(
    organizationId: string,
    id: string
  ): Promise<YoutubeVideoEvidence | null> {
    const token = await this.youtubeAccessToken(organizationId);
    if (token) {
      try {
        const [video] = await this._youtube.officialVideos([id], token);
        if (video) return video;
      } catch (error) {
        this.logger.warn(
          `Official stats failed while adding a video: ${
            error instanceof Error ? error.message : 'unknown error'
          }`
        );
      }
    }
    try {
      return await getYoutubeVideoEvidence(id);
    } catch {
      return null;
    }
  }

  async addYouTubeUrl(organization: Organization, body: AddResearchVideoDto) {
    const id = youtubeVideoId(body.url);
    if (!id) {
      throw new BadRequestException(
        'Paste a valid YouTube Short, watch link or youtu.be link.'
      );
    }
    const details = await this.fetchSingleVideo(organization.id, id);
    if (!details) {
      throw new BadRequestException(
        'YouTube did not return metadata for that video. Check the link or connect YouTube and try again.'
      );
    }
    const uploads = await this._youtube.channelRecents(details.channelId).catch(() => []);
    const baseline = medianBaseline(uploads, details.id);
    const multiple = outlierMultiple(details.views, baseline.baseline);
    const engagementRate =
      details.views > 0 && (details.likes !== null || details.comments !== null)
        ? Math.round(
            (((details.likes || 0) + (details.comments || 0)) / details.views) * 10000
          ) / 100
        : null;
    const video = await this._repo.addVideo(organization.id, {
      researchId: null,
      platform: 'youtube',
      externalId: details.id,
      url: `https://www.youtube.com/shorts/${details.id}`,
      thumbnail: `https://i.ytimg.com/vi/${details.id}/hq720.jpg`,
      title: details.title,
      creatorId: details.channelId,
      creatorName: details.channelTitle,
      creatorUrl: details.channelUrl,
      views: details.views,
      likes: details.likes,
      comments: details.comments,
      engagementRate,
      lengthSeconds: details.lengthSeconds,
      ageDays: details.ageDays,
      outlierMultiple: multiple,
      isOutlier: multiple !== null && multiple >= 2 && details.views >= 1000,
      formatName: null,
      whyItWorks: null,
      angle: null,
      hook: null,
      scriptBeats: [],
      description: details.description,
    });
    return this.toRecord(video);
  }
}
