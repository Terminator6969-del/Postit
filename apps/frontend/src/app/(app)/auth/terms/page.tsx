import Link from 'next/link';

export const metadata = {
  title: 'Terms of Service | Postit',
};

/**
 * Postit terms. Placeholder for local development.
 * Operator: KRP Technologies (Pty) Ltd.
 * TODO(legal): have an attorney review before accepting a single paying customer.
 */
export default function TermsPage() {
  return (
    <main className="max-w-[720px] mx-auto py-[40px] px-[20px] text-white [&_h1]:text-[32px] [&_h1]:font-bold [&_h1]:mb-[10px] [&_h2]:text-[20px] [&_h2]:font-semibold [&_h2]:mt-[28px] [&_h2]:mb-[8px] [&_p]:text-[15px] [&_p]:leading-[26px] [&_p]:text-white/80 [&_p]:mb-[12px] [&_ul]:list-disc [&_ul]:pl-[22px] [&_ul]:mb-[14px] [&_li]:text-[15px] [&_li]:leading-[26px] [&_li]:text-white/80 [&_li]:mb-[6px] [&_strong]:text-white [&_a]:underline">
      <img
        src="/postit-icon.png?v=5"
        alt="Postit app icon"
        width={64}
        height={64}
        className="mb-[8px]"
      />
      <h1>Terms of Service</h1>
      <p className="text-sm opacity-70">Last updated: 23 December 2026</p>

      <p>
        These Terms govern your use of Postit, a social-media scheduling
        service operated from South Africa by KRP Technologies (Pty) Ltd (&ldquo;we&rdquo;,
        &ldquo;us&rdquo;). By creating an account you agree to them.
      </p>

      <h2>1. Accounts</h2>
      <p>
        You are responsible for the accuracy of your account information and
        for all activity under your account. You must be at least 18 years old
        to use the service.
      </p>

      <h2>2. Your content and connected accounts</h2>
      <p>
        You keep ownership of the content you create. You grant us a limited
        licence to store and transmit that content solely to publish it to the
        platforms you connect. You are responsible for complying with each
        platform&rsquo;s rules and for the content you publish.
      </p>

      <h2>3. YouTube API Services</h2>
      <p>
        If you connect YouTube, your use of those features is also subject to
        the <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>.
        By using our application with YouTube, you agree to be bound by those
        terms. You choose and approve each video you upload. YouTube is not
        available through the Public API, AI Agent, MCP server or other external
        connectors, and it is excluded from Autopost and repeat posts. Postit
        does not auto-like, auto-comment or auto-repost on YouTube. You can
        revoke Postit&rsquo;s access in your Google Account permissions or by
        disconnecting the channel.
      </p>
      <p>
        Our handling of information received from Google APIs follows the{' '}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">
          Google API Services User Data Policy
        </a>
        , including its Limited Use requirements. See the{' '}
        <a href="https://policies.google.com/privacy">Google Privacy Policy</a>.
      </p>

      <h2>4. Plans and payment</h2>
      <p>
        Plans are billed in South African rand through Yoco. Payments are
        one-off for a defined period and do not auto-renew. A paid period ends
        on the date shown in your billing settings; access then returns to the
        free tier until you pay again. Prices are in South African rand; VAT is
        charged only once we are registered for it.
      </p>

      <h2>5. Cancellations and refunds</h2>
      <p>
        Every new account starts with a free 14-day Starter trial (one channel
        and 50 credits). No payment details are required for the trial and it
        does not auto-renew.
      </p>
      <p>
        Paid plans are prepaid for the period shown at checkout and do not
        renew automatically, so there is no subscription to cancel: simply do
        not pay again and access ends when the paid period ends. You may also
        delete your account at any time.
      </p>
      <p>
        If you bought a paid plan online, you may cancel the purchase within
        7 days of paying and receive a full refund. Email
        support@getpostit.co.za from the address on your account with your
        order reference. After that 7-day period, payments are non-refundable
        for a change of mind, and unused time is not refunded on a pro-rata
        basis; your plan stays active until the end of the period you paid
        for.
      </p>
      <p>
        If a paid plan is materially unavailable or fails to work as described,
        contact us at support@getpostit.co.za within 30 days of payment and we
        will repair the problem or refund the affected payment. Nothing here
        limits your rights under the Consumer Protection Act 68 of 2008 or the
        Electronic Communications and Transactions Act 25 of 2002.
      </p>

      <h2>6. Availability and changes</h2>
      <p>
        We aim to keep the service available but do not guarantee uninterrupted
        operation. We may change or discontinue features with reasonable
        notice.
      </p>

      <h2>7. Liability</h2>
      <p>
        To the extent permitted by South African law, we are not liable for
        indirect or consequential loss, including lost followers or revenue,
        arising from use of the service.
      </p>

      <h2>8. Termination</h2>
      <p>
        You may delete your account at any time. We may suspend or terminate
        accounts that breach these Terms or abuse the service.
      </p>

      <h2>9. Governing law</h2>
      <p>
        These Terms are governed by the laws of the Republic of South Africa.
      </p>

      <p>
        See our <Link href="/auth/privacy" className="underline">Privacy Policy</Link>.
      </p>
    </main>
  );
}
