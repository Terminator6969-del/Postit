// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  ZAR_TO_DISPLAY_CURRENCY,
  type DisplayCurrency,
} from '@postitza/nestjs-libraries/services/payment/display.currency';

export type ZaTier = 'STANDARD' | 'PRO' | 'ULTIMATE';

export interface PricingFeatures {
  channel?: number;
  posts_per_month: number;
  team_members: boolean;
  community_features: boolean;
  featured_by_postitza: boolean;
  ai: boolean;
  import_from_channels: boolean;
  image_generator?: boolean;
  // One pool for every AI action. See CREDIT_PRICES for what each action costs.
  credits: number;
  public_api: boolean;
  webhooks: number;
  autoPost: boolean;
  analytics?: boolean;
  advanced_analytics?: boolean;
  brand_kit?: boolean;
  weekly_report?: boolean;
  client_approvals?: boolean;
  bulk_upload?: boolean;
  research?: boolean;
}

// What one AI action costs, in credits. One credit is roughly R0.09 of
// provider spend, so these are "cost / 0.09" rounded up: text is cheap, an
// image is ~R0.19, a clipped minute is ffmpeg plus a transcription call.
// Publishing, scheduling and cross-posting are never charged.
export const CREDIT_PRICES = {
  ai_text: 1,
  ai_text_variants: 3,
  // Rendered image costs are recorded from gateway usage in AiUsageEvent.
  // Keep this price unchanged while FLUX 3.1 fast is primary and Muse is backup.
  ai_image: 3,
  ai_image_expanded: 4,
  clipping_minute: 1,
  agent_message: 2,
  agent_tool_step: 1,
  research_run: 6,
  research_script: 2,
  video_analyze: 2,
  hook_generate: 2,
  instagram_refresh: 5,
} as const;

export type CreditAction = keyof typeof CREDIT_PRICES;

export const creditsFor = (action: CreditAction) => CREDIT_PRICES[action];

// Which stored credit type an action is booked under. The monthly balance sums
// every type, so this only affects reporting and the admin reset endpoint.
export const creditTypeFor = (action: CreditAction) =>
  action.startsWith('ai_image')
    ? 'ai_images'
    : action === 'clipping_minute'
    ? 'clipping_minutes'
    : 'ai_text';

interface ZaPlan {
  month: number;
  year: number;
  features: PricingFeatures & { channel: number };
}

// South African retail catalogue. Amounts are in ZAR, VAT-inclusive: they
// are what customers see and what Yoco charges. The paid entitlements are
// shared with the legacy USD pricing view, not duplicated there.
//
// Three plans only. The old TEAM tier was retired before launch: it sat R50
// under PRO while offering a third of its channels, which made the step-up
// hard to explain. Subscriptions already stored as TEAM (none in production)
// keep their row; the enum value stays in Prisma for historical data.
export const pricingZa: Record<ZaTier, ZaPlan> = {
  STANDARD: {
    month: 199,
    year: 1990,
    features: {
      channel: 5,
      posts_per_month: 1000000,
      credits: 350,
      team_members: false,
      ai: true,
      community_features: false,
      featured_by_postitza: false,
      import_from_channels: true,
      image_generator: true,
      public_api: true,
      webhooks: 2,
      autoPost: false,
      analytics: true,
      advanced_analytics: false,
      brand_kit: false,
      weekly_report: false,
      client_approvals: false,
      bulk_upload: false,
      research: false,
    },
  },
  PRO: {
    month: 399,
    year: 3990,
    features: {
      channel: 30,
      posts_per_month: 1000000,
      credits: 600,
      community_features: true,
      team_members: true,
      featured_by_postitza: true,
      ai: true,
      import_from_channels: true,
      image_generator: true,
      public_api: true,
      webhooks: 30,
      autoPost: true,
      analytics: true,
      advanced_analytics: true,
      brand_kit: true,
      weekly_report: true,
      client_approvals: true,
      bulk_upload: true,
      research: true,
    },
  },
  ULTIMATE: {
    month: 799,
    year: 7990,
    features: {
      channel: 100,
      posts_per_month: 1000000,
      credits: 1200,
      community_features: true,
      team_members: true,
      featured_by_postitza: true,
      ai: true,
      import_from_channels: true,
      image_generator: true,
      public_api: true,
      webhooks: 10000,
      autoPost: true,
      analytics: true,
      advanced_analytics: true,
      brand_kit: true,
      weekly_report: true,
      client_approvals: true,
      bulk_upload: true,
      research: true,
    },
  },
};

export const ZA_CURRENCY = 'ZAR';

export const pricePeriod = (period: 'MONTHLY' | 'YEARLY', amount: { month: number; year: number }) =>
  period === 'YEARLY' ? amount.year : amount.month;

// International list prices in local currency. Monthly is the public
// anchor; yearly is ten months (the same two-months-free offer as ZAR).
// Yoco settles card charges in ZAR, so `chargeZarForCurrency` converts the
// local list price to the exact rand amount sent to checkout.
export const INTERNATIONAL_PRICING: Record<
  Exclude<DisplayCurrency, 'ZAR'>,
  Record<ZaTier, { month: number; year: number }>
> = {
  USD: {
    STANDARD: { month: 29, year: 290 },
    PRO: { month: 59, year: 590 },
    ULTIMATE: { month: 119, year: 1190 },
  },
  EUR: {
    STANDARD: { month: 27, year: 270 },
    PRO: { month: 55, year: 550 },
    ULTIMATE: { month: 111, year: 1110 },
  },
  GBP: {
    STANDARD: { month: 23, year: 230 },
    PRO: { month: 47, year: 470 },
    ULTIMATE: { month: 95, year: 950 },
  },
};

export const priceForCurrency = (
  tier: ZaTier,
  period: 'MONTHLY' | 'YEARLY',
  currency: DisplayCurrency = 'ZAR'
): number => {
  if (currency === 'ZAR') return zaPriceFor(tier, period);
  return pricePeriod(period, INTERNATIONAL_PRICING[currency][tier]);
};

// The amount in ZAR sent to Yoco for a local list price. Fixed to the same
// published display rates so the customer's shown price and charge agree.
export const chargeZarForCurrency = (
  tier: ZaTier,
  period: 'MONTHLY' | 'YEARLY',
  currency: DisplayCurrency = 'ZAR'
): number => {
  const localAmount = priceForCurrency(tier, period, currency);
  if (currency === 'ZAR') return localAmount;
  return (
    Math.round(
      (localAmount / ZAR_TO_DISPLAY_CURRENCY[currency]) * 100
    ) / 100
  );
};

// ZAR is a 2-decimal currency; Yoco takes the amount in cents.
export const toCents = (rand: number) => Math.round(rand * 100);

export const channelsFor = (tier: ZaTier) => pricingZa[tier].features.channel;

export const isZaTier = (value: unknown): value is ZaTier =>
  typeof value === 'string' &&
  Object.prototype.hasOwnProperty.call(pricingZa, value);

export const zaTiers = Object.keys(pricingZa).filter(isZaTier);

export const zaPriceFor = (tier: ZaTier, period: 'MONTHLY' | 'YEARLY') =>
  pricingZa[tier][period === 'YEARLY' ? 'year' : 'month'];

// What paying for a year saves against twelve monthly payments, rounded to a
// whole percent. Never hardcode this in a badge: the catalogue is the source.
export const yearlySavingPercent = (tier: ZaTier) =>
  Math.round((1 - pricingZa[tier].year / (pricingZa[tier].month * 12)) * 100);
