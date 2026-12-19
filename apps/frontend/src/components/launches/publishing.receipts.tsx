// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useEffect, useState } from 'react';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { useModals } from '@postitza/frontend/components/layout/new-modal';
import { fromUtc } from '@postitza/frontend/components/layout/set.timezone';
import clsx from 'clsx';

type Receipt = {
  id: string;
  state: 'PUBLISHED' | 'ERROR';
  excerpt: string;
  scheduledFor: string;
  updatedAt: string;
  releaseURL: string | null;
  error: string | null;
  integrationId: string | null;
  channel: string;
  provider: string;
  picture: string | null;
};

const PublishingReceiptsModal: FC = () => {
  const t = useT();
  const fetch = useFetch();
  const [receipts, setReceipts] = useState<Receipt[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const response = await fetch('/posts/receipts?days=30');
        const data = await response.json();
        if (!response.ok) {
          throw new Error(
            data?.message ||
              t('publishing_receipts_failed', 'Could not load your receipts.')
          );
        }
        if (alive) setReceipts(data.receipts || []);
      } catch (err: any) {
        if (alive) {
          setError(
            err?.message ||
              t('publishing_receipts_failed', 'Could not load your receipts.')
          );
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [fetch, t]);

  if (error) {
    return <div className="text-[14px] text-[#FF6B6B]">{error}</div>;
  }
  if (!receipts) {
    return (
      <div className="text-[14px] text-textItemBlur">
        {t('publishing_receipts_loading', 'Loading your receipts…')}
      </div>
    );
  }

  return (
    <div className="flex max-h-[80vh] w-full flex-col gap-[14px] overflow-y-auto pe-[4px]">
      <p className="text-[14px] text-textItemBlur">
        {t(
          'publishing_receipts_intro',
          'What went out over the last 30 days — and what needs your attention.'
        )}
      </p>
      {receipts.length === 0 ? (
        <div className="rounded-[10px] border border-newColColor p-[16px] text-[13px] text-textItemBlur">
          {t(
            'publishing_receipts_empty',
            'No publishing receipts yet. Once a scheduled post goes out or fails, its delivery status will show here.'
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-[10px]">
          {receipts.map((receipt) => {
            const ok = receipt.state === 'PUBLISHED';
            const hasSafeLink =
              !!receipt.releaseURL && /^https?:\/\//i.test(receipt.releaseURL);
            return (
              <div
                key={receipt.id}
                className="rounded-[10px] border border-newColColor p-[14px]"
              >
                <div className="flex flex-wrap items-center gap-x-[10px] gap-y-[4px] text-[12px]">
                  <span
                    className={clsx(
                      'rounded-full px-[8px] py-[2px] font-[600]',
                      ok
                        ? 'bg-[#143D2B] text-[#32D583]'
                        : 'bg-[#4A1F1F] text-[#FF6B6B]'
                    )}
                  >
                    {ok
                      ? t('published', 'Published')
                      : t('publishing_receipts_failed_badge', 'Failed')}
                  </span>
                  <span className="font-[600] text-textColor">
                    {receipt.channel}
                  </span>
                  <span className="text-textItemBlur">
                    {fromUtc(receipt.scheduledFor).format(
                      'ddd D MMM YYYY · HH:mm'
                    )}
                  </span>
                </div>
                {receipt.excerpt && (
                  <div className="mt-[8px] text-[13px] leading-[20px]">
                    {receipt.excerpt}
                  </div>
                )}
                {!ok && receipt.error && (
                  <div className="mt-[8px] rounded-[8px] bg-[#2B1818] p-[10px] text-[12px] text-[#FFB0B0]">
                    {receipt.error}
                  </div>
                )}
                {ok && hasSafeLink && (
                  <a
                    href={receipt.releaseURL!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-[8px] inline-block text-[12px] underline"
                  >
                    {t('publishing_receipts_view_post', 'View published post')}
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const PublishingReceipts: FC = () => {
  const t = useT();
  const modal = useModals();
  const openReceipts = useCallback(() => {
    modal.openModal({
      title: t('publishing_receipts', 'Publishing receipts'),
      size: 'min(92vw, 760px)',
      classNames: {
        modal: 'w-[min(92vw,760px)] max-w-[760px] text-textColor',
      },
      children: <PublishingReceiptsModal />,
    });
  }, [modal, t]);

  return (
    <button
      type="button"
      onClick={openReceipts}
      className="rounded-[8px] border border-newColColor px-[12px] py-[6px] text-[12px] text-textItemBlur hover:border-btnPrimary hover:text-textColor"
    >
      {t('publishing_receipts', 'Publishing receipts')}
    </button>
  );
};
