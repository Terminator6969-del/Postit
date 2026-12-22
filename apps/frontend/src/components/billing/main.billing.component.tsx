// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@postitza/react/form/button';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { Subscription } from '@prisma/client';
import ReactLoading from '@postitza/frontend/components/layout/loading';
import { deleteDialog } from '@postitza/react/helpers/delete.dialog';
import { useToaster } from '@postitza/react/toaster/toaster';
import clsx from 'clsx';
import { capitalize } from 'lodash';
import { pricing } from '@postitza/nestjs-libraries/database/prisma/subscriptions/pricing';
import {
  isZaTier,
  pricingZa,
  ZA_CURRENCY,
  chargeZarForCurrency,
  priceForCurrency,
  zaTiers,
  yearlySavingPercent,
  type ZaTier,
} from '@postitza/nestjs-libraries/services/payment/pricing.za';
import { FAQComponent } from '@postitza/frontend/components/billing/faq.component';
import { useBillingFeatures } from '@postitza/frontend/components/billing/first.billing.component';
import { BillingHistory } from '@postitza/frontend/components/billing/billing.history.component';
import useSWR, { useSWRConfig } from 'swr';
import { useUser } from '@postitza/frontend/components/layout/user.context';
import { useRouter, useSearchParams } from 'next/navigation';
import { useVariables } from '@postitza/react/helpers/variable.context';
import { useModals } from '@postitza/frontend/components/layout/new-modal';
import { useFireEvents } from '@postitza/helpers/utils/use.fire.events';
import { useUtmUrl } from '@postitza/helpers/utils/utm.saver';
import { useTrack } from '@postitza/react/helpers/use.track';
import { TrackEnum } from '@postitza/nestjs-libraries/user/track.enum';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { FinishTrial } from '@postitza/frontend/components/billing/finish.trial';
import { fromUtc } from '@postitza/frontend/components/layout/set.timezone';
import { timer } from '@postitza/helpers/utils/timer';
import { useDubClickId } from '@postitza/frontend/components/layout/dubAnalytics';
import { LogoutComponent } from '@postitza/frontend/components/layout/logout.component';
import type { PaymentCapabilities } from '@postitza/nestjs-libraries/services/payment/payment.provider.interface';
import {
  loadCheckoutBillingBaseline,
  saveCheckoutSession,
} from '@postitza/frontend/components/billing/checkout.session';
import useCookie from 'react-use-cookie';
import { formatCurrencyAmount } from '@postitza/nestjs-libraries/services/payment/display.currency';
import { useCurrency } from '@postitza/frontend/components/layout/currency.context';

type SubscriptionWithPlatform = Subscription & {
  platform?: 'web' | 'mobile';
};

type BillingTier = 'FREE' | ZaTier;

// Keep the existing upgrade/downgrade order, including the free plan.
const billingTiers = Object.keys(pricing).filter(
  (tier): tier is BillingTier => tier === 'FREE' || isZaTier(tier)
);

const planFeatures = (tier: string) =>
  isZaTier(tier) ? pricingZa[tier].features : pricing.FREE;

// The database enum still carries the retired TEAM tier. A row written before
// the tier was removed is shown as PRO, which is the closest surviving plan.
const asBillingTier = (tier: string | null | undefined): BillingTier =>
  tier === 'FREE' || isZaTier(tier) ? tier : tier === 'TEAM' ? 'PRO' : 'FREE';

// Advertise the smallest yearly discount, so the badge never overstates one.
const minYearlySaving = Math.min(...zaTiers.map(yearlySavingPercent));

// One balance for every AI action: the endpoint ignores `type`, this key just
// keeps the SWR cache name stable.
const useCredits = () => {
  const fetch = useFetch();
  return useSWR<{ credits: number; total?: number; used?: number }>(
    '/copilot/credits',
    async () => {
      const response = await fetch('/copilot/credits');
      if (!response.ok) {
        throw new Error('Failed to load credits');
      }
      return response.json();
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    }
  );
};

const useRenewal = () => {
  const fetch = useFetch();
  return useSWR<{ renewsAt: number | null; trialing: boolean }>(
    '/billing/renewal',
    async () => {
      const response = await fetch('/billing/renewal');
      if (!response.ok) {
        throw new Error('Failed to load renewal date');
      }
      return response.json();
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    }
  );
};

// What this organization's payment provider can do. Every Stripe-only action
// below is gated on these flags, so no provider needs a special case here.
export const useBillingCapabilities = () => {
  const fetch = useFetch();
  return useSWR<PaymentCapabilities>(
    '/billing/capabilities',
    async () => {
      const response = await fetch('/billing/capabilities');
      if (!response.ok) {
        throw new Error('Failed to load billing capabilities');
      }
      return response.json();
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    }
  );
};

const BillingCycle: FC<{
  tier: BillingTier;
  canceled: boolean;
  autoRenews?: boolean;
}> = (props) => {
  const { tier, canceled, autoRenews } = props;
  const features = planFeatures(tier);
  const t = useT();
  const { data: renewal } = useRenewal();
  const { data: credits } = useCredits();

  const usage = [
    {
      label: t('billing_ai_credits', 'AI credits'),
      total: features.credits,
      left: credits?.credits,
    },
  ].filter((p) => p.total);

  return (
    <div className="flex items-center gap-[16px] rounded-[12px] border border-newTableBorder bg-newBgColorInner shadow-previewShadow px-[24px] py-[20px] mobile:flex-col mobile:items-stretch mobile:p-[16px]">
      <div className="w-[48px] h-[48px] rounded-full bg-[#612bd3]/10 text-[#612bd3] flex items-center justify-center shrink-0 mobile:hidden">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      </div>
      <div className="flex-1 flex flex-col gap-[4px]">
        <div className="text-[16px] font-[600]">
          {t('billing_cycle', 'Billing cycle')}
        </div>
        <div className="text-[14px] text-textItemBlur">
          {/* A prepaid plan always carries an end date, so it still has a date
              to show even though `canceled` is true. */}
          {(!canceled || autoRenews === false) && !!renewal?.renewsAt && (
            <>
              {renewal.trialing
                ? t(
                    'billing_trial_ends_on',
                    'Your free trial ends and your first payment is charged on'
                  )
                : autoRenews === false
                ? t('billing_paid_period_ends_on', 'Your paid period ends on')
                : t('billing_renews_on', 'Your plan renews on')}{' '}
              <bdi className="font-[600] text-newTextColor">
                {fromUtc(renewal.renewsAt * 1000).format('D MMM, YYYY')}
              </bdi>
              {'. '}
            </>
          )}
          {t(
            'billing_ai_credits_reset_monthly',
            'AI credits reset every month.'
          )}
        </div>
      </div>
      <div className="flex gap-[8px] mobile:flex-col">
        {usage.map((p) => (
          <div
            key={p.label}
            className="flex flex-col gap-[2px] min-w-[120px] rounded-[8px] border border-newTableBorder px-[16px] py-[10px]"
          >
            <div className="text-[12px] text-textItemBlur">{p.label}</div>
            <div className="text-[16px] font-[600]">
              {typeof p.left === 'number' ? Math.max(p.left, 0) : '-'}
              <span className="text-[14px] font-[400] text-textItemBlur">
                {' / '}
                {p.total}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

type PlanAction = {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  variant: 'primary' | 'simple' | 'current' | 'danger';
};

const planButton = {
  primary: 'bg-btnPrimary text-white hover:bg-[#5023b8]',
  simple: 'bg-btnSimple text-btnText hover:opacity-80',
  current: 'bg-newBgLineColor text-textItemBlur',
  danger: 'bg-red-500 text-white hover:bg-red-600',
};

const PlanCard: FC<{
  name: BillingTier;
  price: number;
  yearly: boolean;
  current: boolean;
  action: PlanAction;
  loading: boolean;
  disabled: boolean;
  highlighted?: boolean;
  note?: React.ReactNode;
}> = (props) => {
  const { name, price, yearly, current, action, loading, disabled, note } =
    props;
  const t = useT();
  const features = useBillingFeatures(planFeatures(name));
  const currency = useCurrency();

  return (
    <div
      className={clsx(
        'relative flex flex-col gap-[20px] rounded-[12px] border p-[24px] mobile:p-[20px]',
        current
          ? 'border-transparent bg-gradient-to-b from-seventh to-btnPrimary text-white shadow-lg shadow-purple-500/25'
          : props.highlighted
          ? 'border-newTableBorder bg-newBgColorInner shadow-previewShadow ring-2 ring-[#C9A9FF]'
          : 'border-newTableBorder bg-newBgColorInner shadow-previewShadow'
      )}
    >
      {[
        'top-[10px] start-[10px]',
        'top-[10px] end-[10px]',
        'bottom-[10px] start-[10px]',
        'bottom-[10px] end-[10px]',
      ].map((position) => (
        <span
          key={position}
          className={clsx(
            'absolute w-[8px] h-[8px] rounded-full border pointer-events-none',
            position,
            current
              ? 'border-white/25 bg-white/10'
              : 'border-newTableBorder bg-newBgColor'
          )}
        />
      ))}
      <div className="flex items-center justify-between gap-[8px] min-h-[26px]">
        <div className="text-[18px] font-[600]">{capitalize(name)}</div>
        {name === 'PRO' && !current && (
          <div className="flex items-center h-[26px] px-[10px] rounded-full border border-[#FC69FF]/40 text-[11px] font-[600] uppercase text-[#FC69FF] whitespace-nowrap">
            {t('billing_most_popular', 'Most popular')}
          </div>
        )}
        {current && (
          <div className="flex items-center gap-[6px] h-[26px] px-[10px] rounded-full bg-white/15 text-[12px] font-[600] uppercase whitespace-nowrap">
            <span className="w-[6px] h-[6px] rounded-full bg-[#32D583]" />
            {t('active', 'Active')}
          </div>
        )}
      </div>
      <div className="flex items-baseline gap-[6px]">
        <div className="text-[40px] leading-[48px] font-[600] tracking-tight">
          {formatCurrencyAmount(price, currency)}
        </div>
        <div
          className={clsx(
            'text-[14px]',
            current ? 'text-white/70' : 'text-textItemBlur'
          )}
        >
          {yearly
            ? t('billing_per_year', '/ year')
            : t('billing_per_month', '/ month')}
        </div>
      </div>
      <div className="relative flex flex-col mb-[8px]">
        <button
          type="button"
          onClick={action.onClick}
          disabled={disabled}
          className={clsx(
            'h-[44px] px-[16px] rounded-[8px] text-[15px] font-[600] flex items-center justify-center transition-all',
            current
              ? action.variant === 'current'
                ? 'bg-white/15 text-white'
                : 'bg-white text-btnPrimary hover:bg-white/90'
              : planButton[action.variant],
            disabled ? 'cursor-default' : 'cursor-pointer',
            disabled && action.variant !== 'current' && 'opacity-50'
          )}
        >
          {loading ? (
            <ReactLoading
              type="spin"
              color="currentColor"
              width={18}
              height={18}
            />
          ) : (
            action.label
          )}
        </button>
        {!!note && (
          <div
            className={clsx(
              'absolute top-full inset-x-0 h-[28px] flex items-center justify-center text-[12px]',
              current ? 'text-white/70' : 'text-textItemBlur'
            )}
          >
            {note}
          </div>
        )}
      </div>
      <div
        className={clsx(
          'h-[1px]',
          current ? 'bg-white/15' : 'bg-newTableBorder'
        )}
      />
      <div className="flex flex-col gap-[12px] text-[14px] leading-[20px]">
        {features.map((feature) => (
          <div
            key={feature.key}
            className={clsx(
              'flex gap-[10px]',
              current ? 'text-white' : 'text-newTextColor/90'
            )}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              className={clsx(
                'shrink-0',
                current ? 'text-white/75' : 'text-[#8b5cf6]'
              )}
            >
              <circle
                cx="10"
                cy="10"
                r="7.75"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M7 10.25L9 12.25L13 8.25"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div>{feature.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const Accept: FC<{ resolve: (res: boolean) => void }> = ({ resolve }) => {
  const [loading, setLoading] = useState(false);
  const fetch = useFetch();
  const toaster = useToaster();
  const t = useT();

  const apply = useCallback(async () => {
    setLoading(true);
    await fetch('/billing/apply-discount', {
      method: 'POST',
    });

    resolve(true);
    toaster.show('50% discount applied successfully');
  }, []);

  return (
    <div>
      <div className="mb-[20px]">
        Would you accept 50% discount for 3 months instead? 🙏🏻
      </div>
      <div className="mb-[20px] text-[14px] text-textItemBlur">
        {t(
          'billing_discount_modal_still_active',
          'Your subscription is still active. Choose one of the options below to continue.'
        )}
      </div>
      <div className="flex gap-[10px]">
        <Button loading={loading} onClick={apply}>
          Apply 50% discount for 3 months
        </Button>
        <Button onClick={() => resolve(false)} className="!bg-red-800">
          Cancel my subscription
        </Button>
      </div>
    </div>
  );
};
export const MainBillingComponent: FC<{
  sub?: SubscriptionWithPlatform;
}> = (props) => {
  const { sub } = props;
  const { isGeneral } = useVariables();
  const { mutate } = useSWRConfig();
  const fetch = useFetch();
  const toast = useToaster();
  const user = useUser();
  const dub = useDubClickId();
  const [fbc] = useCookie('_fbc', '');
  const [fbp] = useCookie('_fbp', '');
  const events = useFireEvents();
  const modal = useModals();
  const router = useRouter();
  const utm = useUtmUrl();
  const track = useTrack();
  const t = useT();
  const currency = useCurrency();
  const queryParams = useSearchParams();
  // Arriving from /pricing?plan=PRO: make the chosen card obvious instead of
  // leaving the customer to find it again.
  const requestedPlan = (queryParams.get('plan') || '').toUpperCase();
  const { data: capabilities } = useBillingCapabilities();
  const [finishTrial, setFinishTrial] = useState(
    !!queryParams.get('finishTrial')
  );

  // Nothing to finish on a prepaid plan: the payment was taken at checkout.
  useEffect(() => {
    if (capabilities && !capabilities.supportsTrials) {
      setFinishTrial(false);
    }
  }, [capabilities]);

  const finishTrialNow = useCallback(async () => {
    if (
      await deleteDialog(
        t(
          'finish_trial_confirmation',
          "Ending the trial charges your plan's first payment today instead of at the end of the trial. Continue?"
        ),
        t('finish_trial_charge_me_now', 'End trial and pay now'),
        t('trial', 'Trial')
      )
    ) {
      setFinishTrial(true);
    }
  }, []);

  const [subscription, setSubscription] = useState<
    SubscriptionWithPlatform | undefined
  >(sub);
  const [loading, setLoading] = useState<boolean>(false);
  // which button started the request, so only that one shows a spinner
  const [clicked, setClicked] = useState('');
  const [period, setPeriod] = useState<'MONTHLY' | 'YEARLY'>(
    subscription?.period || 'MONTHLY'
  );
  const [monthlyOrYearly, setMonthlyOrYearly] = useState<'on' | 'off'>(
    period === 'MONTHLY' ? 'off' : 'on'
  );
  const yearly = monthlyOrYearly === 'on';
  const checkoutPeriod = yearly ? 'YEARLY' : 'MONTHLY';
  const [initialChannels, setInitialChannels] = useState(
    sub?.totalChannels || 1
  );
  useEffect(() => {
    if (initialChannels !== sub?.totalChannels) {
      setInitialChannels(sub?.totalChannels || 1);
    }
    if (period !== sub?.period) {
      setPeriod(sub?.period || 'MONTHLY');
      setMonthlyOrYearly(
        (sub?.period || 'MONTHLY') === 'MONTHLY' ? 'off' : 'on'
      );
    }
    setSubscription(sub);
  }, [sub]);
  // credits follow the plan the provider's webhook wrote: wait for it, then
  // show the new plan's totals and credits together
  const showConfirmedPlan = useCallback(
    async (billing: string, period: string, attempt = 0) => {
      try {
        const current = await (await fetch('/user/subscription')).json();
        if (
          current?.subscription?.subscriptionTier !== billing ||
          current?.subscription?.period !== period
        ) {
          if (attempt < 9) {
            await timer(1000);
            return showConfirmedPlan(billing, period, attempt + 1);
          }
          return;
        }
        mutate('/copilot/credits');
        mutate('/user/subscription', current, { revalidate: false });
      } catch (err) {}
    },
    []
  );
  const updatePayment = useCallback(async () => {
    const { portal } = await (await fetch('/billing/portal')).json();
    window.location.href = portal;
  }, []);
  const currentPackage = useMemo(() => {
    if (!subscription) {
      return 'FREE';
    }
    if (period === 'YEARLY' && monthlyOrYearly === 'off') {
      return '';
    }
    if (period === 'MONTHLY' && monthlyOrYearly === 'on') {
      return '';
    }
    return subscription?.subscriptionTier;
  }, [subscription, initialChannels, monthlyOrYearly, period]);
  const moveToCheckout = useCallback(
    (billing: BillingTier, reactivate = false) =>
      async () => {
        if (reactivate) {
          setLoading(true);
          const { cancelAt } = await (
            await fetch('/billing/cancel', {
              method: 'POST',
              body: JSON.stringify({ cancel: false }),
            })
          ).json();
          setSubscription((subs) => ({
            ...subs!,
            cancelAt,
          }));

          toast.show(
            cancelAt
              ? 'Your subscription was already active, so it is now set to cancel. Click Reactivate subscription again to keep it.'
              : 'Subscription reactivated successfully'
          );
          setLoading(false);
          return;
        }

        const messages = [];
        if (
          !planFeatures(billing).team_members &&
          subscription &&
          planFeatures(subscription.subscriptionTier).team_members
        ) {
          let hasMembers = true;
          try {
            const team = await (await fetch('/settings/team')).json();
            hasMembers =
              !Array.isArray(team?.users) ||
              team.users.some(
                (member: { user: { id: string } }) =>
                  member.user.id !== user?.id
              );
          } catch (err: any) {
            // keep the warning when the team cannot be loaded
          }
          if (hasMembers) {
            messages.push(
              `Your team members will be disabled and lose access to your organization until you upgrade to a plan that includes team members again`
            );
          }
        }
        if (billing === 'FREE') {
          if (
            subscription?.cancelAt ||
            (await deleteDialog(
              `Are you sure you want to cancel your subscription?
              ${messages.join(', ')}`,
              'Yes, cancel',
              'Cancel Subscription',
              'No, keep it'
            ))
          ) {
            try {
              const checkDiscount = await (
                await fetch('/billing/check-discount')
              ).json();
              if (checkDiscount.offerCoupon) {
                const info = await new Promise((res) => {
                  modal.openModal({
                    title: 'Before you cancel',
                    withCloseButton: true,
                    onClose: () => {
                      toast.show(
                        t(
                          'billing_subscription_not_cancelled',
                          'Your subscription was not cancelled'
                        ),
                        'warning'
                      );
                      res(true);
                    },
                    classNames: {
                      modal: 'bg-transparent text-textColor',
                    },
                    children: <Accept resolve={res} />,
                  });
                });

                modal.closeAll();

                if (info) {
                  return;
                }
              }

              events('cancel_subscription');
              setLoading(true);
              const response = await fetch('/billing/cancel', {
                method: 'POST',
                body: JSON.stringify({ cancel: true }),
              });
              if (!response.ok) {
                throw new Error(`status ${response.status}`);
              }
              const { cancelAt } = await response.json();
              setSubscription((subs) => ({
                ...subs!,
                cancelAt,
              }));
              toast.show(
                cancelAt
                  ? 'Subscription set to canceled successfully'
                  : 'Your subscription was already set to cancel, so it has been reactivated. Click Cancel subscription again to cancel it.'
              );
            } catch (err) {
              toast.show(
                t(
                  'billing_cancel_failed',
                  'We could not cancel your subscription. Please try again or contact support.'
                ),
                'warning'
              );
            }
            setLoading(false);
          }
          return;
        }
        if (
          messages.length &&
          !(await deleteDialog(messages.join(', '), 'Yes, continue'))
        ) {
          return;
        }
        setLoading(true);
        // Snapshot the plan before payment so the return page can tell a real
        // activation from a subscription that was already there.
        const baseline = await loadCheckoutBillingBaseline(fetch, user?.orgId);
        const checkoutResponse = await fetch('/billing/subscribe', {
          method: 'POST',
          body: JSON.stringify({
            period: checkoutPeriod,
            utm,
            billing,
            currency,
            ...(dub ? { dub } : {}),
            ...(fbc ? { fbc } : {}),
            ...(fbp ? { fbp } : {}),
          }),
        });

        // A dead merchant account (wrong key, Yoco down) answers 502 with a
        // message. Without this the button spun forever and the customer had no
        // idea whether they had been charged.
        if (!checkoutResponse.ok) {
          setLoading(false);
          const failure = await checkoutResponse.json().catch(() => ({}));
          toast.show(
            failure?.message ||
              t(
                'billing_checkout_failed',
                'We could not start the payment. Please try again, or contact support if it keeps happening.'
              ),
            'warning'
          );
          return;
        }

        const { url, id, blocked } = await checkoutResponse.json();
        if (blocked) {
          setLoading(false);
          await deleteDialog(
            t(
              'billing_other_account_subscribed',
              'Another account with this email already has an active subscription. Please log off and sign in to that account to manage your subscription.'
            ),
            t('ok', 'OK'),
            t('already_subscribed', 'Already subscribed')
          );
          return;
        }
        if (url) {
          // Yoco may not append the checkout id to the success URL, so keep it
          // for the return page in this tab.
          saveCheckoutSession({
            orgId: user?.orgId,
            checkoutId: id,
            tier: billing,
            period: checkoutPeriod,
            baseline,
          });
          await track(TrackEnum.InitiateCheckout, {
            value: chargeZarForCurrency(billing, checkoutPeriod, currency),
            currency: ZA_CURRENCY,
          });
          window.location.href = url;
          return;
        }
        toast.show(
          t(
            'billing_checkout_unavailable',
            'Checkout is unavailable. Please try again.'
          ),
          'warning'
        );
        setLoading(false);
      },
    [checkoutPeriod, subscription, user, utm]
  );
  if (user?.isLifetime) {
    router.replace('/');
    return null;
  }
  if (subscription?.platform && subscription.platform !== 'web') {
    return (
      <div className="flex flex-col gap-[16px]">
        <div className="text-[20px]">{t('plans', 'Plans')}</div>
        <div className="flex flex-col items-center gap-[8px] rounded-[8px] bg-newBgColorInner p-[24px] text-center">
          <div className="text-[18px]">
            {t('subscription_managed_by', 'Your subscription is managed by')}{' '}
            <span className="capitalize">{subscription.provider}</span>
          </div>
          <div className="text-[14px] opacity-70">
            {t(
              'subscription_manage_on_platform',
              'Please go to {{platform}} to manage it',
              { platform: subscription.platform }
            )}
          </div>
        </div>
        <FAQComponent />
        <div className="flex justify-center mt-[20px]">
          <LogoutComponent />
        </div>
      </div>
    );
  }
  const currentTier = asBillingTier(subscription?.subscriptionTier);
  const plans = billingTiers.filter((name) => !isGeneral || name !== 'FREE');

  const planAction = (name: BillingTier): PlanAction => {
    const canCancel = !!capabilities?.supportsCancellation;
    if (canCancel && currentPackage === name && subscription?.cancelAt) {
      return {
        label: t('reactivate_subscription', 'Reactivate subscription'),
        onClick: moveToCheckout('FREE', true),
        variant: 'primary',
      };
    }
    if (currentPackage === name) {
      return {
        label: t('billing_current_plan', 'Current Plan'),
        disabled: true,
        variant: 'current',
      };
    }
    if (name === 'FREE') {
      if (!canCancel) {
        // Prepaid plans have nothing to cancel: access simply ends when the
        // paid period does.
        return {
          label: subscription?.cancelAt
            ? t('billing_ends_on', 'Ends on {{date}}', {
                date: fromUtc(subscription.cancelAt).format('D MMM, YYYY'),
              })
            : t('billing_free_plan', 'Free plan'),
          disabled: true,
          variant: 'current',
        };
      }
      return {
        label: subscription?.cancelAt
          ? t('billing_downgrade_on', 'Downgrade on {{date}}', {
              date: fromUtc(subscription.cancelAt).format('D MMM, YYYY'),
            })
          : t('cancel_subscription_1', 'Cancel subscription'),
        onClick: moveToCheckout('FREE'),
        disabled: !!subscription?.cancelAt,
        variant: 'danger',
      };
    }
    const direction =
      billingTiers.indexOf(name) - billingTiers.indexOf(currentTier);
    return {
      label: !subscription
        ? capabilities?.supportsTrials &&
          user?.tier?.current === 'FREE' &&
          user.allowTrial
          ? t('start_7_days_free_trial', 'Start 7 days free trial')
          : t('billing_purchase', 'Purchase')
        : direction > 0
        ? t('billing_upgrade', 'Upgrade')
        : direction < 0
        ? t('billing_downgrade', 'Downgrade')
        : yearly
        ? t('billing_switch_to_yearly', 'Switch to yearly')
        : t('billing_switch_to_monthly', 'Switch to monthly'),
      onClick: moveToCheckout(name),
      variant: !!subscription && direction < 0 ? 'simple' : 'primary',
      // Payments are wired but the merchant account is not live yet: say so
      // instead of letting the click end in a 400.
      disabled: capabilities?.checkoutAvailable === false,
    };
  };

  return (
    <div className="flex flex-col gap-[24px]">
      {finishTrial && (
        <FinishTrial
          close={() => {
            setFinishTrial(false);
            mutate('/user/self');
            mutate('/billing/invoices');
            mutate('/billing/renewal');
          }}
        />
      )}
      {capabilities?.checkoutAvailable === false && (
        <div className="rounded-[8px] border border-amber-400/40 bg-amber-400/10 p-[16px] text-[14px]">
          {t(
            'checkout_not_live',
            'Online payments are not live yet. Your plan will be activated as soon as they are — get in touch if you need access today.'
          )}
        </div>
      )}
      <div className="flex items-center gap-[16px] mobile:flex-col mobile:items-stretch">
        <div className="flex-1 flex flex-col gap-[4px]">
          <div className="text-[20px] font-[600]">
            {t('billing_and_subscription', 'Billing & Subscription')}
          </div>
          <div className="text-[14px] text-textItemBlur">
            {t(
              'billing_and_subscription_description',
              'See your plan, the date your paid access ends, and the AI credits left this month'
            )}
          </div>
        </div>
        <div className="flex p-[4px] border border-newTableBorder rounded-[8px] text-[14px] font-[500] select-none">
          <div
            onClick={() => setMonthlyOrYearly('off')}
            className={clsx(
              'h-[34px] px-[16px] rounded-[6px] flex items-center justify-center mobile:flex-1',
              !yearly ? 'bg-boxFocused text-textItemFocused' : 'cursor-pointer'
            )}
          >
            {t('billing_monthly', 'Monthly')}
          </div>
          <div
            onClick={() => setMonthlyOrYearly('on')}
            className={clsx(
              'h-[34px] px-[16px] rounded-[6px] flex items-center justify-center gap-[8px] mobile:flex-1',
              yearly ? 'bg-boxFocused text-textItemFocused' : 'cursor-pointer'
            )}
          >
            {t('billing_yearly', 'Yearly')}
            <div className="bg-[#AA0FA4] text-white text-[12px] px-[6px] rounded-[4px]">
              {t('billing_yearly_saving', 'Save {{percent}}%', {
                percent: minYearlySaving,
              })}
            </div>
          </div>
        </div>
      </div>
      {subscription?.cancelAt && isGeneral && capabilities?.autoRenews && (
        <div className="flex items-center gap-[12px] rounded-[12px] border border-[#FFAC30]/30 bg-[#FFAC30]/10 px-[16px] py-[12px] text-[14px]">
          <div className="w-[8px] h-[8px] rounded-full bg-[#FFAC30] shrink-0" />
          <div>
            {t(
              'your_subscription_will_be_canceled_at',
              'Your subscription will be canceled at'
            )}{' '}
            <bdi className="font-[600]">
              {fromUtc(subscription.cancelAt).format('D MMM, YYYY')}
            </bdi>
            {'. '}
            {t(
              'you_will_never_be_charged_again',
              'You will never be charged again'
            )}
          </div>
        </div>
      )}
      {subscription?.cancelAt && capabilities && !capabilities.autoRenews && (
        <div className="flex items-center gap-[12px] rounded-[12px] border border-newColColor bg-newBgColorInner px-[16px] py-[12px] text-[14px]">
          <div className="w-[8px] h-[8px] rounded-full bg-[#32D583] shrink-0" />
          <div>
            {t(
              'billing_prepaid_access_until',
              'Your paid access runs until'
            )}{' '}
            <bdi className="font-[600]">
              {fromUtc(subscription.cancelAt).format('D MMM, YYYY')}
            </bdi>
            {'. '}
            {t(
              'billing_prepaid_no_auto_renewal',
              'Nothing is charged automatically — renew before then to keep publishing.'
            )}
          </div>
        </div>
      )}
      {currency !== 'ZAR' && (
        <p className="text-[13px] leading-[19px] text-textItemBlur">
          Your {currency} plan price is charged in South African rand through
          Yoco at the equivalent amount. Card acceptance and any conversion
          fees depend on Yoco and your card issuer.
        </p>
      )}
      <div
        className={clsx(
          'grid gap-[16px] tablet:grid-cols-2 mobile:!grid-cols-1',
          plans.length >= 4 ? 'grid-cols-4' : 'grid-cols-3'
        )}
      >
        {plans.map((name) => {
          const action = planAction(name);
          const amount =
            name === 'FREE'
              ? 0
              : priceForCurrency(name, checkoutPeriod, currency);
          return (
            <PlanCard
              key={name}
              name={name}
              price={amount}
              yearly={yearly}
              current={currentPackage === name}
              highlighted={requestedPlan === name && currentPackage !== name}
              action={{
                ...action,
                onClick: () => {
                  setClicked(name);
                  action.onClick?.();
                },
              }}
              loading={loading && clicked === name}
              disabled={!!action.disabled || loading}
              note={null}
            />
          );
        })}
      </div>
      {!!subscription?.id && (
        <BillingCycle
          tier={asBillingTier(sub?.subscriptionTier || subscription.subscriptionTier)}
          canceled={!!subscription.cancelAt}
          autoRenews={capabilities?.autoRenews}
        />
      )}
      {!!subscription?.id && (
        <div className="flex items-center gap-[16px] rounded-[12px] border border-newTableBorder bg-newBgColorInner shadow-previewShadow px-[24px] py-[20px] mobile:flex-col mobile:items-stretch mobile:p-[16px]">
          <div className="w-[48px] h-[48px] rounded-full bg-[#612bd3]/10 text-[#612bd3] flex items-center justify-center shrink-0 mobile:hidden">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <path d="M2 10h20M6 15h4" />
            </svg>
          </div>
          <div className="flex-1 flex flex-col gap-[4px]">
            <div className="text-[16px] font-[600]">
              {capabilities?.autoRenews === false
                ? t('billing_prepaid_plan', 'Prepaid plan')
                : t('billing_payment_method', 'Payment method')}
            </div>
            <div className="text-[14px] text-textItemBlur">
              {capabilities?.autoRenews === false
                ? t(
                    'billing_prepaid_plan_description',
                    'No card is stored on your account. Each period is paid once at checkout, so nothing is charged automatically.'
                  )
                : t(
                    'billing_payment_method_description',
                    'Update your card, billing address and tax details in the secure billing portal'
                  )}
            </div>
          </div>
          <div className="flex items-center gap-[8px] mobile:flex-col-reverse mobile:items-stretch">
            {capabilities?.supportsCancellation &&
              isGeneral &&
              !subscription?.cancelAt && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setClicked('CANCEL');
                    moveToCheckout('FREE')();
                  }}
                  className="h-[44px] px-[16px] rounded-[8px] border border-red-500/40 text-red-500 text-[14px] font-[500] flex items-center justify-center hover:bg-red-500/10 transition-colors disabled:opacity-50"
                >
                  {loading && clicked === 'CANCEL' ? (
                    <ReactLoading
                      type="spin"
                      color="currentColor"
                      width={18}
                      height={18}
                    />
                  ) : (
                    t('cancel_subscription_1', 'Cancel subscription')
                  )}
                </button>
              )}
            {capabilities?.supportsPortal && (
              <button
                type="button"
                onClick={updatePayment}
                className="h-[44px] px-[16px] rounded-[8px] bg-btnSimple text-btnText text-[14px] font-[500] hover:opacity-80 transition-opacity"
              >
                {t('billing_update_payment_method', 'Update payment method')}
              </button>
            )}
            {capabilities?.autoRenews === false && isZaTier(currentTier) && (
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setClicked('RENEW');
                  moveToCheckout(currentTier)();
                }}
                className="h-[44px] px-[16px] rounded-[8px] bg-btnPrimary text-white text-[14px] font-[500] flex items-center justify-center hover:bg-[#5023b8] transition-colors disabled:opacity-50"
              >
                {loading && clicked === 'RENEW' ? (
                  <ReactLoading
                    type="spin"
                    color="currentColor"
                    width={18}
                    height={18}
                  />
                ) : (
                  t('billing_renew_plan', 'Renew plan')
                )}
              </button>
            )}
            {capabilities?.supportsTrials &&
              user?.isTrailing &&
              !subscription?.cancelAt && (
                <button
                  type="button"
                  onClick={finishTrialNow}
                  className="h-[44px] px-[16px] rounded-[8px] bg-btnSimple text-btnText text-[14px] font-[500] hover:opacity-80 transition-opacity"
                >
                  {t('finish_trial_charge_me_now', 'End trial and pay now')}
                </button>
              )}
          </div>
        </div>
      )}
      {!!subscription?.id && capabilities?.supportsInvoices && (
        <BillingHistory />
      )}
      <FAQComponent />
      <div className="flex justify-center mt-[20px]">
        <LogoutComponent />
      </div>
    </div>
  );
};
