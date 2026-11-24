import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy | PostitZA',
};

/**
 * PostitZA privacy notice, aligned with POPIA (Act 4 of 2013).
 * TODO(legal): replace [LEGAL ENTITY NAME] and [INFORMATION OFFICER EMAIL],
 * register the Information Officer, and have an attorney review before launch.
 */
export default function PrivacyPage() {
  return (
    <main className="prose prose-invert max-w-[720px] mx-auto py-[40px] px-[20px] text-white">
      <h1>Privacy Policy</h1>
      <p className="text-sm opacity-70">Last updated: 18 November 2026</p>

      <p>
        PostitZA is operated from South Africa by [LEGAL ENTITY NAME]. We
        process personal information in line with the Protection of Personal
        Information Act, 2013 (POPIA). Our Information Officer can be reached
        at [INFORMATION OFFICER EMAIL].
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Account details: name, email address and password hash.</li>
        <li>
          Social-platform credentials and tokens needed to publish on your
          behalf.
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
        Data is stored on infrastructure serving the service. Social tokens
        are sensitive credentials; they must be encrypted at rest before the
        service accepts paying customers. Access is limited to what is needed
        to operate the service.
      </p>

      <h2>Retention and deletion</h2>
      <p>
        We keep account data while your account is active. You can request
        deletion from your account settings; deletion removes your content and
        connected-account records, subject to records we must retain by law.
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
        See our <Link href="/terms" className="underline">Terms of Service</Link>.
      </p>
    </main>
  );
}
