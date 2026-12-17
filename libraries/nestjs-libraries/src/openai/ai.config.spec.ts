import {
  aiBaseUrl,
  fallbackFor,
  fallbackReasoningFor,
  imageProviderOptionsFor,
  modelFor,
  reasoningFor,
} from './ai.config';

describe('AI model configuration', () => {
  const env = { ...process.env };

  beforeEach(() => {
    for (const key of Object.keys(process.env)) {
      if (key.startsWith('AI_')) delete process.env[key];
    }
  });

  afterEach(() => {
    process.env = { ...env };
  });

  it('ships Ember as the standard model and Terra as the backup', () => {
    expect(modelFor('draft')).toBe('muse-ember-1.1');
    expect(modelFor('fast')).toBe('muse-ember-1.1');
    expect(modelFor('agent')).toBe('muse-ember-1.1');
    expect(fallbackFor('draft')).toBe('gpt-6.1-terra');
    // The backup thinks harder: quality over speed when it is needed.
    expect(fallbackReasoningFor('draft')).toBe('high');
    // No reasoning is sent to the primary unless configured.
    expect(reasoningFor('draft')).toBeUndefined();
  });

  it('keeps image generation in its own family', () => {
    expect(modelFor('image')).toBe('MAI-Image-2.7-Flash');
    // A chat fallback would be useless for an image call.
    expect(fallbackFor('image')).toBe('FLUX 3.1 Image (Fast)');

    // A deployment-wide text fallback must not leak into the image role.
    process.env.AI_MODEL_FALLBACK = 'gpt-6.2-sol';
    expect(fallbackFor('draft')).toBe('gpt-6.2-sol');
    expect(fallbackFor('image')).toBe('FLUX 3.1 Image (Fast)');
  });

  it('lets each role be overridden independently', () => {
    process.env.AI_MODEL_DRAFT = 'gpt-6.2-sol';
    process.env.AI_MODEL_FAST = 'gpt-6.2-luna';

    expect(modelFor('draft')).toBe('gpt-6.2-sol');
    expect(modelFor('fast')).toBe('gpt-6.2-luna');
    // Unset roles keep the standard model instead of inheriting a neighbour.
    expect(modelFor('clips')).toBe('muse-ember-1.1');
  });

  it('takes a per-role fallback before the global one', () => {
    process.env.AI_MODEL_FALLBACK = 'gpt-6.2-terra';
    process.env.AI_MODEL_DRAFT_FALLBACK = 'gpt-6.2-luna';

    expect(fallbackFor('draft')).toBe('gpt-6.2-luna');
    expect(fallbackFor('agent')).toBe('gpt-6.2-terra');
  });

  it('only passes reasoning effort through when it is configured', () => {
    process.env.AI_REASONING_AGENT = 'high';
    process.env.AI_REASONING_DRAFT = 'low';

    expect(reasoningFor('agent')).toBe('high');
    expect(reasoningFor('draft')).toBe('low');
    expect(reasoningFor('fast')).toBeUndefined();
  });

  it('can turn the backup reasoning off explicitly', () => {
    process.env.AI_REASONING_FALLBACK = 'off';
    expect(fallbackReasoningFor('agent')).toBe('off');

    process.env.AI_REASONING_AGENT_FALLBACK = 'medium';
    expect(fallbackReasoningFor('agent')).toBe('medium');
  });

  it('routes through a gateway only when a base URL is set', () => {
    expect(aiBaseUrl()).toBeUndefined();
    process.env.AI_BASE_URL = 'https://gateway.example.com/v1';
    expect(aiBaseUrl()).toBe('https://gateway.example.com/v1');
  });

  it('uses FLUX 3.1 Image fast mode with PNG output, and leaves other image models alone', () => {
    expect(imageProviderOptionsFor('bfl/flux-3.1-image')).toEqual({
      blackForestLabs: { mode: 'fast', outputFormat: 'png' },
    });
    expect(imageProviderOptionsFor('microsoft/mai-image-2.7-flash')).toBeUndefined();
  });
});
