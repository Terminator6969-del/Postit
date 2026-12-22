// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { FC, ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';

type ResearchTool = {
  href: string;
  label: string;
  icon: ReactNode;
};

const NAV_GROUPS: { label: string; items: ResearchTool[] }[] = [
  {
    label: 'Ideas',
    items: [
      {
        href: '/videos',
        label: 'Videos',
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
        icon: (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 4.5h12a1 1 0 0 1 1 1V20l-7-4.4L5 20V5.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
        ),
      },
      {
        href: '/research',
        label: 'Outlier Lab',
        icon: (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="10.6" cy="10.6" r="6.4" stroke="currentColor" strokeWidth="1.8" />
            <path d="M15.4 15.4L20.6 20.6M8 10.6H13.2M10.6 8V13.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        ),
      },
    ],
  },
  {
    label: 'Create',
    items: [
      {
        href: '/hooks',
        label: 'Hooks',
        icon: (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M13.2 2.8L5.6 13h5.2l-1 8.2L17.6 10h-5.2l.8-7.2Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
        ),
      },
    ],
  },
  {
    label: 'Configure',
    items: [
      {
        href: '/channels',
        label: 'Channels',
        icon: (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.8" />
            <path d="M3.5 19c.8-3 2.8-4.5 5.5-4.5s4.7 1.5 5.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="17" cy="9" r="2.2" stroke="currentColor" strokeWidth="1.6" />
            <path d="M16.8 14.8c1.8.1 3.1 1.1 3.7 3.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        ),
      },
    ],
  },
];

const ALL_TOOLS = NAV_GROUPS.flatMap((group) => group.items);

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

const ToolLink: FC<{ tool: ResearchTool; pathname: string; compact?: boolean }> = ({
  tool,
  pathname,
  compact = false,
}) => (
  <Link
    href={tool.href}
    aria-current={isActive(pathname, tool.href) ? 'page' : undefined}
    className={clsx(
      'flex items-center gap-[9px] whitespace-nowrap rounded-[8px] px-[10px] py-[8px] text-[12px] font-[500] transition-colors',
      isActive(pathname, tool.href)
        ? 'bg-newTableHeader text-newTextColor'
        : 'text-textItemBlur hover:bg-newTableHeader/60 hover:text-newTextColor'
    )}
  >
    <span className={compact ? 'hidden sm:block' : 'block'}>{tool.icon}</span>
    {tool.label}
  </Link>
);

export const ResearchShell: FC<{ children: ReactNode }> = ({ children }) => {
  const pathname = usePathname();

  return (
    <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden bg-newBgColorInner">
      <aside className="hidden w-[160px] shrink-0 flex-col border-r border-blockSeparator px-[10px] pb-[18px] pt-[20px] lg:flex">
        {NAV_GROUPS.map((group, groupIndex) => (
          <div key={group.label} className={groupIndex ? 'mt-[20px]' : ''}>
            <div className="px-[10px] text-[11px] font-[600] text-textItemBlur">{group.label}</div>
            <div className="mt-[5px] flex flex-col gap-[2px]">
              {group.items.map((tool) => (
                <ToolLink key={tool.href} tool={tool} pathname={pathname} />
              ))}
            </div>
          </div>
        ))}
      </aside>

      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <nav
          aria-label="Ideas tools"
          className="flex gap-[3px] overflow-x-auto border-b border-blockSeparator px-[14px] py-[7px] lg:hidden"
        >
          {ALL_TOOLS.map((tool) => (
            <ToolLink key={tool.href} tool={tool} pathname={pathname} compact />
          ))}
        </nav>
        {children}
      </div>
    </div>
  );
};
