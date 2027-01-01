// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { useCallback, useMemo } from 'react';
import useSWR from 'swr';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import {
  expandPosts,
  expandPostsList,
} from '@postitza/helpers/utils/posts.list.minify';
import { newDayjs } from '@postitza/frontend/components/layout/set.timezone';

export type DashboardPost = {
  id: string;
  content: string;
  publishDate: string;
  state: 'QUEUE' | 'PUBLISHED' | 'ERROR' | 'DRAFT';
  error?: string | null;
  releaseURL?: string | null;
  integration?: {
    id: string;
    name: string;
    providerIdentifier: string;
    picture?: string | null;
  } | null;
};

export type DashboardIdea = {
  id: string;
  title: string;
  platform: string;
  thumbnail: string;
  creatorName: string;
  views: number;
  outlierMultiple?: number | null;
};

export type DashboardChannel = {
  id: string;
  name: string;
  identifier: string;
  picture?: string | null;
  disabled?: boolean;
};

const swrOptions = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  revalidateIfStale: false,
  revalidateOnMount: true,
  refreshWhenHidden: false,
  refreshWhenOffline: false,
};

/**
 * The local-time range the overview reads. It reaches 30 days back for the
 * published count and into next week so "next post" stays useful on a Sunday.
 */
export const useDashboardRange = () =>
  useMemo(() => {
    const now = newDayjs();
    const weekStart = now
      .startOf('day')
      .subtract((now.day() + 6) % 7, 'day');
    const weekEnd = weekStart.add(7, 'day');

    return {
      now,
      weekStart,
      weekEnd,
      start: weekStart.subtract(30, 'day').utc().format(),
      end: weekEnd.add(14, 'day').utc().format(),
    };
  }, []);

export const useDashboardPosts = (range: {
  start: string;
  end: string;
}) => {
  const fetch = useFetch();

  const load = useCallback(async () => {
    const params = new URLSearchParams({
      startDate: range.start,
      endDate: range.end,
    });
    const response = await fetch(`/posts?${params.toString()}`);
    if (!response.ok) {
      throw new Error('Could not load the week');
    }
    return (expandPosts(await response.json()).posts || []) as DashboardPost[];
  }, [fetch, range.start, range.end]);

  return useSWR<DashboardPost[]>(
    `/dashboard-posts-${range.start}-${range.end}`,
    load,
    { ...swrOptions, refreshInterval: 300000 }
  );
};

export const useDashboardDrafts = () => {
  const fetch = useFetch();

  const load = useCallback(async () => {
    const response = await fetch('/posts/list?state=draft&limit=1');
    if (!response.ok) {
      throw new Error('Could not load drafts');
    }
    return { total: Number(expandPostsList(await response.json()).total) || 0 };
  }, [fetch]);

  return useSWR<{ total: number }>('/dashboard-drafts', load, {
    ...swrOptions,
    refreshInterval: 300000,
  });
};

export const useDashboardChannels = () => {
  const fetch = useFetch();

  const load = useCallback(async () => {
    const response = await fetch('/integrations/list');
    if (!response.ok) {
      throw new Error('Could not load channels');
    }
    return ((await response.json()).integrations || []) as DashboardChannel[];
  }, [fetch]);

  return useSWR<DashboardChannel[]>('/integrations/list', load, swrOptions);
};

/** The overview shows Instagram Reels only; a refusal simply leaves it empty. */
export const useDashboardIdeas = (enabled: boolean) => {
  const fetch = useFetch();

  const load = useCallback(async () => {
    const response = await fetch('/research/instagram/videos?limit=3');
    if (!response.ok) {
      return [];
    }
    return ((await response.json()).videos || []) as DashboardIdea[];
  }, [fetch]);

  return useSWR<DashboardIdea[]>(
    enabled ? '/dashboard-ideas' : null,
    load,
    swrOptions
  );
};

export const useDashboardSets = () => {
  const fetch = useFetch();

  const load = useCallback(async () => {
    return await (await fetch('/sets')).json();
  }, [fetch]);

  return useSWR('sets', load, swrOptions);
};
