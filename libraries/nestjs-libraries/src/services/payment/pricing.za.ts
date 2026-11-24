// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { pricing } from '@postitza/nestjs-libraries/database/prisma/subscriptions/pricing';

// South African retail catalogue, in ZAR, VAT-inclusive.
//
// Kept separate from `pricing` (USD) so the ZA catalogue can move without
// touching the upstream table. Channel limits are deliberately NOT duplicated
// here — they come from `pricing` so the two can never drift apart.
//
// Consumer-facing prices in South Africa must be shown VAT-inclusive (VAT Act
// s65), so these are the gross amounts the customer pays and the amount Yoco
// is asked to charge.
export type ZaTier = 'STANDARD' | 'PRO' | 'TEAM' | 'ULTIMATE';

export const pricingZa: Record<ZaTier, { month: number; year: number }> = {
  STANDARD: { month: 199, year: 1990 },
  PRO: { month: 349, year: 3490 },
  TEAM: { month: 299, year: 2990 },
  ULTIMATE: { month: 699, year: 6990 },
};

export const ZA_CURRENCY = 'ZAR';

// ZAR is a 2-decimal currency; Yoco takes the amount in cents.
export const toCents = (rand: number) => Math.round(rand * 100);

// Channel allowance stays owned by the upstream pricing table.
export const channelsFor = (tier: ZaTier) => pricing[tier].channel!;

export const isZaTier = (value: unknown): value is ZaTier =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(pricingZa, value);
