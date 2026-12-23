// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';
import { ResearchShell } from './research.nav';
import clsx from 'clsx';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useToaster } from '@postitza/react/toaster/toaster';
import type {
  ChannelDiscoveryResponse,
  ChannelSummary,
} from '@postitza/nestjs-libraries/research/research.types';

const SORTS = [
  { value: 'signal', label: 'Strongest signal' },
  { value: 'views', label: 'Most views' },
  { value: 'multiple', label: 'Highest outlier multiple' },
  { value: 'engagement', label: 'Highest engagement' },
];

function compact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${Math.round(value / 1000)}K`;
  if (value >= 1_000) return `${(value / 1000).toFixed(1)}K`;
  return String(value);
}

function multiple(value: number | null): string {
  if (value === null) return '—';
  return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })}×`;
}

function thumbnailFor(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hq720.jpg`;
}

function thumbnailError(event: React.SyntheticEvent<HTMLImageElement>) {
  const image = event.currentTarget;
  if (!image.dataset.fallback) {
    image.dataset.fallback = '1';
    image.src = image.src.replace('/hq720.jpg', '/hqdefault.jpg');
  }
}

export const ChannelsLibrary: FC = () => {
  const fetch = useFetch();
  const toaster = useToaster();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [platform, setPlatform] = useState('');
  const [sort, setSort] = useState('signal');
  const [trackedOnly, setTrackedOnly] = useState(false);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [newHandle, setNewHandle] = useState('');
  const [newRegion, setNewRegion] = useState<
    'south_africa' | 'africa' | 'worldwide'
  >('worldwide');
  const [addingHandle, setAddingHandle] = useState(false);
  const [handleError, setHandleError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const params = new URLSearchParams();
  if (debouncedSearch) params.set('q', debouncedSearch);
  if (platform) params.set('platform', platform);
  params.set('sort', sort);
  const key = `/research/channels?${params.toString()}`;
  const load = useCallback(async () => {
    const response = await fetch(key);
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.message || 'Could not load channels');
    return data as ChannelDiscoveryResponse;
  }, [fetch, key]);
  const { data, error, isLoading, mutate } = useSWR<ChannelDiscoveryResponse>(
    key,
    load,
    { revalidateOnFocus: false, revalidateOnReconnect: false, refreshWhenHidden: false }
  );

  const channels = data?.channels || [];
  const visible = trackedOnly ? channels.filter((channel) => channel.isTracked) : channels;
  const platforms = useMemo(() => {
    const values = new Map<string, string>();
    for (const channel of channels) {
      values.set(channel.platform, channel.platform === 'youtube' ? 'YouTube' : channel.platform);
    }
    return Array.from(values.entries());
  }, [channels]);

  const setTracked = useCallback(
    async (channel: ChannelSummary) => {
      setTrackingId(channel.id);
      try {
        const response = await fetch('/research/channels/track', {
          method: 'POST',
          body: JSON.stringify({
            platform: channel.platform,
            externalId: channel.id,
            name: channel.name,
            url: channel.url,
            tracked: !channel.isTracked,
            ...(channel.platform === 'instagram'
              ? { region: channel.region || 'worldwide' }
              : {}),
          }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.message || 'Could not update channel tracking');
        await mutate();
        toaster.show(channel.isTracked ? 'Channel removed from tracked' : 'Channel tracked');
      } catch (err) {
        toaster.show(err instanceof Error ? err.message : 'Could not update channel tracking', 'warning');
      } finally {
        setTrackingId(null);
      }
    },
    [fetch, mutate, toaster]
  );

  const trackInstagramHandle = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      const handle = newHandle.trim().replace(/^@/, '').toLowerCase();
      if (!/^[a-z0-9._]{1,30}$/.test(handle)) {
        setHandleError('Enter a valid Instagram handle, e.g. @creatorname.');
        return;
      }
      setAddingHandle(true);
      setHandleError(null);
      try {
        const response = await fetch('/research/channels/track', {
          method: 'POST',
          body: JSON.stringify({
            platform: 'instagram',
            externalId: handle,
            name: handle,
            url: `https://www.instagram.com/${handle}/`,
            tracked: true,
            region: newRegion,
          }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(result?.message || 'Could not track that Instagram creator.');
        }
        await fetch('/research/instagram/sync', { method: 'POST' });
        await mutate();
        setNewHandle('');
        toaster.show(`Tracking @${handle}. Reels refreshed.`);
      } catch (err) {
        setHandleError(
          err instanceof Error ? err.message : 'Could not track that creator.'
        );
      } finally {
        setAddingHandle(false);
      }
    },
    [fetch, mutate, newHandle, newRegion, toaster]
  );

  return (
    <ResearchShell>
      <div className="mx-auto flex w-full max-w-[1450px] flex-col gap-[15px] p-[18px] mobile:p-[10px]">
        <section className="rounded-[18px] border border-blockSeparator bg-newBgLineColor p-[22px] mobile:p-[16px]">
          <div className="text-[11px] uppercase tracking-[0.16em] text-btnPrimary">Channel discovery</div>
          <h2 className="mt-[6px] max-w-[850px] text-[32px] font-[700] leading-[1.12] mobile:text-[25px]">
            Discover successful channels in your niche
          </h2>
          <p className="mt-[7px] max-w-[760px] text-[14px] leading-[1.5] text-textItemBlur">
            Learn from their success and replicate those tactics in your next video. Only tracked Instagram creators feed the Instagram Discover page, ranked by measured outlier signals rather than follower count.
          </p>
          <form
            onSubmit={trackInstagramHandle}
            className="mt-[16px] flex flex-wrap items-end gap-[7px]"
          >
            <label className="flex min-w-[230px] flex-1 flex-col gap-[4px] text-[11px] text-textItemBlur">
              Track an Instagram creator
              <input
                value={newHandle}
                onChange={(event) => setNewHandle(event.target.value)}
                placeholder="@creatorname"
                aria-label="Instagram creator handle"
                className="rounded-[8px] border border-blockSeparator bg-input px-[10px] py-[7px] text-[12px] text-newTextColor placeholder-inputText outline-none focus:border-btnPrimary"
              />
            </label>
            <label className="flex flex-col gap-[4px] text-[11px] text-textItemBlur">
              Region
              <select
                value={newRegion}
                onChange={(event) =>
                  setNewRegion(
                    event.target.value as
                      | 'south_africa'
                      | 'africa'
                      | 'worldwide'
                  )
                }
                aria-label="Creator region"
                className="rounded-[8px] border border-blockSeparator bg-input px-[8px] py-[7px] text-[12px] text-inputText outline-none focus:border-btnPrimary"
              >
                <option value="south_africa">South Africa</option>
                <option value="africa">Africa</option>
                <option value="worldwide">Worldwide</option>
              </select>
            </label>
            <button
              type="submit"
              disabled={addingHandle}
              className="rounded-[7px] bg-btnPrimary px-[10px] py-[7px] text-[11px] font-[600] text-white disabled:opacity-50"
            >
              {addingHandle ? 'Tracking...' : 'Track creator'}
            </button>
          </form>
          {handleError && (
            <div className="mt-[6px] text-[11px] text-red-300">{handleError}</div>
          )}
        </section>

        <div className="flex flex-wrap items-center gap-[6px]">
          <button
            type="button"
            onClick={() => setTrackedOnly(false)}
            className={clsx(
              'rounded-[8px] px-[12px] py-[7px] text-[12px] font-[600]',
              !trackedOnly ? 'bg-btnPrimary text-white' : 'bg-newTableHeader text-textItemBlur hover:text-newTextColor'
            )}
          >
            Top channels {data ? `(${data.total})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setTrackedOnly(true)}
            className={clsx(
              'rounded-[8px] px-[12px] py-[7px] text-[12px] font-[600]',
              trackedOnly ? 'bg-btnPrimary text-white' : 'bg-newTableHeader text-textItemBlur hover:text-newTextColor'
            )}
          >
            Tracked {data ? `(${data.trackedCount})` : ''}
          </button>
          <span className="ms-auto text-[11px] text-textItemBlur">
            Build a feed of top-performing channels for easy analysis.
          </span>
        </div>

        <div className="flex flex-wrap gap-[7px] rounded-[12px] border border-blockSeparator bg-newBgLineColor p-[10px]">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search channels or winning video titles…"
            className="min-w-[220px] flex-1 rounded-[8px] border border-blockSeparator bg-input px-[10px] py-[7px] text-[12px] text-newTextColor placeholder-inputText outline-none focus:border-btnPrimary"
          />
          <select
            value={platform}
            onChange={(event) => setPlatform(event.target.value)}
            aria-label="Channel platform"
            className="rounded-[8px] border border-blockSeparator bg-input px-[8px] py-[7px] text-[12px] text-inputText outline-none focus:border-btnPrimary"
          >
            <option value="">All platforms</option>
            {platforms.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            aria-label="Sort channels"
            className="rounded-[8px] border border-blockSeparator bg-input px-[8px] py-[7px] text-[12px] text-inputText outline-none focus:border-btnPrimary"
          >
            {SORTS.map((option) => <option key={option.value} value={option.value}>Sort: {option.label}</option>)}
          </select>
        </div>

        {error && (
          <div className="rounded-[10px] border border-red-500/30 bg-red-950/30 p-[12px] text-[13px] text-red-200">
            {error instanceof Error ? error.message : 'Could not load channels.'}
          </div>
        )}
        {isLoading && !data && <div className="p-[20px] text-[13px] text-textItemBlur">Loading channels…</div>}

        {!isLoading && data && visible.length === 0 && (
          <div className="rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[22px] text-[13px] text-textItemBlur">
            {trackedOnly
              ? 'No channels tracked yet. Track a channel from the Top channels list.'
              : 'No successful channels found yet. Run a research scan first so Postit can find the channels winning in your niche.'}
            {!trackedOnly && (
              <div className="mt-[10px]">
                <a href="/research" className="rounded-[8px] bg-btnPrimary px-[11px] py-[7px] text-[12px] font-[600] text-white">Open Research</a>
              </div>
            )}
          </div>
        )}

        <div className="grid gap-[11px] md:grid-cols-2 xl:grid-cols-3">
          {visible.map((channel, index) => (
            <article key={`${channel.platform}:${channel.id}`} className="flex flex-col rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[13px]">
              <div className="flex items-start gap-[10px]">
                <div className="relative h-[48px] w-[48px] shrink-0 overflow-hidden rounded-full bg-newTableHeader">
                  {channel.topVideo ? (
                    <img src={thumbnailFor(channel.topVideo.id)} onError={thumbnailError} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : null}
                  {!channel.topVideo && (
                    <div className="flex h-full w-full items-center justify-center text-[19px] font-[700] text-textItemBlur">{channel.name.charAt(0)}</div>
                  )}
                  <span className="absolute bottom-[1px] right-[1px] rounded-full bg-black/70 px-[4px] text-[9px] text-white">▶</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-[6px]">
                    <h3 className="min-w-0 text-[15px] font-[650] leading-[1.3]">{channel.name}</h3>
                    <span className="shrink-0 rounded-full bg-newTableHeader px-[7px] py-[3px] text-[9px] uppercase tracking-[0.1em] text-textItemBlur">#{index + 1}</span>
                  </div>
                  <div className="mt-[3px] text-[11px] text-textItemBlur">
                    {channel.platform === 'youtube' ? 'YouTube' : channel.platform} · {channel.videoCount} video{channel.videoCount === 1 ? '' : 's'} in evidence
                  </div>
                </div>
              </div>

              <div className="mt-[11px] grid grid-cols-4 gap-[5px]">
                {[
                  ['Outliers', String(channel.outlierCount)],
                  ['Total views', compact(channel.totalViews)],
                  ['Top multiple', multiple(channel.bestOutlierMultiple)],
                  ['Avg engagement', channel.averageEngagement === null ? '—' : `${channel.averageEngagement}%`],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-[8px] bg-newTableHeader px-[7px] py-[6px]">
                    <div className="text-[13px] font-[700] tabular-nums">{value}</div>
                    <div className="text-[9px] text-textItemBlur">{label}</div>
                  </div>
                ))}
              </div>

              {channel.topVideo && (
                <div className="mt-[10px] rounded-[9px] border border-blockSeparator p-[8px]">
                  <div className="text-[9px] uppercase tracking-[0.12em] text-textItemBlur">Strongest proof · {multiple(channel.topVideo.outlierMultiple)}</div>
                  <a href={channel.topVideo.url} target="_blank" rel="noreferrer" className="mt-[3px] line-clamp-2 block text-[12px] font-[550] leading-[1.4] hover:underline">
                    {channel.topVideo.title}
                  </a>
                  {channel.topVideo.hook && (
                    <p className="mt-[4px] line-clamp-2 text-[11px] leading-[1.45] text-textItemBlur">“{channel.topVideo.hook}”</p>
                  )}
                </div>
              )}

              <div className="mt-[11px] flex flex-wrap gap-[6px]">
                <button
                  type="button"
                  disabled={trackingId === channel.id}
                  onClick={() => setTracked(channel)}
                  className={clsx(
                    'rounded-[7px] px-[10px] py-[7px] text-[11px] font-[600] disabled:opacity-50',
                    channel.isTracked ? 'border border-blockSeparator text-newTextColor' : 'bg-btnPrimary text-white'
                  )}
                >
                  {trackingId === channel.id
                    ? 'Saving…'
                    : channel.isTracked
                    ? '✓ Tracked · Untrack'
                    : 'Track channel'}
                </button>
                <a href={channel.url} target="_blank" rel="noreferrer" className="rounded-[7px] border border-blockSeparator px-[10px] py-[7px] text-[11px] text-textItemBlur hover:text-newTextColor">
                  Open channel ↗
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </ResearchShell>
  );
};
