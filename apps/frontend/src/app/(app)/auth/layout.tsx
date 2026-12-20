// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { getT } from '@postitza/react/translation/get.translation.service.backend';

export const dynamic = 'force-dynamic';
import { ReactNode } from 'react';
import loadDynamic from 'next/dynamic';
import { AttributionComponent } from '@postitza/frontend/components/auth/attribution.component';
import { LogoTextComponent } from '@postitza/frontend/components/ui/logo-text.component';
import { MantineWrapper } from '@postitza/react/helpers/mantine.wrapper';
import { Toaster } from '@postitza/react/toaster/toaster';
import { Support } from '@postitza/frontend/components/layout/support';
const ReturnUrlComponent = loadDynamic(() => import('./return.url.component'));
export default async function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  const t = await getT();

  return (
    <MantineWrapper>
      <Toaster />
      <div className="bg-[#0E0E0E] flex flex-1 p-[12px] gap-[12px] min-h-screen w-screen text-white">
        {/*<style>{`html, body {overflow-x: hidden;}`}</style>*/}
        <ReturnUrlComponent />
        <AttributionComponent />
        <div className="flex flex-col py-[40px] px-[20px] flex-1 lg:w-[600px] lg:flex-none rounded-[12px] text-white p-[12px] bg-[#1A1919]">
          <div className="w-full max-w-[440px] mx-auto justify-center gap-[20px] h-full flex flex-col text-white">
            <LogoTextComponent />
            <div className="flex">{children}</div>
          </div>
        </div>
        <div className="text-[36px] flex-1 pt-[88px] hidden lg:flex flex-col items-center">
          <div className="text-center max-w-[560px] leading-[1.3]">
            Schedule posts to Instagram, TikTok, Facebook, YouTube and
            Pinterest.
            <br />
            <span className="text-[24px] opacity-70">
              Built in South Africa, priced in rand.
            </span>
          </div>
        </div>
      </div>
      <Support />
    </MantineWrapper>
  );
}
