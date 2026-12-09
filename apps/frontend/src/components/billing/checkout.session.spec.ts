// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  clearCheckoutSession,
  compareCheckoutBilling,
  loadCheckoutBillingBaseline,
  readBillingSnapshot,
  readCheckoutJson,
  readCheckoutReturnId,
  readCheckoutSession,
  saveCheckoutSession,
  type CheckoutSession,
} from './checkout.session';

const checkout = {
  orgId: 'org_a',
  checkoutId: 'checkout_a',
  tier: 'PRO',
  period: 'YEARLY',
} as const;
const now = Date.UTC(2026, 11, 1);
const end = '2027-12-01T00:00:00.000Z';
const paid = {
  organizationId: 'org_a',
  subscriptionTier: 'PRO',
  period: 'YEARLY',
  cancelAt: end,
  identifier: 'checkout_a',
  provider: 'yoco',
};

beforeEach(() => {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      sessionStorage: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => data.set(key, value),
        removeItem: (key: string) => data.delete(key),
      },
    },
  });
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'window');
  jest.useRealTimers();
});

it('accepts explicit checkout IDs and rejects ambiguous or malformed IDs without falling back', () => {
  expect(readCheckoutReturnId({ checkoutId: 'checkout_a', id: 'other' })).toBe(
    'checkout_a'
  );
  expect(readCheckoutReturnId({ check: 'checkout_legacy' })).toBe(
    'checkout_legacy'
  );
  expect(
    readCheckoutReturnId({ checkoutId: ['checkout_a', 'checkout_b'] })
  ).toBe('');
  expect(readCheckoutReturnId({ checkoutId: 'checkout/other' })).toBe('');
  expect(readCheckoutReturnId({})).toBeNull();
});

it('keeps only the latest attempt and never reads or clears a different org or attempt', () => {
  saveCheckoutSession(checkout);
  expect(readCheckoutSession('org_b')).toBeUndefined();
  saveCheckoutSession({ ...checkout, checkoutId: 'checkout_b' });
  clearCheckoutSession('org_a', 'checkout_a');
  clearCheckoutSession('org_b', 'checkout_b');
  expect(readCheckoutSession('org_a')?.checkoutId).toBe('checkout_b');
  saveCheckoutSession({
    ...checkout,
    orgId: 'org_b',
    checkoutId: 'checkout_c',
  });
  expect(readCheckoutSession('org_a')).toBeUndefined();
  clearCheckoutSession('org_b', 'checkout_c');
  expect(readCheckoutSession('org_b')).toBeUndefined();
});

it('expires saved attempts and does not restore one superseded by a checkout with no ID', () => {
  jest.useFakeTimers({ now });
  saveCheckoutSession(checkout);
  expect(readCheckoutSession('org_a')).toBeDefined();
  jest.setSystemTime(now + 60 * 60 * 1000);
  expect(readCheckoutSession('org_a')).toBeUndefined();
  saveCheckoutSession(checkout);
  saveCheckoutSession({ ...checkout, checkoutId: undefined });
  expect(readCheckoutSession('org_a')).toBeUndefined();
});

it('does not treat a pre-existing identical plan or an unrelated payment as confirmation', () => {
  const baseline = readBillingSnapshot(paid, 'org_a', 'PRO');
  const session: CheckoutSession = { ...checkout, startedAt: now, baseline };
  expect(compareCheckoutBilling(session, baseline, now)).toBe('unchanged');
  const later = { ...paid, cancelAt: '2028-12-01T00:00:00.000Z' };
  const other = readBillingSnapshot(
    { ...later, identifier: 'payment_b' },
    'org_a',
    'PRO'
  );
  expect(compareCheckoutBilling(session, other, now)).toBe('updated');
  expect(
    compareCheckoutBilling(session, { ...other!, orgId: 'org_b' }, now)
  ).toBe('unchanged');
});

it('confirms a correlated paid activation or period change only in the requested tier and period', () => {
  const initial = readBillingSnapshot(null, 'org_a', 'FREE');
  const session: CheckoutSession = {
    ...checkout,
    startedAt: now,
    baseline: initial,
  };
  const live = readBillingSnapshot(paid, 'org_a', 'PRO');
  expect(compareCheckoutBilling(session, live, now)).toBe('confirmed');
  expect(
    compareCheckoutBilling({ ...session, period: 'MONTHLY' }, live, now)
  ).toBe('unchanged');
  expect(
    compareCheckoutBilling(
      session,
      readBillingSnapshot(paid, 'org_a', { current: 'PRO' }),
      now
    )
  ).toBe('unchanged');
  expect(
    compareCheckoutBilling({ ...session, baseline: undefined }, live, now)
  ).toBe('unchanged');
});

it('takes a fresh no-plan baseline only for the current org, including an empty Nest response', async () => {
  const fetch = jest.fn(async (path: string) =>
    path === '/user/self'
      ? Response.json({ orgId: 'org_a', tier: 'FREE' })
      : new Response(null, { status: 200 })
  );
  expect(await loadCheckoutBillingBaseline(fetch, 'org_a')).toMatchObject({
    orgId: 'org_a',
    tier: 'FREE',
    cancelAt: null,
  });
  expect(await loadCheckoutBillingBaseline(fetch, 'org_b')).toBeUndefined();
});

it('bounds requests even when the authenticated fetch wrapper never settles', async () => {
  jest.useFakeTimers();
  const fetch = jest.fn(() => new Promise<Response>(() => {}));
  const result = readCheckoutJson(fetch, '/billing');
  await jest.advanceTimersByTimeAsync(3000);
  await expect(result).resolves.toBeUndefined();
});
