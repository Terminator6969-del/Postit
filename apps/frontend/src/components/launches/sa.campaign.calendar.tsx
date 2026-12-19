// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import clsx from 'clsx';
import { useCalendar } from '@postitza/frontend/components/launches/calendar.context';
import { useCreateNewPost } from '@postitza/frontend/components/launches/new.post';
import { useModals } from '@postitza/frontend/components/layout/new-modal';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { useToaster } from '@postitza/react/toaster/toaster';
import {
  daysUntilSaCampaign,
  getUpcomingSaCampaigns,
  type SaCampaign,
  type SaCampaignKind,
} from './sa.campaigns';

const SaCampaignModal: FC<{ onPlan: (campaign: SaCampaign) => void }> = ({
  onPlan,
}) => {
  const t = useT();
  const [filter, setFilter] = useState<'all' | SaCampaignKind>('all');
  const campaigns = useMemo(() => getUpcomingSaCampaigns(dayjs(), 24), []);
  const filtered = useMemo(
    () =>
      filter === 'all'
        ? campaigns
        : campaigns.filter((campaign) => campaign.kind === filter),
    [campaigns, filter]
  );

  return (
    <div className="flex max-h-[80vh] w-full flex-col gap-[14px] overflow-y-auto pe-[4px]">
      <p className="text-[14px] text-textItemBlur">
        {t(
          'sa_campaign_intro',
          'South African public holidays and commercial moments worth planning for. Pick one and open a post with the date ready.'
        )}
      </p>
      <div className="flex flex-wrap gap-[8px]">
        {(['all', 'public-holiday', 'commercial'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={clsx(
              'rounded-[8px] border px-[12px] py-[6px] text-[12px]',
              filter === value
                ? 'border-btnPrimary bg-btnPrimary text-white'
                : 'border-newColColor hover:border-btnPrimary'
            )}
          >
            {value === 'all'
              ? t('sa_campaign_all', 'All moments')
              : value === 'public-holiday'
              ? t('sa_campaign_public_holidays', 'Public holidays')
              : t('sa_campaign_commercial', 'Commercial moments')}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-[10px]">
        {filtered.map((campaign) => {
          const days = daysUntilSaCampaign(campaign.date);
          return (
            <div
              key={`${campaign.date}-${campaign.name}`}
              className="flex flex-wrap items-start gap-[14px] rounded-[10px] border border-newColColor p-[14px]"
            >
              <div className="w-[54px] shrink-0 text-center">
                <div className="text-[11px] uppercase text-textItemBlur">
                  {dayjs(campaign.date).format('MMM')}
                </div>
                <div className="text-[24px] font-[600] leading-[26px]">
                  {dayjs(campaign.date).format('D')}
                </div>
              </div>
              <div className="min-w-[200px] flex-1">
                <div className="flex flex-wrap items-center gap-[8px]">
                  <span className="text-[15px] font-[600]">
                    {campaign.name}
                  </span>
                  <span className="rounded-full bg-newColColor px-[8px] py-[2px] text-[11px] text-textItemBlur">
                    {campaign.kind === 'public-holiday'
                      ? t('sa_campaign_public_holiday_badge', 'Public holiday')
                      : t('sa_campaign_commercial_badge', 'Commercial moment')}
                  </span>
                  <span className="text-[11px] text-textItemBlur">
                    {days === 0
                      ? t('sa_campaign_today', 'Today')
                      : days === 1
                      ? t('sa_campaign_tomorrow', 'Tomorrow')
                      : t('sa_campaign_in_days', 'In {{days}} days', { days })}
                  </span>
                </div>
                <div className="mt-[5px] text-[13px] text-textItemBlur">
                  {campaign.idea}
                </div>
                {campaign.observed && (
                  <div className="mt-[4px] text-[11px] text-textItemBlur">
                    {t(
                      'sa_campaign_observed_note',
                      'Observed Monday because the holiday falls on a Sunday.'
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => onPlan(campaign)}
                className="shrink-0 rounded-[8px] border border-btnPrimary px-[12px] py-[8px] text-[12px] font-[600] text-btnPrimary hover:bg-btnPrimary hover:text-white"
              >
                {t('sa_campaign_plan_post', 'Plan post')}
              </button>
            </div>
          );
        })}
      </div>
      <div className="text-[11px] text-textItemBlur">
        {t(
          'sa_campaign_source',
          'Public holiday dates follow gov.za and the Public Holidays Act. Commercial moments are planning suggestions.'
        )}{' '}
        <a
          href="https://www.gov.za/about-sa/public-holidays"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          gov.za
        </a>
      </div>
    </div>
  );
};

export const SaCampaignCalendar: FC = () => {
  const t = useT();
  const modal = useModals();
  const toaster = useToaster();
  const { integrations, sets, reloadCalendarView } = useCalendar();
  const createAPost = useCreateNewPost({
    integrations,
    sets,
    reloadCalendarView,
  });

  const planPost = useCallback(
    (campaign: SaCampaign) => {
      let date = dayjs(campaign.date).hour(9).minute(0).second(0).millisecond(0);
      if (!date.isAfter(dayjs())) {
        date = dayjs().add(1, 'hour').minute(0).second(0);
      }
      modal.closeAll();
      try {
        createAPost(date.toISOString());
      } catch {
        toaster.show(
          t('sa_campaign_plan_failed', 'Could not open the post editor.'),
          'warning'
        );
      }
    },
    [createAPost, modal, t, toaster]
  );

  const openCalendar = useCallback(() => {
    modal.openModal({
      title: t('sa_campaign_calendar', 'SA campaign calendar'),
      size: 'min(94vw, 860px)',
      classNames: {
        modal: 'w-[min(94vw,860px)] max-w-[860px] text-textColor',
      },
      children: <SaCampaignModal onPlan={planPost} />,
    });
  }, [modal, planPost, t]);

  if (!integrations.length) return null;

  return (
    <button
      type="button"
      onClick={openCalendar}
      className="rounded-[8px] border border-newColColor px-[12px] py-[6px] text-[12px] text-textItemBlur hover:border-btnPrimary hover:text-textColor"
    >
      {t('sa_campaign_calendar_button', '🇿🇦 SA moments')}
    </button>
  );
};
