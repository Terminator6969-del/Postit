// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, {
  FC,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import dayjs from 'dayjs';
import clsx from 'clsx';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCalendar } from '@postitza/frontend/components/launches/calendar.context';
import { useModals } from '@postitza/frontend/components/layout/new-modal';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { useToaster } from '@postitza/react/toaster/toaster';

type FirstMonthGoal = 'sales' | 'audience' | 'launch' | 'consistency';

type FirstMonthPost = {
  week: number;
  day: number;
  time: string;
  title: string;
  content: string;
  imageIdea?: string;
};

type IntegrationOption = {
  id: string;
  name?: string;
  identifier: string;
  disabled?: boolean;
};

const GOALS: { id: FirstMonthGoal; label: string }[] = [
  { id: 'sales', label: 'More sales or bookings' },
  { id: 'audience', label: 'Grow my audience' },
  { id: 'launch', label: 'Launch something' },
  { id: 'consistency', label: 'Stay consistent' },
];

const FirstMonthPlanModal: FC<{
  activeChannels: IntegrationOption[];
  onClose: () => void;
  onCreated: () => void;
}> = ({ activeChannels, onClose, onCreated }) => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const [goal, setGoal] = useState<FirstMonthGoal>('sales');
  const [focus, setFocus] = useState('');
  const [extra, setExtra] = useState('');
  const [postsPerWeek, setPostsPerWeek] = useState(3);
  const [selectedChannels, setSelectedChannels] = useState<string[]>(() =>
    activeChannels.map((channel) => channel.id)
  );
  const [plan, setPlan] = useState<FirstMonthPost[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const startDate = useMemo(() => {
    let date = dayjs().startOf('day');
    do {
      date = date.add(1, 'day');
    } while (date.day() !== 1);
    return date;
  }, []);

  const canGenerate =
    focus.trim().length >= 3 &&
    selectedChannels.length > 0 &&
    !loading &&
    !creating;

  const toggleChannel = useCallback((id: string) => {
    setSelectedChannels((current) =>
      current.includes(id)
        ? current.filter((channel) => channel !== id)
        : [...current, id]
    );
  }, []);

  const generate = useCallback(async () => {
    if (!canGenerate) return;
    setLoading(true);
    try {
      const response = await fetch('/posts/first-month/plan', {
        method: 'POST',
        body: JSON.stringify({
          goal,
          focus: focus.trim(),
          ...(extra.trim() ? { extra: extra.trim() } : {}),
          postsPerWeek,
          channelIds: selectedChannels,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data?.message ||
            t(
              'first_month_generation_failed',
              'Could not create your content plan. Please try again.'
            )
        );
      }
      setPlan(data.posts);
    } catch (error: any) {
      toaster.show(
        error?.message ||
          t(
            'first_month_generation_failed',
            'Could not create your content plan. Please try again.'
          ),
        'warning'
      );
    } finally {
      setLoading(false);
    }
  }, [
    canGenerate,
    fetch,
    focus,
    extra,
    goal,
    postsPerWeek,
    selectedChannels,
    t,
    toaster,
  ]);

  const createDrafts = useCallback(async () => {
    if (!plan || creating) return;
    setCreating(true);
    try {
      const posts = plan.map((post) => {
        const date = startDate
          .add((post.week - 1) * 7 + post.day, 'day')
          .hour(Number(post.time.split(':')[0]))
          .minute(Number(post.time.split(':')[1]))
          .second(0)
          .millisecond(0);
        return { ...post, date: date.toISOString() };
      });
      const response = await fetch('/posts/first-month/drafts', {
        method: 'POST',
        body: JSON.stringify({
          posts,
          channelIds: selectedChannels,
          startDate: startDate.format('YYYY-MM-DD'),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data?.message ||
            t(
              'first_month_drafts_failed',
              'Could not add the drafts to your calendar. Please try again.'
            )
        );
      }
      toaster.show(
        t(
          'first_month_drafts_added',
          '{{count}} drafts added to your calendar. Review them before scheduling.',
          { count: data.created }
        )
      );
      onCreated();
    } catch (error: any) {
      toaster.show(
        error?.message ||
          t(
            'first_month_drafts_failed',
            'Could not add the drafts to your calendar. Please try again.'
          ),
        'warning'
      );
    } finally {
      setCreating(false);
    }
  }, [creating, fetch, onCreated, plan, selectedChannels, startDate, t, toaster]);

  return (
    <div className="flex max-h-[80vh] w-full flex-col gap-[18px] overflow-y-auto pe-[4px]">
      {!plan ? (
        <>
          <p className="text-[14px] text-textItemBlur">
            {t(
              'first_month_intro',
              'Tell us what this month is about. We will write a four-week plan for you to review and add as drafts — nothing is published automatically.'
            )}
          </p>

          <div className="flex flex-col gap-[8px]">
            <div className="text-[14px]">
              {t('first_month_goal', 'What is your main goal for the month?')}
            </div>
            <div className="flex flex-wrap gap-[8px]">
              {GOALS.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  onClick={() => setGoal(option.id)}
                  className={clsx(
                    'rounded-[8px] border px-[12px] py-[8px] text-[13px]',
                    goal === option.id
                      ? 'border-btnPrimary bg-btnPrimary text-white'
                      : 'border-newColColor bg-newBgColorInner text-textColor hover:border-btnPrimary'
                  )}
                >
                  {t(`first_month_goal_${option.id}`, option.label)}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-[6px]">
            <span className="text-[14px]">
              {t('first_month_focus', 'What should this month focus on?')}
            </span>
            <textarea
              value={focus}
              onChange={(event) => setFocus(event.target.value)}
              rows={3}
              maxLength={1200}
              placeholder={t(
                'first_month_focus_placeholder',
                'e.g. Promote our new summer menu and fill weekend tables.'
              )}
              className="w-full resize-y rounded-[4px] border border-fifth bg-input p-[12px] text-[14px] text-inputText placeholder-inputText outline-none focus:border-btnPrimary"
            />
          </label>

          <label className="flex flex-col gap-[6px]">
            <span className="text-[14px]">
              {t('first_month_extra', 'Anything else we should know? (optional)')}
            </span>
            <textarea
              value={extra}
              onChange={(event) => setExtra(event.target.value)}
              rows={2}
              maxLength={1000}
              placeholder={t(
                'first_month_extra_placeholder',
                'e.g. We are closed on Mondays, our offer ends 25 December, and we are running a gift-card promotion.'
              )}
              className="w-full resize-y rounded-[4px] border border-fifth bg-input p-[12px] text-[14px] text-inputText placeholder-inputText outline-none focus:border-btnPrimary"
            />
          </label>

          <div className="flex flex-wrap gap-[20px]">
            <div className="flex flex-col gap-[8px]">
              <div className="text-[14px]">
                {t('first_month_posts_per_week', 'Posts per week')}
              </div>
              <div className="flex gap-[8px]">
                {[2, 3, 4, 5].map((count) => (
                  <button
                    type="button"
                    key={count}
                    onClick={() => setPostsPerWeek(count)}
                    className={clsx(
                      'rounded-[8px] border px-[12px] py-[6px] text-[13px]',
                      postsPerWeek === count
                        ? 'border-btnPrimary bg-btnPrimary text-white'
                        : 'border-newColColor hover:border-btnPrimary'
                    )}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-[8px]">
              <div className="text-[14px]">
                {t('first_month_channels', 'Post to these channels')}
              </div>
              <div className="flex flex-wrap gap-[8px]">
                {activeChannels.map((channel) => (
                  <button
                    type="button"
                    key={channel.id}
                    onClick={() => toggleChannel(channel.id)}
                    className={clsx(
                      'rounded-[8px] border px-[12px] py-[6px] text-[13px]',
                      selectedChannels.includes(channel.id)
                        ? 'border-btnPrimary bg-btnPrimary text-white'
                        : 'border-newColColor hover:border-btnPrimary'
                    )}
                  >
                    {channel.name || channel.identifier}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="text-[12px] text-textItemBlur">
            {t(
              'first_month_cost_note',
              'Generating this plan uses 1 AI credit. You can review everything before anything is added.'
            )}
          </div>

          <div className="flex items-center justify-end gap-[12px]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[8px] border border-newColColor px-[18px] py-[10px] text-[14px]"
            >
              {t('cancel', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={generate}
              disabled={!canGenerate}
              className="rounded-[8px] bg-btnPrimary px-[18px] py-[10px] text-[14px] font-[600] text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading
                ? t('first_month_generating', 'Building your month…')
                : t('first_month_generate', 'Generate my first month')}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-[14px] text-textItemBlur">
            {t(
              'first_month_preview_intro',
              'Your plan is ready. These will be saved as drafts on the selected channels so you can edit or schedule them.'
            )}
          </p>
          <div className="flex flex-wrap items-center gap-x-[20px] gap-y-[4px] text-[13px] text-textItemBlur">
            <span>
              {t('first_month_plan_starts', 'Starts {{date}}', {
                date: startDate.format('D MMM YYYY'),
              })}
            </span>
            <span>
              {t('first_month_plan_channels', 'Channels: {{channels}}', {
                channels: activeChannels
                  .filter((channel) => selectedChannels.includes(channel.id))
                  .map((channel) => channel.name || channel.identifier)
                  .join(', '),
              })}
            </span>
            <span>
              {t('first_month_plan_total', '{{posts}} posts × {{channels}} channels = {{total}} drafts', {
                posts: plan.length,
                channels: selectedChannels.length,
                total: plan.length * selectedChannels.length,
              })}
            </span>
          </div>
          <div className="flex max-h-[46vh] flex-col gap-[10px] overflow-y-auto pe-[4px]">
            {plan.map((post, index) => {
              const date = startDate.add(
                (post.week - 1) * 7 + post.day,
                'day'
              );
              return (
                <div
                  key={`${post.week}-${post.day}-${index}`}
                  className="rounded-[10px] border border-newColColor p-[14px]"
                >
                  <div className="flex flex-wrap items-center gap-x-[10px] gap-y-[4px] text-[12px] text-textItemBlur">
                    <span>
                      {t('first_month_week', 'Week {{week}}', { week: post.week })}
                    </span>
                    <span>
                      {date.format('ddd D MMM')} · {post.time}
                    </span>
                  </div>
                  <div className="mt-[6px] text-[14px] font-[600]">
                    {post.title}
                  </div>
                  <div className="mt-[6px] whitespace-pre-wrap text-[13px] leading-[20px]">
                    {post.content}
                  </div>
                  {post.imageIdea && (
                    <div className="mt-[8px] text-[12px] text-textItemBlur">
                      {t('first_month_visual_idea', 'Visual idea: {{idea}}', {
                        idea: post.imageIdea,
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-[12px]">
            <button
              type="button"
              onClick={() => setPlan(null)}
              disabled={creating}
              className="rounded-[8px] border border-newColColor px-[18px] py-[10px] text-[14px] disabled:opacity-50"
            >
              {t('back', 'Back')}
            </button>
            <button
              type="button"
              onClick={createDrafts}
              disabled={creating || selectedChannels.length === 0}
              className="rounded-[8px] bg-btnPrimary px-[18px] py-[10px] text-[14px] font-[600] text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating
                ? t('first_month_creating_drafts', 'Adding drafts…')
                : t('first_month_add_drafts', 'Add {{count}} drafts to my calendar', {
                    count: plan.length * selectedChannels.length,
                  })}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export const FirstMonthReady: FC = () => {
  const t = useT();
  const modal = useModals();
  const router = useRouter();
  const search = useSearchParams();
  const autoOpened = useRef(false);
  const { integrations, posts, loading, reloadCalendarView } = useCalendar();

  const activeChannels = useMemo(
    () => integrations.filter((integration) => !integration.disabled),
    [integrations]
  );

  const openPlanner = useCallback(() => {
    modal.openModal({
      title: t('first_month_ready', 'First month ready'),
      size: 'min(92vw, 860px)',
      classNames: {
        modal: 'w-[min(92vw,860px)] max-w-[860px] text-textColor',
      },
      children: (
        <FirstMonthPlanModal
          activeChannels={activeChannels}
          onClose={() => modal.closeAll()}
          onCreated={() => {
            reloadCalendarView();
            modal.closeAll();
          }}
        />
      ),
    });
  }, [activeChannels, modal, reloadCalendarView, t]);

  useEffect(() => {
    if (search.get('firstMonth') !== '1' || autoOpened.current) return;
    if (loading) return;
    if (!activeChannels.length || posts.length > 0) {
      router.replace('/launches');
      return;
    }
    autoOpened.current = true;
    openPlanner();
    router.replace('/launches');
  }, [
    activeChannels.length,
    loading,
    openPlanner,
    posts.length,
    router,
    search,
  ]);

  if (loading || !activeChannels.length || posts.length > 0) {
    return null;
  }

  return (
    <section className="flex flex-wrap items-center gap-[14px] rounded-[12px] border border-newColColor bg-newBgColorInner px-[16px] py-[14px]">
      <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-btnPrimary text-[22px] text-white">
        ✦
      </div>
      <div className="min-w-[200px] flex-1">
        <div className="text-[15px] font-[600]">
          {t('first_month_ready_title', 'Your first month, ready to go')}
        </div>
        <div className="mt-[2px] text-[13px] text-textItemBlur">
          {t(
            'first_month_ready_subtitle',
            'Get a four-week content plan for your channels, then review it and add it as drafts.'
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={openPlanner}
        className="shrink-0 rounded-[8px] bg-btnPrimary px-[16px] py-[10px] text-[13px] font-[600] text-white"
      >
        {t('first_month_plan_button', 'Plan my first month')}
      </button>
    </section>
  );
};
