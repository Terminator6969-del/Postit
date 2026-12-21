// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';
import { ResearchNav } from './research.nav';
import clsx from 'clsx';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useToaster } from '@postitza/react/toaster/toaster';
import type {
  ResearchVideoRecord,
  VideoFilterPreset,
  VideoLibraryFilters,
  VideoLibraryResponse,
  VideoLibrarySort,
} from '@postitza/nestjs-libraries/research/research.types';

const EMPTY_FILTERS: VideoLibraryFilters = {
  q: '',
  platform: '',
  channels: [],
  minOutlier: null,
  maxOutlier: null,
  minViews: null,
  maxViews: null,
  minEngagement: null,
  maxEngagement: null,
  months: null,
  vault: false,
  sort: 'outlier',
  limit: 200,
};

const SORTS: { value: VideoLibrarySort; label: string }[] = [
  { value: 'outlier', label: 'Outlier multiple · high to low' },
  { value: 'views', label: 'Views · high to low' },
  { value: 'engagement', label: 'Engagement · high to low' },
  { value: 'newest', label: 'Newest posted' },
  { value: 'oldest', label: 'Oldest posted' },
];

const PERIODS = [
  { value: '', label: 'Any time' },
  { value: '1', label: 'Last 30 days' },
  { value: '3', label: 'Last 3 months' },
  { value: '6', label: 'Last 6 months' },
  { value: '9', label: 'Last 9 months' },
  { value: '12', label: 'Last 12 months' },
  { value: '24', label: 'Last 24 months' },
];

const PLATFORM_EMOJI: Record<string, string> = {
  youtube: '▶',
  tiktok: '♪',
  instagram: '◎',
  facebook: 'f',
};

function compact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${Math.round(value / 1000)}K`;
  if (value >= 1_000) return `${(value / 1000).toFixed(1)}K`;
  return String(value);
}

function formatMultiple(value: number | null): string {
  if (value === null) return '—';
  return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })}×`;
}

function formatEngagement(value: number | null): string {
  if (value === null) return '—';
  return `${value.toFixed(2).replace(/\.?0+$/, '')}%`;
}

function ageLabel(days: number | null): string {
  if (days === null) return 'age unknown';
  if (days < 1) return `${Math.max(1, Math.round(days * 24))}h ago`;
  if (days < 7) return `${Math.round(days)}d ago`;
  if (days < 30) return `${Math.round(days / 7)}w ago`;
  if (days < 365) return `${Math.round(days / 30)}mo ago`;
  return `${Math.round(days / 365)}y ago`;
}

function thumbnailFor(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hq720.jpg`;
}

function handleThumbnailError(event: React.SyntheticEvent<HTMLImageElement>) {
  const image = event.currentTarget;
  if (!image.dataset.fallback) {
    image.dataset.fallback = '1';
    image.src = image.src.replace('/hq720.jpg', '/hqdefault.jpg');
  }
}

function buildQuery(filters: VideoLibraryFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.platform) params.set('platform', filters.platform);
  if (filters.channels.length) params.set('channels', filters.channels.join(','));
  for (const key of [
    'minOutlier',
    'maxOutlier',
    'minViews',
    'maxViews',
    'minEngagement',
    'maxEngagement',
    'months',
  ] as const) {
    if (filters[key] !== null) params.set(key, String(filters[key]));
  }
  if (filters.vault) params.set('vault', 'true');
  params.set('sort', filters.sort);
  params.set('limit', String(filters.limit));
  return params.toString();
}

function downloadCsv(rows: ResearchVideoRecord[]) {
  const headers = [
    'title',
    'creator',
    'platform',
    'views',
    'likes',
    'comments',
    'engagement_percent',
    'outlier_multiple',
    'is_outlier',
    'age_days',
    'format',
    'hook',
    'url',
  ];
  const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const body = rows.map((video) =>
    [
      video.title,
      video.creatorName,
      video.platform,
      video.views,
      video.likes,
      video.comments,
      video.engagementRate,
      video.outlierMultiple,
      video.isOutlier,
      video.ageDays,
      video.formatName,
      video.hook,
      video.url,
    ]
      .map(escape)
      .join(',')
  );
  const blob = new Blob([[headers.join(','), ...body].join('\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `postit-videos-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export const VideoLibrary: FC = () => {
  const fetch = useFetch();
  const toaster = useToaster();
  const [filters, setFilters] = useState<VideoLibraryFilters>({ ...EMPTY_FILTERS });
  const [debounced, setDebounced] = useState<VideoLibraryFilters>({ ...EMPTY_FILTERS });
  const [showImport, setShowImport] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [savingFilter, setSavingFilter] = useState(false);
  const [savedFilterError, setSavedFilterError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(filters), 250);
    return () => clearTimeout(timer);
  }, [filters]);

  const query = useMemo(() => buildQuery(debounced), [debounced]);
  const videosKey = `/research/videos?${query}`;
  const loadVideos = useCallback(async () => {
    const response = await fetch(videosKey);
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.message || 'Could not load videos');
    return data as VideoLibraryResponse;
  }, [fetch, videosKey]);
  const { data, error, isLoading, mutate, isValidating } = useSWR<VideoLibraryResponse>(
    videosKey,
    loadVideos,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      refreshWhenHidden: false,
    }
  );

  const loadPresets = useCallback(async () => {
    const response = await fetch('/research/video-filters');
    if (!response.ok) throw new Error('Could not load saved filters');
    return response.json() as Promise<VideoFilterPreset[]>;
  }, [fetch]);
  const { data: presets = [], mutate: mutatePresets } = useSWR<VideoFilterPreset[]>(
    '/research/video-filters',
    loadPresets,
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  const videos = data?.videos || [];
  const channels = data?.facets.channels || [];
  const platforms = data?.facets.platforms || [];

  const patchFilter = useCallback(
    <K extends keyof VideoLibraryFilters>(key: K, value: VideoLibraryFilters[K]) => {
      setFilters((current) => ({ ...current, [key]: value }));
    },
    []
  );

  const numberFilter = (key: keyof VideoLibraryFilters, value: string) => {
    const parsed = value === '' ? null : Number(value);
    patchFilter(key, (Number.isFinite(parsed) ? parsed : null) as never);
  };

  const toggleChannel = (id: string) => {
    setFilters((current) => ({
      ...current,
      channels: current.channels.includes(id)
        ? current.channels.filter((channel) => channel !== id)
        : [...current.channels, id],
    }));
  };

  const toggleVault = async (video: ResearchVideoRecord) => {
    try {
      const response = await fetch(`/research/videos/${video.id}/vault`, {
        method: 'POST',
        body: JSON.stringify({ inVault: !video.inVault }),
      });
      if (!response.ok) throw new Error('Could not update the vault');
      await mutate();
      toaster.show(video.inVault ? 'Removed from vault' : 'Saved to vault');
    } catch (err) {
      toaster.show(err instanceof Error ? err.message : 'Could not update the vault', 'warning');
    }
  };

  const addVideo = useCallback(async () => {
    const url = importUrl.trim();
    if (!url || importing) return;
    setImporting(true);
    setImportError(null);
    try {
      const response = await fetch('/research/videos/import', {
        method: 'POST',
        body: JSON.stringify({ url }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(typeof result?.message === 'string' ? result.message : 'Could not add that video');
      }
      setImportUrl('');
      setShowImport(false);
      await mutate();
      toaster.show('Video added to your library');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Could not add that video');
    } finally {
      setImporting(false);
    }
  }, [fetch, importUrl, importing, mutate, toaster]);

  const saveFilter = useCallback(async () => {
    if (savingFilter) return;
    const name = window.prompt('Name this filter', '')?.trim();
    if (!name) return;
    setSavingFilter(true);
    setSavedFilterError(null);
    try {
      const response = await fetch('/research/video-filters', {
        method: 'POST',
        body: JSON.stringify({ name, filters }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(typeof result?.message === 'string' ? result.message : 'Could not save the filter');
      }
      await mutatePresets();
      toaster.show(`Filter “${name}” saved`);
    } catch (err) {
      setSavedFilterError(err instanceof Error ? err.message : 'Could not save the filter');
    } finally {
      setSavingFilter(false);
    }
  }, [fetch, filters, mutatePresets, savingFilter, toaster]);

  const applyPreset = (preset: VideoFilterPreset) => {
    setFilters({ ...EMPTY_FILTERS, ...preset.filters });
    setDebounced({ ...EMPTY_FILTERS, ...preset.filters });
  };

  const deletePreset = async (preset: VideoFilterPreset) => {
    try {
      const response = await fetch(`/research/video-filters/${preset.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Could not delete saved filter');
      await mutatePresets();
    } catch (err) {
      toaster.show(err instanceof Error ? err.message : 'Could not delete saved filter', 'warning');
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-newBgColorInner p-[18px] mobile:p-[10px]">
      <div className="mx-auto flex w-full max-w-[1650px] flex-col gap-[14px]">
        <ResearchNav />
        <section className="flex flex-wrap items-start justify-between gap-[12px]">
          <div>
            <div className="text-[11px] uppercase tracking-[0.16em] text-textItemBlur">Research · video library</div>
            <h2 className="mt-[2px] text-[30px] font-[700] leading-[1.1] mobile:text-[24px]">Videos</h2>
            <p className="mt-[5px] max-w-[720px] text-[13px] leading-[1.5] text-textItemBlur">
              Browse every Short you have uncovered, score it against its channel’s normal, and keep the outliers worth studying.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-[6px]">
            <button
              type="button"
              onClick={() => setShowImport((value) => !value)}
              className="rounded-[8px] border border-blockSeparator px-[11px] py-[8px] text-[12px] font-[600] text-newTextColor hover:bg-newTableHeader"
            >
              {showImport ? 'Close URL entry' : 'Add video URL'}
            </button>
            <button
              type="button"
              onClick={() => downloadCsv(videos)}
              disabled={!videos.length}
              className="rounded-[8px] border border-blockSeparator px-[11px] py-[8px] text-[12px] text-newTextColor hover:bg-newTableHeader disabled:opacity-40"
            >
              Export CSV
            </button>
            <a
              href="/research"
              className="rounded-[8px] bg-btnPrimary px-[11px] py-[8px] text-[12px] font-[600] text-white"
            >
              Research more →
            </a>
          </div>
        </section>

        {showImport && (
          <section className="flex flex-col gap-[8px] rounded-[12px] border border-blockSeparator bg-newBgLineColor p-[12px]">
            <div className="text-[12px] font-[600]">Add a YouTube video by URL</div>
            <div className="flex gap-[7px]">
              <input
                value={importUrl}
                onChange={(event) => setImportUrl(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') addVideo();
                }}
                placeholder="https://www.youtube.com/shorts/… or https://youtu.be/…"
                className="min-w-0 flex-1 rounded-[8px] border border-blockSeparator bg-input px-[10px] py-[8px] text-[13px] text-newTextColor placeholder-inputText outline-none focus:border-btnPrimary"
              />
              <button
                type="button"
                disabled={importing || importUrl.trim().length < 5}
                onClick={addVideo}
                className="rounded-[8px] bg-btnPrimary px-[12px] py-[8px] text-[12px] font-[600] text-white disabled:opacity-50"
              >
                {importing ? 'Adding…' : 'Add video'}
              </button>
            </div>
            {importError && <div className="text-[12px] text-red-300">{importError}</div>}
            <div className="text-[11px] text-textItemBlur">
              Official YouTube stats are used when YouTube is connected; otherwise public page stats are used.
            </div>
          </section>
        )}

        <div className="flex items-center gap-[5px]">
          <button
            type="button"
            onClick={() => patchFilter('vault', false)}
            className={clsx(
              'rounded-[8px] px-[13px] py-[7px] text-[12px] font-[600]',
              !filters.vault ? 'bg-btnPrimary text-white' : 'bg-newTableHeader text-textItemBlur hover:text-newTextColor'
            )}
          >
            Feed
          </button>
          <button
            type="button"
            onClick={() => patchFilter('vault', true)}
            className={clsx(
              'rounded-[8px] px-[13px] py-[7px] text-[12px] font-[600]',
              filters.vault ? 'bg-btnPrimary text-white' : 'bg-newTableHeader text-textItemBlur hover:text-newTextColor'
            )}
          >
            Vault
          </button>
          <span className="ms-auto text-[11px] text-textItemBlur">
            {isValidating ? 'Updating…' : data ? `Showing ${videos.length} of ${data.total} matching videos` : ''}
          </span>
        </div>

        <div className="grid items-start gap-[14px] lg:grid-cols-[270px_minmax(0,1fr)]">
          <aside className="flex flex-col gap-[10px] rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[13px] lg:sticky lg:top-[8px]">
            <div className="flex items-center justify-between">
              <div className="text-[12px] font-[600]">Filters</div>
              <button
                type="button"
                onClick={() => {
                  setFilters({ ...EMPTY_FILTERS });
                  setDebounced({ ...EMPTY_FILTERS });
                }}
                className="text-[11px] text-textItemBlur hover:text-newTextColor"
              >
                Clear
              </button>
            </div>

            {presets.length > 0 && (
              <div className="border-b border-blockSeparator pb-[10px]">
                <div className="text-[10px] uppercase tracking-[0.13em] text-textItemBlur">Saved filters</div>
                <div className="mt-[5px] flex flex-wrap gap-[4px]">
                  {presets.map((preset) => (
                    <span key={preset.id} className="inline-flex items-center overflow-hidden rounded-[6px] bg-newTableHeader">
                      <button
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className="px-[7px] py-[4px] text-[11px] text-newTextColor hover:text-btnPrimary"
                      >
                        {preset.name}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete saved filter ${preset.name}`}
                        onClick={() => deletePreset(preset)}
                        className="px-[5px] py-[4px] text-[11px] text-textItemBlur hover:text-red-300"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <FilterLabel label="Channels" />
            <div className="flex max-h-[118px] flex-wrap gap-[4px] overflow-y-auto pe-[3px]">
              {channels.map((channel) => {
                const checked = filters.channels.includes(channel.id);
                return (
                  <button
                    key={channel.id}
                    type="button"
                    onClick={() => toggleChannel(channel.id)}
                    className={clsx(
                      'max-w-full truncate rounded-full border px-[8px] py-[4px] text-[10px] transition',
                      checked
                        ? 'border-btnPrimary bg-btnPrimary text-white'
                        : 'border-blockSeparator text-textItemBlur hover:text-newTextColor'
                    )}
                    title={channel.name}
                  >
                    {channel.name} <span className="opacity-60">{channel.count}</span>
                  </button>
                );
              })}
              {!channels.length && <span className="text-[11px] text-textItemBlur">No channels yet</span>}
            </div>

            <FilterLabel label="Outlier multiple" />
            <NumberRange
              minValue={filters.minOutlier}
              maxValue={filters.maxOutlier}
              minPlaceholder="Min ×"
              maxPlaceholder="Max ×"
              step="0.1"
              onMin={(value) => numberFilter('minOutlier', value)}
              onMax={(value) => numberFilter('maxOutlier', value)}
            />

            <FilterLabel label="Views" />
            <NumberRange
              minValue={filters.minViews}
              maxValue={filters.maxViews}
              minPlaceholder="Min views"
              maxPlaceholder="Max views"
              step="100"
              onMin={(value) => numberFilter('minViews', value)}
              onMax={(value) => numberFilter('maxViews', value)}
            />

            <FilterLabel label="Engagement %" />
            <NumberRange
              minValue={filters.minEngagement}
              maxValue={filters.maxEngagement}
              minPlaceholder="Min %"
              maxPlaceholder="Max %"
              step="0.1"
              onMin={(value) => numberFilter('minEngagement', value)}
              onMax={(value) => numberFilter('maxEngagement', value)}
            />

            <FilterLabel label="Posted in" />
            <select
              value={filters.months === null ? '' : String(filters.months)}
              onChange={(event) => patchFilter('months', event.target.value ? Number(event.target.value) : null)}
              aria-label="Posted in"
              className="rounded-[7px] border border-blockSeparator bg-input px-[8px] py-[7px] text-[12px] text-inputText outline-none focus:border-btnPrimary"
            >
              {PERIODS.map((period) => (
                <option key={period.value} value={period.value}>{period.label}</option>
              ))}
            </select>

            <FilterLabel label="Platform" />
            <select
              value={filters.platform}
              onChange={(event) => patchFilter('platform', event.target.value)}
              aria-label="Platform"
              className="rounded-[7px] border border-blockSeparator bg-input px-[8px] py-[7px] text-[12px] text-inputText outline-none focus:border-btnPrimary"
            >
              <option value="">All platforms</option>
              {platforms.map((platform) => (
                <option key={platform.id} value={platform.id}>{platform.name} ({platform.count})</option>
              ))}
            </select>

            <FilterLabel label="Keywords" />
            <input
              value={filters.q}
              onChange={(event) => patchFilter('q', event.target.value)}
              placeholder="Search titles, hooks, creators…"
              className="rounded-[7px] border border-blockSeparator bg-input px-[8px] py-[7px] text-[12px] text-inputText placeholder-inputText outline-none focus:border-btnPrimary"
            />

            <div className="flex flex-col gap-[5px] border-t border-blockSeparator pt-[10px]">
              <button
                type="button"
                onClick={saveFilter}
                disabled={savingFilter}
                className="rounded-[7px] bg-btnPrimary px-[9px] py-[8px] text-[12px] font-[600] text-white disabled:opacity-50"
              >
                {savingFilter ? 'Saving…' : 'Save filter'}
              </button>
              {savedFilterError && <div className="text-[11px] text-red-300">{savedFilterError}</div>}
              <div className="text-[10px] leading-[1.45] text-textItemBlur">
                Engagement = (likes + comments) ÷ views when comments are available; otherwise likes ÷ views.
              </div>
            </div>
          </aside>

          <section className="flex min-w-0 flex-col gap-[10px]">
            <div className="flex flex-wrap items-center justify-between gap-[8px]">
              <div className="text-[12px] text-textItemBlur">
                {data ? `${data.total} videos in this view` : 'Loading videos…'}
              </div>
              <select
                value={filters.sort}
                onChange={(event) => patchFilter('sort', event.target.value as VideoLibrarySort)}
                aria-label="Sort videos"
                className="rounded-[7px] border border-blockSeparator bg-input px-[8px] py-[6px] text-[11px] text-inputText outline-none focus:border-btnPrimary"
              >
                {SORTS.map((sort) => <option key={sort.value} value={sort.value}>Sort: {sort.label}</option>)}
              </select>
            </div>

            {error && (
              <div className="rounded-[10px] border border-red-500/30 bg-red-950/30 p-[12px] text-[13px] text-red-200">
                {error instanceof Error ? error.message : 'Could not load videos.'}
              </div>
            )}
            {isLoading && !data && <div className="p-[20px] text-[13px] text-textItemBlur">Loading videos…</div>}

            {!isLoading && data && videos.length === 0 && (
              <div className="rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[22px] text-[13px] text-textItemBlur">
                <div className="text-[17px] font-[600] text-newTextColor">No videos in this view yet.</div>
                {data.total === 0 && !filters.vault
                  ? ' Run your first research scan and its analysed Shorts will land here automatically.'
                  : ' Try clearing a filter or switch to Feed.'}
                <div className="mt-[10px] flex gap-[7px]">
                  <a href="/research" className="rounded-[8px] bg-btnPrimary px-[11px] py-[7px] text-[12px] font-[600] text-white">Open Research</a>
                  <button
                    type="button"
                    onClick={() => setFilters({ ...EMPTY_FILTERS })}
                    className="rounded-[8px] border border-blockSeparator px-[11px] py-[7px] text-[12px]"
                  >
                    Clear filters
                  </button>
                </div>
              </div>
            )}

            {videos.length > 0 && (
              <div className="grid grid-cols-2 gap-[10px] sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {videos.map((video) => (
                  <article key={video.id} className="group flex min-w-0 flex-col rounded-[13px] border border-blockSeparator bg-newBgLineColor p-[8px]">
                    <div className="relative aspect-[9/14] w-full overflow-hidden rounded-[9px] bg-black">
                      <a href={video.url} target="_blank" rel="noreferrer" className="absolute inset-0">
                        <img
                          src={thumbnailFor(video.externalId)}
                          onError={handleThumbnailError}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.025]"
                        />
                      </a>
                      <div className="absolute left-[6px] top-[6px] rounded-[6px] bg-black/65 px-[6px] py-[3px] text-[11px] font-[700] text-white">
                        {PLATFORM_EMOJI[video.platform] || '▶'}
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleVault(video)}
                        aria-label={video.inVault ? `Remove ${video.title} from vault` : `Save ${video.title} to vault`}
                        title={video.inVault ? 'In vault — remove' : 'Save to vault'}
                        className={clsx(
                          'absolute right-[6px] top-[6px] flex h-[26px] w-[26px] items-center justify-center rounded-[7px] text-[16px] backdrop-blur',
                          video.inVault ? 'bg-btnPrimary text-white' : 'bg-black/55 text-white/80 hover:text-white'
                        )}
                      >
                        {video.inVault ? '★' : '☆'}
                      </button>
                    </div>

                    <div className="mt-[8px] flex min-w-0 flex-1 flex-col">
                      <a href={video.url} target="_blank" rel="noreferrer" className="line-clamp-2 text-[12px] font-[600] leading-[1.35] hover:underline">
                        {video.title}
                      </a>
                      <div className="mt-[4px] truncate text-[10px] text-textItemBlur">@{video.creatorName} · {ageLabel(video.ageDays)}</div>
                      <div className="mt-[8px] flex flex-wrap gap-[4px] text-[10px] font-[600]">
                        <span className={clsx('rounded-[5px] px-[5px] py-[3px]', video.isOutlier ? 'bg-emerald-400/15 text-emerald-300' : 'bg-amber-400/15 text-amber-300')}>
                          {formatMultiple(video.outlierMultiple)} outlier
                        </span>
                        <span className="rounded-[5px] bg-newTableHeader px-[5px] py-[3px] text-textItemBlur">{compact(video.views)} views</span>
                        <span className="rounded-[5px] bg-newTableHeader px-[5px] py-[3px] text-textItemBlur">{formatEngagement(video.engagementRate)} engagement</span>
                      </div>
                      {video.formatName && (
                        <div className="mt-[5px] truncate text-[10px] text-btnPrimary" title={video.formatName}>{video.formatName}</div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

const FilterLabel: FC<{ label: string }> = ({ label }) => (
  <div className="mt-[3px] text-[10px] font-[600] uppercase tracking-[0.12em] text-textItemBlur">{label}</div>
);

const NumberRange: FC<{
  minValue: number | null;
  maxValue: number | null;
  minPlaceholder: string;
  maxPlaceholder: string;
  step: string;
  onMin: (value: string) => void;
  onMax: (value: string) => void;
}> = ({ minValue, maxValue, minPlaceholder, maxPlaceholder, step, onMin, onMax }) => (
  <div className="grid grid-cols-2 gap-[5px]">
    <input
      type="number"
      inputMode="decimal"
      step={step}
      min="0"
      value={minValue ?? ''}
      onChange={(event) => onMin(event.target.value)}
      placeholder={minPlaceholder}
      aria-label={minPlaceholder}
      className="w-full min-w-0 rounded-[7px] border border-blockSeparator bg-input px-[8px] py-[6px] text-[11px] text-inputText placeholder-inputText outline-none focus:border-btnPrimary"
    />
    <input
      type="number"
      inputMode="decimal"
      step={step}
      min="0"
      value={maxValue ?? ''}
      onChange={(event) => onMax(event.target.value)}
      placeholder={maxPlaceholder}
      aria-label={maxPlaceholder}
      className="w-full min-w-0 rounded-[7px] border border-blockSeparator bg-input px-[8px] py-[6px] text-[11px] text-inputText placeholder-inputText outline-none focus:border-btnPrimary"
    />
  </div>
);
