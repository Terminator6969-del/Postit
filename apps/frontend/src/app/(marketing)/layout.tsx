// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@postitza/frontend/components/marketing/marketing.css';
import { SupportBot } from '@postitza/frontend/components/layout/support-bot.component';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Postit — Social media scheduling, built in South Africa',
  description:
    'Postit is a social media scheduler built in South Africa. Plan, schedule and publish to Instagram, TikTok, Facebook, YouTube and Pinterest from one calendar.',
  icons: { icon: '/postit-icon.png?v=4', shortcut: '/postit-icon.png?v=4' },
};

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#0e0e0e] text-white antialiased">
        {children}
        <SupportBot />
      </body>
    </html>
  );
}
