export const BRAND_KIT_FIELDS = [
  'about',
  'audience',
  'voice',
  'offer',
  'hashtags',
  'avoid',
  'visualStyle',
  'colors',
] as const;

export type BrandKitField = (typeof BRAND_KIT_FIELDS)[number];
export type BrandKit = Partial<Record<BrandKitField, string>>;

const LABELS: Record<BrandKitField, string> = {
  about: 'What the business does',
  audience: 'Who they serve',
  voice: 'Brand voice and personality',
  offer: 'Main offer / call to action',
  hashtags: 'Preferred hashtags',
  avoid: 'Words, topics or claims to avoid',
  visualStyle: 'Visual style',
  colors: 'Brand colours',
};

export const normalizeBrandKit = (value: unknown): BrandKit => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  const record = value as Record<string, unknown>;
  const kit: BrandKit = {};
  for (const field of BRAND_KIT_FIELDS) {
    const current = record[field];
    if (typeof current === 'string' && current.trim()) {
      kit[field] = current.trim();
    }
  }
  return kit;
};

export const formatBrandKitForPrompt = (value: unknown): string => {
  const kit = normalizeBrandKit(value);
  const lines = BRAND_KIT_FIELDS.flatMap((field) =>
    kit[field] ? [`- ${LABELS[field]}: ${kit[field]}`] : []
  );

  if (!lines.length) return '';

  return [
    'Brand Kit (the customer’s own brand information). Follow this for content and visual suggestions; it takes precedence over generic style advice:',
    ...lines,
  ].join('\n');
};
