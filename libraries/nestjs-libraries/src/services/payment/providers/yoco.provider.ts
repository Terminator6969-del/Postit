// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { HttpException, Logger } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import dayjs from 'dayjs';
import {
  PaymentCancellation,
  PaymentCapabilities,
  PaymentInvoice,
  PaymentPlatform,
  PaymentProvider,
  PaymentProviderAbstract,
} from '@postitza/nestjs-libraries/services/payment/payment.provider.interface';
import { SubscriptionService } from '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { BillingSubscribeDto } from '@postitza/nestjs-libraries/dtos/billing/billing.subscribe.dto';
import { YOCO_PROVIDER } from '@postitza/nestjs-libraries/services/payment/payment.providers';
import {
  chargeZarForCurrency,
  channelsFor,
  isZaTier,
  priceForCurrency,
  pricingZa,
  toCents,
  ZaTier,
  ZA_CURRENCY,
} from '@postitza/nestjs-libraries/services/payment/pricing.za';

const YOCO_CHECKOUT_URL = 'https://payments.yoco.com/api/checkouts';
const PAYMENT_LEDGER_VERSION = '1';

// Yoco follows the Standard Webhooks spec: `webhook-id`, `webhook-timestamp`
// and `webhook-signature` headers, with the signature computed as
// HMAC-SHA256(base64decode(secret), `${id}.${timestamp}.${rawBody}`) and sent
// as `v1,<base64>` (space-separated when a secret has been rotated).
const SIGNATURE_TOLERANCE_SECONDS = 5 * 60;

// Statuses Yoco may report on a completed checkout/payment. Compared
// case-insensitively because the exact casing has varied across API versions.
const PAID_STATUSES = new Set([
  'succeeded',
  'successful',
  'success',
  'paid',
  'completed',
  'approved',
]);

const FAILED_STATUSES = new Set([
  'failed',
  'failure',
  'cancelled',
  'canceled',
  'expired',
  'declined',
]);

/**
 * Yoco payment provider — South African cards, ZAR only.
 *
 * IMPORTANT — this is NOT a subscription gateway. Yoco offers a one-time
 * Checkout API and a read-only business API; there is no recurring-billing
 * product and no card-on-file/tokenization, so the app cannot charge a card
 * silently at renewal time.
 *
 * The model therefore is merchant-managed period billing:
 *   1. Customer pays for one period (month or year) through Yoco Checkout.
 *   2. The webhook activates the plan and sets `cancelAt` to the end of that
 *      paid period.
 *   3. `expire-subscriptions` (apps/commands) drops the plan when the period
 *      lapses; the customer renews by paying again.
 *
 * That is deliberate: no silent renewals, which is both simpler to defend
 * under the Consumer Protection Act and friendlier to a market where
 * recurring card charges are widely distrusted.
 */
@PaymentProvider({ provider: YOCO_PROVIDER })
export class YocoProvider extends PaymentProviderAbstract {
  private readonly logger = new Logger(YocoProvider.name);
  platform: PaymentPlatform = 'web';

  // Prepaid period billing: nothing is charged automatically and Yoco keeps no
  // card on file, so there is no portal, no trial and nothing to cancel - the
  // paid period simply runs out. Yoco also cannot list our invoices.
  get capabilities(): PaymentCapabilities {
    return {
      autoRenews: false,
      supportsPortal: false,
      supportsTrials: false,
      supportsCancellation: false,
      supportsInvoices: false,
      checkoutAvailable: !!process.env.YOCO_SECRET_KEY,
    };
  }

  constructor(private _subscriptionService: SubscriptionService) {
    super();
  }

  // --- webhooks ---------------------------------------------------------

  validateWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>
  ) {
    const secret = process.env.YOCO_WEBHOOK_SECRET;
    if (!secret) {
      throw new HttpException('Yoco webhook secret is not configured', 500);
    }

    const id = this.header(headers, 'webhook-id');
    const timestamp = this.header(headers, 'webhook-timestamp');
    const signature = this.header(headers, 'webhook-signature');

    if (!id || !timestamp || !signature) {
      throw new HttpException('Missing Yoco webhook signature headers', 401);
    }

    const age = Math.abs(dayjs().unix() - Number(timestamp));
    if (!Number.isFinite(age) || age > SIGNATURE_TOLERANCE_SECONDS) {
      throw new HttpException('Yoco webhook timestamp outside tolerance', 401);
    }

    // Secrets are base64, optionally carrying the `whsec_` prefix.
    const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
    const signed = `${id}.${timestamp}.${rawBody.toString('utf8')}`;
    const expected = createHmac('sha256', key).update(signed).digest('base64');

    // Header carries one or more space-separated `v1,<sig>` entries.
    const provided = signature
      .split(' ')
      .map((part) => part.split(','))
      .filter((parts) => parts[0] === 'v1' && parts[1])
      .map((parts) => parts[1]);

    const expectedBuffer = Buffer.from(expected, 'utf8');
    const matches = provided.some((candidate) => {
      const candidateBuffer = Buffer.from(candidate, 'utf8');
      return (
        candidateBuffer.length === expectedBuffer.length &&
        timingSafeEqual(candidateBuffer, expectedBuffer)
      );
    });

    if (!matches) {
      throw new HttpException('Invalid Yoco webhook signature', 401);
    }

    return JSON.parse(rawBody.toString('utf8'));
  }

  async processWebhook(body: any) {
    const eventType: string = body?.type ?? body?.event_type ?? '';
    const payload = body?.payload ?? body?.data ?? body;

    if (!payload) {
      return { ok: true };
    }

    // Only payment events can activate a plan. Refunds are handled out of band
    // by support — the paid period is honoured, the plan simply does not renew.
    if (eventType !== 'payment.succeeded') {
      return { ok: true };
    }

    const status = String(payload.status ?? '').toLowerCase();
    if (!PAID_STATUSES.has(status)) {
      return { ok: true };
    }

    const paymentId = payload.id;
    if (typeof paymentId !== 'string' || !paymentId.trim()) {
      return { ok: true };
    }

    let metadata = payload.metadata ?? {};
    const checkoutId = metadata.checkoutId;
    // Some notifications only carry the checkout ID. Read the Checkout API's
    // metadata and verify it belongs to this successful payment before use.
    if (
      metadata.paymentLedgerVersion !== PAYMENT_LEDGER_VERSION &&
      typeof checkoutId === 'string' &&
      checkoutId
    ) {
      try {
        const checkout = await this.fetchCheckout(checkoutId);
        if (!checkout || checkout.paymentId !== paymentId) return { ok: false };
        metadata = checkout.metadata ?? {};
      } catch (error) {
        this.logger.error(
          'Failed to load Yoco Checkout for payment notification',
          error
        );
        return { ok: false };
      }
    }

    const { organizationId, tier, period } = metadata;
    if (typeof organizationId !== 'string' || !organizationId || !isZaTier(tier)) {
      return { ok: true };
    }
    if (period !== 'MONTHLY' && period !== 'YEARLY') {
      return { ok: true };
    }

    const ok = await this.activate(
      organizationId,
      paymentId,
      tier,
      period,
      metadata.paymentLedgerVersion === PAYMENT_LEDGER_VERSION,
      typeof checkoutId === 'string' ? checkoutId : undefined
    );
    return { ok };
  }

  // --- checkout ---------------------------------------------------------

  override async subscribe(
    uniqueId: string,
    organizationId: string,
    userId: string,
    body: BillingSubscribeDto
  ): Promise<{ url: string; id: string }> {
    const secret = process.env.YOCO_SECRET_KEY;
    if (!secret) {
      throw new HttpException('Yoco is not configured', 400);
    }

    const frontendUrl = process.env.FRONTEND_URL;
    if (!frontendUrl) {
      throw new HttpException('FRONTEND_URL is not configured', 500);
    }

    const tier = body.billing;
    if (!isZaTier(tier)) {
      throw new HttpException(`Unknown plan ${tier}`, 400);
    }

    const priceCurrency = body.currency || 'ZAR';
    const gross = chargeZarForCurrency(tier, body.period, priceCurrency);

    const response = await fetch(YOCO_CHECKOUT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: toCents(gross),
        currency: ZA_CURRENCY,
        successUrl: `${frontendUrl}/billing/success`,
        cancelUrl: `${frontendUrl}/billing/cancel`,
        failureUrl: `${frontendUrl}/billing/failure`,
        metadata: {
          organizationId,
          userId,
          tier,
          period: body.period,
          priceCurrency,
          listAmount: priceForCurrency(tier, body.period, priceCurrency),
          chargedZar: gross,
          paymentLedgerVersion: PAYMENT_LEDGER_VERSION,
          uniqueId,
        },
      }),
    });

    if (!response.ok) {
      // The status code is for the logs; the customer needs to know only that
      // nothing was charged and what to do next.
      this.logger.error(
        `Yoco checkout failed with status ${response.status}`
      );
      throw new HttpException(
        'We could not start the payment with Yoco. Nothing has been charged - please try again in a moment.',
        502
      );
    }

    const checkout = await response.json();

    return { url: checkout.redirectUrl, id: checkout.id };
  }

  // Post-checkout poll: the success page passes the checkout id back to us and
  // we confirm with Yoco rather than trusting the redirect.
  override async checkSubscription(
    organizationId: string,
    subscriptionId: string
  ): Promise<number> {
    // Numeric statuses are the contract the frontend's CheckPayment flow
    // expects: 0 = pending or not provisioned, 1 = failed, 2 = payment applied.
    const checkout = await this.fetchCheckout(subscriptionId);
    if (!checkout) return 0;
    const status = String(checkout.status ?? '').toLowerCase();
    if (FAILED_STATUSES.has(status)) {
      return 1;
    }
    if (!PAID_STATUSES.has(status)) {
      return 0;
    }

    const metadata = checkout.metadata ?? {};
    if (metadata.organizationId !== organizationId) {
      return 0;
    }
    if (!isZaTier(metadata.tier)) {
      return 0;
    }
    if (metadata.period !== 'MONTHLY' && metadata.period !== 'YEARLY') {
      return 0;
    }

    // The webhook payload ID and Checkout API paymentId identify the same
    // payment; the Checkout API id identifies the session, not the payment.
    if (typeof checkout.paymentId !== 'string' || !checkout.paymentId.trim()) {
      return 0;
    }
    const applied = await this.activate(
      organizationId,
      checkout.paymentId,
      metadata.tier,
      metadata.period,
      metadata.paymentLedgerVersion === PAYMENT_LEDGER_VERSION,
      checkout.id ?? subscriptionId,
      checkout.id ?? subscriptionId
    );

    return applied ? 2 : 0;
  }

  // --- lifecycle --------------------------------------------------------

  // There is no stored card to cancel upstream. Ending a plan means letting the
  // paid period run out, which the expiry sweeper does from `cancelAt`.
  override async setToCancel(
    organizationId: string,
    cancel?: boolean
  ): Promise<PaymentCancellation> {
    const renewsAt = await this.getRenewalDate(organizationId);
    return { cancelAt: renewsAt.renewsAt, unchanged: true };
  }

  override async cancelAllSubscriptions(organizationId: string) {
    await this._subscriptionService.deleteSubscriptionByOrgId(
      organizationId,
      YOCO_PROVIDER
    );
  }

  override async getRenewalDate(organizationId: string) {
    const subscription =
      await this._subscriptionService.getSubscriptionByOrganizationId(
        organizationId
      );

    const cancelAt = subscription?.cancelAt;
    if (!cancelAt) {
      return { renewsAt: null, trialing: false };
    }

    return { renewsAt: dayjs(cancelAt).unix(), trialing: false };
  }

  // Yoco's business API cannot be queried by our metadata, so there is no
  // reliable invoice list to return. Support issues invoices from the Yoco
  // dashboard; the billing page shows the current period instead.
  override async getInvoices(organizationId: string): Promise<PaymentInvoice[]> {
    return [];
  }

  // Lets the frontend render rand pricing instead of the USD catalogue.
  override async getPackages() {
    return Object.entries(pricingZa).map(([tier, price]) => ({
      tier,
      currency: ZA_CURRENCY,
      month: price.month,
      year: price.year,
      channels: channelsFor(tier as ZaTier),
    }));
  }

  // --- internals --------------------------------------------------------

  private async fetchCheckout(checkoutId: string) {
    const secret = process.env.YOCO_SECRET_KEY;
    if (!secret) return null;

    const response = await fetch(
      `${YOCO_CHECKOUT_URL}/${encodeURIComponent(checkoutId)}`,
      {
        headers: { Authorization: `Bearer ${secret}` },
        signal: AbortSignal.timeout(8000),
      }
    );
    return response.ok ? response.json() : null;
  }

  private activate(
    organizationId: string,
    paymentId: string,
    tier: ZaTier,
    period: 'MONTHLY' | 'YEARLY',
    allowNewPeriod: boolean,
    checkoutId?: string,
    identifier = paymentId
  ) {
    return this._subscriptionService.applyPaidPeriod({
      organizationId,
      provider: YOCO_PROVIDER,
      paymentId,
      checkoutId,
      identifier,
      allowNewPeriod,
      totalChannels: channelsFor(tier),
      tier,
      period,
    });
  }

  private header(
    headers: Record<string, string | string[] | undefined>,
    name: string
  ): string | undefined {
    const value = headers[name] ?? headers[name.toLowerCase()];
    return Array.isArray(value) ? value[0] : value;
  }
}
