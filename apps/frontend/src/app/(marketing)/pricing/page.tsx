// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
// Dedicated pricing page. The landing page carries a short version of the same
// section; this page repeats it without its own intro so the h1 stands alone.
import type { Metadata } from 'next';
import Header from '@postitza/frontend/components/marketing/Header';
import Pricing from '@postitza/frontend/components/marketing/Pricing';
import FaqSection from '@postitza/frontend/components/marketing/Faq';
import Footer from '@postitza/frontend/components/marketing/Footer';
import { FAQS } from '@postitza/frontend/components/marketing/data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pricing — PostitZA',
  description:
    'PostitZA plans in South African rand, paid one period at a time through Yoco. Prices include VAT, no card is kept on file and nothing renews automatically.',
};

export default function PricingPage() {
  return (
    <>
      <Header />
      <main className="font-dm">
        <div className="flex flex-col items-center max-w-[1440px] mx-auto overflow-hidden">
          <section className="pb-0 pt-[106px] sm:pb-0 sm:pt-[147px]">
            <h1 className="max-w-[860px]">
              Pricing in rand, built for publishing here
            </h1>
            <p className="mt-6 max-w-[680px] text-center text-[18px] font-normal leading-[23.44px] text-[#d1d1d1] sm:text-[22px] sm:leading-[28.64px]">
              Seven channels, one calendar, one payment per period. Every price
              includes VAT and is charged in ZAR through Yoco — no card stays on
              file and nothing renews on its own.
            </p>
          </section>
          <Pricing showIntro={false} />
          <FaqSection faqs={FAQS} />
        </div>
        <Footer />
      </main>
    </>
  );
}
