'use client';

import { FC } from 'react';
import { useChatContext } from '@copilotkit/react-ui';
import { useT } from '@postitza/react/translation/get.transation.service.client';

// CopilotPopup renders its Button inside its own ChatContext provider, so
// this pill can toggle the existing composer assistant without a second chat.
export const AgentPopupButton: FC = () => {
  const { open, setOpen } = useChatContext();
  const t = useT();

  return (
    <button
      type="button"
      onClick={() => setOpen(!open)}
      aria-label={open ? 'Close Postit agent' : 'Open Postit agent'}
      aria-expanded={open}
      title={t('postit_agent', 'Postit Agent')}
      className="flex h-[44px] items-center gap-[8px] rounded-full border border-white/20 bg-btnPrimary px-[16px] text-[14px] font-[600] text-white shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition hover:brightness-110"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M12 2.75l1.85 5.4 5.4 1.85-5.4 1.85L12 17.25l-1.85-5.4-5.4-1.85 5.4-1.85L12 2.75Z"
          fill="currentColor"
        />
        <path
          d="M19 15.5l.8 2.3 2.3.8-2.3.8-.8 2.3-.8-2.3-2.3-.8 2.3-.8.8-2.3Z"
          fill="currentColor"
        />
      </svg>
      {t('agent', 'Agent')}
    </button>
  );
};
