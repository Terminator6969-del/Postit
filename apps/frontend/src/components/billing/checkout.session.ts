// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  isZaTier,
  type ZaTier,
} from '@postitza/nestjs-libraries/services/payment/pricing.za';

type Period = 'MONTHLY' | 'YEARLY';
type CheckoutFetch = (url: string, options?: RequestInit) => Promise<Response>;
type BillingSnapshot = {
  orgId: string;
  tier: ZaTier | 'FREE';
  period: Period | null;
  cancelAt: number | null;
  identifier: string | null;
  provider: string | null;
};

export type CheckoutBillingBaseline = BillingSnapshot;
export type CheckoutSession = {
  orgId: string;
  checkoutId: string;
  tier: ZaTier;
  period: Period;
  startedAt: number;
  baseline?: CheckoutBillingBaseline;
};

// One active checkout per tab, owned by one organization. Keeping an older
// record per org could select the wrong attempt after an organization switch.
const SESSION_KEY = 'postitza:yoco-checkout:v1';
const MAX_AGE = 60 * 60 * 1000;
const REQUEST_TIMEOUT = 3000;
const ID_PARAMS = [
  'checkoutId',
  'checkout_id',
  'checkoutID',
  'id',
  'check',
  'paymentId',
  'payment_id',
];

const isCheckoutId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,150}$/.test(value);
const isPeriod = (value: unknown): value is Period =>
  value === 'MONTHLY' || value === 'YEARLY';

export function readCheckoutReturnId(
  params: Record<string, string | string[] | undefined>
): string | null {
  for (const name of ID_PARAMS) {
    const value = params[name];
    if (value !== undefined) {
      // An invalid/ambiguous explicit ID must not silently select stored data.
      return isCheckoutId(value) ? value : '';
    }
  }
  return null;
}

export function saveCheckoutSession({
  orgId,
  checkoutId,
  tier,
  period,
  baseline,
}: {
  orgId?: string;
  checkoutId: unknown;
  tier: string;
  period: string;
  baseline?: CheckoutBillingBaseline;
}) {
  try {
    const storage = window.sessionStorage;
    // Even starting checkout without a usable ID supersedes the old attempt.
    storage.removeItem(SESSION_KEY);
    if (
      !orgId ||
      !isCheckoutId(checkoutId) ||
      !isZaTier(tier) ||
      !isPeriod(period)
    ) {
      return;
    }
    storage.setItem(
      SESSION_KEY,
      JSON.stringify({
        orgId,
        checkoutId,
        tier,
        period,
        startedAt: Date.now(),
        baseline: baseline?.orgId === orgId ? baseline : undefined,
      } satisfies CheckoutSession)
    );
  } catch {
    // Storage may be blocked. Explicit IDs and the payment webhook still work.
  }
}

export function readCheckoutSession(
  orgId: string
): CheckoutSession | undefined {
  try {
    const stored = window.sessionStorage.getItem(SESSION_KEY);
    if (!stored) return;
    const session: CheckoutSession = JSON.parse(stored);
    const age = Date.now() - session.startedAt;
    if (
      session.orgId === orgId &&
      isCheckoutId(session.checkoutId) &&
      isZaTier(session.tier) &&
      isPeriod(session.period) &&
      Number.isFinite(age) &&
      age >= 0 &&
      age < MAX_AGE
    ) {
      return session;
    }
  } catch {
    // Malformed or unavailable storage is the same as a missing session.
  }
}

export function clearCheckoutSession(orgId: string, checkoutId: string) {
  try {
    if (readCheckoutSession(orgId)?.checkoutId === checkoutId) {
      window.sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Another attempt must not be deleted to recover from a storage error.
  }
}

// useFetch's response hook may deliberately leave the request unresolved, so
// abort alone is not enough to bound how long a return page waits for it.
export async function readCheckoutJson(
  fetch: CheckoutFetch,
  path: string,
  signal?: AbortSignal
): Promise<unknown> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) return undefined;
  signal?.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(cancel, REQUEST_TIMEOUT);
  try {
    return await Promise.race([
      new Promise<undefined>((resolve) => {
        controller.signal.addEventListener('abort', () => resolve(undefined), {
          once: true,
        });
      }),
      (async () => {
        const response = await fetch(path, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) return undefined;
        const text = await response.text();
        // Nest can serialize a null subscription as an empty response.
        return text ? JSON.parse(text) : null;
      })(),
    ]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}

export async function loadCheckoutSelf(
  fetch: CheckoutFetch,
  signal?: AbortSignal
) {
  const data = (await readCheckoutJson(fetch, '/user/self', signal)) as
    | {
        orgId?: unknown;
        tier?: unknown;
        isTrailing?: unknown;
        isLifetime?: unknown;
      }
    | null
    | undefined;
  // This is the API's raw tier string, not useUser()'s pricing object.
  if (!data || typeof data.orgId !== 'string' || !data.orgId) return;
  return { ...data, orgId: data.orgId };
}

export async function loadCheckoutBillingBaseline(
  fetch: CheckoutFetch,
  orgId: string | undefined,
  signal?: AbortSignal
): Promise<CheckoutBillingBaseline | undefined> {
  if (!orgId) return;
  const [self, snapshot] = await Promise.all([
    loadCheckoutSelf(fetch, signal),
    readCheckoutJson(fetch, '/billing', signal),
  ]);
  if (self?.orgId !== orgId) return;
  return readBillingSnapshot(snapshot, orgId, self.tier);
}

export function readBillingSnapshot(
  snapshot: unknown,
  orgId: string,
  selfTier: unknown
): CheckoutBillingBaseline | undefined {
  if (snapshot === null && selfTier === 'FREE') {
    return {
      orgId,
      tier: 'FREE',
      period: null,
      cancelAt: null,
      identifier: null,
      provider: null,
    };
  }
  const data = snapshot as
    | {
        organizationId?: unknown;
        subscriptionTier?: unknown;
        period?: unknown;
        cancelAt?: unknown;
        identifier?: unknown;
        provider?: unknown;
        deletedAt?: unknown;
        isLifetime?: unknown;
      }
    | null
    | undefined;
  if (
    data?.organizationId !== orgId ||
    !isZaTier(data.subscriptionTier) ||
    data.deletedAt ||
    data.isLifetime ||
    selfTier !== data.subscriptionTier ||
    !isPeriod(data.period)
  ) {
    return;
  }
  const end =
    typeof data.cancelAt === 'string' ? Date.parse(data.cancelAt) : NaN;
  return {
    orgId,
    tier: data.subscriptionTier,
    period: data.period,
    cancelAt: Number.isFinite(end) ? end : null,
    identifier: typeof data.identifier === 'string' ? data.identifier : null,
    provider: typeof data.provider === 'string' ? data.provider : null,
  };
}

export function compareCheckoutBilling(
  session: CheckoutSession,
  live: BillingSnapshot | undefined,
  now = Date.now()
): 'unchanged' | 'updated' | 'confirmed' {
  const { baseline } = session;
  if (
    !baseline ||
    baseline.orgId !== session.orgId ||
    live?.orgId !== session.orgId ||
    live.provider !== 'yoco' ||
    live.tier !== session.tier ||
    live.period !== session.period ||
    !live.cancelAt ||
    live.cancelAt <= now ||
    (baseline.tier !== 'FREE' &&
      (!baseline.cancelAt || live.cancelAt <= baseline.cancelAt))
  ) {
    return 'unchanged';
  }
  // Webhook writes usually identify the payment rather than the checkout.
  // A changed plan alone never proves that this exact checkout was applied.
  return live.identifier === session.checkoutId &&
    live.identifier !== baseline.identifier
    ? 'confirmed'
    : 'updated';
}
