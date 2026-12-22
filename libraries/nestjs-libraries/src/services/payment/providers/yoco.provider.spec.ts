import { createHmac } from 'node:crypto';
import type { SubscriptionService } from '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { YocoProvider } from './yoco.provider';

jest.mock(
  '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service',
  () => ({
    SubscriptionService: class {},
  })
);

const now = new Date('2026-06-15T12:00:00Z');
const key = Buffer.alloc(32, 42);
const metadata = {
  organizationId: 'org-1',
  tier: 'STANDARD',
  period: 'MONTHLY',
};
const rawBody = Buffer.from(
  '{"type":"payment.succeeded", "payload": {"id":"p_1"}}'
);

function signedHeaders(timestamp = String(now.getTime() / 1000)) {
  const id = 'event-1';
  const signature = createHmac('sha256', key)
    .update(`${id}.${timestamp}.`)
    .update(rawBody)
    .digest('base64');
  return {
    'webhook-id': id,
    'webhook-timestamp': timestamp,
    'webhook-signature': `v1,invalid v1,${signature}`,
  };
}

describe('YocoProvider', () => {
  const applyPaidPeriod = jest.fn();
  const provider = new YocoProvider({
    applyPaidPeriod,
  } as unknown as SubscriptionService);
  let checkoutFetch: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers({ now });
    jest.replaceProperty(process, 'env', {
      ...process.env,
      YOCO_SECRET_KEY: 'test-key',
      YOCO_WEBHOOK_SECRET: `whsec_${key.toString('base64')}`,
    });
    applyPaidPeriod.mockReset().mockResolvedValue(true);
    checkoutFetch = jest.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  describe('validateWebhook', () => {
    it('accepts a valid signature among multiple v1 entries', () => {
      expect(provider.validateWebhook(rawBody, signedHeaders())).toEqual(
        JSON.parse(rawBody.toString())
      );
    });

    it('rejects a signature for different raw bytes', () => {
      expect(() =>
        provider.validateWebhook(
          Buffer.concat([rawBody, Buffer.from(' ')]),
          signedHeaders()
        )
      ).toThrow('Invalid Yoco webhook signature');
    });

    it('rejects missing signature headers', () => {
      expect(() => provider.validateWebhook(rawBody, {})).toThrow(
        'Missing Yoco webhook signature headers'
      );
    });

    it.each([-301, 301, NaN])(
      'rejects a signed timestamp offset of %s seconds',
      (offset) => {
        expect(() =>
          provider.validateWebhook(
            rawBody,
            signedHeaders(String(now.getTime() / 1000 + offset))
          )
        ).toThrow('Yoco webhook timestamp outside tolerance');
      }
    );
  });

  describe('checkSubscription', () => {
    function mockCheckout(body: object, status = 200) {
      checkoutFetch.mockImplementation(
        async () => new Response(JSON.stringify(body), { status })
      );
    }

    it.each([
      ['processing', 0],
      ['expired', 1],
      ['FAILED', 1],
    ])('maps %s to %i without provisioning', async (status, expected) => {
      mockCheckout({ status, metadata });
      await expect(
        provider.checkSubscription('org-1', 'checkout_1')
      ).resolves.toBe(expected);
      expect(applyPaidPeriod).not.toHaveBeenCalled();
    });

    it('does not provision a different organization or a checkout without a payment ID', async () => {
      mockCheckout({ status: 'completed', paymentId: 'p_1', metadata });
      await expect(
        provider.checkSubscription('other-org', 'checkout_1')
      ).resolves.toBe(0);
      mockCheckout({ status: 'completed', paymentId: null, metadata });
      await expect(
        provider.checkSubscription('org-1', 'checkout_1')
      ).resolves.toBe(0);
      expect(applyPaidPeriod).not.toHaveBeenCalled();
    });

    it('uses the same payment identity for webhook and completed Checkout', async () => {
      const event = {
        type: 'payment.succeeded',
        payload: {
          status: 'succeeded',
          id: 'p_1',
          metadata: { ...metadata, checkoutId: 'checkout_1' },
        },
      };
      mockCheckout({
        status: 'completed',
        id: 'checkout_1',
        paymentId: 'p_1',
        metadata,
      });
      await expect(provider.processWebhook(event)).resolves.toEqual({
        ok: true,
      });
      await expect(
        provider.checkSubscription('org-1', 'checkout_1')
      ).resolves.toBe(2);
      const payment = {
        ...metadata,
        allowNewPeriod: false,
        provider: 'yoco',
        paymentId: 'p_1',
        checkoutId: 'checkout_1',
        totalChannels: 5,
      };
      expect(applyPaidPeriod.mock.calls).toEqual([
        [{ ...payment, identifier: 'p_1' }],
        [{ ...payment, identifier: 'checkout_1' }],
      ]);
    });

    it('resolves checkout-only notifications and checks the payment identity', async () => {
      const event = {
        type: 'payment.succeeded',
        payload: {
          status: 'succeeded',
          id: 'p_1',
          metadata: { checkoutId: 'checkout_1' },
        },
      };
      const versioned = { ...metadata, paymentLedgerVersion: '1' };
      mockCheckout({ paymentId: 'p_other', metadata: versioned });
      await expect(provider.processWebhook(event)).resolves.toEqual({
        ok: false,
      });
      expect(applyPaidPeriod).not.toHaveBeenCalled();

      mockCheckout({ paymentId: 'p_1', metadata: versioned });
      await expect(provider.processWebhook(event)).resolves.toEqual({
        ok: true,
      });
      expect(applyPaidPeriod).toHaveBeenCalledWith(
        expect.objectContaining({
          paymentId: 'p_1',
          checkoutId: 'checkout_1',
          allowNewPeriod: true,
        })
      );
    });

    it('allows a new period only for versioned checkout metadata', async () => {
      const versioned = { ...metadata, paymentLedgerVersion: '1' };
      mockCheckout({
        status: 'completed',
        paymentId: 'p_1',
        metadata: versioned,
      });
      await expect(
        provider.checkSubscription('org-1', 'checkout_1')
      ).resolves.toBe(2);
      await expect(
        provider.processWebhook({
          type: 'payment.succeeded',
          payload: { status: 'succeeded', id: 'p_1', metadata: versioned },
        })
      ).resolves.toEqual({ ok: true });
      expect(applyPaidPeriod).toHaveBeenCalledTimes(2);
      expect(
        applyPaidPeriod.mock.calls.every(([payment]) => payment.allowNewPeriod)
      ).toBe(true);
    });

    it('does not report successful provisioning if the activation write fails', async () => {
      mockCheckout({ status: 'completed', paymentId: 'p_1', metadata });
      applyPaidPeriod.mockResolvedValue(false);
      await expect(
        provider.checkSubscription('org-1', 'checkout_1')
      ).resolves.toBe(0);
      await expect(
        provider.processWebhook({
          type: 'payment.succeeded',
          payload: { status: 'succeeded', id: 'p_1', metadata },
        })
      ).resolves.toEqual({ ok: false });
    });
  });

  describe('prepaid period billing contract', () => {
    it('advertises only the actions a prepaid gateway can honour', () => {
      expect(provider.capabilities).toEqual({
        autoRenews: false,
        supportsPortal: false,
        supportsTrials: false,
        supportsCancellation: false,
        supportsInvoices: false,
        // The suite configures YOCO_SECRET_KEY in beforeEach, so checkout is
        // available; the missing-key case is covered below.
        checkoutAvailable: true,
      });
    });

    it('reports checkout as unavailable without the secret key', () => {
      jest.replaceProperty(process, 'env', {
        ...process.env,
        YOCO_SECRET_KEY: '',
      });

      expect(provider.capabilities.checkoutAvailable).toBe(false);
    });

    it('reports the paid period end without claiming anything changed', async () => {
      provider.getRenewalDate = jest
        .fn()
        .mockResolvedValue({ renewsAt: 1_800_000_000, trialing: false });
      await expect(provider.setToCancel('org-1', true)).resolves.toEqual({
        cancelAt: 1_800_000_000,
        unchanged: true,
      });
    });
  });

  describe('international list pricing', () => {
    beforeEach(() => {
      jest.replaceProperty(process, 'env', {
        ...process.env,
        FRONTEND_URL: 'https://app.test',
        YOCO_SECRET_KEY: 'test-key',
        YOCO_WEBHOOK_SECRET: `whsec_${key.toString('base64')}`,
      });
      checkoutFetch.mockResolvedValue(
        new Response(
          JSON.stringify({
            redirectUrl: 'https://pay.yoco.test/checkout',
            id: 'checkout_1',
          }),
          { status: 200 }
        )
      );
    });

    it('charges the USD Standard list price as ZAR and records both', async () => {
      await provider.subscribe(
        'track_1',
        'org-1',
        'user-1',
        {
          billing: 'STANDARD',
          period: 'MONTHLY',
          currency: 'USD',
        } as any,
        false
      );

      const [, request] = checkoutFetch.mock.calls[0];
      const body = JSON.parse(request.body);
      expect(body.currency).toBe('ZAR');
      expect(body.amount).toBe(51408);
      expect(body.metadata).toMatchObject({
        tier: 'STANDARD',
        period: 'MONTHLY',
        priceCurrency: 'USD',
        listAmount: 29,
        chargedZar: 514.08,
      });
    });

    it('keeps old clients without currency on the ZAR book', async () => {
      await provider.subscribe(
        'track_1',
        'org-1',
        'user-1',
        { billing: 'PRO', period: 'MONTHLY' } as any,
        false
      );
      const [, request] = checkoutFetch.mock.calls[0];
      expect(JSON.parse(request.body).amount).toBe(39900);
    });
  });
});
