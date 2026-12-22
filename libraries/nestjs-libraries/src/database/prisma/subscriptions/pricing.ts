// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  pricingZa,
  type PricingFeatures,
  type ZaTier,
} from '@postitza/nestjs-libraries/services/payment/pricing.za';

export interface PricingInnerInterface extends PricingFeatures {
  current: string;
  month_price: number;
  year_price: number;
}
export interface PricingInterface {
  [key: string]: PricingInnerInterface;
}

// Preserve the legacy USD shape and amounts for non-ZA callers. Only the
// entitlements come from the shared paid-tier catalogue.
const paidTierPricing = (
  tier: ZaTier,
  month_price: number,
  year_price: number
): PricingInnerInterface => ({
  current: tier,
  month_price,
  year_price,
  ...pricingZa[tier].features,
});

export const pricing: PricingInterface = {
  FREE: {
    current: 'FREE',
    month_price: 0,
    year_price: 0,
    channel: 0,
    credits: 0,
    posts_per_month: 0,
    team_members: false,
    community_features: false,
    featured_by_postitza: false,
    ai: false,
    import_from_channels: false,
    image_generator: false,
    public_api: false,
    webhooks: 0,
    autoPost: false,
    analytics: true,
    advanced_analytics: false,
    brand_kit: false,
    weekly_report: false,
    client_approvals: false,
    bulk_upload: false,
  },
  // 14-day starter trial created at signup by SubscriptionService.startStarterTrial.
  // Not purchasable (billing.subscribe.dto only accepts the paid tiers).
  STARTER: {
    current: 'STARTER',
    month_price: 0,
    year_price: 0,
    channel: 1,
    credits: 50,
    posts_per_month: 1000000,
    team_members: false,
    community_features: false,
    featured_by_postitza: false,
    ai: true,
    import_from_channels: true,
    image_generator: true,
    public_api: false,
    webhooks: 0,
    autoPost: false,
    analytics: true,
    advanced_analytics: false,
    brand_kit: false,
    weekly_report: false,
    client_approvals: false,
    bulk_upload: false,
  },
  STANDARD: paidTierPricing('STANDARD', 29, 290),
  PRO: paidTierPricing('PRO', 59, 590),
  ULTIMATE: paidTierPricing('ULTIMATE', 119, 1190),
};
