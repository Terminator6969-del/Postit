// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Injectable } from '@nestjs/common';
import { PrismaRepository } from '@postitza/nestjs-libraries/database/prisma/prisma.service';
import { NormalizedVideoEffect } from '@postitza/nestjs-libraries/media/video.effects';

export const videoEffectSelect = {
  id: true,
  organizationId: true,
  sourceMediaId: true,
  outputMediaId: true,
  type: true,
  startSeconds: true,
  durationSeconds: true,
  text: true,
  position: true,
  status: true,
  error: true,
  createdAt: true,
  updatedAt: true,
  startedAt: true,
  completedAt: true,
} as const;

@Injectable()
export class VideoEffectsRepository {
  constructor(private _prisma: PrismaRepository<'videoEffect'>) {}

  create(
    organizationId: string,
    sourceMediaId: string,
    effect: NormalizedVideoEffect
  ) {
    return this._prisma.model.videoEffect.create({
      data: {
        organizationId,
        sourceMediaId,
        type: effect.type,
        startSeconds: effect.startSeconds,
        durationSeconds: effect.durationSeconds,
        text: effect.text,
        position: effect.position,
      },
      select: videoEffectSelect,
    });
  }

  getById(id: string) {
    return this._prisma.model.videoEffect.findUnique({
      where: { id },
      select: videoEffectSelect,
    });
  }

  getForOrg(organizationId: string, id: string) {
    return this._prisma.model.videoEffect.findFirst({
      where: { id, organizationId },
      select: videoEffectSelect,
    });
  }

  // The activity can be retried after a worker restart, so a record that is
  // already rendering may be claimed again. A finished record is never touched.
  startRendering(id: string) {
    return this._prisma.model.videoEffect.updateMany({
      where: { id, status: { in: ['queued', 'rendering'] } },
      data: { status: 'rendering', startedAt: new Date(), error: null },
    });
  }

  // Saved immediately after the output media row is created. If the activity is
  // retried before complete() commits, this is the pointer it resumes from
  // instead of rendering and storing a second copy.
  recordOutput(id: string, outputMediaId: string) {
    return this._prisma.model.videoEffect.updateMany({
      where: { id, status: 'rendering', outputMediaId: null },
      data: { outputMediaId },
    });
  }

  complete(id: string, outputMediaId: string) {
    return this._prisma.model.videoEffect.updateMany({
      where: { id, status: 'rendering' },
      data: {
        status: 'completed',
        outputMediaId,
        error: null,
        completedAt: new Date(),
      },
    });
  }

  fail(id: string, error: string) {
    return this._prisma.model.videoEffect.updateMany({
      where: { id, status: { in: ['queued', 'rendering'] } },
      data: {
        status: 'failed',
        error: error.slice(0, 1000),
        completedAt: new Date(),
      },
    });
  }

  countCreatedSince(organizationId: string, since: Date) {
    return this._prisma.model.videoEffect.count({
      where: { organizationId, createdAt: { gte: since } },
    });
  }
}
