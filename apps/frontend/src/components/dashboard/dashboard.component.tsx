// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, ReactNode, useCallback, useMemo } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { Dayjs } from 'dayjs';
import { useSWRConfig } from 'swr';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { useUser } from '@postitza/frontend/components/layout/user.context';
import { fromUtc } from '@postitza/frontend/components/layout/set.timezone';
import { PlatformIcon } from '@postitza/frontend/components/ui/platform.icon.component';
import ImageWithFallback from '@postitza/react/helpers/image.with.fallback';
import { postContentPlainText } from '@postitza/helpers/utils/sanitize.post.content';
import { useCreateNewPost } from '@postitza/frontend/components/launches/new.post';
import {
  DashboardChannel,
  DashboardIdea,
  DashboardPost,
  useDashboardChannels,
  useDashboardDrafts,
  useDashboardIdeas,
  useDashboardPosts,
  useDashboardRange,
  useDashboardSets,
} from '@postitza/frontend/components/dashboard/dashboard.hooks';

const primaryButtonClass =
  'inline-flex h-[40px] items-center justify-center gap-[6px] rounded-[10px] bg-btnPrimary px-[14px] text-[13px] font-[600] text-white transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white/50';

const secondaryButtonClass =
  'inline-flex h-[40px] items-center justify-center rounded-[10px] border border-newColColor bg-newBgColor px-[14px] text-[13px] font-[500] text-newTextColor/75 transition hover:bg-newColColor hover:text-newTextColor focus-visible:ring-2 focus-visible:ring-white/40';

const quietLinkClass =
  'inline-flex shrink-0 items-center gap-[4px] text-[12px] font-[500] text-textItemBlur transition-colors hover:text-newTextColor';

const cardClass =
  'flex h-full min-w-0 flex-col rounded-[12px] border border-newColColor bg-newBgColor p-[18px] mobile:p-[14px]';

const cardTitleClass = 'text-[15px] font-[600] text-newTextColor';

const providerLabels: Record<string, string> = {
  instagram: 'Instagram',
  'instagram-standalone': 'Instagram',
  tiktok: 'TikTok',
  'tiktok-business': 'TikTok',
  youtube: 'YouTube',
  pinterest: 'Pinterest',
  facebook: 'Facebook',
  threads: 'Threads',
  linkedin: 'LinkedIn',
  x: 'X',
};

const providerLabel = (identifier?: string) => {
  if (!identifier) return '';
  return (
    providerLabels[identifier] ||
    identifier.charAt(0).toUpperCase() + identifier.slice(1)
  );
};

const formatOutlier = (value?: number | null) =>
  typeof value === 'number' && Number.isFinite(value)
    ? `${value.toFixed(1)}×`
    : '';

const plainText = (value: string) =>
  postContentPlainText(value).replace(/\s+/g, ' ').trim();

const calendarHref = (day: Dayjs) => {
  const start = day.startOf('day').subtract((day.day() + 6) % 7, 'day');
  const end = start.add(6, 'day');
  return `/launches?display=week&startDate=${start.format(
    'YYYY-MM-DD'
  )}&endDate=${end.format('YYYY-MM-DD')}`;
};

const formatNext = (date: Dayjs, now: Dayjs) => {
  const prefix = date.isSame(now, 'day')
    ? 'Today'
    : date.isSame(now.add(1, 'day'), 'day')
    ? 'Tomorrow'
    : date.format('ddd');
  return `${prefix}, ${date.format('HH:mm')}`;
};

const IconCalendar: FC = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Zm7 7v6m-3-3h6"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const IconDrafts: FC = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M6 3h8l4 4v14H6V3Zm8 0v4h4M9 12h6M9 16h6"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const IconPublished: FC = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M21 3 3 10.5l7 2.5 2.5 7L21 3ZM10 13l5-5"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const IconChannels: FC = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="6" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.6" />
    <circle cx="18" cy="6" r="2.5" stroke="currentColor" strokeWidth="1.6" />
    <circle cx="18" cy="18" r="2.5" stroke="currentColor" strokeWidth="1.6" />
    <path
      d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"
      stroke="currentColor"
      strokeWidth="1.6"
    />
  </svg>
);

const IconPlus: FC = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M12 5v14M5 12h14"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

const IconCheck: FC = () => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="m5 12 4.2 4.2L19 6.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const StatCard: FC<{
  label: string;
  value: number | string;
  hint: string;
  icon: ReactNode;
  iconClassName: string;
}> = ({ label, value, hint, icon, iconClassName }) => (
  <div className="min-w-0 rounded-[12px] border border-newColColor bg-newBgColor p-[16px] mobile:p-[13px]">
    <div className="flex items-start justify-between gap-[10px]">
      <span className="min-w-0 truncate text-[12px] font-[500] text-textItemBlur">
        {label}
      </span>
      <span
        className={clsx(
          'flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px]',
          iconClassName
        )}
      >
        {icon}
      </span>
    </div>
    <div className="mt-[10px] text-[30px] font-[600] leading-none tracking-[-0.03em] tabular-nums text-newTextColor">
      {value}
    </div>
    <div className="mt-[8px] truncate text-[12px] text-textItemBlur">
      {hint}
    </div>
  </div>
);

const states: Record<
  DashboardPost['state'],
  { label: string; dot: string }
> = {
  QUEUE: { label: 'Scheduled', dot: 'bg-[#9b78ff]' },
  PUBLISHED: { label: 'Published', dot: 'bg-[#45d089]' },
  ERROR: { label: 'Failed', dot: 'bg-[#ff6b6b]' },
  DRAFT: { label: 'Draft', dot: 'bg-[#9a9a9a]' },
};

const WeekPost: FC<{ post: DashboardPost }> = ({ post }) => {
  const t = useT();
  const state = states[post.state] || states.DRAFT;
  const content = plainText(post.content);

  return (
    <div className="rounded-[8px] border border-newColColor bg-newBgColor p-[7px]">
      <div className="flex items-center justify-between gap-[4px]">
        <span className="text-[10px] tabular-nums text-textItemBlur">
          {fromUtc(post.publishDate).format('HH:mm')}
        </span>
        <PlatformIcon
          identifier={post.integration?.providerIdentifier}
          size={15}
          iconClassName="rounded-[4px]"
        />
      </div>
      <div
        className="mt-[5px] line-clamp-2 break-words text-[11px] leading-[1.35] text-newTextColor"
        title={content}
      >
        {content || t('dashboard_no_content', 'No text yet')}
      </div>
      <div className="mt-[6px] flex items-center gap-[5px] text-[10px] text-newTextColor/60">
        <span className={clsx('h-[5px] w-[5px] rounded-full', state.dot)} />
        {t(
          `dashboard_state_${post.state.toLowerCase()}`,
          state.label
        )}
      </div>
    </div>
  );
};

const WeekBoard: FC<{
  posts: DashboardPost[];
  range: ReturnType<typeof useDashboardRange>;
  onCreate: () => void;
}> = ({ posts, range, onCreate }) => {
  const t = useT();
  const weekStartKey = range.weekStart.format('YYYY-MM-DD');
  const weekEndKey = range.weekEnd.subtract(1, 'day').format('YYYY-MM-DD');

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) =>
        range.weekStart.add(index, 'day')
      ),
    [range.weekStart]
  );

  const { weekPosts, byDay } = useMemo(() => {
    const map = new Map<string, DashboardPost[]>();
    const list: DashboardPost[] = [];
    for (const post of posts) {
      const local = fromUtc(post.publishDate);
      const key = local.format('YYYY-MM-DD');
      if (key < weekStartKey || key > weekEndKey) continue;
      list.push(post);
      const bucket = map.get(key) || [];
      bucket.push(post);
      map.set(key, bucket);
    }
    for (const bucket of map.values()) {
      bucket.sort(
        (a, b) =>
          fromUtc(a.publishDate).valueOf() - fromUtc(b.publishDate).valueOf()
      );
    }
    return { weekPosts: list, byDay: map };
  }, [posts, weekStartKey, weekEndKey]);

  const todayKey = range.now.format('YYYY-MM-DD');
  const rangeLabel = `${range.weekStart.format(
    'D MMM'
  )} – ${range.weekEnd.subtract(1, 'day').format('D MMM YYYY')}`;

  return (
    <section className={cardClass}>
      <div className="flex items-center justify-between gap-[10px]">
        <div className="min-w-0">
          <h3 className={cardTitleClass}>
            {t('dashboard_this_week', 'This week')}
          </h3>
          <p className="mt-[2px] truncate text-[12px] text-textItemBlur">
            {rangeLabel}
          </p>
        </div>
        <Link
          href={calendarHref(range.weekStart)}
          prefetch={true}
          className={quietLinkClass}
        >
          {t('dashboard_open_calendar', 'Open calendar')}
          <span aria-hidden="true">→</span>
        </Link>
      </div>

      {weekPosts.length === 0 ? (
        <div className="mt-[14px] flex flex-col items-center justify-center gap-[7px] rounded-[10px] border border-dashed border-newColColor px-[16px] py-[34px] text-center">
          <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-newBgColorInner text-textItemBlur">
            <IconCalendar />
          </span>
          <div className="text-[14px] font-[600] text-newTextColor">
            {t('dashboard_week_clear', 'Your week is clear.')}
          </div>
          <p className="max-w-[380px] text-[12px] leading-[1.5] text-textItemBlur">
            {t(
              'dashboard_week_clear_copy',
              'Nothing is scheduled for this week yet. Give the week a starting point.'
            )}
          </p>
          <button
            type="button"
            onClick={onCreate}
            className={clsx(primaryButtonClass, 'mt-[6px]')}
          >
            <IconPlus />
            {t('dashboard_new_post', 'New post')}
          </button>
        </div>
      ) : (
        <div className="mt-[14px] grid grid-cols-7 gap-[8px] mobile:flex mobile:flex-col mobile:gap-[6px]">
          {days.map((day) => {
            const key = day.format('YYYY-MM-DD');
            const dayPosts = byDay.get(key) || [];
            const isToday = key === todayKey;

            return (
              <div
                key={key}
                className={clsx(
                  'flex min-h-[180px] min-w-0 flex-col rounded-[10px] border p-[8px] transition-colors',
                  isToday
                    ? 'border-btnPrimary/60 bg-btnPrimary/[0.07]'
                    : 'border-newColColor bg-newBgColorInner/60',
                  !dayPosts.length && !isToday && 'mobile:hidden'
                )}
              >
                <div className="flex items-center justify-between gap-[6px]">
                  <div className="flex items-baseline gap-[4px]">
                    <span
                      className={clsx(
                        'text-[10px] font-[700] uppercase tracking-[0.09em]',
                        isToday ? 'text-[#b9a5ff]' : 'text-textItemBlur'
                      )}
                    >
                      {day.format('ddd')}
                    </span>
                    <span
                      className={clsx(
                        'text-[15px] font-[600] leading-none text-newTextColor',
                        !isToday && 'text-newTextColor/80'
                      )}
                    >
                      {day.format('D')}
                    </span>
                  </div>
                  {isToday && (
                    <span className="h-[5px] w-[5px] rounded-full bg-btnPrimary" />
                  )}
                </div>
                <div className="mt-[2px] text-[10px] text-textItemBlur">
                  {day.format('MMM')}
                </div>
                <div className="mt-[8px] flex min-w-0 flex-col gap-[6px]">
                  {dayPosts.slice(0, 3).map((post) => (
                    <WeekPost
                      key={`${post.id}-${post.publishDate}`}
                      post={post}
                    />
                  ))}
                  {dayPosts.length > 3 && (
                    <div className="text-[10px] text-textItemBlur">
                      +{dayPosts.length - 3} {t('dashboard_more', 'more')}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

const NeedsAttention: FC<{ posts: DashboardPost[] }> = ({ posts }) => {
  const t = useT();
  const errors = useMemo(
    () =>
      posts
        .filter((post) => post.state === 'ERROR')
        .sort(
          (a, b) =>
            fromUtc(b.publishDate).valueOf() -
            fromUtc(a.publishDate).valueOf()
        ),
    [posts]
  );

  return (
    <section className={cardClass}>
      <div className="flex items-center justify-between gap-[10px]">
        <div className="flex items-center gap-[7px]">
          <h3 className={cardTitleClass}>
            {t('dashboard_needs_attention', 'Needs attention')}
          </h3>
          {errors.length > 0 && (
            <span className="rounded-full bg-newBgColorInner px-[7px] py-[2px] text-[10px] font-[600] text-newTextColor/65">
              {errors.length}
            </span>
          )}
        </div>
        {errors.length > 0 && (
          <span className="h-[6px] w-[6px] shrink-0 rounded-full bg-[#ff6b6b]" />
        )}
      </div>

      {errors.length === 0 ? (
        <div className="mt-[12px] flex flex-1 items-center gap-[10px] rounded-[10px] bg-newBgColorInner px-[12px] py-[13px]">
          <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-[#22c55e]/10 text-[#6ddba1]">
            <IconCheck />
          </span>
          <div className="min-w-0">
            <div className="text-[12px] font-[600] text-newTextColor">
              {t('dashboard_all_clear', 'You’re all clear.')}
            </div>
            <div className="mt-[2px] text-[11px] leading-[1.4] text-textItemBlur">
              {t(
                'dashboard_all_clear_copy',
                'Failed posts show up here with what went wrong.'
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="scrollbar scrollbar-thumb-fifth scrollbar-track-newBgColor mt-[8px] flex max-h-[248px] flex-col gap-[2px] overflow-y-auto pe-[2px]">
          {errors.map((post) => {
            const date = fromUtc(post.publishDate);
            const channel =
              post.integration?.name ||
              providerLabel(post.integration?.providerIdentifier) ||
              t('dashboard_channel', 'Channel');
            return (
              <Link
                key={`${post.id}-${post.publishDate}`}
                href={calendarHref(date)}
                prefetch={true}
                className="flex items-start gap-[9px] rounded-[9px] px-[6px] py-[7px] transition-colors hover:bg-boxHover"
              >
                <PlatformIcon
                  identifier={post.integration?.providerIdentifier}
                  size={17}
                  className="mt-[2px]"
                  iconClassName="rounded-[4px]"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-[8px]">
                    <span className="truncate text-[10px] text-textItemBlur">
                      {channel} · {date.format('ddd D MMM, HH:mm')}
                    </span>
                    <span className="shrink-0 text-[10px] font-[600] text-newTextColor/55">
                      {t('dashboard_failed', 'Failed')}
                    </span>
                  </span>
                  <span className="mt-[2px] block truncate text-[12px] text-newTextColor">
                    {plainText(post.content) ||
                      t('dashboard_no_content', 'No text yet')}
                  </span>
                  <span className="mt-[3px] line-clamp-2 block text-[11px] leading-[1.35] text-textItemBlur">
                    {post.error ||
                      t(
                        'dashboard_failed_no_reason',
                        'The channel did not accept this post.'
                      )}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
};

const ChannelsCard: FC<{ channels: DashboardChannel[] }> = ({ channels }) => {
  const t = useT();

  return (
    <section className={cardClass}>
      <div className="flex items-center justify-between gap-[10px]">
        <h3 className={cardTitleClass}>{t('dashboard_channels', 'Channels')}</h3>
        {channels.length > 0 && (
          <Link href="/launches" prefetch={true} className={quietLinkClass}>
            {t('dashboard_manage', 'Manage')}
            <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>

      {channels.length === 0 ? (
        <div className="mt-[12px] flex flex-1 flex-col items-start justify-center gap-[6px] rounded-[10px] border border-dashed border-newColColor px-[12px] py-[14px]">
          <div className="text-[12px] font-[600] text-newTextColor">
            {t('dashboard_no_channels', 'No channels connected')}
          </div>
          <p className="text-[11px] leading-[1.45] text-textItemBlur">
            {t(
              'dashboard_no_channels_copy',
              'Connect an account to start publishing.'
            )}
          </p>
          <Link href="/launches" prefetch={true} className={quietLinkClass}>
            {t('dashboard_connect', 'Connect a channel')}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      ) : (
        <div className="mt-[8px] flex flex-1 flex-col gap-[2px]">
          {channels.slice(0, 5).map((channel) => (
            <div
              key={channel.id}
              className="flex min-w-0 items-center gap-[9px] rounded-[9px] px-[4px] py-[6px]"
            >
              <PlatformIcon
                identifier={channel.identifier}
                size={18}
                iconClassName="rounded-[5px]"
              />
              <span className="min-w-0 flex-1 truncate text-[12px] text-newTextColor">
                {channel.name}
              </span>
              {channel.disabled ? (
                <span className="shrink-0 rounded-full bg-btnSimple px-[6px] py-[2px] text-[10px] text-textItemBlur">
                  {t('dashboard_paused', 'Paused')}
                </span>
              ) : (
                <span className="shrink-0 text-[10px] text-textItemBlur">
                  {providerLabel(channel.identifier)}
                </span>
              )}
            </div>
          ))}
          {channels.length > 5 && (
            <Link
              href="/launches"
              prefetch={true}
              className="mt-[4px] px-[4px] text-[11px] text-textItemBlur transition-colors hover:text-newTextColor"
            >
              +{channels.length - 5} {t('dashboard_more', 'more')}
            </Link>
          )}
        </div>
      )}
    </section>
  );
};

const IdeasCard: FC<{ ideas: DashboardIdea[]; isLoading: boolean }> = ({
  ideas,
  isLoading,
}) => {
  const t = useT();

  return (
    <section className={cardClass}>
      <div className="flex items-center justify-between gap-[10px]">
        <h3 className={cardTitleClass}>
          {t('dashboard_saved_ideas', 'Saved ideas')}
        </h3>
        <Link href="/videos" prefetch={true} className={quietLinkClass}>
          {t('dashboard_browse_all', 'Browse all')}
          <span aria-hidden="true">→</span>
        </Link>
      </div>

      {isLoading ? (
        <div className="mt-[12px] flex flex-col gap-[8px]">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex animate-pulse items-center gap-[9px]">
              <span className="h-[46px] w-[36px] shrink-0 rounded-[6px] bg-newBgColorInner" />
              <span className="flex flex-1 flex-col gap-[5px]">
                <span className="h-[9px] w-[90%] rounded-full bg-newBgColorInner" />
                <span className="h-[8px] w-[55%] rounded-full bg-newBgColorInner" />
              </span>
            </div>
          ))}
        </div>
      ) : ideas.length === 0 ? (
        <div className="mt-[12px] flex flex-1 flex-col items-start justify-center gap-[6px] rounded-[10px] border border-dashed border-newColColor px-[12px] py-[14px]">
          <div className="text-[12px] font-[600] text-newTextColor">
            {t('dashboard_no_ideas', 'No saved ideas yet')}
          </div>
          <p className="text-[11px] leading-[1.45] text-textItemBlur">
            {t(
              'dashboard_no_ideas_copy',
              'Outliers you save from Ideas will appear here.'
            )}
          </p>
          <Link href="/videos" prefetch={true} className={quietLinkClass}>
            {t('dashboard_open_ideas', 'Open Ideas')}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      ) : (
        <div className="mt-[8px] flex flex-1 flex-col gap-[2px]">
          {ideas.slice(0, 3).map((idea) => (
            <Link
              key={idea.id}
              href={`/videos/${idea.id}`}
              prefetch={true}
              className="flex min-w-0 items-center gap-[9px] rounded-[9px] px-[4px] py-[6px] transition-colors hover:bg-boxHover"
            >
              <span className="h-[46px] w-[36px] shrink-0 overflow-hidden rounded-[6px] bg-newBgColorInner">
                <ImageWithFallback
                  src={idea.thumbnail}
                  fallbackSrc="/postit-icon.png"
                  alt=""
                  width={36}
                  height={46}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[12px] leading-[1.35] text-newTextColor">
                  {idea.title}
                </span>
                <span className="mt-[3px] block truncate text-[10px] text-textItemBlur">
                  {idea.creatorName}
                  {idea.outlierMultiple
                    ? ` · ${formatOutlier(idea.outlierMultiple)}`
                    : ''}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
};

const EmptyWelcome: FC = () => {
  const t = useT();
  const steps = [
    {
      number: '01',
      title: t('dashboard_step_connect', 'Connect a channel'),
      copy: t(
        'dashboard_step_connect_copy',
        'Bring in the account you want to publish to.'
      ),
    },
    {
      number: '02',
      title: t('dashboard_step_plan', 'Plan the week'),
      copy: t(
        'dashboard_step_plan_copy',
        'Create posts, write the copy and choose a time.'
      ),
    },
    {
      number: '03',
      title: t('dashboard_step_learn', 'See what worked'),
      copy: t(
        'dashboard_step_learn_copy',
        'Use the results to give next week a head start.'
      ),
    },
  ];

  return (
    <section className="relative overflow-hidden rounded-[14px] border border-newColColor bg-newBgColor p-[28px] mobile:p-[20px]">
      <div
        className="pointer-events-none absolute -end-[90px] -top-[130px] h-[320px] w-[320px] rounded-full bg-btnPrimary/20 blur-[90px]"
        aria-hidden="true"
      />
      <div className="relative z-[1] flex max-w-[620px] flex-col items-start gap-[8px]">
        <span className="inline-flex items-center gap-[6px] rounded-full border border-btnPrimary/30 bg-btnPrimary/10 px-[10px] py-[4px] text-[11px] font-[600] text-newTextColor/75">
          <span className="h-[5px] w-[5px] rounded-full bg-btnPrimary" />
          {t('dashboard_start_here', 'Start here')}
        </span>
        <h3 className="text-[26px] font-[600] leading-[1.2] tracking-[-0.02em] text-newTextColor mobile:text-[22px]">
          {t(
            'dashboard_empty_title',
            'Your week starts with a channel.'
          )}
        </h3>
        <p className="max-w-[540px] text-[14px] leading-[1.55] text-textItemBlur">
          {t(
            'dashboard_empty_copy',
            'Connect an account and this becomes the place to see what is queued, what went out and what needs attention.'
          )}
        </p>
        <Link
          href="/launches"
          prefetch={true}
          className={clsx(primaryButtonClass, 'mt-[6px]')}
        >
          {t('dashboard_connect_channel', 'Connect a channel')}
        </Link>
      </div>

      <div className="relative z-[1] mt-[26px] grid grid-cols-3 gap-[10px] mobile:grid-cols-1">
        {steps.map((step) => (
          <div
            key={step.number}
            className="rounded-[10px] border border-newColColor bg-newBgColorInner p-[14px]"
          >
            <span className="text-[11px] font-[700] tracking-[0.08em] text-[#b9a5ff]">
              {step.number}
            </span>
            <div className="mt-[6px] text-[13px] font-[600] text-newTextColor">
              {step.title}
            </div>
            <div className="mt-[3px] text-[11px] leading-[1.45] text-textItemBlur">
              {step.copy}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

const DashboardSkeleton: FC = () => (
  <div className="flex flex-1 animate-pulse flex-col gap-[14px]">
    <div className="grid grid-cols-4 gap-[12px] mobile:grid-cols-2">
      {[0, 1, 2, 3].map((card) => (
        <div
          key={card}
          className="h-[116px] rounded-[12px] border border-newColColor bg-newBgColor"
        />
      ))}
    </div>
    <div className="h-[330px] rounded-[12px] border border-newColColor bg-newBgColor" />
    <div className="grid grid-cols-3 gap-[12px] mobile:grid-cols-1">
      {[0, 1, 2].map((card) => (
        <div
          key={card}
          className="h-[224px] rounded-[12px] border border-newColColor bg-newBgColor"
        />
      ))}
    </div>
  </div>
);

const LoadError: FC<{ onRetry: () => void }> = ({ onRetry }) => {
  const t = useT();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[8px] rounded-[12px] border border-newColColor bg-newBgColor px-[20px] py-[68px] text-center">
      <h3 className="text-[16px] font-[600] text-newTextColor">
        {t('dashboard_load_failed', 'We couldn’t load your dashboard.')}
      </h3>
      <p className="max-w-[340px] text-[12px] leading-[1.5] text-textItemBlur">
        {t(
          'dashboard_load_failed_copy',
          'Check your connection and try again.'
        )}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className={clsx(secondaryButtonClass, 'mt-[6px]')}
      >
        {t('dashboard_retry', 'Try again')}
      </button>
    </div>
  );
};

export const DashboardComponent: FC = () => {
  const t = useT();
  const user = useUser();
  const { mutate } = useSWRConfig();
  const range = useDashboardRange();

  const {
    data: postsData,
    isLoading: postsLoading,
    error: postsError,
    mutate: mutatePosts,
  } = useDashboardPosts(range);
  const {
    data: draftsData,
    isLoading: draftsLoading,
    error: draftsError,
    mutate: mutateDrafts,
  } = useDashboardDrafts();
  const {
    data: channelsData,
    isLoading: channelsLoading,
    error: channelsError,
    mutate: mutateChannels,
  } = useDashboardChannels();
  const { data: sets } = useDashboardSets();
  const ideasEnabled = !!user?.tier?.ai;
  const { data: ideasData, isLoading: ideasLoading } =
    useDashboardIdeas(ideasEnabled);

  const reloadDashboard = useCallback(() => {
    mutate(
      (key) =>
        typeof key === 'string' &&
        (key.startsWith('/dashboard-') ||
          key.startsWith('/posts-') ||
          key.startsWith('/posts-list-')),
      undefined,
      { revalidate: true }
    );
  }, [mutate]);

  const integrations = channelsData || [];
  const channelsLoaded = !channelsLoading && !channelsError;
  const hasChannels = channelsLoaded && integrations.length > 0;
  const createAPost = useCreateNewPost({
    integrations: integrations as any,
    sets: sets || [],
    reloadCalendarView: reloadDashboard,
  });

  const posts = postsData || [];
  const drafts = draftsData?.total ?? 0;
  const ideas = ideasData || [];
  const isLoading = postsLoading || draftsLoading || channelsLoading;
  const hasError = !!(postsError || draftsError || channelsError);

  const weekStartKey = range.weekStart.format('YYYY-MM-DD');
  const weekEndKey = range.weekEnd.subtract(1, 'day').format('YYYY-MM-DD');
  const publishedSince = range.now.subtract(30, 'day').valueOf();

  const scheduledThisWeek = posts.filter((post) => {
    if (post.state !== 'QUEUE') return false;
    const key = fromUtc(post.publishDate).format('YYYY-MM-DD');
    return key >= weekStartKey && key <= weekEndKey;
  });

  const nextScheduled = posts
    .filter(
      (post) =>
        post.state === 'QUEUE' &&
        fromUtc(post.publishDate).valueOf() >= range.now.valueOf()
    )
    .sort(
      (a, b) =>
        fromUtc(a.publishDate).valueOf() - fromUtc(b.publishDate).valueOf()
    )[0];

  const published30 = posts.filter(
    (post) =>
      post.state === 'PUBLISHED' &&
      fromUtc(post.publishDate).valueOf() >= publishedSince &&
      fromUtc(post.publishDate).valueOf() <= range.now.valueOf()
  );
  const activeChannels = integrations.filter((channel) => !channel.disabled);
  const platforms = new Set(
    activeChannels.map((channel) => channel.identifier)
  ).size;
  const pausedChannels = integrations.length - activeChannels.length;

  const firstName = (user?.name || '').trim().split(/\s+/)[0];
  const hour = range.now.hour();
  const greeting =
    hour < 12
      ? t('dashboard_good_morning', 'Good morning')
      : hour < 18
      ? t('dashboard_good_afternoon', 'Good afternoon')
      : t('dashboard_good_evening', 'Good evening');

  const retry = () => {
    mutatePosts();
    mutateDrafts();
    mutateChannels();
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-newBgColorInner p-[24px] mobile:p-[14px]">
      <div className="mx-auto flex w-full max-w-[1560px] flex-1 flex-col gap-[14px]">
        <header className="flex flex-wrap items-start justify-between gap-[12px]">
          <div className="min-w-0">
            <h2 className="truncate text-[26px] font-[600] leading-[1.15] tracking-[-0.02em] text-newTextColor mobile:text-[22px]">
              {greeting}
              {firstName ? `, ${firstName}` : ''}
            </h2>
            <p className="mt-[5px] text-[13px] text-textItemBlur">
              {range.now.format('dddd, D MMMM')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-[8px]">
            <Link
              href={calendarHref(range.weekStart)}
              prefetch={true}
              className={secondaryButtonClass}
            >
              {t('dashboard_open_calendar', 'Open calendar')}
            </Link>
            {!isLoading &&
              !hasError &&
              (hasChannels ? (
                <button
                  type="button"
                  onClick={() => createAPost()}
                  className={primaryButtonClass}
                >
                  <IconPlus />
                  {t('dashboard_new_post', 'New post')}
                </button>
              ) : null)}
          </div>
        </header>

        {hasError ? (
          <LoadError onRetry={retry} />
        ) : isLoading ? (
          <DashboardSkeleton />
        ) : !hasChannels ? (
          <EmptyWelcome />
        ) : (
          <>
            <div className="grid grid-cols-4 gap-[12px] mobile:grid-cols-2">
              <StatCard
                label={t('dashboard_scheduled', 'Scheduled')}
                value={scheduledThisWeek.length}
                hint={
                  nextScheduled
                    ? `${t('dashboard_next', 'Next')}: ${formatNext(
                        fromUtc(nextScheduled.publishDate),
                        range.now
                      )}`
                    : t('dashboard_nothing_queued', 'Nothing queued')
                }
                icon={<IconCalendar />}
                iconClassName="bg-[#8b5cf6]/10 text-[#b39cff]"
              />
              <StatCard
                label={t('dashboard_drafts', 'Drafts')}
                value={drafts}
                hint={
                  drafts > 0
                    ? t('dashboard_waiting', 'Waiting to be finished')
                    : t('dashboard_no_drafts', 'No drafts')
                }
                icon={<IconDrafts />}
                iconClassName="bg-[#f59e0b]/10 text-[#f6c453]"
              />
              <StatCard
                label={t('dashboard_published', 'Published')}
                value={published30.length}
                hint={t('dashboard_last_30_days', 'Last 30 days')}
                icon={<IconPublished />}
                iconClassName="bg-[#22c55e]/10 text-[#6ddba1]"
              />
              <StatCard
                label={t('dashboard_channels', 'Channels')}
                value={integrations.length}
                hint={
                  pausedChannels > 0
                    ? `${activeChannels.length} ${t(
                        'dashboard_active',
                        'active'
                      )} · ${pausedChannels} ${t('dashboard_paused', 'paused')}`
                    : `${platforms} ${
                        platforms === 1
                          ? t('dashboard_platform', 'platform')
                          : t('dashboard_platforms', 'platforms')
                      }`
                }
                icon={<IconChannels />}
                iconClassName="bg-[#3b82f6]/10 text-[#7cc4fa]"
              />
            </div>

            <WeekBoard
              posts={posts}
              range={range}
              onCreate={() => createAPost()}
            />

            <div className="grid grid-cols-3 gap-[12px] mobile:grid-cols-1">
              <NeedsAttention posts={posts} />
              <ChannelsCard channels={integrations} />
              <IdeasCard
                ideas={ideas}
                isLoading={ideasEnabled && ideasLoading}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};
