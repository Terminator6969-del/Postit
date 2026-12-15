// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import type { Metadata } from 'next';
import Link from 'next/link';
import Header from '@postitza/frontend/components/marketing/Header';
import Footer from '@postitza/frontend/components/marketing/Footer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'How to connect Instagram — Postit',
  description:
    'Connect Instagram to Postit in two steps: switch to a free professional account, then log in with Instagram.',
};

const stepClass = 'mt-[36px] text-[22px] font-semibold text-white';
const bodyClass = 'mt-[10px] text-[16px] leading-[26px] text-[#d1d1d1]';
const listClass =
  'mt-[10px] list-disc pl-[22px] text-[16px] leading-[26px] text-[#d1d1d1] space-y-[6px]';

export default function InstagramHelpPage() {
  return (
    <>
      <Header />
      <main className="font-dm">
        <div className="max-w-[820px] mx-auto px-[24px] pt-[140px] pb-[90px]">
          <p className="text-[13px] uppercase tracking-[0.12em] text-white/50">
            Setup guide
          </p>
          <h1 className="mt-[10px] text-[36px] font-bold leading-[1.15] text-white sm:text-[44px]">
            Connecting Instagram to Postit
          </h1>
          <p className="mt-[18px] text-[18px] leading-[28px] text-[#d1d1d1]">
            Two steps, about two minutes. Postit uses Meta&apos;s{' '}
            <strong>Unified Login</strong>, so you log in with Instagram (or
            Facebook) inside Postit — <strong>no Facebook Page and no Facebook
            account is required</strong>. Both Business and Creator accounts
            work the same way; you never have to pick or switch between them.
          </p>

          <h2 className={stepClass}>1. Make sure your Instagram account is professional</h2>
          <ul className={listClass}>
            <li>
              <strong>Already on Business or Creator? Skip to step 2.</strong>{' '}
              Meta&apos;s publishing API works for both, identically.
            </li>
            <li>
              To switch: open your profile → menu (☰) →{' '}
              <strong>Settings and activity</strong> →{' '}
              <strong>Account type and tools</strong> →{' '}
              <strong>Switch to professional account</strong> → choose{' '}
              <strong>Business</strong> or <strong>Creator</strong>.
            </li>
            <li>
              It is free, keeps your followers, posts and messages, and you can
              switch back to personal at any time.
            </li>
          </ul>

          <h2 className={stepClass}>2. Connect it in Postit</h2>
          <ul className={listClass}>
            <li>
              Open your calendar and click <strong>Add Channel → Instagram</strong>.
            </li>
            <li>
              On Meta&apos;s screen, log in with your <strong>Instagram</strong>{' '}
              account (or Facebook, if you prefer).
            </li>
            <li>
              Choose your <strong>business portfolio</strong> and the{' '}
              <strong>Instagram account</strong> you want Postit to post from,
              then allow access.
            </li>
            <li>
              You are returned to Postit with the account connected — one shared
              account is connected automatically. If you share several, pick the
              one to use and save.
            </li>
          </ul>

          <h2 className={stepClass}>Why does Instagram need a professional account?</h2>
          <p className={bodyClass}>
            Publishing automatically on your behalf is an action Meta only
            allows for professional accounts — Business or Creator. There is no
            way around it for any scheduling tool, not just Postit. Switching is
            free and takes about a minute.
          </p>

          <h2 className={stepClass}>What is a “business portfolio”?</h2>
          <p className={bodyClass}>
            It is Meta&apos;s own container for your assets, and every
            Instagram professional account already has one. Nothing to buy or
            set up — if Meta offers to create one during login, accept, or make
            one free at{' '}
            <code className="rounded bg-white/10 px-[6px] py-[2px]">
              business.facebook.com
            </code>
            . You do not need a Facebook Page.
          </p>

          <h2 className={stepClass}>Do I need a Facebook Page?</h2>
          <p className={bodyClass}>
            No. Instagram connects through Unified Login without a Page. If you
            also want to post to a Facebook Page, connect <strong>Facebook</strong>{' '}
            as a separate channel — that one does use your Facebook Page.
          </p>

          <h2 className={stepClass}>I don&apos;t want to change my personal account</h2>
          <p className={bodyClass}>
            Personal accounts cannot publish through Meta&apos;s API, so they
            can&apos;t be scheduled automatically. A manual “publish reminder”
            mode — we remind you with the caption and media ready to paste into
            Instagram — is on our list for a future update; tell us if you need
            it.
          </p>

          <div className="mt-[40px] flex flex-wrap gap-[12px]">
            <Link
              href="/auth"
              className="rounded-[10px] bg-white px-[22px] py-[12px] text-[15px] font-semibold text-[#0e0e0e]"
            >
              Start connecting
            </Link>
            <Link
              href="/pricing"
              className="rounded-[10px] border border-white/20 px-[22px] py-[12px] text-[15px] font-semibold text-white"
            >
              See plans
            </Link>
          </div>
        </div>
        <Footer />
      </main>
    </>
  );
}
