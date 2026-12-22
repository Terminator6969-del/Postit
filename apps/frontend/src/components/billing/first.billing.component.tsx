// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useMemo, useState } from 'react';
import { useSWRConfig } from 'swr';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import {
  pricingZa,
  yearlySavingPercent,
  priceForCurrency,
  zaTiers,
  type PricingFeatures,
  type ZaTier,
} from '@postitza/nestjs-libraries/services/payment/pricing.za';
import { OrganizationSelector } from '@postitza/frontend/components/layout/organization.selector';
import { AttachToFeedbackIcon } from '@postitza/frontend/components/new-layout/sentry.feedback.component';
import dynamic from 'next/dynamic';
import { LogoTextComponent } from '@postitza/frontend/components/ui/logo-text.component';
import { capitalize } from 'lodash';
import clsx from 'clsx';
import { FAQComponent } from '@postitza/frontend/components/billing/faq.component';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { useUser } from '@postitza/frontend/components/layout/user.context';
import { LogoutComponent } from '@postitza/frontend/components/layout/logout.component';
import { DeveloperIconComponent } from '@postitza/frontend/components/developer/developer.icon.component';
import { InvoicesComponent } from '@postitza/frontend/components/layout/invoices.component';
import {
  loadCheckoutBillingBaseline,
  saveCheckoutSession,
} from '@postitza/frontend/components/billing/checkout.session';
import { formatCurrencyAmount } from '@postitza/nestjs-libraries/services/payment/display.currency';
import { useCurrency } from '@postitza/frontend/components/layout/currency.context';

const ModeComponent = dynamic(
  () => import('@postitza/frontend/components/layout/mode.component'),
  {
    ssr: false,
  }
);

export const FirstBillingComponent = () => {
  const user = useUser();
  const [tier, setTier] = useState<ZaTier>('STANDARD');
  const [period, setPeriod] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const fetch = useFetch();
  const { mutate } = useSWRConfig();
  const t = useT();
  const currency = useCurrency();

  const startCheckout = useCallback(async () => {
    setCheckoutLoading(true);
    setCheckoutError('');
    try {
      // Snapshot the plan before payment so the return page can tell a real
      // activation from a subscription that was already there.
      const baseline = await loadCheckoutBillingBaseline(fetch, user?.orgId);
      const response = await fetch('/billing/subscribe', {
        method: 'POST',
        body: JSON.stringify({ billing: tier, period, currency }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || 'Could not start checkout');
      }
      if (data?.blocked) {
        mutate('/user/self');
        return;
      }
      if (!data?.url) {
        throw new Error('Payment provider did not return a checkout URL');
      }
      saveCheckoutSession({
        orgId: user?.orgId,
        checkoutId: data.id,
        tier,
        period,
        baseline,
      });
      window.location.href = data.url;
    } catch (err: any) {
      setCheckoutError(err?.message || 'Could not start checkout');
    } finally {
      setCheckoutLoading(false);
    }
  }, [currency, fetch, mutate, period, tier, user?.orgId]);

  const JoinOver = () => {
    return (
      <>
        <div className="text-[46px] font-[600] leading-[110%] tablet:text-[36px] mobile:!text-[30px] whitespace-pre-line text-balance">
          {t(
            'billing_headline',
            'Schedule posts to Instagram, TikTok, Facebook, YouTube and Pinterest.'
          )}
        </div>
        <div className="mt-[24px] text-[18px] text-textItemBlur">
          {currency === 'ZAR'
            ? t(
                'billing_subheadline',
                'Built in South Africa. Prices in rand. No auto-renewal.'
              )
            : `Built in South Africa. Prices shown in ${currency}; checkout is in South African rand. No auto-renewal.`}
        </div>
      </>
    );
  };

  return (
    <div className="blurMe flex flex-1 flex-col bg-newBgColorInner pb-[60px] mobile:pb-[100px]">
      <div className="h-[92px] px-[80px] tablet:px-[32px] mobile:!px-[16px] py-[20px] flex border-b border-newColColor">
        <div className="flex-1 flex items-center text-textColor">
          <LogoTextComponent />
        </div>
        <div className="flex items-center">
          <div className="flex gap-[20px] text-textItemBlur">
            <OrganizationSelector />
            <InvoicesComponent />
            <div className="hover:text-newTextColor">
              <ModeComponent />
            </div>
            <div className="w-[1px] h-[20px] bg-blockSeparator" />
            <div className="w-[1px] h-[20px] bg-blockSeparator" />
            <AttachToFeedbackIcon />
            <DeveloperIconComponent />
            {/*<NotificationComponent />*/}
            <div className="hover:text-newTextColor">
              {user?.tier.current === 'FREE' && (
                <LogoutComponent isIcon={true} />
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="flex px-[80px] tablet:px-[32px] mobile:!px-[16px] flex-1 flex-row tablet:flex-none tablet:flex-col-reverse">
        <div className="flex-1 py-[40px] tablet:pt-[80px] flex flex-col pe-[40px] tablet:pe-0">
          <div className="block tablet:hidden">
            <JoinOver />
          </div>
          <div className="mt-[24px] flex flex-col gap-[16px] max-w-[520px]">
            <div className="text-[18px] font-[500]">
              {capitalize(tier)} ·{' '}
              {formatCurrencyAmount(priceForCurrency(tier, period, currency), currency)}
              {period === 'MONTHLY'
                ? t('billing_per_month', ' / month')
                : t('billing_per_year', ' / year')}
            </div>
            {!!checkoutError && (
              <div className="p-[16px] rounded-[12px] border-[1.5px] border-red-500 text-[14px]">
                {checkoutError}
              </div>
            )}
            <button
              type="button"
              onClick={startCheckout}
              disabled={checkoutLoading}
              className="h-[48px] rounded-[12px] bg-[#FC69FF] text-white text-[16px] font-[600] disabled:opacity-60"
            >
              {checkoutLoading
                ? t('billing_opening_checkout', 'Opening checkout…')
                : t('billing_pay_with_yoco', 'Pay with Yoco')}
            </button>
            <div className="text-[14px] text-textItemBlur">
              {t(
                'billing_no_autorenew',
                'One-off payment for the selected period. No automatic renewal.'
              )}
            </div>
            {currency !== 'ZAR' && (
              <div className="text-[13px] text-textItemBlur">
                Checkout is charged in South African rand through Yoco. Card
                acceptance and any conversion fees depend on Yoco and your card
                issuer.
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-col ps-[40px] tablet:!ps-[0] border-l border-newColColor py-[40px] mobile:!pt-[24px] tablet:border-none tablet:pb-0">
          <div className="top-[20px] sticky">
            <div className="hidden tablet:block">
              <JoinOver />
            </div>
            <div className="flex mb-[24px] mobile:flex-col">
              <div className="flex-1 text-[24px] font-[700]">
                {t('billing_choose_plan', 'Choose a Plan')}
              </div>
              <div className="h-[44px] px-[6px] mobile:px-0 flex items-center justify-center mobile:justify-start gap-[12px] border border-newColColor rounded-[12px] select-none">
                <div
                  className={clsx(
                    'h-[32px] mobile:flex-1 rounded-[6px] text-[16px] px-[12px] flex justify-center items-center',
                    period === 'MONTHLY'
                      ? 'bg-boxFocused text-textItemFocused'
                      : 'cursor-pointer'
                  )}
                  onClick={() => setPeriod('MONTHLY')}
                >
                  {t('billing_monthly', 'Monthly')}
                </div>
                <div
                  className={clsx(
                    'gap-[10px] h-[32px] mobile:flex-1 rounded-[6px] text-[16px] px-[12px] flex justify-center items-center',
                    period === 'YEARLY'
                      ? 'bg-boxFocused text-textItemFocused'
                      : 'cursor-pointer'
                  )}
                  onClick={() => setPeriod('YEARLY')}
                >
                  <div>{t('billing_yearly', 'Yearly')}</div>
                  <div className="bg-[#AA0FA4] text-[white] px-[8px] rounded-[4px] mobile:hidden">
                    {t('billing_yearly_saving', 'Save {{percent}}%', {
                      percent: yearlySavingPercent(tier),
                    })}
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-[8px] mobile:!grid-cols-2 tablet:grid-cols-4">
              {zaTiers.map((key) => (
                <div
                  onClick={() => setTier(key)}
                  key={key}
                  className={clsx(
                    'relative cursor-pointer select-none w-[266px] h-[138px] tablet:w-full tablet:h-[124px] p-[24px] tablet:p-[15px] rounded-[20px] flex flex-col',
                    key === tier
                      ? 'border-[1.5px] border-[#618DFF]'
                      : 'border-[1.5px] border-newColColor'
                  )}
                >
                  {key === 'PRO' && (
                    <span className="absolute right-[12px] top-[12px] rounded-full bg-[#FC69FF] px-[6px] py-[2px] text-[10px] font-[600] text-white">
                      {t('billing_most_popular', 'Most popular')}
                    </span>
                  )}
                  <div className="text-[20px] mobile:text-[18px] font-[500]">
                    {capitalize(key)}
                  </div>
                  <div className="text-[24px] mobile:text-[18px] font-[400]">
                    <span className="text-[44px] mobile:text-[30px] font-[600]">
                      {formatCurrencyAmount(priceForCurrency(key, period, currency), currency)}
                    </span>{' '}
                    {period === 'MONTHLY'
                      ? t('billing_per_month', '/ month')
                      : t('billing_per_year', '/ year')}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-col mt-[54px] gap-[24px] tablet:mt-[40px]">
              <div className="text-[24px] font-[700]">
                {t('billing_features', 'Features')}
              </div>
              <BillingFeatures features={pricingZa[tier].features} />
            </div>
            <div className="flex flex-col mobile:hidden tablet:hidden">
              {/*<div>asd</div>*/}
              <FAQComponent />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

type FeatureItem = {
  key: string;
  defaultValue: string;
  prefix?: string | number;
};

export const useBillingFeatures = (currentPricing: PricingFeatures) => {
  const t = useT();
  const features = useMemo(() => {
    const channelsOr = currentPricing.channel;
    const list: FeatureItem[] = [];

    list.push({
      key: channelsOr === 1 ? 'billing_channel' : 'billing_channels',
      defaultValue: channelsOr === 1 ? 'channel' : 'channels',
      prefix: channelsOr,
    });

    list.push({
      key: 'billing_posts_per_month',
      defaultValue: 'posts per month',
      prefix:
        currentPricing.posts_per_month > 10000
          ? 'unlimited'
          : currentPricing.posts_per_month,
    });

    if (currentPricing.analytics) {
      list.push({
        key: 'billing_analytics',
        defaultValue: 'Social media analytics',
      });
    }
    if (currentPricing.advanced_analytics) {
      list.push({
        key: 'billing_advanced_analytics',
        defaultValue: 'Advanced analytics and trend comparisons',
      });
    }
    if (currentPricing.brand_kit) {
      list.push({
        key: 'billing_brand_kit',
        defaultValue: 'Brand Kit and brand memory',
      });
    }
    if (currentPricing.weekly_report) {
      list.push({
        key: 'billing_weekly_report',
        defaultValue: 'Weekly report and best-time insights',
      });
    }
    if (currentPricing.client_approvals) {
      list.push({
        key: 'billing_client_approvals',
        defaultValue: 'Client approval links',
      });
    }
    if (currentPricing.bulk_upload) {
      list.push({
        key: 'billing_bulk_upload',
        defaultValue: 'CSV bulk upload',
      });
    }
    if (currentPricing.research) {
      list.push({
        key: 'billing_research_suite',
        defaultValue:
          'Research suite: outlier research, hook generation and script breakdowns',
      });
    }

    if (currentPricing.team_members) {
      list.push({
        key: 'billing_unlimited_team_members',
        defaultValue: 'Unlimited team members',
      });
    }
    if (currentPricing?.ai) {
      list.push({
        key: 'billing_ai_auto_complete',
        defaultValue: 'AI auto-complete',
      });
      list.push({ key: 'billing_ai_copilots', defaultValue: 'AI copilots' });
      list.push({
        key: 'billing_ai_autocomplete',
        defaultValue: 'AI Autocomplete',
      });
    }
    list.push({
      key: 'billing_advanced_picture_editor',
      defaultValue: 'Advanced Picture Editor',
    });
    if (currentPricing?.image_generator) {
      list.push({
        key: 'billing_ai_credits_per_month',
        defaultValue: 'AI credits a month (posts, images, clipping)',
        prefix: currentPricing.credits,
      });
    }
    return list;
  }, [currentPricing]);

  const renderFeature = (feature: FeatureItem) => {
    const translatedText = t(feature.key, feature.defaultValue);
    if (feature.prefix === 'unlimited') {
      return `${t('billing_unlimited', 'Unlimited')} ${translatedText}`;
    }
    if (feature.prefix !== undefined) {
      return `${feature.prefix} ${translatedText}`;
    }
    return translatedText;
  };

  return features.map((feature) => ({
    key: feature.key,
    label: renderFeature(feature),
  }));
};

export const BillingFeatures: FC<{ features: PricingFeatures }> = (props) => {
  const features = useBillingFeatures(props.features);

  return (
    <div className="grid grid-cols-2 mobile:grid-cols-1 gap-y-[8px] gap-x-[32px]">
      {features.map((feature) => (
        <div key={feature.key} className="flex items-center gap-[8px]">
          <div>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="17"
              height="17"
              viewBox="0 0 17 17"
              fill="none"
            >
              <path
                d="M11.825 0H4.84167C1.80833 0 0 1.80833 0 4.84167V11.8167C0 14.8583 1.80833 16.6667 4.84167 16.6667H11.8167C14.85 16.6667 16.6583 14.8583 16.6583 11.825V4.84167C16.6667 1.80833 14.8583 0 11.825 0ZM12.3167 6.41667L7.59167 11.1417C7.475 11.2583 7.31667 11.325 7.15 11.325C6.98333 11.325 6.825 11.2583 6.70833 11.1417L4.35 8.78333C4.10833 8.54167 4.10833 8.14167 4.35 7.9C4.59167 7.65833 4.99167 7.65833 5.23333 7.9L7.15 9.81667L11.4333 5.53333C11.675 5.29167 12.075 5.29167 12.3167 5.53333C12.5583 5.775 12.5583 6.16667 12.3167 6.41667Z"
                fill="currentColor"
              />
            </svg>
          </div>
          <div>{feature.label}</div>
        </div>
      ))}
    </div>
  );
};
