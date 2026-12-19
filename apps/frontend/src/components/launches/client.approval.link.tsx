// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useEffect, useState } from 'react';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { useModals } from '@postitza/frontend/components/layout/new-modal';
import { useToaster } from '@postitza/react/toaster/toaster';
import { fromUtc } from '@postitza/frontend/components/layout/set.timezone';
import { useUser } from '@postitza/frontend/components/layout/user.context';

type ApprovalLink = { url: string; expiresAt: string };

const ClientApprovalLinkModal: FC = () => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const [link, setLink] = useState<ApprovalLink | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const response = await fetch('/posts/approval-link');
        const data = await response.json();
        if (!response.ok) {
          throw new Error(
            data?.message ||
              t(
                'client_approval_link_failed',
                'Could not create a client approval link.'
              )
          );
        }
        if (alive) setLink(data);
      } catch (err: any) {
        if (alive) {
          setError(
            err?.message ||
              t(
                'client_approval_link_failed',
                'Could not create a client approval link.'
              )
          );
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [fetch, t]);

  const copy = useCallback(async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
      toaster.show(t('client_approval_link_copied', 'Approval link copied'));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toaster.show(
        t(
          'client_approval_link_copy_failed',
          'Could not copy automatically — select the link and copy it.'
        ),
        'warning'
      );
    }
  }, [link, t, toaster]);

  if (error) {
    return <div className="text-[14px] text-[#FF6B6B]">{error}</div>;
  }
  if (!link) {
    return (
      <div className="text-[14px] text-textItemBlur">
        {t('client_approval_link_loading', 'Creating your review link…')}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[14px] text-[14px]">
      <p className="text-textItemBlur">
        {t(
          'client_approval_link_help',
          'Send this link to your client. They can review upcoming drafts and scheduled posts, then approve them or request changes — no Postit login needed.'
        )}
      </p>
      <div className="flex gap-[8px]">
        <input
          readOnly
          value={link.url}
          onFocus={(event) => event.currentTarget.select()}
          className="min-w-0 flex-1 rounded-[8px] border border-newColColor bg-input px-[10px] py-[10px] text-[12px] text-textColor"
        />
        <button
          type="button"
          onClick={copy}
          className="shrink-0 rounded-[8px] bg-btnPrimary px-[14px] text-[13px] font-[600] text-white"
        >
          {copied
            ? t('copied', 'Copied')
            : t('copy_link', 'Copy link')}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-[12px] text-[12px] text-textItemBlur">
        <span>
          {t('client_approval_link_expires', 'Link expires {{date}}.', {
            date: fromUtc(link.expiresAt).format('D MMM YYYY'),
          })}
        </span>
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-textColor"
        >
          {t('client_approval_link_open', 'Open review page')}
        </a>
      </div>
      <div className="rounded-[8px] border border-newColColor p-[10px] text-[12px] text-textItemBlur">
        {t(
          'client_approval_link_scope',
          'The link shows upcoming draft and scheduled posts for this workspace only. Anyone with the link can record a decision, so send it only to people you trust.'
        )}
      </div>
    </div>
  );
};

export const ClientApprovalLink: FC = () => {
  const t = useT();
  const user = useUser();
  const modal = useModals();
  const openLink = useCallback(() => {
    modal.openModal({
      title: t('client_approval_link', 'Client approval link'),
      size: 'min(92vw, 720px)',
      classNames: {
        modal: 'w-[min(92vw,720px)] max-w-[720px] text-textColor',
      },
      children: <ClientApprovalLinkModal />,
    });
  }, [modal, t]);

  if (!user?.tier?.client_approvals) return null;

  return (
    <button
      type="button"
      onClick={openLink}
      className="rounded-[8px] border border-newColColor px-[12px] py-[6px] text-[12px] text-textItemBlur hover:border-btnPrimary hover:text-textColor"
    >
      {t('client_approvals', 'Client approvals')}
    </button>
  );
};
