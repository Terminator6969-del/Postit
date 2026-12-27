// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { proxyActivities } from '@temporalio/workflow';
import type { VideoEffectActivity } from '@postitza/orchestrator/activities/video.effect.activity';

// The activity reports its own customer-facing failure and returns normally.
// This path only covers an unexpected throw, such as a worker being replaced.
const { renderVideoEffect, failVideoEffect } =
  proxyActivities<VideoEffectActivity>({
    startToCloseTimeout: '10 minute',
    taskQueue: 'video-effects',
    retry: {
      maximumAttempts: 2,
      initialInterval: '20 seconds',
      backoffCoefficient: 1,
    },
  });

export async function videoEffectWorkflow({ effectId }: { effectId: string }) {
  try {
    await renderVideoEffect({ effectId });
  } catch (error) {
    await failVideoEffect({ effectId });
  }
}
