// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSWRConfig } from 'swr';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useT } from '@postitza/react/translation/get.transation.service.client';

// Yoco appends the checkout id to the success URL. The exact parameter name
// is still a sandbox assumption, so accept the plausible spellings rather
// than leaving a paying customer unprovisioned over a query-string detail.
const ID_PARAMS = [
  'checkoutId',
  'checkout_id',
  'checkoutID',
  'id',
  'paymentId',
  'payment_id',
  'check',
];

export default function BillingSuccessPage() {
  const params = useSearchParams();
  const router = useRouter();
  const fetch = useFetch();
  const { mutate } = useSWRConfig();
  const t = useT();
  const [state, setState] = useState<'pending' | 'done' | 'failed'>('pending');
  const attempts = useRef(0);

  const checkoutId =
    ID_PARAMS.map((name) => params.get(name)).find(Boolean) || '';

  useEffect(() => {
    if (!checkoutId) {
      // The webhook is authoritative; with no id we can only ask the user to
      // refresh in a moment.
      return;
    }

    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout>;

    const poll = async () => {
      try {
        const response = await fetch(
          `/billing/check/${encodeURIComponent(checkoutId)}`
        );
        const { status } = await response.json();
        if (cancelled) return;

        if (status === 2) {
          setState('done');
          mutate('/user/self');
          mutate('/billing/renewal');
          mutate('/billing/invoices');
          timeout = setTimeout(() => router.replace('/billing'), 1200);
          return;
        }
        if (status === 1) {
          setState('failed');
          return;
        }
      } catch {
        // A delayed webhook or a cold backend is normal right after redirect.
      }
      attempts.current += 1;
      if (attempts.current >= 20) {
        setState('failed');
        return;
      }
      timeout = setTimeout(poll, 1500);
    };

    poll();
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [checkoutId, fetch, mutate, router]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[16px] p-[40px] text-center">
      <div className="text-[24px] font-[600]">
        {state === 'pending'
          ? t('billing_confirming_payment', 'Confirming your payment…')
          : state === 'done'
          ? t('billing_payment_confirmed', 'Payment confirmed')
          : t('billing_payment_not_confirmed', 'Payment not confirmed yet')}
      </div>
      <div className="text-[14px] text-textItemBlur max-w-[480px]">
        {state === 'failed'
          ? t(
              'billing_payment_not_confirmed_help',
              'The payment has not been confirmed. If you were charged, wait a minute and refresh this page, or contact support with your Yoco receipt.'
            )
          : t(
              'billing_payment_pending_help',
              'This page confirms your plan even if the payment webhook is delayed. Please keep it open for a moment.'
            )}
      </div>
      <button
        type="button"
        onClick={() => router.replace('/billing')}
        className="mt-[8px] h-[40px] px-[20px] rounded-[10px] border border-newColColor"
      >
        {t('billing_go_to_billing', 'Go to billing')}
      </button>
    </div>
  );
}
