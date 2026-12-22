// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { FC, ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';

type IdeasTab = {
  href: string;
  label: string;
  paths: string[];
  icon: ReactNode;
};

const IDEAS_TABS: IdeasTab[] = [
  {
    href: '/videos',
    label: 'Discover',
    paths: ['/videos', '/research', '/channels'],
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" strokeWidth="1.8" />
        <path d="M10 9.2V14.8L15 12L10 9.2Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    href: '/library',
    label: 'Library',
    paths: ['/library', '/hooks'],
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6 4.5h12a1 1 0 0 1 1 1V20l-7-4.4L5 20V5.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    href: '/create',
    label: 'Create',
    paths: ['/create'],
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4.5 19.5l4.2-1.1L19.8 7.3a2.1 2.1 0 0 0-3-3L5.7 15.4 4.5 19.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M14.6 6.5l3 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    href: '/projects',
    label: 'Projects',
    paths: ['/projects'],
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-9Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    ),
  },
];

function isActive(pathname: string, tab: IdeasTab) {
  return tab.paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

const IdeasTabLink: FC<{ tab: IdeasTab; pathname: string; compact?: boolean }> = ({
  tab,
  pathname,
  compact = false,
}) => (
  <Link
    href={tab.href}
    aria-current={isActive(pathname, tab) ? 'page' : undefined}
    className={clsx(
      'flex items-center gap-[9px] whitespace-nowrap rounded-[8px] px-[10px] py-[8px] text-[12px] font-[500] transition-colors',
      isActive(pathname, tab)
        ? 'bg-newTableHeader text-newTextColor'
        : 'text-textItemBlur hover:bg-newTableHeader/60 hover:text-newTextColor'
    )}
  >
    <span className={compact ? 'hidden sm:block' : 'block'}>{tab.icon}</span>
    {tab.label}
  </Link>
);

export const ResearchShell: FC<{ children: ReactNode }> = ({ children }) => {
  const pathname = usePathname();

  return (
    <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden bg-newBgColorInner">
      <aside className="hidden w-[160px] shrink-0 flex-col border-r border-blockSeparator px-[10px] pb-[18px] pt-[20px] lg:flex">
        <div className="px-[10px] pb-[5px] text-[11px] font-[600] text-textItemBlur">Ideas</div>
        <div className="flex flex-col gap-[2px]">
          {IDEAS_TABS.map((tab) => (
            <IdeasTabLink key={tab.href} tab={tab} pathname={pathname} />
          ))}
        </div>
      </aside>

      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <nav
          aria-label="Ideas tools"
          className="flex gap-[3px] overflow-x-auto border-b border-blockSeparator px-[14px] py-[7px] lg:hidden"
        >
          {IDEAS_TABS.map((tab) => (
            <IdeasTabLink key={tab.href} tab={tab} pathname={pathname} compact />
          ))}
        </nav>
        {children}
      </div>
    </div>
  );
};
