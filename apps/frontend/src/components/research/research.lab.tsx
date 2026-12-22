// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, {
  FC,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import useSWR from 'swr';
import { ResearchShell } from './research.nav';
import { useSearchParams } from 'next/navigation';
import clsx from 'clsx';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useToaster } from '@postitza/react/toaster/toaster';
import type {
  ResearchOutlier,
  ResearchReport,
  ResearchScript,
} from '@postitza/nestjs-libraries/research/research.types';

type Tone = 'punchy' | 'warm' | 'expert';

type SavedScript = {
  id: string;
  outlierId: string;
  title: string;
  script: ResearchScript;
  createdAt: string;
};

type ResearchRun = {
  id: string;
  mode: string;
  input: string;
  websiteUrl: string | null;
  siteTitle: string | null;
  niche: string;
  createdAt: string;
  report: ResearchReport;
  scripts: SavedScript[];
};

const QUICK_IDEAS = [
  'https://www.getpostit.co.za',
  'GLP-1 nutrition coaching',
  'Specialty coffee roastery in Cape Town',
  'Local dog trainer',
];

const TONES: { value: Tone; label: string }[] = [
  { value: 'punchy', label: 'Punchy' },
  { value: 'warm', label: 'Warm' },
  { value: 'expert', label: 'Expert' },
];

function compactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${Math.round(value / 1_000)}K`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

function multipleLabel(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

function thumbnailFor(videoId: string): string {
  // hq720 is normally a real video frame. frame0 can be a 1 KB black pixel on
  // older Shorts, so it is not reliable as the sole card thumbnail.
  return `https://i.ytimg.com/vi/${videoId}/hq720.jpg`;
}

function handleThumbnailError(event: React.SyntheticEvent<HTMLImageElement>) {
  const image = event.currentTarget;
  if (!image.dataset.fallback) {
    image.dataset.fallback = '1';
    image.src = image.src.replace('/hq720.jpg', '/hqdefault.jpg');
  }
}

function niceDate(value: string): string {
  try {
    return new Intl.DateTimeFormat('en-ZA', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function errorMessage(data: any): string {
  if (typeof data?.message === 'string') return data.message;
  if (Array.isArray(data?.message)) return data.message.join(', ');
  if (typeof data?.error === 'string') return data.error;
  return 'Something went wrong. Please try again.';
}

function scriptToText(script: ResearchScript): string {
  const beats = script.beats
    .map(
      (beat) =>
        `${beat.label}${beat.seconds ? ` (${beat.seconds})` : ''}\n${beat.voiceover}${
          beat.onScreenText ? `\n[On screen: ${beat.onScreenText}]` : ''
        }`
    )
    .join('\n\n');
  return [
    script.title,
    `Format: ${script.formatName} · ~${script.targetDurationSeconds}s`,
    '',
    `HOOK\n${script.hook}`,
    '',
    `SCRIPT\n${beats}`,
    '',
    `CTA\n${script.cta}`,
    '',
    `CAPTION\n${script.caption}`,
    script.hashtags.length ? script.hashtags.join(' ') : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export const ResearchLab: FC = () => {
  const fetch = useFetch();
  const toaster = useToaster();
  const [input, setInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tone, setTone] = useState<Tone>('punchy');
  const [focusScript, setFocusScript] = useState<SavedScript | null>(null);
  const [scriptOutlierId, setScriptOutlierId] = useState<string | null>(null);
  const [scriptLoading, setScriptLoading] = useState<string | null>(null);
  const [showAllOutliers, setShowAllOutliers] = useState(false);
  const searchParams = useSearchParams();
  const linkedRunId = searchParams.get('run');

  useEffect(() => {
    if (linkedRunId) setActiveId(linkedRunId);
  }, [linkedRunId]);

  const loadRuns = useCallback(async () => {
    const response = await fetch('/research');
    if (!response.ok) throw new Error('Could not load research history');
    return response.json();
  }, [fetch]);

  const {
    data: runs = [],
    isLoading,
    mutate,
  } = useSWR<ResearchRun[]>('/research', loadRuns, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    refreshWhenHidden: false,
  });

  const active = useMemo(
    () => runs.find((run) => run.id === activeId) || runs[0] || null,
    [runs, activeId]
  );

  useEffect(() => {
    setFocusScript(null);
    setScriptOutlierId(null);
    setShowAllOutliers(false);
  }, [active?.id]);

  const evidenceById = useMemo(() => {
    const map = new Map<string, ResearchOutlier>();
    for (const outlier of active?.report.outliers || []) map.set(outlier.id, outlier);
    return map;
  }, [active]);

  const copyText = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        toaster.show(`${label} copied`);
      } catch {
        toaster.show('Could not copy. Select the text and copy it manually.', 'warning');
      }
    },
    [toaster]
  );

  const submitResearch = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      const clean = input.trim();
      if (clean.length < 2 || submitting) return;
      setSubmitting(true);
      setError(null);
      try {
        const response = await fetch('/research', {
          method: 'POST',
          body: JSON.stringify({ input: clean }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(errorMessage(data));
        setActiveId(data.id);
        setInput('');
        setFocusScript(null);
        await mutate();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Research failed. Try again.');
      } finally {
        setSubmitting(false);
      }
    },
    [fetch, input, mutate, submitting]
  );

  const writeScript = useCallback(
    async (outlierId: string, forceNew = false) => {
      if (!active || scriptLoading) return;
      const saved = active.scripts?.find((script) => script.outlierId === outlierId);
      if (saved && !forceNew) {
        setFocusScript(saved);
        setScriptOutlierId(outlierId);
        setTimeout(
          () =>
            document
              .getElementById('script-studio')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
          80
        );
        return;
      }
      setScriptLoading(outlierId);
      try {
        const response = await fetch(`/research/${active.id}/script`, {
          method: 'POST',
          body: JSON.stringify({ outlierId, tone }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(errorMessage(data));
        setFocusScript(data);
        setScriptOutlierId(outlierId);
        await mutate();
        setTimeout(
          () =>
            document
              .getElementById('script-studio')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
          80
        );
      } catch (err) {
        toaster.show(
          err instanceof Error ? err.message : 'Could not write the script. Try again.',
          'warning'
        );
      } finally {
        setScriptLoading(null);
      }
    },
    [active, fetch, mutate, scriptLoading, tone, toaster]
  );

  const outliers = active?.report.outliers || [];
  const visibleOutliers = showAllOutliers ? outliers : outliers.slice(0, 6);
  const evidenceFor = (ids: string[]) =>
    ids.map((id) => evidenceById.get(id)).filter(Boolean) as ResearchOutlier[];

  return (
    <ResearchShell>
      <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-[18px] p-[20px] mobile:p-[12px]">
        <section
          className="relative overflow-hidden rounded-[20px] border border-white/10 p-[28px] text-white mobile:p-[18px]"
          style={{
            background:
              'radial-gradient(circle at 92% 8%, rgba(143,93,255,.42), transparent 34%), linear-gradient(125deg, #2c1660 0%, #1b102c 66%, #151019 100%)',
          }}
        >
          <div className="flex flex-wrap items-center gap-[8px] text-[11px] uppercase tracking-[0.16em] text-[#cfc1ef]">
            <span className="rounded-full border border-white/15 bg-white/10 px-[9px] py-[4px]">New · Outlier Lab</span>
            <span>Live YouTube Shorts evidence</span>
          </div>
          <div className="mt-[18px] max-w-[940px]">
            <h2 className="text-[38px] font-[700] leading-[1.06] mobile:text-[29px]">
              Find the format. Copy the structure.<br className="mobile:hidden" /> Make your next Short land.
            </h2>
            <p className="mt-[12px] max-w-[760px] text-[15px] leading-[1.55] text-[#d9cdee]">
              Enter your website or a niche. Postit scans real Shorts, scores every video
              against its own channel’s normal views, and turns the repeatable outliers
              into hooks, formats and scripts for your business.
            </p>
          </div>

          <form onSubmit={submitResearch} className="mt-[22px] flex max-w-[1120px] flex-col gap-[10px] mobile:gap-[8px]">
            <label htmlFor="research-input" className="text-[12px] font-[600] text-[#d7c8f5]">
              Your website or niche
            </label>
            <div className="flex flex-col gap-[8px] sm:flex-row">
              <input
                id="research-input"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                disabled={submitting}
                maxLength={500}
                placeholder="e.g. https://yourbusiness.co.za or GLP-1 nutrition coaching for busy professionals"
                className="min-w-0 flex-1 rounded-[10px] border border-white/15 bg-black/25 px-[14px] py-[13px] text-[15px] text-white placeholder-[#a99dbc] outline-none focus:border-[#a78bfa] disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={submitting || input.trim().length < 2}
                className="h-[48px] shrink-0 rounded-[10px] bg-white px-[21px] text-[14px] font-[700] text-[#2d1b57] transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? 'Reading the field…' : 'Find my outliers'}
              </button>
            </div>
            <div className="flex flex-wrap gap-[6px]">
              {QUICK_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  disabled={submitting}
                  onClick={() => setInput(idea)}
                  className="rounded-full border border-white/10 bg-white/[0.06] px-[10px] py-[5px] text-[11px] text-[#d8cdef] hover:bg-white/[0.13] disabled:opacity-50"
                >
                  {idea}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-[14px] gap-y-[4px] text-[11px] text-[#bbaed3]">
              <span>Costs 6 AI credits per deep scan · script generation costs 2</span>
              <span>Live YouTube Shorts · 20–40 seconds usually</span>
            </div>
          </form>

          {submitting && (
            <div className="mt-[16px] flex items-center gap-[10px] rounded-[10px] border border-white/10 bg-black/20 px-[13px] py-[11px] text-[13px] text-[#e0d5f7]">
              <span className="inline-block h-[16px] w-[16px] animate-spin rounded-full border-2 border-white/20 border-t-white" />
              Reading your niche, searching live Shorts, measuring channel baselines and writing the field report…
            </div>
          )}
          {error && (
            <div className="mt-[14px] rounded-[10px] border border-red-400/30 bg-red-950/40 px-[13px] py-[10px] text-[13px] text-red-200">
              {error}
            </div>
          )}
        </section>

        <div className="grid gap-[18px] xl:grid-cols-[270px_minmax(0,1fr)]">
          <aside className="flex flex-col gap-[10px]">
            <div className="rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[14px]">
              <div className="text-[12px] uppercase tracking-[0.14em] text-textItemBlur">
                Your field notes
              </div>
              {runs.length === 0 ? (
                <p className="mt-[8px] text-[13px] leading-[1.45] text-textItemBlur">
                  Your research runs will gather here. Start with a website or a clear
                  niche above.
                </p>
              ) : (
                <div className="mt-[8px] flex flex-col gap-[6px]">
                  {runs.map((run) => (
                    <button
                      key={run.id}
                      type="button"
                      onClick={() => setActiveId(run.id)}
                      className={clsx(
                        'w-full rounded-[8px] px-[9px] py-[8px] text-left transition',
                        active?.id === run.id
                          ? 'bg-btnPrimary text-white'
                          : 'text-newTextColor hover:bg-newTableHeader'
                      )}
                    >
                      <div className="line-clamp-2 text-[13px] font-[600]">{run.niche}</div>
                      <div className={clsx('mt-[3px] text-[10px]', active?.id === run.id ? 'text-white/70' : 'text-textItemBlur')}>
                        {run.report.evidence.outliers} outliers · {niceDate(run.createdAt)}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[14px] text-[12px] leading-[1.5] text-textItemBlur">
              <div className="font-[600] text-newTextColor">How the score works</div>
              <p className="mt-[6px]">
                An outlier beats its own channel’s median recent upload by at least
                2× (and has 1,000+ views). No vanity scores, no mystery maths.
              </p>
              <p className="mt-[8px]">
                “Proven” means observed in this sample today. It is a signal, not a guarantee.
              </p>
            </div>
          </aside>

          <main className="flex min-w-0 flex-col gap-[18px]">
            {isLoading && !active && (
              <div className="rounded-[16px] border border-blockSeparator bg-newBgLineColor p-[22px] text-[14px] text-textItemBlur">
                Loading your field notes…
              </div>
            )}

            {!active && !isLoading && (
              <div className="grid gap-[12px] sm:grid-cols-3">
                {[
                  ['01', 'Proven sub-niches', 'See which adjacent audiences are already pulling attention — and why.'],
                  ['02', 'Repeatable formats', 'Get the hook formula, structure and evidence behind patterns that travel.'],
                  ['03', 'Scripts for you', 'Turn an outlier into an original hook, shootable beats, caption and CTA.'],
                ].map(([number, title, text]) => (
                  <div key={number} className="rounded-[16px] border border-blockSeparator bg-newBgLineColor p-[18px]">
                    <div className="text-[12px] font-[700] text-btnPrimary">{number}</div>
                    <h3 className="mt-[12px] text-[17px] font-[600]">{title}</h3>
                    <p className="mt-[5px] text-[13px] leading-[1.5] text-textItemBlur">{text}</p>
                  </div>
                ))}
              </div>
            )}

            {active && (
              <>
                <section className="rounded-[16px] border border-blockSeparator bg-newBgLineColor p-[18px] mobile:p-[14px]">
                  <div className="flex flex-wrap items-start justify-between gap-[12px]">
                    <div className="min-w-0">
                      <div className="text-[11px] uppercase tracking-[0.16em] text-textItemBlur">Field report · {active.report.brief.mode === 'website' ? 'from website' : 'from niche'}</div>
                      <h2 className="mt-[5px] text-[25px] font-[700] leading-[1.18] mobile:text-[21px]">
                        {active.report.brief.brandName || active.report.brief.niche}
                      </h2>
                      <p className="mt-[3px] text-[13px] text-textItemBlur">{active.report.brief.niche}</p>
                    </div>
                    {active.report.brief.websiteUrl && (
                      <a
                        href={active.report.brief.websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="max-w-full truncate rounded-full border border-blockSeparator px-[10px] py-[5px] text-[11px] text-textItemBlur hover:text-newTextColor"
                      >
                        {active.report.brief.websiteUrl.replace(/^https?:\/\//, '')} ↗
                      </a>
                    )}
                  </div>

                  <p className="mt-[12px] max-w-[1000px] text-[15px] leading-[1.6]">{active.report.executiveSummary}</p>

                  <div className="mt-[12px] flex flex-wrap gap-[7px] text-[12px]">
                    <span className="rounded-full bg-newTableHeader px-[10px] py-[5px] text-textItemBlur">Audience: <span className="text-newTextColor">{active.report.brief.audience}</span></span>
                    <span className="rounded-full bg-newTableHeader px-[10px] py-[5px] text-textItemBlur">Offer: <span className="text-newTextColor">{active.report.brief.offer}</span></span>
                  </div>

                  <div className="mt-[16px] grid grid-cols-2 gap-[8px] sm:grid-cols-4">
                    {[
                      ['Shorts scanned', active.report.evidence.scanned],
                      ['Deep-analysed', active.report.evidence.analyzed],
                      ['Measured outliers', active.report.evidence.outliers],
                      ['Channels', active.report.evidence.channels],
                    ].map(([label, value]) => (
                      <div key={label as string} className="rounded-[10px] bg-newTableHeader px-[12px] py-[10px]">
                        <div className="text-[22px] font-[700] tabular-nums">{value as number}</div>
                        <div className="text-[11px] text-textItemBlur">{label as string}</div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-[12px] flex flex-wrap gap-x-[14px] gap-y-[4px] text-[11px] text-textItemBlur">
                    <span>Captured {niceDate(active.report.evidence.generatedAt)}</span>
                    <span>{active.report.evidence.queryCount} search queries</span>
                    <span>{active.report.evidence.methodNote}</span>
                  </div>
                </section>

                <section className="flex flex-col gap-[10px]">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.16em] text-textItemBlur">Where the attention already is</div>
                    <h2 className="mt-[2px] text-[22px] font-[700]">Proven sub-niches</h2>
                  </div>
                  <div className="grid gap-[12px] md:grid-cols-2">
                    {active.report.provenNiches.map((niche, index) => {
                      const sources = evidenceFor(niche.evidenceVideoIds);
                      return (
                        <article key={niche.id} className="flex flex-col rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[16px]">
                          <div className="flex items-start gap-[10px]">
                            <div className="text-[13px] font-[700] text-btnPrimary">0{index + 1}</div>
                            <h3 className="text-[18px] font-[650] leading-[1.25]">{niche.name}</h3>
                          </div>
                          <div className="mt-[8px] text-[12px] text-textItemBlur">For: {niche.audience}</div>
                          <p className="mt-[8px] text-[13px] leading-[1.55]">{niche.opportunity}</p>
                          {sources.length > 0 && (
                            <div className="mt-[12px] flex items-center gap-[8px]">
                              <div className="flex -space-x-2">
                                {sources.slice(0, 4).map((video) => (
                                  <img key={video.id} src={thumbnailFor(video.id)} onError={handleThumbnailError} alt="" className="h-[34px] w-[58px] rounded-[5px] border border-newBgLineColor object-cover" loading="lazy" />
                                ))}
                              </div>
                              <span className="text-[11px] text-textItemBlur">{sources.length} source Shorts</span>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>

                <section className="flex flex-col gap-[10px]">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.16em] text-textItemBlur">Repeatable, not random</div>
                    <h2 className="mt-[2px] text-[22px] font-[700]">Proven formats</h2>
                  </div>
                  <div className="grid gap-[12px] lg:grid-cols-2">
                    {active.report.provenFormats.map((format, index) => {
                      const sources = evidenceFor(format.evidenceVideoIds);
                      return (
                        <article key={format.id} className="flex flex-col rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[16px]">
                          <div className="flex items-center justify-between gap-[8px]">
                            <div className="flex items-baseline gap-[8px]">
                              <span className="text-[12px] font-[700] text-btnPrimary">0{index + 1}</span>
                              <h3 className="text-[19px] font-[650] leading-[1.25]">{format.name}</h3>
                            </div>
                            {sources.length > 0 && (
                              <span className="shrink-0 rounded-full bg-newTableHeader px-[8px] py-[3px] text-[10px] text-textItemBlur">{sources.length} proof clip{sources.length === 1 ? '' : 's'}</span>
                            )}
                          </div>
                          <p className="mt-[5px] text-[13px] leading-[1.45] text-textItemBlur">{format.oneLiner}</p>
                          <div className="mt-[12px] rounded-[10px] border border-blockSeparator bg-newTableHeader px-[11px] py-[9px]">
                            <div className="text-[10px] uppercase tracking-[0.14em] text-textItemBlur">Hook formula</div>
                            <div className="mt-[3px] text-[14px] leading-[1.45]">“{format.hookFormula}”</div>
                          </div>
                          <p className="mt-[10px] text-[12px] leading-[1.5] text-[#d2c8e5]">
                            <span className="font-[600] text-newTextColor">Why it travels: </span>
                            {format.whyItWorks}
                          </p>
                          <div className="mt-[10px] grid gap-[4px]">
                            {format.structure.map((step, stepIndex) => (
                              <div key={stepIndex} className="flex gap-[7px] text-[12px] leading-[1.45]">
                                <span className="mt-[6px] h-[4px] w-[4px] shrink-0 rounded-full bg-btnPrimary" />
                                <span>{step}</span>
                              </div>
                            ))}
                          </div>
                          {sources.length > 0 && (
                            <div className="mt-[12px] flex items-center gap-[7px]">
                              {sources.slice(0, 4).map((video) => (
                                <a key={video.id} href={video.url} target="_blank" rel="noreferrer" title={video.title} className="group flex items-center gap-[5px] rounded-[6px] border border-blockSeparator px-[6px] py-[4px] text-[10px] text-textItemBlur hover:text-newTextColor">
                                  <img src={thumbnailFor(video.id)} onError={handleThumbnailError} alt="" className="h-[24px] w-[24px] rounded-[4px] object-cover" loading="lazy" />
                                  {compactNumber(video.views)} views ↗
                                </a>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>

                <section className="flex flex-col gap-[10px]">
                  <div className="flex flex-wrap items-end justify-between gap-[10px]">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.16em] text-textItemBlur">Measured against each channel’s own median</div>
                      <h2 className="mt-[2px] text-[22px] font-[700]">Outlier Shorts</h2>
                    </div>
                    <div className="flex items-center gap-[5px]">
                      <span className="mr-[3px] text-[11px] text-textItemBlur">Script tone</span>
                      {TONES.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setTone(option.value)}
                          className={clsx(
                            'rounded-full px-[9px] py-[4px] text-[11px] transition',
                            tone === option.value ? 'bg-btnPrimary text-white' : 'bg-newTableHeader text-textItemBlur hover:text-newTextColor'
                          )}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-[10px]">
                    {visibleOutliers.map((video, index) => {
                      const isSelectedForScript = scriptOutlierId === video.id;
                      return (
                        <article
                          key={video.id}
                          className={clsx(
                            'rounded-[14px] border bg-newBgLineColor p-[14px] transition',
                            isSelectedForScript ? 'border-btnPrimary' : 'border-blockSeparator'
                          )}
                        >
                          <div className="grid gap-[14px] sm:grid-cols-[108px_minmax(0,1fr)]">
                            <a href={video.url} target="_blank" rel="noreferrer" className="relative block h-[188px] w-full max-w-[108px] overflow-hidden rounded-[10px] bg-black mobile:max-w-[96px]">
                              <img src={thumbnailFor(video.id)} onError={handleThumbnailError} alt="" className="h-full w-full object-cover" loading="lazy" />
                            </a>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-[6px]">
                                <span className={clsx(
                                  'rounded-full px-[8px] py-[3px] text-[10px] font-[700] uppercase tracking-[0.09em]',
                                  video.isOutlier ? 'bg-emerald-400/15 text-emerald-300' : 'bg-amber-400/15 text-amber-300'
                                )}>
                                  {video.isOutlier ? 'Measured outlier' : 'Signal'}
                                </span>
                                {video.outlierMultiple !== null ? (
                                  <span className="text-[12px] font-[700] text-newTextColor">{multipleLabel(video.outlierMultiple)}× channel median</span>
                                ) : (
                                  <span className="text-[12px] text-textItemBlur">Channel baseline unavailable</span>
                                )}
                                {video.channelBaselineViews !== null && video.channelBaselineViews < 100 && (
                                  <span className="rounded-full bg-amber-400/15 px-[8px] py-[3px] text-[10px] text-amber-300">weak baseline</span>
                                )}
                                <span className="text-[12px] text-textItemBlur">· {video.viewsLabel} views</span>
                              </div>
                              <h3 className="mt-[7px] text-[15px] font-[600] leading-[1.38]">
                                <a href={video.url} target="_blank" rel="noreferrer" className="hover:underline">{video.title}</a>
                              </h3>
                              <div className="mt-[4px] text-[11px] text-textItemBlur">
                                {video.channelTitle} · {video.ageLabel}
                                {video.channelBaselineViews !== null && (
                                  <> · baseline {compactNumber(video.channelBaselineViews)} from {video.channelSampleSize} recent uploads</>
                                )}
                              </div>

                              {video.whyItWorks && (
                                <p className="mt-[9px] text-[12px] leading-[1.5]">
                                  <span className="font-[600] text-btnPrimary">Why it’s winning: </span>
                                  {video.whyItWorks}
                                </p>
                              )}
                              {video.angle && (
                                <p className="mt-[5px] text-[12px] leading-[1.5]">
                                  <span className="font-[600] text-btnPrimary">Your angle: </span>
                                  {video.angle}
                                </p>
                              )}
                              {video.hook && (
                                <div className="mt-[8px] rounded-[8px] bg-newTableHeader px-[9px] py-[7px] text-[12px] leading-[1.45]">
                                  <span className="text-[10px] uppercase tracking-[0.13em] text-textItemBlur">Reusable hook · </span>
                                  “{video.hook}”
                                </div>
                              )}
                              {video.scriptBeats.length > 0 && (
                                <div className="mt-[7px] flex flex-wrap gap-x-[8px] gap-y-[4px]">
                                  {video.scriptBeats.map((beat, beatIndex) => (
                                    <span key={beatIndex} className="text-[11px] leading-[1.45] text-textItemBlur">
                                      {beatIndex + 1}. {beat}
                                    </span>
                                  ))}
                                </div>
                              )}
                              <div className="mt-[10px] flex flex-wrap gap-[6px]">
                                <a href={video.url} target="_blank" rel="noreferrer" className="rounded-[7px] border border-blockSeparator px-[9px] py-[6px] text-[11px] text-newTextColor hover:bg-newTableHeader">
                                  View Short ↗
                                </a>
                                {video.hook && (
                                  <button type="button" onClick={() => copyText(video.hook, 'Hook')} className="rounded-[7px] border border-blockSeparator px-[9px] py-[6px] text-[11px] text-newTextColor hover:bg-newTableHeader">
                                    Copy hook
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={scriptLoading !== null}
                                  onClick={() => writeScript(video.id)}
                                  className="rounded-[7px] bg-btnPrimary px-[10px] py-[6px] text-[11px] font-[600] text-white disabled:opacity-50"
                                >
                                  {scriptLoading === video.id ? 'Writing script…' : active.scripts?.some((item) => item.outlierId === video.id) ? 'Open saved script' : 'Write my script'}
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  {outliers.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setShowAllOutliers((current) => !current)}
                      className="self-start rounded-[8px] border border-blockSeparator px-[12px] py-[7px] text-[12px] text-textItemBlur hover:text-newTextColor"
                    >
                      {showAllOutliers ? 'Show top 6' : `Show all ${outliers.length} analysed signals`}
                    </button>
                  )}
                </section>

                {focusScript && (
                  <ScriptStudio
                    record={focusScript}
                    copyText={copyText}
                    onClose={() => setFocusScript(null)}
                    onRegenerate={() => writeScript(focusScript.outlierId, true)}
                    regenerating={scriptLoading === focusScript.outlierId}
                  />
                )}

                <div className="border-t border-blockSeparator pt-[12px] text-[11px] leading-[1.55] text-textItemBlur">
                  {active.report.disclaimer}
                </div>
              </>
            )}
          </main>
        </div>
      </div>
    </ResearchShell>
  );
};

const ScriptStudio: FC<{
  record: SavedScript;
  copyText: (text: string, label: string) => Promise<void>;
  onClose: () => void;
  onRegenerate: () => void;
  regenerating: boolean;
}> = ({ record, copyText, onClose, onRegenerate, regenerating }) => {
  const script = record.script;
  return (
    <section id="script-studio" className="scroll-mt-[18px] rounded-[16px] border border-btnPrimary bg-newBgLineColor p-[18px]">
      <div className="flex items-start justify-between gap-[12px]">
        <div>
          <div className="text-[11px] uppercase tracking-[0.16em] text-btnPrimary">Script studio · saved</div>
          <h2 className="mt-[4px] text-[24px] font-[700] leading-[1.2]">{script.title}</h2>
          <div className="mt-[5px] text-[12px] text-textItemBlur">
            {script.formatName} · ~{script.targetDurationSeconds}s
          </div>
        </div>
        <button type="button" onClick={onClose} className="rounded-[6px] px-[8px] py-[4px] text-[20px] leading-none text-textItemBlur hover:bg-newTableHeader hover:text-newTextColor" aria-label="Close script">
          ×
        </button>
      </div>

      <div className="mt-[14px] rounded-[12px] border border-blockSeparator bg-newTableHeader p-[14px]">
        <div className="flex items-start justify-between gap-[8px]">
          <div className="text-[10px] uppercase tracking-[0.14em] text-textItemBlur">Hook · first 3 seconds</div>
          <button type="button" onClick={() => copyText(script.hook, 'Hook')} className="shrink-0 text-[11px] text-btnPrimary hover:underline">Copy</button>
        </div>
        <p className="mt-[5px] text-[21px] font-[650] leading-[1.35]">“{script.hook}”</p>
      </div>

      <div className="mt-[15px] flex flex-col gap-[8px]">
        {script.beats.map((beat, index) => (
          <div key={index} className="grid gap-[4px] rounded-[10px] border border-blockSeparator p-[11px] sm:grid-cols-[100px_minmax(0,1fr)] sm:gap-[12px]">
            <div>
              <div className="text-[11px] font-[700] text-btnPrimary">{beat.label || `Beat ${index + 1}`}</div>
              <div className="mt-[2px] text-[10px] text-textItemBlur">{beat.seconds}</div>
            </div>
            <div>
              <p className="text-[13px] leading-[1.55]">{beat.voiceover}</p>
              {beat.onScreenText && (
                <div className="mt-[4px] text-[11px] text-textItemBlur">On screen: {beat.onScreenText}</div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-[12px] grid gap-[10px] sm:grid-cols-2">
        <div className="rounded-[10px] bg-newTableHeader p-[12px]">
          <div className="text-[10px] uppercase tracking-[0.14em] text-textItemBlur">Call to action</div>
          <p className="mt-[5px] text-[13px] leading-[1.5]">{script.cta}</p>
        </div>
        <div className="rounded-[10px] bg-newTableHeader p-[12px]">
          <div className="flex items-start justify-between gap-[8px]">
            <div className="text-[10px] uppercase tracking-[0.14em] text-textItemBlur">Caption</div>
            <button type="button" onClick={() => copyText(`${script.caption}\n\n${script.hashtags.join(' ')}`, 'Caption')} className="shrink-0 text-[11px] text-btnPrimary hover:underline">Copy</button>
          </div>
          <p className="mt-[5px] whitespace-pre-wrap text-[13px] leading-[1.5]">{script.caption}</p>
          <p className="mt-[5px] text-[12px] text-btnPrimary">{script.hashtags.join(' ')}</p>
        </div>
      </div>

      {script.productionNotes && (
        <div className="mt-[10px] text-[12px] leading-[1.55] text-textItemBlur">
          <span className="font-[600] text-newTextColor">Shoot it: </span>
          {script.productionNotes}
        </div>
      )}

      <div className="mt-[13px] flex flex-wrap gap-[7px]">
        <button type="button" onClick={() => copyText(scriptToText(script), 'Full script')} className="rounded-[8px] bg-btnPrimary px-[13px] py-[8px] text-[12px] font-[600] text-white">
          Copy full script
        </button>
        <button type="button" disabled={regenerating} onClick={onRegenerate} className="rounded-[8px] border border-blockSeparator px-[13px] py-[8px] text-[12px] text-newTextColor hover:bg-newTableHeader disabled:opacity-50">
          {regenerating ? 'Writing another version…' : 'Write another version'}
        </button>
        <button
          type="button"
          onClick={async () => {
            await copyText(scriptToText(script), 'Full script');
            window.location.href = '/launches';
          }}
          className="rounded-[8px] border border-blockSeparator px-[13px] py-[8px] text-[12px] text-newTextColor hover:bg-newTableHeader"
        >
          Copy script & open calendar →
        </button>
      </div>
    </section>
  );
};
