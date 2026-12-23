import { pricing } from '@postitza/nestjs-libraries/database/prisma/subscriptions/pricing';
import {
  chargeZarForCurrency,
  channelsFor,
  CREDIT_PRICES,
  creditsFor,
  isZaTier,
  pricingZa,
  priceForCurrency,
  toCents,
  ZA_CURRENCY,
  zaPriceFor,
  zaTiers,
  yearlySavingPercent,
  type ZaTier,
} from './pricing.za';

const expected = {
  STANDARD: { rand: [199, 1990], usd: [29, 290], channel: 5, credits: 350, webhooks: 2 },
  PRO: { rand: [399, 3990], usd: [59, 590], channel: 30, credits: 600, webhooks: 30 },
  ULTIMATE: {
    rand: [799, 7990],
    usd: [119, 1190],
    channel: 100,
    credits: 1200,
    webhooks: 10000,
  },
} satisfies Record<
  ZaTier,
  { rand: number[]; usd: number[]; channel: number; credits: number; webhooks: number }
>;

describe('ZA billing catalogue', () => {
  it('keeps the existing sellable tiers and excludes FREE and invalid keys', () => {
    expect(ZA_CURRENCY).toBe('ZAR');
    expect(zaTiers).toEqual(['STANDARD', 'PRO', 'ULTIMATE']);
    expect(Object.keys(pricing)).toEqual([
      'FREE',
      'STARTER',
      'STANDARD',
      'PRO',
      'ULTIMATE',
    ]);
    for (const tier of ['FREE', 'standard', 'toString', '__proto__', null]) {
      expect(isZaTier(tier)).toBe(false);
    }
    expect(pricing.FREE).toMatchObject({
      month_price: 0,
      year_price: 0,
      channel: 0,
      posts_per_month: 0,
      team_members: false,
      credits: 0,
    });
    expect(pricing.STARTER).toMatchObject({
      month_price: 0,
      year_price: 0,
      channel: 1,
      credits: 50,
      team_members: false,
      ai: true,
    });
  });

  it.each(zaTiers)('preserves the prices and entitlements for %s', (tier) => {
    const { rand, usd, channel, credits, webhooks } = expected[tier];
    const features = pricingZa[tier].features;
    const hasTeamFeatures = tier !== 'STANDARD';

    expect([zaPriceFor(tier, 'MONTHLY'), zaPriceFor(tier, 'YEARLY')]).toEqual(
      rand
    );
    expect(toCents(zaPriceFor(tier, 'YEARLY'))).toBe(rand[1] * 100);
    // The advertised yearly discount must match the catalogue, not a guess.
    expect(yearlySavingPercent(tier)).toBe(
      Math.round((1 - rand[1] / (rand[0] * 12)) * 100)
    );
    expect(yearlySavingPercent(tier)).toBe(17);
    expect(channelsFor(tier)).toBe(channel);
    expect(features).toEqual({
      channel,
      posts_per_month: 1000000,
      credits,
      team_members: hasTeamFeatures,
      community_features: hasTeamFeatures,
      featured_by_postitza: hasTeamFeatures,
      ai: true,
      import_from_channels: true,
      image_generator: true,
      public_api: true,
      webhooks,
      autoPost: hasTeamFeatures,
      analytics: true,
      advanced_analytics: hasTeamFeatures,
      brand_kit: hasTeamFeatures,
      weekly_report: hasTeamFeatures,
      client_approvals: hasTeamFeatures,
      bulk_upload: hasTeamFeatures,
      research: hasTeamFeatures,
    });
    expect(pricing[tier]).toEqual({
      ...features,
      current: tier,
      month_price: usd[0],
      year_price: usd[1],
    });
  });

  it('charges AI actions in credits and never charges distribution', () => {
    // One credit is about R0.09 of provider cost, so these are the rounded
    // "cost per action" prices the billing UI and the meters both use.
    expect(creditsFor('ai_text')).toBe(1);
    // MAI Flash is R0.19 a render and the FLUX backup R0.28, so an image is
    // three credits; expanding the prompt is one more call.
    expect(creditsFor('ai_image')).toBe(3);
    expect(creditsFor('ai_image_expanded')).toBe(4);
    expect(creditsFor('clipping_minute')).toBe(1);
    expect(creditsFor('agent_message')).toBe(2);
    expect(creditsFor('research_run')).toBe(6);
    expect(creditsFor('research_script')).toBe(2);
    expect(creditsFor('hook_generate')).toBe(2);
    expect(creditsFor('instagram_refresh')).toBe(5);
    expect(creditsFor('video_analyze')).toBe(2);
    // Sending a post to another channel is free: it is not in the schedule.
    expect(Object.keys(CREDIT_PRICES)).not.toContain('publish');
    expect(Object.values(CREDIT_PRICES).every((value) => value > 0)).toBe(true);
  });

  it('scales the credit pool with the plan price', () => {
    const byPrice = [...zaTiers].sort(
      (a, b) => pricingZa[a].month - pricingZa[b].month
    );
    const pool = byPrice.map((tier) => pricingZa[tier].features.credits);
    expect(pool).toEqual([...pool].sort((a, b) => a - b));
    // No tier may sell credits below their provider cost.
    for (const tier of zaTiers) {
      const perCredit = pricingZa[tier].month / pricingZa[tier].features.credits;
      expect(perCredit).toBeGreaterThan(0.3);
    }
  });

  it('charges higher international list prices and settles them in ZAR', () => {
    expect(priceForCurrency('STANDARD', 'MONTHLY', 'USD')).toBe(29);
    expect(priceForCurrency('PRO', 'MONTHLY', 'USD')).toBe(59);
    expect(priceForCurrency('ULTIMATE', 'MONTHLY', 'USD')).toBe(119);
    expect(priceForCurrency('PRO', 'MONTHLY', 'EUR')).toBe(55);
    expect(priceForCurrency('ULTIMATE', 'YEARLY', 'GBP')).toBe(950);
    expect(priceForCurrency('PRO', 'MONTHLY', 'ZAR')).toBe(399);
    expect(chargeZarForCurrency('STANDARD', 'MONTHLY', 'USD')).toBe(514.08);
    expect(chargeZarForCurrency('PRO', 'MONTHLY', 'GBP')).toBe(1064.7);
    expect(chargeZarForCurrency('PRO', 'MONTHLY', 'ZAR')).toBe(399);
  });
});
