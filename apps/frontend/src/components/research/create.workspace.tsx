// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useMemo, useState } from 'react';
import useSWR from 'swr';
import clsx from 'clsx';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useToaster } from '@postitza/react/toaster/toaster';
import type {
  ResearchRunSummary,
  SavedVideoScript,
  SavedResearchScript,
} from '@postitza/nestjs-libraries/research/research.types';
import { ResearchShell } from './research.nav';

type ScriptWithRun = SavedResearchScript & { run: ResearchRunSummary };

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
}

function scriptToText(script: ScriptWithRun['script']) {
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

function downloadText(name: string, text: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

export const CreateWorkspace: FC = () => {
  const fetch = useFetch();
  const toaster = useToaster();
  const [copied, setCopied] = useState<string | null>(null);

  const loadRuns = useCallback(async () => {
    const response = await fetch('/research');
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.message || 'Could not load scripts');
    return data as ResearchRunSummary[];
  }, [fetch]);
  const { data: runs = [], isLoading, error } = useSWR<ResearchRunSummary[]>(
    '/research',
    loadRuns,
    { revalidateOnFocus: false, revalidateOnReconnect: false, refreshWhenHidden: false }
  );
  const loadVideoScripts = useCallback(async () => {
    const response = await fetch('/research/video-scripts');
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.message || 'Could not load Reel scripts');
    return data as SavedVideoScript[];
  }, [fetch]);
  const { data: videoScripts = [] } = useSWR<SavedVideoScript[]>(
    '/research/video-scripts',
    loadVideoScripts,
    { revalidateOnFocus: false, revalidateOnReconnect: false, refreshWhenHidden: false }
  );

  const scripts = useMemo<ScriptWithRun[]>(
    () =>
      runs.flatMap((run) =>
        (run.scripts || []).map((script) => ({ ...script, run }))
      ),
    [runs]
  );
  const latest = runs[0];
  const formats = latest?.report.provenFormats?.slice(0, 3) || [];

  const copy = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(label);
        toaster.show(`${label} copied`);
      } catch {
        toaster.show('Could not copy. Select the text and copy it manually.', 'warning');
      }
    },
    [toaster]
  );

  return (
    <ResearchShell>
      <div className="mx-auto flex w-full max-w-[1450px] flex-col gap-[16px] p-[18px] mobile:p-[10px]">
        <header className="flex flex-wrap items-start justify-between gap-[10px]">
          <div>
            <h2 className="text-[32px] font-[650] leading-[1.1] mobile:text-[26px]">Create</h2>
            <p className="mt-[5px] max-w-[760px] text-[13px] leading-[1.5] text-textItemBlur">
              Turn saved hooks and proven formats into modular scripts — hook, beats, call to action and caption.
            </p>
          </div>
          <div className="flex flex-wrap gap-[7px]">
            <a href="/videos" className="rounded-[7px] border border-blockSeparator px-[10px] py-[7px] text-[12px] text-newTextColor hover:bg-newTableHeader">
              Browse proof
            </a>
            <a href="/hooks" className="rounded-[7px] bg-btnPrimary px-[10px] py-[7px] text-[12px] font-[600] text-white">
              Hook studio
            </a>
          </div>
        </header>

        <section className="grid gap-[10px] md:grid-cols-3">
          <a href="/research" className="rounded-[12px] border border-blockSeparator bg-newBgLineColor p-[14px] hover:border-btnPrimary">
            <div className="text-[10px] text-textItemBlur">Start from a niche</div>
            <div className="mt-[3px] text-[14px] font-[600]">Scan for a proven format</div>
            <p className="mt-[4px] text-[11px] leading-[1.5] text-textItemBlur">Run Outlier Lab, pick an outlier and build a script from its structure.</p>
          </a>
          <a href="/hooks" className="rounded-[12px] border border-blockSeparator bg-newBgLineColor p-[14px] hover:border-btnPrimary">
            <div className="text-[10px] text-textItemBlur">Start from a hook</div>
            <div className="mt-[3px] text-[14px] font-[600]">Generate 20 opening lines</div>
            <p className="mt-[4px] text-[11px] leading-[1.5] text-textItemBlur">Use the hook templates already backed by your outlier evidence.</p>
          </a>
          <a href="/library" className="rounded-[12px] border border-blockSeparator bg-newBgLineColor p-[14px] hover:border-btnPrimary">
            <div className="text-[10px] text-textItemBlur">Start from proof</div>
            <div className="mt-[3px] text-[14px] font-[600]">Open your saved reels</div>
            <p className="mt-[4px] text-[11px] leading-[1.5] text-textItemBlur">Revisit the videos you saved to study before writing.</p>
          </a>
        </section>

        {formats.length > 0 && (
          <section className="rounded-[12px] border border-blockSeparator bg-newBgLineColor p-[14px]">
            <div className="text-[11px] font-[600] text-textItemBlur">Formats from your latest scan</div>
            <div className="mt-[8px] flex flex-wrap gap-[7px]">
              {formats.map((format) => (
                <a key={format.id} href="/hooks" className="max-w-full rounded-[8px] border border-blockSeparator px-[9px] py-[6px] text-[12px] text-newTextColor hover:border-btnPrimary">
                  {format.name}
                </a>
              ))}
            </div>
          </section>
        )}

        {error && (
          <div className="rounded-[10px] border border-red-500/30 bg-red-950/30 p-[12px] text-[13px] text-red-200">
            {error instanceof Error ? error.message : 'Could not load scripts.'}
          </div>
        )}
        {isLoading && <div className="text-[13px] text-textItemBlur">Loading saved scripts…</div>}

        <section className="flex flex-col gap-[10px]">
          <div className="flex items-end justify-between gap-[8px]">
            <div>
              <div className="text-[11px] font-[600] text-textItemBlur">Saved scripts</div>
              <h3 className="text-[21px] font-[650]">Your script library</h3>
            </div>
            <span className="text-[11px] text-textItemBlur">{scripts.length} saved</span>
          </div>

          {!isLoading && scripts.length === 0 && videoScripts.length === 0 && (
            <div className="rounded-[12px] border border-blockSeparator bg-newBgLineColor p-[20px] text-[13px] leading-[1.6] text-textItemBlur">
              No scripts saved yet. Open the Outlier Lab, review a winning reel and write a script from its hook and format.
              <div className="mt-[10px]">
                <a href="/research" className="rounded-[8px] bg-btnPrimary px-[11px] py-[7px] text-[12px] font-[600] text-white">Open Outlier Lab →</a>
              </div>
            </div>
          )}

          {scripts.map((scriptWithRun) => {
            const script = scriptWithRun.script;
            const text = scriptToText(script);
            return (
              <details key={scriptWithRun.id} className="group rounded-[12px] border border-blockSeparator bg-newBgLineColor p-[13px]">
                <summary className="cursor-pointer list-none">
                  <div className="flex flex-wrap items-start justify-between gap-[8px]">
                    <div className="min-w-0">
                      <div className="text-[15px] font-[600]">{script.title}</div>
                      <div className="mt-[4px] text-[11px] text-textItemBlur">
                        {script.formatName} · ~{script.targetDurationSeconds}s · {formatDate(scriptWithRun.createdAt)}
                      </div>
                    </div>
                    <span className="text-[11px] text-btnPrimary group-open:hidden">Open script →</span>
                    <span className="hidden text-[11px] text-btnPrimary group-open:inline">Collapse</span>
                  </div>
                  <p className="mt-[8px] text-[12px] leading-[1.45] text-textItemBlur">“{script.hook}”</p>
                </summary>
                <div className="mt-[12px] border-t border-blockSeparator pt-[12px]">
                  <div className="grid gap-[7px]">
                    {script.beats.map((beat, index) => (
                      <div key={index} className="rounded-[8px] bg-newTableHeader px-[9px] py-[8px]">
                        <div className="text-[10px] font-[600] text-btnPrimary">{beat.label}{beat.seconds ? ` · ${beat.seconds}` : ''}</div>
                        <div className="mt-[3px] text-[13px] leading-[1.45]">{beat.voiceover}</div>
                        {beat.onScreenText && <div className="mt-[3px] text-[10px] text-textItemBlur">On screen: {beat.onScreenText}</div>}
                      </div>
                    ))}
                  </div>
                  <div className="mt-[9px] text-[12px] leading-[1.5] text-textItemBlur">
                    <strong className="text-newTextColor">CTA:</strong> {script.cta}
                  </div>
                  <div className="mt-[6px] text-[12px] leading-[1.5] text-textItemBlur">
                    <strong className="text-newTextColor">Caption:</strong> {script.caption}
                  </div>
                  <div className="mt-[10px] flex flex-wrap gap-[6px]">
                    <button type="button" onClick={() => copy(text, 'Script')} className="rounded-[7px] bg-btnPrimary px-[9px] py-[6px] text-[11px] font-[600] text-white">
                      {copied === 'Script' ? 'Copied' : 'Copy script'}
                    </button>
                    <button type="button" onClick={() => downloadText(`${script.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.txt`, text)} className="rounded-[7px] border border-blockSeparator px-[9px] py-[6px] text-[11px] text-newTextColor">
                      Download .txt
                    </button>
                    <a href="/research" className="rounded-[7px] px-[9px] py-[6px] text-[11px] text-textItemBlur hover:text-newTextColor">Source scan →</a>
                  </div>
                </div>
              </details>
            );
          })}
        </section>
        {videoScripts.length > 0 && (
          <section className="flex flex-col gap-[10px]">
            <div className="flex items-end justify-between gap-[8px]">
              <div>
                <div className="text-[11px] font-[600] text-textItemBlur">From Reel analysis</div>
                <h3 className="text-[21px] font-[650]">Scripts from analyzed Reels</h3>
              </div>
              <span className="text-[11px] text-textItemBlur">{videoScripts.length} saved</span>
            </div>
            {videoScripts.map((saved) => {
              const script = saved.script;
              const text = scriptToText(script);
              return (
                <details key={saved.videoId} className="group rounded-[12px] border border-blockSeparator bg-newBgLineColor p-[13px]">
                  <summary className="cursor-pointer list-none">
                    <div className="flex flex-wrap items-start justify-between gap-[8px]">
                      <div className="min-w-0">
                        <div className="text-[15px] font-[600]">{script.title}</div>
                        <div className="mt-[4px] text-[11px] text-textItemBlur">
                          Inspired by @{saved.video.creatorName} · {script.formatName} · ~{script.targetDurationSeconds}s · {formatDate(saved.createdAt)}
                        </div>
                      </div>
                      <span className="text-[11px] text-btnPrimary group-open:hidden">Open script →</span>
                      <span className="hidden text-[11px] text-btnPrimary group-open:inline">Collapse</span>
                    </div>
                    <p className="mt-[8px] text-[12px] leading-[1.45] text-textItemBlur">“{script.hook}”</p>
                  </summary>
                  <div className="mt-[12px] border-t border-blockSeparator pt-[12px]">
                    <div className="grid gap-[7px]">
                      {script.beats.map((beat, index) => (
                        <div key={index} className="rounded-[8px] bg-newTableHeader px-[9px] py-[8px]">
                          <div className="text-[10px] font-[600] text-btnPrimary">{beat.label}{beat.seconds ? ` · ${beat.seconds}` : ''}</div>
                          <div className="mt-[3px] text-[13px] leading-[1.45]">{beat.voiceover}</div>
                          {beat.onScreenText && <div className="mt-[3px] text-[10px] text-textItemBlur">On screen: {beat.onScreenText}</div>}
                        </div>
                      ))}
                    </div>
                    <div className="mt-[9px] text-[12px] leading-[1.5] text-textItemBlur">
                      <strong className="text-newTextColor">CTA:</strong> {script.cta}
                    </div>
                    <div className="mt-[6px] text-[12px] leading-[1.5] text-textItemBlur">
                      <strong className="text-newTextColor">Caption:</strong> {script.caption}
                    </div>
                    <div className="mt-[10px] flex flex-wrap gap-[6px]">
                      <button type="button" onClick={() => copy(text, 'Script')} className="rounded-[7px] bg-btnPrimary px-[9px] py-[6px] text-[11px] font-[600] text-white">
                        {copied === 'Script' ? 'Copied' : 'Copy script'}
                      </button>
                      <button type="button" onClick={() => downloadText(`${script.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.txt`, text)} className="rounded-[7px] border border-blockSeparator px-[9px] py-[6px] text-[11px] text-newTextColor">
                        Download .txt
                      </button>
                      <a href={`/videos/${saved.videoId}`} className="rounded-[7px] px-[9px] py-[6px] text-[11px] text-textItemBlur hover:text-newTextColor">
                        Source analysis →
                      </a>
                    </div>
                  </div>
                </details>
              );
            })}
          </section>
        )}
      </div>
    </ResearchShell>
  );
};
