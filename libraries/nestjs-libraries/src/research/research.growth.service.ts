// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Organization } from '@prisma/client';
import { zodResponseFormat } from 'openai/helpers/zod';
import { z } from 'zod';
import { aiParse, hasAiApiKey } from '@postitza/nestjs-libraries/openai/ai.config';
import { ResearchRepository } from '@postitza/nestjs-libraries/database/prisma/research/research.repository';
import { ResearchVideoRepository } from '@postitza/nestjs-libraries/database/prisma/research/research.video.repository';
import { SubscriptionService } from '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { GenerateHooksDto, TrackChannelDto } from '@postitza/nestjs-libraries/dtos/research/create.research.dto';
import {
  ChannelDiscoveryResponse,
  ChannelSummary,
  HookTemplate,
  HooksResponse,
  ProvenHook,
  ResearchReport,
  ResearchVideoRecord,
} from '@postitza/nestjs-libraries/research/research.types';
import { VideoLibraryService } from './video.library.service';

const HookBatchSchema = z.object({
  hooks: z.array(
    z.object({
      text: z.string(),
      style: z.string(),
      sourceFormat: z.string(),
      whyItWorks: z.string(),
    })
  ),
});

const CHANNEL_SORTS = ['signal', 'views', 'multiple', 'engagement'] as const;

@Injectable()
export class ResearchGrowthService {
  constructor(
    private readonly _videoLibrary: VideoLibraryService,
    private readonly _videoRepository: ResearchVideoRepository,
    private readonly _researchRepository: ResearchRepository,
    private readonly _subscriptionService: SubscriptionService
  ) {}

  async listChannels(organizationId: string, raw: any): Promise<ChannelDiscoveryResponse> {
    const library = await this._videoLibrary.listVideos(organizationId, { limit: 500 });
    const tracked = await this._videoRepository.listTracked(organizationId);
    const trackedByKey = new Map(
      tracked.map((row: any) => [`${row.platform}:${row.externalId}`, row])
    );
    const q = String(raw?.q || '').trim().toLowerCase();
    const platform = String(raw?.platform || '');
    const sort = CHANNEL_SORTS.includes(raw?.sort) ? raw.sort : 'signal';

    const grouped = new Map<string, ChannelSummary>();
    for (const video of library.videos) {
      if (platform && video.platform !== platform) continue;
      const key = `${video.platform}:${video.creatorId}`;
      let channel = grouped.get(key);
      if (!channel) {
        channel = {
          id: video.creatorId,
          name: video.creatorName,
          url: video.creatorUrl,
          platform: video.platform,
          videoCount: 0,
          outlierCount: 0,
          totalViews: 0,
          bestOutlierMultiple: null,
          averageEngagement: null,
          topVideo: null,
          isTracked: trackedByKey.has(key),
          region: trackedByKey.get(key)?.region || null,
        };
        grouped.set(key, channel);
      }
      channel.videoCount++;
      channel.totalViews += video.views;
      if (video.isOutlier) channel.outlierCount++;
      if (
        video.outlierMultiple !== null &&
        (channel.bestOutlierMultiple === null ||
          video.outlierMultiple > channel.bestOutlierMultiple)
      ) {
        channel.bestOutlierMultiple = video.outlierMultiple;
      }
      if (
        !channel.topVideo ||
        (video.outlierMultiple ?? -1) > (channel.topVideo.outlierMultiple ?? -1)
      ) {
        channel.topVideo = {
          id: video.id,
          title: video.title,
          url: video.url,
          thumbnail: video.thumbnail,
          views: video.views,
          outlierMultiple: video.outlierMultiple,
          hook: video.hook,
          formatName: video.formatName,
        };
      }
    }

    const engagementBuckets = new Map<string, number[]>();
    for (const video of library.videos) {
      if (video.engagementRate === null) continue;
      const key = `${video.platform}:${video.creatorId}`;
      const bucket = engagementBuckets.get(key) || [];
      bucket.push(video.engagementRate);
      engagementBuckets.set(key, bucket);
    }
    const channels = Array.from(grouped.values())
      .map((channel) => {
        const bucket =
          engagementBuckets.get(`${channel.platform}:${channel.id}`) || [];
        return {
          ...channel,
          averageEngagement: bucket.length
            ? Math.round((bucket.reduce((sum, value) => sum + value, 0) / bucket.length) * 100) / 100
            : null,
        };
      })
      .filter((channel) => {
        if (!q) return true;
        return (
          channel.name.toLowerCase().includes(q) ||
          (channel.topVideo?.title || '').toLowerCase().includes(q)
        );
      });

    channels.sort((a, b) => {
      if (sort === 'views') return b.totalViews - a.totalViews;
      if (sort === 'multiple') return (b.bestOutlierMultiple ?? -1) - (a.bestOutlierMultiple ?? -1);
      if (sort === 'engagement') return (b.averageEngagement ?? -1) - (a.averageEngagement ?? -1);
      return (
        b.outlierCount - a.outlierCount ||
        (b.bestOutlierMultiple ?? -1) - (a.bestOutlierMultiple ?? -1) ||
        b.totalViews - a.totalViews
      );
    });

    return { channels, total: channels.length, trackedCount: tracked.length };
  }

  async setTracked(organizationId: string, dto: TrackChannelDto) {
    if (!['youtube', 'tiktok', 'instagram'].includes(dto.platform)) {
      throw new BadRequestException('That channel platform is not supported.');
    }
    let url: URL;
    try {
      url = new URL(dto.url);
      if (url.protocol !== 'https:') throw new Error('https required');
    } catch {
      throw new BadRequestException('Channel URL must be a valid https URL.');
    }
    if (!dto.tracked) {
      await this._videoRepository.untrackChannel(organizationId, dto.platform, dto.externalId);
      return { tracked: false };
    }
    const row = dto.region
      ? await this._videoRepository.trackChannel(
          organizationId,
          dto.platform,
          dto.externalId,
          dto.name,
          url.toString(),
          dto.region
        )
      : await this._videoRepository.trackChannel(
          organizationId,
          dto.platform,
          dto.externalId,
          dto.name,
          url.toString()
        );
    return { tracked: true, id: row.id };
  }

  async getHooks(organizationId: string): Promise<HooksResponse> {
    const library = await this._videoLibrary.listVideos(organizationId, { limit: 500 });
    const hooks: ProvenHook[] = library.videos
      .filter((video) => video.hook?.trim())
      .map((video) => ({
        id: video.id,
        text: video.hook!.trim(),
        title: video.title,
        creatorName: video.creatorName,
        platform: video.platform,
        url: video.url,
        thumbnail: video.thumbnail,
        views: video.views,
        outlierMultiple: video.outlierMultiple,
        engagementRate: video.engagementRate,
        formatName: video.formatName,
        whyItWorks: video.whyItWorks,
        angle: video.angle,
      }))
      .sort(
        (a, b) =>
          (b.outlierMultiple ?? -1) - (a.outlierMultiple ?? -1) || b.views - a.views
      );

    const runs = await this._researchRepository.list(organizationId);
    const videoById = new Map(library.videos.map((video) => [video.externalId, video]));
    const templateMap = new Map<string, HookTemplate>();
    let latestBrief: ResearchReport['brief'] | null = null;
    for (const run of runs) {
      const report = run.report as unknown as ResearchReport;
      if (!latestBrief && report?.brief) latestBrief = report.brief;
      for (const format of report?.provenFormats || []) {
        if (!format.hookFormula || !format.name) continue;
        const ids = format.evidenceVideoIds || [];
        const examples = ids
          .map((id) => videoById.get(id))
          .filter(Boolean) as ResearchVideoRecord[];
        const views = examples.reduce((sum, video) => sum + video.views, 0);
        const best = examples.reduce(
          (max, video) => Math.max(max, video.outlierMultiple ?? 0),
          0
        );
        const key = `${format.name.toLowerCase()}::${format.hookFormula.toLowerCase()}`;
        const next: HookTemplate = {
          id: `${run.id}:${format.id}`,
          name: format.name,
          formula: format.hookFormula,
          whyItWorks: format.whyItWorks,
          evidenceCount: ids.length,
          totalViews: views,
          bestMultiple: best || null,
          sourceRunId: run.id,
        };
        const existing = templateMap.get(key);
        if (!existing || next.totalViews > existing.totalViews) templateMap.set(key, next);
      }
    }
    for (const video of library.videos) {
      const analysis = video.analysis;
      if (!analysis?.hookFormula || !analysis.storytellingFormat) continue;
      const key = `${analysis.storytellingFormat.toLowerCase()}::${analysis.hookFormula.toLowerCase()}`;
      const existing = templateMap.get(key);
      if (existing) {
        existing.evidenceCount += 1;
        existing.totalViews += video.views;
        existing.bestMultiple = Math.max(
          existing.bestMultiple ?? 0,
          video.outlierMultiple ?? 0
        );
      } else {
        templateMap.set(key, {
          id: `video:${video.id}`,
          name: analysis.storytellingFormat,
          formula: analysis.hookFormula,
          whyItWorks: analysis.whyItWorks,
          evidenceCount: 1,
          totalViews: video.views,
          bestMultiple: video.outlierMultiple,
          sourceRunId: `video:${video.id}`,
        });
      }
    }
    const templates = Array.from(templateMap.values()).sort(
      (a, b) =>
        (b.bestMultiple ?? -1) - (a.bestMultiple ?? -1) ||
        b.totalViews - a.totalViews
    );
    return {
      hooks,
      templates,
      context: latestBrief
        ? {
            brandName: latestBrief.brandName,
            niche: latestBrief.niche,
            audience: latestBrief.audience,
            offer: latestBrief.offer,
          }
        : null,
    };
  }

  async generateHooks(organization: Organization, dto: GenerateHooksDto) {
    if (!hasAiApiKey('draft')) {
      throw new ServiceUnavailableException('Hook generation is not configured.');
    }
    const proof = await this.getHooks(organization.id);
    if (!proof.templates.length) {
      throw new BadRequestException(
        'Analyze a few Instagram Reels first so hooks can draw on proven formats.'
      );
    }
    const charge = await this._subscriptionService.chargeAction(
      organization,
      'hook_generate'
    );
    try {
      const formats = proof.templates.slice(0, 10);
      const examples = proof.hooks.slice(0, 8);
      const topic =
        dto.topic?.trim() ||
        `the next short for ${proof.context?.brandName || proof.context?.niche || 'this business'}`;
      const response = await aiParse('draft', {
        messages: [
          {
            role: 'system',
            content: `You are a short-form hook writer. Write exactly 20 original spoken opening lines for a South African business video.

Use the supplied proven formats as structural inspiration. Do not copy source wording verbatim. Do not invent figures, awards, guarantees, medical claims, customer results or personal stories. If there is no proof for a claim, write a curiosity or instructional hook instead.

Every hook:
- must be a natural first sentence a person could say on camera
- should be 8-24 words, under 180 characters
- needs a clear viewer promise or tension
- should fit the topic and business context
- must not start with "Hook:" or include markdown/quotes

Return 20 varied hooks across styles such as curiosity, direct problem, contrarian, mistake reveal, checklist promise, and behind-the-scenes. sourceFormat must exactly match one supplied format name. style is a short label. whyItWorks is one sentence explaining the psychological mechanism. Write in South African English.`,
          },
          {
            role: 'user',
            content: [
              `BUSINESS: ${proof.context?.brandName || 'the business'}`,
              `NICHE: ${proof.context?.niche || 'unspecified'}`,
              `AUDIENCE: ${proof.context?.audience || 'unspecified'}`,
              `OFFER: ${proof.context?.offer || 'unspecified'}`,
              `TOPIC FOR THIS VIDEO: ${topic}`,
              '',
              'PROVEN HOOK FORMULAS (use every formula; you may use some twice):',
              ...formats.map((format) => `- ${format.name}: ${format.formula} — ${format.whyItWorks}`),
              '',
              'EXISTING WINNING HOOKS FOR INSPIRATION ONLY (do not copy):',
              ...examples.map((hook) => `- ${hook.text}`),
            ].join('\n'),
          },
        ],
        response_format: zodResponseFormat(HookBatchSchema, 'hook_batch'),
      });
      const parsed = response.choices?.[0]?.message?.parsed as
        | z.infer<typeof HookBatchSchema>
        | undefined;
      const seen = new Set<string>();
      const hooks = (parsed?.hooks || [])
        .map((hook) => ({
          text: String(hook.text || '').trim().slice(0, 240),
          style: String(hook.style || '').trim().slice(0, 60),
          sourceFormat: String(hook.sourceFormat || '').trim().slice(0, 120),
          whyItWorks: String(hook.whyItWorks || '').trim().slice(0, 280),
        }))
        .filter((hook) => {
          const key = hook.text.toLowerCase();
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .slice(0, 20);
      if (!hooks.length) {
        throw new ServiceUnavailableException('The hook writer did not return usable hooks.');
      }
      return {
        hooks,
        generatedAt: new Date().toISOString(),
        topic,
      };
    } catch (error) {
      await this._subscriptionService.refundAction(organization.id, charge);
      throw error;
    }
  }
}
