// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { useCalendar } from '@postitza/frontend/components/launches/calendar.context';
import { useModals } from '@postitza/frontend/components/layout/new-modal';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { useToaster } from '@postitza/react/toaster/toaster';
import { fromUtc } from '@postitza/frontend/components/layout/set.timezone';
import { useCreateNewPost } from '@postitza/frontend/components/launches/new.post';
import { useUser } from '@postitza/frontend/components/layout/user.context';

type Metric = { label: string; value: number };
type TopPost = {
  id: string;
  excerpt: string;
  date: string;
  channel: string;
  provider: string;
  url: string | null;
  engagement: number;
  metrics: Metric[];
};
type BestTime = {
  weekday: number;
  hour: number;
  minute: number;
  channel: string;
  basis: 'engagement' | 'suggested';
};
type WeeklyReportData = {
  weekStart: string;
  weekEnd: string;
  published: number;
  totalEngagement: number;
  topPosts: TopPost[];
  bestTimes: BestTime[];
};

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const nf = new Intl.NumberFormat('en-ZA');

const formatCount = (value: number) => {
  if (!Number.isFinite(value)) return '0';
  return nf.format(Math.round(value));
};

const nextDateForSlot = (slot: BestTime) => {
  let date = dayjs()
    .day(slot.weekday)
    .hour(slot.hour)
    .minute(slot.minute)
    .second(0)
    .millisecond(0);
  while (!date.isAfter(dayjs())) {
    date = date.add(7, 'day');
  }
  return date;
};

const WeeklyReportModal: FC<{
  onSchedule: (slot: BestTime) => void;
}> = ({ onSchedule }) => {
  const t = useT();
  const fetch = useFetch();
  const [data, setData] = useState<WeeklyReportData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const offset = -new Date().getTimezoneOffset();
        const response = await fetch(`/analytics/weekly-report?offset=${offset}`);
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result?.message || 'Could not load your weekly report.');
        }
        if (alive) setData(result);
      } catch (err: any) {
        if (alive) {
          setError(
            err?.message ||
              t('weekly_report_failed', 'Could not load your weekly report.')
          );
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [fetch, t]);

  if (error) {
    return <div className="text-[14px] text-[#FF6B6B]">{error}</div>;
  }

  if (!data) {
    return (
      <div className="text-[14px] text-textItemBlur">
        {t('weekly_report_loading', 'Reading your analytics…')}
      </div>
    );
  }

  return (
    <div className="flex max-h-[80vh] w-full flex-col gap-[18px] overflow-y-auto pe-[4px]">
      <p className="text-[14px] text-textItemBlur">
        {t('weekly_report_intro', 'A quick look at your last 7 days.')}{' '}
        {fromUtc(data.weekStart).format('D MMM')} –{' '}
        {fromUtc(data.weekEnd).format('D MMM YYYY')}
      </p>

      <div className="grid grid-cols-2 gap-[10px]">
        <div className="rounded-[10px] border border-newColColor p-[14px]">
          <div className="text-[12px] text-textItemBlur">
            {t('weekly_report_published', 'Posts published')}
          </div>
          <div className="mt-[4px] text-[28px] font-[600]">
            {formatCount(data.published)}
          </div>
        </div>
        <div className="rounded-[10px] border border-newColColor p-[14px]">
          <div className="text-[12px] text-textItemBlur">
            {t('weekly_report_engagement', 'Recorded interactions')}
          </div>
          <div className="mt-[4px] text-[28px] font-[600]">
            {formatCount(data.totalEngagement)}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-[10px]">
        <div className="text-[16px] font-[600]">
          {t('weekly_report_top_posts', "What's working")}
        </div>
        {data.topPosts.length ? (
          data.topPosts.map((post) => (
            <div
              key={post.id}
              className="rounded-[10px] border border-newColColor p-[14px]"
            >
              <div className="flex flex-wrap items-center gap-x-[10px] gap-y-[2px] text-[12px] text-textItemBlur">
                <span>{post.channel}</span>
                <span>{fromUtc(post.date).format('ddd D MMM · HH:mm')}</span>
                <span>{formatCount(post.engagement)} interactions</span>
              </div>
              <div className="mt-[6px] whitespace-pre-wrap text-[13px] leading-[20px]">
                {post.excerpt}
              </div>
              {!!post.metrics.length && (
                <div className="mt-[8px] flex flex-wrap gap-[6px]">
                  {post.metrics.map((metric) => (
                    <span
                      key={metric.label}
                      className="rounded-full bg-newColColor px-[8px] py-[3px] text-[11px]"
                    >
                      {metric.label}: {formatCount(metric.value)}
                    </span>
                  ))}
                </div>
              )}
              {post.url && (
                <a
                  href={post.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-[8px] inline-block text-[12px] underline"
                >
                  {t('weekly_report_view_post', 'View post')}
                </a>
              )}
            </div>
          ))
        ) : (
          <div className="rounded-[10px] border border-newColColor p-[14px] text-[13px] text-textItemBlur">
            {t(
              'weekly_report_no_top_posts',
              'No published posts with analytics yet. Once your posts are live and collecting engagement, the best ones will appear here.'
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-[10px]">
        <div className="text-[16px] font-[600]">
          {t('weekly_report_best_times', 'Best times to post next')}
        </div>
        {data.bestTimes.length ? (
          <>
            <div className="flex flex-col gap-[8px]">
              {data.bestTimes.map((slot, index) => (
                <div
                  key={`${slot.weekday}-${slot.hour}-${slot.channel}-${index}`}
                  className="flex flex-wrap items-center gap-[10px] rounded-[10px] border border-newColColor px-[12px] py-[10px]"
                >
                  <div className="min-w-[180px] flex-1">
                    <div className="text-[14px] font-[600]">
                      {WEEKDAYS[slot.weekday]} ·{' '}
                      {String(slot.hour).padStart(2, '0')}:
                      {String(slot.minute).padStart(2, '0')}
                    </div>
                    <div className="text-[12px] text-textItemBlur">
                      {slot.channel} ·{' '}
                      {slot.basis === 'engagement'
                        ? t(
                            'weekly_report_basis_engagement',
                            'from your top-performing posts'
                          )
                        : t(
                            'weekly_report_basis_suggested',
                            'suggested starting point'
                          )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSchedule(slot)}
                    className="rounded-[8px] border border-btnPrimary px-[12px] py-[7px] text-[12px] font-[600] text-btnPrimary"
                  >
                    {t('weekly_report_use_time', 'Use this time')}
                  </button>
                </div>
              ))}
            </div>
            {data.bestTimes[0].basis === 'suggested' && (
              <div className="text-[12px] text-textItemBlur">
                {t(
                  'weekly_report_suggested_note',
                  'These are starting points. We will sharpen them as your posts collect engagement data.'
                )}
              </div>
            )}
          </>
        ) : (
          <div className="text-[13px] text-textItemBlur">
            {t(
              'weekly_report_no_times',
              'Connect a channel or publish a few posts to get time suggestions.'
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const WeeklyReport: FC = () => {
  const t = useT();
  const user = useUser();
  const modal = useModals();
  const toaster = useToaster();
  const { integrations, sets, posts, reloadCalendarView } = useCalendar();
  const createAPost = useCreateNewPost({
    integrations,
    sets,
    reloadCalendarView,
  });

  const openReport = useCallback(() => {
    modal.openModal({
      title: t('weekly_report', 'Weekly report'),
      size: 'min(92vw, 760px)',
      classNames: {
        modal: 'w-[min(92vw,760px)] max-w-[760px] text-textColor',
      },
      children: (
        <WeeklyReportModal
          onSchedule={(slot) => {
            const date = nextDateForSlot(slot);
            modal.closeAll();
            try {
              createAPost(date.toISOString());
            } catch (error) {
              toaster.show(
                t('weekly_report_schedule_failed', 'Could not open the post editor.'),
                'warning'
              );
            }
          }}
        />
      ),
    });
  }, [createAPost, modal, t, toaster]);

  if (
    !user?.tier?.weekly_report ||
    !integrations.length ||
    posts.length === 0
  ) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={openReport}
      className="rounded-[8px] border border-newColColor px-[12px] py-[6px] text-[12px] text-textItemBlur hover:border-btnPrimary hover:text-textColor"
    >
      {t('weekly_report', 'Weekly report')}
    </button>
  );
};
