// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback } from 'react';
import useSWR from 'swr';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import type { ResearchRunSummary } from '@postitza/nestjs-libraries/research/research.types';
import { ResearchShell } from './research.nav';

function projectName(run: ResearchRunSummary) {
  return run.report.brief.brandName || run.siteTitle || run.input;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const ProjectsWorkspace: FC = () => {
  const fetch = useFetch();
  const loadRuns = useCallback(async () => {
    const response = await fetch('/research');
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.message || 'Could not load projects');
    return data as ResearchRunSummary[];
  }, [fetch]);
  const { data: runs = [], isLoading, error } = useSWR<ResearchRunSummary[]>(
    '/research',
    loadRuns,
    { revalidateOnFocus: false, revalidateOnReconnect: false, refreshWhenHidden: false }
  );

  return (
    <ResearchShell>
      <div className="mx-auto flex w-full max-w-[1450px] flex-col gap-[16px] p-[18px] mobile:p-[10px]">
        <header className="flex flex-wrap items-start justify-between gap-[10px]">
          <div>
            <h2 className="text-[32px] font-[650] leading-[1.1] mobile:text-[26px]">Projects</h2>
            <p className="mt-[5px] max-w-[760px] text-[13px] leading-[1.5] text-textItemBlur">
              Every research scan is a project: its videos, formats and scripts stay together here.
            </p>
          </div>
          <a href="/research" className="rounded-[7px] bg-btnPrimary px-[10px] py-[7px] text-[12px] font-[600] text-white">
            + New research project
          </a>
        </header>

        {error && (
          <div className="rounded-[10px] border border-red-500/30 bg-red-950/30 p-[12px] text-[13px] text-red-200">
            {error instanceof Error ? error.message : 'Could not load projects.'}
          </div>
        )}
        {isLoading && <div className="text-[13px] text-textItemBlur">Loading projects…</div>}

        {!isLoading && !error && runs.length === 0 && (
          <div className="rounded-[14px] border border-blockSeparator bg-newBgLineColor p-[22px] text-[13px] text-textItemBlur">
            No projects yet. Run a niche or competitor scan to start your first research project.
            <div className="mt-[10px]">
              <a href="/research" className="rounded-[8px] bg-btnPrimary px-[11px] py-[7px] text-[12px] font-[600] text-white">Start a project →</a>
            </div>
          </div>
        )}

        <div className="grid gap-[12px] md:grid-cols-2 xl:grid-cols-3">
          {runs.map((run) => {
            const name = projectName(run);
            const videos = run.report.outliers?.length || 0;
            const formats = run.report.provenFormats?.length || 0;
            const scripts = run.scripts?.length || 0;
            return (
              <article key={run.id} className="flex flex-col rounded-[13px] border border-blockSeparator bg-newBgLineColor p-[15px]">
                <div className="flex items-start justify-between gap-[8px]">
                  <div className="min-w-0">
                    <h3 className="truncate text-[17px] font-[600]">{name}</h3>
                    <div className="mt-[3px] text-[11px] text-textItemBlur">{formatDate(run.createdAt)}</div>
                  </div>
                  <span className="rounded-full bg-newTableHeader px-[8px] py-[3px] text-[9px] text-textItemBlur">Research</span>
                </div>
                <p className="mt-[9px] line-clamp-3 min-h-[42px] text-[12px] leading-[1.5] text-textItemBlur">{run.niche}</p>
                <div className="mt-[11px] grid grid-cols-3 gap-[5px]">
                  {[
                    ['Outliers', videos],
                    ['Formats', formats],
                    ['Scripts', scripts],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-[8px] bg-newTableHeader px-[7px] py-[6px]">
                      <div className="text-[14px] font-[650] tabular-nums">{value}</div>
                      <div className="text-[9px] text-textItemBlur">{label}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-[12px] flex flex-wrap gap-[6px]">
                  <a href={`/research?run=${run.id}`} className="rounded-[7px] bg-btnPrimary px-[10px] py-[7px] text-[11px] font-[600] text-white">
                    Open project
                  </a>
                  <a href="/create" className="rounded-[7px] border border-blockSeparator px-[10px] py-[7px] text-[11px] text-textItemBlur hover:text-newTextColor">
                    Scripts
                  </a>
                  <a href="/videos" className="rounded-[7px] border border-blockSeparator px-[10px] py-[7px] text-[11px] text-textItemBlur hover:text-newTextColor">
                    Videos
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </ResearchShell>
  );
};
