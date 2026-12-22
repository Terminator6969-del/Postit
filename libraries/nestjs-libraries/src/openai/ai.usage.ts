// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';

export type AiUsageContext = {
  organizationId?: string | null;
  action?: string | null;
  jobId?: string | null;
};

export type AiUsageEvent = AiUsageContext & {
  kind: 'text' | 'image';
  role?: string | null;
  model?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
  cachedInputTokens?: number | null;
  reasoningTokens?: number | null;
  imageCount?: number | null;
  inputImageCount?: number | null;
  costUsd?: number | null;
  costSource: string;
  rawUsage?: unknown;
};

type AiUsageRecorder = (event: AiUsageEvent) => Promise<void>;

const storage = new AsyncLocalStorage<AiUsageContext>();
let recorder: AiUsageRecorder | null = null;
const logger = new Logger('AiUsage');

export const getAiUsageContext = (): AiUsageContext =>
  storage.getStore() || {};

// Used after a credit has been reserved so the job id is the credit row id.
export function enterAiUsageContext(context: AiUsageContext): void {
  storage.enterWith(context);
}

export function withAiUsageContext<T>(
  context: AiUsageContext,
  callback: () => T
): T {
  return storage.run(
    { ...context, jobId: context.jobId || randomUUID() },
    callback
  );
}

export function setAiUsageRecorder(next: AiUsageRecorder): void {
  recorder = next;
}

// Measurement must never fail or delay a customer's AI call. The insert is
// started without awaiting it; a failed/unavailable sink is logged and dropped.
export function recordAiUsage(event: AiUsageEvent): void {
  const sink = recorder;
  if (!sink) return;
  try {
    const pending = sink(event);
    if (pending && typeof pending.then === 'function') {
      pending.catch((error) => logRecordError(event, error));
    }
  } catch (error) {
    logRecordError(event, error);
  }
}

function logRecordError(event: AiUsageEvent, error: unknown) {
  logger.warn(
    `Could not record AI usage for ${event.action || 'unknown action'}: ${
      error instanceof Error ? error.message : 'unknown error'
    }`
  );
}
