// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useMemo, useRef, useState } from 'react';
import dayjs from 'dayjs';
import clsx from 'clsx';
import { useCalendar } from '@postitza/frontend/components/launches/calendar.context';
import { useModals } from '@postitza/frontend/components/layout/new-modal';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { useToaster } from '@postitza/react/toaster/toaster';
import { parseBulkDraftCsv } from './bulk.draft.parse';
import { useUser } from '@postitza/frontend/components/layout/user.context';

type ChannelOption = {
  id: string;
  name?: string;
  identifier: string;
};

const BulkDraftModal: FC<{
  activeChannels: ChannelOption[];
  onClose: () => void;
  onCreated: () => void;
}> = ({ activeChannels, onClose, onCreated }) => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const fileRef = useRef<HTMLInputElement>(null);
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [selectedChannels, setSelectedChannels] = useState<string[]>(() =>
    activeChannels.map((channel) => channel.id)
  );
  const [creating, setCreating] = useState(false);
  const parsed = useMemo(() => parseBulkDraftCsv(csv), [csv]);
  const totalDrafts = parsed.rows.length * selectedChannels.length;
  const tooMany = totalDrafts > 250;
  const canImport =
    parsed.rows.length > 0 &&
    parsed.errors.length === 0 &&
    selectedChannels.length > 0 &&
    !tooMany &&
    !creating;

  const toggleChannel = useCallback((id: string) => {
    setSelectedChannels((current) =>
      current.includes(id)
        ? current.filter((channel) => channel !== id)
        : [...current, id]
    );
  }, []);

  const readFile = useCallback((file?: File) => {
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setCsv(String(reader.result || ''));
    reader.onerror = () => setCsv('');
    reader.readAsText(file);
  }, []);

  const downloadTemplate = useCallback(() => {
    const date = dayjs().add(1, 'day').format('YYYY-MM-DD');
    const template = [
      'date,time,content',
      `${date},09:00,"Your first post caption — replace this example."`,
      `${date},17:00,"A second post for later that day."`,
    ].join('\n');
    const url = URL.createObjectURL(
      new Blob([template], { type: 'text/csv;charset=utf-8' })
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'postit-bulk-drafts-template.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const importDrafts = useCallback(async () => {
    if (!canImport) return;
    setCreating(true);
    try {
      const response = await fetch('/posts/bulk-drafts', {
        method: 'POST',
        body: JSON.stringify({
          posts: parsed.rows.map((row) => ({
            content: row.content,
            date: row.dateTime,
          })),
          channelIds: selectedChannels,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data?.message ||
            t('bulk_upload_failed', 'Could not import the drafts. Try again.')
        );
      }
      toaster.show(
        t(
          'bulk_upload_success',
          '{{count}} drafts added to your calendar. Review them before scheduling.',
          { count: data.created }
        )
      );
      onCreated();
    } catch (error: any) {
      toaster.show(
        error?.message ||
          t('bulk_upload_failed', 'Could not import the drafts. Try again.'),
        'warning'
      );
    } finally {
      setCreating(false);
    }
  }, [canImport, fetch, onCreated, parsed.rows, selectedChannels, t, toaster]);

  return (
    <div className="flex max-h-[80vh] w-full flex-col gap-[14px] overflow-y-auto pe-[4px]">
      <p className="text-[14px] text-textItemBlur">
        {t(
          'bulk_upload_intro',
          'Import a CSV of posts into your calendar as drafts. Nothing is published until you review and schedule it.'
        )}
      </p>
      <div className="flex flex-wrap items-center gap-[8px]">
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv,text/plain"
          className="hidden"
          onChange={(event) => {
            readFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="rounded-[8px] border border-newColColor px-[12px] py-[8px] text-[12px] hover:border-btnPrimary"
        >
          {t('bulk_upload_choose_file', 'Choose CSV file')}
        </button>
        <button
          type="button"
          onClick={downloadTemplate}
          className="rounded-[8px] border border-newColColor px-[12px] py-[8px] text-[12px] hover:border-btnPrimary"
        >
          {t('bulk_upload_template', 'Download template')}
        </button>
        {fileName && (
          <span className="text-[12px] text-textItemBlur">{fileName}</span>
        )}
      </div>
      <div className="text-[12px] text-textItemBlur">
        {t(
          'bulk_upload_columns',
          'Columns: date (YYYY-MM-DD), optional time (HH:mm, default 09:00), content. Put quotes around captions that contain commas.'
        )}
      </div>
      <textarea
        value={csv}
        onChange={(event) => setCsv(event.target.value)}
        rows={7}
        spellCheck={false}
        placeholder={
          'date,time,content\n2026-12-22,09:00,"Your post caption here"\n2026-12-23,14:30,"Another post for the next day"'
        }
        className="w-full resize-y rounded-[4px] border border-fifth bg-input p-[12px] font-mono text-[12px] leading-[19px] text-inputText placeholder-inputText outline-none focus:border-btnPrimary"
      />

      {parsed.errors.length > 0 && (
        <div className="rounded-[8px] border border-[#7A3E1B] bg-[#2A1D13] p-[10px] text-[12px] leading-[18px] text-[#FFAC30]">
          {parsed.errors.slice(0, 5).map((error, index) => (
            <div key={index}>• {error}</div>
          ))}
          {parsed.errors.length > 5 && (
            <div>+ {parsed.errors.length - 5} more issues</div>
          )}
        </div>
      )}

      {parsed.rows.length > 0 && parsed.errors.length === 0 && (
        <div className="flex flex-col gap-[8px]">
          <div className="text-[13px] font-[600]">
            {t('bulk_upload_preview', 'Preview — {{count}} rows', {
              count: parsed.rows.length,
            })}
          </div>
          <div className="flex flex-col gap-[6px]">
            {parsed.rows.slice(0, 3).map((row, index) => (
              <div
                key={`${row.dateTime}-${index}`}
                className="rounded-[8px] border border-newColColor p-[10px] text-[12px]"
              >
                <div className="text-textItemBlur">
                  {dayjs(row.dateTime).format('ddd D MMM YYYY · HH:mm')}
                </div>
                <div className="mt-[3px] text-[13px]">{row.content}</div>
              </div>
            ))}
            {parsed.rows.length > 3 && (
              <div className="text-[12px] text-textItemBlur">
                + {parsed.rows.length - 3} more rows
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-[8px]">
        <div className="text-[14px]">
          {t('bulk_upload_channels', 'Create these drafts for')}
        </div>
        <div className="flex flex-wrap gap-[8px]">
          {activeChannels.map((channel) => (
            <button
              type="button"
              key={channel.id}
              onClick={() => toggleChannel(channel.id)}
              className={clsx(
                'rounded-[8px] border px-[12px] py-[6px] text-[13px]',
                selectedChannels.includes(channel.id)
                  ? 'border-btnPrimary bg-btnPrimary text-white'
                  : 'border-newColColor hover:border-btnPrimary'
              )}
            >
              {channel.name || channel.identifier}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-[12px]">
        <div className="text-[12px] text-textItemBlur">
          {parsed.rows.length > 0 &&
            (tooMany
              ? t(
                  'bulk_upload_too_many',
                  '{{total}} drafts is over the 250 limit for one import.',
                  { total: totalDrafts }
                )
              : t(
                  'bulk_upload_total',
                  '{{rows}} rows × {{channels}} channels = {{total}} drafts',
                  {
                    rows: parsed.rows.length,
                    channels: selectedChannels.length,
                    total: totalDrafts,
                  }
                ))}
        </div>
        <div className="flex items-center gap-[8px]">
          <button
            type="button"
            onClick={onClose}
            disabled={creating}
            className="rounded-[8px] border border-newColColor px-[16px] py-[9px] text-[13px] disabled:opacity-50"
          >
            {t('cancel', 'Cancel')}
          </button>
          <button
            type="button"
            onClick={importDrafts}
            disabled={!canImport}
            className="rounded-[8px] bg-btnPrimary px-[16px] py-[9px] text-[13px] font-[600] text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {creating
              ? t('bulk_upload_importing', 'Adding drafts…')
              : t('bulk_upload_import', 'Add {{count}} drafts', {
                  count: totalDrafts,
                })}
          </button>
        </div>
      </div>
    </div>
  );
};

export const BulkDraftUpload: FC = () => {
  const t = useT();
  const user = useUser();
  const modal = useModals();
  const { integrations, reloadCalendarView } = useCalendar();
  const activeChannels = useMemo(
    () => integrations.filter((integration) => !integration.disabled),
    [integrations]
  );
  const openUpload = useCallback(() => {
    modal.openModal({
      title: t('bulk_upload', 'Bulk upload'),
      size: 'min(92vw, 860px)',
      classNames: {
        modal: 'w-[min(92vw,860px)] max-w-[860px] text-textColor',
      },
      children: (
        <BulkDraftModal
          activeChannels={activeChannels}
          onClose={() => modal.closeAll()}
          onCreated={() => {
            reloadCalendarView();
            modal.closeAll();
          }}
        />
      ),
    });
  }, [activeChannels, modal, reloadCalendarView, t]);

  if (!user?.tier?.bulk_upload || !activeChannels.length) return null;

  return (
    <button
      type="button"
      onClick={openUpload}
      className="rounded-[8px] border border-newColColor px-[12px] py-[6px] text-[12px] text-textItemBlur hover:border-btnPrimary hover:text-textColor"
    >
      {t('bulk_upload', 'Bulk upload')}
    </button>
  );
};
