// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';
import { ResearchShell } from './research.nav';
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
  analyzed: null,
  sort: 'outlier',
  limit: 2000,
};

const PAGE_SIZE = 16;

const SORTS: { value: VideoLibrarySort; label: string }[] = [
  { value: 'outlier', label: 'Outlier score' },
  { value: 'views', label: 'Views' },
  { value: 'engagement', label: 'Engagement' },
  { value: 'newest', label: 'Newest posted' },
  { value: 'oldest', label: 'Oldest posted' },
];

const CHANNEL_COLORS = ['#7c3aed', '#0e7490', '#be185d', '#15803d', '#b45309', '#4338ca'];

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
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}K×`;
  return `${value.toFixed(value < 10 ? 2 : 1).replace(/\.?0+$/, '')}×`;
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
  if (image.dataset.fallback) return;
  image.dataset.fallback = '1';
  if (image.src.includes('/hq720.jpg')) {
    image.src = image.src.replace('/hq720.jpg', '/hqdefault.jpg');
  } else {
    image.style.visibility = 'hidden';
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
  if (filters.analyzed !== null) params.set('analyzed', String(filters.analyzed));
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

export const VideoLibrary: FC<{ libraryOnly?: boolean; instagramOnly?: boolean }> = ({
  libraryOnly = false,
  instagramOnly = false,
}) => {
  const fetch = useFetch();
  const toaster = useToaster();
  const defaultPlatform = instagramOnly ? 'instagram' : '';
  const [filters, setFilters] = useState<VideoLibraryFilters>(() => ({
    ...EMPTY_FILTERS,
    vault: libraryOnly,
    platform: defaultPlatform,
  }));
  const [debounced, setDebounced] = useState<VideoLibraryFilters>(() => ({
    ...EMPTY_FILTERS,
    vault: libraryOnly,
    platform: defaultPlatform,
  }));
  const [syncingInstagram, setSyncingInstagram] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importHandle, setImportHandle] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [savingFilter, setSavingFilter] = useState(false);
  const [savedFilterError, setSavedFilterError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [region, setRegion] = useState<'south_africa' | 'africa' | 'worldwide'>(
    'worldwide'
  );

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(filters), 250);
    return () => clearTimeout(timer);
  }, [filters]);

  const query = useMemo(() => buildQuery(debounced), [debounced]);
  const regionQuery =
    instagramOnly && !libraryOnly ? `&region=${region}` : '';
  const videosKey = `${instagramOnly ? '/research/instagram/videos' : '/research/videos'}?${query}${regionQuery}`;
  const loadVideos = useCallback(async () => {
    const response = await fetch(videosKey);
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.message || 'Could not load videos');
    return data as VideoLibraryResponse;
  }, [fetch, videosKey]);
  const { data, error, isLoading, mutate } = useSWR<VideoLibraryResponse>(
    videosKey,
    loadVideos,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      refreshWhenHidden: false,
    }
  );

  const syncInstagram = useCallback(async () => {
    if (!instagramOnly || syncingInstagram) return;
    setSyncingInstagram(true);
    setSavedFilterError(null);
    try {
      const response = await fetch('/research/instagram/sync', { method: 'POST' });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || 'Could not refresh from Instagram');
      if (result?.connected === false) {
        throw new Error('Connect an Instagram account first, then refresh.');
      }
      await mutate();
      toaster.show(
        result?.synced
          ? `Synced ${result.synced} Instagram Reel${result.synced === 1 ? '' : 's'}${
              result.accounts
                ? ` from ${result.accounts} creator${result.accounts === 1 ? '' : 's'}`
                : ''
            }`
          : result?.noTracked
          ? 'No Instagram creators are tracked yet.'
          : 'No Instagram Reels were returned'
      );
    } catch (err) {
      toaster.show(err instanceof Error ? err.message : 'Could not refresh from Instagram', 'warning');
    } finally {
      setSyncingInstagram(false);
    }
  }, [fetch, instagramOnly, mutate, syncingInstagram, toaster]);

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
  const pageCount = Math.max(1, Math.ceil((data?.total || 0) / PAGE_SIZE));
  const pageVideos = videos.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const ideaLeaders = [...videos]
    .filter((video) => video.analyzedAt)
    .sort(
      (a, b) =>
        (b.outlierMultiple ?? -1) - (a.outlierMultiple ?? -1) ||
        b.views - a.views
    )
    .slice(0, 4);

  useEffect(() => {
    setPage(1);
  }, [query, region]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  useEffect(() => {
    if (page > 1) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [page]);
  const channels = data?.facets.channels || [];
  const platforms = data?.facets.platforms || [];

  const patchFilter = useCallback(
    <K extends keyof VideoLibraryFilters>(key: K, value: VideoLibraryFilters[K]) => {
      setFilters((current) => ({ ...current, [key]: value }));
    },
    []
  );

  const resetFilters = useCallback(() => {
    const next = { ...EMPTY_FILTERS, vault: libraryOnly, platform: defaultPlatform };
    setFilters(next);
    setDebounced(next);
  }, [defaultPlatform, libraryOnly]);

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
      if (!response.ok) throw new Error('Could not update your Library');
      await mutate();
      toaster.show(video.inVault ? 'Removed from Library' : 'Saved to Library');
    } catch (err) {
      toaster.show(err instanceof Error ? err.message : 'Could not update your Library', 'warning');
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
        body: JSON.stringify({
          url,
          ...(instagramOnly ? { creatorHandle: importHandle.trim() } : {}),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(typeof result?.message === 'string' ? result.message : 'Could not add that video');
      }
      setImportUrl('');
      setImportHandle('');
      setShowImport(false);
      if (instagramOnly) {
        setRegion('worldwide');
        setPage(1);
      }
      await mutate();
      toaster.show(instagramOnly ? 'Instagram Reel added to Discover' : 'Video added to your library');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Could not add that video');
    } finally {
      setImporting(false);
    }
  }, [fetch, importHandle, importUrl, importing, instagramOnly, mutate, toaster]);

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
    const next = {
      ...EMPTY_FILTERS,
      ...preset.filters,
      ...(libraryOnly ? { vault: true } : {}),
      ...(instagramOnly ? { platform: 'instagram' } : {}),
    };
    setFilters(next);
    setDebounced(next);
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
    <ResearchShell>
      <div className="mx-auto flex w-full max-w-[1650px] flex-col gap-[14px] p-[18px] mobile:p-[10px]">
        <section className="flex flex-wrap items-start justify-between gap-[14px]">
          <div>
            <h2 className="text-[32px] font-[650] leading-[1.1] mobile:text-[26px]">
              {libraryOnly ? 'Library' : instagramOnly ? 'Discover' : 'Videos'}
            </h2>
            <p className="mt-[5px] max-w-[720px] text-[13px] leading-[1.5] text-textItemBlur">
              {libraryOnly
                ? 'The viral reels you saved to study, copy and reuse.'
                : instagramOnly
                ? "Real Instagram Reels from tracked creators, ranked against each creator's own median."
                : 'Browse the outliers you’ve uncovered, then save the winners to your Library.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-[10px]">
            {instagramOnly ? (
              <>
                <button
                  type="button"
                  onClick={syncInstagram}
                  disabled={syncingInstagram}
                  className="rounded-[7px] bg-btnPrimary px-[10px] py-[7px] text-[12px] font-[600] text-white disabled:opacity-50"
                >
                  {syncingInstagram ? 'Refreshing…' : '↻ Refresh from Instagram · 5 credits'}
                </button>
              </>
            ) : (
              <a
                href="/research"
                className="rounded-[7px] bg-btnPrimary px-[10px] py-[7px] text-[12px] font-[600] text-white"
              >
                ✦ Scan a niche
              </a>
            )}
            {!libraryOnly && (
              <button
                type="button"
                onClick={() => setShowImport((value) => !value)}
                className="flex items-center gap-[5px] rounded-[7px] px-[8px] py-[6px] text-[12px] font-[500] text-newTextColor hover:bg-newTableHeader"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M10.5 13.5a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.5 1.5M13.5 10.5a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.5-1.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                {showImport ? 'Close URL entry' : 'Add video URL'}
              </button>
            )}
            <label className="flex items-center gap-[5px] text-[12px] text-textItemBlur">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M8 5v14m0 0-3-3m3 3 3-3M16 19V5m0 0-3 3m3-3 3 3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Sort by</span>
              <select
                value={filters.sort}
                onChange={(event) => patchFilter('sort', event.target.value as VideoLibrarySort)}
                aria-label="Sort videos"
                className="rounded-[7px] border border-blockSeparator bg-newBgLineColor px-[7px] py-[6px] text-[11px] text-inputText outline-none focus:border-btnPrimary"
              >
                {SORTS.map((sort) => <option key={sort.value} value={sort.value}>{sort.label}</option>)}
              </select>
            </label>
            <button
              type="button"
              onClick={() => downloadCsv(videos)}
              disabled={!videos.length}
              className="rounded-[7px] px-[8px] py-[6px] text-[12px] font-[500] text-newTextColor hover:bg-newTableHeader disabled:opacity-40"
            >
              ↓ Export
            </button>
          </div>
        </section>

        {!libraryOnly && showImport && (
          <section className="flex flex-col gap-[8px] rounded-[12px] border border-blockSeparator bg-newBgLineColor p-[12px]">
            <div className="text-[12px] font-[600]">
              {instagramOnly ? 'Add an Instagram Reel by URL' : 'Add a YouTube video by URL'}
            </div>
            <div className="flex gap-[7px]">
              <input
                value={importUrl}
                onChange={(event) => setImportUrl(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') addVideo();
                }}
                placeholder={
                  instagramOnly
                    ? 'https://www.instagram.com/reel/…'
                    : 'https://www.youtube.com/shorts/… or https://youtu.be/…'
                }
                className="min-w-0 flex-1 rounded-[8px] border border-blockSeparator bg-input px-[10px] py-[8px] text-[13px] text-newTextColor placeholder-inputText outline-none focus:border-btnPrimary"
              />
              {instagramOnly && (
                <input
                  value={importHandle}
                  onChange={(event) => setImportHandle(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') addVideo();
                  }}
                  placeholder="@creatorhandle (optional)"
                  aria-label="Instagram creator handle"
                  className="w-[190px] rounded-[8px] border border-blockSeparator bg-input px-[10px] py-[8px] text-[13px] text-newTextColor placeholder-inputText outline-none focus:border-btnPrimary"
                />
              )}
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
              {instagramOnly
                ? "Paste a public Reel link. If Instagram blocks the link, add the creator's @handle so we can look it up via Business Discovery. The creator is added to Worldwide if needed."
                : 'Official YouTube stats are used when YouTube is connected; otherwise public page stats are used.'}
            </div>
          </section>
        )}

        {!libraryOnly ? (
          <div className="flex flex-wrap items-center justify-between gap-[8px]">
            <div className="inline-flex items-center rounded-[9px] border border-blockSeparator bg-newBgLineColor p-[3px]">
              <button
                type="button"
                onClick={() => patchFilter('vault', false)}
                className={clsx(
                  'rounded-[6px] px-[14px] py-[6px] text-[12px] font-[600] transition-colors',
                  !filters.vault ? 'bg-newTableHeader text-newTextColor' : 'text-textItemBlur hover:text-newTextColor'
                )}
              >
                Feed
              </button>
              <button
                type="button"
                onClick={() => patchFilter('vault', true)}
                className={clsx(
                  'rounded-[6px] px-[14px] py-[6px] text-[12px] font-[600] transition-colors',
                  filters.vault ? 'bg-newTableHeader text-newTextColor' : 'text-textItemBlur hover:text-newTextColor'
                )}
              >
                Library
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-[6px]">
            <a
              href="/videos"
              className="rounded-[7px] px-[8px] py-[6px] text-[12px] font-[500] text-textItemBlur hover:bg-newTableHeader hover:text-newTextColor"
            >
              ← All viral reels
            </a>
            <a
              href="/hooks"
              className="rounded-[7px] px-[8px] py-[6px] text-[12px] font-[500] text-btnPrimary hover:bg-newTableHeader"
            >
              Hooks & templates →
            </a>
          </div>
        )}

        <div className="grid items-start gap-[18px] lg:grid-cols-[252px_minmax(0,1fr)]">
          <aside className="flex flex-col gap-[11px] rounded-[12px] border border-blockSeparator bg-newBgLineColor p-[14px] lg:sticky lg:top-[8px]">
            <div className="flex items-center justify-between">
              <div className="text-[12px] font-[600]">Filters</div>
              <button
                type="button"
                onClick={() => {
                  resetFilters();
                }}
                className="text-[11px] text-textItemBlur hover:text-newTextColor"
              >
                Clear
              </button>
            </div>

            {instagramOnly && !libraryOnly && (
              <div className="border-b border-blockSeparator pb-[10px]">
                <label
                  htmlFor="ideas-region"
                  className="text-[11px] font-[500] text-textItemBlur"
                >
                  Select Region:
                </label>
                <select
                  id="ideas-region"
                  value={region}
                  onChange={(event) => {
                    const next = event.target.value as
                      | 'south_africa'
                      | 'africa'
                      | 'worldwide';
                    setRegion(next);
                    const nextFilters: VideoLibraryFilters = {
                      ...filters,
                      channels: [],
                    };
                    setFilters(nextFilters);
                    setDebounced(nextFilters);
                  }}
                  className="mt-[5px] w-full rounded-[7px] border border-blockSeparator bg-input px-[8px] py-[7px] text-[12px] text-inputText outline-none focus:border-btnPrimary"
                >
                  <option value="south_africa">South Africa</option>
                  <option value="africa">Africa</option>
                  <option value="worldwide">Worldwide</option>
                </select>
              </div>
            )}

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

            <div className="flex items-center justify-between">
              <FilterLabel label="Channels" />
              {!instagramOnly && (
                <a href="/channels" className="text-[10px] text-btnPrimary hover:underline">
                  Manage channels
                </a>
              )}
            </div>
            <div className="flex items-center gap-[7px] overflow-x-auto pb-[3px] pe-[3px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {channels.map((channel, index) => {
                const checked = filters.channels.includes(channel.id);
                const initials =
                  channel.name
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((part) => part[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase() || 'C';
                return (
                  <button
                    key={channel.id}
                    type="button"
                    onClick={() => toggleChannel(channel.id)}
                    aria-pressed={checked}
                    aria-label={`Filter by ${channel.name}, ${channel.count} videos`}
                    className={clsx(
                      'relative flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border text-[10px] font-[700] text-white transition',
                      checked
                        ? 'border-white/80 ring-2 ring-btnPrimary ring-offset-2 ring-offset-newBgLineColor'
                        : 'border-white/10 hover:border-white/40'
                    )}
                    title={channel.name}
                    style={{
                      background: `linear-gradient(145deg, ${CHANNEL_COLORS[index % CHANNEL_COLORS.length]}cc, #18181b)`,
                    }}
                  >
                    {initials}
                    <span className="absolute -bottom-[3px] -right-[3px] rounded-full border border-newBgLineColor bg-[#18181b] px-[4px] text-[8px] leading-[14px] text-textItemBlur">
                      {channel.count}
                    </span>
                  </button>
                );
              })}
              {!channels.length && <span className="text-[11px] text-textItemBlur">No channels yet</span>}
            </div>

            <FilterLabel label="Analysis" />
            <div className="grid grid-cols-2 gap-[5px]">
              {[
                { value: true, label: 'Analyzed' },
                { value: false, label: 'Unanalyzed' },
              ].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() =>
                    patchFilter(
                      'analyzed',
                      filters.analyzed === option.value ? null : option.value
                    )
                  }
                  aria-pressed={filters.analyzed === option.value}
                  className={clsx(
                    'rounded-[7px] border px-[6px] py-[6px] text-[11px] font-[600] transition',
                    filters.analyzed === option.value
                      ? 'border-btnPrimary bg-btnPrimary/15 text-newTextColor'
                      : 'border-blockSeparator text-textItemBlur hover:text-newTextColor'
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <FilterLabel label="Outlier score" />
            <NumberRange
              minValue={filters.minOutlier}
              maxValue={filters.maxOutlier}
              minPlaceholder="1"
              maxPlaceholder="100×"
              step="0.1"
              onMin={(value) => numberFilter('minOutlier', value)}
              onMax={(value) => numberFilter('maxOutlier', value)}
            />

            <FilterLabel label="Views" />
            <NumberRange
              minValue={filters.minViews}
              maxValue={filters.maxViews}
              minPlaceholder="0"
              maxPlaceholder="10,000,000"
              step="100"
              onMin={(value) => numberFilter('minViews', value)}
              onMax={(value) => numberFilter('maxViews', value)}
            />

            <FilterLabel label="Engagement %" />
            <NumberRange
              minValue={filters.minEngagement}
              maxValue={filters.maxEngagement}
              minPlaceholder="2"
              maxPlaceholder="100%"
              step="0.1"
              onMin={(value) => numberFilter('minEngagement', value)}
              onMax={(value) => numberFilter('maxEngagement', value)}
            />

            <FilterLabel label="Posted in last" />
            <div className="flex items-center gap-[6px]">
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="60"
                step="1"
                value={filters.months ?? ''}
                onChange={(event) =>
                  patchFilter('months', event.target.value ? Number(event.target.value) : null)
                }
                aria-label="Posted in the last months"
                placeholder="9"
                className="w-full min-w-0 rounded-[7px] border border-blockSeparator bg-input px-[8px] py-[6px] text-[11px] text-inputText placeholder-inputText outline-none focus:border-btnPrimary"
              />
              <span className="shrink-0 text-[11px] text-textItemBlur">Months</span>
            </div>

            {!instagramOnly && (
              <>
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
              </>
            )}

            <FilterLabel label="Keywords" />
            <input
              value={filters.q}
              onChange={(event) => patchFilter('q', event.target.value)}
              placeholder="Search captions and titles"
              className="rounded-[7px] border border-blockSeparator bg-input px-[8px] py-[7px] text-[12px] text-inputText placeholder-inputText outline-none focus:border-btnPrimary"
            />

            <div className="flex flex-col gap-[5px] border-t border-blockSeparator pt-[10px]">
              <button
                type="button"
                onClick={saveFilter}
                disabled={savingFilter}
                className="rounded-[7px] border border-blockSeparator px-[9px] py-[8px] text-[12px] font-[600] text-newTextColor hover:bg-newTableHeader disabled:opacity-50"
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
                {data
                  ? data.total
                    ? `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(
                        page * PAGE_SIZE,
                        data.total
                      )} of ${data.total} videos`
                    : '0 videos in this view'
                  : 'Loading videos…'}
              </div>
            </div>

            {instagramOnly &&
              !libraryOnly &&
              filters.analyzed === null &&
              ideaLeaders.length >= 3 && (
                <div className="rounded-[12px] border border-blockSeparator bg-newBgLineColor p-[12px]">
                  <div className="flex flex-wrap items-end justify-between gap-[8px]">
                    <div>
                      <div className="text-[11px] font-[600] uppercase tracking-[0.14em] text-btnPrimary">
                        Ideas leaderboard
                      </div>
                      <p className="mt-[2px] text-[11px] text-textItemBlur">
                        Top analyzed Reels in this view by outlier score.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => patchFilter('analyzed', true)}
                      className="text-[11px] font-[600] text-btnPrimary hover:underline"
                    >
                      Show all analyzed →
                    </button>
                  </div>
                  <div className="mt-[9px] grid gap-[7px] sm:grid-cols-2 xl:grid-cols-4">
                    {ideaLeaders.map((video) => (
                      <a
                        key={video.id}
                        href={`/videos/${video.id}`}
                        className="flex min-w-0 items-center gap-[8px] rounded-[9px] border border-blockSeparator p-[7px] transition hover:border-btnPrimary"
                      >
                        <img
                          src={video.thumbnail}
                          alt=""
                          className="h-[58px] w-[46px] shrink-0 rounded-[6px] object-cover"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-[12px] font-[600]">
                            {video.title}
                          </span>
                          <span className="mt-[2px] block truncate text-[10px] text-textItemBlur">
                            @{video.creatorName}
                          </span>
                          <span className="mt-[2px] block text-[10px] font-[600] text-emerald-500">
                            {formatMultiple(video.outlierMultiple)} · {compact(video.views)} views
                          </span>
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

            {error && (
              <div className="rounded-[10px] border border-red-500/30 bg-red-950/30 p-[12px] text-[13px] text-red-200">
                {error instanceof Error ? error.message : 'Could not load videos.'}
              </div>
            )}
            {isLoading && !data && <div className="p-[20px] text-[13px] text-textItemBlur">Loading videos…</div>}

            {!isLoading && data && videos.length === 0 && (
              <div className="rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[22px] text-[13px] text-textItemBlur">
                <div className="text-[17px] font-[600] text-newTextColor">
                  {libraryOnly
                    ? instagramOnly ? 'No saved Instagram Reels yet.' : 'No saved reels in this view yet.'
                    : instagramOnly ? 'No Instagram Reels yet.' : 'No videos in this view yet.'}
                </div>
                {libraryOnly
                  ? instagramOnly
                    ? ' Save an Instagram Reel from Discover to keep it here.'
                    : ' Save a winning reel from Videos to keep it here, or clear your filters.'
                  : instagramOnly
                  ? data.total === 0
                    ? ' No Instagram Reels are available for this region yet. Refresh from Instagram to check again.'
                    : ' No Reels match these filters. Clear a filter to see them again.'
                  : data.total === 0 && !filters.vault
                  ? ' Run your first research scan and its analysed Shorts will land here automatically.'
                  : ' Try clearing a filter or switch to Feed.'}
                <div className="mt-[10px] flex gap-[7px]">
                  {instagramOnly && !libraryOnly ? (
                    <>
                      <button
                        type="button"
                        onClick={syncInstagram}
                        disabled={syncingInstagram}
                        className="rounded-[8px] bg-btnPrimary px-[11px] py-[7px] text-[12px] font-[600] text-white disabled:opacity-50"
                      >
                        {syncingInstagram ? 'Refreshing…' : 'Refresh from Instagram · 5 credits'}
                      </button>
                    </>
                  ) : (
                    <a href={libraryOnly ? '/videos' : '/research'} className="rounded-[8px] bg-btnPrimary px-[11px] py-[7px] text-[12px] font-[600] text-white">
                      {libraryOnly ? 'Browse reels' : 'Open Outlier Lab'}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-[8px] border border-blockSeparator px-[11px] py-[7px] text-[12px]"
                  >
                    Clear filters
                  </button>
                </div>
              </div>
            )}

            {videos.length > 0 && (
              <div className="grid grid-cols-4 gap-x-[12px] gap-y-[20px]">
                {pageVideos.map((video) => (
                  <article key={video.id} className="group min-w-0">
                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[12px] bg-black">
                      <a
                        href={video.url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Play ${video.title}`}
                        className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-btnPrimary"
                      >
                        <img
                          src={video.thumbnail || thumbnailFor(video.externalId)}
                          onError={handleThumbnailError}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                        />
                        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100" />
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
                          <span className="rounded-full bg-[#2458ff] px-[16px] py-[8px] text-[12px] font-[700] text-white shadow-[0_12px_30px_rgba(0,0,0,0.45)]">
                            ▶ Play video
                          </span>
                        </span>
                      </a>
                      <button
                        type="button"
                        onClick={() => toggleVault(video)}
                        aria-label={video.inVault ? `Remove ${video.title} from Library` : `Save ${video.title} to Library`}
                        title={video.inVault ? 'In Library — remove' : 'Save to Library'}
                        className={clsx(
                          'absolute left-[8px] top-[8px] flex h-[27px] w-[27px] items-center justify-center rounded-full text-[15px] backdrop-blur',
                          video.inVault ? 'bg-btnPrimary text-white' : 'bg-black/55 text-white/80 hover:text-white'
                        )}
                      >
                        {video.inVault ? '★' : '☆'}
                      </button>
                      {video.platform === 'instagram' ? (
                        <img
                          src="/icons/platforms/instagram.png"
                          alt="Instagram"
                          aria-hidden="true"
                          width={25}
                          height={25}
                          className="pointer-events-none absolute right-[8px] top-[8px] h-[25px] w-[25px] object-contain"
                        />
                      ) : (
                        <span className="pointer-events-none absolute right-[8px] top-[8px] flex h-[25px] w-[25px] items-center justify-center rounded-full bg-black/55 text-[10px] font-[700] text-white backdrop-blur">
                          {PLATFORM_EMOJI[video.platform] || '▶'}
                        </span>
                      )}
                    </div>

                    <div className="px-[2px] pt-[8px]">
                      <a
                        href={video.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate text-[13px] font-[500] leading-[1.3] hover:underline"
                      >
                        {video.title}
                      </a>
                      <div className="mt-[5px] flex items-center justify-between gap-[6px] text-[11px] text-textItemBlur">
                        <span className="min-w-0 truncate">@{video.creatorName}</span>
                        <span className="shrink-0">{ageLabel(video.ageDays)}</span>
                      </div>
                      <div
                        className="mt-[8px] flex items-center justify-center gap-[12px] text-[11px] font-[650] tabular-nums"
                        aria-label={`${formatMultiple(video.outlierMultiple)} channel median, ${compact(video.views)} views, ${formatEngagement(video.engagementRate)} engagement`}
                      >
                        <span className="text-emerald-500" title="Views divided by this channel's median">▲ {formatMultiple(video.outlierMultiple)}</span>
                        <span className="text-sky-500" title="Views">▶ {compact(video.views)}</span>
                        <span className="text-rose-500" title="Engagement">♥ {formatEngagement(video.engagementRate)}</span>
                      </div>
                      <div className="mt-[6px] flex items-center justify-between gap-[6px]">
                        <a
                          href={`/videos/${video.id}`}
                          className="text-[11px] font-[600] text-btnPrimary hover:underline"
                        >
                          {video.analyzedAt ? 'View analysis →' : 'Analyze this Reel →'}
                        </a>
                        {video.analyzedAt && (
                          <span className="rounded-full bg-emerald-500/15 px-[6px] py-[2px] text-[9px] font-[600] text-emerald-500">
                            Analyzed
                          </span>
                        )}
                      </div>
                      {video.formatName && (
                        <div className="mt-[5px] truncate text-[10px] text-btnPrimary" title={video.formatName}>{video.formatName}</div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {data && pageCount > 1 && (
              <div className="mt-[4px] flex items-center justify-between gap-[10px] border-t border-blockSeparator pt-[12px] text-[12px] text-textItemBlur">
                <span>
                  Page {page} of {pageCount}
                </span>
                <div className="flex items-center gap-[6px]">
                  <button
                    type="button"
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    disabled={page <= 1}
                    className="rounded-[7px] border border-blockSeparator px-[10px] py-[6px] text-newTextColor disabled:opacity-40"
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPage((value) => Math.min(pageCount, value + 1))
                    }
                    disabled={page >= pageCount}
                    className="rounded-[7px] border border-blockSeparator px-[10px] py-[6px] text-newTextColor disabled:opacity-40"
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </ResearchShell>
  );
};

const FilterLabel: FC<{ label: string }> = ({ label }) => (
  <div className="mt-[3px] text-[11px] font-[500] text-textItemBlur">{label}</div>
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
