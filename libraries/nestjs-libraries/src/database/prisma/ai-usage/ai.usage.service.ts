// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Injectable, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CREDIT_PRICES } from '@postitza/nestjs-libraries/services/payment/pricing.za';
import {
  AiUsageEvent,
  setAiUsageRecorder,
} from '@postitza/nestjs-libraries/openai/ai.usage';
import { AiUsageRepository } from './ai.usage.repository';

type UsageBucket = {
  action: string;
  calls: number;
  jobs: Set<string>;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cachedInputTokens: number;
  reasoningTokens: number;
  images: number;
  inputImages: number;
  costUsd: number;
  unpricedCalls: number;
  models: Set<string>;
};

const round = (value: number, places = 6) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

@Injectable()
export class AiUsageService implements OnModuleInit {
  constructor(private readonly _repository: AiUsageRepository) {}

  onModuleInit() {
    setAiUsageRecorder((event) => this.record(event));
  }

  private record(event: AiUsageEvent) {
    const rawUsage =
      event.rawUsage === undefined || event.rawUsage === null
        ? undefined
        : (event.rawUsage as Prisma.InputJsonValue);
    return this._repository
      .record({
        organizationId: event.organizationId || undefined,
        jobId: event.jobId || undefined,
        action: event.action || undefined,
        role: event.role || undefined,
        kind: event.kind,
        model: event.model || undefined,
        inputTokens: event.inputTokens ?? undefined,
        outputTokens: event.outputTokens ?? undefined,
        totalTokens: event.totalTokens ?? undefined,
        cachedInputTokens: event.cachedInputTokens ?? undefined,
        reasoningTokens: event.reasoningTokens ?? undefined,
        imageCount: event.imageCount ?? undefined,
        inputImageCount: event.inputImageCount ?? undefined,
        costUsd: event.costUsd ?? undefined,
        costSource: event.costSource,
        rawUsage,
      })
      .then(() => undefined);
  }

  async getSummary(params: { from: Date; to: Date }) {
    const rows = await this._repository.list(params.from, params.to);
    const truncated = rows.length > 50000;
    const events = truncated ? rows.slice(0, 50000) : rows;
    const buckets = new Map<string, UsageBucket>();

    for (const event of events) {
      const action = event.action || 'unattributed';
      let bucket = buckets.get(action);
      if (!bucket) {
        bucket = {
          action,
          calls: 0,
          jobs: new Set<string>(),
          inputTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          cachedInputTokens: 0,
          reasoningTokens: 0,
          images: 0,
          inputImages: 0,
          costUsd: 0,
          unpricedCalls: 0,
          models: new Set<string>(),
        };
        buckets.set(action, bucket);
      }
      bucket.calls += 1;
      if (event.jobId) bucket.jobs.add(event.jobId);
      if (event.model) bucket.models.add(event.model);
      bucket.inputTokens += event.inputTokens || 0;
      bucket.outputTokens += event.outputTokens || 0;
      bucket.totalTokens += event.totalTokens || 0;
      bucket.cachedInputTokens += event.cachedInputTokens || 0;
      bucket.reasoningTokens += event.reasoningTokens || 0;
      bucket.images += event.imageCount || 0;
      bucket.inputImages += event.inputImageCount || 0;
      if (event.costUsd === null) {
        bucket.unpricedCalls += 1;
      } else {
        bucket.costUsd += Number(event.costUsd);
      }
    }

    const byAction = Array.from(buckets.values())
      .map((bucket) => {
        const creditsPerJob = (CREDIT_PRICES as Record<string, number>)[
          bucket.action
        ] ?? null;
        return {
          action: bucket.action,
          calls: bucket.calls,
          jobs: bucket.jobs.size,
          models: Array.from(bucket.models),
          inputTokens: bucket.inputTokens,
          outputTokens: bucket.outputTokens,
          totalTokens: bucket.totalTokens,
          cachedInputTokens: bucket.cachedInputTokens,
          reasoningTokens: bucket.reasoningTokens,
          images: bucket.images,
          inputImages: bucket.inputImages,
          costUsd: round(bucket.costUsd),
          avgCostPerCallUsd: round(bucket.costUsd / bucket.calls),
          avgCostPerJobUsd: bucket.jobs.size
            ? round(bucket.costUsd / bucket.jobs.size)
            : null,
          unpricedCalls: bucket.unpricedCalls,
          creditsPerJob,
        };
      })
      .sort((a, b) => b.costUsd - a.costUsd);

    return {
      window: { from: params.from.toISOString(), to: params.to.toISOString() },
      currency: 'USD',
      events: events.length,
      truncated,
      jobs: new Set(events.map((event) => event.jobId).filter(Boolean)).size,
      totalCostUsd: round(
        events.reduce((sum, event) => sum + (event.costUsd === null ? 0 : Number(event.costUsd)), 0)
      ),
      unpricedCalls: events.filter((event) => event.costUsd === null).length,
      byAction,
    };
  }
}
