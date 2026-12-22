import {
  AiUsageEvent,
  getAiUsageContext,
  recordAiUsage,
  setAiUsageRecorder,
  withAiUsageContext,
} from './ai.usage';

describe('AI usage context', () => {
  afterEach(() => {
    setAiUsageRecorder(async () => undefined);
  });

  it('carries organization, action and a job id through awaited work', async () => {
    const seen = await withAiUsageContext(
      { organizationId: 'org-1', action: 'ai_text' },
      async () => {
        await Promise.resolve();
        return getAiUsageContext();
      }
    );

    expect(seen.organizationId).toBe('org-1');
    expect(seen.action).toBe('ai_text');
    expect(seen.jobId).toBeTruthy();
  });

  it('records events and does not throw if the sink fails', async () => {
    const events: AiUsageEvent[] = [];
    setAiUsageRecorder(async (event) => {
      events.push(event);
    });
    recordAiUsage({
      kind: 'text',
      action: 'ai_text',
      model: 'meta/muse-ember-1.1',
      costUsd: 0.00000679,
      costSource: 'gateway_usage',
    });
    expect(events).toHaveLength(1);
    expect(events[0].costUsd).toBe(0.00000679);

    setAiUsageRecorder(async () => {
      throw new Error('database unavailable');
    });
    expect(() =>
      recordAiUsage({ kind: 'text', costSource: 'unavailable' })
    ).not.toThrow();
    await Promise.resolve();
  });
});
