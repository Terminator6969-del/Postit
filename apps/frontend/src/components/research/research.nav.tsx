// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';

const RESEARCH_TABS = [
  { href: '/research', label: 'Research' },
  { href: '/videos', label: 'Videos' },
  { href: '/channels', label: 'Channels' },
  { href: '/hooks', label: 'Hooks' },
];

export const ResearchNav = () => {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Research tools"
      className="flex w-fit max-w-full flex-wrap items-center gap-[3px] rounded-[10px] border border-blockSeparator bg-newBgLineColor p-[3px]"
    >
      {RESEARCH_TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={clsx(
              'rounded-[7px] px-[12px] py-[6px] text-[12px] font-[600] transition-colors',
              active
                ? 'bg-btnPrimary text-white'
                : 'text-textItemBlur hover:bg-newTableHeader hover:text-newTextColor'
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
};
