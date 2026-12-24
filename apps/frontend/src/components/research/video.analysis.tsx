'use client';

import React, { FC, useCallback, useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';
import { useParams } from 'next/navigation';
import clsx from 'clsx';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useToaster } from '@postitza/react/toaster/toaster';
import { ResearchShell } from './research.nav';
import type {
  ReelAnalysis,
  ResearchScript,
  ResearchVideoRecord,
} from '@postitza/nestjs-libraries/research/research.types';
import type { ResearchScriptTone } from '@postitza/nestjs-libraries/dtos/research/create.research.dto';

const TABS = [
  ['analysis', 'Idea Analysis'],
  ['hook', 'Hook'],
  ['story', 'Storytelling Format'],
  ['visuals', 'Visual Layout'],
  ['transcript', 'Transcript'],
  ['script', 'Script'],
] as const;
type AnalysisTab = (typeof TABS)[number][0];

const compact = (value: number) =>
  new Intl.NumberFormat('en', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
const multiple = (value: number | null | undefined) =>
  value === null || value === undefined ? '—' : `${value.toFixed(2)}×`;
const engagement = (value: number | null | undefined) =>
  value === null || value === undefined ? '—' : `${value.toFixed(2)}%`;

function formatDate(value: string | null | undefined) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function scriptToText(script: ResearchScript) {
  return [
    script.title,
    `Format: ${script.formatName} · ~${script.targetDurationSeconds}s`,
    '',
    `HOOK\n${script.hook}`,
    '',
    'SCRIPT',
    ...script.beats.map(
      (beat) =>
        `${beat.label}${beat.seconds ? ` (${beat.seconds})` : ''}\n${beat.voiceover}${
          beat.onScreenText ? `\n[On screen: ${beat.onScreenText}]` : ''
        }`
    ),
    '',
    `CTA\n${script.cta}`,
    '',
    `CAPTION\n${script.caption}`,
    script.hashtags.join(' '),
  ]
    .filter(Boolean)
    .join('\n');
}

function Panel({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;
  return (
    <div className="rounded-[10px] border border-blockSeparator bg-newBgLineColor p-[13px]">
      <div className="text-[10px] font-[600] uppercase tracking-[0.12em] text-textItemBlur">
        {label}
      </div>
      <div className="mt-[5px] whitespace-pre-wrap text-[13px] leading-[1.6] text-newTextColor">
        {value}
      </div>
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="list-disc space-y-[5px] pl-[20px] text-[13px] leading-[1.55] text-textItemBlur">
      {items.map((item, index) => (
        <li key={`${index}-${item}`}>{item}</li>
      ))}
    </ul>
  );
}

export const VideoAnalysis: FC = () => {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const fetch = useFetch();
  const toaster = useToaster();
  const [tab, setTab] = useState<AnalysisTab>('analysis');
  const [transcriptInput, setTranscriptInput] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [scripting, setScripting] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [scriptContext, setScriptContext] = useState('');
  const [scriptTone, setScriptTone] = useState<ResearchScriptTone>('punchy');
  const [savingVault, setSavingVault] = useState(false);

  const loadVideo = useCallback(async () => {
    const response = await fetch(`/research/videos/${id}`);
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.message || 'Could not load this Reel');
    return data as ResearchVideoRecord;
  }, [fetch, id]);

  const { data: video, error, mutate } = useSWR<ResearchVideoRecord>(
    id ? `/research/videos/${id}` : null,
    loadVideo,
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  useEffect(() => {
    if (video) setTranscriptInput(video.transcript || '');
  }, [video?.id, video?.transcript]);

  const analysis = video?.analysis as ReelAnalysis | null | undefined;
  const hasEnoughText =
    transcriptInput.trim().length > 0 ||
    (video?.description || video?.title || '').trim().length >= 40;

  const visibleTabs = useMemo(
    () =>
      TABS.filter(
        ([key]) =>
          key !== 'visuals' || (analysis?.visualLayout?.length ?? 0) > 0
      ),
    [analysis?.visualLayout?.length]
  );

  const analyze = useCallback(async () => {
    if (analyzing) return;
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const response = await fetch(`/research/videos/${id}/analyze`, {
        method: 'POST',
        body: JSON.stringify({
          ...(transcriptInput.trim()
            ? { transcript: transcriptInput.trim() }
            : {}),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          typeof result?.message === 'string'
            ? result.message
            : 'Could not analyze this Reel'
        );
      }
      await mutate(result as ResearchVideoRecord, false);
      setTab('analysis');
      toaster.show('Reel analyzed');
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Could not analyze this Reel'
      );
    } finally {
      setAnalyzing(false);
    }
  }, [analyzing, fetch, id, mutate, toaster, transcriptInput]);

  const toggleVault = useCallback(async () => {
    if (!video || savingVault) return;
    setSavingVault(true);
    try {
      const response = await fetch(`/research/videos/${id}/vault`, {
        method: 'POST',
        body: JSON.stringify({ inVault: !video.inVault }),
      });
      if (!response.ok) throw new Error('Could not update Library');
      await mutate();
      toaster.show(video.inVault ? 'Removed from Library' : 'Saved to Library');
    } catch (err) {
      toaster.show(
        err instanceof Error ? err.message : 'Could not update Library',
        'warning'
      );
    } finally {
      setSavingVault(false);
    }
  }, [fetch, id, mutate, savingVault, toaster, video]);

  const createScript = useCallback(async () => {
    if (scripting) return;
    setScripting(true);
    setScriptError(null);
    try {
      const response = await fetch(`/research/videos/${id}/script`, {
        method: 'POST',
        body: JSON.stringify({
          tone: scriptTone,
          ...(scriptContext.trim() ? { context: scriptContext.trim() } : {}),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          typeof result?.message === 'string'
            ? result.message
            : 'Could not create the script'
        );
      }
      await mutate();
      setTab('script');
      toaster.show('Script created');
    } catch (err) {
      setScriptError(
        err instanceof Error ? err.message : 'Could not create the script'
      );
    } finally {
      setScripting(false);
    }
  }, [fetch, id, mutate, scriptContext, scripting, scriptTone, toaster]);

  const copy = useCallback(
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

  if (error) {
    return (
      <ResearchShell>
        <div className="mx-auto max-w-[1100px] p-[24px]">
          <div className="rounded-[12px] border border-red-500/30 bg-red-950/30 p-[16px] text-[13px] text-red-200">
            {error instanceof Error ? error.message : 'Could not load this Reel.'}
          </div>
          <a href="/videos" className="mt-[14px] inline-block text-[12px] text-btnPrimary hover:underline">
            ← Back to Discover
          </a>
        </div>
      </ResearchShell>
    );
  }
  if (!video) {
    return (
      <ResearchShell>
        <div className="p-[24px] text-[13px] text-textItemBlur">Loading Reel…</div>
      </ResearchShell>
    );
  }

  const script = video.script;
  const hasTranscript = Boolean(video.transcript);

  return (
    <ResearchShell>
      <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-[16px] p-[18px] mobile:p-[10px]">
        <div className="flex flex-wrap items-center justify-between gap-[8px]">
          <a href="/videos" className="text-[12px] font-[500] text-btnPrimary hover:underline">
            ← Back to Discover
          </a>
          <div className="flex flex-wrap gap-[6px]">
            <button
              type="button"
              onClick={toggleVault}
              disabled={savingVault}
              className="rounded-[8px] border border-blockSeparator px-[11px] py-[7px] text-[12px] font-[500] text-newTextColor hover:bg-newTableHeader disabled:opacity-50"
            >
              {video.inVault ? '★ In Library' : '☆ Shortlist to Library'}
            </button>
            <a
              href={video.url}
              target="_blank"
              rel="noreferrer"
              className="rounded-[8px] border border-blockSeparator px-[11px] py-[7px] text-[12px] font-[500] text-newTextColor hover:bg-newTableHeader"
            >
              Open on Instagram ↗
            </a>
          </div>
        </div>

        <div className="grid items-start gap-[18px] lg:grid-cols-[300px_minmax(0,1fr)]">
          <aside className="flex flex-col gap-[12px] rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[14px] lg:sticky lg:top-[8px]">
            <div className="overflow-hidden rounded-[12px] bg-black">
              <img src={video.thumbnail} alt="" className="aspect-[4/5] w-full object-cover" />
            </div>
            <div>
              <div className="text-[11px] text-textItemBlur">
                @{video.creatorName} · {formatDate(video.createdAt)}
              </div>
              <h1 className="mt-[4px] text-[20px] font-[650] leading-[1.2]">
                {video.title}
              </h1>
            </div>
            <div className="grid grid-cols-3 gap-[5px]">
              {[
                ['Outlier', multiple(video.outlierMultiple)],
                ['Views', compact(video.views)],
                ['Engagement', engagement(video.engagementRate)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-[8px] bg-newTableHeader px-[7px] py-[7px] text-center">
                  <div className="text-[13px] font-[650] tabular-nums">{value}</div>
                  <div className="mt-[2px] text-[9px] text-textItemBlur">{label}</div>
                </div>
              ))}
            </div>
            {video.description && (
              <div className="rounded-[9px] bg-newTableHeader p-[10px]">
                <div className="text-[10px] font-[600] uppercase tracking-[0.12em] text-textItemBlur">
                  Caption
                </div>
                <p className="mt-[4px] whitespace-pre-wrap text-[12px] leading-[1.55] text-textItemBlur">
                  {video.description}
                </p>
              </div>
            )}
            {video.analyzedAt && (
              <div className="text-[11px] text-textItemBlur">
                Analyzed {formatDate(video.analyzedAt)}
                {analysis?.analysisMode === 'caption_and_metrics'
                  ? ' · caption + metrics only'
                  : ' · transcript supplied'}
              </div>
            )}
          </aside>

          <main className="min-w-0 rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[16px]">
            <div className="flex flex-wrap items-start justify-between gap-[12px]">
              <div>
                <div className="text-[11px] font-[600] uppercase tracking-[0.16em] text-btnPrimary">
                  Reel analysis
                </div>
                <h2 className="mt-[4px] text-[28px] font-[650] leading-[1.1] mobile:text-[23px]">
                  What to learn from this Reel
                </h2>
                <p className="mt-[5px] max-w-[700px] text-[12px] leading-[1.55] text-textItemBlur">
                  AI interpretation based on the caption, measured performance and
                  any transcript you paste. It is research, not a guarantee.
                </p>
              </div>
              <button
                type="button"
                onClick={analyze}
                disabled={analyzing || !hasEnoughText}
                className="rounded-[8px] bg-btnPrimary px-[12px] py-[8px] text-[12px] font-[600] text-white disabled:opacity-50"
              >
                {analyzing
                  ? 'Analyzing…'
                  : video.analyzedAt
                  ? 'Re-analyze · 2 credits'
                  : 'Analyze Reel · 2 credits'}
              </button>
            </div>

            {!hasEnoughText && (
              <div className="mt-[8px] text-[11px] text-amber-300">
                This Reel has almost no caption text. Paste a transcript below to enable analysis.
              </div>
            )}

            {analysisError && (
              <div className="mt-[10px] rounded-[9px] border border-red-500/30 bg-red-950/30 p-[10px] text-[12px] text-red-200">
                {analysisError}
              </div>
            )}

            <div className="mt-[14px] flex flex-wrap gap-[5px] border-b border-blockSeparator pb-[10px]">
              {visibleTabs.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={clsx(
                    'rounded-[8px] border px-[10px] py-[6px] text-[11px] font-[600] transition',
                    tab === key
                      ? 'border-btnPrimary bg-newTableHeader text-newTextColor'
                      : 'border-transparent text-textItemBlur hover:text-newTextColor'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {!analysis && (
              <div className="mt-[14px] rounded-[12px] border border-blockSeparator bg-newTableHeader p-[16px]">
                <div className="text-[15px] font-[600]">This Reel isn’t analyzed yet.</div>
                <p className="mt-[5px] text-[12px] leading-[1.55] text-textItemBlur">
                  Click <strong className="text-newTextColor">Analyze Reel</strong> to turn its caption and stats into an idea breakdown. For spoken-hook and story-beat detail, paste a transcript below first.
                </p>
              </div>
            )}

            {analysis && tab === 'analysis' && (
              <div className="mt-[14px] grid gap-[10px]">
                {analysis.limitations && (
                  <div className="rounded-[9px] border border-amber-500/20 bg-amber-500/10 p-[10px] text-[12px] leading-[1.5] text-amber-200">
                    {analysis.limitations}
                  </div>
                )}
                <Panel label="Summary" value={analysis.summary} />
                <div className="grid gap-[10px] md:grid-cols-2">
                  <Panel label="Topic" value={analysis.topic} />
                  <Panel label="Idea seed" value={analysis.ideaSeed} />
                </div>
                <Panel label="Unique angle" value={analysis.uniqueAngle} />
                <Panel label="Why it worked" value={analysis.whyItWorks} />
                {analysis.alternateAngles.length > 0 && (
                  <div>
                    <div className="mb-[5px] text-[10px] font-[600] uppercase tracking-[0.12em] text-textItemBlur">
                      Alternate angles
                    </div>
                    <BulletList items={analysis.alternateAngles} />
                  </div>
                )}
              </div>
            )}

            {analysis && tab === 'hook' && (
              <div className="mt-[14px] grid gap-[10px]">
                <Panel
                  label="Spoken hook"
                  value={analysis.spokenHook || 'Not available — no transcript was supplied.'}
                />
                <Panel label="Text hook" value={analysis.textHook} />
                <Panel label="Hook formula" value={analysis.hookFormula} />
                <a href="/hooks" className="text-[12px] font-[600] text-btnPrimary hover:underline">
                  Open Hook Studio →
                </a>
              </div>
            )}

            {analysis && tab === 'story' && (
              <div className="mt-[14px] grid gap-[10px]">
                <Panel label="Storytelling format" value={analysis.storytellingFormat} />
                {analysis.storyBeats.length > 0 ? (
                  <ol className="list-decimal space-y-[6px] pl-[22px] text-[13px] leading-[1.55] text-textItemBlur">
                    {analysis.storyBeats.map((beat, index) => (
                      <li key={`${index}-${beat}`}>{beat}</li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-[13px] text-textItemBlur">
                    No story structure was available from the caption alone.
                  </p>
                )}
              </div>
            )}

            {analysis && tab === 'visuals' && (
              <div className="mt-[14px]">
                {analysis.visualLayout.length > 0 ? (
                  <BulletList items={analysis.visualLayout} />
                ) : (
                  <div className="rounded-[10px] border border-blockSeparator p-[13px] text-[13px] leading-[1.55] text-textItemBlur">
                    No visual analysis is available. Instagram’s API does not
                    expose the Reel frames or audio, and no transcript was pasted
                    that describes them. We don’t invent a visual layout.
                  </div>
                )}
              </div>
            )}

            {tab === 'transcript' && (
              <div className="mt-[14px]">
                {hasTranscript ? (
                  <div className="flex flex-col gap-[9px]">
                    <div className="flex items-center justify-between">
                      <div className="text-[11px] font-[600] text-textItemBlur">
                        Saved transcript
                      </div>
                      <button
                        type="button"
                        onClick={() => copy(video.transcript || '', 'Transcript')}
                        className="text-[11px] text-btnPrimary hover:underline"
                      >
                        Copy
                      </button>
                    </div>
                    <div className="max-h-[500px] overflow-y-auto whitespace-pre-wrap rounded-[10px] bg-newTableHeader p-[13px] text-[13px] leading-[1.65]">
                      {video.transcript}
                    </div>
                  </div>
                ) : (
                  <p className="text-[13px] leading-[1.55] text-textItemBlur">
                    No transcript saved. Paste one below and run Analyze again to get a spoken hook and story beats.
                  </p>
                )}
              </div>
            )}

            {tab === 'script' &&
              (script ? (
                <div className="mt-[14px] flex flex-col gap-[12px]">
                  <div className="flex flex-wrap items-start justify-between gap-[10px]">
                    <div>
                      <h3 className="text-[22px] font-[650]">{script.title}</h3>
                      <p className="mt-[4px] text-[11px] text-textItemBlur">
                        {script.formatName} · ~{script.targetDurationSeconds}s · generated{' '}
                        {formatDate(video.scriptGeneratedAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copy(scriptToText(script), 'Script')}
                      className="rounded-[7px] bg-btnPrimary px-[10px] py-[6px] text-[11px] font-[600] text-white"
                    >
                      Copy script
                    </button>
                  </div>
                  <Panel label="Hook" value={script.hook} />
                  <div className="flex flex-col gap-[6px]">
                    {script.beats.map((beat, index) => (
                      <div key={index} className="rounded-[9px] bg-newTableHeader px-[10px] py-[9px]">
                        <div className="text-[10px] font-[600] text-btnPrimary">
                          {beat.label}
                          {beat.seconds ? ` · ${beat.seconds}` : ''}
                        </div>
                        <div className="mt-[3px] text-[13px] leading-[1.5]">{beat.voiceover}</div>
                        {beat.onScreenText && (
                          <div className="mt-[3px] text-[10px] text-textItemBlur">
                            On screen: {beat.onScreenText}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <Panel label="CTA" value={script.cta} />
                  <Panel label="Caption" value={script.caption} />
                  {script.hashtags.length > 0 && (
                    <div className="text-[12px] text-btnPrimary">{script.hashtags.join(' ')}</div>
                  )}
                  {script.productionNotes && (
                    <Panel label="Production notes" value={script.productionNotes} />
                  )}
                </div>
              ) : (
                <div className="mt-[14px] rounded-[10px] border border-blockSeparator p-[14px]">
                  <h3 className="text-[18px] font-[600]">Turn this idea into your script</h3>
                  <p className="mt-[4px] text-[12px] leading-[1.55] text-textItemBlur">
                    {analysis
                      ? 'Use the analysis as inspiration, not the source wording. Add any direction you want to give the scriptwriter.'
                      : 'Analyze this Reel first, then you can create an original script from the angle and format.'}
                  </p>
                  <div className="mt-[10px] grid gap-[8px] sm:grid-cols-[1fr_180px]">
                    <input
                      value={scriptContext}
                      onChange={(event) => setScriptContext(event.target.value)}
                      placeholder="Optional: your offer, audience or changes you want"
                      className="rounded-[8px] border border-blockSeparator bg-input px-[10px] py-[8px] text-[12px] text-newTextColor placeholder-inputText outline-none focus:border-btnPrimary"
                    />
                    <select
                      value={scriptTone}
                      onChange={(event) =>
                        setScriptTone(event.target.value as ResearchScriptTone)
                      }
                      aria-label="Script tone"
                      className="rounded-[8px] border border-blockSeparator bg-input px-[8px] py-[8px] text-[12px] text-inputText outline-none focus:border-btnPrimary"
                    >
                      <option value="punchy">Punchy</option>
                      <option value="warm">Warm</option>
                      <option value="expert">Expert</option>
                    </select>
                  </div>
                  {scriptError && (
                    <div className="mt-[8px] text-[12px] text-red-300">{scriptError}</div>
                  )}
                  <button
                    type="button"
                    onClick={createScript}
                    disabled={!analysis || scripting}
                    className="mt-[10px] rounded-[8px] bg-btnPrimary px-[12px] py-[8px] text-[12px] font-[600] text-white disabled:opacity-50"
                  >
                    {scripting ? 'Writing script…' : 'Create script · 2 credits'}
                  </button>
                </div>
              ))}

            {tab !== 'script' && (
              <div className="mt-[18px] border-t border-blockSeparator pt-[13px]">
                <div className="text-[11px] font-[600] text-textItemBlur">
                  Transcript (optional)
                </div>
                <p className="mt-[3px] text-[11px] leading-[1.5] text-textItemBlur">
                  Instagram does not expose Reel audio to us. Paste a transcript if you want a spoken-hook and story-beat breakdown. Without one, the analysis is caption + metrics only.
                </p>
                <textarea
                  value={transcriptInput}
                  onChange={(event) => setTranscriptInput(event.target.value)}
                  rows={4}
                  maxLength={30000}
                  placeholder="Paste the Reel transcript here…"
                  className="mt-[6px] w-full rounded-[8px] border border-blockSeparator bg-input px-[10px] py-[8px] text-[12px] text-newTextColor placeholder-inputText outline-none focus:border-btnPrimary"
                />
                <div className="mt-[7px] flex flex-wrap items-center gap-[8px]">
                  <button
                    type="button"
                    onClick={analyze}
                    disabled={analyzing || !hasEnoughText}
                    className="rounded-[8px] border border-blockSeparator px-[10px] py-[6px] text-[11px] font-[600] text-newTextColor hover:bg-newTableHeader disabled:opacity-50"
                  >
                    {analyzing
                      ? 'Analyzing…'
                      : video.analyzedAt
                      ? 'Re-analyze with this transcript · 2 credits'
                      : 'Analyze with this transcript · 2 credits'}
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </ResearchShell>
  );
};
