import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy | Postit',
};

/**
 * Postit privacy notice, aligned with POPIA (Act 4 of 2013).
 * TODO(legal): register the Information Officer with the Information Regulator
 * and have an attorney review before launch.
 */
export default function PrivacyPage() {
  return (
    <main className="max-w-[720px] mx-auto py-[40px] px-[20px] text-white [&_h1]:text-[32px] [&_h1]:font-bold [&_h1]:mb-[10px] [&_h2]:text-[20px] [&_h2]:font-semibold [&_h2]:mt-[28px] [&_h2]:mb-[8px] [&_p]:text-[15px] [&_p]:leading-[26px] [&_p]:text-white/80 [&_p]:mb-[12px] [&_ul]:list-disc [&_ul]:pl-[22px] [&_ul]:mb-[14px] [&_li]:text-[15px] [&_li]:leading-[26px] [&_li]:text-white/80 [&_li]:mb-[6px] [&_strong]:text-white [&_a]:underline">
      <img
        src="/postit-icon.png?v=5"
        alt="Postit app icon"
        width={64}
        height={64}
        className="mb-[8px]"
      />
      <h1>Privacy Policy</h1>
      <p className="text-sm opacity-70">Last updated: 23 December 2026</p>

      <p>
        Postit is operated from South Africa by KRP Technologies (Pty) Ltd. We
        process personal information in line with the Protection of Personal
        Information Act, 2013 (POPIA). Our Information Officer can be reached
        at privacy@getpostit.co.za.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Account details: name, email address and password hash.</li>
        <li>
          Social-platform credentials and tokens needed to publish on your
          behalf.
        </li>
        <li>
          When you connect YouTube: information and content made available by
          YouTube API Services, such as your channel, videos, view and
          engagement analytics, and the videos you choose to upload.
        </li>
        <li>Content you schedule, and basic usage and error telemetry.</li>
        <li>
          Billing status from Yoco. We do not store full card numbers.
        </li>
      </ul>

      <h2>Why we collect it</h2>
      <p>
        To provide the scheduling service, to process payments, to keep the
        service secure, and to meet our legal obligations. We do not sell your
        personal information.
      </p>

      <h2>Storage and security</h2>
      <p>
        Social-platform access tokens are encrypted at rest. Access to personal
        information is limited to what is needed to operate the service, and we
        keep audit logs of administrative actions.
      </p>

      <h2>Who else processes your information</h2>
      <p>
        We use a small number of service providers, each of which processes
        personal information only on our instructions:
      </p>
      <ul>
        <li>
          <strong>Yoco</strong> — card payments and payment status. We never see
          or store full card numbers.
        </li>
        <li>
          <strong>Vercel</strong> — hosting of the application and the AI gateway
          used for caption and image generation.
        </li>
        <li>
          <strong>Meta, OpenAI and Black Forest Labs</strong> — model providers
          behind the AI features, used only when you request an AI action.
        </li>
        <li>
          <strong>Resend</strong> — delivery of transactional email (activation,
          password reset, reminders).
        </li>
        <li>
          <strong>Google and YouTube</strong> — YouTube API Services, used to
          provide YouTube channel data, analytics and the uploads you approve.
        </li>
        <li>
          <strong>Cloudflare</strong> — file storage and content delivery, when
          object storage is enabled.
        </li>
      </ul>
      <h2>YouTube API Services</h2>
      <p>
        Postit uses YouTube API Services for the YouTube features you choose to
        connect. By using Postit with YouTube, you agree to be bound by the{' '}
        <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>.
        Our use of information received from Google APIs follows the{' '}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">
          Google API Services User Data Policy
        </a>
        , including its Limited Use requirements. See
        the <a href="https://policies.google.com/privacy">Google Privacy Policy</a>{' '}
        to understand how Google handles your information.
      </p>
      <p>
        We do not sell your YouTube data, use it for advertising, or use it to
        train AI models. You can disconnect YouTube in Postit or revoke
        Postit&rsquo;s access from your{' '}
        <a href="https://myaccount.google.com/permissions">Google Account permissions</a>{' '}
        at any time.
      </p>
      <p>
        Some of these providers process information outside South Africa. Where
        that happens we rely on the provider&rsquo;s contractual safeguards and
        keep the list above current, as POPIA requires for cross-border
        transfers.
      </p>

      <h2 id="deletion">Deleting your data</h2>
      <p>
        You can delete your account from the account settings at any time. That
        removes your profile, your scheduled content and your connected-account
        records, and it disconnects every platform we publish to. If you cannot
        sign in, email our Information Officer at privacy@getpostit.co.za
        and we will delete the account for you within 7 calendar days. This
        also deletes your YouTube data held by Postit. We keep only what
        tax and accounting law requires us to keep, and we tell you what that is
        when you ask.
      </p>

      <h2>Retention</h2>
      <p>
        We keep account data while your account is active. After deletion we
        retain only the invoices and payment records that tax law requires, for
        the period it requires.
      </p>

      <h2>Your rights</h2>
      <p>
        You may ask us to confirm, access, correct or delete the personal
        information we hold about you, and you may lodge a complaint with the
        Information Regulator of South Africa.
      </p>

      <h2>Cookies and analytics</h2>
      <p>
        We use essential cookies for sign-in and, where enabled, privacy-friendly
        analytics. We do not use advertising trackers.
      </p>

      <p>
        See our <Link href="/auth/terms" className="underline">Terms of Service</Link>.
      </p>
    </main>
  );
}
