// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useSWR from 'swr';
import clsx from 'clsx';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useToaster } from '@postitza/react/toaster/toaster';

type Source = { id: string; name: string; path: string; thumbnail: string | null; createdAt: string };
type Segment = { id: string; text: string; start: number; end: number; cut: boolean };
type Style = { color: string; fontSize: number; uppercase: boolean; position: 'top' | 'middle' | 'bottom' };
type TranscriptResult = { media: Source; text: string; language: string | null; durationSeconds: number; segments: Segment[] };
type RenderResult = { media: { id: string; name: string; path: string; thumbnail: string | null; type: string }; durationSeconds: number; width: number; height: number };
type Integration = { id: string; name: string; identifier: string; picture?: string; disabled?: boolean; inBetweenSteps?: boolean };

const STARTER_STYLE: Style = { color: '#ffffff', fontSize: 72, uppercase: false, position: 'bottom' };
const PLATFORMS = [
  { id: 'tiktok', label: 'TikTok', note: 'Safe zone: keep captions above the bottom 18% and away from the right rail.' },
  { id: 'reels', label: 'Instagram Reels', note: 'Safe zone: cover 4:5 in feed; leave room for the bottom CTA area.' },
  { id: 'shorts', label: 'YouTube Shorts', note: 'Safe zone: keep captions above the bottom 20% and below the top 10%.' },
];

function clock(seconds: number): string {
  const value = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}

function localDateTime(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function error(data: any): string {
  if (typeof data?.message === 'string') return data.message;
  if (Array.isArray(data?.message)) return data.message.join(', ');
  return 'Something went wrong. Please try again.';
}

export const VideoStudio: FC = () => {
  const fetch = useFetch();
  const toaster = useToaster();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [sourceId, setSourceId] = useState('');
  const [transcript, setTranscript] = useState<TranscriptResult | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [style, setStyle] = useState<Style>({ ...STARTER_STYLE });
  const [currentTime, setCurrentTime] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [render, setRender] = useState<RenderResult | null>(null);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [platform, setPlatform] = useState('tiktok');
  const [caption, setCaption] = useState('');
  const [selectedIntegrations, setSelectedIntegrations] = useState<string[] | null>(null);
  const [draftDate, setDraftDate] = useState(() => localDateTime(new Date(Date.now() + 3600_000)));
  const [drafting, setDrafting] = useState(false);
  const [draft, setDraft] = useState<{ approvalUrl?: string } | null>(null);

  const loadSources = useCallback(async () => {
    const response = await fetch('/studio/sources');
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(error(data));
    return data as Source[];
  }, [fetch]);
  const { data: sources = [], isLoading: loadingSources } = useSWR<Source[]>('/studio/sources', loadSources, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  });

  const loadIntegrations = useCallback(async () => {
    const response = await fetch('/integrations/list');
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(error(data));
    return (data?.integrations || []) as Integration[];
  }, [fetch]);
  const { data: allIntegrations = [] } = useSWR<Integration[]>('/integrations/list', loadIntegrations, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  });
  const integrations = useMemo(
    () => allIntegrations.filter((item) => !item.disabled && !item.inBetweenSteps),
    [allIntegrations]
  );
  const { data: brandData } = useSWR<{ brandKit?: { colors?: string; visualStyle?: string } }>(
    '/user/brand-kit',
    async () => (await fetch('/user/brand-kit')).json(),
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );
  const brandColors = useMemo(() => {
    const matches = (brandData?.brandKit?.colors || '').match(/#[0-9a-fA-F]{6}/g) || [];
    return Array.from(new Set(matches)).slice(0, 6);
  }, [brandData]);

  useEffect(() => {
    if (!sourceId && sources.length) setSourceId(sources[0].id);
  }, [sources, sourceId]);
  useEffect(() => {
    if (selectedIntegrations === null && integrations.length) {
      setSelectedIntegrations(integrations.map((item) => item.id));
    }
  }, [integrations, selectedIntegrations]);

  const source = sources.find((item) => item.id === sourceId) || null;
  const activeSegment = segments.find(
    (segment) => !segment.cut && currentTime >= segment.start && currentTime < segment.end
  );
  const activePlatform = PLATFORMS.find((item) => item.id === platform) || PLATFORMS[0];
  const keptSegments = segments.filter((segment) => !segment.cut && segment.text.trim());

  const transcribe = useCallback(async () => {
    if (!sourceId || transcribing) return;
    setTranscribing(true);
    setStudioError(null);
    setRender(null);
    setDraft(null);
    try {
      const response = await fetch('/studio/transcribe', {
        method: 'POST',
        body: JSON.stringify({ mediaId: sourceId }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(error(data));
      setTranscript(data as TranscriptResult);
      setSegments(data.segments || []);
      setCaption((data.segments || []).map((segment: Segment) => segment.text).join(' '));
      setStyle((current) => ({
        ...current,
        color: brandColors[0] || current.color,
      }));
      toaster.show('Transcript ready');
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : 'Could not transcribe that video');
    } finally {
      setTranscribing(false);
    }
  }, [brandColors, fetch, sourceId, toaster, transcribing]);

  const updateSegment = (id: string, update: Partial<Segment>) => {
    setSegments((current) => current.map((segment) => (segment.id === id ? { ...segment, ...update } : segment)));
    setRender(null);
    setDraft(null);
  };

  const handleTime = () => {
    const video = videoRef.current;
    if (!video) return;
    const time = video.currentTime;
    setCurrentTime(time);
    const cut = segments.find((segment) => segment.cut && time >= segment.start && time < segment.end);
    if (cut) {
      const next = [...segments]
        .filter((segment) => !segment.cut && segment.start >= cut.end - 0.02)
        .sort((a, b) => a.start - b.start)[0];
      if (next) video.currentTime = next.start;
      else video.pause();
    }
  };

  const renderVideo = useCallback(async () => {
    if (!sourceId || !keptSegments.length || rendering) return;
    setRendering(true);
    setStudioError(null);
    setRender(null);
    setDraft(null);
    try {
      const response = await fetch('/studio/render', {
        method: 'POST',
        body: JSON.stringify({ mediaId: sourceId, segments, style }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(error(data));
      setRender(data as RenderResult);
      toaster.show('Video rendered and saved to Media');
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : 'Could not render this edit');
    } finally {
      setRendering(false);
    }
  }, [fetch, keptSegments.length, rendering, segments, sourceId, style, toaster]);

  const createDraft = useCallback(async () => {
    if (!render || drafting || !caption.trim() || !selectedIntegrations?.length) return;
    setDrafting(true);
    setStudioError(null);
    try {
      const response = await fetch('/studio/draft', {
        method: 'POST',
        body: JSON.stringify({
          mediaId: render.media.id,
          caption,
          integrationIds: selectedIntegrations,
          date: new Date(draftDate).toISOString(),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(error(data));
      let approvalUrl: string | undefined;
      try {
        const approvalResponse = await fetch('/posts/approval-link');
        if (approvalResponse.ok) {
          const approvalData = await approvalResponse.json().catch(() => null);
          approvalUrl = approvalData?.url;
        }
      } catch {
        approvalUrl = undefined;
      }
      setDraft({ ...(data || {}), approvalUrl });
      toaster.show('Draft created in your calendar');
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : 'Could not create a calendar draft');
    } finally {
      setDrafting(false);
    }
  }, [caption, draftDate, drafting, fetch, render, selectedIntegrations, toaster]);

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-newBgColorInner p-[18px] mobile:p-[10px]">
      <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-[14px]">
        <section className="rounded-[18px] border border-blockSeparator bg-newBgLineColor p-[22px] mobile:p-[16px]">
          <div className="text-[11px] uppercase tracking-[0.16em] text-btnPrimary">Create → approve → schedule</div>
          <h2 className="mt-[5px] text-[32px] font-[700] leading-[1.12] mobile:text-[25px]">Video Studio</h2>
          <p className="mt-[7px] max-w-[820px] text-[14px] leading-[1.5] text-textItemBlur">
            Transcribe a video, cut dead weight from the transcript, style the captions with your brand, preview each platform’s safe zone, then render a real MP4 and drop it into your calendar.
          </p>
        </section>

        <section className="flex flex-wrap items-end gap-[8px] rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[14px]">
          <div className="min-w-[260px] flex-1">
            <div className="text-[11px] font-[600] uppercase tracking-[0.13em] text-textItemBlur">1 · Source video</div>
            {loadingSources ? (
              <div className="mt-[8px] text-[13px] text-textItemBlur">Loading your videos…</div>
            ) : sources.length ? (
              <select
                value={sourceId}
                disabled={transcribing || rendering}
                onChange={(event) => {
                  setSourceId(event.target.value);
                  setTranscript(null);
                  setSegments([]);
                  setRender(null);
                  setDraft(null);
                  setCaption('');
                }}
                aria-label="Source video"
                className="mt-[6px] w-full rounded-[8px] border border-blockSeparator bg-input p-[9px] text-[13px] text-inputText outline-none focus:border-btnPrimary"
              >
                {sources.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            ) : (
              <div className="mt-[8px] text-[13px] text-textItemBlur">No video in Media yet. Upload one in Media first.</div>
            )}
          </div>
          <button
            type="button"
            disabled={!sourceId || transcribing || rendering}
            onClick={transcribe}
            className="h-[40px] rounded-[8px] bg-btnPrimary px-[14px] text-[12px] font-[600] text-white disabled:opacity-50"
          >
            {transcribing ? 'Transcribing…' : 'Transcribe · 2 credits'}
          </button>
        </section>

        {studioError && (
          <div className="rounded-[10px] border border-red-500/30 bg-red-950/30 p-[11px] text-[13px] text-red-200">{studioError}</div>
        )}

        {transcript && source && (
          <div className="grid items-start gap-[14px] lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
            <div className="flex flex-col gap-[12px]">
              <section className="rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[14px]">
                <div className="text-[11px] font-[600] uppercase tracking-[0.13em] text-textItemBlur">2 · Preview & cut</div>
                <div className="mt-[10px] flex flex-col items-center gap-[12px] sm:flex-row sm:items-start">
                  <div className="relative aspect-[9/16] w-full max-w-[250px] shrink-0 overflow-hidden rounded-[12px] bg-black">
                    <video ref={videoRef} src={source.path} controls onTimeUpdate={handleTime} className="h-full w-full object-contain" />
                    {activeSegment && (
                      <div
                        className="pointer-events-none absolute inset-x-[10px] text-center font-[800] leading-[1.2] drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)]"
                        style={{
                          color: style.color,
                          fontSize: `${Math.max(13, Math.round(style.fontSize / 3.5))}px`,
                          textTransform: style.uppercase ? 'uppercase' : 'none',
                          ...(style.position === 'top'
                            ? { top: '10%' }
                            : style.position === 'middle'
                            ? { top: '46%' }
                            : { bottom: '17%' }),
                        }}
                      >
                        {activeSegment.text}
                      </div>
                    )}
                    {!activeSegment && transcript && currentTime === 0 && (
                      <div className="pointer-events-none absolute inset-x-0 top-[15%] text-center text-[11px] font-[600] uppercase tracking-[0.13em] text-white/70">
                        Press play to preview
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-[600]">Cut by transcript</div>
                    <p className="mt-[4px] text-[11px] leading-[1.45] text-textItemBlur">
                      Mark a segment as Cut to remove it. Edit its words to change the caption. Kept segments are re-timed in the final video.
                    </p>
                    <div className="mt-[8px] text-[11px] text-textItemBlur">
                      {keptSegments.length} of {segments.length} segments kept · {clock(transcript.durationSeconds)} source
                    </div>
                  </div>
                </div>
              </section>

              <section className="flex flex-col gap-[6px] rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[12px]">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-[600] uppercase tracking-[0.13em] text-textItemBlur">Transcript</div>
                  <button type="button" onClick={() => { setSegments(transcript.segments.map((segment) => ({ ...segment, cut: false }))); setRender(null); setDraft(null); }} className="text-[11px] text-textItemBlur hover:text-newTextColor">
                    Restore all
                  </button>
                </div>
                {segments.map((segment) => (
                  <div key={segment.id} className={clsx('rounded-[9px] border p-[8px]', segment.cut ? 'border-red-500/30 bg-red-950/20' : 'border-blockSeparator')}>
                    <div className="flex items-center justify-between gap-[8px]">
                      <span className="text-[10px] text-textItemBlur">{clock(segment.start)} – {clock(segment.end)}</span>
                      <button
                        type="button"
                        onClick={() => updateSegment(segment.id, { cut: !segment.cut })}
                        className={clsx(
                          'rounded-[6px] px-[7px] py-[3px] text-[10px] font-[600]',
                          segment.cut ? 'bg-newTableHeader text-textItemBlur' : 'bg-red-400/15 text-red-300'
                        )}
                      >
                        {segment.cut ? 'Undo cut' : 'Cut'}
                      </button>
                    </div>
                    <textarea
                      value={segment.text}
                      disabled={segment.cut}
                      rows={2}
                      onChange={(event) => updateSegment(segment.id, { text: event.target.value })}
                      className="mt-[5px] w-full resize-y bg-transparent text-[13px] leading-[1.45] text-newTextColor outline-none disabled:line-through disabled:opacity-50"
                    />
                  </div>
                ))}
              </section>
            </div>

            <div className="flex flex-col gap-[12px]">
              <section className="rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[14px]">
                <div className="text-[11px] font-[600] uppercase tracking-[0.13em] text-textItemBlur">3 · Brand styling</div>
                <div className="mt-[10px] grid grid-cols-2 gap-[9px]">
                  <label className="flex flex-col gap-[4px] text-[11px] text-textItemBlur">
                    Caption colour
                    <input type="color" value={style.color} onChange={(event) => { setStyle((current) => ({ ...current, color: event.target.value })); setRender(null); setDraft(null); }} className="h-[32px] w-full cursor-pointer rounded-[5px] border border-blockSeparator bg-input p-[2px]" />
                  </label>
                  <label className="flex flex-col gap-[4px] text-[11px] text-textItemBlur">
                    Caption size · {style.fontSize}
                    <input type="range" min="42" max="112" value={style.fontSize} onChange={(event) => { setStyle((current) => ({ ...current, fontSize: Number(event.target.value) })); setRender(null); setDraft(null); }} className="mt-[8px] w-full accent-[var(--new-btn-primary)]" />
                  </label>
                  <label className="flex flex-col gap-[4px] text-[11px] text-textItemBlur">
                    Position
                    <select value={style.position} onChange={(event) => { setStyle((current) => ({ ...current, position: event.target.value as Style['position'] })); setRender(null); setDraft(null); }} className="rounded-[7px] border border-blockSeparator bg-input px-[7px] py-[6px] text-[12px] text-inputText">
                      <option value="bottom">Bottom safe area</option>
                      <option value="middle">Middle</option>
                      <option value="top">Top</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-[7px] self-end pb-[6px] text-[12px]">
                    <input type="checkbox" checked={style.uppercase} onChange={(event) => { setStyle((current) => ({ ...current, uppercase: event.target.checked })); setRender(null); setDraft(null); }} />
                    Uppercase captions
                  </label>
                </div>
                {brandColors.length > 0 && (
                  <div className="mt-[10px] flex flex-wrap items-center gap-[5px]">
                    <span className="text-[10px] text-textItemBlur">Brand Kit colours:</span>
                    {brandColors.map((color) => (
                      <button key={color} type="button" onClick={() => { setStyle((current) => ({ ...current, color })); setRender(null); setDraft(null); }} title={color} className="h-[20px] w-[20px] rounded-full border border-white/30" style={{ background: color }} />
                    ))}
                  </div>
                )}
                <div className="mt-[8px] text-[10px] text-textItemBlur">Captions are burned in on a 1080×1920 vertical canvas. Brand colour, size, case and position are applied in the render.</div>
              </section>

              <section className="rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[14px]">
                <div className="text-[11px] font-[600] uppercase tracking-[0.13em] text-textItemBlur">4 · Platform preview</div>
                <div className="mt-[8px] flex flex-wrap gap-[5px]">
                  {PLATFORMS.map((item) => (
                    <button key={item.id} type="button" onClick={() => setPlatform(item.id)} className={clsx('rounded-[7px] px-[9px] py-[5px] text-[11px] font-[600]', platform === item.id ? 'bg-btnPrimary text-white' : 'bg-newTableHeader text-textItemBlur')}>
                      {item.label}
                    </button>
                  ))}
                </div>
                <p className="mt-[8px] text-[11px] leading-[1.5] text-textItemBlur">{activePlatform.note}</p>
                <button type="button" disabled={!keptSegments.length || rendering} onClick={renderVideo} className="mt-[11px] w-full rounded-[8px] bg-btnPrimary px-[12px] py-[9px] text-[12px] font-[700] text-white disabled:opacity-50">
                  {rendering ? 'Rendering the edit…' : 'Render captioned MP4'}
                </button>
                <div className="mt-[6px] text-[10px] text-textItemBlur">Cuts and captions are rendered with ffmpeg, not just previewed. Your source video stays untouched.</div>
              </section>
            </div>
          </div>
        )}

        {render && (
          <section className="rounded-[14px] border border-btnPrimary bg-newBgLineColor p-[14px]">
            <div className="text-[11px] font-[600] uppercase tracking-[0.13em] text-btnPrimary">5 · Rendered & ready</div>
            <div className="mt-[10px] grid gap-[14px] md:grid-cols-[180px_minmax(0,1fr)]">
              <video src={render.media.path} controls className="aspect-[9/16] w-full max-w-[180px] rounded-[9px] bg-black object-contain" />
              <div className="min-w-0">
                <div className="text-[16px] font-[600]">{render.media.name}</div>
                <div className="mt-[3px] text-[11px] text-textItemBlur">{render.width}×{render.height} · {render.durationSeconds.toFixed(1)}s · saved to Media</div>
                <a href={render.media.path} target="_blank" rel="noreferrer" className="mt-[5px] inline-block text-[11px] text-btnPrimary hover:underline">Open the rendered MP4 ↗</a>

                <div className="mt-[12px] rounded-[10px] border border-blockSeparator p-[10px]">
                  <div className="text-[11px] font-[600] uppercase tracking-[0.12em] text-textItemBlur">6 · Send to calendar</div>
                  <label className="mt-[7px] block text-[11px] text-textItemBlur">
                    Post caption
                    <textarea value={caption} onChange={(event) => setCaption(event.target.value)} rows={3} className="mt-[4px] w-full rounded-[7px] border border-blockSeparator bg-input p-[8px] text-[12px] text-inputText outline-none focus:border-btnPrimary" />
                  </label>
                  <div className="mt-[8px] flex flex-wrap gap-[5px]">
                    {integrations.map((integration) => {
                      const active = selectedIntegrations?.includes(integration.id);
                      return (
                        <button
                          key={integration.id}
                          type="button"
                          onClick={() => setSelectedIntegrations((current) => active ? (current || []).filter((id) => id !== integration.id) : [...(current || []), integration.id])}
                          className={clsx('rounded-full border px-[8px] py-[4px] text-[10px]', active ? 'border-btnPrimary bg-btnPrimary text-white' : 'border-blockSeparator text-textItemBlur')}
                        >
                          {integration.name || integration.identifier} {active ? '✓' : ''}
                        </button>
                      );
                    })}
                  </div>
                  {!integrations.length && <div className="mt-[6px] text-[11px] text-amber-300">Connect a channel first to create a calendar draft.</div>}
                  <div className="mt-[8px] flex flex-wrap items-end gap-[7px]">
                    <label className="text-[11px] text-textItemBlur">
                      Date for the draft
                      <input type="datetime-local" value={draftDate} onChange={(event) => setDraftDate(event.target.value)} className="mt-[3px] block rounded-[7px] border border-blockSeparator bg-input px-[7px] py-[5px] text-[11px] text-inputText" />
                    </label>
                    <button type="button" disabled={drafting || !caption.trim() || !selectedIntegrations?.length} onClick={createDraft} className="rounded-[8px] bg-btnPrimary px-[12px] py-[8px] text-[12px] font-[600] text-white disabled:opacity-50">
                      {drafting ? 'Creating draft…' : 'Create draft in calendar'}
                    </button>
                  </div>
                  {draft && (
                    <div className="mt-[9px] rounded-[8px] border border-emerald-400/25 bg-emerald-950/20 p-[9px] text-[12px] text-emerald-200">
                      Draft created for {selectedIntegrations?.length || 0} channel{(selectedIntegrations?.length || 0) === 1 ? '' : 's'}.
                      <a href="/launches" className="ms-[7px] font-[600] underline">Open calendar →</a>
                      {draft.approvalUrl && <a href={draft.approvalUrl} target="_blank" rel="noreferrer" className="ms-[9px] font-[600] underline">Open client approval board ↗</a>}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
