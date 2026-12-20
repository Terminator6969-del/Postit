// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { FC } from 'react';
import { useT } from '@postitza/react/translation/get.transation.service.client';

export const AgentBloubIcon: FC = () => (
  <img
    src="/agents/bloub-agent.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    width={26}
    height={26}
    className="h-[26px] w-[26px] object-contain"
  />
);

export const AgentBloubWorking: FC = () => {
  const t = useT();

  return (
    <span
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-[8px] py-[4px] text-[13px] text-textItemBlur"
    >
      <img
        src="/agents/bloub-working.webp"
        alt=""
        aria-hidden="true"
        draggable={false}
        width={36}
        height={36}
        className="h-[36px] w-[36px] shrink-0 animate-bounce motion-reduce:animate-none"
      />
      <span>{t('agent_working_hard', 'Working hard…')}</span>
    </span>
  );
};
