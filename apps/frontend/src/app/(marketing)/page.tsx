// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
// Port of the cloned marketing site. The upstream version loads FAQs and
// testimonials from a Drizzle/Postgres table; this fork has no such table, so
// we use the static copy shipped in data.ts (the same fallback upstream uses).
import Header from '@postitza/frontend/components/marketing/Header';
import Hero from '@postitza/frontend/components/marketing/Hero';
import Pricing from '@postitza/frontend/components/marketing/Pricing';
import FaqSection from '@postitza/frontend/components/marketing/Faq';
import Footer from '@postitza/frontend/components/marketing/Footer';
import {
  AgenticGrid,
  Channels,
  CtaBanner,
  DemoVideo,
  Features,
  TrustedBy,
  WallOfLove,
  WhoIsFor,
} from '@postitza/frontend/components/marketing/Body';
import { FAQS } from '@postitza/frontend/components/marketing/data';

export const dynamic = 'force-dynamic';

export default function MarketingPage() {
  return (
    <>
      <Header />
      <main className="font-dm">
        <div className="flex flex-col items-center max-w-[1440px] mx-auto overflow-hidden">
          <Hero />
          <TrustedBy />
          <WhoIsFor />
          <DemoVideo />
          <AgenticGrid />
          <Features />
          <Channels />
          <Pricing />
          <CtaBanner />
          <WallOfLove />
          <FaqSection faqs={FAQS} />
        </div>
        <Footer />
      </main>
    </>
  );
}
