// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { SentryComponent } from '@postitza/frontend/components/layout/sentry.component';

export const dynamic = 'force-dynamic';
import '../global.scss';
import 'react-tooltip/dist/react-tooltip.css';
import '@copilotkit/react-ui/styles.css';
import LayoutContext from '@postitza/frontend/components/layout/layout.context';
import { ReactNode } from 'react';
import { jakartaSans } from '@postitza/frontend/fonts/plus-jakarta-sans/plus.jakarta.sans.font';
import PlausibleProvider from 'next-plausible';
import clsx from 'clsx';
import { VariableContextComponent } from '@postitza/react/helpers/variable.context';
import { Fragment } from 'react';
import UtmSaver from '@postitza/helpers/utils/utm.saver';
import { DubAnalytics } from '@postitza/frontend/components/layout/dubAnalytics';
import { FacebookComponent } from '@postitza/frontend/components/layout/facebook.component';
import { GoogleTagManagerComponent } from '@postitza/frontend/components/layout/gtm.component';
import { cookies, headers } from 'next/headers';
import { CURRENCY_COOKIE, resolveDisplayCurrency } from '@postitza/nestjs-libraries/services/payment/display.currency';
import { CurrencyProvider } from '@postitza/frontend/components/layout/currency.context';
import {
  cookieName,
  fallbackLng,
} from '@postitza/react/translation/i18n.config';
import { HtmlComponent } from '@postitza/frontend/components/layout/html.component';
import Script from 'next/script';
import { ChangeDirClient } from '@postitza/frontend/components/new-layout/change.dir.client';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const language = cookieStore.get(cookieName)?.value || fallbackLng;
  const requestHeaders = await headers();
  const initialCurrency = resolveDisplayCurrency(
    cookieStore.get(CURRENCY_COOKIE)?.value,
    requestHeaders.get('cf-ipcountry') || requestHeaders.get('x-vercel-ip-country'),
    requestHeaders.get('accept-language')
  );
  const plausibleDomain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
  const Plausible = !!plausibleDomain ? PlausibleProvider : Fragment;
  return (
    <html>
      <head>
        <link rel="icon" type="image/png" href="/postit-icon.png?v=5" sizes="512x512" />
        {!!process.env.DATAFAST_WEBSITE_ID && (
          <Script
            data-website-id={process.env.DATAFAST_WEBSITE_ID}
            data-domain="postitza.com"
            src="https://datafa.st/js/script.js"
            strategy="afterInteractive"
          />
        )}
      </head>
      <ChangeDirClient />
      <body
        className={clsx(jakartaSans.className, 'dark text-primary !bg-primary')}
      >
        <VariableContextComponent
          storageProvider={
            process.env.STORAGE_PROVIDER! as 'local' | 'cloudflare'
          }
          environment={process.env.NODE_ENV!}
          backendUrl={process.env.NEXT_PUBLIC_BACKEND_URL!}
          plontoKey={process.env.NEXT_PUBLIC_POLOTNO!}
          stripeClient=""
          isChatBase={!!process.env.CHATBASE_TOKEN}
          billingEnabled={!!process.env.BILLING_ENABLED}
          discordUrl={process.env.NEXT_PUBLIC_DISCORD_SUPPORT!}
          frontEndUrl={process.env.FRONTEND_URL!}
          isGeneral={!!process.env.IS_GENERAL}
          genericOauth={process.env.POSTITZA_GENERIC_OAUTH === 'true'}
          oauthLogoUrl={process.env.NEXT_PUBLIC_POSTITZA_OAUTH_LOGO_URL!}
          oauthDisplayName={process.env.NEXT_PUBLIC_POSTITZA_OAUTH_DISPLAY_NAME!}
          googleAuthEnabled={!!process.env.YOUTUBE_CLIENT_ID}
          uploadDirectory={process.env.NEXT_PUBLIC_UPLOAD_STATIC_DIRECTORY!}
          cloudflareUrl={process.env.CLOUDFLARE_BUCKET_URL || ''}
          mainUrl={process.env.MAIN_URL || ''}
          mcpUrl={process.env.MCP_URL}
          dub={false}
          facebookPixel={process.env.NEXT_PUBLIC_FACEBOOK_PIXEL!}
          telegramBotName={process.env.TELEGRAM_BOT_NAME!}
          neynarClientId={process.env.NEYNAR_CLIENT_ID!}
          appleClientId={process.env.APPLE_CLIENT_ID!}
          isSecured={!process.env.NOT_SECURED}
          disableImageCompression={!!process.env.DISABLE_IMAGE_COMPRESSION}
          disableXAnalytics={!!process.env.DISABLE_X_ANALYTICS}
          sentryDsn={process.env.NEXT_PUBLIC_SENTRY_DSN!}
          extensionId={process.env.EXTENSION_ID || ''}
          googleAdsId={process.env.NEXT_PUBLIC_GTM_ID}
          googleAdsTrialTracking={process.env.NEXT_PUBLIC_TRACKING_TRIAL}
          language={language}
          recaptchaSiteKey={process.env.RECAPTCHA_SITE_KEY || ''}
          mediaProcessing={
            process.env.STORAGE_PROVIDER === 'cloudflare' &&
            !!process.env.RUNPOD_API_KEY &&
            !!process.env.RUNPOD_ENDPOINT_ID
          }
          transloadit={
            process.env.TRANSLOADIT_AUTH && process.env.TRANSLOADIT_TEMPLATE
              ? [
                  process.env.TRANSLOADIT_AUTH!,
                  process.env.TRANSLOADIT_TEMPLATE!,
                ]
              : []
          }
        >
          <CurrencyProvider initialCurrency={initialCurrency}>
          <SentryComponent>
            <HtmlComponent />
            <DubAnalytics />
            <FacebookComponent />
            <GoogleTagManagerComponent gtmId={process.env.NEXT_PUBLIC_GTM_ID} />
            <Plausible domain={plausibleDomain || 'localhost'}>
              <LayoutContext>
                <UtmSaver />
                {children}
              </LayoutContext>
            </Plausible>
          </SentryComponent>
          </CurrencyProvider>
        </VariableContextComponent>
      </body>
    </html>
  );
}
