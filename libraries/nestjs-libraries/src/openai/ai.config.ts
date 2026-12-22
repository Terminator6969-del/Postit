// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import OpenAI from 'openai';
import { generateImage } from 'ai';
import { createGatewayProvider } from '@ai-sdk/gateway';
import {
  getAiUsageContext,
  recordAiUsage,
} from '@postitza/nestjs-libraries/openai/ai.usage';

// Every AI call in the app picks a model by role, never a literal model name.
// That is what lets a deployment swap providers (OpenAI, Meta, OpenRouter,
// Vertex) without touching call sites, and gives each role its own reasoning
// effort and fallback.
export type AiRole =
  | 'fast' // autocomplete, hashtags, alt text, short extractions
  | 'draft' // post drafts, threads, rewrites
  | 'agent' // tool-using assistant: planning and scheduling
  | 'clips' // picking clipping moments
  | 'insert' // the insert/agent graph variants
  | 'image';

const ENV_KEY: Record<AiRole, string> = {
  fast: 'AI_MODEL_FAST',
  draft: 'AI_MODEL_DRAFT',
  agent: 'AI_MODEL_AGENT',
  clips: 'AI_MODEL_CLIPS',
  insert: 'AI_MODEL_INSERT',
  image: 'AI_MODEL_IMAGE',
};

// Muse Ember 1.1 is the standard text model: $0.07/M input, $0.002/M cached
// input and $0.35/M output make a post cost well under a cent, and at
// medium/high reasoning it still answers in a few seconds. Terra at high effort
// is the backup for text, so a provider hiccup degrades speed, not quality.
// Images are a separate market: MAI-Image-2.7-Flash at $10.24 per 1k renders is
// the standard, FLUX 3.1 Fast at $15 per 1k the backup.
const DEFAULT_MODEL: Record<AiRole, string> = {
  fast: 'muse-ember-1.1',
  draft: 'muse-ember-1.1',
  agent: 'muse-ember-1.1',
  clips: 'muse-ember-1.1',
  insert: 'muse-ember-1.1',
  image: 'MAI-Image-2.7-Flash',
};

// A text fallback is useless for an image call, and vice versa, so each stays
// in its own family unless a deployment overrides it explicitly.
const DEFAULT_FALLBACK: Record<AiRole, string> = {
  fast: 'gpt-6.1-terra',
  draft: 'gpt-6.1-terra',
  agent: 'gpt-6.1-terra',
  clips: 'gpt-6.1-terra',
  insert: 'gpt-6.1-terra',
  image: 'FLUX 3.1 Image (Fast)',
};

export const modelFor = (role: AiRole): string =>
  process.env[ENV_KEY[role]] || DEFAULT_MODEL[role];

// Tried once when the primary is rate limited or down. AI_MODEL_FALLBACK is a
// text-wide shortcut; images keep their own fallback rather than inheriting a
// chat model.
export const fallbackFor = (role: AiRole): string => {
  const explicit = process.env[`${ENV_KEY[role]}_FALLBACK`];
  if (explicit) return explicit;
  if (role !== 'image' && process.env.AI_MODEL_FALLBACK) {
    return process.env.AI_MODEL_FALLBACK;
  }
  return DEFAULT_FALLBACK[role];
};

// Providers that support it take `reasoning_effort`; the OpenAI API ignores it
// for models that do not. Only sent when configured, so nothing changes by
// default. Values are provider specific: low | medium | high | max.
export const reasoningFor = (role: AiRole): string | undefined =>
  process.env[`AI_REASONING_${role.toUpperCase()}`];

// The backup runs hot: when it is needed, the priority is getting a good answer
// rather than a fast one. Override with AI_REASONING_<ROLE>_FALLBACK = off.
export const fallbackReasoningFor = (role: AiRole): string | undefined =>
  process.env[`AI_REASONING_${role.toUpperCase()}_FALLBACK`] ??
  process.env.AI_REASONING_FALLBACK ??
  'high';

export const aiApiKey = (role?: AiRole) => {
  if (role) {
    const scoped = process.env[`AI_API_KEY_${role.toUpperCase()}`];
    if (scoped) return scoped;
  }

  const base = aiBaseUrl(role) || '';
  // A role pointed at OpenRouter needs an OpenRouter key, not the OpenAI one.
  // Reading OPENROUTER_API_KEY keeps that convention working as expected.
  if (base.includes('openrouter.ai') && process.env.OPENROUTER_API_KEY) {
    return process.env.OPENROUTER_API_KEY;
  }

  return process.env.AI_API_KEY || process.env.OPENAI_API_KEY || 'sk-proj-';
};

// aiApiKey falls back to a placeholder so the client can still be constructed;
// this is the real "can this role answer?" check for callers that need one.
export const hasAiApiKey = (role?: AiRole) =>
  Boolean(
    (role && process.env[`AI_API_KEY_${role.toUpperCase()}`]) ||
      process.env.AI_API_KEY ||
      process.env.OPENAI_API_KEY
  );

// Point this at a compatible gateway (OpenRouter, Cloudflare AI Gateway, a
// self-hosted proxy) to reach models the OpenAI endpoint does not serve.
// AI_BASE_URL_<ROLE> overrides it for a single role, so the chat can live on
// OpenRouter while image generation stays on another gateway.
export const aiBaseUrl = (role?: AiRole): string | undefined => {
  if (role) {
    const scoped = process.env[`AI_BASE_URL_${role.toUpperCase()}`];
    if (scoped) return scoped;
  }

  return process.env.AI_BASE_URL || undefined;
};

const clients = new Map<string, OpenAI>();

// One client per endpoint + key pair, so switching a role to another gateway
// does not create a client per request.
export const aiClient = (role?: AiRole) => {
  const baseURL = aiBaseUrl(role);
  const apiKey = aiApiKey(role);
  const cacheKey = `${baseURL || 'default'}::${apiKey}`;

  let client = clients.get(cacheKey);
  if (!client) {
    client = new OpenAI({
      apiKey,
      ...(baseURL ? { baseURL } : {}),
    });
    clients.set(cacheKey, client);
  }

  return client;
};

// Retry on outages, not on bad requests: a 400 from a schema mismatch must not
// be re-sent to a second provider and billed twice.
const retryable = (error: any) => {
  const status = error?.status ?? error?.response?.status;
  return !status || status === 408 || status === 409 || status === 429 || status >= 500;
};

type AiCallResult<T> = {
  value: T;
  model: string;
  role: AiRole;
  usedFallback: boolean;
};

const withFallbackResult = async <T>(
  role: AiRole,
  run: (model: string, reasoning?: string) => Promise<T>
): Promise<AiCallResult<T>> => {
  const primary = modelFor(role);
  try {
    return {
      value: await run(primary, reasoningFor(role)),
      model: primary,
      role,
      usedFallback: false,
    };
  } catch (error) {
    const fallback = fallbackFor(role);
    if (!fallback || fallback === primary || !retryable(error)) {
      throw error;
    }
    console.warn(
      `AI model ${primary} failed for ${role}, retrying with ${fallback}`
    );
    return {
      value: await run(fallback, fallbackReasoningFor(role)),
      model: fallback,
      role,
      usedFallback: true,
    };
  }
};

const reasoningParams = (reasoning?: string) =>
  reasoning ? { reasoning_effort: reasoning } : {};

const asNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
};

const recordTextUsage = async (
  role: AiRole,
  model: string,
  result: any
): Promise<void> => {
  const usage = result?.usage || null;
  const cost = asNumber(usage?.cost) ?? asNumber(usage?.market_cost);
  await recordAiUsage({
    ...getAiUsageContext(),
    kind: 'text',
    role,
    model: result?.model || model,
    inputTokens:
      asNumber(usage?.prompt_tokens) ?? asNumber(usage?.input_tokens),
    outputTokens:
      asNumber(usage?.completion_tokens) ?? asNumber(usage?.output_tokens),
    totalTokens: asNumber(usage?.total_tokens),
    cachedInputTokens:
      asNumber(usage?.prompt_tokens_details?.cached_tokens) ??
      asNumber(usage?.input_tokens_details?.cached_tokens),
    reasoningTokens: asNumber(
      usage?.completion_tokens_details?.reasoning_tokens
    ),
    costUsd: cost,
    costSource: cost === null ? 'unavailable' : 'gateway_usage',
    rawUsage: usage,
  });
};

const recordImageUsage = async (
  model: string,
  result: any,
  inputImageCount: number
): Promise<void> => {
  const usage = result?.usage || null;
  const metadata =
    result?.providerMetadata?.gateway ??
    result?.provider_metadata?.gateway;
  const cost = asNumber(metadata?.cost) ?? asNumber(usage?.cost);
  const imageCount =
    result?.data?.length ?? result?.images?.length ?? (cost === null ? null : 1);
  await recordAiUsage({
    ...getAiUsageContext(),
    kind: 'image',
    role: 'image',
    model,
    inputTokens:
      asNumber(usage?.input_tokens) ?? asNumber(usage?.inputTokens),
    outputTokens:
      asNumber(usage?.output_tokens) ?? asNumber(usage?.outputTokens),
    totalTokens:
      asNumber(usage?.total_tokens) ?? asNumber(usage?.totalTokens),
    imageCount: imageCount || null,
    inputImageCount: inputImageCount || null,
    costUsd: cost,
    costSource: cost === null ? 'unavailable' : 'gateway_metadata',
    rawUsage: usage,
  });
};

// These return `any` on purpose: the concrete response type is inferred from
// the request (parse() infers from response_format), and a generic wrapper
// would erase that inference at every call site.
export const aiChat = async (
  role: AiRole,
  params: Record<string, any>
): Promise<any> => {
  const result = await withFallbackResult(role, (model, reasoning) =>
    aiClient(role).chat.completions.create({
      ...params,
      ...reasoningParams(reasoning),
      model,
    } as any)
  );
  await recordTextUsage(role, result.model, result.value);
  return result.value;
};

export const aiParse = async (
  role: AiRole,
  params: Record<string, any>
): Promise<any> => {
  const result = await withFallbackResult(role, (model, reasoning) =>
    aiClient(role).chat.completions.parse({
      ...params,
      ...reasoningParams(reasoning),
      model,
    } as any)
  );
  await recordTextUsage(role, result.model, result.value);
  return result.value;
};

// Image price tiers are driven by total pixels, not by one side: 1920x1080
// (~2.07 MP) is the FHD ceiling, and the same budget allows 1080x1920.
// Charging a flat 3 credits only works while every image stays at or below
// this; an unchecked 2560x1440 or 2048x2048 is a different price bracket.
export const MAX_IMAGE_PIXELS = 2_100_000;

export const assertImagePixelBudget = (size: string | undefined): void => {
  if (!size) {
    return;
  }
  const match = /^(\d+)x(\d+)$/i.exec(size.trim());
  if (!match) {
    throw new Error(`Unsupported image size: ${size}`);
  }
  const pixels = Number(match[1]) * Number(match[2]);
  if (pixels > MAX_IMAGE_PIXELS) {
    throw new Error(
      `Image size ${size} is ${pixels} pixels, above the ${MAX_IMAGE_PIXELS}-pixel limit (up to 1920x1080)`
    );
  }
};

// FLUX 3.1 Image defaults to its slow, double-priced quality mode and JPEG
// output. Fast mode scores the same in the arena for half the price, and PNG
// is what the media upload expects. These gateway-only options belong to
// FLUX 3.1 Image; other image models (like MAI) get the plain payload.
export const imageProviderOptionsFor = (model: string) =>
  model.includes('flux-3.1-image')
    ? { blackForestLabs: { mode: 'fast', outputFormat: 'png' } }
    : undefined;

export const aiImage = async (params: Record<string, any>): Promise<any> => {
  assertImagePixelBudget(params.size);
  const result = await withFallbackResult('image', (model) => {
    const providerOptions = imageProviderOptionsFor(model);
    return aiClient('image').images.generate({
      ...params,
      ...(providerOptions ? { providerOptions } : {}),
      model,
    } as any);
  });
  await recordImageUsage(result.model, result.value, 0);
  return result.value;
};

// Image-only models can also edit or take reference images, but that input is
// only exposed by the AI SDK generation API (not the OpenAI-compatible
// images.generate call above). Use the same per-role model and gateway key.
export const aiImageWithReferences = (params: {
  prompt: string;
  images: string[];
  size?: string;
}) => {
  assertImagePixelBudget(params.size);
  const provider = createGatewayProvider({ apiKey: aiApiKey('image') });

  return withFallbackResult('image', async (model) => {
    const result = await generateImage({
      model: provider.image(model as any),
      prompt: { text: params.prompt, images: params.images },
      ...(params.size
        ? { size: params.size as `${number}x${number}` }
        : {}),
    } as any);
    return result;
  }).then(async (result) => {
    await recordImageUsage(
      result.model,
      result.value,
      params.images?.length || 0
    );
    return result.value.images;
  });
};
