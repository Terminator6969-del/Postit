// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useState } from 'react';
import useSWR from 'swr';
import { ResearchNav } from './research.nav';
import clsx from 'clsx';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useToaster } from '@postitza/react/toaster/toaster';
import type {
  GeneratedHook,
  HooksResponse,
  HookTemplate,
  ProvenHook,
} from '@postitza/nestjs-libraries/research/research.types';

type GeneratedResponse = {
  hooks: GeneratedHook[];
  generatedAt: string;
  topic: string;
};

function compact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${Math.round(value / 1000)}K`;
  if (value >= 1_000) return `${(value / 1000).toFixed(1)}K`;
  return String(value);
}

function errorMessage(data: any): string {
  if (typeof data?.message === 'string') return data.message;
  if (Array.isArray(data?.message)) return data.message.join(', ');
  return 'Something went wrong. Please try again.';
}

export const HooksLibrary: FC = () => {
  const fetch = useFetch();
  const toaster = useToaster();
  const [topic, setTopic] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<GeneratedResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadHooks = useCallback(async () => {
    const response = await fetch('/research/hooks');
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(errorMessage(data));
    return data as HooksResponse;
  }, [fetch]);
  const { data, error: loadError, isLoading } = useSWR<HooksResponse>(
    '/research/hooks',
    loadHooks,
    { revalidateOnFocus: false, revalidateOnReconnect: false, refreshWhenHidden: false }
  );

  const copy = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        toaster.show(`${label} copied`);
      } catch {
        toaster.show('Could not copy. Select the text manually.', 'warning');
      }
    },
    [toaster]
  );

  const generate = useCallback(async () => {
    if (generating) return;
    setGenerating(true);
    setError(null);
    try {
      const response = await fetch('/research/hooks/generate', {
        method: 'POST',
        body: JSON.stringify(topic.trim() ? { topic: topic.trim() } : {}),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(errorMessage(result));
      setGenerated(result as GeneratedResponse);
      toaster.show('20 hooks generated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate hooks');
    } finally {
      setGenerating(false);
    }
  }, [fetch, generating, toaster, topic]);

  const templates = data?.templates || [];
  const provenHooks = data?.hooks || [];

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-newBgColorInner p-[18px] mobile:p-[10px]">
      <div className="mx-auto flex w-full max-w-[1450px] flex-col gap-[15px]">
        <ResearchNav />
        <section
          className="rounded-[18px] border border-white/10 p-[22px] text-white mobile:p-[16px]"
          style={{
            background:
              'radial-gradient(circle at 90% 0%, rgba(216,45,126,.28), transparent 34%), linear-gradient(125deg, #281950 0%, #181225 70%, #151019 100%)',
          }}
        >
          <div className="text-[11px] uppercase tracking-[0.16em] text-[#e0b6dc]">Hook studio</div>
          <h2 className="mt-[5px] max-w-[860px] text-[31px] font-[700] leading-[1.13] mobile:text-[24px]">
            Generate dozens of winning hooks in seconds
          </h2>
          <p className="mt-[6px] max-w-[760px] text-[13px] leading-[1.5] text-[#d9cced]">
            Eliminate guesswork by borrowing the structures that already have proof. Postit writes original opening lines for your business from your top research formats.
          </p>
          <div className="mt-[15px] flex max-w-[1050px] flex-col gap-[8px] sm:flex-row">
            <input
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              maxLength={300}
              placeholder={data?.context?.niche ? `What is this video about? Leave blank to use: ${data.context.niche}` : 'What is this video about? e.g. a 20-minute weekly scheduling routine'}
              className="min-w-0 flex-1 rounded-[9px] border border-white/15 bg-black/25 px-[12px] py-[10px] text-[13px] text-white placeholder-[#a99dbc] outline-none focus:border-[#ec87c8]"
            />
            <button
              type="button"
              disabled={generating || !templates.length}
              onClick={generate}
              className="h-[42px] shrink-0 rounded-[9px] bg-white px-[16px] text-[12px] font-[700] text-[#3e1744] disabled:opacity-50"
            >
              {generating ? 'Writing 20 hooks…' : 'Generate 20 hooks · 2 credits'}
            </button>
          </div>
          <div className="mt-[7px] text-[11px] text-[#bfaed8]">
            {data?.context?.brandName || data?.context?.niche
              ? `Using your latest research: ${data.context?.brandName || data.context?.niche}`
              : 'Run Research first so the writer can use your proven formats.'}
          </div>
          {error && <div className="mt-[10px] rounded-[8px] border border-red-300/30 bg-red-950/40 p-[10px] text-[12px] text-red-200">{error}</div>}
        </section>

        {generated && (
          <section className="flex flex-col gap-[10px]">
            <div className="flex flex-wrap items-end justify-between gap-[8px]">
              <div>
                <div className="text-[11px] uppercase tracking-[0.16em] text-textItemBlur">Original to your brief · not copied</div>
                <h3 className="text-[22px] font-[700]">Your 20 hooks</h3>
                <div className="mt-[2px] text-[11px] text-textItemBlur">Topic: {generated.topic}</div>
              </div>
              <button
                type="button"
                onClick={() => copy(generated.hooks.map((hook, i) => `${i + 1}. ${hook.text}`).join('\n'), 'All hooks')}
                className="rounded-[8px] border border-blockSeparator px-[11px] py-[7px] text-[12px] text-newTextColor hover:bg-newTableHeader"
              >
                Copy all 20
              </button>
            </div>
            <div className="grid gap-[8px] md:grid-cols-2">
              {generated.hooks.map((hook, index) => (
                <article key={index} className="flex items-start gap-[9px] rounded-[11px] border border-blockSeparator bg-newBgLineColor p-[11px]">
                  <span className="text-[11px] font-[700] text-btnPrimary">{String(index + 1).padStart(2, '0')}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-[600] leading-[1.45]">“{hook.text}”</p>
                    <div className="mt-[5px] flex flex-wrap gap-[4px] text-[10px] text-textItemBlur">
                      <span className="rounded-full bg-newTableHeader px-[6px] py-[2px]">{hook.style || 'Hook'}</span>
                      {hook.sourceFormat && <span>{hook.sourceFormat}</span>}
                    </div>
                    {hook.whyItWorks && <p className="mt-[4px] text-[11px] leading-[1.45] text-textItemBlur">{hook.whyItWorks}</p>}
                  </div>
                  <button type="button" onClick={() => copy(hook.text, 'Hook')} className="shrink-0 text-[10px] text-btnPrimary hover:underline">
                    Copy
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}

        {loadError && (
          <div className="rounded-[10px] border border-red-500/30 bg-red-950/30 p-[12px] text-[13px] text-red-200">
            {loadError instanceof Error ? loadError.message : 'Could not load hooks.'}
          </div>
        )}
        {isLoading && !data && <div className="p-[20px] text-[13px] text-textItemBlur">Loading hook proof…</div>}

        {data && templates.length === 0 && provenHooks.length === 0 && (
          <div className="rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[22px] text-[13px] text-textItemBlur">
            No hook proof yet. Run a research scan, then come back to generate hooks from proven formats.
            <div className="mt-[10px]">
              <a href="/research" className="rounded-[8px] bg-btnPrimary px-[11px] py-[7px] text-[12px] font-[600] text-white">Open Research</a>
            </div>
          </div>
        )}

        {templates.length > 0 && (
          <section className="flex flex-col gap-[10px]">
            <div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-textItemBlur">Structures, not stolen lines</div>
              <h3 className="text-[22px] font-[700]">Proven hook templates</h3>
            </div>
            <div className="grid gap-[9px] md:grid-cols-2 xl:grid-cols-3">
              {templates.map((template, index) => (
                <TemplateCard key={template.id} template={template} index={index} copy={copy} />
              ))}
            </div>
          </section>
        )}

        {provenHooks.length > 0 && (
          <section className="flex flex-col gap-[10px]">
            <div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-textItemBlur">Winning hooks from your outliers</div>
              <h3 className="text-[22px] font-[700]">Hooks with proof</h3>
            </div>
            <div className="flex flex-col gap-[7px]">
              {provenHooks.slice(0, 20).map((hook) => (
                <HookProofCard key={hook.id} hook={hook} copy={copy} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

const TemplateCard: FC<{
  template: HookTemplate;
  index: number;
  copy: (text: string, label: string) => Promise<void>;
}> = ({ template, index, copy }) => (
  <article className="flex flex-col rounded-[13px] border border-blockSeparator bg-newBgLineColor p-[13px]">
    <div className="flex items-center justify-between gap-[6px]">
      <div className="text-[11px] font-[700] text-btnPrimary">0{index + 1}</div>
      <div className="text-[10px] text-textItemBlur">
        {template.evidenceCount} proof clip{template.evidenceCount === 1 ? '' : 's'} · {compact(template.totalViews)} views
      </div>
    </div>
    <h4 className="mt-[5px] text-[15px] font-[650]">{template.name}</h4>
    <div className="mt-[8px] flex-1 rounded-[8px] bg-newTableHeader px-[9px] py-[7px] text-[12px] leading-[1.5]">
      “{template.formula}”
    </div>
    <p className="mt-[7px] text-[11px] leading-[1.5] text-textItemBlur">{template.whyItWorks}</p>
    <div className="mt-[9px] flex items-center justify-between">
      <span className="text-[10px] text-textItemBlur">Best: {template.bestMultiple === null ? '—' : `${template.bestMultiple.toLocaleString('en-US', { maximumFractionDigits: 1 })}×`} median</span>
      <button type="button" onClick={() => copy(template.formula, 'Hook formula')} className="text-[11px] text-btnPrimary hover:underline">Copy formula</button>
    </div>
  </article>
);

const HookProofCard: FC<{
  hook: ProvenHook;
  copy: (text: string, label: string) => Promise<void>;
}> = ({ hook, copy }) => (
  <article className="flex flex-wrap items-start gap-[10px] rounded-[11px] border border-blockSeparator bg-newBgLineColor p-[10px]">
    <a href={hook.url} target="_blank" rel="noreferrer" className="h-[64px] w-[48px] shrink-0 overflow-hidden rounded-[6px] bg-black">
      <img
        src={`https://i.ytimg.com/vi/${hook.url.split('/').pop()}/hq720.jpg`}
        onError={(event) => {
          const image = event.currentTarget;
          if (!image.dataset.fallback) {
            image.dataset.fallback = '1';
            image.src = image.src.replace('/hq720.jpg', '/hqdefault.jpg');
          }
        }}
        alt=""
        loading="lazy"
        className="h-full w-full object-cover"
      />
    </a>
    <div className="min-w-[210px] flex-1">
      <p className="text-[14px] font-[600] leading-[1.45]">“{hook.text}”</p>
      <div className="mt-[4px] text-[10px] text-textItemBlur">
        {hook.creatorName} · {compact(hook.views)} views · {hook.outlierMultiple === null ? '' : `${hook.outlierMultiple.toLocaleString('en-US', { maximumFractionDigits: 1 })}× median`}
      </div>
      {hook.whyItWorks && <p className="mt-[4px] text-[11px] leading-[1.45] text-textItemBlur">{hook.whyItWorks}</p>}
    </div>
    <button type="button" onClick={() => copy(hook.text, 'Hook')} className="rounded-[6px] border border-blockSeparator px-[8px] py-[5px] text-[11px] text-textItemBlur hover:text-newTextColor">
      Copy
    </button>
  </article>
);
