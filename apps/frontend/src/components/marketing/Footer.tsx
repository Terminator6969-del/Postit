import type { ReactNode } from "react";

const TOOLS = [
  { label: "Channels", href: "/#channels" },
  { label: "Features", href: "/#features" },
  { label: "Pricing", href: "/pricing" },
  { label: "FAQ", href: "/#faq" },
  { label: "Sign in", href: "/auth/login" },
];

const PRODUCT = [
  { label: "Instagram", href: "/#channels" },
  { label: "TikTok", href: "/#channels" },
  { label: "Facebook", href: "/#channels" },
  { label: "YouTube", href: "/#channels" },
  { label: "Pinterest", href: "/#channels" },
];

const COMPANY = [
  { label: "Get started", href: "/auth" },
  { label: "Dashboard", href: "/launches" },
  { label: "Terms", href: "/auth/terms" },
  { label: "Privacy", href: "/auth/privacy" },
  { label: "Source (AGPL-3.0)", href: process.env.NEXT_PUBLIC_SOURCE_URL || "https://github.com/postitza/postitza" },
];

const SUPPORT_WHATSAPP = (
  process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "27699973243"
).replace(/\D/g, "");
const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@getpostit.co.za";

const SUPPORT_LINKS = [
  {
    label: "WhatsApp",
    href: `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
      "Hi Postit Support, I need help with..."
    )}`,
    external: true,
  },
  {
    label: "Email",
    href: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
      "Postit support request"
    )}`,
    external: false,
  },
];

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3 sm:space-y-5">
      <p className="font-bold">{title}</p>
      <ul className="space-y-2 sm:space-y-3">{children}</ul>
    </div>
  );
}

export default function Footer() {
  return (
    <footer id="contact" className="flex flex-col items-center">
      <div className="flex flex-col items-center gap-[77px] sm:gap-[65px] w-full h-[500px] sm:h-[770px] pt-[80px] sm:pt-[140px] bg-[#1A1919] rounded-t-[20px] px-5 sm:px-12 sm:rounded-t-[32px] overflow-hidden relative">
        <div className="flex flex-col items-center gap-4">
          <h3 className="text-[40px] leading-[44px] sm:text-[60px] sm:leading-[66px] font-jakarta font-bold text-center">
            Ready to get started?
          </h3>
          <p className="max-w-[538px] mb-4 text-[18px] leading-[23.44px] sm:text-[22px] sm:leading-[28.64px] font-normal text-[#d1d1d1] text-center">
            Grow your social media presence with Postit.
            <br />
            Schedule, analyze, and engage with your audience.
          </p>
          <div>
            <a
              className="flex items-center justify-center gap-[6px] whitespace-nowrap rounded-full transition-all bg-white hover:bg-pink text-black hover:text-white px-6 py-4 font-medium text-[16px] leading-[20.83px] sm:text-[19px] sm:leading-[25px] h-[57px]"
              href="/auth"
            >
              Get started
              <svg
                width="24"
                height="24"
                viewBox="0 0 25 25"
                className="w-5 h-5 md:w-6 md:h-6"
                fill="none"
                stroke="inherit"
                aria-hidden="true"
              >
                <path
                  d="M6.36768 17.4844L11.3677 12.4844L6.36768 7.48438M13.3677 17.4844L18.3677 12.4844L13.3677 7.48438"
                  stroke="inherit"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>
          </div>
        </div>
        <img
          alt=""
          width={1188}
          height={435}
          src="/postit-logo.png?v=2"
          className="sticky bottom-[-13%] md:bottom-[-32%] max-w-none w-[700px] sm:w-[1188px] h-auto opacity-15"
        />
      </div>

      <div className="w-full max-w-[1440px] gap-8 pt-[60px] pb-10 sm:pt-16 sm:pb-8 px-5 sm:px-20">
        <div className="flex flex-col lg:flex-row justify-between items-center gap-[60px] text-center sm:text-left text-[18px] leading-[23.4px]">
          <div className="flex flex-col items-center justify-center lg:items-start space-y-3 min-w-[320px]">
            <img src="/postit-logo.png?v=2" alt="Postit" width={140} height={51} className="h-[40px] w-auto" />
            <p>Social media scheduling, built in South Africa.</p>

          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap justify-between gap-[60px] max-w-[820px] w-full">
            <Column title="Tools">
              {TOOLS.map((l) => (
                <li key={l.label} className="hover:text-pink transition-all">
                  <a href={l.href}>{l.label}</a>
                </li>
              ))}
            </Column>

            <Column title="Product">
              {PRODUCT.map((l) => (
                <li key={l.label} className="hover:text-pink transition-all">
                  <a href={l.href}>{l.label}</a>
                </li>
              ))}
            </Column>

            <Column title="Company">
              {COMPANY.map((l) => (
                <li key={l.label} className="hover:text-pink transition-all">
                  <a href={l.href}>{l.label}</a>
                </li>
              ))}
            </Column>

            <Column title="Contact">
              {SUPPORT_LINKS.map((l) => (
                <li key={l.label} className="hover:text-pink transition-all">
                  <a
                    href={l.href}
                    {...(l.external
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </Column>
          </div>
        </div>

        <div className="w-full min-h-[1px] my-10 sm:my-8 bg-white/10" />

        <div className="flex flex-col-reverse lg:flex-row justify-between items-center gap-8">
          <div className="flex flex-col-reverse md:flex-row items-center gap-2 sm:gap-8">
            <p className="text-[14px] leading-[18.23px] text-[#D1D1D1]">
              © Postit, 2026. All rights reserved. Postit is a product of KRP
              Technologies (Pty) Ltd, Reg. 2026/997481/07.
            </p>
            <div className="text-[14px] leading-[18.23px] text-[#D1D1D1]">
              Made in South Africa · Built for creators and businesses
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
