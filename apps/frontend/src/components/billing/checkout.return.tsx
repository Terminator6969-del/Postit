// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import useSWR, { useSWRConfig } from 'swr';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import {
  clearCheckoutSession,
  compareCheckoutBilling,
  loadCheckoutSelf,
  readBillingSnapshot,
  readCheckoutJson,
  readCheckoutSession,
} from './checkout.session';

const POLL_INTERVAL = 2000;
const POLL_WINDOW = 30000;
const MAX_POLLS = 12;

type State = 'confirmed' | 'updated' | 'unconfirmed' | 'unavailable';
type Verification = { state: State; orgId?: string; checkoutId?: string };

function waitForNextCheck(signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, POLL_INTERVAL);
    signal.addEventListener('abort', finish, { once: true });
  });
}

async function verifyCheckout(
  fetch: ReturnType<typeof useFetch>,
  explicitId: string | null,
  signal: AbortSignal
): Promise<Verification> {
  if (explicitId === '') return { state: 'unavailable' };
  const initial = await loadCheckoutSelf(fetch, signal);
  if (!initial?.orgId) return { state: 'unconfirmed' };
  const orgId = initial.orgId;
  const saved = readCheckoutSession(orgId);
  const checkoutId = explicitId ?? saved?.checkoutId;
  if (!checkoutId) return { state: 'unavailable' };
  const session = saved?.checkoutId === checkoutId ? saved : undefined;
  const currentAttempt = () => {
    const active = readCheckoutSession(orgId);
    return (
      active?.checkoutId === session?.checkoutId &&
      active?.startedAt === session?.startedAt
    );
  };

  let updated = false;
  for (let attempt = 0; attempt < MAX_POLLS && !signal.aborted; attempt++) {
    const self =
      attempt === 0 ? initial : await loadCheckoutSelf(fetch, signal);
    if (self && self.orgId !== orgId) return { state: 'unavailable' };
    if (explicitId === null && !currentAttempt())
      return { state: 'unavailable' };

    if (self && !signal.aborted) {
      // A webhook-applied plan can already be visible even when Yoco's checkout
      // lookup is unavailable. Require fresh account data and a changed baseline.
      if (
        session?.baseline &&
        currentAttempt() &&
        self.isTrailing === false &&
        self.isLifetime === false
      ) {
        const snapshot = await readCheckoutJson(fetch, '/billing', signal);
        const change = compareCheckoutBilling(
          session,
          readBillingSnapshot(snapshot, orgId, self.tier)
        );
        if (change !== 'unchanged' && !signal.aborted && currentAttempt()) {
          const latest = await loadCheckoutSelf(fetch, signal);
          if (latest && latest.orgId !== orgId) return { state: 'unavailable' };
          if (
            latest?.orgId === orgId &&
            latest.tier === session.tier &&
            currentAttempt()
          ) {
            if (change === 'confirmed')
              return { state: 'confirmed', orgId, checkoutId };
            updated = true;
          }
        }
      }

      if (signal.aborted) break;
      if (explicitId === null && !currentAttempt())
        return { state: 'unavailable' };
      const result = (await readCheckoutJson(
        fetch,
        `/billing/check/${encodeURIComponent(checkoutId)}`,
        signal
      )) as { status?: unknown } | undefined;
      if (!signal.aborted && result?.status === 2) {
        const latest = await loadCheckoutSelf(fetch, signal);
        if (latest && latest.orgId !== orgId) return { state: 'unavailable' };
        if (
          latest?.orgId === orgId &&
          (explicitId !== null || currentAttempt())
        ) {
          return { state: 'confirmed', orgId, checkoutId };
        }
      }
      if (result?.status === 1) break;
    }
    if (attempt + 1 < MAX_POLLS) await waitForNextCheck(signal);
  }

  if (explicitId === null && !currentAttempt()) return { state: 'unavailable' };
  return { state: updated ? 'updated' : 'unconfirmed' };
}

function useCheckoutVerification(explicitId: string | null, retry: number) {
  const fetch = useFetch();
  const [run, setRun] = useState<{
    retry: number;
    explicitId: string | null;
    controller: AbortController;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    setRun({ retry, explicitId, controller });
    const deadline = setTimeout(() => controller.abort(), POLL_WINDOW);
    return () => {
      clearTimeout(deadline);
      controller.abort();
    };
  }, [explicitId, retry]);

  return useSWR(
    run?.retry === retry && run.explicitId === explicitId
      ? // `retry` is part of the key: a new AbortController hashes the same as
        // the old one, so "Check again" must be what changes the key.
        ([
          'billing-checkout-return',
          explicitId,
          retry,
          run.controller,
        ] as const)
      : null,
    ([, id, , controller]) => verifyCheckout(fetch, id, controller.signal),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
    }
  ).data;
}

export function CheckoutSuccess({ checkoutId }: { checkoutId: string | null }) {
  const t = useT();
  const [retry, setRetry] = useState(0);
  const result = useCheckoutVerification(checkoutId, retry);
  const { mutate } = useSWRConfig();

  useEffect(() => {
    if (result?.state !== 'confirmed' || !result.orgId || !result.checkoutId)
      return;
    clearCheckoutSession(result.orgId, result.checkoutId);
    void mutate('/user/self');
    void mutate('/billing');
    void mutate('/billing/renewal');
    void mutate('/billing/invoices');
  }, [mutate, result]);

  switch (result?.state) {
    case 'confirmed':
      return (
        <ReturnMessage
          title={t('billing_payment_confirmed', 'Payment confirmed')}
          detail={t(
            'billing_payment_confirmed_help',
            'Your plan is active. Next, turn your channels into a month of ready-to-review drafts.'
          )}
          primaryAction={{
            href: '/launches?firstMonth=1',
            label: t('billing_plan_first_month', 'Plan my first month'),
          }}
        />
      );
    case 'updated':
      return (
        <ReturnMessage
          title={t(
            'billing_payment_plan_updated',
            'Your billing plan has updated'
          )}
          detail={t(
            'billing_payment_plan_updated_help',
            'We could not verify this checkout automatically. Check your plan in Billing, or check the payment here again.'
          )}
          retry={() => setRetry((count) => count + 1)}
        />
      );
    case 'unavailable':
      return (
        <ReturnMessage
          title={t(
            'billing_payment_cannot_verify',
            'We could not verify this checkout automatically'
          )}
          detail={t(
            'billing_payment_cannot_find_help',
            'Check that you are signed in to the organization you paid for. If you were charged, check Billing or contact support with your Yoco receipt before paying again.'
          )}
          retry={() => setRetry((count) => count + 1)}
        />
      );
    case 'unconfirmed':
      return (
        <ReturnMessage
          title={t(
            'billing_payment_not_confirmed',
            'Payment not confirmed yet'
          )}
          detail={t(
            'billing_payment_not_confirmed_help',
            'The payment has not been confirmed. If you were charged, wait a minute and refresh this page, or contact support with your Yoco receipt.'
          )}
          retry={() => setRetry((count) => count + 1)}
        />
      );
    default:
      return (
        <ReturnMessage
          title={t('billing_confirming_payment', 'Confirming your payment…')}
          detail={t(
            'billing_payment_checking_help',
            'We are checking whether your prepaid plan is ready. This can take a moment.'
          )}
        />
      );
  }
}

export function CheckoutExit({ state }: { state: 'cancel' | 'failure' }) {
  const t = useT();
  const cancelled = state === 'cancel';
  return (
    <ReturnMessage
      title={
        cancelled
          ? t('billing_checkout_cancelled', 'You left checkout')
          : t(
              'billing_checkout_interrupted',
              'Checkout did not report a completed payment'
            )
      }
      detail={t(
        'billing_checkout_exit_help',
        'You can return to Billing to review your plan. If you see a charge, check Billing or contact support with your Yoco receipt before paying again.'
      )}
    />
  );
}

function ReturnMessage({
  title,
  detail,
  retry,
  primaryAction,
}: {
  title: string;
  detail: string;
  retry?: () => void;
  primaryAction?: { href: string; label: string };
}) {
  const t = useT();
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center gap-6 px-5 py-12 text-newTextColor">
      <div
        role="status"
        className="space-y-3 border-s-2 border-btnPrimary ps-4"
      >
        <h1 className="text-2xl font-semibold leading-tight">{title}</h1>
        <p className="max-w-prose text-sm leading-relaxed text-newTextColor/80">
          {detail}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        {primaryAction ? (
          <Link
            replace
            href={primaryAction.href}
            className="inline-flex min-h-[44px] items-center rounded-lg bg-btnPrimary px-4 text-sm font-medium text-white focus-visible:ring-2 focus-visible:ring-btnPrimary focus-visible:ring-offset-2 focus-visible:ring-offset-newBgColor"
          >
            {primaryAction.label}
          </Link>
        ) : (
          <Link
            replace
            href="/billing"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-btnPrimary px-4 text-sm font-medium text-white focus-visible:ring-2 focus-visible:ring-btnPrimary focus-visible:ring-offset-2 focus-visible:ring-offset-newBgColor"
          >
            {t('billing_go_to_billing', 'Go to billing')}
          </Link>
        )}
        {primaryAction && (
          <Link
            replace
            href="/billing"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-newSep px-4 text-sm font-medium hover:bg-boxHover focus-visible:ring-2 focus-visible:ring-btnPrimary focus-visible:ring-offset-2 focus-visible:ring-offset-newBgColor"
          >
            {t('billing_go_to_billing', 'Go to billing')}
          </Link>
        )}
        {retry && (
          <button
            type="button"
            onClick={retry}
            className="min-h-[44px] rounded-lg border border-newSep px-4 text-sm font-medium hover:bg-boxHover focus-visible:ring-2 focus-visible:ring-btnPrimary focus-visible:ring-offset-2 focus-visible:ring-offset-newBgColor"
          >
            {t('billing_checkout_check_again', 'Check again')}
          </button>
        )}
      </div>
    </main>
  );
}
