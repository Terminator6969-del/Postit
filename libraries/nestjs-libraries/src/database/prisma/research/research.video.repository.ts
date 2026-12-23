// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Injectable } from '@nestjs/common';
import { PrismaRepository } from '@postitza/nestjs-libraries/database/prisma/prisma.service';
import {
  ResearchVideoRecord,
  VideoLibraryFilters,
} from '@postitza/nestjs-libraries/research/research.types';

@Injectable()
export class ResearchVideoRepository {
  constructor(
    private _videos: PrismaRepository<'researchVideo'>,
    private _filters: PrismaRepository<'videoSavedFilter'>,
    private _tracked: PrismaRepository<'trackedChannel'>
  ) {}

  listVideos(organizationId: string) {
    return this._videos.model.researchVideo.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 2000,
    });
  }

  getVideoById(organizationId: string, id: string) {
    return this._videos.model.researchVideo.findFirst({
      where: { id, organizationId },
    });
  }

  updateVideoAnalysis(
    organizationId: string,
    id: string,
    data: {
      transcript: string | null;
      analysis: any;
      analyzedAt: Date;
      hook: string | null;
      angle: string | null;
      formatName: string | null;
      whyItWorks: string | null;
      scriptBeats: any;
    }
  ) {
    return this._videos.model.researchVideo.updateMany({
      where: { id, organizationId },
      data: {
        transcript: data.transcript,
        analysis: data.analysis,
        analyzedAt: data.analyzedAt,
        hook: data.hook,
        angle: data.angle,
        formatName: data.formatName,
        whyItWorks: data.whyItWorks,
        scriptBeats: data.scriptBeats,
      },
    });
  }

  saveVideoScript(
    organizationId: string,
    id: string,
    script: any,
    generatedAt: Date
  ) {
    return this._videos.model.researchVideo.updateMany({
      where: { id, organizationId },
      data: {
        script,
        scriptGeneratedAt: generatedAt,
      },
    });
  }

  async importedResearchIds(organizationId: string) {
    const rows = await this._videos.model.researchVideo.findMany({
      where: { organizationId, researchId: { not: null } },
      distinct: ['researchId'],
      select: { researchId: true },
    });
    return new Set(rows.map((row) => row.researchId).filter(Boolean) as string[]);
  }

  importVideos(
    organizationId: string,
    researchId: string,
    videos: (Omit<ResearchVideoRecord, 'id' | 'createdAt' | 'inVault'> & {
      inVault?: boolean;
    })[]
  ) {
    if (!videos.length) return Promise.resolve({ count: 0 });
    return Promise.all(
      videos.map((video) => {
        const scriptBeats = (video.scriptBeats || []) as unknown as any;
        return this._videos.model.researchVideo.upsert({
          where: {
            organizationId_platform_externalId: {
              organizationId,
              platform: video.platform,
              externalId: video.externalId,
            },
          },
          update: {
            researchId,
            url: video.url,
            thumbnail: video.thumbnail,
            title: video.title,
            creatorId: video.creatorId,
            creatorName: video.creatorName,
            creatorUrl: video.creatorUrl,
            views: video.views,
            likes: video.likes,
            comments: video.comments,
            engagementRate: video.engagementRate,
            lengthSeconds: video.lengthSeconds,
            ageDays: video.ageDays,
            outlierMultiple: video.outlierMultiple,
            isOutlier: video.isOutlier,
            formatName: video.formatName,
            whyItWorks: video.whyItWorks,
            angle: video.angle,
            hook: video.hook,
            scriptBeats,
            description: video.description,
          },
          create: {
            ...video,
            organizationId,
            researchId,
            scriptBeats,
          } as any,
        });
      })
    ).then((rows) => ({ count: rows.length }));
  }

  async setVault(organizationId: string, id: string, inVault: boolean) {
    const result = await this._videos.model.researchVideo.updateMany({
      where: { id, organizationId },
      data: { inVault },
    });
    if (!result.count) return null;
    return this._videos.model.researchVideo.findFirst({
      where: { id, organizationId },
    });
  }

  findVideo(organizationId: string, platform: string, externalId: string) {
    return this._videos.model.researchVideo.findUnique({
      where: {
        organizationId_platform_externalId: {
          organizationId,
          platform,
          externalId,
        },
      },
    });
  }

  async addVideo(
    organizationId: string,
    video: Omit<ResearchVideoRecord, 'id' | 'createdAt' | 'inVault'> & {
      inVault?: boolean;
    }
  ) {
    return this._videos.model.researchVideo.upsert({
      where: {
        organizationId_platform_externalId: {
          organizationId,
          platform: video.platform,
          externalId: video.externalId,
        },
      },
      update: {
        thumbnail: video.thumbnail,
        title: video.title,
        views: video.views,
        likes: video.likes,
        comments: video.comments,
        engagementRate: video.engagementRate,
        lengthSeconds: video.lengthSeconds,
        ageDays: video.ageDays,
        outlierMultiple: video.outlierMultiple,
        isOutlier: video.isOutlier,
        description: video.description,
        scriptBeats: (video.scriptBeats || []) as unknown as any,
      },
      create: {
        ...video,
        organizationId,
        scriptBeats: (video.scriptBeats || []) as unknown as any,
      } as any,
    });
  }

  async importInstagramVideos(
    organizationId: string,
    videos: (Omit<ResearchVideoRecord, 'id' | 'createdAt' | 'inVault'> & {
      inVault?: boolean;
    })[]
  ) {
    if (!videos.length) return { count: 0 };
    const rows = await Promise.all(
      videos.map(async (video) => {
        const scriptBeats = (video.scriptBeats || []) as unknown as any;
        const existingByUrl = await this._videos.model.researchVideo.findFirst({
          where: {
            organizationId,
            platform: video.platform,
            url: video.url,
          },
          select: { id: true },
        });
        if (existingByUrl) {
          return this._videos.model.researchVideo.update({
            where: { id: existingByUrl.id },
            data: {
              externalId: video.externalId,
              url: video.url,
              thumbnail: video.thumbnail,
              title: video.title,
              creatorId: video.creatorId,
              creatorName: video.creatorName,
              creatorUrl: video.creatorUrl,
              views: video.views,
              likes: video.likes,
              comments: video.comments,
              engagementRate: video.engagementRate,
              lengthSeconds: video.lengthSeconds,
              ageDays: video.ageDays,
              outlierMultiple: video.outlierMultiple,
              isOutlier: video.isOutlier,
              formatName: video.formatName,
              whyItWorks: video.whyItWorks,
              angle: video.angle,
              hook: video.hook,
              scriptBeats,
              description: video.description,
            },
          });
        }
        return this._videos.model.researchVideo.upsert({
          where: {
            organizationId_platform_externalId: {
              organizationId,
              platform: video.platform,
              externalId: video.externalId,
            },
          },
          update: {
            url: video.url,
            thumbnail: video.thumbnail,
            title: video.title,
            creatorId: video.creatorId,
            creatorName: video.creatorName,
            creatorUrl: video.creatorUrl,
            views: video.views,
            likes: video.likes,
            comments: video.comments,
            engagementRate: video.engagementRate,
            lengthSeconds: video.lengthSeconds,
            ageDays: video.ageDays,
            outlierMultiple: video.outlierMultiple,
            isOutlier: video.isOutlier,
            formatName: video.formatName,
            whyItWorks: video.whyItWorks,
            angle: video.angle,
            hook: video.hook,
            scriptBeats,
            description: video.description,
          },
          create: {
            ...video,
            organizationId,
            scriptBeats,
          } as any,
        });
      })
    );
    return { count: rows.length };
  }

  listFilters(organizationId: string) {
    return this._filters.model.videoSavedFilter.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  createFilter(organizationId: string, name: string, filters: VideoLibraryFilters) {
    return this._filters.model.videoSavedFilter.create({
      data: {
        organizationId,
        name,
        filters: filters as unknown as any,
      },
    });
  }

  async deleteFilter(organizationId: string, id: string) {
    return this._filters.model.videoSavedFilter.deleteMany({
      where: { id, organizationId },
    });
  }

  listTracked(organizationId: string) {
    return this._tracked.model.trackedChannel.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  trackChannel(
    organizationId: string,
    platform: string,
    externalId: string,
    name: string,
    url: string,
    region?: string
  ) {
    return this._tracked.model.trackedChannel.upsert({
      where: {
        organizationId_platform_externalId: {
          organizationId,
          platform,
          externalId,
        },
      },
      update: { name, url, ...(region ? { region } : {}) },
      create: {
        organizationId,
        platform,
        externalId,
        name,
        url,
        ...(region ? { region } : {}),
      },
    });
  }

  untrackChannel(organizationId: string, platform: string, externalId: string) {
    return this._tracked.model.trackedChannel.deleteMany({
      where: { organizationId, platform, externalId },
    });
  }
}
