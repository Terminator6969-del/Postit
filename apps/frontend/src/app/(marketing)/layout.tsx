// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@postitza/frontend/components/marketing/marketing.css';
import { Support } from '@postitza/frontend/components/layout/support';
import { cookies, headers } from 'next/headers';
import { CURRENCY_COOKIE, resolveDisplayCurrency } from '@postitza/nestjs-libraries/services/payment/display.currency';
import { CurrencyProvider } from '@postitza/frontend/components/layout/currency.context';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Postit — Social media scheduling, built in South Africa',
  description:
    'Postit is a social media scheduler built in South Africa. Plan, schedule and publish to Instagram, TikTok, Facebook, YouTube and Pinterest from one calendar.',
  icons: { icon: '/postit-icon.png?v=5', shortcut: '/postit-icon.png?v=5' },
};

export default async function MarketingLayout({ children }: { children: ReactNode }) {
  const [cookieStore, requestHeaders] = await Promise.all([cookies(), headers()]);
  const initialCurrency = resolveDisplayCurrency(
    cookieStore.get(CURRENCY_COOKIE)?.value,
    requestHeaders.get('cf-ipcountry') || requestHeaders.get('x-vercel-ip-country'),
    requestHeaders.get('accept-language')
  );
  return (
    <html lang="en">
      <body className="bg-[#0e0e0e] text-white antialiased">
        <CurrencyProvider initialCurrency={initialCurrency}>
          {children}
          <Support />
        </CurrencyProvider>
      </body>
    </html>
  );
}
