// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import type { Metadata } from 'next';
import Link from 'next/link';
import Header from '@postitza/frontend/components/marketing/Header';
import Footer from '@postitza/frontend/components/marketing/Footer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'How to connect Instagram — Postit',
  description:
    'Switch your Instagram account to professional, link it to a Facebook Page, and connect it to Postit in three steps.',
};

const stepClass =
  'mt-[36px] text-[22px] font-semibold text-white';
const bodyClass =
  'mt-[10px] text-[16px] leading-[26px] text-[#d1d1d1]';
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
            Instagram is owned by Meta, and Meta only lets scheduling tools
            publish through its API to an <strong>Instagram professional
            account</strong> (Business or Creator) that is linked to a Facebook
            Page. <strong>Both types work the same in Postit</strong> — you
            don't need a specific one, and you never have to switch between
            them. It is free, keeps your followers and posts, and can be
            switched back at any time. Here is the whole process — about five
            minutes.
          </p>

          <h2 className={stepClass}>1. Make sure your Instagram account is professional</h2>
          <ul className={listClass}>
            <li>
              <strong>Already on Business or Creator? Skip to step 2</strong> —
              both work identically here.
            </li>
            <li>
              To switch: open your profile → menu (☰) →{' '}
              <strong>Settings and activity</strong> →{' '}
              <strong>Account type and tools</strong> →{' '}
              <strong>Switch to professional account</strong> → choose{' '}
              <strong>Business</strong> or <strong>Creator</strong>.
            </li>
            <li>
              You do not lose followers, posts or messages, and you can switch
              back to a personal account whenever you want.
            </li>
          </ul>

          <h2 className={stepClass}>2. Link it to a Facebook Page</h2>
          <p className={bodyClass}>
            Meta publishes through the Facebook Page your Instagram account is
            linked to. This is the one requirement for connecting — Business
            and Creator accounts do it the same way.
          </p>
          <ul className={listClass}>
            <li>
              <strong>No Page yet?</strong> Create one in a minute at{' '}
              <code className="rounded bg-white/10 px-[6px] py-[2px]">
                facebook.com/pages/create
              </code>{' '}
              (a Facebook account of your own is required by Meta).
            </li>
            <li>
              <strong>From Facebook (easiest — works for both account types):</strong>{' '}
              your Page → Settings → <strong>Linked accounts</strong> →{' '}
              <strong>Instagram</strong> → Connect → pick your Instagram
              account.
            </li>
            <li>
              <strong>From Instagram:</strong> Settings →{' '}
              <strong>Business tools and controls</strong> (Business account) or{' '}
              <strong>Creator tools and controls</strong> (Creator account) →{' '}
              <strong>Connect a Facebook Page</strong>.
            </li>
            <li>
              <strong>Check it worked:</strong> Instagram → Settings →{' '}
              <strong>Professional profile</strong> should show your Page name.
            </li>
          </ul>

          <h2 className={stepClass}>3. Connect in Postit</h2>
          <ul className={listClass}>
            <li>
              Go to the calendar and click <strong>Add Channel → Instagram</strong>.
            </li>
            <li>
              On Meta&apos;s consent screens, keep{' '}
              <strong>“Opt in to all current and future Instagram accounts”</strong>{' '}
              and click <strong>Continue</strong>, then <strong>Save</strong>.
            </li>
            <li>
              Back in Postit, pick your Instagram account from the list and
              click <strong>Save</strong>. It appears under Channels, ready to
              schedule.
            </li>
          </ul>

          <h2 className={stepClass}>Why does Instagram ask for this?</h2>
          <p className={bodyClass}>
            Publishing on your behalf is an automated action, so Meta restricts
            it to professional accounts with a linked Page. There is no way
            around it for any scheduling tool — not just Postit.
          </p>

          <h2 className={stepClass}>No Facebook account at all?</h2>
          <p className={bodyClass}>
            Meta currently requires a Facebook account and Page to publish to
            Instagram through an API. You can still use Postit for Facebook
            itself, and if you would rather not create a Page, tell us — a
            manual “publish reminder” workflow (we remind you with the caption
            and media ready to paste) is on our list for a future update.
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
